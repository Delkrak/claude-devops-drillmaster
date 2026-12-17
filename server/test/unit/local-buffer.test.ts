import { execFileSync } from 'node:child_process'
import { readdir, readFile, rm } from 'node:fs/promises'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { GitRepository } from '../../src/adapters/gitRepository.js'
import type { KeyedEvent, RepositoryRead } from '../../src/adapters/repositoryPublisher.js'
import { JsonlStore, MemoryStore } from '../../src/adapters/stores.js'
import { strictlyIncreasing } from '../../src/core/eventOrder.js'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { ProjectLog, type LogSource } from '../../src/projectLog.js'
import { tempDir } from '../helpers.js'

// Issue #68: the pieces under the local buffer: reading the clone, taking events out of the
// buffer, the log as the union of both, and times that never repeat.

let root: Awaited<ReturnType<typeof tempDir>>
const git = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
const P = 'p1'
const ev = (id: string, at: string, writer?: string) => ({ id, at, type: 'session_registered', session_id: id, source: 'startup', ...(writer ? { writer } : {}) }) as unknown as DrillmasterEvent
const keyed = (event: DrillmasterEvent, line: number): KeyedEvent => ({ event, key: { writer: event.writer ?? 'w_a', path: `sessions/${event.writer ?? 'w_a'}.jsonl`, line } })

beforeAll(async () => {
  root = await tempDir('local-buffer-unit')
})
afterAll(() => root.remove())

describe('reading the clone', () => {
  it('reads blobs by id, an empty one and more than 64 MiB in all included, in the order asked', async () => {
    const clone = path.join(root.dir, 'blobs.git')
    const repo = new GitRepository(clone, path.join(root.dir, 'nowhere.git'))
    execFileSync('git', ['init', '--bare', '--quiet', clone])
    const big = (fill: string) => Buffer.alloc(24 * 1024 * 1024, fill)
    const contents = [Buffer.alloc(0), Buffer.from('{"id":"e1"}\n'), big('a'), big('b'), big('c'), Buffer.from([0, 255, 10, 13])]
    const ids = contents.map((content) => execFileSync('git', ['hash-object', '-w', '--stdin'], { cwd: clone, input: content, encoding: 'utf8' }).trim())
    const read = await repo.readBlobs([...ids, '0'.repeat(40)])
    expect(read.slice(0, -1).map((blob) => blob?.length)).toEqual(contents.map((content) => content.length))
    for (const [index, content] of contents.entries()) expect(read[index]!.equals(content), `blob ${index}`).toBe(true)
    expect(read.at(-1)).toBeUndefined()
  }, 60_000)

  it('throws in strict mode on a ref whose tree is missing, and skips it otherwise', async () => {
    const remote = path.join(root.dir, 'strict-remote.git')
    execFileSync('git', ['init', '--bare', '--quiet', '--initial-branch=main', remote])
    const clone = path.join(root.dir, 'strict-clone.git')
    const repo = new GitRepository(clone, remote)
    await repo.ensureClone()
    await repo.writeFiles('main', { 'p/sessions/w_a.jsonl': '{"id":"e1"}\n' }, 'one')
    await repo.writeFiles('drillmaster/wi_1', { 'p/items/wi_1/events/w_a.jsonl': '{"id":"e2"}\n' }, 'two')
    expect((await repo.readJsonlEntries('p', { strict: true })).map((entry) => entry.text).sort()).toEqual(['{"id":"e1"}\n', '{"id":"e2"}\n'])
    const tree = git(clone, 'rev-parse', 'drillmaster/wi_1^{tree}')
    await rm(path.join(clone, 'objects', tree.slice(0, 2), tree.slice(2)))
    await expect(repo.readJsonlEntries('p', { strict: true })).rejects.toThrow()
  })
})

describe('taking events out of the buffer', () => {
  const setUp = async (name: string, count = 6) => {
    const dir = path.join(root.dir, name)
    const store = new JsonlStore(dir)
    for (let i = 1; i <= count; i++) await store.append(P, ev(`e${i}`, `2026-11-09T10:00:0${i}.000Z`))
    return { dir, store, file: path.join(dir, P, 'events.jsonl') }
  }
  const idsIn = async (store: JsonlStore) => (await store.read(P)).map((event) => event.id)

  it('keeps every other event, and an append made during the removal', async () => {
    const { store } = await setUp('remove')
    const removing = store.remove(P, new Set(['e2', 'e4']))
    await store.append(P, ev('during', '2026-11-09T10:00:59.000Z'))
    await removing
    expect(await idsIn(store)).toEqual(['e1', 'e3', 'e5', 'e6', 'during'])
    await store.remove(P, new Set(['e1']))
    expect(await idsIn(store)).toEqual(['e3', 'e5', 'e6', 'during'])
  })

  it('keeps an append of a second store on the same file, made right before the rename', async () => {
    const { dir, store } = await setUp('two-stores')
    const other = new JsonlStore(dir)
    store.beforeRename = () => other.append(P, ev('other', '2026-11-09T10:02:00.000Z'))
    await store.remove(P, new Set(['e1', 'e2', 'e3']))
    expect(await idsIn(store)).toEqual(['e4', 'e5', 'e6', 'other'])
    expect(await idsIn(other)).toEqual(['e4', 'e5', 'e6', 'other'])
  })

  it('leaves the old buffer whole when the rename keeps failing, and no temp file', async () => {
    const { dir, store, file } = await setUp('rename-fails')
    const before = await readFile(file, 'utf8')
    let tries = 0
    store.renameFile = async () => {
      tries++
      throw Object.assign(new Error('busy'), { code: 'EBUSY' })
    }
    await expect(store.remove(P, new Set(['e1']))).rejects.toThrow(/busy/)
    expect(tries).toBeGreaterThan(1)
    expect(await readFile(file, 'utf8')).toBe(before)
    expect(await readdir(path.join(dir, P))).toEqual(['events.jsonl'])
  })
})

