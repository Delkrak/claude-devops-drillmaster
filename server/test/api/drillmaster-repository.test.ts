import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DotDrillmasterResolver, projectKey } from '../../src/adapters/projects.js'
import { steppingClock } from '../../src/adapters/clocks.js'
import { RepositoryPublisher } from '../../src/adapters/repositoryPublisher.js'
import { Drillmaster } from '../../src/app.js'
import { VERSION } from '../../src/version.js'
import { workflowZero } from '../../src/core/workflow.js'
import { FINDINGS, OBJECTIVE, reviewOf, stageAndApply, tempDir, testPorts } from '../helpers.js'
import { useRepositoryTimeout } from '../repositoryTimeout.js'

useRepositoryTimeout()

let root: Awaited<ReturnType<typeof tempDir>>
let drillmasterRepository: string
let work: string
let app: Drillmaster
const git = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
const branchesOf = (repo: string) => git(repo, 'for-each-ref', '--format=%(refname:short)').split('\n').filter(Boolean).sort()
const check = (rule: string) => [{ rule, accepted: true, evidence: 'checked' }]
const textOf = (result: { content: { text?: string }[] }) => result.content[0]!.text ?? ''

const testRule = { id: '1.1', rule: 'the tests run green', verified_by: 'the test output' }
const buildAndShip = [
  {
    change: 'a build stage that runs the tests',
    purpose: 'Owner asked for tests',
    ops: [
        { op: 'add_policy', name: 'test', rules: [testRule] },
        { op: 'add_stage', name: 'build', purpose: 'it works', steps: [{ name: 'run the tests', instruction: 'Run npm test.', gate: 'self', rules: ['test 1.1'], report: ['result'] }] },
        { op: 'add_stage', name: 'ship', purpose: 'it is out', steps: [{ name: 'tag it', instruction: 'Tag the release.', gate: 'self', rules: [], report: [] }] },
    ],
  },
]
const timeIt = [{ change: 'time it', ops: [{ op: 'set_objective', measures: ['minutes_per_item'] }] }]
/** The machine's reviewer is scripted up front: stageAndApply has nothing to enqueue. */
const scripted = { enqueue: () => undefined }
const postMortem = { keep: [{ refs: [], text: 'k' }], change: [{ refs: [], text: 'c' }], experiment_reflections: [] }

const tokenByIssue: Record<string, string> = {}

async function startItem(key: string) {
  const started = await app.callTool(work, 'work_item_start', { key, title: 'the work under test', description: `work on ${key}` })
  const { agent_token: token, work_item_id: workItemId } = started.structuredContent as { agent_token: string; work_item_id: string }
  tokenByIssue[key] = token
  return { token, workItemId }
}

const machine = (writer: string, script: Record<string, unknown[]> = {}) => {
  const ports = { ...testPorts(script), projects: new DotDrillmasterResolver() }
  // Machine B comes later in the day: its words are said after what machine A wrote.
  if (writer === 'w_b') ports.clock = steppingClock('2026-11-10T10:00:00Z')
  // Sequential ids would repeat another machine's; real servers use random ones.
  const ids = ports.ids
  ports.ids = { next: (prefix) => `${writer}_${ids.next(prefix)}`, secret: () => ids.secret() }
  return new Drillmaster(ports, { repositories: { writer, projectsRoot: path.join(root.dir, `home-${writer}`, 'projects') } })
}

beforeAll(async () => {
  root = await tempDir('drillmaster-repository-api')
  drillmasterRepository = path.join(root.dir, 'drillmaster.git')
  execFileSync('git', ['init', '--bare', '--quiet', '--initial-branch=main', drillmasterRepository])
  work = path.join(root.dir, 'work')
  await mkdir(work)
  execFileSync('git', ['init', '--quiet'], { cwd: work })
  app = machine('w_a', { retrospective: [FINDINGS, FINDINGS], stage_review: [reviewOf(), reviewOf('minutes_per_item')], post_mortem: [postMortem, postMortem] })
})
afterAll(() => root.remove())

