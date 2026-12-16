import { describe, expect, it } from 'vitest'
import type { DrillmasterEvent, MeasureJudgement } from '../../src/core/events.js'
import { changesView } from '../../src/core/changesPage.js'
import { STEP_NOT_RECORDED } from '../../src/core/measures.js'
import { NO_STEP_COVERS_IT, scoreboardOf, scoreboardsOf, STEP_GONE } from '../../src/core/scoreboards.js'
import { WORKFLOW_3 } from '../helpers.js'

// Workflow versions with a judged measure, and a third version without the tests step.
const FRICTION = { name: 'policy friction', short: 'PF', color: 'orange' as const, definition: 'Owner caught what a rule should have caught.', show: true }
const v1 = { ...WORKFLOW_3, version: '1.0.0', objective: { ...WORKFLOW_3.objective, measures: ['gate_rejections_per_item'] }, measures: [FRICTION], experiments: [] }
const v2 = { ...v1, version: '2.0.0', measures: [{ ...FRICTION, definition: 'Owner caught what any rule should have caught.' }] }
const [testsStep, prStep] = v1.stages[0]!.steps
const v3 = { ...v2, version: '3.0.0', stages: [{ ...v1.stages[0]!, steps: [prStep!] }, ...v1.stages.slice(1)] }

let clock = 0
const at = () => new Date(Date.UTC(2026, 11, 1, 10, clock++)).toISOString()
const event = (fields: Record<string, unknown>) => ({ id: `e${clock}`, at: at(), ...fields }) as DrillmasterEvent

const started = (workItemId: string, version: string) => event({ type: 'work_item_started', work_item_id: workItemId, issue: `#${workItemId}`, workflow_version: version, token_hash: workItemId, stage: 1, step: 1 })
const rejected = (workItemId: string, stepGuid?: string) => event({ type: 'gate_verdict', work_item_id: workItemId, stage: 1, step: 1, ...(stepGuid ? { step_guid: stepGuid } : {}), accepted: false, by: 'drillmaster', why: 'no', rule: null, next: { stage: 1, step: 1 }, done: false })
const delivered = (workItemId: string) => event({ type: 'work_item_delivered', work_item_id: workItemId, pr: 'local', drillmaster_version: '0.24.0' })
const judged = (workItemId: string, occurrences: { step_guid: string | null }[]): DrillmasterEvent =>
  event({ type: 'measures_judged', work_item_id: workItemId, measured: [{ measure: 'policy friction', occurrences: occurrences.map((occurrence) => ({ ...occurrence, events: [], why: 'w' })) }] satisfies MeasureJudgement[] })

function history() {
  clock = 0
  return [
    event({ type: 'project_initialized', dir: '/p', workflow: v1 }),
    // On 1.0.0: one rejection at the tests step, one with no step recorded; one occurrence at the tests step.
    started('wi_1', '1.0.0'),
    rejected('wi_1', testsStep!.guid),
    rejected('wi_1'),
    delivered('wi_1'),
    judged('wi_1', [{ step_guid: testsStep!.guid }]),
    // Abandoned on 1.0.0: in no measure.
    started('wi_a', '1.0.0'),
    event({ type: 'work_item_abandoned', work_item_id: 'wi_a', why: 'no', quote: 'stop', owner_words: 'x', stage: 1, step: 1 }),
    event({ type: 'workflow_changed', workflow: v2, reason: 'reworded the measure', staged: { hand_in: 1, retro_ids: [], changes: [], note: 'fewer friction' } }),
    // Started on 1.0.0, updated to 2.0.0: it counts on 2.0.0. Delivered but not judged yet.
    started('wi_2', '1.0.0'),
    event({ type: 'work_item_updated', work_item_id: 'wi_2', from_version: '1.0.0', to_version: '2.0.0', kept: [], resumes_at: { stage: 1, step: 1 }, done: false }),
    delivered('wi_2'),
    event({ type: 'workflow_changed', workflow: v3, reason: 'dropped the tests step' }),
    // On 3.0.0: an occurrence at the step it removed, and one no step covers.
    started('wi_3', '3.0.0'),
    delivered('wi_3'),
    judged('wi_3', [{ step_guid: testsStep!.guid }, { step_guid: null }]),
  ]
}

