import { describe, expect, it } from 'vitest'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { MAX_OWNER_WORDS, ownerWordsIn } from '../../src/core/ownerWords.js'

const at = '2026-12-10T10:00:00Z'
const asEvents = (events: object[]) => events.map((event, i) => ({ id: `e${i}`, at, ...event })) as DrillmasterEvent[]
const trace = (stage: number | null, step: number | null, extra: object, workItemId: string | null = 'wi_1') => ({
  type: 'work_trace',
  session_id: 's1',
  work_item_id: workItemId,
  stage,
  step,
  ...(stage === 2 && step === 6 ? { step_guid: 'g26' } : {}),
  ...extra,
})
const said = (stage: number | null, step: number | null, prompt: string, workItemId?: string | null) => trace(stage, step, { hook: 'UserPromptSubmit', prompt }, workItemId)
const tool = (stage: number, step: number) => trace(stage, step, { hook: 'PostToolUse', tool: 'Bash' })

const gateWindow = { since: 'step' as const, work_item_id: 'wi_1', stage: 2, step: 6, step_guid: 'g26', afterOwnerDecision: true }
const words = (events: object[], window: Parameters<typeof ownerWordsIn>[1] = gateWindow) => ownerWordsIn(asEvents(events), window).filter((line) => line.by === 'owner').map((owner) => owner.words)

describe("Owner's words in a question's window", () => {
  it("reads Owner's prompts and AskUserQuestion answers since the work item reached the step", () => {
    const events = [
      said(2, 5, 'A is the one'),
      tool(2, 6),
      said(2, 6, 'A is good to go'),
      trace(2, 6, { hook: 'PostToolUse', tool: 'AskUserQuestion', answers: [{ question: 'Which spec?', answer: 'A', notes: 'ship it' }] }),
      said(2, 6, 'other work item', 'wi_2'),
    ]
    expect(words(events)).toEqual(['A is good to go', 'In AskUserQuestion "Which spec?", Owner answered "A" with the note "ship it"'])
  })

  it('opens again when the work item comes back to the step, and after Owner decided there', () => {
    expect(words([said(2, 6, 'first time'), tool(2, 5), said(2, 6, 'second time')])).toEqual(['second time'])
    const rejected = { type: 'gate_verdict', work_item_id: 'wi_1', stage: 2, step: 6, step_guid: 'g26', accepted: false, by: 'owner', why: 'no', rule: null, next: { stage: 2, step: 6 }, done: false }
    expect(words([said(2, 6, 'go'), rejected, said(2, 6, 'now go')])).toEqual(['now go'])
    expect(words([said(2, 6, 'go'), rejected, said(2, 6, 'now go')], { ...gateWindow, afterOwnerDecision: false })).toEqual(['go', 'now go'])
  })

  it("puts Agent's message at the end of a turn and Agent's own questions in order with Owner's words", () => {
    const events = [
      trace(2, 6, { hook: 'Stop', agent_message: 'Spec A and B are laid out.' }),
      trace(2, 6, {
        hook: 'PostToolUse',
        tool: 'AskUserQuestion',
        asked: [{ question: 'Which spec?', options: ['A: CSV', 'B: JSON'] }],
        answers: [{ question: 'Which spec?', answer: 'A' }],
      }),
      trace(2, 6, { hook: 'Stop', agent_message: 'Do you approve spec A?' }),
      said(2, 6, 'yes'),
      trace(2, 6, { hook: 'Stop', agent_message: 'Thanks, building it.' }),
    ]
    expect(ownerWordsIn(asEvents(events), gateWindow).map((line) => [line.by, line.words])).toEqual([
      ['agent', 'Spec A and B are laid out.'],
      ['agent', 'Agent asked in AskUserQuestion "Which spec?", with the options: A: CSV; B: JSON'],
      ['owner', 'In AskUserQuestion "Which spec?", Owner answered "A"'],
      ['agent', 'Do you approve spec A?'],
      ['owner', 'yes'],
    ])
  })

  it("keeps Owner's latest lines, each with at most two of Agent's lines before it", () => {
    const turn = (n: number) => [1, 2, 3].map((k) => trace(2, 6, { hook: 'Stop', agent_message: `turn ${n} message ${k}` })).concat([said(2, 6, `answer ${n}`)])
    const lines = ownerWordsIn(asEvents(Array.from({ length: MAX_OWNER_WORDS + 5 }, (_, n) => turn(n)).flat()), gateWindow)
    expect(lines.filter((line) => line.by === 'owner')).toHaveLength(MAX_OWNER_WORDS)
    expect(lines.slice(0, 3).map((line) => line.words)).toEqual(['turn 5 message 2', 'turn 5 message 3', 'answer 5'])
  })

  it('has no words for a step the work item never reached', () => {
    expect(words([said(2, 5, 'A')])).toEqual([])
  })

  it("reads every word on the work item since the start, and those since a plan was proposed in the session that proposed it", () => {
    expect(words([said(null, null, 'start #9, high value'), said(1, 1, 'go on')], { since: 'start', work_item_id: 'wi_1' })).toEqual(['start #9, high value', 'go on'])
    const planned = { type: 'retrospective_planned', retro_id: 'retro_1', agreed: '', changes: [], experiment: {}, dropped: [] }
    const propose = trace(null, null, { hook: 'PreToolUse', tool: 'mcp__x__workflow_retrospective' }, null)
    const elsewhere = { ...said(null, null, 'yes, apply that', 'wi_7'), session_id: 's2' }
    expect(words([said(null, null, 'add lint', null), propose, planned, elsewhere, said(null, null, 'yes, apply it', 'wi_1')], { since: 'plan', retro_id: 'retro_1' })).toEqual(['yes, apply it'])
    // With no trace of the call that proposed it, Owner's words since in any session count.
    expect(words([planned, said(null, null, 'yes', null)], { since: 'plan', retro_id: 'retro_1' })).toEqual(['yes'])
  })

  it(`keeps the latest ${MAX_OWNER_WORDS} words`, () => {
    const many = Array.from({ length: MAX_OWNER_WORDS + 5 }, (_, i) => said(2, 6, `w${i}`))
    const read = words(many)
    expect(read).toHaveLength(MAX_OWNER_WORDS)
    expect(read.at(-1)).toBe(`w${MAX_OWNER_WORDS + 4}`)
  })
})
