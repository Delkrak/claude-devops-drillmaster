import { execFileSync } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { RepositoryConflict, RepositoryLayoutTooNew, RepositoryPublisher } from '../../src/adapters/repositoryPublisher.js'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { workflowJson } from '../../src/core/repositoryLayout.js'
import { tempDir } from '../helpers.js'
import { useRepositoryTimeout } from '../repositoryTimeout.js'

useRepositoryTimeout()

let root: Awaited<ReturnType<typeof tempDir>>
let remote: string
let hand: string
const git = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
const filesOnMain = () => git(remote, 'ls-tree', '-r', '--name-only', 'main', 'shop').split('\n').filter(Boolean).sort()
const show = (filePath: string) => git(remote, 'show', `main:${filePath}`)
const place = () => ({ url: remote, folder: 'shop' })
const publisher = (writer: string) => new RepositoryPublisher(path.join(root.dir, `clone-${writer}`), place(), writer)

const workflow = (version: string) => ({ version, objective: { text: 'ship', measures: [] }, stages: [], policies: [] }) as never
let clock = 0
const event = (writer: string, fields: Record<string, unknown>) =>
  ({ id: `${writer}_${++clock}`, at: new Date(Date.UTC(2026, 11, 10, 12, 0, clock)).toISOString(), writer, ...fields }) as unknown as DrillmasterEvent
const jsonl = (events: readonly DrillmasterEvent[]) => events.map((one) => JSON.stringify(one)).join('\n') + '\n'
const ids = (events: readonly DrillmasterEvent[]) => events.map((one) => one.id).sort()

/** Commits files on the remote's main by hand, as another machine or an older Drillmaster would. */
async function commitByHand(files: Record<string, string>, message: string, branch = 'main') {
  git(hand, 'fetch', '--quiet', 'origin')
  if (git(hand, 'ls-remote', 'origin', `refs/heads/${branch}`)) git(hand, 'checkout', '--quiet', '-B', branch, `origin/${branch}`)
  else git(hand, 'checkout', '--quiet', '-B', branch)
  for (const [filePath, text] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(hand, filePath)), { recursive: true })
    await writeFile(path.join(hand, filePath), text)
  }
  git(hand, 'add', '-A')
  git(hand, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '--quiet', '-m', message)
  git(hand, 'push', '--quiet', 'origin', branch)
}

beforeEach(async () => {
  root = await tempDir('repository-layout-move')
  remote = path.join(root.dir, 'drillmaster.git')
  execFileSync('git', ['init', '--bare', '--quiet', '--initial-branch=main', remote])
  hand = path.join(root.dir, 'hand')
  git(root.dir, 'clone', '--quiet', remote, hand)
  clock = 0
})
afterEach(() => root.remove())

/** A repository in layout 1, as Drillmaster 0.9 left it: writer w_a, plus another writer w_b's old files. */
async function layoutOne() {
  const started = event('w_a', { type: 'project_initialized', dir: '/w', workflow: workflow('0.0.0') })
  const changed = event('w_a', { type: 'workflow_changed', workflow: workflow('1.0.0'), reason: 'r' })
  const session = event('w_a', { type: 'session_registered', session_id: 's1', source: 'startup' })
  const trace = event('w_a', { type: 'work_trace', work_item_id: null, session_id: 's1', hook: 'Stop', stage: null, step: null })
  const item = event('w_a', { type: 'work_item_started', work_item_id: 'wi_1', issue: '#1', description: 'd', workflow_version: '1.0.0' })
  const itemTrace = event('w_a', { type: 'work_trace', work_item_id: 'wi_1', session_id: 's1', hook: 'Stop', stage: 1, step: 1 })
  const theirs = event('w_b', { type: 'session_registered', session_id: 's2', source: 'startup' })
  await commitByHand(
    {
      'shop/drillmaster.json': JSON.stringify({ drillmaster_version: '0.9.0' }, null, 2) + '\n',
      'shop/workflow.json': workflowJson(workflow('1.0.0')),
      'shop/project/w_a.jsonl': jsonl([started, changed, session, trace]),
      'shop/items/wi_1/w_a.jsonl': jsonl([item, itemTrace]),
      'shop/project/w_b.jsonl': jsonl([theirs]),
    },
    'layout 1',
  )
  return { ours: [started, changed, session, trace, item, itemTrace], theirs: [theirs] }
}

