import { conditionInWords, describeLabelsOf, parseCondition } from './conditions.js'
import type { Artifact, DrillmasterEvent, GateSubmitted, GateVerdict, StepSkipDecided, WorkItemDelivered, WorkReported, WorkTrace } from './events.js'
import { countsByMeasure, marksOf, type Mark, type ShownMeasure } from './marks.js'
import { labelRecordsOf } from './review.js'
import { measureJudgementEventsOf } from './measures.js'
import { tokensByItem } from './tokenBooking.js'
import { itemTokensView, projectTokens, stepTokensOf, tokensOfSteps, type ItemTokensView } from './tokenViews.js'
import { keyOfWorkflowStep, secondsOfStep, workingTimeOf } from './workingTime.js'
import { foldState, labelNameOf, namedLabelsOf, stepKeyOf, type ProjectState, type WorkItemState } from './state.js'
import { currentToolName, GATE_TOOL, tracedToolPattern } from './toolNames.js'
import { firstApplyingPosition, labelValuesOf, workflowOfWorkItem } from './work.js'
import type { WorkflowDocument, WorkStep } from './workflow.js'
import { alternativeOf } from './workflowPage.js'

/** One occurrence of a shown measure on the work item. */
export type ItemMark = Omit<Mark, 'work_item_id' | 'step_guid'>

export interface WorkItemPageStep {
  n: number
  guid: string
  name: string
  gate: WorkStep['gate']
  if: string | null
  when: string | null
  alternative: { input: string; value: string } | null
  status: 'passed' | 'skipped' | 'here' | 'ahead'
  happened: {
    skip: { by: string; why: string } | null
    verdicts: { at: string; by: string; accepted: boolean; why: string }[]
    reports: { kind: string; text: string; artifacts: Artifact[] }[]
    submitted: string | null
    /** The files handed in with the last hand-in. */
    submitted_artifacts: Artifact[]
    waiting_for: 'drillmaster' | 'owner' | null
  }
  evidence: {
    self_check: { rule: string; accepted: boolean; evidence: string }[]
    kept_output: { tool: string; name: string; lines: string[] }[]
  }
  /** `session`: the Claude Code session the call was made in (issue #54). */
  calls: { at: string; tool: string; did: string; failed: boolean; session: string }[]
  /** What the shown measures counted that this step should have caught. */
  marks: ItemMark[]
  /** Round 31 (D22): the seconds a session held the item at this step, revisits included. */
  working_seconds: number
  /** Every kind of token spent at this step (Agent's replies, Drillmaster's reviews of it), and their list-price cost; null when not known. */
  cost: number | null
  tokens: number | null
}

/** A stage of the work item's route; its time, tokens and cost are its steps' summed (round 31, D22). */
export interface WorkItemPageStage {
  n: number
  guid: string
  name: string
  steps: WorkItemPageStep[]
  working_seconds: number
  cost: number | null
  tokens: number | null
}

/**
 * A label check or refusal of the work item, its start's included (which name its key, not the
 * item): Drillmaster's check of the labels a call reported, or a call refused for labels not reported.
 */
export type ItemLabelRecord =
  | { type: 'labels_checked'; at: string; at_start: boolean; step: string | null; labels: { name: string; value: boolean }[]; accepted: boolean; why: string; error: string | null }
  | { type: 'labels_needed'; at: string; at_start: boolean; step: string | null; labels: { name: string }[]; needed_by: { kind: 'stage' | 'step'; name: string } }