describe('a project kept in its Drillmaster repository', () => {
  it('traces nothing in a folder without .drillmaster, where setup is the only tool', async () => {
    expect(await app.hook(work, 'SessionStart', { session_id: 's0', source: 'startup' })).toEqual({ stored: 0, output: undefined })
    expect(textOf(await app.callTool(work, 'work_item_start', { key: '#1', title: 'the work item under test', description: 'd' }))).toMatch(/not a Drillmaster project: it has no .drillmaster file/)
  })

  it('sets up by pushing the pin and workflow 0.0.0 to main first, then naming the repository in .drillmaster', async () => {
    const setup = await app.callTool(work, 'workflow_setup', { objective: OBJECTIVE.text, measures: OBJECTIVE.measures, drillmaster_repository: drillmasterRepository, folder: 'shop' })
    expect(setup.isError).toBeUndefined()
    await app.idle()
    expect(JSON.parse(await readFile(path.join(work, '.drillmaster'), 'utf8'))).toEqual({ drillmaster_repository: drillmasterRepository, folder: 'shop' })
    expect(JSON.parse(git(drillmasterRepository, 'show', 'main:shop/drillmaster.json'))).toEqual({ drillmaster_version: VERSION, layout: 2 })
    expect(JSON.parse(git(drillmasterRepository, 'show', 'main:shop/workflows/0.0.0.json'))).toMatchObject({ version: '0.0.0', objective: OBJECTIVE })
    const started = JSON.parse(git(drillmasterRepository, 'show', 'main:shop/workflow/w_a.jsonl'))
    expect(started).toMatchObject({ type: 'project_initialized', workflow_file: 'workflows/0.0.0.json' })
    expect(started.workflow).toBeUndefined()
    expect(git(drillmasterRepository, 'ls-tree', '-r', '--name-only', 'main', 'shop')).not.toMatch(/shop\/workflow\.json|shop\/project\//)
  })

  it('refuses a repository that does not take a push, and a folder that holds a project, writing nothing', async () => {
    const other = path.join(root.dir, 'other')
    await mkdir(other)
    const nowhere = await app.callTool(other, 'workflow_setup', { objective: 'x', measures: OBJECTIVE.measures, drillmaster_repository: path.join(root.dir, 'nowhere.git') })
    expect(textOf(nowhere)).toMatch(/does not take a push/)
    const taken = await app.callTool(other, 'workflow_setup', { objective: 'x', measures: OBJECTIVE.measures, drillmaster_repository: drillmasterRepository, folder: 'shop' })
    expect(textOf(taken)).toMatch(/Folder "shop" of .* already holds a Drillmaster project/)
    expect(existsSync(path.join(other, '.drillmaster'))).toBe(false)
    const moved = await app.callTool(work, 'workflow_setup', { objective: 'x', measures: OBJECTIVE.measures, drillmaster_repository: drillmasterRepository, folder: 'elsewhere' })
    expect(textOf(moved)).toMatch(/belongs to the project in .* \(folder shop\), as its .drillmaster says/)
  })

  it('refuses a folder with an old .drillmaster folder before it pushes anything, saying what to do', async () => {
    const old = path.join(root.dir, 'old-coach')
    await mkdir(path.join(old, '.drillmaster'), { recursive: true })
    const refused = await app.callTool(old, 'workflow_setup', { objective: OBJECTIVE.text, measures: OBJECTIVE.measures, drillmaster_repository: drillmasterRepository, folder: 'old-coach' })
    expect(textOf(refused)).toMatch(/has a .drillmaster folder, left by an older Drillmaster .* Move it out of the way or delete it, then run setup again/)
    expect(git(drillmasterRepository, 'ls-tree', '-r', '--name-only', 'main', 'old-coach')).toBe('')
  })

  it('finishes a setup that pushed to main and then failed before it linked the work folder', async () => {
    const half = path.join(root.dir, 'half')
    await mkdir(half)
    const place = { url: drillmasterRepository, folder: 'half' }
    await RepositoryPublisher.forProject(path.join(root.dir, 'home-w_a', 'projects'), projectKey(place), place, 'w_a').setUp(workflowZero(OBJECTIVE as never), VERSION)
    expect(JSON.parse(git(drillmasterRepository, 'show', 'main:half/workflows/0.0.0.json'))).toMatchObject({ version: '0.0.0' })
    const again = await app.callTool(half, 'workflow_setup', { objective: OBJECTIVE.text, measures: OBJECTIVE.measures, drillmaster_repository: drillmasterRepository, folder: 'half' })
    expect(again.isError).toBeUndefined()
    expect(JSON.parse(await readFile(path.join(half, '.drillmaster'), 'utf8'))).toEqual({ drillmaster_repository: drillmasterRepository, folder: 'half' })
    expect(textOf(await app.callTool(half, 'workflow_get', {}))).not.toMatch(/no workflow yet/)
    const otherObjective = await app.callTool(path.join(root.dir, 'other'), 'workflow_setup', { objective: 'something else', measures: OBJECTIVE.measures, drillmaster_repository: drillmasterRepository, folder: 'half' })
    expect(textOf(otherObjective)).toMatch(/Folder "half" of .* already holds a Drillmaster project/)
  })

  it('pushes each workflow change to main before it applies, so main has the workflow history', async () => {
    await app.callTool(work, 'workflow_retrospective', {})
    const applied = await stageAndApply(app, scripted, work, buildAndShip)
    expect(applied.structuredContent).toMatchObject({ workflow_version: '1.0.0' })
    expect(JSON.parse(git(drillmasterRepository, 'show', 'main:shop/workflows/1.0.0.json'))).toMatchObject({ version: '1.0.0', stages: [{ name: 'build' }, { name: 'ship' }] })
    expect(git(drillmasterRepository, 'log', '--format=%s', 'main', '--', 'shop/workflows').split('\n')).toEqual([expect.stringMatching(/^workflow 1\.0\.0: staged in \w+: a build stage that runs the tests$/), 'shop: set up, workflow 0.0.0'])
    await app.idle()
    const changed = git(drillmasterRepository, 'show', 'main:shop/workflow/w_a.jsonl').split('\n').map((line) => JSON.parse(line))
    expect(changed.at(-1)).toMatchObject({ type: 'workflow_changed', workflow_file: 'workflows/1.0.0.json' })
    expect(changed.at(-1).workflow).toBeUndefined()
    const retroFolders = git(drillmasterRepository, 'ls-tree', '--name-only', 'main', 'shop/retrospectives/')
    expect(retroFolders.split('\n')).toHaveLength(1)
    expect(git(drillmasterRepository, 'show', `main:${retroFolders}/w_a.jsonl`)).toContain('"retrospective_ran"')
    expect(git(drillmasterRepository, 'show', 'main:shop/sessions/w_a.jsonl')).toContain('"session_registered"')
  })

  it("doesn't apply a change main didn't take, because another machine changed the workflow first", async () => {
    const elsewhere = path.join(root.dir, 'elsewhere')
    git(root.dir, 'clone', '--quiet', drillmasterRepository, elsewhere)
    const onMain = JSON.parse(await readFile(path.join(elsewhere, 'shop', 'workflows', '1.0.0.json'), 'utf8'))
    await writeFile(path.join(elsewhere, 'shop', 'workflows', '1.1.0.json'), JSON.stringify({ ...onMain, version: '1.1.0' }, null, 2) + '\n')
    git(elsewhere, 'add', '.')
    git(elsewhere, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '--quiet', '-m', 'workflow 1.1.0 from another machine')
    git(elsewhere, 'push', '--quiet', 'origin', 'main')

    await app.callTool(work, 'workflow_retrospective', {})
    const refused = await stageAndApply(app, scripted, work, timeIt)
    expect(textOf(refused)).toMatch(/didn't take workflow 1.1.0, so it doesn't apply: The workflow on main is version 1.1.0, not 1.0.0/)
    expect((await app.state(work)).workflow?.version).toBe('1.0.0')
  })

  it('keeps each open work item on its own branch, pushed at each stage end', async () => {
    const one = await startItem('#1')
    const two = await startItem('#2')
    // A start is a publish moment once the whole start is stored: each item has its branch before its first gate.
    await app.idle()
    expect(branchesOf(drillmasterRepository)).toEqual([`drillmaster/${one.workItemId}`, `drillmaster/${two.workItemId}`, 'main'])
    expect(git(drillmasterRepository, 'show', `drillmaster/${one.workItemId}:shop/items/${one.workItemId}/events/w_a.jsonl`)).toContain('"work_item_started"')
    await app.callTool(work, 'work_item_gate', { token: one.token, step: '1.1', self_check_report: check('test 1.1'), text: 'green' })
    await app.callTool(work, 'work_item_gate', { token: two.token, step: '1.1', self_check_report: check('test 1.1'), text: 'green' })
    await app.idle()
    expect(branchesOf(drillmasterRepository)).toEqual([`drillmaster/${one.workItemId}`, `drillmaster/${two.workItemId}`, 'main'])
    expect(git(drillmasterRepository, 'show', `drillmaster/${one.workItemId}:shop/items/${one.workItemId}/events/w_a.jsonl`)).toContain('"gate_verdict"')
    expect(git(drillmasterRepository, 'ls-tree', '-r', '--name-only', 'main')).not.toContain(`items/${one.workItemId}`)
  })

  it('squash-merges a work item into main once its workflow is complete, and deletes its branch', async () => {
    const item = Object.values((await app.state(work)).workItems).find((candidate) => candidate.key === '#1')!
    const itemToken = tokenByIssue['#1']!
    await writeFile(path.join(work, 'shot.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47]))
    await app.callTool(work, 'work_item_gate', { token: itemToken, step: '2.1', self_check_report: [], text: 'tagged', artifacts: ['shot.png'] })
    await app.callTool(work, 'work_item_deliver', { token: itemToken, post_mortem: postMortem })
    await app.idle()
    const handIn = (await app.events(work)).find((event) => event.type === 'gate_submitted' && event.work_item_id === item.work_item_id && event.artifacts)!
    expect(branchesOf(drillmasterRepository)).not.toContain(`drillmaster/${item.work_item_id}`)
    expect(git(drillmasterRepository, 'log', '-1', '--format=%s', 'main')).toBe(`${item.work_item_id} (#1: the work under test): delivered on workflow 1.0.0, 0 gate rejections`)
    expect(git(drillmasterRepository, 'show', `main:shop/items/${item.work_item_id}/events/w_a.jsonl`)).toContain('"post_mortem_written"')
    expect(git(drillmasterRepository, 'cat-file', '-s', `main:shop/items/${item.work_item_id}/artifacts/${handIn.id}-shot.png`)).toBe('4')
  })

  it('gives a second machine the project from its .drillmaster alone, without duplicates', async () => {
    const second = path.join(root.dir, 'second')
    await mkdir(second)
    await writeFile(path.join(second, '.drillmaster'), await readFile(path.join(work, '.drillmaster'), 'utf8'))
    const machineB = machine('w_b')
    await machineB.hook(second, 'SessionStart', { session_id: 'b1', source: 'startup' })
    await machineB.idle()
    await machineB.hook(second, 'SessionStart', { session_id: 'b2', source: 'startup' })
    await machineB.idle()
    const imported = await machineB.events(second)
    expect(new Set(imported.map((event) => event.id)).size).toBe(imported.length)
    const state = await machineB.state(second)
    expect(state.workflow).toMatchObject({ version: '1.0.0' })
    expect(Object.values(state.workItems).map((item) => item.key).sort()).toEqual(['#1', '#2'])
  })

  it("keeps one staged change between machines, in each writer's staged file, apart from the workflow and the project", async () => {
    const second = path.join(root.dir, 'second')
    const machineB = machine('w_b')
    await machineB.hook(second, 'SessionStart', { session_id: 'b3', source: 'startup' })
    await machineB.idle()
    // The change main didn't take is still staged on machine A, and machine B sees it.
    expect((await machineB.state(second)).staged?.changes.map((change) => change.change)).toEqual(['time it'])
    await machineB.hook(second, 'UserPromptSubmit', { session_id: 'b3', prompt: 'change the workflow so' })
    const added = await machineB.callTool(second, 'workflow_stage', { action: 'add', change: 'tag the release by hand', purpose: 'p', ops: [{ op: 'set_objective', text: 'ship it' }], open_items: 'go_through' })
    expect(added.isError).toBeUndefined()
    await machineB.idle()
    const onMain = git(drillmasterRepository, 'ls-tree', '-r', '--name-only', 'main', 'shop/staged')
    expect(onMain.split('\n').sort()).toEqual(['shop/staged/w_a.jsonl', 'shop/staged/w_b.jsonl'])
    expect(git(drillmasterRepository, 'show', 'main:shop/staged/w_b.jsonl')).toContain('"tag the release by hand"')
    expect(git(drillmasterRepository, 'grep', '-l', 'change_staged', 'main', '--', 'shop').split('\n').sort()).toEqual(['main:shop/staged/w_a.jsonl', 'main:shop/staged/w_b.jsonl'])
    expect(JSON.parse(git(drillmasterRepository, 'show', 'main:shop/workflows/1.1.0.json'))).toMatchObject({ version: '1.1.0' })

    await app.hook(work, 'SessionStart', { session_id: 'a9', source: 'startup' })
    await app.idle()
    expect((await app.state(work)).staged?.changes.map((change) => change.change)).toEqual(['time it', 'tag the release by hand'])
  })

  it("tells Agent while the import waits for a version file main doesn't have, and stops once it arrives", async () => {
    const other = path.join(root.dir, 'waiting')
    git(root.dir, 'clone', '--quiet', drillmasterRepository, other)
    const current = (await app.state(work)).workflow!
    const changed = { id: 'w_x_1', at: new Date().toISOString(), writer: 'w_x', type: 'workflow_changed', reason: 'from w_x', workflow_file: 'workflows/9.9.9.json' }
    await mkdir(path.join(other, 'shop', 'workflow'), { recursive: true })
    await writeFile(path.join(other, 'shop', 'workflow', 'w_x.jsonl'), JSON.stringify(changed) + '\n')
    git(other, 'add', '.')
    git(other, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '--quiet', '-m', 'w_x, before its version file')
    git(other, 'push', '--quiet', 'origin', 'main')
    await app.hook(work, 'SessionStart', { session_id: 'a20', source: 'startup' })
    await app.idle()
    const waiting = await app.hook(work, 'SessionStart', { session_id: 'a21', source: 'startup' })
    await app.idle()
    expect(JSON.stringify(waiting.output)).toMatch(/main doesn't have workflows\/9\.9\.9\.json yet, so the import holds back/)

    await writeFile(path.join(other, 'shop', 'workflows', '9.9.9.json'), JSON.stringify({ ...current, version: '9.9.9' }, null, 2) + '\n')
    git(other, 'add', '.')
    git(other, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '--quiet', '-m', 'workflow 9.9.9')
    git(other, 'push', '--quiet', 'origin', 'main')
    await app.hook(work, 'SessionStart', { session_id: 'a22', source: 'startup' })
    await app.idle()
    const after = await app.hook(work, 'SessionStart', { session_id: 'a23', source: 'startup' })
    await app.idle()
    expect(JSON.stringify(after.output ?? '')).not.toMatch(/holds back/)
    expect((await app.state(work)).workflow?.version).toBe('9.9.9')
  })

  it('tells Agent when the repository is in a newer layout, and writes nothing there, keeping the events on the machine', async () => {
    const newer = path.join(root.dir, 'newer-layout')
    git(root.dir, 'clone', '--quiet', drillmasterRepository, newer)
    const pin = JSON.parse(await readFile(path.join(newer, 'shop', 'drillmaster.json'), 'utf8'))
    await writeFile(path.join(newer, 'shop', 'drillmaster.json'), JSON.stringify({ ...pin, layout: 3 }, null, 2) + '\n')
    git(newer, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '--quiet', '-am', 'layout 3 by a newer Drillmaster')
    git(newer, 'push', '--quiet', 'origin', 'main')
    const tip = git(drillmasterRepository, 'rev-parse', 'main')

    await app.hook(work, 'SessionStart', { session_id: 'a10', source: 'startup' })
    await app.idle()
    const { token } = await startItem('#3')
    await app.callTool(work, 'work_item_gate', { token, step: '1.1', self_check_report: check('test 1.1'), text: 'green' })
    await app.idle()
    const brief = await app.hook(work, 'SessionStart', { session_id: 'a11', source: 'startup' })
    await app.idle()

    expect(JSON.stringify(brief.output)).toMatch(/layout 3, newer than layout 2 this Drillmaster knows/)
    expect(git(drillmasterRepository, 'rev-parse', 'main')).toBe(tip)
    expect(branchesOf(drillmasterRepository).filter((branch) => branch.startsWith('drillmaster/'))).toHaveLength(1)
    expect(Object.values((await app.state(work)).workItems).map((item) => item.key)).toContain('#3')
  })
})
