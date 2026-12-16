import { describe, expect, it } from 'vitest'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { handleHook } from '../../src/core/hooks.js'
import { retrospectiveDue } from '../../src/core/retro.js'
import { retroSummary } from '../../src/core/retroSummary.js'
import { foldState } from '../../src/core/state.js'
import { workflowZero } from '../../src/core/workflow.js'
import { OBJECTIVE, WORKFLOW_2 } from '../helpers.js'

const at = (minute: number) => `2026-11-09T10:${String(minute).padStart(2, '0')}:00.000Z`
const delivered = (n: number, version = '2.0.0'): DrillmasterEvent[] => [
  { id: `s${n}`, at: at(n * 2), type: 'work_item_started', work_item_id: `wi_${n}`, issue: `#${n}`, workflow_version: version, token_hash: `h${n}`, stage: null, step: null },
  { id: `d${n}`, at: at(n * 2 + 1), type: 'work_item_delivered', work_item_id: `wi_${n}`, pr: `#${n}` },
]
const init: DrillmasterEvent = { id: 'i', at: at(0), type: 'project_initialized', dir: '/p', workflow: workflowZero(OBJECTIVE as never) }
const grown: DrillmasterEvent = { id: 'c', at: at(1), type: 'workflow_changed', workflow: WORKFLOW_2, reason: 'retro 1', retro_id: 'retro_1', proposal: 1 }
const retro: DrillmasterEvent = {
  id: 'r',
  at: at(1),
  type: 'retrospective_ran',
  retro_id: 'retro_1',
  work_items: [],
  findings: { should: '', did: '', why: '', keep: [], improve: [] },
  proposals: [
    { id: 1, change: 'add pr 1.1', purpose: 'Owner corrected PR descriptions', hypothesis: 'A PR rule stops the corrections', measure: 'owner_friction_per_item', ops: [] },
    { id: 2, change: 'time it', purpose: 'see speed', measure: 'minutes_per_item', ops: [] },
  ],
}
const decided: DrillmasterEvent = { id: 'o', at: at(1), type: 'owner_decided', retro_id: 'retro_1', approved: [1], declined: [2], prompt: 'approve 1, decline 2' }

describe('when a retrospective is due', () => {
  it('is not due with too little to judge', () => {
    const events = [init, retro, decided, grown, ...delivered(1)]
    expect(retrospectiveDue(foldState(events), events)).toBeNull()
  })

  it('is no longer due for an old experiment that reached its judge_after items (issue #66)', () => {
    const events = [init, retro, decided, grown, ...delivered(1), ...delivered(2), ...delivered(3)]
    expect(retrospectiveDue(foldState(events), events)).toBeNull()
  })

  it('is due after five delivered items with nothing to judge', () => {
    const events = [init, ...[1, 2, 3, 4, 5].flatMap((n) => delivered(n, '0.0.0'))]
    expect(retrospectiveDue(foldState(events), events)).toBe('5 work items were delivered since the last retrospective')
  })

  it('is said in the SessionStart brief, as a suggestion to Owner', () => {
    const outcome = handleHook(foldState([init]), 'SessionStart', { session_id: 's' }, false, { retrospectiveDue: '5 work items were delivered since the last retrospective' })
    expect((outcome.output as any).hookSpecificOutput.additionalContext).toContain('A workflow retrospective is due: 5 work items were delivered since the last retrospective. Suggest it to Owner')
  })
})

