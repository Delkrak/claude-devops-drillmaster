import { describe, expect, it } from 'vitest'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { handleHook } from '../../src/core/hooks.js'
import { measureDeliveredItems } from '../../src/core/measures.js'
import { askUserQuestionInput, pendingOwnerQuestions } from '../../src/core/questions.js'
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
const GATE_QUESTION = 'Owner gate of wi_1 (#7), step 2.1 "Owner approves": is this what you want? What you approve is beside the options.'
const INPUT_QUESTION = 'Input "value" for wi_1 (#7): How much is this worth to you?'

const hook = (events: DrillmasterEvent[], hookEvent: string, payload: Record<string, unknown>) => handleHook(foldState(events), hookEvent, { session_id: 's1', ...payload }, false)
const ask = (events: DrillmasterEvent[], toolUseId: string, input: Record<string, unknown>) =>
  hook(events, 'PreToolUse', { tool_name: 'AskUserQuestion', tool_use_id: toolUseId, tool_input: input })
const answered = (events: DrillmasterEvent[], toolUseId: string, answers: Record<string, string>, annotations: Record<string, unknown> = {}) =>
  hook(events, 'PostToolUse', { tool_name: 'AskUserQuestion', tool_use_id: toolUseId, tool_input: { answers }, tool_response: { answers, annotations } })

describe("Owner's pending questions", () => {
  it('asks the Owner gate, and the input Owner sets at a step already passed', () => {
    const questions = pendingOwnerQuestions(foldState(base))
    expect(questions.map((question) => [question.kind, question.question])).toEqual([
      ['owner_gate', GATE_QUESTION],
      ['owner_input', INPUT_QUESTION],
    ])
    expect(askUserQuestionInput(questions).questions[1]).toEqual({
      question: INPUT_QUESTION,
      header: 'value',
      options: [
        { label: 'low', description: 'nice to have', preview: expect.stringContaining('How much is this worth to you?') },
        { label: 'high', description: 'Owner needs it', preview: expect.stringContaining('How much is this worth to you?') },
      ],
      multiSelect: false,
    })
  })

  it("shows beside an Owner gate what Owner approves: Agent's report, the assumptions, and the rules", () => {
    const withAssumption = [...base, ...asEvents([{ type: 'work_reported', work_item_id: 'wi_1', stage: 1, step: 1, kind: 'assumption', text: 'CSV uses ; as separator' }])]
    const gate = pendingOwnerQuestions(foldState(withAssumption)).find((question) => question.kind === 'owner_gate')!
    const preview = gate.options[0]!.preview!
    expect(gate.options[1]!.preview).toBe(preview)
    expect(preview).toContain('## What Agent reports\nPR #40')
    expect(preview).toContain('## Assumptions Agent made\n- CSV uses ; as separator')
    expect(preview).toContain('## The rules it must meet\n- pr 1.1: the PR says what it changes (verified by reading the PR description)')
  })

  it("asks one question for a retrospective's plan, with every change and how it is judged beside it", () => {
    const retro = asEvents([
      { type: 'retrospective_ran', retro_id: 'retro_1', work_items: [], findings: { should: '', did: '', why: '', keep: [], improve: [] }, proposals: [] },
      {
        type: 'retrospective_planned',
        retro_id: 'retro_1',
        agreed: 'lint, and time it',
        changes: [
          { id: 1, change: 'add a lint step', purpose: 'Owner fixed lint', ops: [] },
          { id: 2, change: 'time it', purpose: 'see speed', ops: [] },
        ],
        experiment: { measure: 'owner_friction_per_item', purpose: 'fewer fixes', hypothesis: 'no more lint fixes', target: 0, judge_after: 2 },
        dropped: [{ change: 'broken', error: 'There is no stage 9.' }],
      },
    ])
    const plans = pendingOwnerQuestions(foldState([...base, ...retro])).filter((question) => question.kind === 'retro_plan')
    expect(plans).toEqual([
      expect.objectContaining({
        question: 'Plan 1 of retro_1: 2 changes to the workflow, applied together. Approve it?',
        header: 'Plan',
        options: [
          expect.objectContaining({ label: 'Approve', preview: expect.stringContaining('## The changes (2)\n1. add a lint step: Owner fixed lint\n2. time it: see speed') }),
          expect.objectContaining({ label: 'Decline', preview: expect.stringContaining('On owner_friction_per_item, aiming for 0, after 2 delivered work items.') }),
        ],
      }),
    ])
    expect(plans[0]!.options[0]!.preview).toContain('## Left out, as they could not apply\n- broken: There is no stage 9.')
    const decided = foldState([...base, ...retro, ...asEvents([{ type: 'plan_decided', retro_id: 'retro_1', plan: 1, approved: false, prompt: 'Decline', via: 'question' }])])
    expect(pendingOwnerQuestions(decided).filter((question) => question.kind === 'retro_plan')).toEqual([])
  })

})

