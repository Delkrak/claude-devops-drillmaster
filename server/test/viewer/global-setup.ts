import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { ownerDecides, TEST_REPOSITORY, withOwnerWordsJudge, workToolCall } from '../helpers.js'
import { RUN_VIEWER_PORT, STAGELESS_VIEWER_PORT, VIEWER_PORT } from './port.js'

const dist = (file: string) => import(pathToFileURL(path.resolve(import.meta.dirname, '../../dist', file)).href)

/** A real folder, so the demo can deliver an image artifact from it. The same path in every process. */
export const DEMO_DIR = path.join(os.tmpdir(), 'dm-viewer-demo', 'gates-demo')
/** A project whose workflow has no stages yet: its work items have the one built-in step. */
const STAGELESS_DIR = path.join(os.tmpdir(), 'dm-viewer-demo', 'stageless')
const PNG_1X1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='


// The demo workflow's text is as wordy as real process text: instructions of several sentences with
// a list, and rules of a few sentences each, in markdown. Each first sentence is its caption.
const RUN_THE_TESTS = `Write a test for the change, then run npm test until it is green. A change that has not been run is not a change we can talk about, so nothing goes to Owner before this step has passed.

1. Write the test first and watch it fail for the reason you expect.
2. Run \`npm test\` from \`server/\`.
3. If a test fails, fix the cause, **not** the test.
4. Run it again until it is green twice in a row: a test that passes once and fails once is a finding of its own.

Report the last run's summary line. Never report a run you did not make in this session.`

const DESCRIBE_THE_PR = `Write the PR description: what changed and why. Owner reads the description before the diff, and often instead of it, so it has to stand on its own.

- Start with one sentence that says what a user of the product can now do, or no longer has to do.
- Then say why: the issue, the complaint or the measurement behind the change.
- Name what you left out on purpose, and what you could not verify.

Keep it under a screen. Link the issue with \`Closes #n\`, and do not paste the diff into the description.`

const OWNER_APPROVES = `Show Owner the PR and ask for approval. Owner's yes is the only thing that ends this stage, and it has to be Owner's own words in this conversation.

1. Give the link to the PR and say in two sentences what to look at first.
2. Say what you did not test, plainly.
3. Wait. Do not merge, and do not read silence as a yes.

If Owner asks for a change, make it and show the PR again; the approval asked for before the change no longer counts.`

const TEST_RULES = [
  { id: '1.1', rule: 'the tests run green before a PR. The whole suite counts, not only the tests near the change, and a skipped test is reported as skipped. A run from an earlier session does not count, however recent it is.', verified_by: 'the test output' },
  { id: '1.2', rule: 'Every bug fix comes with a test that failed before the fix. The test must fail for the reason the bug was reported, not for a missing import or a typo. If the bug cannot be reproduced in a test, say why in the PR and show the manual steps instead.', verified_by: 'the test and its first failing run' },
  { id: '1.3', rule: 'A test says what it checks in its name. Someone who reads only the list of failing tests must be able to tell what broke, without opening the file. Names like `works` or `test 3` are sent back.', verified_by: 'reading the test names in the diff' },
  { id: '1.4', rule: 'No test is deleted or skipped to get a green run. If a test is wrong, fix it in a commit of its own and say in the PR what it was checking and why that was wrong. A test that is flaky is named as flaky in the report, with the run that showed it.', verified_by: 'the diff of the test files' },
  { id: '1.5', rule: 'The tests do not reach outside the machine. No network calls, no shared databases and no real credentials: use the fakes in `test/fixtures`. A test that needs the clock takes it as an argument.', verified_by: 'reading the new tests' },
]

