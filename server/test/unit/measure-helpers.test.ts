import { describe, expect, it } from 'vitest'
import { splitMeasureByLabel, type ItemMeasures } from '../../src/core/measures.js'

const item = (n: number, corrections: number, version = '2.0.0', labels: Record<string, boolean> = {}, inputs: Record<string, string> = {}): ItemMeasures => ({
  work_item_id: `wi_${n}`,
  issue: `#${n}`,
  workflow_version: version,
  delivered_at: `2026-11-1${n}T10:00:00Z`,
  inputs,
  labels,
  passed_step_guids: [],
  rejections_by_rule: {},
  rejections_by_step: {},
  values: { owner_friction_per_item: corrections, gate_rejections_per_item: 0, review_rounds_per_item: 0, minutes_per_item: n, tool_calls_per_item: 1 },
})

describe('measure helpers', () => {
  it('splits a measure by a work item label, the items before labels by the input it came from', () => {
    const small = { guid: 'guid-small', from_input: { name: 'size', option: 'small' } }
    const items = [item(1, 2, '2.0.0', { 'guid-small': true }), item(2, 4, '2.0.0', { 'guid-small': false }), item(3, 0, '1.0.0', {}, { size: 'small' }), item(4, 1)]
    expect(splitMeasureByLabel(items, 'owner_friction_per_item', small)).toEqual([
      { option: 'true', items: 2, mean: 1 },
      { option: 'false', items: 1, mean: 4 },
      { option: 'not reported', items: 1, mean: 1 },
    ])
  })
})
