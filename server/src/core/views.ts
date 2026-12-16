import type { DrillmasterEvent } from './events.js'
import { feedbackOnDrillmaster } from './feedback.js'
import { refOfGuid } from './refs.js'
import { averageMeasure, lastItemsWithMeasure, measureDeliveredItems, splitMeasureByLabel, type ItemMeasures } from './measures.js'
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

export type ProposalStatus = 'applied' | 'approved' | 'declined' | 'open'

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

function retrospectiveViewsNewestFirst(state: ProjectState, events: readonly DrillmasterEvent[]) {
  return events
    .filter((event): event is Extract<DrillmasterEvent, { type: 'retrospective_ran' }> => event.type === 'retrospective_ran')
    .map((retroEvent) => {
      const retro = state.retros[retroEvent.retro_id]!
      const proposalStatus = (proposalId: number): ProposalStatus =>
        retro.applied.includes(proposalId) ? 'applied' : retro.approved.includes(proposalId) ? 'approved' : retro.declined.includes(proposalId) ? 'declined' : 'open'
      const decisions = events
        .filter((event): event is Extract<DrillmasterEvent, { type: 'owner_decided' }> => event.type === 'owner_decided' && event.retro_id === retroEvent.retro_id)
        .map((decision) => ({ at: decision.at, prompt: decision.prompt, ...(decision.comment ? { comment: decision.comment } : {}) }))
      // The versions applied after it, until the next retrospective, by time (issue #64): changing the
      // workflow keeps no link to a retrospective. One of the old flows, which names its retrospective,
      // shows in that retrospective's proposals instead.
      const from = events.indexOf(retroEvent)
      const nextRetro = events.findIndex((event, index) => index > from && event.type === 'retrospective_ran')
      const applied = events
        .slice(from + 1, nextRetro === -1 ? undefined : nextRetro)
        .filter((event): event is Extract<DrillmasterEvent, { type: 'workflow_changed' }> => event.type === 'workflow_changed' && !event.retro_id)
        .map((version) => ({ version: version.workflow.version, at: version.at, ...(version.staged ? { hand_in: version.staged.hand_in, changes: version.staged.changes } : {}) }))
      return {
        retro_id: retroEvent.retro_id,
        at: retroEvent.at,
        work_items: retroEvent.work_items,
        // Before 0.24 Drillmaster's findings; since then the summary, and Agent's analysis and proposals (issue #66).
        ...(retroEvent.findings ? { findings: retroEvent.findings } : {}),
        ...(retroEvent.summary !== undefined ? { summary: retroEvent.summary } : {}),
        ...(retro.noted ? { analysis: retro.noted.analysis, noted_proposals: retro.noted.proposals } : {}),
        proposals: retroEvent.proposals.map((proposal) => ({ ...proposal, status: proposalStatus(proposal.id) })),
        applied,
        decisions,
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
    workflow,
    versions: events
      .filter((event): event is Extract<DrillmasterEvent, { type: 'project_initialized' | 'workflow_changed' }> => event.type === 'project_initialized' || event.type === 'workflow_changed')
      .map((event, index) => ({
        version: state.versions[index]!.version,
        at: event.at,
        reason: event.type === 'workflow_changed' ? event.reason : "Owner's objective (workflow 0.0.0)",
        workflow: state.versions[index]!,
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
        post_mortems: item.post_mortems,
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

export function workItemView(events: readonly DrillmasterEvent[], workItemId: string) {
  const state = foldState(events)
  const item = state.workItems[workItemId]
  if (!item) return undefined
  const { token_hash: _tokenHash, ...itemWithoutHash } = item
  const timeline = events.filter((event) => 'work_item_id' in event && event.work_item_id === workItemId).map(withoutSecrets)
  const workflow = findVersion(state, item.workflow_version)
  const stepNames = (guids: readonly string[]) => guids.map((guid) => (workflow && refOfGuid(workflow, guid)?.name) ?? guid)
  return {
    item: { ...itemWithoutHash, passed_steps: stepNames(item.passed_step_guids), skipped_steps: stepNames(item.skipped_step_guids) },
    workflow: findVersion(state, item.workflow_version),
    measures: measureDeliveredItems(events).find((measured) => measured.work_item_id === workItemId)?.values ?? null,
    timeline,
    post_mortems: timeline.filter((event) => event.type === 'post_mortem_written'),
  }
}
