import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { folderKey } from '../../src/adapters/projects.js'
import { Drillmaster } from '../../src/app.js'
import { changesView } from '../../src/core/changesPage.js'
import { drillmasterPageView } from '../../src/core/drillmasterPage.js'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { feedbackOnDrillmaster } from '../../src/core/feedback.js'
import { measureDeliveredItems } from '../../src/core/measures.js'
import { pendingOwnerQuestions } from '../../src/core/questions.js'
import { retroSummary } from '../../src/core/retroSummary.js'
import { foldState } from '../../src/core/state.js'
import { projectView, workItemView } from '../../src/core/views.js'
import { workItemPageView } from '../../src/core/workItemPage.js'
import { workflowPageView } from '../../src/core/workflowPage.js'
import { ownerDecides, stageAndApply, testPorts } from '../helpers.js'
import { steppingClock } from '../../src/adapters/clocks.js'

/**
 * A log written by Drillmaster before 0.24 (issue #66, amendment A): the recorded run, with its
 * experiments, retrospectives with findings and plan decisions, Drillmaster's post mortems with and
 * without measures, grouped complaints and the friction judge's events, plus what the run lacks: a
 * hand-in that planned an experiment, a late judgement of the measures, and Agent's experiment
 * reflections. 0.24 loads it, and shows none of what it no longer has.
 */
const DIR = '/projects/no-legacy'
/** The recorded run's one session. */
const SESSION = '09217f0c-6e31-47b4-bb19-d895646fd484'
const recorded = (JSON.parse(readFileSync(new URL('../viewer/fixtures/reviewed-run.json', import.meta.url), 'utf8')) as DrillmasterEvent[]).map((event) =>
  event.type === 'project_initialized' ? { ...event, dir: DIR } : event,
)
const last = recorded.at(-1)!.at
const later = (n: number) => new Date(Date.parse(last) + n * 60_000).toISOString()
const delivered = recorded.filter((event) => event.type === 'work_item_delivered').map((event) => (event as { work_item_id: string }).work_item_id)
const [firstItem] = delivered
const version = '3.0.0'
const oldExtras = [
  { id: 'old_late', at: later(1), type: 'late_measures_judged', work_item_id: firstItem, through: 'x', measured: [{ measure: 'policy friction', occurrences: [{ step_guid: null, events: [], why: 'late' }] }] },
  { id: 'old_pm', at: later(2), type: 'post_mortem_written', work_item_id: firstItem, author: 'agent', keep: [{ refs: [], text: 'k' }], change: [], experiment_reflections: [{ experiment: 1, text: 'it helped' }] },
  { id: 'old_staged', at: later(3), type: 'change_staged', base: null, edit: 'add', change: 'end the old experiment', purpose: 'p', ops: [{ op: 'end_experiment', id: 1, outcome: 'kept' }], open_items: 'go_through', on_version: version },
  { id: 'old_hand_in', at: later(4), type: 'stage_handed_in', base: 'old_staged', hand_in: 1, review: 'fine', experiment: { measure: 'policy friction', purpose: 'p' }, version: '3.0.1' },
] as DrillmasterEvent[]
const oldLog = [...recorded, ...oldExtras]

const LEGACY_KEYS = /"(experiments?|experiment_reflections|experiment_problem|findings|decisions|problems|ungrouped|placed_why|after_delivery|old|outcome|hypothesis|baseline_sd)"/

