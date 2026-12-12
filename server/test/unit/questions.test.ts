import { describe, expect, it } from 'vitest'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { handleHook } from '../../src/core/hooks.js'
import { measureDeliveredItems } from '../../src/core/measures.js'
import { decideOwnerQuestion, pendingOwnerQuestions } from '../../src/core/questions.js'
import { foldState } from '../../src/core/state.js'
import type { WorkflowDocument } from '../../src/core/workflow.js'
import { WORKFLOW_3 } from '../helpers.js'

const at = '2026-11-09T10:00:00Z'
const MOOD: WorkflowDocument['inputs'][number] = {
  name: 'value',
  options: [
    { value: 'low', description: 'nice to have' },
    { value: 'high', description: 'Owner needs it' },
  ],
  guid: 'guid-input',
  set_at: '1.1',
  by: 'owner',
  instruction: 'How much is this worth to you?',
}
const WORKFLOW: WorkflowDocument = { ...WORKFLOW_3, version: '1.0.0', inputs: [MOOD] }
const asEvents = (events: object[]) => events.map((event, i) => ({ id: `x${i}`, at, ...event })) as DrillmasterEvent[]

const base = asEvents([
  { type: 'project_initialized', dir: '/p', workflow: WORKFLOW },
  { type: 'work_item_started', work_item_id: 'wi_1', issue: '#7', workflow_version: '1.0.0', token_hash: 'h', stage: 1, step: 1 },
  { type: 'session_registered', session_id: 's1', source: 'startup' },
  { type: 'session_bound', session_id: 's1', work_item_id: 'wi_1' },
  { type: 'gate_verdict', work_item_id: 'wi_1', stage: 1, step: 1, accepted: true, by: 'agent', why: 'ok', rule: null, next: { stage: 1, step: 2 }, done: false },
  { type: 'gate_verdict', work_item_id: 'wi_1', stage: 1, step: 2, accepted: true, by: 'agent', why: 'ok', rule: null, next: { stage: 2, step: 1 }, done: false },
  { type: 'gate_submitted', work_item_id: 'wi_1', stage: 2, step: 1, gate: 'owner', self_check: [], text: 'PR #40' },
])
const GATE_QUESTION = 'Owner gate of wi_1 (#7), step 2.1 "Owner approves": is this what Owner wants?'
const INPUT_QUESTION = 'Input "value" for wi_1 (#7): How much is this worth to you?'

const hook = (events: DrillmasterEvent[], hookEvent: string, payload: Record<string, unknown>) => handleHook(foldState(events), hookEvent, { session_id: 's1', ...payload }, false)
const ask = (events: DrillmasterEvent[], toolUseId: string, input: Record<string, unknown>) =>
  hook(events, 'PreToolUse', { tool_name: 'AskUserQuestion', tool_use_id: toolUseId, tool_input: input })
const answered = (events: DrillmasterEvent[], toolUseId: string, input: Record<string, unknown>, answers: Record<string, string>) =>
  hook(events, 'PostToolUse', { tool_name: 'AskUserQuestion', tool_use_id: toolUseId, tool_input: input, tool_response: { answers } })

