import { conditionInWords, labelsOf, parseCondition } from './conditions.js'
import type { DrillmasterEvent } from './events.js'
import { marksOf, type Mark, type ShownMeasure } from './marks.js'
import { stepGuidAt } from './refs.js'
import { z } from 'zod'
import { pendingOwnerQuestions } from './questions.js'
import { levelOfOps, WorkflowOp } from './retro.js'
import { applyStagedChanges, handInVersion, stagedAskEffect } from './stage.js'
import { findVersion, foldState, type ProjectState } from './state.js'
import { stepUnchanged } from './updates.js'
import { BUILT_IN_STEP, firstApplyingPosition, labelValuesOf, workflowOfWorkItem } from './work.js'
import { findRule, type ToolCapture, type WorkflowDocument, type WorkStage, type WorkStep } from './workflow.js'

export interface WorkItemRef {
  work_item_id: string
  issue: string
  /** An open work item whose work was stopped (issue #54): it stays at its step, marked so. */
  stopped?: true
}

/** How often a shown measure happened in one place, and on which work items. */
export interface MarkCount {
  measure: string
  count: number
  items: WorkItemRef[]
}

/** What a step asks: the work, how it is checked, and what it sets. */
export interface StepProcess {
  instruction: string
  gate: WorkStep['gate']
  report: string[]
  skippable: WorkStep['skippable'] | null
  update: WorkStep['update'] | null
  when: string | null
  /** The labels its stage's and its own `if` name, which tell whether it applies. */
  labels: { name: string; description: string }[]
  /** Its rules in full. */
  rules: { ref: string; policy: string; id: string; rule: string; verified_by: string }[]
}

export interface WorkflowPageStep {
  n: number
  guid: string
  name: string
  gate: WorkStep['gate']
  if: string | null
  when: string | null
  alternative: { input: string; value: string } | null
  here_now: WorkItemRef[]
  /** Subset of `here_now` with no reports or gate activity in this stage yet (just arrived / waiting to start). */
  waiting_here: WorkItemRef[]
  /** The shown measures that happened where this step should have caught them. */
  marks: MarkCount[]
  reviews: { passed: number; sent_back: number }
  process: StepProcess
}

/** A step of the workflow after the staged change, marked by how the staged change made it. */
export interface AfterStep extends Omit<WorkflowPageStep, 'here_now' | 'waiting_here' | 'marks' | 'reviews'> {
  mark: 'new' | 'changed' | 'moved' | null
  /** Where a moved or changed step was, as a step number. */
  was_at: string | null
  /** A changed step's process as it is now. */
  was: (StepProcess & { name: string }) | null
}

export interface WorkflowPageMeasure {
  name: string
  short: string
  color: string
  definition: string
  show: boolean
}

export interface AfterMeasure extends WorkflowPageMeasure {
  mark: 'new' | 'changed' | null
  was: WorkflowPageMeasure | null
}

export interface AfterStage {
  n: number
  guid: string
  name: string
  purpose: string
  if: string | null
  when: string | null
  mark: 'new' | 'changed' | null
  /** A changed stage's own fields as they are now. */
  was: { name: string; purpose: string; when: string | null } | null
  steps: AfterStep[]
  /** The steps the staged change takes out of this stage, as they are now. */
  removed: { ref: string; name: string }[]
}

/** A stage the staged change takes out, as it is now, with its steps. */
export interface RemovedStage {
  n: number
  name: string
  steps: { ref: string; name: string }[]
}

/** The staged change, as the band at the top of the page names it. */
export interface StagedBand {
  base_version: string
  after_version: string | null
  level: string | null
  does_not_apply: string | null
  workflow_moved: { from: string; to: string } | null
  changes: { n: number; change: string; purpose: string; open_items: 'redo' | 'go_through'; level: string }[]
  /** version: the workflow version Owner approves the hand-in by naming (issue #64); null when it can't be told. */
  hand_in: { n: number; version: string | null; review: string; decided: 'approved' | 'declined' | null; waiting_for_owner: boolean } | null
  /** What Owner expects from the version, or what to watch (issue #66). */
  note: string | null
}

/** Agent's question that waits for Owner: an edit Agent wanted to stage, which Owner's yes stages. */
export interface AskedBand {
  ask: string
  /** The call Agent made: a patch of one change is stored as an amend was (issue #39). */
  edit: 'add' | 'patch' | 'remove'
  change: string | null
  purpose: string | null
  /** What it would do to the workflow, in words; does_not_apply when it doesn't apply. */
  does: string[]
  does_not_apply: string | null
  asked_at: string
}

