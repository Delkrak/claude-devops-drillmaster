import type { DrillmasterEvent } from './events.js'
import { feedbackOnDrillmaster } from './feedback.js'
import { refOfGuid } from './refs.js'
import { averageMeasure, isTokenRecord, lastItemsWithMeasure, measureDeliveredItems, splitMeasureByLabel, type ItemMeasures } from './measures.js'
import { findVersion, foldState, type ProjectState } from './state.js'

export interface ProjectSummary {
  id: string
  dir: string
  objective: string
  workflow_version: string
  work_items: number
  active: number
  /** Work items Owner had abandoned (issue #44): no longer active. */
  abandoned: number
  last_activity: string | null
}

const lastEventAt = (events: readonly DrillmasterEvent[]) => events.at(-1)?.at ?? null

export function summarizeProject(projectId: string, events: readonly DrillmasterEvent[]): ProjectSummary | undefined {
  const initEvent = events.find((event) => event.type === 'project_initialized')
  if (!initEvent || initEvent.type !== 'project_initialized') return undefined
  const state = foldState(events)
  const items = Object.values(state.workItems)
  return {
    id: projectId,
    dir: initEvent.dir,
    objective: state.workflow!.objective.text,
    workflow_version: state.workflow!.version,
    work_items: items.length,
    active: items.filter((item) => item.status === 'active').length,
    abandoned: items.filter((item) => item.status === 'abandoned').length,
    last_activity: lastEventAt(events),
  }
}

/** A retrospective since 0.24 has a summary; one from before shows nowhere (issue #66). */
export const isRetrospectiveOfNow = (event: DrillmasterEvent): event is Extract<DrillmasterEvent, { type: 'retrospective_ran' }> => event.type === 'retrospective_ran' && event.summary !== undefined

function retrospectiveViewsNewestFirst(state: ProjectState, events: readonly DrillmasterEvent[]) {
  return events
    .filter(isRetrospectiveOfNow)
    .map((retroEvent) => {
      const retro = state.retros[retroEvent.retro_id]!
      // The versions applied after it, until the next retrospective, by time (issue #64): changing the
      // workflow keeps no link to a retrospective.
      const from = events.indexOf(retroEvent)
      const nextRetro = events.findIndex((event, index) => index > from && event.type === 'retrospective_ran')
      const applied = events
        .slice(from + 1, nextRetro === -1 ? undefined : nextRetro)
        .filter((event): event is Extract<DrillmasterEvent, { type: 'workflow_changed' }> => event.type === 'workflow_changed')
        .map((version) => ({ version: version.workflow.version, at: version.at, ...(version.staged ? { hand_in: version.staged.hand_in, changes: version.staged.changes } : {}) }))
      return {
        retro_id: retroEvent.retro_id,
        at: retroEvent.at,
        work_items: retroEvent.work_items,
        // The summary, and Agent's analysis and proposals (issue #66).
        summary: retroEvent.summary!,
        ...(retro.noted ? { analysis: retro.noted.analysis, noted_proposals: retro.noted.proposals } : {}),
        applied,
      }
    })
    .reverse()
}

