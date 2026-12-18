import { describe, expect, it } from 'vitest'
import type { DrillmasterEvent, MeasureJudgement } from '../../src/core/events.js'
import { averageMeasure, measureBaseline, measureDeliveredItems } from '../../src/core/measures.js'
import { itemsWaitingForMeasures } from '../../src/core/judgedMeasures.js'
import { marksOf } from '../../src/core/marks.js'
import { buildMeasuresPrompt, buildStageReviewPrompt, readMeasuresAnswer } from '../../src/core/retro.js'
import { scoreboardOf, scoreboardLines } from '../../src/core/scoreboards.js'
import { foldState } from '../../src/core/state.js'
import { WORKFLOW_3 } from '../helpers.js'

const POLICY_FRICTION = { name: 'policy friction', short: 'PF', color: 'orange' as const, definition: 'Owner caught what a rule should have caught.', show: true }
const PROCESS_FRICTION = { name: 'process friction', short: 'PC', color: 'rose' as const, definition: 'Owner overruled an earlier decision, or the delivery was not what Owner wanted.', show: false }
const workflow = { ...WORKFLOW_3, measures: [POLICY_FRICTION, PROCESS_FRICTION] }
const [testsStep] = WORKFLOW_3.stages[0]!.steps

const at = (n: number) => `2026-11-24T10:${String(n).padStart(2, '0')}:00Z`
let clock = 0
const event = (fields: Record<string, unknown>) => ({ id: `e${clock}`, at: at(clock++), ...fields }) as DrillmasterEvent

function deliveredItem(workItemId: string, deliveredBy: string, measured?: MeasureJudgement[], judgedBy: 'post mortem' | 'measures_judged' = 'post mortem') {
  return [
    event({ type: 'work_item_started', work_item_id: workItemId, issue: `#${workItemId}`, workflow_version: '3.0.0', token_hash: workItemId, stage: 1, step: 1 }),
    event({ type: 'session_bound', session_id: `s-${workItemId}`, work_item_id: workItemId }),
    event({ type: 'work_trace', session_id: `s-${workItemId}`, work_item_id: workItemId, stage: 1, step: 1, hook: 'UserPromptSubmit', prompt: 'you forgot the tests' }),
    event({ type: 'gate_verdict', work_item_id: workItemId, stage: 1, step: 1, accepted: false, by: 'owner', via: 'question', why: 'no tests', rule: null, next: { stage: 1, step: 1 }, done: false }),
    event({ type: 'work_item_delivered', work_item_id: workItemId, pr: 'local', drillmaster_version: deliveredBy }),
    ...(measured
      ? [judgedBy === 'post mortem' ? event({ type: 'post_mortem_written', work_item_id: workItemId, author: 'drillmaster', keep: [], change: [], experiment_reflections: [], measured }) : event({ type: 'measures_judged', work_item_id: workItemId, measured })]
      : []),
  ]
}

describe("Drillmaster's one call judges the workflow's measures (issue #66)", () => {
  const events = [event({ type: 'project_initialized', dir: '/p', workflow }), ...deliveredItem('wi_1', '0.4.0')]
  const item = foldState(events).workItems.wi_1!
  const itemEventIds = new Set(events.filter((candidate) => 'work_item_id' in candidate && candidate.work_item_id === 'wi_1').map((candidate) => candidate.id))

  it('gives each measure with its definition, and names every recorded event by its id', () => {
    const prompt = buildMeasuresPrompt(item, workflow, events)
    expect(prompt).toContain('- "policy friction": Owner caught what a rule should have caught.')
    expect(prompt).toContain('- "process friction": Owner overruled an earlier decision')
    const ownerPrompt = events.find((candidate) => candidate.type === 'work_trace')!
    expect(prompt).toContain(`- ${ownerPrompt.id} UserPromptSubmit Owner: "you forgot the tests"`)
    expect(prompt).toContain('"measured":[')
  })

  it("places each occurrence at its step, keeps only the work item's events, and counts a measure left out as none", () => {
    const ownerPrompt = events.find((candidate) => candidate.type === 'work_trace')!
    const answer = {
      measured: [
        { measure: 'policy friction', occurrences: [{ step: '1.1', events: [ownerPrompt.id, 'e_elsewhere'], why: 'a test rule should have caught it' }, { step: null, events: [], why: 'no step covers it' }] },
        { measure: 'happiness', occurrences: [{ step: '1.1', events: [], why: 'not a measure' }] },
      ],
    }
    expect(readMeasuresAnswer(answer, workflow, itemEventIds)).toEqual([
      {
        measure: 'policy friction',
        occurrences: [
          { step_guid: testsStep!.guid, events: [ownerPrompt.id], why: 'a test rule should have caught it' },
          { step_guid: null, events: [], why: 'no step covers it' },
        ],
      },
      { measure: 'process friction', occurrences: [] },
    ])
  })
})

