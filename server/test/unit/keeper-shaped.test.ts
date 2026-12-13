import { describe, expect, it } from 'vitest'
import { measureDeliveredItems } from '../../src/core/measures.js'
import { takeUpsOf } from '../../src/core/ownerInputs.js'
import { currentToolName } from '../../src/core/toolNames.js'
import { applyStagedChanges } from '../../src/core/stage.js'
import { foldState } from '../../src/core/state.js'
import { KEEPER_EVENTS } from '../fixtures/keeperShaped.js'

describe("a Keeper-shaped history from before keys (issue #39)", () => {
  const state = foldState(KEEPER_EVENTS)
  const item = (id: string) => state.workItems[id]!

  it('names every item by its key and title, split from the old issue', () => {
    expect(Object.values(state.workItems).map((it) => [it.work_item_id, it.key, it.title, it.issue])).toEqual([
      ['wi_kee12', 'KEE-12', '', 'KEE-12'],
      ['wi_gh118', '#118', '', '#118'],
      ['wi_new', null, 'new: Ctrl+A selects all', 'new: Ctrl+A selects all'],
      ['wi_csv', '#1', 'CSV export', '#1: CSV export'],
      ['wi_login', 'KEE-53', 'fix login', 'KEE-53: fix login'],
      ['wi_dark1', null, 'new: dark mode', 'new: dark mode'],
      ['wi_dark2', null, 'new: dark mode', 'new: dark mode'],
      ['wi_nopm', 'KEE-40', '', 'KEE-40'],
      ['wi_done', 'KEE-41', '', 'KEE-41'],
      ['wi_back', 'KEE-60', '', 'KEE-60'],
    ])
  })

  it('keeps every item where it was', () => {
    expect([item('wi_kee12').stage, item('wi_kee12').step, item('wi_kee12').status]).toEqual([2, 1, 'active'])
    expect([item('wi_gh118').stage, item('wi_gh118').step]).toEqual([1, 1])
    expect([item('wi_new').stage, item('wi_new').step]).toEqual([2, 1])
    expect([item('wi_nopm').status, item('wi_nopm').post_mortems]).toEqual(['delivered', []])
    expect([item('wi_done').status, item('wi_done').post_mortems]).toEqual(['delivered', ['agent']])
    expect(measureDeliveredItems(KEEPER_EVENTS).map((measured) => measured.issue)).toEqual(['KEE-40', 'KEE-41'])
    // Its old inputs fold as the labels they became: kind bug reports bug, feature and chore.
    expect(Object.fromEntries(Object.values(item('wi_kee12').labels).map((label) => [label.name, label.value]))).toEqual({ ui: true, bug: true, feature: false, chore: false, build: true })
  })

  it("folds an old input_set's goes_back as before: back to the step, keeping the steps before it", () => {
    const back = item('wi_back')
    const guid = (stage: number, n: number) => state.workflow!.stages[stage - 1]!.steps[n - 1]!.guid
    expect([back.stage, back.step, back.gates_done]).toEqual([2, 2, false])
    expect(back.passed_step_guids).toEqual([guid(1, 1), guid(2, 1)])
    expect([back.skipped_step_guids, back.condition_skipped_step_guids]).toEqual([[], []])
    expect(Object.fromEntries(Object.values(back.labels).map((label) => [label.name, label.value]))).toEqual({ ui: true, bug: false, feature: true, chore: false, build: true })
  })
})

describe("Keeper's staged change from before labels (issue #39)", () => {
  it('applies its input ops and old conditions as labels', () => {
    const state = foldState(KEEPER_EVENTS)
    expect(state.staged?.changes).toHaveLength(1)
    const staged = applyStagedChanges(state.workflow!, state.staged!.changes).workflow
    expect(staged.labels.find((label) => label.name === 'risk')).toEqual({ guid: expect.any(String), name: 'risk', description: 'Is it risky?', from_input: { guid: expect.any(String), name: 'risk' } })
    expect(staged.stages[1]!.steps[3]).toMatchObject({ name: 'review the risk', if: 'risk and not chore' })
  })
})

describe("Keeper's traces under the tool names of before 0.15 (issue #39)", () => {
  const traced = (tool: string, workItemId: string) =>
    ({ id: `t_${tool}`, at: '2026-12-01T00:00:00Z', type: 'work_trace', session_id: 's_new', work_item_id: workItemId, stage: null, step: null, hook: 'PostToolUse', tool: `mcp__plugin_drillmaster_drillmaster__${tool}` }) as const

  it('reads a take-up under its old name and its new one alike', () => {
    const bound = { id: 't_bound', at: '2026-12-01T00:00:00Z', type: 'session_bound', session_id: 's_new', work_item_id: 'wi_kee12' } as const
    const events = [...KEEPER_EVENTS, bound, traced('work_item_resume', 'wi_kee12')]
    expect(takeUpsOf(events, 'wi_kee12').map((trace) => trace.tool!.split('__').pop())).toEqual(['work_start', 'work_item_resume'])
    expect(takeUpsOf(events, 'wi_nopm')).toEqual([])
  })

  it('names each old tool by its name now', () => {
    const tools = KEEPER_EVENTS.flatMap((event) => (event.type === 'work_trace' && event.tool ? [currentToolName(event.tool.split('__').pop()!)] : []))
    expect(tools).toEqual(['work_item_start', 'work_item_start', 'work_item_deliver', 'work_item_deliver'])
  })
})
