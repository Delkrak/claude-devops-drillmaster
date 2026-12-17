import { execFileSync } from 'node:child_process'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DotDrillmasterResolver } from '../../src/adapters/projects.js'
import { RepositoryPublisher } from '../../src/adapters/repositoryPublisher.js'
import { Drillmaster } from '../../src/app.js'
import { OBJECTIVE, tempDir, testPorts } from '../helpers.js'
import { useRepositoryTimeout } from '../repositoryTimeout.js'

// Issue #68: what the publisher reads from the clone to load a log, and what it pushes.

useRepositoryTimeout()

let root: Awaited<ReturnType<typeof tempDir>>
const git = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
const commit = (cwd: string, message: string) => {
  git(cwd, 'add', '-A')
  git(cwd, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '--quiet', '-m', message)
  git(cwd, 'push', '--quiet', 'origin', 'main')
}

beforeAll(async () => {
  root = await tempDir('repository-load')
})
afterAll(() => root.remove())

/** A project set up through the app by writer w_a, and a publisher on its clone. */
async function project(name: string) {
  const dir = path.join(root.dir, name)
  const remote = path.join(dir, 'drillmaster.git')
  const work = path.join(dir, 'work')
  await mkdir(work, { recursive: true })
  execFileSync('git', ['init', '--bare', '--quiet', '--initial-branch=main', remote])
  const projectsRoot = path.join(dir, 'home', 'projects')
  const app = new Drillmaster({ ...testPorts(), projects: new DotDrillmasterResolver() }, { repositories: { writer: 'w_a', projectsRoot } })
  const setup = await app.callTool(work, 'workflow_setup', { objective: OBJECTIVE.text, measures: OBJECTIVE.measures, drillmaster_repository: remote, folder: 'shop' })
  expect(setup.isError).toBeUndefined()
  await app.hook(work, 'SessionStart', { session_id: 's1', source: 'startup' })
  await app.idle()
  const key = app.projectKeyOf(work)!
  const publisher = () => RepositoryPublisher.forProject(projectsRoot, key, { url: remote, folder: 'shop' }, 'w_a')
  const other = path.join(dir, 'other')
  git(dir, 'clone', '--quiet', remote, other)
  return { dir, remote, work, app, publisher, other }
}

describe('the load from the clone', () => {
  it('reads without network, and puts the workflows back', async () => {
    const p = await project('offline')
    await rename(p.remote, `${p.remote}-away`)
    const read = await p.publisher().localEvents()
    const init = read.events.find(({ event }) => event.type === 'project_initialized')!
    expect(init.event).toMatchObject({ workflow: { version: '0.0.0' } })
    expect(init.event).not.toHaveProperty('workflow_file')
    expect(init.key).toMatchObject({ writer: 'w_a', path: 'workflow/w_a.jsonl', line: 0 })
    expect(read).toMatchObject({ waitingFor: [], ownWaitingFor: [] })
    await rename(`${p.remote}-away`, p.remote)
  })

  it("holds back another writer's events from one naming a missing version file, keeps this writer's, and deletes none of them on a publish", async () => {
    const p = await project('held-back')
    const line = (id: string, fields: Record<string, unknown>) => JSON.stringify({ id, at: '2026-11-09T12:00:00.000Z', writer: 'w_x', ...fields })
    await mkdir(path.join(p.other, 'shop', 'workflow'), { recursive: true })
    await writeFile(path.join(p.other, 'shop', 'workflow', 'w_x.jsonl'), line('x1', { type: 'workflow_changed', reason: 'r', workflow_file: 'workflows/9.9.9.json' }) + '\n')
    await mkdir(path.join(p.other, 'shop', 'sessions'), { recursive: true })
    await writeFile(path.join(p.other, 'shop', 'sessions', 'w_x.jsonl'), line('x0', { type: 'session_registered', session_id: 'sx', source: 'startup', at: '2026-11-09T11:59:59.000Z' }) + '\n')
    commit(p.other, 'w_x, before its version file')
    const publisher = p.publisher()
    await publisher.importKeyedEvents()
    const read = await publisher.localEvents()
    expect(read.waitingFor).toEqual(['workflows/9.9.9.json'])
    expect(read.ownWaitingFor).toEqual([])
    const ids = read.events.map(({ event }) => event.id)
    expect(ids).toContain('x0')
    expect(ids).not.toContain('x1')

    const before = git(p.remote, 'ls-tree', '-r', '--name-only', 'main', 'shop').split('\n')
    await p.app.hook(p.work, 'SessionStart', { session_id: 's2', source: 'startup' })
    await p.app.idle()
    const after = git(p.remote, 'ls-tree', '-r', '--name-only', 'main', 'shop').split('\n')
    for (const file of before) expect(after, file).toContain(file)
  })

  it("isn't whole when this writer's own file names a missing version file", async () => {
    const p = await project('own-waiting')
    const file = path.join(p.other, 'shop', 'workflow', 'w_a.jsonl')
    const lines = await readFile(file, 'utf8')
    await writeFile(file, lines + JSON.stringify({ id: 'a9', at: '2026-11-09T12:00:00.000Z', writer: 'w_a', type: 'workflow_changed', reason: 'r', workflow_file: 'workflows/9.9.9.json' }) + '\n')
    commit(p.other, 'w_a, before its version file')
    const publisher = p.publisher()
    await publisher.importKeyedEvents()
    expect((await publisher.localEvents()).ownWaitingFor).toEqual(['workflows/9.9.9.json'])
  })

  it('refuses a layout newer than it knows', async () => {
    const p = await project('newer')
    const pin = path.join(p.other, 'shop', 'drillmaster.json')
    await writeFile(pin, JSON.stringify({ ...JSON.parse(await readFile(pin, 'utf8')), layout: 3 }) + '\n')
    commit(p.other, 'layout 3')
    const publisher = p.publisher()
    await publisher.importKeyedEvents().catch(() => {})
    await expect(publisher.localEvents()).rejects.toThrow(/layout 3/)
  })
})

describe('what a publish pushes', () => {
  it('makes no commit when another writer pushed main and nothing is new here', async () => {
    const p = await project('no-empty-commit')
    await p.publisher().publish(await p.app.events(p.work))
    git(p.other, 'pull', '--quiet')
    await writeFile(path.join(p.other, 'shop', 'note.txt'), 'another machine\n')
    commit(p.other, 'another machine')
    const tip = git(p.remote, 'rev-parse', 'main')
    await p.publisher().publish(await p.app.events(p.work))
    expect(git(p.remote, 'rev-parse', 'main')).toBe(tip)
  })

  it('pushes a commit that an earlier publish made offline', async () => {
    const p = await project('offline-commit')
    await rename(p.remote, `${p.remote}-away`)
    await p.app.hook(p.work, 'SessionStart', { session_id: 's2', source: 'startup' })
    await p.app.callTool(p.work, 'work_item_start', { key: '#1', title: 't', description: 'd' })
    await p.app.idle()
    await rename(`${p.remote}-away`, p.remote)
    expect(git(p.remote, 'ls-tree', '-r', '--name-only', 'main')).not.toMatch(/items\//)
    // Nothing new: the publish pushes what the clone has.
    await p.publisher().publish(await p.app.events(p.work))
    expect(git(p.remote, 'for-each-ref', '--format=%(refname:short)')).toMatch(/drillmaster\//)
  })
})