describe("what a retrospective's summary holds (issue #66)", () => {
  it("includes the open work items, and Owner's words on them", () => {
    const open: DrillmasterEvent[] = [
      { id: 'o1', at: at(2), type: 'work_item_started', work_item_id: 'wi_open', issue: '#9', workflow_version: '2.0.0', token_hash: 'h9', stage: 1, step: 1 },
      { id: 'o2', at: at(3), type: 'work_trace', session_id: 's9', work_item_id: 'wi_open', stage: 1, step: 1, hook: 'UserPromptSubmit', prompt: 'tell the stakeholders' },
      { id: 'o3', at: at(4), type: 'work_reported', work_item_id: 'wi_open', stage: 1, step: 1, kind: 'impediment', text: 'stakeholders were not told' },
    ]
    const events = [init, grown, ...open]
    const prompt = retroSummary(foldState(events), events, [])
    expect(prompt).toContain('## Open work items (1)\n- #9 (wi_open) at step 1.1, on workflow 2.0.0')
    expect(prompt).toContain('- #9 (wi_open): 1 inputs from Owner, 0 answers to your questions')
  })

  it("includes Owner's words Drillmaster read and left undecided, with why", () => {
    const undecided: DrillmasterEvent[] = [
      { id: 'u1', at: at(2), type: 'work_item_started', work_item_id: 'wi_open', issue: '#9', workflow_version: '2.0.0', token_hash: 'h9', stage: 1, step: 1 },
      { id: 'u2', at: at(3), type: 'work_trace', session_id: 's9', work_item_id: 'wi_open', stage: 1, step: 1, hook: 'UserPromptSubmit', prompt: 'yes' },
      { id: 'u3', at: at(4), type: 'owner_words_judged', judged: [{ question: 'owner_gate wi_open 1.1', last_words: 'u2', undecided_why: 'An assumption contradicts the spec.' }, { question: 'owner_gate wi_open 1.2', last_words: 'u2' }] },
    ]
    const events = [init, grown, ...undecided]
    const prompt = retroSummary(foldState(events), events, [])
    expect(prompt).toContain('with why (Owner may have had to say it again)\n- owner_gate wi_open 1.1, after Owner said "yes": An assumption contradicts the spec.\n\n')
  })
})

describe("Owner's words in a retrospective's summary", () => {
  it("counts Owner's answers to Agent's questions on a work item, and leaves out what Owner said after its delivery", () => {
    // wi_1 was delivered before retro_1; the session stays on it, and Owner talks the next retrospective through there.
    const discussion: DrillmasterEvent[] = [
      { id: 'b1', at: at(1), type: 'session_bound', session_id: 'sd', work_item_id: 'wi_1' },
      { id: 'p1', at: at(5), type: 'work_trace', session_id: 'sd', work_item_id: 'wi_1', stage: null, step: null, hook: 'UserPromptSubmit', prompt: 'the gates ask too much of small changes' },
      { id: 'p2', at: at(6), type: 'work_trace', session_id: 'sd', work_item_id: 'wi_1', stage: null, step: null, hook: 'UserPromptSubmit', prompt: 'and nobody reads the PR text' },
      {
        id: 'a1',
        at: at(7),
        type: 'work_trace',
        session_id: 'sd',
        work_item_id: 'wi_1',
        stage: null,
        step: null,
        hook: 'PostToolUse',
        tool: 'AskUserQuestion',
        answers: [{ question: 'Which gate should go first?', answer: 'the PR gate', notes: 'keep the tests' }],
      },
    ]
    const events = [init, ...delivered(1).map((event) => ({ ...event, at: at(0) })), grown, retro, decided, ...discussion]
    const prompt = retroSummary(foldState(events), events, [])
    // What Owner says after a delivery is the retrospective's talk, read by Agent in the chat: the summary counts only the answers.
    expect(prompt).toContain('- #1 (wi_1): 0 inputs from Owner, 1 answers to your questions')
  })

  it("keeps Owner's answers in full on the trace, notes included, and leaves out Drillmaster's own questions", () => {
    const outcome = handleHook(foldState([init, grown]), 'PostToolUse', {
      session_id: 's1',
      tool_name: 'AskUserQuestion',
      tool_use_id: 'tu_own',
      tool_input: { questions: [{ question: 'Which gate should go first?' }] },
      tool_response: { answers: { 'Which gate should go first?': 'the PR gate' }, annotations: { 'Which gate should go first?': { notes: 'keep the tests' } } },
    }, false)
    expect(outcome.events.find((event) => event.type === 'work_trace')).toMatchObject({ answers: [{ question: 'Which gate should go first?', answer: 'the PR gate', notes: 'keep the tests' }] })
    const asked: DrillmasterEvent = { id: 'q', at: at(8), type: 'owner_asked', session_id: 's1', tool_use_id: 'tu_dm', questions: ['Proposal 2 of retro_1: time it. Approve it?'] }
    const answeredDrillmaster: DrillmasterEvent = { id: 'a2', at: at(9), type: 'work_trace', session_id: 's1', work_item_id: null, stage: null, step: null, hook: 'PostToolUse', tool: 'AskUserQuestion', answers: [{ question: 'Proposal 2 of retro_1: time it. Approve it?', answer: 'Approve' }] }
    const events = [init, grown, retro, decided, asked, answeredDrillmaster]
    expect(retroSummary(foldState(events), events, [])).toContain("## Owner's words on work items\n- none")
  })
})