export interface WorkflowPageStage {
  n: number
  guid: string
  name: string
  purpose: string
  if: string | null
  when: string | null
  here_now: WorkItemRef[]
  /** Subset of `here_now` with no reports or gate activity in this stage yet (just arrived / waiting to start). */
  waiting_here: WorkItemRef[]
  /** The shown measures that happened where a step of this stage should have caught them. */
  marks: MarkCount[]
  steps: WorkflowPageStep[]
}

export interface WorkflowPagePolicyRule {
  guid: string
  id: string
  ref: string
  rule: string
  verified_by: string
  steps: { ref: string; step_guid: string; stage_n: number; step_n: number; stage_name: string; step_name: string }[]
}

export interface WorkflowPagePolicy {
  guid: string
  name: string
  rules: WorkflowPagePolicyRule[]
}

export interface WorkflowPage {
  at: string
  workflow_version: string
  stages: WorkflowPageStage[]
  policies: WorkflowPagePolicy[]
  delivered: number
  /** Work items Owner had abandoned (issue #44): closed early, at no step. */
  abandoned: number
  waiting_to_deliver: WorkItemRef[]
  /** Open work items at the built-in step 0.1 "do the work", which a workflow with no stages yet gives them. */
  at_built_in_step: WorkItemRef[]
  measures: ShownMeasure[]
  /** Every measure the workflow defines (shown and hidden), for the Process page. */
  workflow_measures: WorkflowPageMeasure[]
  /** The shown measures that happened where no step covers them. */
  no_step: MarkCount[]
  tool_captures: Pick<ToolCapture, 'name' | 'command' | 'keep'>[]
  /** The project's own key format, which a new work item's key must match (issue #39); null: the built-in formats. */
  key_pattern: string | null
  /** The staged change, when something is staged. */
  staged: StagedBand | null
  /** Agent's question that waits for Owner, also when nothing is staged. */
  asked: AskedBand | null
  /** The workflow after the staged change, marked; null when nothing is staged or it doesn't apply. */
  after: {
    workflow_version: string
    stages: AfterStage[]
    policies: WorkflowPagePolicy[]
    workflow_measures: AfterMeasure[]
    removed_measures: WorkflowPageMeasure[]
    removed_stages: RemovedStage[]
    tool_captures: Pick<ToolCapture, 'name' | 'command' | 'keep'>[]
    key_pattern: string | null
  } | null
}

function processOf(workflow: WorkflowDocument, stage: WorkStage, step: WorkStep): StepProcess {
  return {
    instruction: step.instruction,
    gate: step.gate,
    report: step.report,
    skippable: step.skippable ?? null,
    update: step.update ?? null,
    when: conditionTextInWords(step.if),
    labels: [...new Set([stage.if, step.if].flatMap((condition) => (condition ? labelsOf(parseCondition(condition)) : [])))].map((name) => ({ name, description: workflow.labels.find((label) => label.name === name)?.description ?? '' })),
    rules: step.rules.map((ref) => {
      const rule = findRule(workflow, ref)
      return rule ? { ref, policy: rule.policy, id: rule.id, rule: rule.rule, verified_by: rule.verified_by } : { ref, policy: ref.split(' ')[0] ?? ref, id: ref.split(' ')[1] ?? '', rule: '(no such rule)', verified_by: '' }
    }),
  }
}

const capturesOf = (workflow: WorkflowDocument) => workflow.tool_captures.map(({ name, command, keep }) => ({ name, command, keep }))

const workflowMeasuresOf = (workflow: WorkflowDocument): WorkflowPageMeasure[] =>
  workflow.measures.map(({ name, short, color, definition, show }) => ({ name, short, color, definition, show }))

function policiesOf(workflow: WorkflowDocument): WorkflowPagePolicy[] {
  const stepsByRuleRef = new Map<string, WorkflowPagePolicyRule['steps']>()
  for (const stage of workflow.stages) {
    for (const step of stage.steps) {
      const entry = { ref: `${stage.n}.${step.n}`, step_guid: step.guid, stage_n: stage.n, step_n: step.n, stage_name: stage.name, step_name: step.name }
      for (const ref of step.rules) {
        const list = stepsByRuleRef.get(ref) ?? []
        list.push(entry)
        stepsByRuleRef.set(ref, list)
      }
    }
  }
  return workflow.policies.map((policy) => ({
    guid: policy.guid,
    name: policy.name,
    rules: policy.rules.map((rule) => {
      const ref = `${policy.name} ${rule.id}`
      return {
        guid: rule.guid,
        id: rule.id,
        ref,
        rule: rule.rule,
        verified_by: rule.verified_by,
        steps: stepsByRuleRef.get(ref) ?? [],
      }
    }),
  }))
}

