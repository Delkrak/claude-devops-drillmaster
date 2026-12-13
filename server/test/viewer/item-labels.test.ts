import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { workItemPageView, workItemsListView } from '../../src/core/workItemPage.js'

// The labels the work item page shows (issue #39), on the recorded run: an old-format history whose
// inputs read as labels.
const fixture = JSON.parse(readFileSync(path.join(import.meta.dirname, 'fixtures', 'reviewed-run.json'), 'utf8')) as DrillmasterEvent[]
const idOf = (issue: string) => workItemsListView(fixture).items.find((item) => item.issue === issue)!.work_item_id

describe('the labels of a work item', () => {
  it('are every label of its workflow with what it reported, its old inputs read as labels', () => {
    expect(workItemPageView(fixture, idOf('#4'))!.labels).toEqual([
      { name: 'bug', description: expect.stringContaining('existing behaviour is wrong'), value: true },
      { name: 'feature', description: expect.any(String), value: false },
      { name: 'user_visible', description: expect.any(String), value: false },
    ])
  })

  it('are not reported before it reports them', () => {
    const started = fixture.find((event) => event.type === 'work_item_started' && event.work_item_id === idOf('#4'))!
    expect(workItemPageView(fixture, idOf('#4'), started.at)!.labels.map((label) => [label.name, label.value])).toEqual([
      ['bug', null],
      ['feature', null],
      ['user_visible', null],
    ])
  })
})