export interface WorkItemPage {
  at: string
  work_item_id: string
  /** How the work item is named: `KEY: title`. */
  issue: string
  key: string | null
  title: string
  kind: string | null
  description: string
  status: 'active' | 'delivered' | 'abandoned'
  workflow_version: string
  stages: WorkItemPageStage[]
  /** `artifacts`: an old delivery's (before 0.15); new ones go with reports and hand-ins. */
  delivered: { at: string; summary: string | null; artifacts: Artifact[]; added_steps: { at: string; text: string; why: string }[]; post_mortems: { author: string; keep: string[]; change: string[] }[] } | null
  /** A work item Owner had abandoned (issue #44): its route's step marked `here` is where it stopped. */
  abandoned: { at: string; why: string; quote: string; step: string | null; post_mortems: { author: string; keep: string[]; change: string[] }[] } | null
  /** An open work item whose work was stopped (issue #54), shown next to its status until it is resumed. */
  stopped: { at: string; why: string; step: string | null; implicit: boolean } | null
  /**
   * Which session held it, as it changed (issue #54), oldest first: each stop (`left`, a session that
   * took up another without stopping it) and each take-over by another session's resume.
   */
  holding: { at: string; kind: 'stopped' | 'left' | 'taken_over'; step: string | null; why: string }[]
  measures: ShownMeasure[]
  /** What the shown measures counted that no step of the workflow covers. */
  marks_no_step: ItemMark[]
  /**
   * The work item's labels as reported (issue #39): each label its workflow version lists, then any
   * other it reported, by name; `value` null for one not reported yet.
   */
  labels: { name: string; description: string; value: boolean | null }[]
  /** Drillmaster's label checks and the calls refused for labels not reported, oldest first. */
  label_records: ItemLabelRecord[]
  /** The tokens Agent and Drillmaster spent on it, read from Claude Code (issue #69). */
  tokens: ItemTokensView
  /** Round 31 (D22): the seconds a session held it, in all. */
  working_seconds: number
  /** Drillmaster judged its measures with a result; a judgement that failed is none (round 31, D22). */
  measures_judged: boolean
}

const MAX_CALL_TEXT_LENGTH = 110
const shortened = (text: string, max = MAX_CALL_TEXT_LENGTH) => (text.length > max ? `${text.slice(0, max - 1)}…` : text)
/** A traced tool's name as the page shows it: without its MCP prefix, and by its name now (an old name maps to its new one). */
const shownToolName = (tool: string) => currentToolName(tool.replace(/^mcp__.*?__/, ''))
/** The gate tool, by its name now or before 0.15. */
const GATE_TOOL_NAME = tracedToolPattern([GATE_TOOL])
const FINISHED_CALL_HOOKS = new Set(['PostToolUse', 'PostToolUseFailure'])

function whatCallDid(input: string | undefined, projectDir: string) {
  if (!input) return ''
  let callArguments: Record<string, unknown>
  try {
    callArguments = JSON.parse(input) as Record<string, unknown>
  } catch {
    return shortened(input)
  }
  const relativeToProject = (text: string) =>
    [projectDir, projectDir.replace(/\\/g, '/')].reduce((result, dir) => (dir ? result.split(`"${dir}"`).join('.').split(dir).join('.') : result), text).replace(/\.[\\/]/g, '')
  if (typeof callArguments.command === 'string') return shortened(relativeToProject(callArguments.command).replace(/^cd \. && /, ''))
  if (typeof callArguments.file_path === 'string') return relativeToProject(callArguments.file_path).replace(/\\/g, '/')
  if (typeof callArguments.kind === 'string' && typeof callArguments.text === 'string') return shortened(`${callArguments.kind}: ${callArguments.text}`)
  if (typeof callArguments.step === 'string') return `step ${callArguments.step.replace(/^step\s+/, '')}`
  // A take-up by its key and title, or by its id; before 0.15, by its issue.
  if (typeof callArguments.key === 'string') return typeof callArguments.title === 'string' ? `${callArguments.key}: ${callArguments.title}` : callArguments.key
  if (typeof callArguments.title === 'string') return callArguments.title
  if (typeof callArguments.work_item_id === 'string') return callArguments.work_item_id
  if (typeof callArguments.issue === 'string') return callArguments.issue
  return shortened(input)
}

