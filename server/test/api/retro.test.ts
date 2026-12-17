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
    measures: [{ measured: [{ measure: 'owner friction', occurrences: [{ step: null, events: [], why: 'Owner had to ask for the tests.' }] }] }],
    stage_review: [{ review: 'Nothing to add.' }, { review: 'Nothing to add.' }],
  })
  reviewer = ports.reviewer
  app = new Drillmaster(ports)
  server = await listen(app)
})
afterAll(() => server.close())

describe('the improvement loop', () => {
  let token: string
  let retroId: string

  it("sets workflow_0 from Owner's objective, once", async () => {
    const undefinedMeasure = await tool('workflow_setup', { drillmaster_repository: TEST_REPOSITORY, objective: 'ship features without Owner stepping in', measures: ['owner friction'] })
    expect(undefinedMeasure.value).toMatch(/"owner friction" is neither counted by Drillmaster nor defined by the workflow/)
    const oldFriction = await tool('workflow_setup', { drillmaster_repository: TEST_REPOSITORY, objective: 'ship features', measures: ['owner_corrections_per_item'] })
    // The old built-in friction measure is a measure like any other now (issue #66): undefined, it is refused like one.
    expect(oldFriction.value).toMatch(/"owner_friction_per_item" is neither counted by Drillmaster nor defined by the workflow/)
    expect(oldFriction.value).not.toMatch(/no longer built in/)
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
    const unknownRef = await tool('work_item_report', { token, action: 'deliver', post_mortem: { keep: [{ refs: ['step 1.1'], text: 'x' }], change: [] } })
    expect(unknownRef.value).toBe('There is no step 1.1 in workflow 0.0.0.')
    // Experiment reflections went with the experiments (issue #66): sent by an older Agent, they are refused with the fix.
    const reflections = await tool('work_item_report', { token, action: 'deliver', post_mortem: { keep: [], change: [], experiment_reflections: [] } })
    expect(reflections.value).toMatch(/post_mortem is \{keep, change\}; drop experiment_reflections\./)
    const delivered = await tool('work_item_report', { token, action: 'deliver', post_mortem: { keep: [{ refs: [], text: 'small PR' }], change: [{ refs: ['tool work_item_report'], text: 'a step for tests' }] } })
    expect(delivered.value).toMatchObject({ key: '#1', post_mortem: 'recorded', summary: 'CSV export, tests green' })
    await app.idle()
    const events = (await state()).events
    // Only Agent writes a post mortem now; Drillmaster judges the measures in one small call (issue #66).
    expect(events.filter((e: any) => e.type === 'post_mortem_written').map((e: any) => e.author)).toEqual(['agent'])
    expect(events.find((e: any) => e.type === 'post_mortem_written')).not.toHaveProperty('experiment_reflections')
    expect(events.filter((e: any) => e.type === 'measures_judged')).toHaveLength(1)
    expect(reviewer.requests.map((r) => r.kind)).not.toContain('post_mortem')
  })

  it('shows the measures in the workflow overview', async () => {
    const overview = await tool('workflow_get', {})
    expect(overview.value.measures['owner friction']).toEqual({ last_5: 1, all: 1, delivered: 1 })
  })

  it('shows the current version\'s scoreboard in the workflow overview, in place of experiment verdicts (issue #66)', async () => {
    const overview = await tool('workflow_get', {})
    expect(overview.value).not.toHaveProperty('experiment_verdicts')
    expect(overview.value.scoreboard).toMatchObject({ version: '0.0.0', delivered: [{ issue: expect.stringContaining('#1') }], measures: expect.arrayContaining([expect.objectContaining({ name: 'owner friction', average: 1, items: 1 })]) })
  })

  it('runs the retrospective with no reviewer call: a summary built from the log, for Agent to analyse with Owner (issue #66)', async () => {
    // It takes no action now (issue #39): the old run action is refused with the new call, before anything runs.
    const oldRun = await tool('workflow_retrospective', { action: 'run' })
    expect(oldRun).toMatchObject({ isError: true, value: expect.stringMatching(/^workflow_retrospective takes no action now: call workflow_retrospective\(\{\}\) to run it, workflow_retrospective\(\{retro_id\}\) to read one/) })
    expect(reviewer.requests.some((r) => r.kind === 'retrospective')).toBe(false)
    const kindsBefore = reviewer.requests.length
    const retro = await tool('workflow_retrospective', {})
    expect(reviewer.requests).toHaveLength(kindsBefore)
    expect(retro.value).not.toHaveProperty('findings')
    expect(retro.value.summary).toContain('## Work items delivered (1)')
    expect(retro.value.summary).toContain('- #1: the work item under test (')
    expect(retro.value.summary).toContain('helped: small PR; got in the way: a step for tests')
    // The retrospective changes nothing; it offers staging, its own flow (issue #64).
    expect(retro.value.note).toMatch(/This retrospective changes nothing.*workflow_retrospective\(\{retro_id: "retro_\d+", analysis, proposals\}\).*"Shall I open staging\?".*\/drillmaster:stage-workflow-change, and stages no change by itself/)
    expect(retro.value.note).not.toMatch(/workflow_stage/)
    retroId = retro.value.retro_id
  })

  it("records Agent's analysis and proposals, reads them back, and refuses a retrospective that doesn't exist", async () => {
    const recorded = await tool('workflow_retrospective', { retro_id: retroId, analysis: 'Owner had to ask for the tests.', proposals: [{ refs: ['tool work_item_report'], text: 'add a test step' }] })
    expect(recorded.value).toMatchObject({ retro_id: retroId, analysis: 'Owner had to ask for the tests.', proposals: [{ refs: [{ ref: 'tool work_item_report', guid: null }], text: 'add a test step' }] })
    const read = await tool('workflow_retrospective', { retro_id: retroId })
    expect(read.value).toMatchObject({ retro_id: retroId, analysis: 'Owner had to ask for the tests.', summary: expect.stringContaining('## Work items delivered (1)') })
    // Recording again replaces the analysis.
    await tool('workflow_retrospective', { retro_id: retroId, analysis: 'Second thoughts.', proposals: [] })
    expect((await tool('workflow_retrospective', { retro_id: retroId })).value).toMatchObject({ analysis: 'Second thoughts.', proposals: [] })
    expect((await tool('workflow_retrospective', { retro_id: 'retro_404' })).isError).toBe(true)
    expect((await tool('workflow_retrospective', { retro_id: 'retro_404', analysis: 'x' })).isError).toBe(true)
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
    expect(handedIn.value).toMatchObject({ hand_in: { n: 1, version: '1.0.0', review: 'Nothing to add.', decided: null } })
    expect(handedIn.value.hand_in).not.toHaveProperty('experiment')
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
    // The note: what Owner expects from the version; staging it withdraws no hand-in here, as none is out.
    expect((await tool('workflow_stage', { action: 'note', text: 'Owner stops asking for the tests' })).value).toMatchObject({ version_note: 'Owner stops asking for the tests' })
    expect((await tool('workflow_stage', { action: 'hand_in' })).value).toMatchObject({ hand_in: { n: 2 }, version_note: 'Owner stops asking for the tests' })
    expect(reviewer.requests.filter((r) => r.kind === 'stage_review').at(-1)!.prompt).toContain('Owner stops asking for the tests')
    expect(await ownerDecides(app, PROJECT, () => 'Approve', SESSION)).toMatch(/Owner approved workflow 1\.0\.0 \(hand-in 2\) in chat/)
  })

  it('applies the approved hand-in as one workflow version, with its note and no experiment (issue #66)', async () => {
    const applied = await tool('workflow_stage', { action: 'apply' })
    expect(applied.value).toMatchObject({
      hand_in: 2,
      workflow_version: '1.0.0',
      level: 'major',
      changes: [{ change: 'add a build stage whose first step runs the tests', open_items: 'redo' }],
      version_note: 'Owner stops asking for the tests',
    })
    expect(applied.value).not.toHaveProperty('experiment')
    const changed = (await state()).events.find((e: any) => e.type === 'workflow_changed')
    expect(changed.staged.note).toBe('Owner stops asking for the tests')
    expect(changed.workflow.experiments).toEqual([])
    expect((await tool('workflow_get', {})).value.scoreboard).toMatchObject({ version: '1.0.0', note: 'Owner stops asking for the tests', delivered: [] })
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