describe('the log of a project kept in a repository', () => {
  const sourceOf = (read: () => RepositoryRead): LogSource & { reads: number } => {
    const source = {
      writer: 'w_a',
      reads: 0,
      read: async () => {
        source.reads++
        return read()
      },
    }
    return source
  }

  it("is the union of the repository and the buffer by id, in order, with the repository's copy kept, and a trim changes nothing in it", async () => {
    const store = new MemoryStore()
    const inBoth = ev('both', '2026-11-09T10:00:02.000Z', 'w_a')
    await store.append(P, { ...inBoth, session_id: 'buffer copy' } as DrillmasterEvent)
    await store.append(P, ev('local', '2026-11-09T10:00:04.000Z'))
    const source = sourceOf(() => ({
      events: [keyed(ev('r1', '2026-11-09T10:00:01.000Z', 'w_a'), 0), keyed(inBoth, 1), keyed(ev('r3', '2026-11-09T10:00:03.000Z', 'w_b'), 0)],
      waitingFor: [],
      ownWaitingFor: [],
    }))
    const log = new ProjectLog(store, P, true, source)
    const events = await log.events()
    expect(log.loaded).toBe(true)
    expect(events.map((event) => event.id)).toEqual(['r1', 'both', 'r3', 'local'])
    expect(events.find((event) => event.id === 'both')).toMatchObject({ session_id: 'both' })
    const state = await log.state()
    await log.trim(new Set(['both']))
    expect(await store.read(P)).toHaveLength(1)
    expect(await log.events()).toStrictEqual(events)
    expect(await log.state()).toStrictEqual(state)
    expect(source.reads).toBe(1)
  })

  it('passes its check when a read comes between the buffer rewrite of a trim and the rest of the trim', async () => {
    const store = new MemoryStore()
    await store.append(P, ev('mine', '2026-11-09T10:00:02.000Z', 'w_a'))
    const log = new ProjectLog(store, P, true, sourceOf(() => ({ events: [keyed(ev('r1', '2026-11-09T10:00:01.000Z', 'w_a'), 0)], waitingFor: [], ownWaitingFor: [] })))
    await log.events()
    const remove = store.remove.bind(store)
    let between: Promise<unknown> = Promise.resolve()
    store.remove = async (projectId, ids) => {
      await remove(projectId, ids)
      between = log.snapshot()
      await between
    }
    await log.trim(new Set(['mine']))
    await between
    expect((await log.events()).map((event) => event.id)).toEqual(['r1', 'mine'])
  })

  it('takes imports into memory only, and orders a tie by writer, file and line', async () => {
    const store = new MemoryStore()
    const at = '2026-11-09T10:00:00.000Z'
    const log = new ProjectLog(store, P, true, sourceOf(() => ({ events: [keyed(ev('a2', at, 'w_a'), 1), keyed(ev('a1', at, 'w_a'), 0)], waitingFor: [], ownWaitingFor: [] })))
    await log.append(ev('mine', at, 'w_a'))
    await log.importEvents([keyed(ev('b1', at, 'w_b'), 0)])
    expect((await log.events()).map((event) => event.id)).toEqual(['a1', 'a2', 'mine', 'b1'])
    expect((await store.read(P)).map((event) => event.id)).toEqual(['mine'])
  })

  it("stores nothing while the repository can't be read, and loads on a retry", async () => {
    const store = new MemoryStore()
    let broken = true
    const log = new ProjectLog(
      store,
      P,
      false,
      sourceOf(() => {
        if (broken) throw new Error('bad object')
        return { events: [keyed(ev('r1', '2026-11-09T10:00:01.000Z', 'w_a'), 0)], waitingFor: [], ownWaitingFor: [] }
      }),
    )
    await log.events()
    expect(log.loaded).toBe(false)
    expect(log.notLoadedMessage()).toMatch(/bad object.*stores nothing until it can/)
    await expect(log.append(ev('x', '2026-11-09T10:00:02.000Z'))).rejects.toThrow(/stores nothing/)
    expect(await store.read(P)).toEqual([])
    broken = false
    await log.retryLoad({ clone: false })
    expect(log.loaded).toBe(true)
    await log.append(ev('x', '2026-11-09T10:00:02.000Z'))
    expect((await log.events()).map((event) => event.id)).toEqual(['r1', 'x'])
  })

  it("isn't whole while this writer's own events wait for a version file", async () => {
    const log = new ProjectLog(new MemoryStore(), P, false, sourceOf(() => ({ events: [], waitingFor: ['workflows/9.0.0.json'], ownWaitingFor: ['workflows/9.0.0.json'] })))
    await log.events()
    expect(log.loaded).toBe(false)
    expect(log.notLoadedMessage()).toMatch(/workflows\/9\.0\.0\.json/)
  })
})

describe('the clock of stored events', () => {
  it('never gives a time twice, also when time stands still or steps back', () => {
    const given = ['2026-11-09T10:00:00.000Z', '2026-11-09T10:00:00.000Z', '2026-11-09T09:59:59.000Z', '2026-11-09T10:00:00.010Z', '2026-11-09T10:00:00.010Z']
    const now = strictlyIncreasing(() => given.shift()!)
    expect(Array.from({ length: 5 }, now)).toEqual(['2026-11-09T10:00:00.000Z', '2026-11-09T10:00:00.001Z', '2026-11-09T10:00:00.002Z', '2026-11-09T10:00:00.010Z', '2026-11-09T10:00:00.011Z'])
  })
})