describe('the value of a judged measure', () => {
  const judged = (policy: number): MeasureJudgement[] => [
    { measure: 'policy friction', occurrences: Array.from({ length: policy }, () => ({ step_guid: null, events: [], why: '' })) },
    { measure: 'process friction', occurrences: [] },
  ]

  it('is the number of occurrences Drillmaster judged; a work item it has not judged has none', () => {
    const items = measureDeliveredItems([event({ type: 'project_initialized', dir: '/p', workflow }), ...deliveredItem('wi_1', '0.4.0', judged(2)), ...deliveredItem('wi_2', '0.4.0')])
    expect(items.map((item) => [item.values['policy friction'], item.values['process friction']])).toEqual([
      [2, 0],
      [undefined, undefined],
    ])
    expect(averageMeasure(items, 'policy friction')).toBe(2)
    expect(averageMeasure(items, 'gate_rejections_per_item')).toBe(1)
  })

  it('gives a work item Drillmaster 0.3 delivered no friction value: the friction judge before 0.4 went in 0.24 (issue #66)', () => {
    const items = measureDeliveredItems([event({ type: 'project_initialized', dir: '/p', workflow }), ...deliveredItem('wi_old', '0.3.1'), ...deliveredItem('wi_new', '0.4.0')])
    expect(items.map((item) => item.values.owner_friction_per_item)).toEqual([undefined, undefined])
    expect(items[0]!.values.gate_rejections_per_item).toBeDefined()
  })

  it('takes a baseline from the last five work items judged on the measure', () => {
    const events = [event({ type: 'project_initialized', dir: '/p', workflow }), ...[1, 2, 3, 4, 5].flatMap((n) => deliveredItem(`wi_${n}`, '0.4.0', judged(n))), ...deliveredItem('wi_6', '0.4.0')]
    expect(measureBaseline(measureDeliveredItems(events), 'policy friction')).toBe(3)
  })
})

describe('a workflow version\'s scoreboard', () => {
  it('reads each measure the workflow defines, and every occurrence at the step that should have caught it', () => {
    const measured: MeasureJudgement[] = [
      { measure: 'policy friction', occurrences: [{ step_guid: testsStep!.guid, events: [], why: 'the test rule should have caught the missing tests' }] },
      { measure: 'process friction', occurrences: [{ step_guid: null, events: [], why: 'Owner wanted a button, not a file' }] },
    ]
    const events = [event({ type: 'project_initialized', dir: '/p', workflow }), ...deliveredItem('wi_1', '0.4.0', measured, 'measures_judged')]
    const lines = scoreboardLines(scoreboardOf(events, workflow.version)!).join('\n')
    expect(lines).toContain('- policy friction: 1, 1 items so far')
    expect(lines).toContain('- process friction: 1, 1 items so far')
    expect(lines).toContain('- 1.1 run the tests: 0 rejections, policy friction 1')
    expect(lines).toContain('- no step covers it: 0 rejections, process friction 1')
    // The fixture's rejection names no step, as a verdict before 0.9 did.
    expect(lines).toContain('- step not recorded: 1 rejections')
    // The objective names owner_friction_per_item, so the workflow defines it as it loads: a judged measure like the others.
    expect(lines).toContain('- owner_friction_per_item: no items yet')
    const staged = { changes: [], base_version: workflow.version, retro_ids: [], began_at: '', last_edit: { event: 'ev', at: '' }, hand_in: null }
    expect(buildStageReviewPrompt(foldState(events), events, staged, workflow, [])).toContain('- policy friction: 1, 1 items so far')
  })

  it('marks the occurrences measures_judged records on the work item, as it marks an old post mortem\'s', () => {
    const measured: MeasureJudgement[] = [{ measure: 'policy friction', occurrences: [{ step_guid: testsStep!.guid, events: ['e2'], why: 'missing tests' }] }]
    const events = [event({ type: 'project_initialized', dir: '/p', workflow }), ...deliveredItem('wi_1', '0.4.0', measured, 'measures_judged')]
    expect(marksOf(events, workflow, 'wi_1').marks).not.toHaveLength(0)
  })
})

