import { describe, expect, it } from 'vitest'
import { measureDeliveredItems } from '../../src/core/measures.js'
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
    ])
  })

  it('keeps every item where it was', () => {
    expect([item('wi_kee12').stage, item('wi_kee12').step, item('wi_kee12').status]).toEqual([2, 1, 'active'])
    expect([item('wi_gh118').stage, item('wi_gh118').step]).toEqual([1, 1])
    expect([item('wi_new').stage, item('wi_new').step]).toEqual([2, 1])
    expect([item('wi_nopm').status, item('wi_nopm').post_mortems]).toEqual(['delivered', []])
    expect([item('wi_done').status, item('wi_done').post_mortems]).toEqual(['delivered', ['agent']])
    expect(measureDeliveredItems(KEEPER_EVENTS).map((measured) => measured.issue)).toEqual(['KEE-40', 'KEE-41'])
    expect(item('wi_kee12').inputs).toMatchObject({ ui: { value: 'yes' }, kind: { value: 'bug' }, build: { value: 'yes' } })
  })
})
