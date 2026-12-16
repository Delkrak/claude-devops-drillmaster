import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { ScriptedReviewer } from '../../src/adapters/reviewers.js'
import { Drillmaster } from '../../src/app.js'
import { listen, type RunningServer } from '../../src/daemon/http.js'
import { ownerDecides, TEST_REPOSITORY, testPorts, workToolCall } from '../helpers.js'

let app: Drillmaster
let server: RunningServer
let reviewer: ScriptedReviewer
const PROJECT = '/projects/retro'
const SESSION = 'retro-session'

const post = async (route: string, body: unknown) => {
  const res = await fetch(`${server.url}${route}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  return (await res.json()) as any
}
const tool = async (name: string, args: unknown) => {
  const body = await post('/tools/call', { project: PROJECT, ...workToolCall(name, args as Record<string, unknown>) })
  return { isError: body.isError === true, value: body.isError ? body.content[0].text : body.structuredContent, text: body.content[0].text as string }
}
const hook = (event: string, payload: Record<string, unknown>) => post(`/hooks/${event}`, { project: PROJECT, payload: { session_id: SESSION, ...payload } })
const state = async () => (await (await fetch(`${server.url}/state?project=${encodeURIComponent(PROJECT)}`)).json()) as any

const testRule = { id: '1.1', rule: 'the tests run green before a PR', verified_by: 'the test output' }
const BUILD_STAGE = { op: 'add_stage', name: 'build', purpose: 'the change works', steps: [{ name: 'run the tests', instruction: 'Run npm test and fix what is red.', gate: 'self', rules: ['test 1.1'], report: ['test result'] }] }
const OWNER_FRICTION = { name: 'owner friction', short: 'OF', color: 'orange', definition: 'Owner had to correct or add to the work.', show: true }

beforeAll(async () => {
  const ports = testPorts({
    post_mortem: [
      {
        keep: 'Owner saw the PR',
        change: 'Owner had to ask for the tests',
        experiment_reflections: 'none running',
        measured: [{ measure: 'owner friction', occurrences: [{ step: null, events: [], why: 'Owner had to ask for the tests.' }] }],
        free_text: '',
      },
    ],
    retrospective: [{ findings: { should: 'tests run before the PR', did: 'Owner had to ask', why: 'no step asks for it', keep: 'small PRs', improve: 'add a test step' } }],
    stage_review: [
      {
        review: 'Nothing to add.',
        experiment: { measure: 'tool_calls_per_item', purpose: 'Agent runs the tests unasked', hypothesis: 'A test step means Agent runs the tests once, not again after Owner asks', target: 0, judge_after: 2 },
      },
      {
        review: 'Nothing to add.',
        experiment: { measure: 'tool_calls_per_item', purpose: 'Agent runs the tests unasked', hypothesis: 'A test step means Agent runs the tests once, not again after Owner asks', target: 0, judge_after: 2 },
      },
    ],
  })
  reviewer = ports.reviewer
  app = new Drillmaster(ports)
  server = await listen(app)
})
afterAll(() => server.close())

describe('the improvement loop', () => {
  let token: string

  it("sets workflow_0 from Owner's objective, once", async () => {
    const undefinedMeasure = await tool('workflow_setup', { drillmaster_repository: TEST_REPOSITORY, objective: 'ship features without Owner stepping in', measures: ['owner friction'] })
    expect(undefinedMeasure.value).toMatch(/"owner friction" is neither counted by Drillmaster nor defined by the workflow/)
    const oldFriction = await tool('workflow_setup', { drillmaster_repository: TEST_REPOSITORY, objective: 'ship features', measures: ['owner_corrections_per_item'] })
    expect(oldFriction.value).toMatch(/owner_friction_per_item is no longer built in: define it, or measures of your own, in define_measures\./)
    // Setup is its own tool (issue #39): the old setup action is refused with the new call.
    const oldSetup = await tool('workflow_retrospective', { action: 'setup', drillmaster_repository: TEST_REPOSITORY, objective: 'ship features', measures: ['owner friction'], define_measures: [OWNER_FRICTION] })
    expect(oldSetup).toMatchObject({ isError: true, value: expect.stringMatching(/^workflow_retrospective has no setup action now: call workflow_setup\(\{objective, measures, define_measures\?, drillmaster_repository, folder\?\}\)\./) })
    const setup = await tool('workflow_setup', {
      drillmaster_repository: TEST_REPOSITORY,
      objective: 'ship features without Owner stepping in',
      measures: ['owner friction'],
      define_measures: [OWNER_FRICTION],
    })
    expect(setup.value.workflow).toMatchObject({ version: '0.0.0', stages: [], measures: [OWNER_FRICTION] })
    expect((await tool('workflow_setup', { drillmaster_repository: TEST_REPOSITORY, objective: 'again', measures: ['minutes_per_item'] })).isError).toBe(true)
  })

  it('runs a work item that Owner has to correct', async () => {
    await hook('SessionStart', { source: 'startup' })
    await hook('UserPromptSubmit', { prompt: 'add CSV export (issue #1)' })
    const started = await tool('work_item_report', { action: 'start', key: '#1', title: 'the work item under test' })
    token = started.value.agent_token
    await hook('PostToolUse', { tool_name: 'mcp__x__work_item_start', tool_input: { key: '#1', title: 'the work item under test' }, tool_response: { work_item_id: started.value.work_item_id } })
    await hook('UserPromptSubmit', { prompt: 'you never ran the tests' })
    await hook('PostToolUse', { tool_name: 'Bash', tool_input: { command: 'npm test' }, tool_response: { stdout: 'ok' } })
    // Workflow 0.0.0 has no stages: its built-in step 0.1 is the gate to pass before delivery.
    expect((await tool('work_item_report', { token, action: 'deliver' })).value).toMatch(/Every work gate must pass/)
    expect((await tool('work_item_gate', { token, step: '0.1', text: 'CSV export, tests green' })).value).toMatchObject({ verdict: 'accepted', done: true })
    const unknownRef = await tool('work_item_report', { token, action: 'deliver', post_mortem: { keep: [{ refs: ['step 1.1'], text: 'x' }], change: [], experiment_reflections: [] } })
    expect(unknownRef.value).toBe('There is no step 1.1 in workflow 0.0.0.')
    const delivered = await tool('work_item_report', { token, action: 'deliver', post_mortem: { keep: [{ refs: [], text: 'small PR' }], change: [{ refs: ['tool work_item_report'], text: 'a step for tests' }], experiment_reflections: [] } })
    expect(delivered.value).toMatchObject({ key: '#1', post_mortem: 'recorded', summary: 'CSV export, tests green' })
    await app.idle()
    const pms = (await state()).events.filter((e: any) => e.type === 'post_mortem_written').map((e: any) => e.author)
    expect(pms.sort()).toEqual(['agent', 'drillmaster'])
  })

  it('shows the measures in the workflow overview', async () => {
    const overview = await tool('workflow_get', {})
    expect(overview.value.measures['owner friction']).toEqual({ last_5: 1, all: 1, delivered: 1 })
  })

  it("runs the retrospective from the post mortems and Owner's corrections: findings only, to discuss with Owner", async () => {
    // It takes no action now (issue #39): the old run action is refused with the new call, before anything runs.
    const oldRun = await tool('workflow_retrospective', { action: 'run' })
    expect(oldRun).toMatchObject({ isError: true, value: 'workflow_retrospective takes no action now: call workflow_retrospective({}) to run it.' })
    expect(reviewer.requests.some((r) => r.kind === 'retrospective')).toBe(false)
    const retro = await tool('workflow_retrospective', {})
    expect(retro.value.findings.improve).toEqual([{ refs: [], text: 'add a test step' }])
    expect(retro.value).not.toHaveProperty('proposals')
    // The retrospective proposes and changes nothing; it offers staging, its own flow (issue #64).
    expect(retro.value.note).toMatch(/discuss them with Owner.*This retrospective changes nothing.*"Shall I open staging\?".*\/drillmaster:stage-workflow-change, and stages no change by itself/)
    expect(retro.value.note).not.toMatch(/workflow_stage/)
    const prompt = reviewer.requests.find((r) => r.kind === 'retrospective')!.prompt
    expect(prompt).toContain('"you never ran the tests"')
    expect(prompt).toContain('Owner had to ask for the tests')
    expect(prompt).not.toContain('"proposals"')
  })

  it('stages what Owner agrees change by change, refusing one that does not apply', async () => {
    await hook('UserPromptSubmit', { prompt: 'change the workflow so' })
    const build = await tool('workflow_stage', { action: 'add', change: 'add a build stage whose first step runs the tests', purpose: 'Owner corrected missing test runs', ops: [{ op: 'add_policy', name: 'test', rules: [testRule] }, BUILD_STAGE], open_items: 'redo' })
    expect(build.value).toMatchObject({ changes: [{ n: 1, level: 'major', open_items: 'redo' }], staged_on: '0.0.0', after_version: '1.0.0' })
    // Staged right after a retrospective, it names none: the two flows keep no link (issue #64).
    expect(build.value).not.toHaveProperty('retrospectives')
    // A yes stages one change: Owner asks for each.
    await hook('UserPromptSubmit', { prompt: 'change the workflow so' })
    await tool('workflow_stage', { action: 'add', change: 'measure time too', purpose: 'see speed', ops: [{ op: 'set_objective', measures: ['owner friction', 'minutes_per_item'] }], open_items: 'go_through' })
    await hook('UserPromptSubmit', { prompt: 'change the workflow so' })
    expect((await tool('workflow_stage', { action: 'add', change: 'broken', purpose: 'x', ops: [{ op: 'remove_stage', stage: '9' }], open_items: 'redo' })).value).toMatch(/Change 3 \("broken"\) doesn't apply: There is no stage 9/)
    expect((await tool('workflow_stage', { action: 'show' })).value.changes.map((change: any) => change.change)).toEqual(['add a build stage whose first step runs the tests', 'measure time too'])
  })

  it('hands it in for review, and applies it only once Owner approved that hand-in', async () => {
    expect((await tool('workflow_stage', { action: 'apply' })).value).toMatch(/not handed in/)
    const handedIn = await tool('workflow_stage', { action: 'hand_in' })
    expect(handedIn.value).toMatchObject({ hand_in: { n: 1, version: '1.0.0', review: 'Nothing to add.', experiment: { measure: 'tool_calls_per_item' }, decided: null } })
    // Owner approves it by naming the workflow version it makes (issue #64).
    expect(handedIn.value.note).toContain('"Approve workflow 1.0.0 (hand-in 1)" or "Send it back"')
    expect(handedIn.value.waiting_for_owner).toEqual([
      expect.objectContaining({ header: 'Workflow 1.0.0', question: expect.stringMatching(/^Hand-in 1 of the staged change, which makes workflow 1\.0\.0: 2 changes.*Does Owner approve workflow 1\.0\.0 \(hand-in 1\)\?/) }),
    ])
    const reviewPrompt = reviewer.requests.find((r) => r.kind === 'stage_review')!.prompt
    expect(reviewPrompt).toContain('measure time too (go through)')
    // The stage review sees the changes on their own, not a retrospective's findings (issue #64).
    expect(reviewPrompt).not.toMatch(/retrospective findings|outside a retrospective/)
    expect((await tool('workflow_stage', { action: 'apply' })).value).toMatch(/has not approved workflow 1\.0\.0 \(hand-in 1\)/)
    expect((await hook('UserPromptSubmit', { prompt: 'approve it' })).output.hookSpecificOutput.additionalContext).toMatch(/when workflow_stage show is called\.$/)
    expect(await ownerDecides(app, PROJECT, () => 'Reject', SESSION)).toMatch(/Owner sent workflow 1\.0\.0 \(hand-in 1\) back in chat.*\/drillmaster:stage-workflow-change/)
    await hook('UserPromptSubmit', { prompt: 'change the workflow so' })
    const removed = await tool('workflow_stage', { action: 'remove', n: 2 })
    expect(removed.value).toMatchObject({ changes: [{ change: 'add a build stage whose first step runs the tests' }], hand_in: null })
    expect((await tool('workflow_stage', { action: 'hand_in' })).value).toMatchObject({ hand_in: { n: 2 } })
    expect(await ownerDecides(app, PROJECT, () => 'Approve', SESSION)).toMatch(/Owner approved workflow 1\.0\.0 \(hand-in 2\) in chat/)
  })

  it('applies the approved hand-in as one workflow version, with one experiment and its baseline', async () => {
    const applied = await tool('workflow_stage', { action: 'apply' })
    expect(applied.value).toMatchObject({
      hand_in: 2,
      workflow_version: '1.0.0',
      level: 'major',
      changes: [{ change: 'add a build stage whose first step runs the tests', open_items: 'redo' }],
      experiment: { id: 1, measure: 'tool_calls_per_item', baseline: 2, purpose: 'Agent runs the tests unasked', target: 0, judge_after: 2, version: '1.0.0' },
    })
    expect((await tool('workflow_stage', { action: 'apply' })).value).toMatch(/Nothing is staged/)
    const stage = await tool('workflow_get', { stage: 1 })
    expect(stage.value.steps[0]).toMatchObject({ n: '1.1', name: 'run the tests', instruction: 'Run npm test and fix what is red.', gate: 'self' })
    expect((await tool('workflow_get', { version: '0.0.0', full: true })).value.workflow.stages).toEqual([])
    expect((await tool('workflow_get', { version: 0, full: true })).value.workflow.stages).toEqual([])
  })

  it('starts the next work item on the new workflow', async () => {
    const next = await tool('work_item_report', { action: 'start', key: '#3', title: 'the work item under test' })
    expect(next.value).toMatchObject({ stage: 1, step: 1, workflow_version: '1.0.0' })
    expect(next.text).toContain('## Work step 1.1: run the tests')
    expect(next.text).toContain('Run npm test and fix what is red.')
    expect(next.text).toContain('`test 1.1`: the tests run green before a PR. Verified by: the test output.')
  })
})