describe("Owner's pending questions", () => {
  it('asks the Owner gate, and the input Owner sets at a step already passed', () => {
    const questions = pendingOwnerQuestions(foldState(base))
    expect(questions.map((question) => [question.kind, question.question])).toEqual([
      ['owner_gate', GATE_QUESTION],
      ['owner_input', INPUT_QUESTION],
    ])
    expect(questions[1]).toMatchObject({
      question: INPUT_QUESTION,
      header: 'value',
      options: [
        { label: 'low', description: 'nice to have' },
        { label: 'high', description: 'Owner needs it' },
      ],
      decides_on: expect.stringContaining('How much is this worth to you?'),
    })
  })

  it("says what Owner decides on at an Owner gate: Agent's report, the assumptions, and the rules", () => {
    const withAssumption = [...base, ...asEvents([{ type: 'work_reported', work_item_id: 'wi_1', stage: 1, step: 1, kind: 'assumption', text: 'CSV uses ; as separator' }])]
    const gate = pendingOwnerQuestions(foldState(withAssumption)).find((question) => question.kind === 'owner_gate')!
    const preview = gate.decides_on
    expect(preview).toContain('## What Agent reports\nPR #40')
    expect(preview).toContain('## Assumptions Agent made\n- CSV uses ; as separator')
    expect(preview).toContain('## The rules it must meet\n- pr 1.1: the PR says what it changes (verified by reading the PR description)')
  })

  it('waits for Owner on the latest hand-in of the staged change, with every change, the review and how it is judged', () => {
    const staged = asEvents([
      { id: 'st_1', type: 'change_staged', base: null, edit: 'add', change: 'add a lint step', purpose: 'Owner fixed lint', ops: [], open_items: 'redo', on_version: '1.0.0' },
    ])
    const handIn = asEvents([
      { id: 'st_2', type: 'change_staged', base: 'st_1', edit: 'add', change: 'time it', purpose: 'see speed', ops: [], open_items: 'go_through', on_version: '1.0.0' },
    ])
    const handed = asEvents([{ id: 'st_3', type: 'stage_handed_in', base: 'st_2', hand_in: 1, review: 'Step 1.2 has no rule.', experiment: { measure: 'owner_friction_per_item', purpose: 'fewer fixes', hypothesis: 'no more lint fixes', target: 0, judge_after: 2 } }])
    const waiting = pendingOwnerQuestions(foldState([...base, ...staged, ...handIn, ...handed])).filter((question) => question.kind === 'staged_change')
    expect(waiting).toEqual([
      expect.objectContaining({
        question: expect.stringMatching(/^Hand-in 1 of the staged change: 2 changes to the workflow, applied together as one version\. Does Owner approve hand-in 1\?/),
        header: 'Hand-in 1',
        decides_on: expect.stringContaining('## The changes (2)\n1. add a lint step: Owner fixed lint (open work items: redo)\n2. time it: see speed (open work items: go through)'),
      }),
    ])
    expect(waiting[0]!.decides_on).toContain("## Drillmaster's review\nStep 1.2 has no rule.")
    expect(waiting[0]!.decides_on).toContain('On owner_friction_per_item, aiming for 0, after 2 delivered work items.')
    const decided = foldState([...base, ...staged, ...handIn, ...handed, ...asEvents([{ type: 'stage_decided', base: 'st_3', hand_in: 1, approved: false, by: 'owner', via: 'chat', quote: 'no' }])])
    expect(pendingOwnerQuestions(decided).filter((question) => question.kind === 'staged_change')).toEqual([])
  })

})

