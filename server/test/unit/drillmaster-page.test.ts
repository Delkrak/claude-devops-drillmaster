import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { drillmasterPageView } from '../../src/core/drillmasterPage.js'
import type { DrillmasterEvent } from '../../src/core/events.js'

const fixture = JSON.parse(readFileSync(new URL('../viewer/fixtures/reviewed-run.json', import.meta.url), 'utf8')) as DrillmasterEvent[]
const TOOLS = ['work_item_start', 'work_item_report', 'work_item_gate', 'work_item_deliver', 'work_item_status']

describe("the page of what's wrong in Drillmaster", () => {
  it("ranks its tools by how often Agent complained about them, each with its complaints newest first, and no old grouping or Drillmaster post mortem (issue #66)", () => {
    const page = drillmasterPageView(fixture, TOOLS)
    expect(page.tools.map((tool) => [tool.tool, tool.heard])).toEqual([
      ['work_item_deliver', 2],
      ['work_item_status', 1],
    ])
    const deliver = page.tools[0]!
    expect(deliver.complaints.map((complaint) => [complaint.source, complaint.issue])).toEqual([['agent post mortem', '#3'], ['agent post mortem', '#2']])
    expect(deliver.complaints[0]!.text).toMatch(/uncommitted/)
    expect(Object.keys(deliver).sort()).toEqual(['complaints', 'heard', 'tool'])
    // The same page with the old groupings gone: they never counted.
    expect(drillmasterPageView(fixture.filter((event) => event.type !== 'complaints_grouped'), TOOLS)).toEqual(page)
  })

  it("lists what a shown measure counted that no workflow step covers, with why, and no old step-in Drillmaster placed", () => {
    expect(drillmasterPageView(fixture, TOOLS).uncovered).toMatchObject([
      { source: 'a measure', issue: '#2', text: expect.stringMatching(/^process friction: "You said the test failed before the fix.*no step requires the evidence/) },
    ])
    expect(drillmasterPageView(fixture.filter((event) => event.type !== 'friction_placed'), TOOLS).uncovered).toEqual(drillmasterPageView(fixture, TOOLS).uncovered)
  })

  it('counts an impediment that names a tool gone in 0.15, under that name, as its post mortem complaints are (Keeper, KEE-21)', () => {
    const impediment = { id: 'ev_kee21', at: '2026-11-26T18:09:58.680Z', type: 'work_reported', work_item_id: 'wi_x', stage: 4, step: 3, kind: 'impediment', text: 'work_input only reopens steps skipped by an input.' } as DrillmasterEvent
    const input = drillmasterPageView([...fixture, impediment], TOOLS).tools.find((tool) => tool.tool === 'work_input')
    expect(input?.complaints).toMatchObject([{ id: 'ev_kee21', source: 'agent impediment' }])
  })

  it('counts an impediment Agent reported that names a tool, also by its MCP name', () => {
    const impediment = { id: 'ev_x', at: '2026-11-23T00:00:00.000Z', type: 'work_reported', work_item_id: 'wi_x', stage: 1, step: 1, kind: 'impediment', text: 'mcp__drillmaster__work_status does not say the gate.' } as DrillmasterEvent
    const status = drillmasterPageView([...fixture, impediment], TOOLS).tools.find((tool) => tool.tool === 'work_item_status')!
    expect(status.complaints.map((complaint) => [complaint.id, complaint.source])).toEqual([['ev_x', 'agent impediment'], [expect.any(String), 'agent post mortem']])
    expect(drillmasterPageView([...fixture, impediment], TOOLS).tools.find((tool) => tool.tool === 'work_item_start')).toBeUndefined()
  })
})