export function workItemPageView(events: readonly DrillmasterEvent[], workItemId: string, at?: string): WorkItemPage | undefined {
  const eventsUntilAt = at ? events.filter((event) => event.at <= at) : events
  const state = foldState(eventsUntilAt)
  const item = state.workItems[workItemId]
  if (!item) return undefined
  const workflow = workflowOfWorkItem(state, item)
  const projectDir = eventsUntilAt.find((event) => event.type === 'project_initialized')?.dir ?? ''
  const itemEvents = eventsUntilAt.filter((event) => 'work_item_id' in event && event.work_item_id === workItemId)
  const labelValues = labelValuesOf(workflow, item.labels)
  const currentPosition = item.status === 'delivered' || item.stage === null ? null : firstApplyingPosition(workflow, item, labelValues)

  const { measures, marks } = marksOf(eventsUntilAt, state.workflow!, workItemId)
  const itemMark = ({ work_item_id: _workItemId, step_guid: _stepGuid, ...mark }: Mark): ItemMark => mark

  // A gate call is traced after the work item has moved on; the step it submitted is in its input. An
  // input cut short when it was traced is not JSON: that call is placed by where it was traced.
  const submittedStepRefByTraceId = new Map<string, string>()
  for (const event of itemEvents) {
    if (event.type !== 'work_trace' || !event.tool || !GATE_TOOL_NAME.test(event.tool) || !event.input) continue
    try {
      const submittedStepRef = (JSON.parse(event.input) as { step?: unknown }).step
      if (typeof submittedStepRef === 'string') submittedStepRefByTraceId.set(event.id, submittedStepRef.replace(/^step\s+/, '').trim())
    } catch {
      // placed by where it was traced
    }
  }
  const passedStepGuids = new Set(item.passed_step_guids)
  const skippedStepGuids = new Set(item.skipped_step_guids)
  const workingTime = workingTimeOf(eventsUntilAt, workItemId, state)
  const tokensOfItems = tokensByItem(eventsUntilAt)
  const stepTokens = stepTokensOf(eventsUntilAt, workItemId, workingTime.lastStep, tokensOfItems)

  const stages = workflow.stages.map((stage): WorkItemPageStage => {
    const steps = stage.steps.map((step): WorkItemPageStep => {
      const stepRef = `${stage.n}.${step.n}`
      // The built-in step 0.1 has no GUID: its events carry its stage and step, and no step_guid.
      const isBuiltIn = step.guid === ''
      const isAtStep = (event: { step_guid?: string; stage?: number | null; step?: number | null }) =>
        isBuiltIn ? !event.step_guid && event.stage === stage.n && event.step === step.n : event.step_guid === step.guid
      const verdicts = itemEvents.filter((event): event is GateVerdict => event.type === 'gate_verdict' && isAtStep(event))
      const skipDecision = itemEvents.find((event): event is StepSkipDecided => event.type === 'step_skip_decided' && isAtStep(event) && event.accepted)
      const submissions = itemEvents.filter((event): event is GateSubmitted => event.type === 'gate_submitted' && isAtStep(event))
      const lastSubmission = submissions.at(-1)
      const calls = itemEvents.filter(
        (event): event is WorkTrace => event.type === 'work_trace' && FINISHED_CALL_HOOKS.has(event.hook) && (submittedStepRefByTraceId.has(event.id) ? submittedStepRefByTraceId.get(event.id) === stepRef : isAtStep(event)),
      )
      // Where the work item stands now decides, not its history: moving back undoes passes and skips.
      // The built-in step is in neither list, having no GUID: its own verdicts and skips tell, and
      // an item that was already past it when it started (before 0.15) passed it.
      const skipped = isBuiltIn ? skipDecision !== undefined : skippedStepGuids.has(step.guid)
      const passed = isBuiltIn ? verdicts.some((verdict) => verdict.accepted) || (item.gates_done && !skipped) : passedStepGuids.has(step.guid)
      const isHere = currentPosition !== null && currentPosition.stage === stage.n && currentPosition.step === step.n
      // A step before where the item stands that it did not pass, it went past on its condition; the skip is recorded a moment later.
      const isBeforeCurrent = currentPosition !== null && currentPosition.stage !== null && currentPosition.step !== null && (stage.n < currentPosition.stage || (stage.n === currentPosition.stage && step.n < currentPosition.step))
      const passedOver = !skipped && !passed && isBeforeCurrent
      const conditionSkipWhy = step.if ? `only when ${conditionInWords(parseCondition(step.if))}; ${describeLabelsOf(parseCondition(step.if), labelValues)}` : ''
      const keptTraceIds = new Map(submissions.flatMap((submission) => submission.capture_traces ?? []).map((id) => [id, true]))
      return {
        n: step.n,
        guid: step.guid,
        name: step.name,
        gate: step.gate,
        if: step.if ?? null,
        when: step.if ? conditionInWords(parseCondition(step.if)) : null,
        alternative: alternativeOf(workflow, step.if),
        status: skipped || passedOver ? 'skipped' : isHere ? 'here' : passed ? 'passed' : 'ahead',
        happened: {
          skip: skipped && skipDecision ? { by: skipDecision.by, why: skipDecision.by === 'condition' ? conditionSkipWhy : skipDecision.why } : skipped || passedOver ? { by: 'condition', why: conditionSkipWhy } : null,
          verdicts: verdicts.map((verdict) => ({ at: verdict.at, by: verdict.by, accepted: verdict.accepted, why: verdict.why })),
          reports: itemEvents.filter((event): event is WorkReported => event.type === 'work_reported' && isAtStep(event)).map((report) => ({ kind: report.kind, text: report.text, artifacts: report.artifacts ?? [] })),
          submitted: lastSubmission?.text ?? null,
          submitted_artifacts: lastSubmission?.artifacts ?? [],
          waiting_for: isHere && item.pending_gate && item.pending_gate.stage === stage.n && item.pending_gate.step === step.n ? item.pending_gate.gate : null,
        },
        evidence: {
          self_check: (lastSubmission?.self_check ?? []).map((check) => ({ rule: check.rule, accepted: check.accepted, evidence: check.evidence })),
          kept_output: itemEvents
            .filter((event): event is WorkTrace => event.type === 'work_trace' && keptTraceIds.has(event.id))
            .flatMap((trace) => (trace.captures ?? []).map((capture) => ({ tool: shownToolName(trace.tool ?? ''), name: capture.name, lines: [...new Set(capture.lines)] }))),
        },
        calls: calls.map((call) => ({ at: call.at, tool: shownToolName(call.tool ?? ''), did: whatCallDid(call.input, projectDir), failed: call.error === true || call.hook === 'PostToolUseFailure', session: call.session_id })),
        marks: marks.filter((mark) => mark.step_guid === step.guid).map(itemMark),
        working_seconds: secondsOfStep(workingTime, stage.n, step),
        ...tokensOfSteps(stepTokens, [keyOfWorkflowStep(stage.n, step)]),
      }
    })
    return {
      n: stage.n,
      guid: stage.guid,
      name: stage.name,
      steps,
      working_seconds: steps.reduce((sum, step) => sum + step.working_seconds, 0),
      ...tokensOfSteps(stepTokens, stage.steps.map((step) => keyOfWorkflowStep(stage.n, step))),
    }
  })
  const stepGuidsOnRoute = new Set(stages.flatMap((stage) => stage.steps.map((step) => step.guid)))

  const delivery = item.status === 'abandoned' ? undefined : itemEvents.find((event): event is WorkItemDelivered => event.type === 'work_item_delivered')
  const postMortems = itemEvents.flatMap((event) => (event.type === 'post_mortem_written' && event.author === 'agent' ? [{ author: event.author, keep: event.keep.map((feedback) => feedback.text), change: event.change.map((feedback) => feedback.text) }] : []))
  return {
    at: at ?? eventsUntilAt.at(-1)?.at ?? '',
    work_item_id: workItemId,
    issue: item.issue,
    key: item.key,
    title: item.title,
    kind: labelsOfItem(state, item),
    description: item.description,
    status: item.status,
    workflow_version: item.workflow_version,
    stages,
    delivered: delivery
      ? {
          at: delivery.at,
          summary: delivery.summary ?? null,
          artifacts: delivery.artifacts ?? [],
          added_steps: itemEvents.flatMap((event) => (event.type === 'work_reported' && event.kind === 'added_step' ? [{ at: event.at, text: event.text, why: event.why ?? '' }] : [])),
          post_mortems: postMortems,
        }
      : null,
    abandoned: item.abandoned
      ? { at: item.abandoned.at, why: item.abandoned.why, quote: item.abandoned.quote, step: item.abandoned.stage === null ? null : `${item.abandoned.stage}.${item.abandoned.step}`, post_mortems: postMortems }
      : null,
    stopped: item.status === 'active' && item.stopped ? { at: item.stopped.at, why: item.stopped.why, step: stepOf(item.stopped), implicit: item.stopped.implicit !== null } : null,
    holding: holdingOfItem(eventsUntilAt, workItemId),
    measures,
    marks_no_step: marks.filter((mark) => mark.step_guid == null || !stepGuidsOnRoute.has(mark.step_guid)).map(itemMark),
    labels: labelDictionaryOf(state, item, workflow),
    label_records: labelRecordsOf(eventsUntilAt, workItemId).map((record): ItemLabelRecord => {
      const common = { at: record.at, at_start: !record.work_item_id, step: record.stage === null ? null : `${record.stage}.${record.step}` }
      const nameOf = (label: { guid: string; name: string }) => labelNameOf(state, item, label.guid, label.name)
      return record.type === 'labels_checked'
        ? { type: record.type, ...common, labels: record.labels.map((label) => ({ name: nameOf(label), value: label.value })), accepted: record.accepted, why: record.why, error: record.error ?? null }
        : { type: record.type, ...common, labels: record.labels.map((label) => ({ name: nameOf(label) })), needed_by: { kind: record.needed_by.kind, name: record.needed_by.name } }
    }),
    tokens: itemTokensView(eventsUntilAt, workItemId, tokensOfItems),
    working_seconds: workingTime.seconds,
    measures_judged: measureJudgementEventsOf(eventsUntilAt).some((event) => event.work_item_id === workItemId),
  }
}