describe('an existing repository moves to the new layout on its own', () => {
  it("moves this writer's files at its next publish, marks the layout first, and leaves another writer's files", async () => {
    const { ours, theirs } = await layoutOne()
    const before = await publisher('w_a').importEvents()
    expect(ids(before)).toEqual(ids([...ours, ...theirs]))

    await publisher('w_a').publish([...ours, ...theirs])

    expect(filesOnMain()).toEqual([
      'shop/drillmaster.json',
      'shop/items/wi_1/events/w_a.jsonl',
      'shop/items/wi_1/traces/w_a.jsonl',
      'shop/project/w_b.jsonl',
      'shop/sessions/w_a.jsonl',
      'shop/traces/2026-12-10/w_a.jsonl',
      'shop/workflow/w_a.jsonl',
      'shop/workflows/0.0.0.json',
      'shop/workflows/1.0.0.json',
    ])
    expect(JSON.parse(show('shop/drillmaster.json'))).toEqual({ drillmaster_version: '0.9.0', layout: 2 })
    const log = git(remote, 'log', '--format=%s', 'main').split('\n')
    expect(log).toEqual(['Drillmaster: project events, moved to layout 2', 'shop: layout 2', 'layout 1'])
    const moved = git(remote, 'show', '--name-status', '--no-renames', '--format=', 'main').split('\n').sort()
    expect(moved).toEqual(expect.arrayContaining(['D\tshop/project/w_a.jsonl', 'D\tshop/workflow.json', 'D\tshop/items/wi_1/w_a.jsonl', 'A\tshop/workflows/0.0.0.json', 'A\tshop/workflow/w_a.jsonl', 'A\tshop/items/wi_1/traces/w_a.jsonl']))

    const after = await publisher('w_c').importEvents()
    expect(ids(after)).toEqual(ids([...ours, ...theirs]))
    expect(after.find((one) => one.type === 'workflow_changed')).toMatchObject({ workflow: { version: '1.0.0' } })
    expect(after.find((one) => one.type === 'workflow_changed')).not.toHaveProperty('workflow_file')
  })

  it("moves another writer's files only when that writer publishes, and an old item branch imports each event once", async () => {
    const { ours, theirs } = await layoutOne()
    const open = event('w_a', { type: 'work_item_started', work_item_id: 'wi_2', issue: '#2', description: 'd', workflow_version: '1.0.0' })
    await commitByHand({ 'shop/items/wi_2/w_a.jsonl': jsonl([open]) }, 'wi_2 at step 1.1', 'drillmaster/wi_2')
    await publisher('w_a').publish([...ours, ...theirs, open])
    await publisher('w_b').publish([...ours, ...theirs, open])
    expect(filesOnMain()).not.toContain('shop/project/w_b.jsonl')
    expect(filesOnMain()).toContain('shop/sessions/w_b.jsonl')
    expect(git(remote, 'ls-tree', '-r', '--name-only', 'drillmaster/wi_2', 'shop/items/wi_2')).toBe('shop/items/wi_2/events/w_a.jsonl')
    // The branch was cut from main before the move, so it still carries layout 1's project files.
    expect(git(remote, 'ls-tree', '-r', '--name-only', 'drillmaster/wi_2', 'shop')).toContain('shop/project/w_a.jsonl')
    const imported = await publisher('w_c').importEvents()
    expect(new Set(ids(imported))).toEqual(new Set(ids([...ours, ...theirs, open])))
  })
})

