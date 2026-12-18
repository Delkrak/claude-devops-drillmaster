import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { appendFile, mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { FileArtifactStore } from '../../src/adapters/artifacts.js'
import { steppingClock, sequentialIds } from '../../src/adapters/clocks.js'
import { DotDrillmasterResolver } from '../../src/adapters/projects.js'
import { JsonlStore } from '../../src/adapters/stores.js'
import { Drillmaster } from '../../src/app.js'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { VERSION } from '../../src/version.js'
import { OBJECTIVE, pinByHand, reviewOf, stageAndApply, tempDir, testPorts } from '../helpers.js'
import { useRepositoryTimeout } from '../repositoryTimeout.js'

// Issue #68: the Drillmaster repository is the only lasting store. The local events.jsonl keeps
// only what this machine hasn't pushed yet, and pushed artifacts leave the machine too.

useRepositoryTimeout()

let root: Awaited<ReturnType<typeof tempDir>>
const git = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
const textOf = (result: { content: { text?: string }[] }) => result.content[0]!.text ?? ''
const check = (rule: string) => [{ rule, accepted: true, evidence: 'checked' }]
const postMortem = { keep: [{ refs: [], text: 'k' }], change: [{ refs: [], text: 'c' }] }
const scripted = { enqueue: () => undefined }

const buildAndShip = [
  {
    change: 'a build stage that runs the tests',
    purpose: 'Owner asked for tests',
    ops: [
      { op: 'add_policy', name: 'test', rules: [{ id: '1.1', rule: 'the tests run green', verified_by: 'the test output' }] },
      { op: 'add_stage', name: 'build', purpose: 'it works', steps: [{ name: 'run the tests', instruction: 'Run npm test.', gate: 'self', rules: ['test 1.1'], report: ['result'] }] },
      { op: 'add_stage', name: 'ship', purpose: 'it is out', steps: [{ name: 'tag it', instruction: 'Tag the release.', gate: 'self', rules: [], report: [] }] },
    ],
  },
]

beforeAll(async () => {
  root = await tempDir('local-buffer')
})
afterAll(() => root.remove())

/** Every event id on every branch of the remote. */
function remoteIds(remote: string) {
  const ids = new Set<string>()
  for (const ref of git(remote, 'for-each-ref', '--format=%(refname)').split('\n').filter(Boolean)) {
    for (const file of git(remote, 'ls-tree', '-r', '--name-only', ref).split('\n').filter((name) => name.endsWith('.jsonl'))) {
      for (const line of git(remote, 'show', `${ref}:${file}`).split('\n').filter(Boolean)) ids.add(JSON.parse(line).id)
    }
  }
  return ids
}

/** A Drillmaster repository, a work folder, and a home whose servers can be started again, as after a restart. */
async function world(name: string) {
  const dir = path.join(root.dir, name)
  const remote = path.join(dir, 'drillmaster.git')
  const work = path.join(dir, 'work')
  await mkdir(work, { recursive: true })
  execFileSync('git', ['init', '--bare', '--quiet', '--initial-branch=main', remote])
  execFileSync('git', ['init', '--quiet'], { cwd: work })
  // One clock and one id sequence per machine: a restarted server goes on from where the last one was.
  const clocks = new Map<string, ReturnType<typeof steppingClock>>()
  const idsOf = new Map<string, ReturnType<typeof sequentialIds>>()
  const homeOf = (writer: string) => path.join(dir, `home-${writer}`, 'projects')
  const server = (writer = 'w_a', options: { mayTrim?: () => boolean } = {}) => {
    const projects = homeOf(writer)
    if (!clocks.has(writer)) clocks.set(writer, steppingClock(writer === 'w_a' ? '2026-11-09T10:00:00Z' : '2026-11-10T10:00:00Z'))
    if (!idsOf.has(writer)) idsOf.set(writer, sequentialIds())
    const ids = idsOf.get(writer)!
    const ports = {
      ...testPorts({ stage_review: [reviewOf(), reviewOf(), reviewOf()] }),
      store: new JsonlStore(projects),
      artifacts: new FileArtifactStore(projects),
      projects: new DotDrillmasterResolver(),
      clock: clocks.get(writer)!,
      ids: { next: (prefix: string) => `${writer}_${ids.next(prefix)}`, secret: () => ids.secret() },
    }
    return new Drillmaster(ports, { repositories: { writer, projectsRoot: projects }, checkLog: true, ...options })
  }
  const app = server()
  const setup = await app.callTool(work, 'workflow_setup', { objective: OBJECTIVE.text, measures: OBJECTIVE.measures, drillmaster_repository: remote, folder: 'shop' })
  expect(setup.isError).toBeUndefined()
  await stageAndApply(app, scripted, work, buildAndShip)
  await app.idle()
  const key = app.projectKeyOf(work)!
  const projectDir = (writer = 'w_a') => path.join(homeOf(writer), key)
  const buffer = async (writer = 'w_a'): Promise<DrillmasterEvent[]> =>
    (await readFile(path.join(projectDir(writer), 'events.jsonl'), 'utf8').catch(() => ''))
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line))
  const start = async (on: Drillmaster, keyOfItem: string, folder = work) => {
    const started = await on.callTool(folder, 'work_item_start', { key: keyOfItem, title: 'the work under test', description: `work on ${keyOfItem}` })
    expect(started.isError, textOf(started)).toBeUndefined()
    return started.structuredContent as { agent_token: string; work_item_id: string }
  }
  return { dir, remote, work, key, app, server, projectDir, buffer, start, homeOf }
}