/** One entry of `workItemStepsOf`: a stage, then each step of it the item went through. */
export type WorkStepEntry = ({ stage: string } | { step: string }) & { name: string; working_seconds: number; tokens: number | null; cost: number | null }

/**
 * A work item's working time, and its time, tokens and cost per stage and step, for Agent in
 * work_item_status (round 31, D23): each step of its workflow version it went through (was at, or
 * spent time or tokens on), in route order, each after its stage, whose figures are its steps' summed.
 */
export function workItemStepsOf(events: readonly DrillmasterEvent[], workItemId: string): { working_seconds: number; steps: WorkStepEntry[] } | undefined {
  const state = foldState(events)
  const item = state.workItems[workItemId]
  if (!item) return undefined
  const workingTime = workingTimeOf(events, workItemId, state)
  const stepTokens = stepTokensOf(events, workItemId, workingTime.lastStep)
  const wasAt = new Set(item.positions.map(stepKeyOf))
  const steps = workflowOfWorkItem(state, item).stages.flatMap((stage): WorkStepEntry[] => {
    const throughSteps = stage.steps.filter((step) => {
      const key = keyOfWorkflowStep(stage.n, step)
      return wasAt.has(key) || workingTime.bySteps.has(key) || stepTokens.buckets?.has(key)
    })
    if (!throughSteps.length) return []
    const keys = throughSteps.map((step) => keyOfWorkflowStep(stage.n, step))
    return [
      { stage: String(stage.n), name: stage.name, working_seconds: keys.reduce((sum, key) => sum + (workingTime.bySteps.get(key) ?? 0), 0), ...tokensOfSteps(stepTokens, keys) },
      ...throughSteps.map((step) => ({ step: `${stage.n}.${step.n}`, name: step.name, working_seconds: secondsOfStep(workingTime, stage.n, step), ...tokensOfSteps(stepTokens, [keyOfWorkflowStep(stage.n, step)]) })),
    ]
  })
  return { working_seconds: workingTime.seconds, steps }
}