function stepsOf(workflow: WorkflowDocument) {
  return workflow.stages.flatMap((stage) => stage.steps.map((step) => ({ stage, step, ref: `${stage.n}.${step.n}` })))
}

/** The workflow after the staged change, each stage, step and measure marked against the workflow it is staged on. */
function afterView(base: WorkflowDocument, after: WorkflowDocument): NonNullable<WorkflowPage['after']> {
  const before = stepsOf(base)
  const afterSteps = new Set(stepsOf(after).map(({ step }) => step.guid))
  const baseMeasures = workflowMeasuresOf(base)
  const afterMeasures = workflowMeasuresOf(after)
  const afterMeasureNames = new Set(afterMeasures.map((measure) => measure.name))
  return {
    workflow_version: after.version,
    policies: policiesOf(after),
    workflow_measures: afterMeasures.map((measure): AfterMeasure => {
      const earlier = baseMeasures.find((candidate) => candidate.name === measure.name)
      if (!earlier) return { ...measure, mark: 'new', was: null }
      const changed =
        earlier.short !== measure.short ||
        earlier.color !== measure.color ||
        earlier.definition !== measure.definition ||
        earlier.show !== measure.show
      return { ...measure, mark: changed ? 'changed' : null, was: changed ? earlier : null }
    }),
    removed_measures: baseMeasures.filter((measure) => !afterMeasureNames.has(measure.name)),
    tool_captures: capturesOf(after),
    key_pattern: after.key_pattern ?? null,
    removed_stages: base.stages
      .filter((stage) => !after.stages.some((candidate) => candidate.guid === stage.guid))
      .map((stage) => ({ n: stage.n, name: stage.name, steps: stage.steps.map((step) => ({ ref: `${stage.n}.${step.n}`, name: step.name })) })),
    stages: after.stages.map((stage) => {
      const earlierStage = base.stages.find((candidate) => candidate.guid === stage.guid)
      const stageMark = !earlierStage ? 'new' : earlierStage.name !== stage.name || earlierStage.purpose !== stage.purpose || earlierStage.if !== stage.if ? 'changed' : null
      return {
        n: stage.n,
        guid: stage.guid,
        name: stage.name,
        purpose: stage.purpose,
        if: stage.if ?? null,
        when: conditionTextInWords(stage.if),
        mark: stageMark,
        was: stageMark === 'changed' && earlierStage ? { name: earlierStage.name, purpose: earlierStage.purpose, when: conditionTextInWords(earlierStage.if) } : null,
        removed: earlierStage ? earlierStage.steps.filter((step) => !afterSteps.has(step.guid)).map((step) => ({ ref: `${earlierStage.n}.${step.n}`, name: step.name })) : [],
        steps: stage.steps.map((step): AfterStep => {
          const earlier = before.find((candidate) => candidate.step.guid === step.guid)
          const ref = `${stage.n}.${step.n}`
          const changed = earlier !== undefined && !stepUnchanged(base, after, step.guid)
          return {
            n: step.n,
            guid: step.guid,
            name: step.name,
            gate: step.gate,
            if: step.if ?? null,
            when: conditionTextInWords(step.if),
            alternative: alternativeOf(after, step.if),
            process: processOf(after, stage, step),
            mark: !earlier ? 'new' : changed ? 'changed' : earlier.ref !== ref ? 'moved' : null,
            was_at: earlier && earlier.ref !== ref ? earlier.ref : null,
            was: changed ? { name: earlier.step.name, ...processOf(base, earlier.stage, earlier.step) } : null,
          }
        }),
      }
    }),
  }
}

/** The band and the after view of the staged change, if something is staged. */
function stagedViews(state: ProjectState): Pick<WorkflowPage, 'staged' | 'after'> {
  const staged = state.staged
  const workflow = state.workflow
  if (!staged || !workflow) return { staged: null, after: null }
  const base = findVersion(state, staged.base_version) ?? workflow
  let applied: ReturnType<typeof applyStagedChanges> | undefined
  let problem: string | null = null
  try {
    applied = applyStagedChanges(base, staged.changes)
  } catch (error) {
    problem = (error as Error).message
  }
  const handIn = staged.hand_in
  const waiting = pendingOwnerQuestions(state).some((question) => question.kind === 'staged_change')
  return {
    staged: {
      base_version: staged.base_version,
      after_version: applied?.workflow.version ?? null,
      level: applied?.level ?? null,
      does_not_apply: problem,
      workflow_moved: staged.base_version !== workflow.version ? { from: staged.base_version, to: workflow.version } : null,
      changes: staged.changes.map((change, index) => ({
        n: index + 1,
        change: change.change,
        purpose: change.purpose,
        open_items: change.open_items,
        level: (() => {
          const ops = z.array(WorkflowOp).safeParse(change.ops)
          return ops.success ? levelOfOps(ops.data) : '?'
        })(),
      })),
      hand_in: handIn
        ? { n: handIn.n, version: handInVersion(state) ?? null, review: handIn.review, decided: handIn.decided, waiting_for_owner: waiting }
        : null,
      note: staged.note ?? null,
    },
    after: applied ? afterView(base, applied.workflow) : null,
  }
}