describe('the local events.jsonl keeps only what the remote lacks (issue #68)', () => {
  it('empties at a stage end, a stop and a delivery; the remote has every event; a restart gives the same events and state', async () => {
    const w = await world('stages')
    const item = await w.start(w.app, '#1')
    await w.app.idle()
    await w.app.hook(w.work, 'UserPromptSubmit', { session_id: 's1', prompt: 'work on #1' })
    for (let i = 0; i < 4; i++) await w.app.hook(w.work, 'PreToolUse', { session_id: 's1', tool_name: 'Bash', tool_use_id: `tu_${i}`, tool_input: { command: 'ls' } })
    expect((await w.buffer()).some((event) => event.type === 'work_trace')).toBe(true)

    const gate = await w.app.callTool(w.work, 'work_item_gate', { token: item.agent_token, step: '1.1', self_check_report: check('test 1.1'), text: 'green' })
    expect(gate.isError, textOf(gate)).toBeUndefined()
    await w.app.idle()
    const onRemote = remoteIds(w.remote)
    const afterStage = await w.buffer()
    expect(afterStage.filter((event) => onRemote.has(event.id))).toEqual([])
    for (const event of await w.app.events(w.work)) expect(onRemote.has(event.id) || afterStage.some((kept) => kept.id === event.id), `${event.type} ${event.id}`).toBe(true)

    await w.app.callTool(w.work, 'work_item_gate', { token: item.agent_token, step: '2.1', self_check_report: [], text: 'tagged' })
    const delivered = await w.app.callTool(w.work, 'work_item_deliver', { token: item.agent_token, post_mortem: postMortem })
    expect(delivered.isError, textOf(delivered)).toBeUndefined()
    await w.app.idle()
    expect(await w.buffer()).toEqual([])
    expect(git(w.remote, 'ls-tree', '-r', '--name-only', 'main')).toContain(`shop/items/${item.work_item_id}/events/w_a.jsonl`)

    const before = { events: await w.app.events(w.work), state: await w.app.state(w.work) }
    const restarted = w.server()
    expect(await restarted.events(w.work)).toStrictEqual(before.events)
    expect(await restarted.state(w.work)).toStrictEqual(before.state)
    expect(JSON.parse(await readFile(path.join(w.projectDir(), 'buffered.json'), 'utf8'))).toEqual({ since: VERSION })
  })

  it('takes a pushed artifact off the machine, and still serves it from the clone', async () => {
    const w = await world('artifacts')
    const item = await w.start(w.app, '#1')
    await writeFile(path.join(w.work, 'shot.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0xff]))
    const gate = await w.app.callTool(w.work, 'work_item_gate', { token: item.agent_token, step: '1.1', self_check_report: check('test 1.1'), text: 'green', artifacts: ['shot.png'] })
    expect(gate.isError, textOf(gate)).toBeUndefined()
    await w.app.idle()
    const handIn = (await w.app.events(w.work)).find((event) => event.type === 'gate_submitted' && event.artifacts?.length)!
    const name = handIn.type === 'gate_submitted' ? handIn.artifacts![0]!.name : ''
    expect(existsSync(path.join(w.projectDir(), 'artifacts', item.work_item_id, name))).toBe(false)
    expect(existsSync(path.join(w.projectDir(), 'artifacts', item.work_item_id))).toBe(false)
    expect((await w.app.artifact(w.key, item.work_item_id, name)).bytes).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0xff]))
    // The next publish keeps the artifact on the item's branch, and its merge puts it on main.
    await w.app.callTool(w.work, 'work_item_gate', { token: item.agent_token, step: '2.1', self_check_report: [], text: 'tagged' })
    await w.app.callTool(w.work, 'work_item_deliver', { token: item.agent_token, post_mortem: postMortem })
    await w.app.idle()
    expect(git(w.remote, 'cat-file', '-s', `main:shop/items/${item.work_item_id}/artifacts/${name}`)).toBe('10')
    expect((await w.server().artifact(w.key, item.work_item_id, name)).bytes).toHaveLength(10)
  })

  it('trims nothing while the pin holds writes, and everything once Owner moves it', async () => {
    const w = await world('pin')
    await mkdir(path.join(w.dir, 'pin-scratch'))
    await pinByHand(w.remote, 'shop', '0.10.0', path.join(w.dir, 'pin-scratch'))
    const behind = w.server()
    await behind.hook(w.work, 'SessionStart', { session_id: 's1', source: 'startup' })
    await behind.idle()
    const item = await w.start(behind, '#1')
    await behind.callTool(w.work, 'work_item_gate', { token: item.agent_token, step: '1.1', self_check_report: check('test 1.1'), text: 'green' })
    await behind.idle()
    const held = await w.buffer()
    expect(held.some((event) => event.type === 'gate_verdict')).toBe(true)
    await behind.hook(w.work, 'UserPromptSubmit', { session_id: 's1', prompt: '/drillmaster:upgrade' })
    expect(await behind.movePin(w.work)).toMatchObject({ moved: true, published: true })
    await behind.idle()
    const onRemote = remoteIds(w.remote)
    expect((await w.buffer()).filter((event) => onRemote.has(event.id))).toEqual([])
    expect((await w.buffer()).length).toBeLessThan(held.length)
  })

  it('pushes and trims at the next start what a stopped server left: pushed but not trimmed, or committed but not pushed', async () => {
    const w = await world('crash')
    const noTrim = w.server('w_a', { mayTrim: () => false })
    const item = await w.start(noTrim, '#1')
    await noTrim.callTool(w.work, 'work_item_gate', { token: item.agent_token, step: '1.1', self_check_report: check('test 1.1'), text: 'green' })
    await noTrim.idle()
    expect(remoteIds(w.remote).has((await w.buffer()).at(-1)!.id)).toBe(true)

    // Committed on the clone, but the remote couldn't be reached.
    const away = `${w.remote}-away`
    await rename(w.remote, away)
    const stop = await noTrim.callTool(w.work, 'work_item_stop', { token: item.agent_token, why: 'lunch' })
    expect(stop.isError, textOf(stop)).toBeUndefined()
    await noTrim.idle()
    await rename(away, w.remote)
    const stopped = (await w.buffer()).find((event) => event.type === 'work_item_stopped')!
    expect(remoteIds(w.remote).has(stopped.id)).toBe(false)

    const next = w.server()
    await next.hook(w.work, 'SessionStart', { session_id: 's2', source: 'startup' })
    await next.idle()
    expect(remoteIds(w.remote).has(stopped.id)).toBe(true)
    const onRemote = remoteIds(w.remote)
    expect((await w.buffer()).filter((event) => onRemote.has(event.id))).toEqual([])
  })

  it('shrinks an old log whose events the remote has, pushes this writer\'s it lacks, and keeps another machine\'s it lacks', async () => {
    const w = await world('old')
    const old = w.server('w_a', { mayTrim: () => false })
    const item = await w.start(old, '#1')
    await old.callTool(w.work, 'work_item_gate', { token: item.agent_token, step: '1.1', self_check_report: check('test 1.1'), text: 'green' })
    await old.idle()
    const lines = (await w.buffer()).length
    // A 0.24 log also holds what it imported, and events written before writers had names.
    const unnamed = { id: 'ev_unnamed', at: '2026-11-09T11:00:00.000Z', type: 'session_registered', session_id: 's_old', source: 'startup', drillmaster_version: '0.9.0' }
    const otherMachine = { id: 'ev_lost', at: '2026-11-09T11:00:01.000Z', type: 'session_registered', session_id: 's_lost', source: 'startup', writer: 'w_gone', drillmaster_version: '0.24.0' }
    await appendFile(path.join(w.projectDir(), 'events.jsonl'), JSON.stringify(unnamed) + '\n' + JSON.stringify(otherMachine) + '\n')
    expect(lines).toBeGreaterThan(1)

    const upgraded = w.server()
    const brief = await upgraded.hook(w.work, 'SessionStart', { session_id: 's2', source: 'startup' })
    expect(brief.stored).toBeGreaterThan(0)
    await upgraded.idle()
    expect(remoteIds(w.remote).has('ev_unnamed')).toBe(true)
    expect(git(w.remote, 'show', 'main:shop/sessions/w_a.jsonl')).toContain('ev_unnamed')
    await upgraded.hook(w.work, 'SessionStart', { session_id: 's3', source: 'startup' })
    await upgraded.idle()
    expect((await w.buffer()).map((event) => event.id)).toContain('ev_lost')
    const onRemote = remoteIds(w.remote)
    expect((await w.buffer()).filter((event) => onRemote.has(event.id))).toEqual([])
    const later = await upgraded.hook(w.work, 'SessionStart', { session_id: 's4', source: 'startup' })
    expect(JSON.stringify(later.output)).toMatch(/1 event that the Drillmaster repository doesn't have is kept on this machine/)
    expect((await upgraded.events(w.work)).some((event) => event.id === 'ev_lost')).toBe(true)
    expect(existsSync(path.join(w.projectDir(), 'buffered.json'))).toBe(true)
  })

  it('stores nothing while the clone can\'t be read, says why, and goes on once it can', async () => {
    const w = await world('broken')
    const item = await w.start(w.app, '#1')
    await w.app.idle()
    // A clone whose objects are gone, and a remote out of reach, so no fetch mends it.
    const clone = path.join(w.projectDir(), 'repository.git')
    await rename(path.join(clone, 'objects'), path.join(clone, 'objects-away'))
    await mkdir(path.join(clone, 'objects'))
    await rename(w.remote, `${w.remote}-away`)

    const broken = w.server()
    const brief = await broken.hook(w.work, 'SessionStart', { session_id: 's2', source: 'startup' })
    expect(brief.stored).toBe(0)
    expect(JSON.stringify(brief.output)).toMatch(/can't read this project's clone of its Drillmaster repository/)
    expect((await broken.hook(w.work, 'PreToolUse', { session_id: 's2', tool_name: 'Bash', tool_use_id: 'tu_x', tool_input: { command: 'ls' } })).stored).toBe(0)
    expect(textOf(await broken.callTool(w.work, 'work_item_start', { key: '#2', title: 't', description: 'd' }))).toMatch(/stores nothing until it can/)
    // query_logs answers nothing from a partial log either (issue #74).
    expect(textOf(await broken.callTool(w.work, 'query_logs', {}))).toMatch(/stores nothing until it can/)
    await writeFile(path.join(w.work, 'shot.png'), Buffer.from([1, 2, 3]))
    const handIn = await broken.callTool(w.work, 'work_item_report', { token: item.agent_token, kind: 'assumption', text: 'a', artifacts: ['shot.png'] })
    expect(textOf(handIn)).toMatch(/stores nothing until it can/)
    expect(existsSync(path.join(w.projectDir(), 'artifacts'))).toBe(false)
    await broken.hook(w.work, 'UserPromptSubmit', { session_id: 's2', prompt: '/drillmaster:upgrade' })
    await expect(broken.movePin(w.work)).rejects.toThrow(/stores nothing until it can.*Nothing moved/)
    const setupAgain = await broken.callTool(w.work, 'workflow_setup', { objective: 'x', measures: OBJECTIVE.measures, drillmaster_repository: w.remote, folder: 'shop' })
    expect(textOf(setupAgain)).toMatch(/stores nothing until it can/)

    // A clone made again is read at the next session's start.
    await rename(`${w.remote}-away`, w.remote)
    await rm(clone, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
    const fixed = await broken.hook(w.work, 'SessionStart', { session_id: 's3', source: 'startup' })
    expect(fixed.stored).toBeGreaterThan(0)
    await broken.idle()
    expect((await broken.state(w.work)).workItems[item.work_item_id]?.key).toBe('#1')
    expect((await broken.callTool(w.work, 'work_item_start', { key: '#2', title: 't', description: 'd' })).isError).toBeUndefined()
  })

  it("puts on main the events another machine left out when it merged and deleted their item's branch, and doesn't bring the branch back", async () => {
    const w = await world('merged-elsewhere')
    const item = await w.start(w.app, '#1')
    await w.app.callTool(w.work, 'work_item_gate', { token: item.agent_token, step: '1.1', self_check_report: check('test 1.1'), text: 'green' })
    await w.app.idle()
    const branch = `drillmaster/${item.work_item_id}`
    // What another machine saw of the branch: everything up to here.
    const seenElsewhere = git(w.remote, 'rev-parse', branch)

    // This machine pushes its last events to the branch, and they leave its buffer.
    await w.app.hook(w.work, 'PreToolUse', { session_id: 's1', tool_name: 'Bash', tool_use_id: 'tu_last', tool_input: { command: 'ls' } })
    const stop = await w.app.callTool(w.work, 'work_item_stop', { token: item.agent_token, why: 'lunch' })
    expect(stop.isError, textOf(stop)).toBeUndefined()
    await w.app.idle()
    const stopped = (await w.app.events(w.work)).find((event) => event.type === 'work_item_stopped')!
    expect(remoteIds(w.remote).has(stopped.id)).toBe(true)
    expect((await w.buffer()).map((event) => event.id)).not.toContain(stopped.id)

    // The other machine merges the branch as it saw it into main, and deletes the branch.
    const elsewhere = path.join(w.dir, 'elsewhere')
    git(w.dir, 'clone', '--quiet', w.remote, elsewhere)
    git(elsewhere, 'checkout', '--quiet', seenElsewhere, '--', `shop/items/${item.work_item_id}`)
    git(elsewhere, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '--quiet', '-m', `${item.work_item_id} merged on another machine`)
    git(elsewhere, 'push', '--quiet', 'origin', 'main', `:${branch}`)
    expect(git(w.remote, 'show', `main:shop/items/${item.work_item_id}/events/w_a.jsonl`)).not.toContain(stopped.id)

    // This machine's next push puts its events on main, and the branch stays deleted.
    await w.start(w.app, '#2')
    await w.app.idle()
    expect(git(w.remote, 'show', `main:shop/items/${item.work_item_id}/events/w_a.jsonl`)).toContain(stopped.id)
    expect(git(w.remote, 'for-each-ref', '--format=%(refname:short)').split('\n')).not.toContain(branch)
    const onRemote = remoteIds(w.remote)
    for (const event of await w.app.events(w.work)) expect(onRemote.has(event.id) || (await w.buffer()).some((kept) => kept.id === event.id), `${event.type} ${event.id}`).toBe(true)
  })

  it('keeps two machines apart: neither trims the other\'s events, and each sees both', async () => {
    const w = await world('two')
    const second = path.join(w.dir, 'second')
    await mkdir(second)
    await writeFile(path.join(second, '.drillmaster'), await readFile(path.join(w.work, '.drillmaster'), 'utf8'))
    const machineB = w.server('w_b')
    await machineB.hook(second, 'SessionStart', { session_id: 'b1', source: 'startup' })
    await machineB.idle()
    const a = await w.start(w.app, '#1')
    const b = await w.start(machineB, '#2', second)
    await w.app.callTool(w.work, 'work_item_gate', { token: a.agent_token, step: '1.1', self_check_report: check('test 1.1'), text: 'green' })
    await machineB.callTool(second, 'work_item_gate', { token: b.agent_token, step: '1.1', self_check_report: check('test 1.1'), text: 'green' })
    await Promise.all([w.app.idle(), machineB.idle()])
    await w.app.hook(w.work, 'SessionStart', { session_id: 'a2', source: 'startup' })
    await machineB.hook(second, 'SessionStart', { session_id: 'b2', source: 'startup' })
    await Promise.all([w.app.idle(), machineB.idle()])
    const onRemote = remoteIds(w.remote)
    for (const writer of ['w_a', 'w_b']) expect((await w.buffer(writer)).filter((event) => onRemote.has(event.id))).toEqual([])
    expect(Object.keys((await w.app.state(w.work)).workItems).sort()).toEqual([a.work_item_id, b.work_item_id].sort())
    expect(Object.keys((await machineB.state(second)).workItems).sort()).toEqual([a.work_item_id, b.work_item_id].sort())
    expect(git(w.remote, 'show', `drillmaster/${b.work_item_id}:shop/items/${b.work_item_id}/events/w_b.jsonl`)).toContain('"gate_verdict"')
    expect(await readdir(w.homeOf('w_b'))).toHaveLength(1)
  })
})