const stepOf = (at: { stage: number | null; step: number | null }) => (at.stage === null ? null : `${at.stage}.${at.step}`)

/** The stops and take-overs of a work item, oldest first; a take-over is placed where the item stood. */
function holdingOfItem(events: readonly DrillmasterEvent[], workItemId: string): WorkItemPage['holding'] {
  const holding: WorkItemPage['holding'] = []
  for (const [index, event] of events.entries()) {
    if (!('work_item_id' in event) || event.work_item_id !== workItemId) continue
    if (event.type === 'work_item_stopped') holding.push({ at: event.at, kind: event.implicit ? 'left' : 'stopped', step: stepOf(event), why: event.why })
    if (event.type === 'work_item_resumed' && event.took_over_from) {
      const item = foldState(events.slice(0, index + 1)).workItems[workItemId]!
      holding.push({ at: event.at, kind: 'taken_over', step: stepOf(item), why: '' })
    }
  }
  return holding
}

const SUMMARY_LENGTH = 90
/** The first line of a description, shortened, as the list of work items shows it. */
export const oneLineSummaryOf = (description: string) =>
  shortened(
    description
      .split(/(?<=\.)\s|\n/)[0]!
      .replace(/^\w+:\s*/, '')
      .replace(/\.$/, ''),
    SUMMARY_LENGTH,
  )

