import { beforeAll, describe, expect, it } from 'vitest'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { REPORT_KINDS } from '../../src/core/events.js'
import { foldState } from '../../src/core/state.js'
import { fullLog, type FullLog } from '../fixtures/fullLog.js'

let log: FullLog
let byId: Map<string, any>
let built = 0
beforeAll(async () => {
  const started = Date.now()
  log = await fullLog()
  built = Date.now() - started
  byId = new Map(log.events.map((event) => [event.id, event]))
}, 60_000)

const marked = (name: string) => {
  const id = log.marks[name]
  expect(id, `mark ${name}`).toBeDefined()
  const event = byId.get(id!)
  expect(event, `event of mark ${name}`).toBeDefined()
  return event
}
const ofType = (type: DrillmasterEvent['type']) => log.events.filter((event) => event.type === type) as any[]

describe('the full log fixture (round 31)', () => {
  it('builds in a few seconds, with unique ids, every item and both retrospectives', () => {
    expect(built).toBeLessThan(20_000)
    expect(new Set(log.events.map((event) => event.id)).size).toBe(log.events.length)
    const ids = Object.values(log.items).map((item) => item.id)
    expect(new Set(ids).size).toBe(5)
    expect(Object.values(log.items).map((item) => item.key)).toEqual(['#1', '#2', '#3', '#5', '#6'])
    const state = foldState(log.events)
    expect(Object.fromEntries(Object.entries(log.items).map(([name, item]) => [name, state.workItems[item.id]!.status]))).toEqual({
      gated: 'delivered',
      skipped: 'delivered',
      abandoned: 'abandoned',
      moved: 'delivered',
      plain: 'delivered',
    })
    expect(ofType('retrospective_ran').map((event) => event.retro_id)).toEqual(log.retros)
  })

  it('holds gate verdicts with one and two rules, a Drillmaster rejection, a failed review, and an Owner gate decided in chat', () => {
    expect(marked('oneRuleVerdict')).toMatchObject({ type: 'gate_verdict', accepted: false, by: 'agent', rule: 'test 1.1' })
    expect(marked('twoRuleVerdict')).toMatchObject({ type: 'gate_verdict', accepted: false, by: 'owner', via: 'chat', rule: 'test 1.1, pr 1.1', work_item_id: log.items.gated.id })
    expect(marked('drillmasterRejection')).toMatchObject({ type: 'gate_verdict', accepted: false, by: 'drillmaster', rule: 'pr 1.1' })
    expect(marked('drillmasterAccepted')).toMatchObject({ type: 'gate_verdict', accepted: true, by: 'drillmaster' })
    expect(marked('reviewFailed')).toMatchObject({ type: 'review_failed', work_item_id: log.items.gated.id, error: expect.any(String) })
    expect(marked('ownerGateSubmitted')).toMatchObject({ type: 'gate_submitted', gate: 'owner', stage: 2, step: 1 })
    expect(marked('ownerGateApproved')).toMatchObject({ type: 'gate_verdict', accepted: true, by: 'owner', via: 'chat', owner_words: expect.any(String) })
  })

  it('holds skips asked, declined, approved, and one by condition', () => {
    expect(marked('skipRequested')).toMatchObject({ type: 'step_skip_requested', decided_by: 'owner', work_item_id: log.items.skipped.id })
    expect(marked('skipDeclined')).toMatchObject({ type: 'step_skip_decided', accepted: false, by: 'owner', via: 'chat' })
    expect(marked('skipApproved')).toMatchObject({ type: 'step_skip_decided', accepted: true, by: 'owner', via: 'chat' })
    expect(marked('conditionSkip')).toMatchObject({ type: 'step_skip_decided', accepted: true, by: 'condition', stage: 1, step: 1 })
    expect(ofType('step_skip_requested')).toHaveLength(2)
  })

  it('holds inputs, one going back', () => {
    expect(marked('inputSet')).toMatchObject({ type: 'input_set', work_item_id: log.items.moved.id, name: 'audience', value: 'internal', by: 'agent' })
    expect(marked('inputSet')).not.toHaveProperty('goes_back')
    expect(marked('inputSetGoesBack')).toMatchObject({ type: 'input_set', by: 'owner', goes_back: { to: { stage: 1, step: 2 }, kept: expect.any(Array) } })
  })

  it('holds labels reported, refused, checked and needed, at a start and on an item', () => {
    expect(marked('labelsReported')).toMatchObject({ type: 'labels_reported', work_item_id: log.items.gated.id, labels: [{ name: 'ui', value: true }] })
    expect(marked('startLabelsRefused')).toMatchObject({ type: 'labels_checked', key: '#1', accepted: false, why: expect.stringContaining('new export') })
    expect(marked('startLabelsRefused')).not.toHaveProperty('work_item_id')
    expect(marked('startLabelsCheck')).toMatchObject({ type: 'labels_checked', key: '#1', accepted: true, labels: [{ name: 'bug', value: true }] })
    expect(marked('startLabelsNeeded')).toMatchObject({ type: 'labels_needed', key: '#1', labels: [{ name: 'bug' }], needed_by: { kind: 'step', name: 'reproduce the bug' } })
    expect(marked('startLabelsNeeded')).not.toHaveProperty('work_item_id')
    expect(marked('gateLabelsNeeded')).toMatchObject({ type: 'labels_needed', work_item_id: log.items.plain.id, labels: [{ name: 'bug' }] })
  })

  it('holds a report of each kind, the impediment naming a Drillmaster tool', () => {
    const kinds = new Set(ofType('work_reported').map((event) => event.kind))
    expect([...REPORT_KINDS].filter((kind) => !kinds.has(kind))).toEqual([])
    expect(marked('reportImpediment')).toMatchObject({ kind: 'impediment', text: expect.stringContaining('work_item_gate') })
    expect(marked('reportDecision')).toMatchObject({ kind: 'decision', why: expect.any(String) })
    expect(marked('reportAddedStep')).toMatchObject({ kind: 'added_step', why: expect.any(String) })
    for (const name of ['reportBetterWay', 'reportAssumption', 'reportQuestion', 'reportRequired']) expect(marked(name)).toMatchObject({ type: 'work_reported' })
  })

  it("holds AskUserQuestion answered by Owner, filled in by Agent, and Owner's answer to Drillmaster's own question", () => {
    expect(marked('askOwnerPre')).toMatchObject({ type: 'work_trace', hook: 'PreToolUse', tool: 'AskUserQuestion' })
    expect(marked('askOwnerPost')).toMatchObject({
      hook: 'PostToolUse',
      asked: [{ question: 'Which separator?', options: [';: semicolon', ','] }],
      answers: [{ question: 'Which separator?', answer: ';', notes: 'as in the old export' }],
    })
    expect(marked('askAgentPre')).toMatchObject({ hook: 'PreToolUse', agent_answers: [{ question: 'Quote every field?', answer: 'no' }] })
    expect(marked('askAgentPost')).toMatchObject({ hook: 'PostToolUse', agent_answers: [{ question: 'Quote every field?', answer: 'no' }] })
    expect(marked('askAgentPost')).not.toHaveProperty('answers')
    expect(marked('ownerAsked')).toMatchObject({ type: 'owner_asked', tool_use_id: 'ask_dm' })
    expect(marked('drillmasterAnswer')).toMatchObject({ hook: 'PostToolUse', tool_use_id: 'ask_dm', answers: [{ answer: 'yes' }], work_item_id: null })
    expect(foldState(log.events).ownerAsked).toHaveProperty('ask_dm')
  })

  it("holds Agent's messages and Owner's prompts, on items and outside any item, during the retrospectives too", () => {
    expect(marked('agentMessageOutside')).toMatchObject({ hook: 'Stop', work_item_id: null, agent_message: expect.any(String) })
    expect(marked('agentMessageOnItem')).toMatchObject({ hook: 'Stop', work_item_id: log.items.gated.id, agent_message: expect.any(String) })
    expect(marked('ownerPromptOutside')).toMatchObject({ hook: 'UserPromptSubmit', work_item_id: null, prompt: expect.any(String) })
    expect(marked('ownerPromptOnItem')).toMatchObject({ hook: 'UserPromptSubmit', work_item_id: log.items.gated.id })
    const [first, second] = [marked('retro1'), marked('retro2')]
    expect(marked('ownerPromptRetro1')).toMatchObject({ work_item_id: null })
    expect(marked('ownerPromptRetro1').at > first.at && marked('ownerPromptRetro1').at < marked('retro1Noted').at).toBe(true)
    expect(marked('ownerPromptRetro2')).toMatchObject({ work_item_id: null })
    expect(marked('ownerPromptRetro2').at > second.at && marked('ownerPromptRetro2').at < marked('retro2Noted').at).toBe(true)
  })

  it('holds passing and failed tool calls, and a gate call traced with its input', () => {
    expect(marked('preToolUse')).toMatchObject({ hook: 'PreToolUse', tool: 'Bash' })
    expect(marked('bashPassed')).toMatchObject({ hook: 'PostToolUse', tool: 'Bash', exit_code: 0, error: false })
    expect(marked('bashFailed')).toMatchObject({ hook: 'PostToolUse', tool: 'Bash', exit_code: 1, error: true })
    expect(marked('toolFailure')).toMatchObject({ hook: 'PostToolUseFailure', tool: 'Read', error: true })
    const gateCall = marked('gateCallTrace')
    expect(gateCall).toMatchObject({ hook: 'PostToolUse', tool: 'mcp__plugin_drillmaster_drillmaster__work_item_gate', work_item_id: log.items.gated.id })
    expect(JSON.parse(gateCall.input)).toMatchObject({ step: '1.1', token: '[redacted]' })
  })

  it("holds Agent's tokens and Drillmaster's reviewer calls: one booked to two items, one failed", () => {
    expect(marked('tokensUsed')).toMatchObject({ type: 'tokens_used', session_id: 'sA', transcript: 'session', parts: [{ work_item_id: log.items.gated.id, closed: false }] })
    expect(marked('tokensAfterDelivery')).toMatchObject({ type: 'tokens_used', parts: [{ work_item_id: log.items.gated.id, closed: true }] })
    expect(marked('reviewerTwoItems')).toMatchObject({ type: 'reviewer_used', kind: 'owner_words', failed: false, usage: [{ model: 'claude-opus-5-5', output: 30 }] })
    expect([...marked('reviewerTwoItems').work_item_ids].sort()).toEqual([log.items.gated.id, log.items.skipped.id].sort())
    expect(marked('reviewerFailed')).toMatchObject({ type: 'reviewer_used', kind: 'gate', failed: true, work_item_ids: [log.items.gated.id] })
  })

  it('holds a stop, a resume, a take-over, a refused take-up, a switch and a session end', () => {
    expect(marked('stopped')).toMatchObject({ type: 'work_item_stopped', work_item_id: log.items.abandoned.id, why: expect.any(String) })
    expect(marked('stopped')).not.toHaveProperty('implicit')
    expect(marked('resumed')).toMatchObject({ type: 'work_item_resumed', work_item_id: log.items.abandoned.id, session_id: 'sC' })
    expect(marked('takeOver')).toMatchObject({ type: 'work_item_resumed', work_item_id: log.items.abandoned.id, session_id: 'sD', took_over_from: 'sC' })
    expect(marked('takeUpRefused')).toMatchObject({ type: 'take_up_refused', session_id: 'sD', tool: 'work_item_start', key: '#9', held: { work_item_id: log.items.abandoned.id, key: '#3' } })
    expect(marked('switchStop')).toMatchObject({ type: 'work_item_stopped', implicit: 'switched', session_id: 'sD', work_item_id: log.items.abandoned.id })
    expect(marked('sessionEnd')).toMatchObject({ type: 'work_trace', hook: 'SessionEnd', session_id: 'sA' })
  })

  it('holds an abandon, an edit, and an item moved to a newer version where its steps are renumbered', () => {
    expect(marked('abandoned')).toMatchObject({ type: 'work_item_abandoned', work_item_id: log.items.abandoned.id, quote: 'drop #3', owner_words: expect.any(String) })
    expect(marked('edited')).toMatchObject({ type: 'work_item_edited', work_item_id: log.items.moved.id, changes: { title: { to: 'export the CSV with a header row' } } })
    const update = marked('renumberingUpdate')
    expect(update).toMatchObject({ type: 'work_item_updated', work_item_id: log.items.moved.id, from_version: '1.0.0', to_version: '2.0.0', resumes_at: { stage: 1, step: 1 } })
    // "run the tests" is 1.2 in 1.0.0 and 1.3 in 2.0.0, under one GUID.
    const versions = ofType('workflow_changed').map((event) => event.workflow)
    const tests = (version: string) => versions.findLast((workflow) => workflow.version === version).stages[0].steps.find((candidate: { name: string }) => candidate.name === 'run the tests')
    expect(tests('1.0.0').n).toBe(2)
    expect(tests('2.0.0')).toMatchObject({ n: 3, guid: tests('1.0.0').guid })
    // Gates of the moved item on both versions.
    expect(ofType('gate_verdict').filter((event) => event.work_item_id === log.items.moved.id).map((event) => [event.workflow_version, `${event.stage}.${event.step}`])).toEqual([
      ['1.0.0', '1.2'],
      ['1.0.0', '1.3'],
      ['2.0.0', '1.1'],
      ['2.0.0', '1.3'],
      ['2.0.0', '1.4'],
      ['2.0.0', '2.1'],
    ])
  })

  it('holds staging: a hand-in sent back, an ignored event, a hand-in approved and applied', () => {
    expect(marked('changeStaged')).toMatchObject({ type: 'change_staged', edit: 'add', change: 'plan first' })
    expect(marked('handInSentBack')).toMatchObject({ type: 'stage_decided', hand_in: 1, approved: false, by: 'owner', via: 'chat' })
    expect(marked('ignoredStaging')).toMatchObject({ type: 'stage_noted', base: log.marks.changeStaged })
    expect(foldState(log.events).ignoredStaging).toEqual([expect.objectContaining({ event: log.marks.ignoredStaging, type: 'stage_noted', why: expect.stringContaining(`made on ${log.marks.changeStaged}`) })])
    expect(marked('handInApproved')).toMatchObject({ type: 'stage_decided', hand_in: 2, approved: true })
    expect(marked('workflowChanged')).toMatchObject({ type: 'workflow_changed', workflow: { version: '2.0.0' }, staged: { hand_in: 2 } })
    expect(ofType('stage_handed_in')).toHaveLength(2)
  })

  it("holds Agent's post mortem naming a tool, and Drillmaster's measures on every delivered item", () => {
    expect(marked('postMortemComplaint')).toMatchObject({ type: 'post_mortem_written', author: 'agent', change: [{ refs: [expect.objectContaining({ ref: 'tool work_item_gate' })], text: expect.any(String) }] })
    expect(marked('measuresJudged')).toMatchObject({ type: 'measures_judged', work_item_id: log.items.gated.id, measured: expect.arrayContaining([{ measure: 'owner corrections', occurrences: [{ step_guid: expect.any(String), events: [log.marks.ownerRejectionWords], why: expect.any(String) }] }]) })
    const delivered = ofType('work_item_delivered').map((event) => event.work_item_id)
    expect(ofType('measures_judged').map((event) => event.work_item_id).sort()).toEqual([...delivered].sort())
  })

  it('holds two retrospectives, each recorded, with items delivered before the first and between them', () => {
    const [first, second] = [marked('retro1'), marked('retro2')]
    expect(first).toMatchObject({ retro_id: log.retros[0], work_items: [log.items.gated.id, log.items.skipped.id], summary: expect.any(String) })
    expect(second).toMatchObject({ retro_id: log.retros[1], summary: expect.any(String) })
    expect([...second.work_items].sort()).toEqual([log.items.moved.id, log.items.plain.id].sort())
    expect(marked('retro1Noted')).toMatchObject({ type: 'retrospective_noted', retro_id: log.retros[0], analysis: expect.any(String), proposals: [expect.objectContaining({ text: expect.any(String) })] })
    expect(marked('retro2Noted')).toMatchObject({ type: 'retrospective_noted', retro_id: log.retros[1] })
    // The abandon falls in the second window.
    expect(marked('abandoned').at > first.at && marked('abandoned').at < second.at).toBe(true)
  })

  it('names an event for every mark', () => {
    expect(Object.entries(log.marks).filter(([, id]) => !byId.has(id))).toEqual([])
  })
})