describe('the delivered work items waiting for their measures', () => {
  const none: MeasureJudgement[] = [
    { measure: 'policy friction', occurrences: [] },
    { measure: 'process friction', occurrences: [] },
  ]
  const init = () => event({ type: 'project_initialized', dir: '/p', workflow })

  it('lists the unjudged deliveries oldest first, never one judged by measures_judged or an old Drillmaster post mortem', () => {
    const events = [init(), ...deliveredItem('wi_1', '0.24.0'), ...deliveredItem('wi_2', '0.23.0', none), ...deliveredItem('wi_3', '0.24.0', none, 'measures_judged'), ...deliveredItem('wi_4', '0.24.0')]
    expect(itemsWaitingForMeasures(events)).toEqual(['wi_1', 'wi_4'])
  })

  it('leaves out an item delivered before 0.4, whose old friction judging would be wiped, an abandoned one, and one failed twice', () => {
    const failed = (workItemId: string) => event({ type: 'measures_judged', work_item_id: workItemId, error: 'down' })
    const abandoned = [event({ type: 'work_item_started', work_item_id: 'wi_a', issue: '#a', workflow_version: '3.0.0', token_hash: 'a', stage: 1, step: 1 }), event({ type: 'work_item_abandoned', work_item_id: 'wi_a', why: 'no', quote: 'stop', stage: 1, step: 1, owner_words: 'x' })]
    const events = [init(), ...deliveredItem('wi_old', '0.3.1'), ...abandoned, ...deliveredItem('wi_1', '0.24.0'), failed('wi_1'), ...deliveredItem('wi_2', '0.24.0'), failed('wi_2'), failed('wi_2')]
    expect(itemsWaitingForMeasures(events)).toEqual(['wi_1'])
  })

  it('counts nothing an old Drillmaster judged later, in the values, the marks and the scoreboard (round 31 D41)', () => {
    const delivered = deliveredItem('wi_1', '0.4.0', [{ measure: 'policy friction', occurrences: [{ step_guid: testsStep!.guid, events: [], why: 'at delivery' }] }])
    const late = event({
      type: 'late_measures_judged',
      work_item_id: 'wi_1',
      through: delivered.at(-1)!.id,
      measured: [
        { measure: 'policy friction', occurrences: [{ step_guid: testsStep!.guid, events: [], why: 'again, later' }] },
        { measure: 'process friction', occurrences: [{ step_guid: null, events: [], why: 'not what Owner wanted' }] },
      ],
    })
    const events = [init(), ...delivered, late]
    expect(measureDeliveredItems(events)[0]!.values['policy friction']).toBe(1)
    expect(measureDeliveredItems(events)[0]!.values['process friction'] ?? 0).toBe(0)
    expect(marksOf(events, workflow).marks.map((mark) => mark.why)).not.toContain('again, later')
    // The same board, but for its time: the late event is the log's newest.
    const board = (log: DrillmasterEvent[]) => JSON.stringify({ ...scoreboardOf(log, workflow.version)!, at: undefined })
    expect(board(events)).toBe(board([init(), ...delivered]))
  })
})

describe('an answer that judges no measures', () => {
  it('is unreadable, and throws, so the failure is recorded and the measures stay unjudged', () => {
    expect(() => readMeasuresAnswer({ keep: [] }, workflow, new Set())).toThrow(/unreadable/)
    expect(() => readMeasuresAnswer('I could not judge it.', workflow, new Set())).toThrow(/unreadable/)
  })
})