describe('a log from before 0.24 shows nothing 0.24 no longer has (issue #66)', () => {
  it('withdraws the hand-in that planned an experiment: it asks Owner nothing, and a late decision on it is ignored', () => {
    const state = foldState(oldLog)
    expect(state.staged!.hand_in).toBeNull()
    expect(state.staged!.changes).toHaveLength(1)
    expect(pendingOwnerQuestions(state).filter((question) => question.kind === 'staged_change')).toEqual([])
    const decided = foldState([...oldLog, { id: 'old_yes', at: later(5), type: 'stage_decided', base: 'old_hand_in', hand_in: 1, approved: true, by: 'owner', via: 'chat', quote: 'yes' } as DrillmasterEvent])
    expect(decided.staged!.hand_in).toBeNull()
    expect(decided.handIns).toBe(1)
  })

  it('has no experiment, old retrospective, Drillmaster post mortem, grouping or old friction on any page', () => {
    const project = projectView('p', oldLog)!
    expect(project.retrospectives).toEqual([])
    expect(project.workflow).not.toHaveProperty('experiments')
    for (const workflowVersion of project.versions) expect(workflowVersion.workflow).not.toHaveProperty('experiments')
    expect(project.work_items.flatMap((item) => item.post_mortems)).not.toContain('drillmaster')
    for (const row of changesView(oldLog)) expect(JSON.stringify(row)).not.toMatch(LEGACY_KEYS)
    const complaints = drillmasterPageView(oldLog, ['work_item_deliver', 'work_item_status', 'work_item_gate'])
    expect(JSON.stringify(complaints)).not.toMatch(LEGACY_KEYS)
    expect(complaints.tools.flatMap((tool) => tool.complaints.map((complaint) => complaint.source))).not.toContain('drillmaster post mortem')
    expect(new Set(complaints.uncovered.map((complaint) => complaint.source))).toEqual(new Set(['a measure']))
    expect(JSON.stringify(workflowPageView(oldLog))).not.toMatch(LEGACY_KEYS)
    for (const id of delivered) {
      const page = workItemPageView(oldLog, id)!
      expect(JSON.stringify(page)).not.toMatch(LEGACY_KEYS)
      expect(new Set(page.delivered!.post_mortems.map((postMortem) => postMortem.author))).toEqual(new Set(['agent']))
    }
  })

  it("turns Drillmaster's judged measures into measures_judged in a work item's timeline, and drops the rest", () => {
    const view = workItemView(oldLog, firstItem!)!
    const types = view.timeline.map((event) => event.type)
    expect(types).not.toContain('owner_inputs_judged')
    expect(types).not.toContain('friction_placed')
    expect(types).not.toContain('late_measures_judged')
    expect(view.timeline.filter((event) => event.type === 'post_mortem_written').map((event) => (event as { author: string }).author)).toEqual(['agent', 'agent'])
    expect(view.timeline.filter((event) => event.type === 'measures_judged').map((event) => event.id)).toEqual([expect.any(String), 'old_late'])
    expect(view.item.post_mortems).toEqual(['agent', 'agent'])
    expect(JSON.stringify(view.item)).not.toMatch(LEGACY_KEYS)
    // A Drillmaster post mortem without measures is gone from the timeline altogether.
    const unjudged = recorded.find((event) => event.type === 'post_mortem_written' && event.author === 'drillmaster' && !event.measured) as { work_item_id: string; id: string }
    expect(workItemView(oldLog, unjudged.work_item_id)!.timeline.map((event) => event.id)).not.toContain(unjudged.id)
  })

  it("holds no old finding in Drillmaster's feedback, and the summary names no retrospective", () => {
    expect(JSON.stringify(feedbackOnDrillmaster(oldLog))).not.toMatch(/retrospective retro_/)
    const summary = retroSummary(foldState(oldLog), oldLog, ['work_item_deliver'])
    expect(summary).toMatch(/^# What happened since the last retrospective, at /)
    expect(summary).not.toMatch(/retro_[0-9a-f]+/)
  })

  it('keeps counting the measures Drillmaster judged before 0.24 (A6)', () => {
    const judged = measureDeliveredItems(oldLog).filter((item) => item.values['policy friction'] !== undefined)
    expect(judged.length).toBeGreaterThan(0)
  })
})

describe('the tools on a log from before 0.24 (issue #66)', () => {
  async function project() {
    // Its clock runs after the old log, as it would on the upgraded project.
    const ports = { ...testPorts(), clock: steppingClock(later(60)) }
    for (const event of oldLog) await ports.store.append(folderKey(DIR), event)
    return { ports, app: new Drillmaster(ports) }
  }

  it('loads it, applies the staged change it left once handed in again, and writes no legacy field', async () => {
    const { app, ports } = await project()
    // As the app reads it, Agent's old post mortem has no experiment reflections, in either shape.
    const timeline = workItemView(await app.events(DIR), firstItem!)!.timeline
    expect(timeline.filter((event) => event.type === 'post_mortem_written')).toHaveLength(2)
    expect(JSON.stringify(timeline)).not.toMatch(LEGACY_KEYS)
    const applied = await stageAndApply(app, ports.reviewer, DIR, [{ change: 'say more in step 1.1', ops: [{ op: 'change_step', step: '1.1', instruction: 'Run the tests, and say what they cover.' }] }], { sessionId: SESSION })
    expect(applied.isError).toBeUndefined()
    const events = await app.events(DIR)
    const changed = events.filter((event) => event.type === 'workflow_changed').at(-1)!
    expect(changed.type === 'workflow_changed' && changed.staged?.changes.map((change) => change.change)).toEqual(['end the old experiment', 'say more in step 1.1'])
    expect(projectView('p', events)!.workflow).not.toHaveProperty('experiments')
    expect(events.find((event) => event.type === 'stage_handed_in' && event.id !== 'old_hand_in')).not.toHaveProperty('experiment')
    const retro = await app.callTool(DIR, 'workflow_retrospective', {})
    expect(retro.isError).toBeUndefined()
    const ran = (await app.events(DIR)).filter((event) => event.type === 'retrospective_ran').at(-1)!
    expect(ran).not.toHaveProperty('proposals')
    expect(ran).not.toHaveProperty('findings')
  })

  it('refuses end_experiment, experiment reflections and an old retrospective, each naming the fix', async () => {
    const { app } = await project()
    await ownerDecides(app, DIR, () => undefined)
    const ended = await app.callTool(DIR, 'workflow_stage', { action: 'add', change: 'end it', purpose: 'p', ops: [{ op: 'end_experiment', id: 1, outcome: 'kept' }], open_items: 'redo' })
    expect(ended.isError).toBe(true)
    expect(ended.content[0]?.text).toMatch(/end_experiment/)
    const oldRetro = recorded.find((event) => event.type === 'retrospective_ran') as { retro_id: string }
    const read = await app.callTool(DIR, 'workflow_retrospective', { retro_id: oldRetro.retro_id })
    expect(read.isError).toBe(true)
    expect(read.content[0]?.text).toMatch(new RegExp(`There is no retrospective ${oldRetro.retro_id}`))
  })
})