describe("a workflow version's scoreboard (issue #66)", () => {
  it('counts each item on the version it was delivered on, an updated one on the version it moved to, and abandoned ones apart', () => {
    const boards = scoreboardsOf(history())
    expect(boards.map((board) => [board.version, board.delivered.map((item) => item.work_item_id), board.abandoned])).toEqual([
      ['1.0.0', ['wi_1'], 1],
      ['2.0.0', ['wi_2'], 0],
      ['3.0.0', ['wi_3'], 0],
    ])
    expect(boards.map((board) => board.note)).toEqual([null, 'fewer friction', null])
  })

  it('counts a judged measure only on judged items, and compares with the nearest earlier version that has items, saying when its definition changed', () => {
    const [one, two, three] = scoreboardsOf(history())
    const friction = (board: typeof one) => board!.measures.find((measure) => measure.name === 'policy friction')!
    expect(friction(one)).toMatchObject({ kind: 'judged', average: 1, items: 1, before: null })
    // wi_2 is not judged: 2.0.0 has no value, but still counts its rejections.
    expect(friction(two)).toMatchObject({ average: null, items: 0 })
    expect(two!.measures.find((measure) => measure.name === 'gate_rejections_per_item')).toMatchObject({ kind: 'counted', average: 0, items: 1, before: { version: '1.0.0', average: 2, items: 1 } })
    // 3.0.0 skips 2.0.0, which has no judged item, and its definition differs from 1.0.0's.
    expect(friction(three)).toMatchObject({ average: 2, items: 1, before: { version: '1.0.0', average: 1, items: 1 }, definition_changed: true })
  })

  it('places rejections and occurrences per step: one with no step recorded, one no step covers, and one at a step the version removed', () => {
    const [one, , three] = scoreboardsOf(history())
    expect(one!.steps).toEqual(
      expect.arrayContaining([
        { step: `1.1 ${testsStep!.name}`, rejections: 1, occurrences: { 'policy friction': 1 } },
        { step: STEP_NOT_RECORDED, rejections: 1, occurrences: {} },
      ]),
    )
    expect(three!.steps).toEqual(
      expect.arrayContaining([
        { step: `1.1 ${testsStep!.name}`, rejections: 0, occurrences: { 'policy friction': 1 } },
        { step: NO_STEP_COVERS_IT, rejections: 0, occurrences: { 'policy friction': 1 } },
      ]),
    )
  })

  it("names a step none of the versions has any more as gone", () => {
    const events = history()
    events.push(judged('wi_3', [{ step_guid: 'guid-gone' }]))
    expect(scoreboardOf(events, '3.0.0')!.steps).toEqual(expect.arrayContaining([{ step: STEP_GONE, rejections: 0, occurrences: { 'policy friction': 1 } }]))
  })

  it('says a version with no items has none, and follows the time the changes page is read at', () => {
    const events = history()
    const before3 = events.find((candidate) => candidate.type === 'workflow_changed' && candidate.workflow.version === '3.0.0')!.at
    expect(scoreboardOf(events, '3.0.0', before3)).toMatchObject({ version: '3.0.0', delivered: [] })
    const rows = changesView(events, before3)
    expect(rows.find((row) => row.version === '3.0.0')).toMatchObject({ experiment: false, scoreboard: { delivered: [] }, counted: 0 })
    expect(rows.find((row) => row.version === '2.0.0')).toMatchObject({ experiment: false, note: 'fewer friction', measure: 'gate_rejections_per_item', after: 0, before: 2 })
  })
})