/**
 * A step that is one of several alternatives: its condition is one label, or not one. Alternatives
 * of the same input before labels (`build` and `not build`, `bug` and `feature`) share `input`.
 */
export function alternativeOf(workflow: WorkflowDocument, condition: string | undefined): WorkflowPageStep['alternative'] {
  if (!condition) return null
  const parsed = parseCondition(condition)
  const name = parsed.kind === 'label' ? parsed.name : parsed.kind === 'not' && parsed.operand.kind === 'label' ? parsed.operand.name : undefined
  if (name === undefined) return null
  const label = workflow.labels.find((candidate) => candidate.name === name)
  return { input: label?.from_input?.name ?? name, value: conditionInWords(parsed) }
}

const conditionTextInWords = (condition: string | undefined) => (condition ? conditionInWords(parseCondition(condition)) : null)

export function workflowPageView(events: readonly DrillmasterEvent[], at?: string): WorkflowPage | undefined {
  const eventsUntilAt = at ? events.filter((event) => event.at <= at) : events
  const state = foldState(eventsUntilAt)
  const workflow = state.workflow
  if (!workflow) return undefined

  const stages: WorkflowPageStage[] = workflow.stages.map((stage) => ({
    n: stage.n,
    guid: stage.guid,
    name: stage.name,
    purpose: stage.purpose,
    if: stage.if ?? null,
    when: conditionTextInWords(stage.if),
    here_now: [],
    waiting_here: [],
    marks: [],
    steps: stage.steps.map((step) => ({
      n: step.n,
      guid: step.guid,
      name: step.name,
      gate: step.gate,
      if: step.if ?? null,
      when: conditionTextInWords(step.if),
      alternative: alternativeOf(workflow, step.if),
      here_now: [],
      waiting_here: [],
      marks: [],
      reviews: { passed: 0, sent_back: 0 },
      process: processOf(workflow, stage, step),
    })),
  }))
  const stepByGuid = new Map(stages.flatMap((stage) => stage.steps.map((step) => [step.guid, { stage, step }] as const)))
  const stageByNumber = new Map(stages.map((stage) => [stage.n, stage]))
  // A guid places a step across workflow versions; a stage number is the fallback when a step is gone.
  const stageOfStep = (stepGuid: string | null | undefined, stageNumber: number | null) =>
    (stepGuid ? stepByGuid.get(stepGuid)?.stage : undefined) ?? (stageNumber !== null ? stageByNumber.get(stageNumber) : undefined)

  // Track which items have delivered at least one report or gate event in a given stage/step.
  const progressByItem = new Map<string, { stepGuids: Set<string>; stages: Set<number> }>()
  for (const event of eventsUntilAt) {
    if (event.type !== 'work_reported' && event.type !== 'gate_submitted' && event.type !== 'gate_verdict') continue
    if (event.type === 'work_reported' && event.kind === 'added_step') continue
    let entry = progressByItem.get(event.work_item_id)
    if (!entry) progressByItem.set(event.work_item_id, (entry = { stepGuids: new Set(), stages: new Set() }))
    if (event.step_guid) entry.stepGuids.add(event.step_guid)
    if (event.stage !== null) entry.stages.add(event.stage)
  }

  const waitingToDeliver: WorkItemRef[] = []
  const atBuiltInStep: WorkItemRef[] = []
  let deliveredCount = 0
  let abandonedCount = 0
  for (const item of Object.values(state.workItems)) {
    if (item.status === 'delivered') {
      deliveredCount++
      continue
    }
    if (item.status === 'abandoned') {
      abandonedCount++
      continue
    }
    const itemRef: WorkItemRef = { work_item_id: item.work_item_id, issue: item.issue, ...(item.stopped ? { stopped: true as const } : {}) }
    const itemWorkflow = workflowOfWorkItem(state, item)
    // The skip of a step whose condition the item doesn't meet is recorded just after the verdict that leads to it.
    const currentPosition = item.stage === null ? item : firstApplyingPosition(itemWorkflow, item, labelValuesOf(itemWorkflow, item.labels))
    if (currentPosition.stage === null || currentPosition.step === null) {
      waitingToDeliver.push(itemRef)
      continue
    }
    if (currentPosition.stage === BUILT_IN_STEP.stage) {
      atBuiltInStep.push(itemRef)
      continue
    }
    const stepGuid = stepGuidAt(itemWorkflow, currentPosition.stage, currentPosition.step)
    const stepOnPage = stepGuid ? stepByGuid.get(stepGuid) : undefined
    const targetStage = stepOnPage?.stage ?? stageOfStep(null, currentPosition.stage)
    const itemStage = itemWorkflow.stages.find((stage) => stage.n === currentPosition.stage)
    const stageStepGuids = new Set<string>([
      ...(itemStage?.steps.map((step) => step.guid) ?? []),
      ...(targetStage?.steps.map((step) => step.guid) ?? []),
    ])
    const progress = progressByItem.get(item.work_item_id)
    const hasStageProgress =
      item.passed_step_guids.some((guid) => stageStepGuids.has(guid)) ||
      item.pending_gate?.stage === currentPosition.stage ||
      (progress !== undefined && ([...stageStepGuids].some((guid) => progress.stepGuids.has(guid)) || progress.stages.has(currentPosition.stage)))

    if (stepOnPage) {
      stepOnPage.step.here_now.push(itemRef)
      if (!hasStageProgress) stepOnPage.step.waiting_here.push(itemRef)
    }
    if (targetStage) {
      targetStage.here_now.push(itemRef)
      if (!hasStageProgress) targetStage.waiting_here.push(itemRef)
    }
  }

  const workItemRefOf = (workItemId: string): WorkItemRef => ({ work_item_id: workItemId, issue: state.workItems[workItemId]?.issue ?? workItemId })
  const addMark = (counts: MarkCount[], mark: Mark) => {
    let count = counts.find((candidate) => candidate.measure === mark.measure)
    if (!count) counts.push((count = { measure: mark.measure, count: 0, items: [] }))
    count.count++
    if (!count.items.some((item) => item.work_item_id === mark.work_item_id)) count.items.push(workItemRefOf(mark.work_item_id))
  }
  for (const event of eventsUntilAt) {
    if (event.type !== 'gate_verdict' || event.by !== 'drillmaster') continue
    const stepOnPage = event.step_guid ? stepByGuid.get(event.step_guid) : undefined
    if (stepOnPage) stepOnPage.step.reviews[event.accepted ? 'passed' : 'sent_back']++
  }
  const { measures, marks } = marksOf(eventsUntilAt, workflow)
  const noStep: MarkCount[] = []
  for (const mark of marks) {
    const target = mark.step_guid ? stepByGuid.get(mark.step_guid) : undefined
    if (target) {
      addMark(target.stage.marks, mark)
      addMark(target.step.marks, mark)
    } else {
      addMark(noStep, mark)
    }
  }
  const inKeyOrder = (counts: MarkCount[]) => counts.sort((a, b) => measures.findIndex((measure) => measure.name === a.measure) - measures.findIndex((measure) => measure.name === b.measure))
  for (const stage of stages) {
    inKeyOrder(stage.marks)
    for (const step of stage.steps) inKeyOrder(step.marks)
  }

  return {
    at: at ?? eventsUntilAt.at(-1)?.at ?? '',
    workflow_version: workflow.version,
    stages,
    policies: policiesOf(workflow),
    delivered: deliveredCount,
    abandoned: abandonedCount,
    waiting_to_deliver: waitingToDeliver,
    at_built_in_step: atBuiltInStep,
    measures,
    workflow_measures: workflowMeasuresOf(workflow),
    no_step: inKeyOrder(noStep),
    tool_captures: capturesOf(workflow),
    key_pattern: workflow.key_pattern ?? null,
    ...stagedViews(state),
    asked: askedBand(state),
  }
}

function askedBand(state: ProjectState): AskedBand | null {
  const ask = state.stageAsk
  if (!ask) return null
  const does = stagedAskEffect(state)
  const named = ask.staging.n ? state.staged?.changes[ask.staging.n - 1]?.change : undefined
  return {
    ask: ask.ask,
    edit: ask.staging.action === 'amend' ? 'patch' : ask.staging.action,
    change: ask.staging.change ?? named ?? null,
    purpose: ask.staging.purpose ?? null,
    does: Array.isArray(does) ? does : [],
    does_not_apply: Array.isArray(does) ? null : does.error,
    asked_at: ask.at,
  }
}