describe('a push another machine got in before', () => {
  it("still moves this writer's files, and keeps what the other machine pushed", async () => {
    const { ours, theirs } = await layoutOne()
    const moving = publisher('w_a')
    const gitOf = (moving as unknown as { git: { push: (...args: unknown[]) => Promise<void> } }).git
    const push = gitOf.push.bind(gitOf)
    let raced = false
    gitOf.push = async (...args) => {
      if (!raced) {
        raced = true
        await commitByHand({ 'shop/sessions/w_b.jsonl': jsonl(theirs) }, 'w_b moves first')
      }
      return push(...args)
    }
    await moving.publish([...ours, ...theirs])
    expect(raced).toBe(true)
    expect(filesOnMain()).toEqual(expect.arrayContaining(['shop/sessions/w_b.jsonl', 'shop/project/w_b.jsonl', 'shop/workflow/w_a.jsonl', 'shop/items/wi_1/events/w_a.jsonl']))
    expect(filesOnMain()).not.toContain('shop/project/w_a.jsonl')
    expect(filesOnMain()).not.toContain('shop/workflow.json')
    expect(filesOnMain()).not.toContain('shop/items/wi_1/w_a.jsonl')
  })

  it("never lays an old copy of its file in another project's folder over a newer one", async () => {
    await publisher('w_a').setUp(workflow('0.0.0'), '0.10.0')
    await commitByHand({ 'other/sessions/w_a.jsonl': '{"id":"o1"}\n' }, 'project other, first')
    const shop = publisher('w_a')
    const started = event('w_a', { type: 'session_registered', session_id: 's1', source: 'startup' })
    await shop.publish([started])
    await commitByHand({ 'other/sessions/w_a.jsonl': '{"id":"o1"}\n{"id":"o2"}\n' }, 'project other, later')
    await shop.publish([started, event('w_a', { type: 'session_registered', session_id: 's2', source: 'startup' })])
    expect(git(remote, 'show', 'main:other/sessions/w_a.jsonl')).toBe('{"id":"o1"}\n{"id":"o2"}')
    expect(show('shop/sessions/w_a.jsonl').split('\n')).toHaveLength(2)
  })

  it("puts later events of an item another machine merged on main, though this machine's main hasn't caught up", async () => {
    await publisher('w_a').setUp(workflow('0.0.0'), '0.10.0')
    const item = event('w_b', { type: 'work_item_started', work_item_id: 'wi_5', issue: '#5', description: 'd', workflow_version: '0.0.0' })
    const late = publisher('w_a')
    await late.publish([])
    await commitByHand({ 'shop/items/wi_5/events/w_b.jsonl': jsonl([item]) }, 'wi_5 (#5): delivered')
    await late.importEvents()
    await late.publish([item, event('w_a', { type: 'owner_commented', work_item_id: 'wi_5', question: 'q', comment: 'late' })])
    expect(show('shop/items/wi_5/events/w_a.jsonl')).toContain('"late"')
    expect(git(remote, 'for-each-ref', '--format=%(refname:short)', 'refs/heads/drillmaster')).toBe('')
  })
})

describe('the workflow versions on main', () => {
  it('checks the next version against an old repository with only workflow.json, and compares versions as numbers', async () => {
    await layoutOne()
    await expect(publisher('w_a').pushWorkflow(workflow('0.0.0'), workflow('2.0.0'), 'x')).rejects.toThrow(/version 1.0.0, not 0.0.0/)
    await publisher('w_a').pushWorkflow(workflow('1.0.0'), workflow('9.0.0'), 'workflow 9.0.0')
    await publisher('w_a').pushWorkflow(workflow('9.0.0'), workflow('10.0.0'), 'workflow 10.0.0')
    await expect(publisher('w_a').pushWorkflow(workflow('9.0.0'), workflow('9.1.0'), 'x')).rejects.toThrow(/version 10.0.0, not 9.0.0/)
    expect(JSON.parse(show('shop/drillmaster.json'))).toMatchObject({ layout: 2 })
  })

  it('refuses the second machine that makes the same next version, and never replaces its file', async () => {
    await layoutOne()
    await publisher('w_a').pushWorkflow(workflow('1.0.0'), workflow('2.0.0'), 'a makes 2.0.0')
    const theirs = { ...(workflow('2.0.0') as object), objective: { text: 'other', measures: [] } } as never
    await expect(publisher('w_b').pushWorkflow(workflow('1.0.0'), theirs, 'b makes 2.0.0')).rejects.toBeInstanceOf(RepositoryConflict)
    expect(JSON.parse(show('shop/workflows/2.0.0.json'))).toMatchObject({ objective: { text: 'ship' } })
  })

  it('holds a slim event whose version file is not there yet, and what follows it, until the next import', async () => {
    await publisher('w_a').setUp(workflow('0.0.0'), '0.10.0')
    const early = event('w_b', { type: 'session_registered', session_id: 's1', source: 'startup' })
    const changed = { ...(event('w_b', { type: 'workflow_changed', reason: 'r' }) as object), workflow_file: 'workflows/1.0.0.json' }
    const later = event('w_b', { type: 'session_registered', session_id: 's2', source: 'startup' })
    await commitByHand({ 'shop/workflow/w_b.jsonl': JSON.stringify(changed) + '\n', 'shop/sessions/w_b.jsonl': jsonl([early, later]) }, 'b, before its version file')
    const waiting = publisher('w_c')
    expect(ids(await waiting.importEvents())).toEqual([early.id])
    expect(waiting.waitingFor).toEqual(['workflows/1.0.0.json'])
    await commitByHand({ 'shop/workflows/1.0.0.json': workflowJson(workflow('1.0.0')) }, 'the version file')
    const second = await publisher('w_c').importEvents()
    expect(second.map((one) => one.id)).toEqual(expect.arrayContaining([early.id, (changed as unknown as DrillmasterEvent).id, later.id]))
    expect(second.find((one) => one.type === 'workflow_changed')).toMatchObject({ workflow: { version: '1.0.0' } })
  })
})