describe("Owner decides in Owner's own words; the hooks only record and remind", () => {
  const gateQuestion = { question: GATE_QUESTION, header: 'Owner gate', options: [{ label: 'Approve', description: 'ship it' }, { label: 'Reject', description: 'no' }], multiSelect: false }

  it('never blocks an AskUserQuestion, and decides nothing from one', () => {
    for (const input of [{ questions: [gateQuestion] }, { questions: [gateQuestion], answers: { [GATE_QUESTION]: 'Approve' } }]) {
      const outcome = ask(base, 'tu_1', input)
      expect(outcome.output).toBeUndefined()
      expect(outcome.events.map((event) => event.type)).toEqual(['work_trace'])
    }
    // Claude Code puts Owner's answers from the dialog into tool_input too, by the time of PostToolUse.
    const outcome = answered(base, 'tu_1', { questions: [gateQuestion], answers: { [GATE_QUESTION]: 'Approve' } }, { [GATE_QUESTION]: 'Approve' })
    expect(outcome.output).toBeUndefined()
    expect(outcome.events.map((event) => event.type)).toEqual(['work_trace'])
    expect(outcome.events[0]).toMatchObject({ answers: [{ question: GATE_QUESTION, answer: 'Approve' }] })
  })

  it('records answers Agent filled in itself as Agent\'s, never as Owner\'s', () => {
    const filledIn = { questions: [gateQuestion], answers: { [GATE_QUESTION]: 'Approve' } }
    const pre = ask(base, 'tu_2', filledIn)
    expect(pre.events[0]).toMatchObject({ hook: 'PreToolUse', agent_answers: [{ question: GATE_QUESTION, answer: 'Approve' }] })
    const outcome = answered([...base, ...asEvents(pre.events)], 'tu_2', filledIn, { [GATE_QUESTION]: 'Approve' })
    expect(outcome.events[0]).toMatchObject({ agent_answers: [{ question: GATE_QUESTION, answer: 'Approve' }] })
    expect(outcome.events[0]).not.toHaveProperty('answers')
  })

  it('reminds Agent, at a chat prompt, what waits for Owner and when Drillmaster reads it', () => {
    const outcome = hook(base, 'UserPromptSubmit', { prompt: 'looks good, approve' })
    expect(outcome.events.map((event) => event.type)).toEqual(['work_trace'])
    expect((outcome.output as any).hookSpecificOutput).toEqual({
      hookEventName: 'UserPromptSubmit',
      additionalContext: "Drillmaster: 2 decisions wait for Owner (owner gate, value). Drillmaster reads Owner's words, and records what Owner accepted or rejected, when work_status is called.",
    })
  })

  it('still folds the events of the old Approve/Reject questions', () => {
    const old = asEvents([
      { type: 'owner_asked', session_id: 's1', tool_use_id: 'tu_1', questions: [GATE_QUESTION] },
      { type: 'owner_commented', question: 'owner_gate wi_1 2.1', work_item_id: 'wi_1', comment: 'why a header?' },
      { type: 'gate_verdict', work_item_id: 'wi_1', stage: 2, step: 1, accepted: false, by: 'owner', via: 'question', why: 'Owner rejected.', rule: null, next: { stage: 2, step: 1 }, done: false },
    ])
    const state = foldState([...base, ...old])
    expect(state.workItems.wi_1).toMatchObject({ stage: 2, step: 1, pending_gate: null, rejections: 1 })
    expect(pendingOwnerQuestions(state).map((question) => question.kind)).toEqual(['owner_input'])
  })

  it("drops the assumptions of a step when Owner sends its gate back, and keeps those of other steps", () => {
    const assumed = asEvents([
      { type: 'work_reported', work_item_id: 'wi_1', stage: 1, step: 1, kind: 'assumption', text: 'CSV uses ; as separator' },
      { type: 'work_reported', work_item_id: 'wi_1', stage: 2, step: 1, kind: 'assumption', text: 'the path stays on its own line' },
      { type: 'gate_verdict', work_item_id: 'wi_1', stage: 2, step: 1, accepted: false, by: 'owner', via: 'chat', why: 'Owner rejected in chat: "one line"', rule: null, next: { stage: 2, step: 1 }, done: false },
      { type: 'work_reported', work_item_id: 'wi_1', stage: 2, step: 1, kind: 'assumption', text: 'one line, path last' },
      { type: 'gate_submitted', work_item_id: 'wi_1', stage: 2, step: 1, gate: 'owner', self_check: [], text: 'PR #40, revised' },
    ])
    const gate = pendingOwnerQuestions(foldState([...base, ...assumed])).find((question) => question.kind === 'owner_gate')!
    expect(gate.decides_on).toContain('## Assumptions Agent made\n- CSV uses ; as separator\n- one line, path last\n')
    expect(gate.decides_on).not.toContain('the path stays on its own line')
  })

  it('passes the Owner gate on an acceptance, and sends it back on a rejection, with Owner\'s words as why', () => {
    const state = foldState(base)
    const [gate, input] = pendingOwnerQuestions(state)
    const accepted = decideOwnerQuestion(state, gate!, { decision: 'accepted', owner_words: 'x9', quote: 'ship it' })
    expect(accepted.events[0]).toMatchObject({ type: 'gate_verdict', accepted: true, by: 'owner', via: 'chat', owner_words: 'x9', why: 'Owner accepted in chat: "ship it"', done: true })
    const rejected = decideOwnerQuestion(state, gate!, { decision: 'rejected', owner_words: 'x9', quote: 'rename the file' })
    expect(rejected.events[0]).toMatchObject({ type: 'gate_verdict', accepted: false, by: 'owner', via: 'chat', why: 'Owner rejected in chat: "rename the file"', next: { stage: 2, step: 1 } })
    expect(rejected.lines).toEqual(['Owner rejected the Owner gate of step 2.1 in chat: "rename the file". Do what Owner asks, and hand the gate in again.'])
    expect(decideOwnerQuestion(state, input!, { decision: 'rejected', owner_words: 'x9', quote: 'no' })).toEqual({ events: [], lines: [] })
    expect(decideOwnerQuestion(state, input!, { decision: 'accepted', owner_words: 'x9', quote: 'high', value: 'high' }).events).toContainEqual(expect.objectContaining({ type: 'input_set', value: 'high', by: 'owner', owner_words: 'x9' }))
  })
})

describe("Owner's corrections, whatever the channel", () => {
  const delivered = asEvents([{ type: 'work_item_delivered', work_item_id: 'wi_1', pr: '#40' }])
  const verdict = (accepted: boolean, via: 'question' | 'prompt') =>
    asEvents([{ type: 'gate_verdict', work_item_id: 'wi_1', stage: 2, step: 1, accepted, by: 'owner', via, why: 'w', rule: null, next: { stage: null, step: null }, done: accepted }])
  const prompt = asEvents([{ type: 'work_trace', session_id: 's1', work_item_id: 'wi_1', stage: 2, step: 1, hook: 'UserPromptSubmit', prompt: 'p' }])
  const corrections = (events: DrillmasterEvent[]) => measureDeliveredItems([...base, ...events, ...delivered])[0]!.values.owner_friction_per_item

  it('counts every chat prompt, and every rejected Owner gate', () => {
    expect(corrections(verdict(true, 'question'))).toBe(0)
    expect(corrections(verdict(false, 'question'))).toBe(1)
    expect(corrections([...prompt, ...verdict(true, 'question')])).toBe(1)
    expect(corrections([...prompt, ...verdict(false, 'question')])).toBe(2)
  })
})
