import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Drillmaster } from '../../src/app.js'
import { JsonlStore, MemoryStore } from '../../src/adapters/stores.js'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { migrateEvent } from '../../src/core/feedback.js'
import { foldCounter, replay } from '../../src/core/state.js'
import type { EventStore } from '../../src/ports.js'
import { ProjectLog, readCounter } from '../../src/projectLog.js'
import { SYNTHETIC_DIR, syntheticEvents, writeSyntheticLog } from '../fixtures/syntheticLog.js'
import { tempDir, testPorts, workToolCall } from '../helpers.js'

// Issue #59: each project's events and state are kept in memory. These tests check that what the
// log holds always equals a fresh read and fold, and that calls no longer read or fold it all.

const P = 'p1'
const ev = (id: string, at: string, fields: Record<string, unknown> = { type: 'session_registered', session_id: id }) => ({ id, at, ...fields }) as unknown as DrillmasterEvent
const staged = (id: string, at: string, base: string | null) => ev(id, at, { type: 'change_staged', base, edit: 'add', change: `change ${id}`, purpose: 'p', ops: [], on_version: '1.0.0' })

/** What a fresh read and fold of the store gives, in the form a JSONL read gives. */
async function fresh(store: EventStore) {
  const events = (await store.read(P)).map((event) => migrateEvent(JSON.parse(JSON.stringify(event))))
  return { events, state: replay(events) }
}

async function expectSameAsStore(log: ProjectLog, store: EventStore, context = '') {
  const snapshot = await log.snapshot()
  const expected = await fresh(store)
  expect(snapshot.events, `events ${context}`).toStrictEqual(expected.events)
  expect(snapshot.state, `state ${context}`).toStrictEqual(expected.state)
}

const fullFolds = async (log: ProjectLog, run: () => Promise<unknown>) => {
  await log.snapshot()
  const before = foldCounter.full
  await run()
  await log.snapshot()
  return foldCounter.full - before
}

describe('the in-memory log applies an event on its own only when a full fold would put it last', () => {
  const setUp = async () => {
    const store = new MemoryStore()
    const log = new ProjectLog(store, P, true)
    for (const event of await syntheticEvents(1, 10)) await log.append(event)
    return { store, log, lastAt: (await log.events()).at(-1)!.at }
  }

  it('applies an event at the same time as the last one without a full fold', async () => {
    const { store, log, lastAt } = await setUp()
    expect(await fullFolds(log, () => log.append(ev('ev_same', lastAt)))).toBe(0)
    await expectSameAsStore(log, store)
  })

  it('folds in full after an event earlier than the last one, and places it as a read does', async () => {
    const { store, log } = await setUp()
    expect(await fullFolds(log, () => log.append(ev('ev_early', '2026-01-01T00:00:00.050Z')))).toBe(1)
    await expectSameAsStore(log, store)
  })

  it('folds in full after an event that an earlier staging event names as its base', async () => {
    const store = new MemoryStore()
    const log = new ProjectLog(store, P, true)
    await log.append(staged('ev_waits', '2026-01-01T00:00:01Z', 'ev_base'))
    await log.append(ev('ev_other', '2026-01-01T00:00:02Z'))
    expect(await fullFolds(log, () => log.append(staged('ev_base', '2026-01-01T00:00:03Z', null)))).toBe(1)
    await expectSameAsStore(log, store)
  })

  it('never changes a state or events a caller holds', async () => {
    const { log, lastAt } = await setUp()
    const held = await log.snapshot()
    const copy = structuredClone({ events: held.events, state: held.state })
    await log.append(ev('ev_after', lastAt, { type: 'work_trace', session_id: 's0', work_item_id: 'wi_0', stage: 1, step: 1, hook: 'PreToolUse' }))
    await log.append(ev('ev_after2', lastAt, { type: 'session_bound', session_id: 's9', work_item_id: 'wi_0' }))
    await log.snapshot()
    expect({ events: held.events, state: held.state }).toStrictEqual(copy)
  })

  it('makes a page once per version, and again after a new event', async () => {
    const { log, lastAt } = await setUp()
    let made = 0
    const page = () => log.page('list', () => ++made)
    expect([await page(), await page()]).toEqual([1, 1])
    await log.append(ev('ev_new', lastAt))
    expect(await page()).toBe(2)
  })

  it('sees writes it did not make: before a read, and just before one of its own appends', async () => {
    const { store, log, lastAt } = await setUp()
    await store.append(P, ev('ev_foreign1', lastAt))
    await expectSameAsStore(log, store, 'after a foreign write')
    await store.append(P, ev('ev_foreign2', lastAt))
    await log.append(ev('ev_own', lastAt))
    await expectSameAsStore(log, store, 'after a foreign write just before an own append')
  })
})