const PR_RULES = [
  { id: '1.1', rule: 'the PR says what it changes. The first sentence names the change as a user of the product would meet it, not the files that were touched. A reader who stops after that sentence still knows what they are approving.', verified_by: 'reading the PR description' },
  { id: '1.2', rule: 'The PR says why. It links the issue or names the complaint behind it, and it says what would have happened without the change. "Cleanup" alone is not a reason.', verified_by: 'reading the PR description' },
  { id: '1.3', rule: 'The PR names what was left out and what was not verified. Anything Owner might assume is done but is not, is listed. An empty list is written as "nothing left out", so that it is a claim and not an omission.', verified_by: 'reading the PR description against the issue' },
  { id: '1.4', rule: 'The PR changes one thing. A second, unrelated change goes into a PR of its own, even when it is small. If two changes cannot be separated, the description says why.', verified_by: 'the list of changed files' },
]

export default async function setup() {
  const { Drillmaster } = await dist('app.js')
  const { JsonlStore } = await dist('adapters/stores.js')
  const { FileArtifactStore } = await dist('adapters/artifacts.js')
  const { systemClock, sequentialIds } = await dist('adapters/clocks.js')
  const { ScriptedReviewer } = await dist('adapters/reviewers.js')
  const { listen } = await dist('daemon/http.js')
  const { folderKey: projectId, FolderResolver } = await dist('adapters/projects.js')

  const home = mkdtempSync(path.join(os.tmpdir(), 'dm-viewer-'))
  rmSync(DEMO_DIR, { recursive: true, force: true })
  mkdirSync(DEMO_DIR, { recursive: true })
  writeFileSync(path.join(DEMO_DIR, 'after.png'), Buffer.from(PNG_1X1, 'base64'))
  writeFileSync(path.join(DEMO_DIR, 'sample.csv'), 'name;units\nbolts;12\n')
  const store = new JsonlStore(path.join(home, 'projects'))

  // The recorded run with Drillmaster's reviews, as the local event log keeps it (docs/design/workflow.html shows it).
  const run = JSON.parse(readFileSync(path.join(import.meta.dirname, 'fixtures', 'reviewed-run.json'), 'utf8')) as { type: string; dir?: string }[]
  const runDir = run.find((e) => e.type === 'project_initialized')!.dir!
  mkdirSync(path.join(home, 'projects', projectId(runDir)), { recursive: true })
  writeFileSync(path.join(home, 'projects', projectId(runDir), 'events.jsonl'), run.map((e) => JSON.stringify(e)).join('\n') + '\n')

  // A synthetic project through the real app.
  // Owner decides in Owner's own words here too: the test judge reads them.
  const reviewer = withOwnerWordsJudge(new ScriptedReviewer({
    gate: [{ accepted: false, rule: 'pr 1.1', why: 'The PR description does not say what changed.', back_to: { stage: 1, step: 1 } }],
    // Drillmaster's one call on a delivered item judges its measures (issue #66).
    measures: [{ measured: [{ measure: 'missed docs', occurrences: [{ step: '1.2', events: [], why: 'The PR said nothing of CHANGES.md.' }] }] }],
  }))
  const app = new Drillmaster({ store, artifacts: new FileArtifactStore(path.join(home, 'projects')), clock: systemClock, ids: sequentialIds(), reviewer, projects: new FolderResolver() })
  const missedDocs = { name: 'missed docs', short: 'MD', color: 'orange', definition: 'Owner had to ask for documentation Agent should have written.', show: true }
  await app.callTool(DEMO_DIR, 'workflow_setup', { drillmaster_repository: TEST_REPOSITORY, objective: 'every change is documented', measures: ['missed docs'], define_measures: [missedDocs] })
  const workflow = {
    version: 1,
    objective: { text: 'every change is documented', measures: ['missed docs'] },
    measures: [missedDocs],
    stages: [
      {
        n: 1,
        name: 'build',
        purpose: 'the change works and says what it does',
        steps: [
          { n: 1, name: 'run the tests', instruction: RUN_THE_TESTS, gate: 'self', rules: ['test 1.1', 'test 1.2', 'test 1.3', 'test 1.4', 'test 1.5'], report: ['test result'] },
          { n: 2, name: 'describe the PR', instruction: DESCRIBE_THE_PR, gate: 'drillmaster', rules: ['pr 1.1', 'pr 1.2', 'pr 1.3', 'pr 1.4'], report: ['PR text'] },
        ],
      },
      {
        n: 2,
        name: 'review',
        purpose: 'Owner accepts the change',
        // Owner looks only at a change that is large or that users see: the gate before it is refused until the labels tell which.
        steps: [{ n: 1, name: 'Owner approves', instruction: OWNER_APPROVES, gate: 'owner', rules: ['pr 1.1'], report: ['what to look at'], skippable: 'owner', update: 'minor', if: 'large or docs' }],
      },
    ],
    // Labels Agent reports, which Drillmaster checks; no item reports breaking.
    labels: [
      { name: 'small', description: 'The change touches one file and its test.' },
      { name: 'large', description: 'The change touches several files.' },
      { name: 'docs', description: 'Users see the change, so it needs user docs.' },
      { name: 'breaking', description: 'The change breaks something users rely on.' },
    ],
    policies: [
      { name: 'test', rules: TEST_RULES },
      { name: 'pr', rules: PR_RULES },
    ],
    experiments: [],
  }
  await store.append(projectId(DEMO_DIR), { id: 'demo_change', at: new Date().toISOString(), type: 'workflow_changed', workflow, reason: 'add a build stage' })
  // The project's own keys: GitHub issues of this repository only.
  // Applied by 0.24 (issue #66): the version has a scoreboard and a note.
  const keys = { ...workflow, version: '1.0.1', key_pattern: '#[1-9]\\d*', experiments: [] }
  await store.append(projectId(DEMO_DIR), { id: 'demo_keys', at: new Date().toISOString(), type: 'workflow_changed', workflow: keys, reason: 'keys are issues of this repository', staged: { hand_in: 1, retro_ids: [], changes: [{ change: 'keys are issues of this repository', purpose: 'Owner names issues by #n', open_items: 'go_through' }], note: 'no more refused keys' } })

  const call = async (args: Record<string, unknown>) => {
    const { name, arguments: toolArgs } = workToolCall('work_item_report', args)
    const result = await app.callTool(DEMO_DIR, name, toolArgs)
    // A refused call would leave the demo short of what the tests look for: say so here, not in a test.
    if (result.isError) throw new Error(`${name} was refused: ${result.content[0]?.text}`)
    return result.structuredContent as any
  }
  // A call the demo expects refused: for a label Drillmaster disagrees with, or one not reported.
  const refused = async (args: Record<string, unknown>) => {
    const { name, arguments: toolArgs } = workToolCall('work_item_report', args)
    const result = await app.callTool(DEMO_DIR, name, toolArgs)
    if (!result.isError) throw new Error(`${name} was not refused`)
  }
  // A self check answers every rule of the step.
  const checkAll = (policy: string, rules: { id: string }[]) => rules.map(({ id }) => ({ rule: `${policy} ${id}`, accepted: true, evidence: `checked ${policy} ${id}` }))
  const check = (rule: string) => (rule === 'test 1.1' ? checkAll('test', TEST_RULES) : checkAll('pr', PR_RULES))
  const size = { small: true, large: false }

  // Item 1: labels Drillmaster disagrees with once, a hand-in refused for a label not reported, the
  // Drillmaster gate (rejected once), the Owner gate with a screenshot, delivery, an added step.
  const one = await call({ action: 'start', key: '#1', title: 'CSV export', description: 'Owner wants the report as CSV, with a header line.' })
  await app.hook(DEMO_DIR, 'PostToolUse', { session_id: 'demo', tool_name: 'mcp__x__work_item_start', tool_input: { key: '#1', title: 'CSV export' }, tool_response: { work_item_id: one.work_item_id } })
  await app.hook(DEMO_DIR, 'PostToolUse', { session_id: 'demo', tool_name: 'Bash', tool_input: { command: 'npm test' }, tool_response: { stdout: 'ok' } })
  // Agent's replies on the item, as Claude Code writes them to the session's transcript (issue #69).
  const transcript = path.join(DEMO_DIR, 'demo.jsonl')
  writeFileSync(transcript, demoReply('msg_demo_1', { input_tokens: 12, output_tokens: 840, cache_read_input_tokens: 41_000, cache_creation_input_tokens: 2_500 }))
  await call({ token: one.agent_token, action: 'report', kind: 'assumption', text: 'CSV uses ; as separator', artifacts: ['sample.csv'] })
  reviewer.enqueue('labels', { accepted: false, why: 'The change touches src/csv.js and its test: two files.' })
  await refused({ token: one.agent_token, action: 'gate', step: '1.1', self_check_report: check('test 1.1'), text: 'green', labels: size })
  await call({ token: one.agent_token, action: 'report', kind: 'decision', text: 'small: src/csv.js and its test are one change.', why: 'Drillmaster counted the test as a file of its own.' })
  await call({ token: one.agent_token, action: 'gate', step: '1.1', self_check_report: check('test 1.1'), text: 'green', labels: size })
  await refused({ token: one.agent_token, action: 'gate', step: '1.2', self_check_report: check('pr 1.1'), text: 'adds CSV export' })
  await call({ token: one.agent_token, action: 'gate', step: '1.2', self_check_report: check('pr 1.1'), text: 'adds CSV export', labels: { docs: true } })
  await call({ token: one.agent_token, action: 'gate', step: '1.1', self_check_report: check('test 1.1'), text: 'green', labels: size })
  reviewer.enqueue('gate', { accepted: true, rule: null, why: 'The PR says what it changes.' })
  await call({ token: one.agent_token, action: 'gate', step: '1.2', self_check_report: check('pr 1.1'), text: 'adds CSV export, with a What section' })
  await call({ token: one.agent_token, action: 'gate', step: '2.1', text: 'CSV export with a header line; the test checks the header. Look at src/csv.js.', artifacts: ['after.png'] })
  await ownerDecides(app, DEMO_DIR, () => 'Approve', 'demo')
  await call({
    token: one.agent_token,
    action: 'deliver',
    post_mortem: { keep: [{ refs: ['step 1.1'], text: 'the gates' }], change: [{ refs: ['tool work_item_deliver'], text: 'take more file types' }] },
  })
  await app.hook(DEMO_DIR, 'UserPromptSubmit', { session_id: 'demo', prompt: 'you forgot CHANGES.md' })
  await app.hook(DEMO_DIR, 'PostToolUse', { session_id: 'demo', tool_name: 'Edit', tool_input: { file_path: 'CHANGES.md' }, tool_response: {} })
  // A reply after the delivery: shown apart, in no measure. The Stop hook has it read.
  appendFileSync(transcript, demoReply('msg_demo_2', { input_tokens: 3, output_tokens: 120, cache_read_input_tokens: 43_000 }))
  await app.hook(DEMO_DIR, 'Stop', { session_id: 'demo', transcript_path: transcript })
  await call({ token: one.agent_token, action: 'report', kind: 'added_step', text: 'added a CHANGES.md line', why: 'Owner: you forgot CHANGES.md' })
  await app.idle()

  // Item 2: waiting at the Owner gate.
  const two = await call({ action: 'start', key: '#2', title: 'JSON export', labels: size })
  await call({ token: two.agent_token, action: 'gate', step: '1.1', self_check_report: check('test 1.1'), text: 'green' })
  reviewer.enqueue('gate', { accepted: true, rule: null, why: 'ok' })
  await call({ token: two.agent_token, action: 'gate', step: '1.2', self_check_report: check('pr 1.1'), text: 'adds JSON export', labels: { docs: true } })
  await call({ token: two.agent_token, action: 'gate', step: '2.1', text: 'look at src/json.js' })

  // A project set up and nothing more: a work item at the built-in step 0.1 "do the work".
  rmSync(STAGELESS_DIR, { recursive: true, force: true })
  mkdirSync(STAGELESS_DIR, { recursive: true })
  await app.callTool(STAGELESS_DIR, 'workflow_setup', { drillmaster_repository: TEST_REPOSITORY, objective: 'get started', measures: ['missed docs'], define_measures: [missedDocs] })
  const first = await app.callTool(STAGELESS_DIR, 'work_item_start', { key: 'KEE-1', title: 'first thing', description: 'Before the workflow has stages.' })
  if (first.isError) throw new Error(`work_item_start was refused: ${first.content[0]?.text}`)
  // A work item Owner had abandoned (issue #44), naming it in Owner's words.
  const second = await app.callTool(STAGELESS_DIR, 'work_item_start', { key: 'KEE-2', title: 'second thing', description: 'Owner dropped it.' })
  if (second.isError) throw new Error(`work_item_start was refused: ${second.content[0]?.text}`)
  const secondId = (second.structuredContent as { work_item_id: string }).work_item_id
  const lastMove = ((await store.read(projectId(STAGELESS_DIR))) as { id: string; type: string; work_item_id?: string }[]).findLast((event) => event.type === 'work_item_started' && event.work_item_id === secondId)!.id
  await app.hook(STAGELESS_DIR, 'UserPromptSubmit', { session_id: 'stageless', prompt: `decide item_abandon ${secondId} ${lastMove}: accepted, because drop KEE-2, we went another way` })
  const abandoned = await app.callTool(STAGELESS_DIR, 'work_item_abandon', { key: 'KEE-2', why: 'Owner went another way', post_mortem: { keep: [], change: [{ refs: [], text: 'ask Owner before starting' }] } })
  if (abandoned.isError) throw new Error(`work_item_abandon was refused: ${abandoned.content[0]?.text}`)
  // A work item whose work Agent stopped (issue #54): open, at its step, held by no session.
  const third = await app.callTool(STAGELESS_DIR, 'work_item_start', { key: 'KEE-3', title: 'third thing', description: 'Parked.' })
  if (third.isError) throw new Error(`work_item_start was refused: ${third.content[0]?.text}`)
  const stopped = await app.callTool(STAGELESS_DIR, 'work_item_stop', { token: (third.structuredContent as { agent_token: string }).agent_token, why: 'waiting on the API team' })
  if (stopped.isError) throw new Error(`work_item_stop was refused: ${stopped.content[0]?.text}`)
  // A retrospective of 0.24 (issue #66): the summary built from the log, then Agent's analysis and proposals.
  const retro = await app.callTool(STAGELESS_DIR, 'workflow_retrospective', {})
  if (retro.isError) throw new Error(`workflow_retrospective was refused: ${retro.content[0]?.text}`)
  const retroId = (retro.structuredContent as { retro_id: string }).retro_id
  const noted = await app.callTool(STAGELESS_DIR, 'workflow_retrospective', { retro_id: retroId, analysis: 'KEE-2 was **abandoned**: Owner went another way.', proposals: [{ refs: ['tool work_item_start'], text: 'ask Owner before starting' }] })
  if (noted.isError) throw new Error(`workflow_retrospective was refused: ${noted.content[0]?.text}`)
  await app.idle()

  const server = await listen(app, VIEWER_PORT, projectId(DEMO_DIR))
  const runServer = await listen(app, RUN_VIEWER_PORT, projectId(runDir))
  const stagelessServer = await listen(app, STAGELESS_VIEWER_PORT, projectId(STAGELESS_DIR))
  process.env.DRILLMASTER_VIEWER_HOME = home
  return async () => {
    await server.close()
    await runServer.close()
    await stagelessServer.close()
  }
}

/** One reply of Agent's, as a line of Claude Code's transcript, dated now. */
function demoReply(id: string, usage: Record<string, number>) {
  return `${JSON.stringify({ type: 'assistant', timestamp: new Date().toISOString(), message: { id, model: 'claude-opus-5-5', role: 'assistant', content: [{ type: 'text', text: 'done' }], usage: { ...usage, speed: 'standard' } } })}\n`
}
