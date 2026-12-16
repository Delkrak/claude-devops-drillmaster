import { describe, expect, it } from 'vitest'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { judgeExperiments } from '../../src/core/experiments.js'
import { measureDeliveredItems } from '../../src/core/measures.js'
import { foldState } from '../../src/core/state.js'
import { projectView } from '../../src/core/views.js'
import { syntheticEvents } from '../fixtures/syntheticLog.js'

describe('the project view counts in one pass what it counted per work item (issue #59)', () => {
  it('gives each work item its added steps, and the experiments their verdicts, as before', async () => {
    const events = await syntheticEvents(4, 10)
    const added = (workItemId: string, n: number): DrillmasterEvent => ({ id: `ev_added_${workItemId}_${n}`, at: events.at(-1)!.at, type: 'work_reported', work_item_id: workItemId, stage: 1, step: 1, kind: 'added_step', text: 'a fix Owner asked for' }) as DrillmasterEvent
    const all = [...events, added('wi_1', 1), added('wi_1', 2), added('wi_3', 1)]
    const view = projectView('p', all)!
    const before = (workItemId: string) => all.filter((event) => event.type === 'work_reported' && event.work_item_id === workItemId && event.kind === 'added_step').length
    expect(view.work_items.map((item) => [item.work_item_id, item.added_steps])).toEqual(view.work_items.map((item) => [item.work_item_id, before(item.work_item_id)]))
    expect(view.work_items.find((item) => item.work_item_id === 'wi_1')!.added_steps).toBe(2)
    expect(view.experiment_verdicts).toEqual(judgeExperiments(foldState(all).workflow!, measureDeliveredItems(all)))
  })
})