export function workItemsListView(events: readonly DrillmasterEvent[], at?: string) {
  const eventsUntilAt = at ? events.filter((event) => event.at <= at) : events
  const state = foldState(eventsUntilAt)
  const { measures, marks } = state.workflow ? marksOf(eventsUntilAt, state.workflow) : { measures: [], marks: [] }
  const marksByItemId = new Map<string, Mark[]>()
  for (const mark of marks) marksByItemId.set(mark.work_item_id, [...(marksByItemId.get(mark.work_item_id) ?? []), mark])
  const items = Object.values(state.workItems)
    .sort((a, b) => b.started_at.localeCompare(a.started_at))
    .map((item) => {
      const workflow = workflowOfWorkItem(state, item)
      const currentPosition = item.status === 'delivered' || item.stage === null ? null : firstApplyingPosition(workflow, item, labelValuesOf(workflow, item.labels))
      const currentStep = currentPosition?.stage != null && currentPosition.step != null ? workflow.stages.find((stage) => stage.n === currentPosition.stage)?.steps.find((candidate) => candidate.n === currentPosition.step) : undefined
      return {
        work_item_id: item.work_item_id,
        issue: item.issue,
        key: item.key,
        title: item.title,
        kind: labelsOfItem(state, item),
        summary: item.abandoned ? shortened(item.abandoned.why, SUMMARY_LENGTH) : oneLineSummaryOf(item.description),
        status: item.status,
        started_at: item.started_at,
        at_step: currentStep ? currentStep.name : null,
        /** Where an open item's work was stopped (issue #54), until it is resumed. */
        stopped_at: item.status === 'active' && item.stopped ? (stepOf(item) ?? 'delivery') : null,
        marks: countsByMeasure(measures, marksByItemId.get(item.work_item_id) ?? []),
      }
    })
  // The project's running total (issue #69), on the page's header.
  return { measures, items, tokens: projectTokens(eventsUntilAt) }
}
export type WorkItemsList = ReturnType<typeof workItemsListView>

/** The labels reported true for a work item, as its page shows them: "bug, ui". */
function labelsOfItem(state: ProjectState, item: WorkItemState) {
  const applying = namedLabelsOf(state, item).filter((label) => label.value).map((label) => label.name)
  return applying.length ? applying.join(', ') : null
}

/** Every label of the work item's version with what it reported, then the labels it reported that its version doesn't list. */
function labelDictionaryOf(state: ProjectState, item: WorkItemState, workflow: WorkflowDocument): WorkItemPage['labels'] {
  const reported = namedLabelsOf(state, item)
  const listed = workflow.labels.map((label) => {
    const report = reported.find((candidate) => candidate.guid === label.guid)
    return { name: report?.name ?? label.name, description: label.description, value: report?.value ?? null }
  })
  const others = reported
    .filter((report) => !workflow.labels.some((label) => label.guid === report.guid))
    .map((report) => ({ name: report.name, description: state.workflow?.labels.find((label) => label.guid === report.guid)?.description ?? '', value: report.value }))
  return [...listed, ...others]
}