export function projectView(projectId: string, events: readonly DrillmasterEvent[]) {
  const summary = summarizeProject(projectId, events)
  if (!summary) return undefined
  const state = foldState(events)
  const delivered = measureDeliveredItems(events)
  const measuresByItemId = new Map<string, ItemMeasures>(delivered.map((measured) => [measured.work_item_id, measured]))
  // Each work item's added steps, counted in one pass: not a pass over every event per item (issue #59).
  const addedSteps = new Map<string, number>()
  for (const event of events) if (event.type === 'work_reported' && event.kind === 'added_step') addedSteps.set(event.work_item_id, (addedSteps.get(event.work_item_id) ?? 0) + 1)
  const deliveredItems = [...measuresByItemId.values()]
  const workflow = state.workflow!
  return {
    summary,
    workflow: withoutExperiments(workflow),
    versions: events
      .filter((event): event is Extract<DrillmasterEvent, { type: 'project_initialized' | 'workflow_changed' }> => event.type === 'project_initialized' || event.type === 'workflow_changed')
      .map((event, index) => ({
        version: state.versions[index]!.version,
        at: event.at,
        reason: event.type === 'workflow_changed' ? event.reason : "Owner's objective (workflow 0.0.0)",
        workflow: withoutExperiments(state.versions[index]!),
      })),
    measures: workflow.objective.measures.map((measure) => ({
      name: measure,
      last_5: averageMeasure(lastItemsWithMeasure(deliveredItems, measure), measure),
      all: averageMeasure(deliveredItems, measure),
      per_item: deliveredItems.map((item) => ({ work_item_id: item.work_item_id, issue: item.issue, value: item.values[measure] })),
      by_label: workflow.labels.map((label) => ({ label: label.name, options: splitMeasureByLabel(deliveredItems, measure, label) })),
    })),
    work_items: Object.values(state.workItems)
      .sort((a, b) => b.started_at.localeCompare(a.started_at))
      .map((item) => ({
        work_item_id: item.work_item_id,
        issue: item.issue,
        status: item.status,
        stage: item.stage,
        step: item.step,
        pending_gate: item.pending_gate,
        workflow_version: item.workflow_version,
        started_at: item.started_at,
        pr: item.pr,
        reports: item.reports,
        traces: item.traces,
        rejections: item.rejections,
        post_mortems: item.post_mortems.filter((author) => author === 'agent'),
        measures_judged: item.measures_judged,
        added_steps: addedSteps.get(item.work_item_id) ?? 0,
        measures: measuresByItemId.get(item.work_item_id)?.values ?? null,
      })),
    retrospectives: retrospectiveViewsNewestFirst(state, events),
    sessions: Object.values(state.sessions),
    drillmaster_feedback: feedbackOnDrillmaster(events),
  }
}

function withoutSecrets(event: DrillmasterEvent) {
  if (event.type === 'work_trace') {
    const { raw: _raw, ...trace } = event
    return trace
  }
  if (event.type === 'work_item_started') {
    const { token_hash: _tokenHash, ...started } = event
    return started
  }
  return event
}

/** Experiments went in 0.24 (issue #66): an old workflow document's are read by nothing. */
function withoutExperiments<T extends object>(workflow: T): Omit<T, 'experiments'> {
  const { experiments: _experiments, ...rest } = workflow as T & { experiments?: unknown }
  return rest
}

/**
 * An item's events as its timeline shows them (issue #66): what Drillmaster judged of the measures,
 * also before 0.24 (in its post mortem, or judged late), is one kind of entry, measures_judged; the
 * rest of Drillmaster's old post mortems and the old friction judge show nothing.
 */
function timelineEvent(event: DrillmasterEvent): DrillmasterEvent[] {
  if (event.type === 'post_mortem_written' && event.author === 'drillmaster')
    return event.measured ? [{ id: event.id, at: event.at, type: 'measures_judged', work_item_id: event.work_item_id, measured: event.measured, ...(event.judged_through ? { judged_through: event.judged_through } : {}) }] : []
  if (event.type === 'late_measures_judged') return [{ id: event.id, at: event.at, type: 'measures_judged', work_item_id: event.work_item_id, measured: event.measured, judged_through: event.through }]
  if (event.type === 'owner_inputs_judged' || event.type === 'friction_placed') return []
  // Agent's experiment reflections went with the experiments (issue #66): the log keeps them, byte for byte, and nothing shows them.
  if (event.type === 'post_mortem_written' && 'experiment_reflections' in event) {
    const { experiment_reflections: _reflections, ...shown } = event
    return [shown]
  }
  return [event]
}

export function workItemView(events: readonly DrillmasterEvent[], workItemId: string) {
  const state = foldState(events)
  const item = state.workItems[workItemId]
  if (!item) return undefined
  const { token_hash: _tokenHash, ...itemWithoutHash } = item
  const timeline = events.filter((event) => 'work_item_id' in event && event.work_item_id === workItemId && !isTokenRecord(event)).flatMap(timelineEvent).map(withoutSecrets)
  const workflow = findVersion(state, item.workflow_version)
  const stepNames = (guids: readonly string[]) => guids.map((guid) => (workflow && refOfGuid(workflow, guid)?.name) ?? guid)
  return {
    item: { ...itemWithoutHash, post_mortems: item.post_mortems.filter((author) => author === 'agent'), passed_steps: stepNames(item.passed_step_guids), skipped_steps: stepNames(item.skipped_step_guids) },
    workflow: workflow ? withoutExperiments(workflow) : undefined,
    measures: measureDeliveredItems(events).find((measured) => measured.work_item_id === workItemId)?.values ?? null,
    timeline,
    post_mortems: timeline.filter((event) => event.type === 'post_mortem_written'),
  }
}