/** A seeded random generator (mulberry32), so a failure can be run again. */
function random(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('the in-memory log equals a fresh read and fold after any sequence of steps', () => {
  let pool: DrillmasterEvent[]
  let root: Awaited<ReturnType<typeof tempDir>>
  beforeAll(async () => {
    pool = await syntheticEvents(2, 12)
    root = await tempDir('project-log')
  })
  afterAll(() => root.remove())

  async function run(seed: number, makeStore: () => EventStore & { beforeWrite?: (() => Promise<void>) | undefined }, steps: number, file?: string) {
    const next = random(seed)
    const pick = <T>(items: readonly T[]) => items[Math.floor(next() * items.length)]!
    const store = makeStore()
    const log = new ProjectLog(store, P, true)
    let id = 0
    let clock = Date.parse('2026-02-01T00:00:00Z')
    const reserved: string[] = []
    const done: string[] = []
    const at = () => {
      const roll = next()
      // Later, the same as the last, or earlier, as a clock set back or another machine's.
      if (roll < 0.6) clock += Math.floor(next() * 3) * 1000
      return new Date(roll < 0.85 ? clock : clock - Math.floor(next() * 86_400_000)).toISOString()
    }
    const fromPool = (): DrillmasterEvent => {
      const event = { ...pick(pool), id: `ev_r${id++}`, at: at() } as DrillmasterEvent
      // Some events carry undefined fields and objects their caller changes afterwards.
      if (next() < 0.2) Object.assign(event, { extra: undefined, shared: { n: 1 } })
      return event
    }
    const stagingEvent = (): DrillmasterEvent => {
      const roll = next()
      const ids = done.length ? done : ['none']
      const base = roll < 0.4 ? pick(ids) : roll < 0.7 ? (reserved.push(`ev_res${id}`), `ev_res${id}`) : roll < 0.8 ? null : 'ev_missing'
      return staged(`ev_r${id++}`, at(), base)
    }
    const actions: [string, () => Promise<unknown>][] = [
      ['own append', async () => {
        const event = next() < 0.2 ? stagingEvent() : fromPool()
        await log.append(event)
        if ('shared' in event) (event as unknown as { shared: { n: number } }).shared.n++
      }],
      ['a reserved base arrives', async () => {
        const base = reserved.shift()
        if (base) await log.append({ ...fromPool(), id: base })
      }],
      ['import', async () => {
        const batch = Array.from({ length: 1 + Math.floor(next() * 4) }, () => (next() < 0.3 && done.length ? ({ ...fromPool(), id: pick(done) }) : fromPool()))
        await log.importEvents([...batch, ...batch.slice(0, 1)])
      }],
      ['foreign append', () => store.append(P, fromPool())],
      ['foreign append, then own append', async () => {
        await store.append(P, fromPool())
        await log.append(fromPool())
      }],
      ['reads during an own append', async () => {
        let release = () => {}
        const gate = new Promise<void>((resolve) => (release = resolve))
        store.beforeWrite = () => gate
        const appending = log.append(fromPool())
        const reading = Promise.all([log.events(), log.page('list', (snapshot) => snapshot.events.length)])
        for (let i = 0; i < 3; i++) await new Promise((resolve) => setImmediate(resolve))
        release()
        store.beforeWrite = undefined
        await Promise.all([appending, reading])
      }],
      ...(file
        ? ([['rewrite to another size', async () => {
            const lines = (await readFile(file, 'utf8').catch(() => '')).split('\n').filter(Boolean)
            if (lines.length > 2) await writeFile(file, lines.slice(0, -1).join('\n') + '\n')
          }]] as [string, () => Promise<unknown>][])
        : []),
    ]
    const trail: string[] = []
    for (let step = 0; step < steps; step++) {
      const [name, act] = pick(actions)
      trail.push(name)
      try {
        await act()
        done.push(...(await store.read(P)).map((event) => event.id).filter((eventId) => !done.includes(eventId)))
        await expectSameAsStore(log, store)
      } catch (error) {
        throw new Error(`seed ${seed} fails at step ${step + 1}: ${trail.join(' / ')}\n${error instanceof Error ? error.message : String(error)}`)
      }
    }
  }

  it('over the memory store', async () => {
    for (let seed = 1; seed <= 1000; seed++) await run(seed, () => new MemoryStore(), 25)
  }, 120_000)

  it('over a JSONL file', async () => {
    for (let seed = 1; seed <= 60; seed++) {
      const projectsRoot = path.join(root.dir, `seed-${seed}`)
      await run(seed, () => new JsonlStore(projectsRoot), 25, path.join(projectsRoot, P, 'events.jsonl'))
    }
  }, 120_000)
})

describe('calls do not read or fold the whole log again (issue #59)', () => {
  it('makes one full read and one full fold for 500 hooks with a page after each, tool calls and every page', async () => {
    const root = await tempDir('project-log-count')
    try {
      const projectsRoot = path.join(root.dir, 'projects')
      const { key } = await writeSyntheticLog(projectsRoot, 20, 100)
      const app = new Drillmaster({ ...testPorts(), store: new JsonlStore(projectsRoot) }, { checkLog: false })
      const tool = async (name: string, args: Record<string, unknown>) => {
        const call = workToolCall(name, args)
        const result = await app.callTool(SYNTHETIC_DIR, call.name, call.arguments)
        expect(result.isError, JSON.stringify(result.content)).toBeFalsy()
        return result.structuredContent as Record<string, any>
      }
      const reads = readCounter.full
      const folds = foldCounter.full
      await app.hook(SYNTHETIC_DIR, 'SessionStart', { session_id: 'sc', source: 'startup' })
      await app.hook(SYNTHETIC_DIR, 'UserPromptSubmit', { session_id: 'sc', prompt: 'work on #99' })
      const { agent_token: token, work_item_id: workItemId } = await tool('work_item_report', { action: 'start', key: '#99', title: 'counted' })
      for (let i = 0; i < 500; i++) {
        const payload = { session_id: 'sc', tool_name: 'Bash', tool_use_id: `tu_c${i}`, tool_input: { command: 'ls' } }
        await app.hook(SYNTHETIC_DIR, i % 2 ? 'PostToolUse' : 'PreToolUse', i % 2 ? { ...payload, tool_response: { stdout: 'ok' } } : payload)
        await app.workItemsList(key)
      }
      for (let i = 0; i < 20; i++) await tool('work_item_report', { token, action: 'report', kind: 'assumption', text: `assumption ${i}` })
      for (let i = 0; i < 15; i++) {
        await tool('workflow_get', { stage: 1 })
        await tool('work_item_find', {})
      }
      await app.projectView(key)
      await app.workItemView(key, workItemId)
      await app.workflowPage(key)
      await app.workItemPage(key, workItemId)
      await app.drillmasterPage(key)
      await app.changesPage(key)
      await app.workItemsList(key)
      await app.idle()
      expect({ reads: readCounter.full - reads, folds: foldCounter.full - folds }).toEqual({ reads: 1, folds: 1 })
    } finally {
      await root.remove()
    }
  }, 120_000)
})
