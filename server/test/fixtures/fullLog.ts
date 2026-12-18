import { appendFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { Drillmaster } from '../../src/app.js'
import { folderKey } from '../../src/adapters/projects.js'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { OWNER_WORDS_REVIEW_KIND } from '../../src/core/review.js'
import type { UsageBucket } from '../../src/core/tokens.js'
import { migrateWorkflow, type WorkflowDocument } from '../../src/core/workflow.js'
import type { ReviewRequest } from '../../src/ports.js'
import { EMPTY_POST_MORTEM, OBJECTIVE, ownerAsksToStage, ownerDecides, reviewOf, seedWorkflow, tempDir, testPorts } from '../helpers.js'

/*
 * One project log, built through the real app, that holds every kind of event a `query_logs`
 * record is made from (round 31, D4). Everything runs on test ports: a stepping clock, sequential
 * ids, a scripted reviewer; the only files are a session transcript in a temporary folder, removed
 * at the end.
 *
 * The workflow (1.0.0): stage 1 "build": 1.1 "reproduce the bug" (self gate, test 1.1, only when
 * `bug`), 1.2 "run the tests" (self gate, test 1.1, skippable by Owner), 1.3 "say what the PR
 * changes" (Drillmaster gate, test 1.1 and pr 1.1); stage 2 "review": 2.1 "Owner approves" (Owner
 * gate, test 1.1 and pr 1.1, takes minor updates). Labels `bug` and `ui`; one judged measure.
 * Version 2.0.0 (staged and applied below) puts step "write the plan" first in stage 1, so every
 * step of stage 1 is renumbered: "run the tests" is 1.3 there.
 *
 * Sessions: `owner` is Owner's session outside any work item (never bound to one); sA..sF work.
 *
 * The work items:
 * - gated (#1, session sA, with a transcript): a start refused for a label not reported
 *   (labels_needed with the key), a start whose labels Drillmaster refused (labels_checked false),
 *   then a start; Bash calls that pass and fail, a Read that fails (PostToolUseFailure); a report
 *   of each kind; 1.1 rejected by its self check (one rule), then accepted with label ui reported;
 *   AskUserQuestion answered by Owner, and one Agent filled in; 1.3 rejected by Drillmaster, then
 *   its review fails (reviewer_used failed), then accepted; the Owner gate 2.1 waits, Owner rejects
 *   it in chat (verdict rule "test 1.1, pr 1.1") in the same reading as beta's declined skip (one
 *   reviewer call booked to both items), then approves it; delivered with a post mortem naming
 *   work_item_gate (a complaint); Drillmaster judges a measure on it; an added_step after delivery;
 *   tokens read at Stop and at SessionEnd (after delivery).
 * - skipped (#2, sB): started as no bug, so 1.1 is skipped by its condition; its skip of 1.2 is
 *   declined by Owner, asked again and approved; 1.3 and 2.1 pass; delivered.
 *   gated and skipped are delivered before the first retrospective.
 * - abandoned (#3, sC then sD): 1.2 passes; sC stops it; sC resumes it; sD takes it over
 *   (took_over_from sC); sD's start of #9 is refused (take_up_refused); sD is bound to moved by
 *   the hook without stopping this one (implicit: switched); Owner says, outside any item, to drop
 *   #3, and it is abandoned.
 * - moved (#5, started by a call with no session, then sD): its title is changed
 *   (work_item_update, work_item_edited); two input_set events, one with goes_back, appended (no
 *   tool sets inputs now); 1.2 and 1.3 pass on 1.0.0, and the move to 2.1 updates it to 2.0.0
 *   (work_item_updated), back to the new step 1.1; then on to 2.1, Owner approves; delivered.
 * - plain (#6, sF, on 2.0.0): a gate refused for a label not reported (labels_needed on the item),
 *   then through every step; delivered.
 *   moved and plain are delivered between the two retrospectives.
 *
 * Between them: the first retrospective runs after gated and skipped are delivered, with Owner's
 * words in the owner session, and is recorded. A staged change is handed in, sent back by Owner,
 * a stage_noted made on an older staged change is appended (ignored by the fold), handed in again,
 * approved and applied (2.0.0). Drillmaster's own question (owner_asked, appended: no flow records
 * one now) is answered by Owner in AskUserQuestion. The second retrospective runs and is recorded.
 */

export const FULL_LOG_DIR = '/projects/full-log'
const DIR = FULL_LOG_DIR
const TOOL = (name: string) => `mcp__plugin_drillmaster_drillmaster__${name}`

const OWNER_CORRECTIONS = { name: 'owner corrections', short: 'OC', color: 'rose' as const, definition: 'Owner corrects the work.', show: true }
const step = (n: number, name: string, extra: Record<string, unknown> = {}) => ({ n, name, instruction: `Do: ${name}.`, gate: 'self', rules: ['test 1.1'], report: [], ...extra })

export const FULL_LOG_WORKFLOW: WorkflowDocument = migrateWorkflow({
  version: '1.0.0',
  objective: { text: OBJECTIVE.text, measures: ['owner_friction_per_item'] },
  stages: [
    {
      n: 1,
      name: 'build',
      purpose: 'the change works and is described',
      steps: [
        step(1, 'reproduce the bug', { if: 'bug' }),
        step(2, 'run the tests', { skippable: 'owner' }),
        step(3, 'say what the PR changes', { gate: 'drillmaster', rules: ['test 1.1', 'pr 1.1'] }),
      ],
    },
    { n: 2, name: 'review', purpose: 'Owner accepts the change', steps: [step(1, 'Owner approves', { gate: 'owner', rules: ['test 1.1', 'pr 1.1'], update: 'minor' })] },
  ],
  policies: [
    { name: 'test', rules: [{ id: '1.1', rule: 'the tests run green before a PR', verified_by: 'the test output' }] },
    { name: 'pr', rules: [{ id: '1.1', rule: 'the PR says what it changes', verified_by: 'reading the PR description' }] },
  ],
  labels: [
    { name: 'bug', description: 'the work fixes a bug' },
    { name: 'ui', description: 'users see the change' },
  ],
  measures: [OWNER_CORRECTIONS],
  inputs: [],
  experiments: [],
})

/** The tokens of one of Drillmaster's owner_words calls, so a call booked to two items has some. */
const OWNER_WORDS_USAGE: UsageBucket[] = [{ model: 'claude-opus-5-5', speed: 'standard', replies: 1, input: 120, output: 30, cache_write_5m: 0, cache_write_1h: 0, cache_read: 400, web_search_requests: 0 }]

/** A reply as Claude Code writes it in a transcript: one line per content block, each with the reply's usage (as in api/tokens.test.ts). */
const replyLines = (id: string, at: string, output: number) =>
  [0, 1]
    .map((block) =>
      JSON.stringify({
        type: 'assistant',
        isSidechain: false,
        timestamp: new Date(Date.parse(at) + block).toISOString(),
        message: { id, model: 'claude-opus-5-5', role: 'assistant', content: [{ type: 'text', text: 'x' }], usage: { input_tokens: 3, output_tokens: output, cache_read_input_tokens: 100, cache_creation_input_tokens: 0, speed: 'standard' } },
      }),
    )
    .map((line) => `${line}\n`)
    .join('')

export interface FullLog {
  app: Drillmaster
  ports: ReturnType<typeof testPorts>
  dir: string
  events: readonly DrillmasterEvent[]
  /** Each work item by a short name. */
  items: Record<'gated' | 'skipped' | 'abandoned' | 'moved' | 'plain', { id: string; key: string }>
  /** [first, second] retrospective ids. */
  retros: [string, string]
  /** The event id of each notable event, by what it is. */
  marks: Record<string, string>
}

type CallResult = { error: boolean; text: string; value: any }

export async function fullLog(): Promise<FullLog> {
  const ports = testPorts()
  await seedWorkflow(ports, DIR, FULL_LOG_WORKFLOW)
  const project = folderKey(DIR)

  // Drillmaster's reading of Owner's words: the test judge of helpers.ts, which reads "decide <key>:
  // ...", plus an abandon accepted on Owner's line that says "drop #3"; each call uses some tokens.
  const testJudge = ports.reviewer.review.bind(ports.reviewer)
  ports.reviewer.review = async (request: ReviewRequest) => {
    const result = await testJudge(request)
    if (request.kind !== OWNER_WORDS_REVIEW_KIND) return result
    const answer = result.answer as { decided: unknown[] }
    for (const section of request.prompt.split(/^## Question /m).slice(1)) {
      const key = section.split('\n')[0]!
      if (!key.startsWith('item_abandon ')) continue
      const line = [...section.matchAll(/^- (\S+) \S+ Owner: (.*)$/gm)].find((candidate) => (JSON.parse(candidate[2]!) as string).includes('drop #3'))
      if (line) answer.decided.push({ question: key, decision: 'accepted', event: line[1], quote: 'drop #3', why: 'Owner said so.' })
    }
    return { answer, usage: OWNER_WORDS_USAGE }
  }

  const app = new Drillmaster(ports, { checkLog: false })
  const temp = await tempDir('full-log')
  const transcript = path.join(temp.dir, 'sA.jsonl')
  await writeFile(transcript, `${JSON.stringify({ type: 'user', message: { content: 'work on #1' } })}\n`)

  const marks: Record<string, string> = {}
  const all = () => app.events(DIR)
  const lastAt = async () => (await all()).at(-1)!.at
  const later = (at: string, ms = 200) => new Date(Date.parse(at) + ms).toISOString()
  /** The id of the latest event that matches, after `since` events. */
  const latest = async (match: (event: any) => boolean, since = 0) => {
    const found = (await all()).slice(since).findLast(match)
    if (!found) throw new Error('fullLog: an expected event is missing')
    return found.id
  }
  const mark = async (name: string, match: (event: any) => boolean, since = 0) => {
    marks[name] = await latest(match, since)
  }
  const count = async () => (await all()).length

  const hook = async (session: string, name: string, payload: Record<string, unknown> = {}) => {
    await app.hook(DIR, name, { session_id: session, ...(session === 'sA' ? { transcript_path: transcript } : {}), ...payload })
    await app.idle()
  }
  const says = (session: string, prompt: string) => hook(session, 'UserPromptSubmit', { prompt })

  let toolUses = 0
  /** A Drillmaster call as Claude Code makes it (as in api/one-item.test.ts): PreToolUse, the call with its tool use id, PostToolUse. */
  const call = async (session: string | null, name: string, args: Record<string, unknown>): Promise<CallResult> => {
    const toolUseId = `toolu_${++toolUses}`
    if (session) await hook(session, 'PreToolUse', { tool_name: TOOL(name), tool_input: args, tool_use_id: toolUseId })
    const result = await app.callTool(DIR, name, args, toolUseId)
    const text = (result.content[0] as { text?: string } | undefined)?.text ?? ''
    if (session) await hook(session, 'PostToolUse', { tool_name: TOOL(name), tool_input: args, tool_response: [{ type: 'text', text }], tool_use_id: toolUseId })
    await app.idle()
    return { error: result.isError === true, text, value: result.structuredContent }
  }
  const ok = async (session: string | null, name: string, args: Record<string, unknown>) => {
    const result = await call(session, name, args)
    if (result.error) throw new Error(`fullLog: ${name} was refused: ${result.text}`)
    return result.value as Record<string, any>
  }
  const refused = async (session: string | null, name: string, args: Record<string, unknown>) => {
    const result = await call(session, name, args)
    if (!result.error) throw new Error(`fullLog: ${name} was expected to be refused`)
    return result.text
  }
  const start = async (session: string | null, key: string, labels?: Record<string, boolean>) => {
    const started = await ok(session, 'work_item_start', { key, title: `work on ${key}`, description: `the work of ${key}`, ...(labels ? { labels } : {}) })
    return { id: started.work_item_id as string, key, token: started.agent_token as string }
  }
  const gate = (session: string | null, token: string, at: string, rules: string[], extra: Record<string, unknown> = {}) =>
    ok(session, 'work_item_gate', { token, step: at, text: `done ${at}`, self_check_report: rules.map((rule) => ({ rule, accepted: true, evidence: 'checked' })), ...extra })
  const ownerGate = (session: string | null, token: string, at: string) => ok(session, 'work_item_gate', { token, step: at, text: 'PR #40 is open' })
  const decide = (answerFor: (question: string) => string | { answer: string; notes: string } | undefined) => ownerDecides(app, DIR, answerFor, 'owner')
  const bash = async (session: string, command: string, exitCode: number) => {
    const toolUseId = `toolu_${++toolUses}`
    await hook(session, 'PreToolUse', { tool_name: 'Bash', tool_input: { command }, tool_use_id: toolUseId })
    await hook(session, 'PostToolUse', { tool_name: 'Bash', tool_input: { command }, tool_response: { stdout: exitCode ? 'FAIL 2 tests' : 'all green', stderr: '', exit_code: exitCode }, tool_use_id: toolUseId })
    return toolUseId
  }

  // Owner, outside any work item.
  await hook('owner', 'SessionStart', { source: 'startup' })
  await says('owner', 'today: #1 and #2, then #3')
  await mark('ownerPromptOutside', (event) => event.type === 'work_trace' && event.hook === 'UserPromptSubmit' && event.session_id === 'owner')
  await hook('owner', 'Stop', { last_assistant_message: 'I will start #1 in a session of its own.' })
  await mark('agentMessageOutside', (event) => event.type === 'work_trace' && event.hook === 'Stop' && event.agent_message)

  // ---- gated (#1, sA)
  await hook('sA', 'SessionStart', { source: 'startup' })
  await says('sA', 'work on #1, the CSV export bug')
  await refused('sA', 'work_item_start', { key: '#1', title: 'work on #1', description: 'the work of #1' })
  await mark('startLabelsNeeded', (event) => event.type === 'labels_needed' && event.key === '#1')
  ports.reviewer.enqueue('labels', { accepted: false, why: 'Nothing is broken: the issue asks for a new export, not a fix.' })
  await refused('sA', 'work_item_start', { key: '#1', title: 'work on #1', description: 'the work of #1', labels: { bug: true } })
  await mark('startLabelsRefused', (event) => event.type === 'labels_checked' && event.key === '#1' && !event.accepted)
  const gated = await start('sA', '#1', { bug: true })
  await mark('startLabelsCheck', (event) => event.type === 'labels_checked' && event.key === '#1' && event.accepted)
  await mark('started', (event) => event.type === 'work_item_started' && event.work_item_id === gated.id)
  await appendFile(transcript, replyLines('msg_on_1', later(await lastAt()), 7))
  await says('sA', 'the export drops the header row')
  await mark('ownerPromptOnItem', (event) => event.type === 'work_trace' && event.hook === 'UserPromptSubmit' && event.work_item_id === gated.id)
  await bash('sA', 'npm test', 0)
  await mark('bashPassed', (event) => event.type === 'work_trace' && event.hook === 'PostToolUse' && event.tool === 'Bash' && event.exit_code === 0)
  await mark('preToolUse', (event) => event.type === 'work_trace' && event.hook === 'PreToolUse' && event.tool === 'Bash')
  await bash('sA', 'npm test -- csv', 1)
  await mark('bashFailed', (event) => event.type === 'work_trace' && event.tool === 'Bash' && event.exit_code === 1)
  await hook('sA', 'PostToolUseFailure', { tool_name: 'Read', tool_input: { file_path: 'src/missing.ts' }, tool_use_id: `toolu_${++toolUses}`, error: 'File does not exist.' })
  await mark('toolFailure', (event) => event.type === 'work_trace' && event.hook === 'PostToolUseFailure')

  const report = async (name: string, kind: string, text: string, why?: string) => {
    await ok('sA', 'work_item_report', { token: gated.token, kind, text, ...(why ? { why } : {}) })
    await mark(name, (event) => event.type === 'work_reported' && event.kind === kind)
  }
  await report('reportImpediment', 'impediment', 'work_item_gate refused my labels twice before the start went through')
  await report('reportBetterWay', 'better_way', 'a fixture of the CSV would make the bug show at once')
  await report('reportDecision', 'decision', 'keep the header row in the export', 'Owner said the header row is missing')
  await report('reportAssumption', 'assumption', 'CSV uses ; as separator')
  await report('reportQuestion', 'question', 'asked Owner about the separator; Owner said ;')
  await report('reportRequired', 'required', 'needs write access to the export folder')

  const one = await call('sA', 'work_item_gate', { token: gated.token, step: '1.1', text: 'red', self_check_report: [{ rule: 'test 1.1', accepted: false, evidence: '2 tests red' }] })
  if (one.error || one.value.verdict !== 'rejected') throw new Error(`fullLog: the self check was to fail: ${one.text}`)
  await mark('oneRuleVerdict', (event) => event.type === 'gate_verdict' && !event.accepted && event.by === 'agent')
  await gate('sA', gated.token, '1.1', ['test 1.1'], { labels: { ui: true } })
  await mark('labelsReported', (event) => event.type === 'labels_reported' && event.work_item_id === gated.id)
  await mark('gateCallTrace', (event) => event.type === 'work_trace' && event.hook === 'PostToolUse' && event.tool === TOOL('work_item_gate'))

  // AskUserQuestion: Owner answers one; Agent fills one in itself.
  const asked = { question: 'Which separator?', header: 'CSV', options: [{ label: ';', description: 'semicolon' }, { label: ',' }], multiSelect: false }
  await hook('sA', 'PreToolUse', { tool_name: 'AskUserQuestion', tool_use_id: 'ask_owner', tool_input: { questions: [asked] } })
  await mark('askOwnerPre', (event) => event.type === 'work_trace' && event.hook === 'PreToolUse' && event.tool_use_id === 'ask_owner')
  await hook('sA', 'PostToolUse', { tool_name: 'AskUserQuestion', tool_use_id: 'ask_owner', tool_input: { questions: [asked] }, tool_response: { answers: { 'Which separator?': ';' }, annotations: { 'Which separator?': { notes: 'as in the old export' } } } })
  await mark('askOwnerPost', (event) => event.type === 'work_trace' && event.hook === 'PostToolUse' && event.tool_use_id === 'ask_owner')
  const filled = { question: 'Quote every field?', header: 'Quotes', options: [{ label: 'yes' }, { label: 'no' }], multiSelect: false }
  await hook('sA', 'PreToolUse', { tool_name: 'AskUserQuestion', tool_use_id: 'ask_agent', tool_input: { questions: [filled], answers: { 'Quote every field?': 'no' } } })
  await mark('askAgentPre', (event) => event.type === 'work_trace' && event.hook === 'PreToolUse' && event.tool_use_id === 'ask_agent')
  await hook('sA', 'PostToolUse', { tool_name: 'AskUserQuestion', tool_use_id: 'ask_agent', tool_input: { questions: [filled], answers: { 'Quote every field?': 'no' } }, tool_response: { answers: { 'Quote every field?': 'no' }, annotations: {} } })
  await mark('askAgentPost', (event) => event.type === 'work_trace' && event.hook === 'PostToolUse' && event.tool_use_id === 'ask_agent')

  await gate('sA', gated.token, '1.2', ['test 1.1'])
  ports.reviewer.enqueue('gate', { accepted: false, rule: 'pr 1.1', why: 'The PR description does not say what it changes.' })
  const rejected = await gate('sA', gated.token, '1.3', ['test 1.1', 'pr 1.1'])
  if (rejected.verdict !== 'rejected') throw new Error('fullLog: Drillmaster was to reject 1.3')
  await mark('drillmasterRejection', (event) => event.type === 'gate_verdict' && event.by === 'drillmaster' && !event.accepted)
  // No answer scripted: the reviewer fails, and the gate waits.
  const failed = await gate('sA', gated.token, '1.3', ['test 1.1', 'pr 1.1'])
  if (failed.verdict !== 'pending') throw new Error('fullLog: the review of 1.3 was to fail')
  await mark('reviewFailed', (event) => event.type === 'review_failed')
  await mark('reviewerFailed', (event) => event.type === 'reviewer_used' && event.failed)
  ports.reviewer.enqueue('gate', { accepted: true, rule: null, why: 'The PR says what it changes.' })
  await gate('sA', gated.token, '1.3', ['test 1.1', 'pr 1.1'])
  await mark('drillmasterAccepted', (event) => event.type === 'gate_verdict' && event.by === 'drillmaster' && event.accepted)
  await ownerGate('sA', gated.token, '2.1')
  await mark('ownerGateSubmitted', (event) => event.type === 'gate_submitted' && event.gate === 'owner')
  await hook('sA', 'Stop', { last_assistant_message: 'The PR is open: please review step 2.1.' })
  await mark('agentMessageOnItem', (event) => event.type === 'work_trace' && event.hook === 'Stop' && event.work_item_id === gated.id)
  await mark('tokensUsed', (event) => event.type === 'tokens_used')

  // ---- skipped (#2, sB)
  await hook('sB', 'SessionStart', { source: 'startup' })
  const skipped = await start('sB', '#2', { bug: false })
  await mark('conditionSkip', (event) => event.type === 'step_skip_decided' && event.by === 'condition' && event.work_item_id === skipped.id)
  await ok('sB', 'work_item_skip', { token: skipped.token, step: '1.2', why: 'a docs-only change has no tests to run' })
  await mark('skipRequested', (event) => event.type === 'step_skip_requested')

  // Owner rejects gated's Owner gate and declines skipped's skip: one reading of Owner's words, booked to both.
  let since = await count()
  await decide((question) =>
    question.startsWith(`Owner gate of ${gated.id} `) ? { answer: 'Reject', notes: 'the PR has no test output' } : question.startsWith('Skip step 1.2') ? { answer: 'Decline', notes: 'run them anyway' } : undefined,
  )
  await mark('twoRuleVerdict', (event) => event.type === 'gate_verdict' && event.by === 'owner' && !event.accepted, since)
  await mark('skipDeclined', (event) => event.type === 'step_skip_decided' && event.by === 'owner' && !event.accepted, since)
  await mark('reviewerTwoItems', (event) => event.type === 'reviewer_used' && event.kind === OWNER_WORDS_REVIEW_KIND && event.work_item_ids.length === 2, since)
  await mark('ownerRejectionWords', (event) => event.type === 'work_trace' && event.hook === 'UserPromptSubmit' && event.work_item_id === gated.id, since)

  await ownerGate('sA', gated.token, '2.1')
  await ok('sB', 'work_item_skip', { token: skipped.token, step: '1.2', why: 'a docs-only change: the tests do not touch it' })
  since = await count()
  await decide((question) => (question.startsWith(`Owner gate of ${gated.id} `) || question.startsWith('Skip step 1.2') ? 'Approve' : undefined))
  await mark('ownerGateApproved', (event) => event.type === 'gate_verdict' && event.by === 'owner' && event.accepted, since)
  await mark('skipApproved', (event) => event.type === 'step_skip_decided' && event.by === 'owner' && event.accepted, since)

  ports.reviewer.enqueue('measures', { measured: [{ measure: OWNER_CORRECTIONS.name, occurrences: [{ step: '2.1', events: [marks.ownerRejectionWords], why: 'Owner sent the PR back for its test output.' }] }] })
  await ok('sA', 'work_item_deliver', {
    token: gated.token,
    post_mortem: { keep: [{ refs: ['step 1.3'], text: "Drillmaster's review caught the PR text" }], change: [{ refs: ['tool work_item_gate'], text: 'work_item_gate should say which label it needs before I hand in' }] },
  })
  await app.idle()
  await mark('delivered', (event) => event.type === 'work_item_delivered' && event.work_item_id === gated.id)
  await mark('postMortemComplaint', (event) => event.type === 'post_mortem_written' && event.author === 'agent' && event.work_item_id === gated.id)
  await mark('measuresJudged', (event) => event.type === 'measures_judged' && event.work_item_id === gated.id)
  await ok('sA', 'work_item_report', { token: gated.token, kind: 'added_step', text: 'added the header row test', why: 'Owner asked for it after delivery' })
  await mark('reportAddedStep', (event) => event.type === 'work_reported' && event.kind === 'added_step')
  await appendFile(transcript, replyLines('msg_after_1', later(await lastAt()), 4))
  await hook('sA', 'SessionEnd', { reason: 'exit' })
  await mark('sessionEnd', (event) => event.type === 'work_trace' && event.hook === 'SessionEnd')
  await mark('tokensAfterDelivery', (event) => event.type === 'tokens_used' && event.parts.some((part: { closed: boolean }) => part.closed))

  ports.reviewer.enqueue('gate', { accepted: true, rule: null, why: 'The PR says what it changes.' })
  await gate('sB', skipped.token, '1.3', ['test 1.1', 'pr 1.1'])
  await ownerGate('sB', skipped.token, '2.1')
  await decide((question) => (question.startsWith(`Owner gate of ${skipped.id} `) ? 'Approve' : undefined))
  await ok('sB', 'work_item_deliver', { token: skipped.token, post_mortem: EMPTY_POST_MORTEM })
  await app.idle()

  // ---- the first retrospective
  const firstRetro = await ok('owner', 'workflow_retrospective', {})
  const firstRetroId = firstRetro.retro_id as string
  await mark('retro1', (event) => event.type === 'retrospective_ran' && event.retro_id === firstRetroId)
  await says('owner', 'the Owner gate sent #1 back for test output: make the tests show in the PR')
  await mark('ownerPromptRetro1', (event) => event.type === 'work_trace' && event.hook === 'UserPromptSubmit' && event.session_id === 'owner')
  await ok('owner', 'workflow_retrospective', { retro_id: firstRetroId, analysis: 'Owner sent one PR back for missing test output.', proposals: [{ refs: ['step 1.3'], text: 'plan the work before reproducing the bug' }] })
  await mark('retro1Noted', (event) => event.type === 'retrospective_noted' && event.retro_id === firstRetroId)

  // ---- abandoned (#3): stopped, resumed, taken over, a refused take-up, a switch
  await hook('sC', 'SessionStart', { source: 'startup' })
  const abandoned = await start('sC', '#3', { bug: false })
  await gate('sC', abandoned.token, '1.2', ['test 1.1'])
  await ok('sC', 'work_item_stop', { token: abandoned.token, why: 'Owner switched me to other work; 1.3 is left' })
  await mark('stopped', (event) => event.type === 'work_item_stopped' && !event.implicit)
  await ok('sC', 'work_item_resume', { key: '#3' })
  await mark('resumed', (event) => event.type === 'work_item_resumed' && !event.took_over_from)
  await hook('sC', 'Stop', { last_assistant_message: 'Back on #3.' })
  await hook('sD', 'SessionStart', { source: 'startup' })
  await ok('sD', 'work_item_resume', { key: '#3' })
  await mark('takeOver', (event) => event.type === 'work_item_resumed' && event.took_over_from === 'sC')
  await refused('sD', 'work_item_start', { key: '#9', title: 'work on #9', description: 'the work of #9' })
  await mark('takeUpRefused', (event) => event.type === 'take_up_refused')
  // moved (#5) is started by a call whose session was not found; the hook then binds sD to it.
  const movedStart = await app.callTool(DIR, 'work_item_start', { key: '#5', title: 'work on #5', description: 'the work of #5', labels: { bug: false } })
  if (movedStart.isError) throw new Error('fullLog: the start of #5 was refused')
  const movedValue = movedStart.structuredContent as { work_item_id: string; agent_token: string }
  const moved = { id: movedValue.work_item_id, key: '#5', token: movedValue.agent_token }
  await hook('sD', 'PostToolUse', { tool_name: TOOL('work_item_start'), tool_input: {}, tool_response: [{ type: 'text', text: (movedStart.content[0] as { text: string }).text }] })
  await mark('switchStop', (event) => event.type === 'work_item_stopped' && event.implicit === 'switched')

  // ---- staging: handed in, sent back, an ignored event, handed in again, approved and applied
  await ownerAsksToStage(app, DIR, 'owner')
  const PLAN_FIRST = { op: 'add_step', stage: '1', after: '0', step: { name: 'write the plan', instruction: 'Write the plan in the PR.', gate: 'self', rules: [], report: [] } }
  await ok('owner', 'workflow_stage', { action: 'add', change: 'plan first', purpose: 'Owner sent #1 back', ops: [PLAN_FIRST], open_items: 'redo' })
  await mark('changeStaged', (event) => event.type === 'change_staged')
  ports.reviewer.enqueue('stage_review', reviewOf())
  await ok('owner', 'workflow_stage', { action: 'hand_in' })
  since = await count()
  await decide((question) => (question.startsWith('Hand-in ') ? { answer: 'Reject', notes: 'say why in the purpose' } : undefined))
  await mark('handInSentBack', (event) => event.type === 'stage_decided' && !event.approved, since)
  // Another machine's note, made on the staged change before it moved on: the fold ignores it. No
  // flow here makes one, so it is appended as an import would store it.
  const stale = marks.changeStaged!
  const ignoredId = 'other_stage_noted'
  await ports.store.append(project, { id: ignoredId, at: later(await lastAt(), 500), type: 'stage_noted', base: stale, note: 'from another machine' } as DrillmasterEvent)
  marks.ignoredStaging = ignoredId
  await ownerAsksToStage(app, DIR, 'owner')
  await ok('owner', 'workflow_stage', { action: 'patch', n: 1, patch: { purpose: 'Owner sent #1 back for missing test output' } })
  ports.reviewer.enqueue('stage_review', reviewOf())
  await ok('owner', 'workflow_stage', { action: 'hand_in' })
  since = await count()
  await decide((question) => (question.startsWith('Hand-in ') ? 'Approve' : undefined))
  await mark('handInApproved', (event) => event.type === 'stage_decided' && event.approved, since)
  const applied = await ok('owner', 'workflow_stage', { action: 'apply' })
  if (applied.workflow_version !== '2.0.0') throw new Error(`fullLog: the change was to make 2.0.0, not ${applied.workflow_version}`)
  await mark('workflowChanged', (event) => event.type === 'workflow_changed' && event.staged)

  // ---- moved (#5, sD): edited, inputs, updated to 2.0.0 at 2.1
  await ok('sD', 'work_item_update', { token: moved.token, patch: { title: 'export the CSV with a header row' }, why: 'Owner named it so' })
  await mark('edited', (event) => event.type === 'work_item_edited')
  // No tool sets inputs now (labels took their place): two appended as an older server wrote them,
  // the second going back to the step the item is at and keeping what it did.
  {
    const item = (await app.state(DIR)).workItems[moved.id]!
    const at = { stage: item.stage, step: item.step }
    const stepGuid = FULL_LOG_WORKFLOW.stages[item.stage! - 1]!.steps[item.step! - 1]!.guid
    const kept = [...item.passed_step_guids, ...item.skipped_step_guids, ...item.condition_skipped_step_guids]
    const base = { type: 'input_set', work_item_id: moved.id, ...at, step_guid: stepGuid, name: 'audience', by: 'agent' }
    await ports.store.append(project, { id: 'old_input_1', at: later(await lastAt()), ...base, value: 'internal', explanation: 'only the team reads the export' } as DrillmasterEvent)
    await ports.store.append(project, { id: 'old_input_2', at: later(await lastAt()), ...base, value: 'customers', by: 'owner', goes_back: { to: { ...at, step_guid: stepGuid }, kept } } as DrillmasterEvent)
    marks.inputSet = 'old_input_1'
    marks.inputSetGoesBack = 'old_input_2'
  }
  await gate('sD', moved.token, '1.2', ['test 1.1'])
  ports.reviewer.enqueue('gate', { accepted: true, rule: null, why: 'The PR says what it changes.' })
  const updated = await gate('sD', moved.token, '1.3', ['test 1.1', 'pr 1.1'])
  if (updated.update?.to_version !== '2.0.0') throw new Error(`fullLog: #5 was to update to 2.0.0: ${JSON.stringify(updated)}`)
  await mark('renumberingUpdate', (event) => event.type === 'work_item_updated' && event.work_item_id === moved.id)
  // Every step of stage 1 moved, so the item does stage 1 again on 2.0.0: the plan, then "run the
  // tests" as 1.3 ("reproduce the bug", 1.2, is skipped by its condition), then 1.4.
  await gate('sD', moved.token, '1.1', [])
  await gate('sD', moved.token, '1.3', ['test 1.1'])
  ports.reviewer.enqueue('gate', { accepted: true, rule: null, why: 'The PR says what it changes.' })
  await gate('sD', moved.token, '1.4', ['test 1.1', 'pr 1.1'])
  await ownerGate('sD', moved.token, '2.1')
  await decide((question) => (question.startsWith(`Owner gate of ${moved.id} `) ? 'Approve' : undefined))
  await ok('sD', 'work_item_deliver', { token: moved.token, post_mortem: EMPTY_POST_MORTEM })
  await app.idle()

  // ---- abandoned (#3): Owner says to drop it, outside any item
  await says('owner', 'drop #3, it is done elsewhere')
  await ok(null, 'work_item_abandon', { key: '#3', why: 'Owner: done elsewhere', post_mortem: EMPTY_POST_MORTEM })
  await mark('abandoned', (event) => event.type === 'work_item_abandoned')

  // ---- plain (#6, sF, on 2.0.0)
  await hook('sF', 'SessionStart', { source: 'startup' })
  const plain = await start('sF', '#6')
  const needs = await call('sF', 'work_item_gate', { token: plain.token, step: '1.1', text: 'planned', self_check_report: [] })
  if (!needs.error) throw new Error('fullLog: the gate of #6 was to need label bug')
  await mark('gateLabelsNeeded', (event) => event.type === 'labels_needed' && event.work_item_id === plain.id)
  await gate('sF', plain.token, '1.1', [], { labels: { bug: true } })
  await gate('sF', plain.token, '1.2', ['test 1.1'])
  await gate('sF', plain.token, '1.3', ['test 1.1'])
  ports.reviewer.enqueue('gate', { accepted: true, rule: null, why: 'The PR says what it changes.' })
  await gate('sF', plain.token, '1.4', ['test 1.1', 'pr 1.1'])
  await ownerGate('sF', plain.token, '2.1')
  await decide((question) => (question.startsWith(`Owner gate of ${plain.id} `) ? 'Approve' : undefined))
  await ok('sF', 'work_item_deliver', { token: plain.token, post_mortem: EMPTY_POST_MORTEM })
  await app.idle()

  // ---- Drillmaster's own question, answered by Owner in AskUserQuestion. No flow records an
  // owner_asked now: it is appended as an older server wrote it.
  const dmQuestion = 'Run the retrospective now?'
  await ports.store.append(project, { id: 'old_owner_asked', at: later(await lastAt()), type: 'owner_asked', session_id: 'owner', tool_use_id: 'ask_dm', questions: [dmQuestion] } as DrillmasterEvent)
  marks.ownerAsked = 'old_owner_asked'
  const dmAsk = { question: dmQuestion, header: 'Retro', options: [{ label: 'yes' }, { label: 'later' }], multiSelect: false }
  await hook('owner', 'PreToolUse', { tool_name: 'AskUserQuestion', tool_use_id: 'ask_dm', tool_input: { questions: [dmAsk] } })
  await hook('owner', 'PostToolUse', { tool_name: 'AskUserQuestion', tool_use_id: 'ask_dm', tool_input: { questions: [dmAsk] }, tool_response: { answers: { [dmQuestion]: 'yes' }, annotations: {} } })
  await mark('drillmasterAnswer', (event) => event.type === 'work_trace' && event.hook === 'PostToolUse' && event.tool_use_id === 'ask_dm')

  // ---- the second retrospective
  const secondRetro = await ok('owner', 'workflow_retrospective', {})
  const secondRetroId = secondRetro.retro_id as string
  await mark('retro2', (event) => event.type === 'retrospective_ran' && event.retro_id === secondRetroId)
  await says('owner', 'planning first helped #5; keep it')
  await mark('ownerPromptRetro2', (event) => event.type === 'work_trace' && event.hook === 'UserPromptSubmit' && event.session_id === 'owner')
  await ok('owner', 'workflow_retrospective', { retro_id: secondRetroId, analysis: 'The plan step sent #5 back once, and it went through.', proposals: [{ refs: ['step 1.1'], text: 'keep the plan step' }] })
  await mark('retro2Noted', (event) => event.type === 'retrospective_noted' && event.retro_id === secondRetroId)

  await app.idle()
  await temp.remove()
  const events = await all()
  const name = ({ id, key }: { id: string; key: string }) => ({ id, key })
  return {
    app,
    ports,
    dir: DIR,
    events,
    items: { gated: name(gated), skipped: name(skipped), abandoned: name(abandoned), moved: name(moved), plain: name(plain) },
    retros: [firstRetroId, secondRetroId],
    marks,
  }
}
