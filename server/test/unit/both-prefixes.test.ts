import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { drillmasterPageView } from '../../src/core/drillmasterPage.js'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { measureDeliveredItems } from '../../src/core/measures.js'
import { ownerInputsOf, ownerKeyCandidatesOf } from '../../src/core/ownerInputs.js'
import { workItemPageView, workItemsListView } from '../../src/core/workItemPage.js'
import { OLD_TOOL_PREFIX } from '../oldNames.js'

// Traces recorded before the plugin's rename (round 19, issue #43) name Drillmaster's tools with the
// old prefix. Every reader of the traces reads them as it reads traces with the new one.

const NEW_TOOL_PREFIX = 'mcp__plugin_drillmaster_drillmaster__'
const recorded = readFileSync(new URL('../viewer/fixtures/reviewed-run.json', import.meta.url), 'utf8')
const withOldPrefix = JSON.parse(recorded) as DrillmasterEvent[]
const withNewPrefix = JSON.parse(recorded.split(OLD_TOOL_PREFIX).join(NEW_TOOL_PREFIX)) as DrillmasterEvent[]
const AT = '2027-01-01T00:00:00Z'
const TOOLS = ['work_item_start', 'work_item_report', 'work_item_gate', 'work_item_deliver', 'work_item_status']
const workItems = [...new Set(withOldPrefix.flatMap((event) => (event.type === 'work_item_started' ? [event.work_item_id] : [])))]

describe('traces recorded under the old tool prefix and under the new one', () => {
  it('are a run that names its tools with the prefix', () => {
    expect(recorded).toContain(OLD_TOOL_PREFIX)
    expect(JSON.stringify(withNewPrefix)).not.toContain(OLD_TOOL_PREFIX)
    expect(workItems.length).toBeGreaterThan(1)
  })

  it("give the same take-up, friction and decisions, and the same places Owner gave a key", () => {
    expect(ownerInputsOf(withNewPrefix)).toEqual(ownerInputsOf(withOldPrefix))
    for (const workItem of workItems) expect(ownerKeyCandidatesOf(withNewPrefix, workItem)).toEqual(ownerKeyCandidatesOf(withOldPrefix, workItem))
  })

  it('give the same measures', () => {
    expect(measureDeliveredItems(withNewPrefix)).toEqual(measureDeliveredItems(withOldPrefix))
  })

  it("give the same work item pages, their tool calls and captures included, and the same list", () => {
    const page = (events: DrillmasterEvent[], workItem: string) => JSON.parse(JSON.stringify(workItemPageView(events, workItem, AT)).split(OLD_TOOL_PREFIX).join(NEW_TOOL_PREFIX)) as unknown
    for (const workItem of workItems) expect(page(withNewPrefix, workItem)).toEqual(page(withOldPrefix, workItem))
    expect(workItemsListView(withNewPrefix, AT)).toEqual(workItemsListView(withOldPrefix, AT))
  })

  it("give the same page of what's wrong in Drillmaster", () => {
    expect(drillmasterPageView(withNewPrefix, TOOLS, AT)).toEqual(drillmasterPageView(withOldPrefix, TOOLS, AT))
  })
})