describe('Owner decides through AskUserQuestion', () => {
  const pendingAsk = askUserQuestionInput(pendingOwnerQuestions(foldState(base)))
  const askedEvents = [...base, ...asEvents(ask(base, 'tu_1', pendingAsk).events)]

  it('records the clean call in PreToolUse', () => {
    expect(askedEvents.filter((event) => event.type === 'owner_asked')).toEqual([expect.objectContaining({ tool_use_id: 'tu_1', questions: [GATE_QUESTION, INPUT_QUESTION] })])
  })

  it('refuses a call whose input already carries the answers, for any question', () => {
    const outcome = ask(base, 'tu_2', { questions: pendingAsk.questions.slice(0, 1), answers: { [GATE_QUESTION]: 'Approve' } })
    expect(outcome.output).toMatchObject({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny' } })
    expect(outcome.events.some((event) => event.type === 'owner_asked')).toBe(false)
    const own = { question: 'Which spec?', header: 'Spec', options: [{ label: 'A', description: 'a' }, { label: 'B', description: 'b' }], multiSelect: false }
    expect(ask(base, 'tu_6', { questions: [own], answers: { 'Which spec?': 'A' } }).output).toMatchObject({ hookSpecificOutput: { permissionDecision: 'deny' } })
  })

  it("blocks a call that changes Drillmaster's question, and lets Agent's own questions through", () => {
    const [gate, input] = pendingAsk.questions
    const withoutPreview = { ...gate!, options: gate!.options.map(({ preview: _preview, ...option }) => option) }
    const blocked = ask(base, 'tu_3', { questions: [withoutPreview, input] })
    expect(blocked.output).toMatchObject({ hookSpecificOutput: { permissionDecision: 'deny', permissionDecisionReason: expect.stringContaining('option "Approve" is missing its preview') } })
    expect(blocked.events.map((event) => event.type)).toEqual(['work_trace'])
    const reworded = ask(base, 'tu_4', { questions: [{ ...gate!, question: 'Shall we ship #7?' }] })
    expect((reworded.output as any).hookSpecificOutput.permissionDecisionReason).toContain(`the question with header "Owner gate" is not one Drillmaster asks; ask "${GATE_QUESTION}" word for word`)
    const own = ask(base, 'tu_5', { questions: [{ question: 'Which CSV separator do you want?', header: 'Separator', options: [{ label: ';', description: 'semicolon' }, { label: ',', description: 'comma' }], multiSelect: false }] })
    expect(own.output).toBeUndefined()
    expect(own.events.map((event) => event.type)).toEqual(['work_trace'])
  })

  it("records Owner's choices, and tells Agent", () => {
    const outcome = answered(askedEvents, 'tu_1', { [GATE_QUESTION]: 'Approve', [INPUT_QUESTION]: 'high' }, { [INPUT_QUESTION]: { notes: 'a customer asked' } })
    expect(outcome.events).toContainEqual(expect.objectContaining({ type: 'gate_verdict', accepted: true, by: 'owner', via: 'question', why: 'Owner approved.', done: true }))
    expect(outcome.events).toContainEqual(expect.objectContaining({ type: 'input_set', name: 'value', value: 'high', explanation: 'a customer asked', by: 'owner' }))
    expect((outcome.output as any).hookSpecificOutput.additionalContext).toMatch(/Owner approved the Owner gate of step 2.1\. Every work gate has passed/)
  })

  it("approves with a note on Approve, and gives Agent Owner's note to carry on with", () => {
    const outcome = answered(askedEvents, 'tu_1', { [GATE_QUESTION]: 'Approve' }, { [GATE_QUESTION]: { notes: 'but rename the file' } })
    expect(outcome.events).toContainEqual(expect.objectContaining({ type: 'gate_verdict', accepted: true, by: 'owner', via: 'question', why: 'Owner approved, noting: "but rename the file"' }))
    expect(outcome.events.filter((event) => event.type === 'owner_commented')).toEqual([])
    expect((outcome.output as any).hookSpecificOutput.additionalContext).toMatch(/Owner approved the Owner gate of step 2\.1\. Owner's note, to carry on with: "but rename the file"\./)
  })

  it('leaves the question undecided after an answer Owner typed, and asks it again with it beside it', () => {
    const outcome = answered(askedEvents, 'tu_1', { [GATE_QUESTION]: 'why a header?' })
    expect(outcome.events.filter((event) => event.type === 'gate_verdict')).toEqual([])
    const context = (outcome.output as any).hookSpecificOutput.additionalContext as string
    expect(context).toMatch(/did not decide the Owner gate of step 2\.1 and said: "why a header\?"/)
    expect(context).toContain('Your note last time\\nwhy a header?')
    const askedAgain = pendingOwnerQuestions(foldState([...askedEvents, ...asEvents(outcome.events)])).find((question) => question.kind === 'owner_gate')!
    expect(askedAgain.options[0]!.preview).toMatch(/## Your note last time\nwhy a header\?$/)
  })

  it('rejects with Reject, a note being the reason', () => {
    const outcome = answered(askedEvents, 'tu_1', { [GATE_QUESTION]: 'Reject' }, { [GATE_QUESTION]: { notes: 'rename the file' } })
    expect(outcome.events).toContainEqual(expect.objectContaining({ type: 'gate_verdict', accepted: false, by: 'owner', why: 'Owner rejected: "rename the file"', next: { stage: 2, step: 1 } }))
  })

  it('takes a note with no option picked as words to talk through, not a decision', () => {
    const outcome = answered(askedEvents, 'tu_1', {}, { [GATE_QUESTION]: { notes: 'why a header?' } })
    expect(outcome.events.filter((event) => event.type !== 'work_trace')).toEqual([expect.objectContaining({ type: 'owner_commented', comment: 'why a header?' })])
  })

  it('ignores answers to a call PreToolUse never saw: Agent cannot answer for Owner', () => {
    const outcome = answered(base, 'tu_9', { [GATE_QUESTION]: 'Approve' })
    expect(outcome.events.filter((event) => event.type === 'gate_verdict')).toEqual([])
  })

  it('takes any answer Owner typed as words to talk through, never as a decision', () => {
    for (const typed of ['looks good, ship it', 'what does step 2 cover?']) {
      const outcome = answered(askedEvents, 'tu_1', { [GATE_QUESTION]: typed })
      expect(outcome.events.filter((event) => event.type !== 'work_trace')).toEqual([expect.objectContaining({ type: 'owner_commented', comment: typed })])
    }
  })

  it('leaves an input open when Owner types something that is none of its options', () => {
    const outcome = answered(askedEvents, 'tu_1', { [INPUT_QUESTION]: 'quite high' })
    expect(outcome.events.filter((event) => event.type === 'input_set')).toEqual([])
    expect((outcome.output as any).hookSpecificOutput.additionalContext).toMatch(/none of its options, so it stays open/)
  })

  it("decides nothing from a chat prompt in the hook, and tells Agent to let Drillmaster read it", () => {
    const outcome = hook(base, 'UserPromptSubmit', { prompt: 'looks good, approve' })
    expect(outcome.events.map((event) => event.type)).toEqual(['work_trace'])
    expect((outcome.output as any).hookSpecificOutput).toEqual({
      hookEventName: 'UserPromptSubmit',
      additionalContext: expect.stringMatching(/^Drillmaster: 2 questions wait for Owner \(owner gate, value\)\. If Owner's message answers one, call work_status:/),
    })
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