describe('the layout marker in the pin file', () => {
  it('keeps the layout when the pin changes, and refuses a version from before the layout', async () => {
    await publisher('w_a').setUp(workflow('0.0.0'), '0.10.0')
    await publisher('w_a').pushPin('0.10.3')
    expect(JSON.parse(show('shop/drillmaster.json'))).toEqual({ drillmaster_version: '0.10.3', layout: 2 })
    await expect(publisher('w_a').pushPin('0.9.0')).rejects.toThrow(/Drillmaster 0.9.0 doesn't know layout 2 .* pin 0.10.0 or later/)
  })

  it('keeps both a pin change and the layout marker that race each other', async () => {
    await layoutOne()
    const marking = publisher('w_a')
    // Another machine pins a new version after this one read the pin, just before its push lands.
    const gitOf = (marking as unknown as { git: { tryPush: (branch: string) => Promise<boolean> } }).git
    const tryPush = gitOf.tryPush.bind(gitOf)
    let raced = false
    gitOf.tryPush = async (branch) => {
      if (!raced) {
        raced = true
        await commitByHand({ 'shop/drillmaster.json': JSON.stringify({ drillmaster_version: '0.10.1' }, null, 2) + '\n' }, 'pin 0.10.1')
      }
      return tryPush(branch)
    }
    await marking.publish([])
    expect(raced).toBe(true)
    expect(JSON.parse(show('shop/drillmaster.json'))).toEqual({ drillmaster_version: '0.10.1', layout: 2 })
  })

  it('writes nothing to, and reads nothing from, a repository in a newer layout', async () => {
    await commitByHand(
      { 'shop/drillmaster.json': JSON.stringify({ drillmaster_version: '0.12.0', layout: 3 }, null, 2) + '\n', 'shop/future/w_x.jsonl': '{"id":"x1","at":"2026-12-10T00:00:00.000Z","type":"session_registered"}\n' },
      'layout 3',
    )
    const tip = git(remote, 'rev-parse', 'main')
    const ours = [event('w_a', { type: 'session_registered', session_id: 's1', source: 'startup' })]
    await expect(publisher('w_a').publish(ours)).rejects.toBeInstanceOf(RepositoryLayoutTooNew)
    await expect(publisher('w_a').pushWorkflow(workflow('0.0.0'), workflow('1.0.0'), 'x')).rejects.toThrow(/layout 3, newer than layout 2 .* writes nothing there/)
    await expect(publisher('w_a').pushPin('0.12.0')).rejects.toBeInstanceOf(RepositoryLayoutTooNew)
    await expect(publisher('w_a').importEvents()).rejects.toBeInstanceOf(RepositoryLayoutTooNew)
    expect(git(remote, 'rev-parse', 'main')).toBe(tip)
  })
})
