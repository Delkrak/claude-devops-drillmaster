import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { changesView, workflowEdits } from '../../src/core/changesPage.js'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { WORKFLOW_3 } from '../helpers.js'

const fixture = JSON.parse(readFileSync(new URL('../viewer/fixtures/reviewed-run.json', import.meta.url), 'utf8')) as DrillmasterEvent[]

describe('the changes page', () => {
  it("lists every change to the workflow, latest first, with its version's scoreboard headline before and after, and no experiment verdict (issue #66)", () => {
    const rows = changesView(fixture)
    expect(rows.map((row) => [row.version, row.measure, row.before, row.after, row.counted])).toEqual([
      ['3.0.0', 'owner_friction_per_item', 0, 0, 2],
      ['2.1.0', 'owner_friction_per_item', 1, 0, 2],
      ['2.0.0', 'owner_friction_per_item', 1, null, 0],
    ])
    expect(Object.keys(rows[0]!).sort()).toEqual(['after', 'at', 'before', 'change', 'counted', 'edits', 'from_version', 'measure', 'note', 'purpose', 'scoreboard', 'staged', 'version'])
    expect(rows[0]!.scoreboard!.delivered.map((item) => item.issue)).toEqual(['#7', '#8'])
  })

  it('says why each change was made and what it did to the steps and rules', () => {
    const [handOver, failingTest] = changesView(fixture)
    // Its experiment's purpose went with the experiments: a change made outside a staged change has none (issue #66).
    expect(failingTest).toMatchObject({ from_version: '2.0.0', change: expect.stringContaining('quote the failing test output'), purpose: null })
    expect(handOver!.edits).toEqual([
      { what: 'new', kind: 'step', ref: 'step 5.1', name: 'hand the work item over to Owner', was: null },
      { what: 'new', kind: 'rule', ref: 'rule handover 1.1', name: expect.stringContaining('the delivery summary restates'), was: null },
    ])
  })

  it('keeps a change whose event was written before events recorded the version they were made on', () => {
    const withoutVersions = fixture.map((event) => (event.type === 'workflow_changed' ? { ...event, workflow_version: undefined } : event)) as DrillmasterEvent[]
    expect(changesView(withoutVersions).map((row) => [row.version, row.from_version])).toEqual([
      ['3.0.0', null],
      ['2.1.0', null],
      ['2.0.0', null],
    ])
  })

  it('shows the changes made by a moment, with the scoreboard as it stood then', () => {
    expect(changesView(fixture, '2026-11-20T19:10:16.785Z').map((row) => [row.version, row.counted, row.before, row.after])).toEqual([
      ['2.1.0', 0, 1, null],
      ['2.0.0', 0, 1, null],
    ])
  })

  it('lists each change of a staged version with its purpose, and whether open work items redo it or go through', () => {
    const next = { ...WORKFLOW_3, version: '3.1.0' }
    const events = [
      { id: 'i', at: '2026-11-01T00:00:00Z', type: 'project_initialized', dir: '/p', workflow: WORKFLOW_3 },
      {
        id: 'c',
        at: '2026-11-02T00:00:00Z',
        type: 'workflow_changed',
        workflow: next,
        reason: 'staged in retro_1: 2 changes',
        staged: { hand_in: 2, retro_ids: ['retro_1'], changes: [{ change: 'lint', purpose: 'Owner fixed lint', open_items: 'redo' }, { change: 'time it', purpose: 'see speed', open_items: 'go_through' }], experiment_purpose: 'fewer lint fixes' },
      },
    ] as DrillmasterEvent[]
    expect(changesView(events)).toEqual([
      expect.objectContaining({
        version: '3.1.0',
        change: 'staged in retro_1: 2 changes',
        // Two changes have no one purpose, and the old experiment's purpose shows nowhere (issue #66).
        purpose: null,
        // An old event's retro_ids still renders, and the page names no retrospective (issue #64).
        staged: { hand_in: 2, changes: [{ change: 'lint', purpose: 'Owner fixed lint', open_items: 'redo' }, { change: 'time it', purpose: 'see speed', open_items: 'go_through' }] },
      }),
    ])
  })

  it('names a step that moved, and a step or rule that went away', () => {
    const [build, review] = WORKFLOW_3.stages
    const moved = { ...WORKFLOW_3, stages: [{ ...build!, steps: [{ ...build!.steps[1]!, n: 1 }] }, review!], policies: WORKFLOW_3.policies.slice(1) }
    expect(workflowEdits(WORKFLOW_3, moved)).toEqual([
      { what: 'moved', kind: 'step', ref: 'step 1.1', name: 'say what the pull request changes', was: 'step 1.2' },
      { what: 'removed', kind: 'step', ref: 'step 1.1', name: 'run the tests', was: null },
      { what: 'removed', kind: 'rule', ref: 'rule test 1.1', name: 'the tests run green before a PR', was: null },
    ])
  })

  it("names the project's own key pattern when a version sets, changes or removes it (issue #39)", () => {
    const kee = { ...WORKFLOW_3, key_pattern: 'KEE-\\d+' }
    const ops = { ...WORKFLOW_3, key_pattern: 'OPS-\\d+' }
    expect(workflowEdits(WORKFLOW_3, kee)).toEqual([{ what: 'new', kind: 'key_pattern', ref: 'key pattern', name: 'KEE-\\d+', was: null }])
    expect(workflowEdits(kee, ops)).toEqual([{ what: 'changed', kind: 'key_pattern', ref: 'key pattern', name: 'OPS-\\d+', was: 'KEE-\\d+' }])
    expect(workflowEdits(kee, WORKFLOW_3)).toEqual([{ what: 'removed', kind: 'key_pattern', ref: 'key pattern', name: 'KEE-\\d+', was: null }])
    expect(workflowEdits(kee, { ...kee })).toEqual([])
  })
})