describe("a retrospective's summary of the workflow versions (issue #66)", () => {
  it('opens with what happened since the last retrospective, and reads the first one as since the project began', () => {
    const first = [init, ...delivered(1, '0.0.0')]
    expect(retroSummary(foldState(first), first, [])).toMatch(/^# What happened since the project began: this is the first retrospective/)
    const events = [init, retro, ...delivered(1, '0.0.0')]
    const summary = retroSummary(foldState(events), events, [])
    expect(summary).toMatch(/^# What happened since the last retrospective \(retro_1, /)
    expect(summary).toContain('## Work items delivered (1)\n- #1 (wi_1), on workflow 0.0.0:')
    expect(summary).toContain('- nothing staged')
  })

  it('shows the current version with its scoreboard, and a version applied since with its note', () => {
    const applied: DrillmasterEvent = {
      id: 'c2',
      at: at(2),
      type: 'workflow_changed',
      workflow: WORKFLOW_2,
      reason: 'add pr 1.1',
      staged: { hand_in: 2, retro_ids: [], changes: [{ change: 'add pr 1.1', purpose: 'Owner corrected PR descriptions', open_items: 'go_through' }], note: 'fewer PR corrections' },
    } as DrillmasterEvent
    const events = [init, retro, applied, ...delivered(3)]
    const summary = retroSummary(foldState(events), events, [])
    expect(summary).toContain(`- workflow ${WORKFLOW_2.version}: 1 items delivered; note: fewer PR corrections`)
    expect(summary).toContain('  - gate_rejections_per_item: 0, 1 items so far')
    // A version applied before the last retrospective shows only while it is the current one.
    const before = [init, grown, retro, ...delivered(1)]
    expect(retroSummary(foldState(before), before, [])).toContain(`- workflow ${WORKFLOW_2.version}: 1 items delivered`)
    expect(retroSummary(foldState(before), before, [])).not.toContain('- workflow 0.0.0')
  })

  it('shows what is staged now, whenever it was staged, with its note', () => {
    const stillStaged: DrillmasterEvent = { id: 's', at: at(1), type: 'change_staged', base: null, edit: 'add', change: 'time it', purpose: 'see speed', ops: [], open_items: 'redo', on_version: WORKFLOW_2.version }
    const noted: DrillmasterEvent = { id: 'n', at: at(1), type: 'stage_noted', base: 's', note: 'faster items' } as DrillmasterEvent
    const staging = [init, grown, stillStaged, noted, retro, ...delivered(1)]
    expect(retroSummary(foldState(staging), staging, [])).toContain('- staged, not applied yet (not handed in):\n  - "time it" (purpose: see speed)\n  - note: faster items')
  })

  it('caps every list, saying how many more there are', () => {
    const many = [init, ...Array.from({ length: 35 }, (_, n) => n + 1).flatMap((n) => delivered(n, '0.0.0').map((event) => ({ ...event, at: `2026-11-09T11:${String(n).padStart(2, '0')}:00.000Z` })))]
    const summary = retroSummary(foldState(many), many, [])
    expect(summary).toContain('## Work items delivered (35)')
    expect(summary).toContain('- and 5 more')
  })

  it("includes Agent's post mortems and the complaints about Drillmaster's tools", () => {
    const postMortem: DrillmasterEvent = { id: 'pm', at: at(4), type: 'post_mortem_written', work_item_id: 'wi_1', author: 'agent', keep: [{ refs: [], text: 'the test step' }], change: [{ refs: [{ ref: 'tool work_item_deliver', guid: null }], text: 'deliver is slow' }], experiment_reflections: [] } as DrillmasterEvent
    const events = [init, retro, ...delivered(1, '0.0.0'), postMortem]
    const summary = retroSummary(foldState(events), events, ['work_item_deliver'])
    expect(summary).toContain('- #1 (wi_1): helped: the test step; got in the way: deliver is slow')
    expect(summary).toContain('- work_item_deliver: 1 complaints')
  })
})
