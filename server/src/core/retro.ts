import { z } from 'zod'
import type { DrillmasterEvent, MeasureJudgement, RetrospectiveRan } from './events.js'
import { eventLine, MEASURED_ANSWER_EXAMPLE, measuresToJudge, readMeasuredAnswer } from './judgedMeasures.js'
import { BASELINE_WINDOW, currentMeasureName, measureDeliveredItems } from './measures.js'
import { ownerKeyCandidatesOf, type OwnerKeyCandidate } from './ownerInputs.js'
import { extractFirstJsonObject, InvalidAnswer, labelRecordsOf } from './review.js'
import { InvalidReference, newGuid, parseRef, resolveRef, type RefKind } from './refs.js'
import { scoreboardLines, scoreboardOf } from './scoreboards.js'
import { namedLabelsOf, type ProjectState, type RetroState, type StagedState, type WorkItemState } from './state.js'
import { bumpVersion, GateKind, JudgedMeasure, PolicyRule, ToolCapture, SkipDecider, UpdateLevel, WorkflowDocument, workflowForReading, WorkItemLabel, type VersionLevel } from './workflow.js'
import { conditionText, labelsOf, parseCondition, renameLabel } from './conditions.js'
import { isOldCondition, labelConditionOf, labelsOfInputs } from './labels.js'

export const STAGE_REVIEW_KIND = 'stage_review'
/** Drillmaster's one call on a delivered work item, which judges the measures only (issue #66). */
export const MEASURES_REVIEW_KIND = 'measures'
const MAX_EVENTS_IN_MEASURES_PROMPT = 200
const MAX_ANSWER_IN_ERROR = 300

const StepInput = z
  .object({
    name: z.string().min(1),
    instruction: z.string().min(1),
    gate: GateKind,
    rules: z.array(z.string()),
    report: z.array(z.string()),
    skippable: SkipDecider.optional(),
    update: UpdateLevel.optional(),
    if: z.string().min(1).optional(),
  })
  .strict()
const RuleInput = PolicyRule.omit({ guid: true }).strict()
const NewLabel = WorkItemLabel.omit({ guid: true, from_input: true }).strict()
/** An input as the ops before labels added it (issue #39): kept so staged changes from then still apply. */
const OldInputOption = z.object({ value: z.string().min(1), description: z.string().min(1) })
const OldInput = z.object({ name: z.string().min(1), options: z.array(OldInputOption).min(2), set_at: z.string().min(1).optional(), by: z.string().optional(), instruction: z.string().min(1) }).strict()
const NewToolCapture = ToolCapture.omit({ guid: true }).strict()
/** An `if` to set, or "" to remove it. */
const ChangedCondition = z.string()

const StageRef = z.union([z.string().min(1), z.number().int().nonnegative()]).transform(String)
const Ref = z.string().min(1)

/**
 * Operations written before references (positions as numbers, rules and metrics by other keys), and
 * before metrics were called work item inputs.
 */
function upgradeLegacyOp(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return raw
  const op = { ...(raw as Record<string, any>) }
  const asInput = (metric: Record<string, any>) => {
    const { categories, at_step: atStep, ...input } = metric
    return { ...input, ...(categories ? { options: categories } : {}), ...(atStep ? { set_at: atStep } : {}) }
  }
  const position = (at: { stage: number; step: number }) => `${at.stage}.${at.step}`
  switch (op.op) {
    case 'add_step':
      if (typeof op.after === 'number') op.after = op.after === 0 ? '0' : `${op.stage}.${op.after}`
      break
    case 'change_step':
    case 'remove_step':
      if (typeof op.stage === 'number' && typeof op.step === 'number') {
        op.step = position(op as { stage: number; step: number })
        delete op.stage
      }
      break
    case 'change_rule':
      if ('ref' in op) {
        if (op.rule !== undefined) op.text = op.rule
        op.rule = op.ref
        delete op.ref
      }
      break
    case 'remove_rule':
      if ('ref' in op) {
        op.rule = op.ref
        delete op.ref
      }
      break
    case 'set_objective':
      if (Array.isArray(op.measures)) op.measures = op.measures.map(currentMeasureName)
      break
    case 'add_metric': {
      const { at, ...metric } = op.metric ?? {}
      return { op: 'add_input', input: asInput(at ? { ...metric, at_step: position(at) } : metric) }
    }
    case 'change_metric':
    case 'remove_metric': {
      const { op: legacyOp, name, metric, at, ...changes } = op
      return { op: legacyOp === 'change_metric' ? 'change_input' : 'remove_input', input: metric ?? name, ...asInput({ ...changes, ...(at ? { at_step: position(at) } : {}) }) }
    }
  }
  return op
}

export const WorkflowOp = z.preprocess(
  upgradeLegacyOp,
  z.discriminatedUnion('op', [
    z.object({ op: z.literal('add_stage'), name: z.string().min(1), purpose: z.string().min(1), if: z.string().min(1).optional(), after: StageRef.optional(), steps: z.array(StepInput).min(1) }).strict(),
    z.object({ op: z.literal('change_stage'), stage: StageRef, name: z.string().min(1).optional(), purpose: z.string().min(1).optional(), if: ChangedCondition.optional() }).strict(),
    z.object({ op: z.literal('remove_stage'), stage: StageRef }).strict(),
    z.object({ op: z.literal('add_step'), stage: StageRef, after: Ref.optional(), step: StepInput }).strict(),
    z
      .object({
        op: z.literal('change_step'),
        step: Ref,
        name: z.string().min(1).optional(),
        instruction: z.string().min(1).optional(),
        gate: GateKind.optional(),
        rules: z.array(z.string()).optional(),
        report: z.array(z.string()).optional(),
        skippable: z.union([SkipDecider, z.literal('no')]).optional(),
        update: UpdateLevel.optional(),
        if: ChangedCondition.optional(),
      })
      .strict(),
    z.object({ op: z.literal('remove_step'), step: Ref }).strict(),
    z.object({ op: z.literal('add_policy'), name: z.string().regex(/^\S+$/), rules: z.array(RuleInput) }).strict(),
    z.object({ op: z.literal('add_rule'), policy: z.string().min(1), rule: RuleInput }).strict(),
    z.object({ op: z.literal('change_rule'), rule: Ref, text: z.string().min(1).optional(), verified_by: z.string().min(1).optional() }).strict(),
    z.object({ op: z.literal('remove_rule'), rule: Ref }).strict(),
    z.object({ op: z.literal('add_label'), label: NewLabel }).strict(),
    z.object({ op: z.literal('change_label'), label: Ref, name: NewLabel.shape.name.optional(), description: z.string().min(1).optional() }).strict(),
    z.object({ op: z.literal('remove_label'), label: Ref }).strict(),
    // Ops on inputs, written before labels: converted to label ops where they are applied.
    z.object({ op: z.literal('add_input'), input: OldInput }).strict(),
    z
      .object({ op: z.literal('change_input'), input: Ref, options: z.array(OldInputOption).min(2).optional(), set_at: Ref.optional(), by: z.string().optional(), instruction: z.string().min(1).optional() })
      .strict(),
    z.object({ op: z.literal('remove_input'), input: Ref }).strict(),
    z.object({ op: z.literal('add_tool_capture'), capture: NewToolCapture }).strict(),
    z.object({ op: z.literal('change_tool_capture'), capture: Ref, command: z.string().min(1).optional(), keep: z.string().min(1).optional() }).strict(),
    z.object({ op: z.literal('remove_tool_capture'), capture: Ref }).strict(),
    z.object({ op: z.literal('set_objective'), text: z.string().min(1).optional(), measures: z.array(z.string().min(1)).min(1).optional() }).strict(),
    z.object({ op: z.literal('add_measure'), measure: JudgedMeasure }).strict(),
    z.object({ op: z.literal('change_measure'), measure: z.string().min(1), definition: z.string().min(1).optional(), show: z.boolean().optional(), short: JudgedMeasure.shape.short.optional(), color: JudgedMeasure.shape.color.optional() }).strict(),
    z.object({ op: z.literal('remove_measure'), measure: z.string().min(1) }).strict(),
    z.object({ op: z.literal('end_experiment'), id: z.number().int().positive(), outcome: z.enum(['kept', 'rethought']) }).strict(),
    // The project's own key format (issue #39): "" removes it.
    z.object({ op: z.literal('set_key_pattern'), pattern: z.string() }).strict(),
  ]),
)
export type WorkflowOp = z.infer<typeof WorkflowOp>

export class InvalidChange extends Error {}

const LEVEL_RANK: Record<VersionLevel, number> = { patch: 0, minor: 1, major: 2 }

/**
 * Major: the path or its checks change, including whether a step can be skipped and when a stage or
 * step applies. Minor: what Agent is told changes, including when a work item updates. Patch:
 * nothing Agent does.
 */
export function levelOfOp(op: WorkflowOp): VersionLevel {
  switch (op.op) {
    case 'add_stage':
    case 'remove_stage':
    case 'add_step':
    case 'remove_step':
      return 'major'
    case 'change_step':
      return op.gate !== undefined || op.rules !== undefined || op.skippable !== undefined || op.if !== undefined ? 'major' : 'minor'
    case 'change_stage':
      return op.if !== undefined ? 'major' : 'minor'
    case 'end_experiment':
    case 'add_measure':
    case 'change_measure':
    case 'remove_measure':
    case 'set_key_pattern':
      return 'patch'
    default:
      return 'minor'
  }
}

/** Whether the ops change what Agent does: changing what is measured, setting the key pattern or ending an old experiment doesn't. Such a change is at least minor. */
export const changesWhatAgentDoes = (ops: readonly WorkflowOp[]) => ops.some((op) => !['end_experiment', 'add_measure', 'change_measure', 'remove_measure', 'set_key_pattern'].includes(op.op))

export function levelOfOps(ops: readonly WorkflowOp[]): VersionLevel {
  const highest = ops.map(levelOfOp).reduce<VersionLevel>((level, opLevel) => (LEVEL_RANK[opLevel] > LEVEL_RANK[level] ? opLevel : level), 'patch')
  return changesWhatAgentDoes(ops) && highest === 'patch' ? 'minor' : highest
}

const renumberStagesAndSteps = (workflow: WorkflowDocument): WorkflowDocument => ({
  ...workflow,
  stages: workflow.stages.map((stage, stageIndex) => ({ ...stage, n: stageIndex + 1, steps: stage.steps.map((step, stepIndex) => ({ ...step, n: stepIndex + 1 })) })),
})

function resolveForChange(workflow: WorkflowDocument, text: string, kind: RefKind) {
  try {
    return resolveRef(workflow, text, { impliedKind: kind })
  } catch (error) {
    if (error instanceof InvalidReference) throw new InvalidChange(error.message)
    throw error
  }
}

function requireStage(workflow: WorkflowDocument, stageRef: string) {
  const { guid } = resolveForChange(workflow, stageRef, 'stage')
  return workflow.stages.find((stage) => stage.guid === guid)!
}

function requireStep(workflow: WorkflowDocument, stepRef: string) {
  const { guid } = resolveForChange(workflow, stepRef, 'step')
  for (const stage of workflow.stages) {
    const step = stage.steps.find((candidate) => candidate.guid === guid)
    if (step) return { stage, step }
  }
  throw new InvalidChange(`There is no work step ${stepRef}.`)
}

function requireRule(workflow: WorkflowDocument, ruleRef: string) {
  const { guid } = resolveForChange(workflow, ruleRef, 'rule')
  const policy = workflow.policies.find((candidate) => candidate.rules.some((rule) => rule.guid === guid))!
  return { policy, ruleIndex: policy.rules.findIndex((rule) => rule.guid === guid) }
}

function requireToolCapture(workflow: WorkflowDocument, captureRef: string) {
  const { guid } = resolveForChange(workflow, captureRef, 'capture')
  return workflow.tool_captures.find((capture) => capture.guid === guid)!
}

function requireMeasure(workflow: WorkflowDocument, name: string) {
  const measure = workflow.measures.find((candidate) => candidate.name === name)
  if (!measure) throw new InvalidChange(`The workflow defines no measure "${name}"; it defines ${workflow.measures.map((candidate) => `"${candidate.name}"`).join(', ') || 'none'}.`)
  return measure
}

function requireLabel(workflow: WorkflowDocument, labelRef: string) {
  const name = parseRef(labelRef, 'label').name
  const label = workflow.labels.find((candidate) => candidate.name === name)
  if (!label) throw new InvalidChange(`The workflow lists no label "${name}"${workflow.labels.length ? `; its labels are ${workflow.labels.map((candidate) => candidate.name).join(', ')}` : ''}.`)
  return label
}

/** The labels an input became (an op written before labels names the input). */
function labelsOfInput(workflow: WorkflowDocument, inputRef: string) {
  const name = parseRef(inputRef, 'label').name
  const labels = workflow.labels.filter((label) => (label.from_input?.name ?? label.name) === name)
  if (!labels.length) throw new InvalidChange(`The workflow has no input "${name}"; its labels are ${workflow.labels.map((label) => label.name).join(', ') || 'none'}.`)
  return labels
}

/** A condition as the workflow stores it: one written before labels names the labels its inputs became. */
const labelConditionIn = (workflow: WorkflowDocument, text: string) => (isOldCondition(text) ? labelConditionOf(text, workflow.labels) : text)

/** A work item's labels as a prompt lists them: "bug true, ui false", or "none reported". */
export function labelsOfItemInWords(state: ProjectState, item: WorkItemState) {
  const reported = namedLabelsOf(state, item)
  return reported.length ? reported.map((label) => `${label.name} ${label.value}`).join(', ') : 'none reported'
}

/** Sets `if` on a stage or step from a change: "" removes it. */
function setCondition(workflow: WorkflowDocument, component: { if?: string }, condition: string | undefined) {
  if (condition === undefined) return
  if (condition.trim() === '') delete component.if
  else component.if = labelConditionIn(workflow, condition)
}

const withoutUndefined = (fields: Record<string, unknown>) => Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined))

/** The stages and steps whose `if` names a label. */
const conditionsNaming = (workflow: WorkflowDocument, name: string) => [
  ...workflow.stages.filter((stage) => stage.if && labelsOf(parseCondition(stage.if)).includes(name)).map((stage) => `stage ${stage.n}`),
  ...workflow.stages.flatMap((stage) => stage.steps.filter((step) => step.if && labelsOf(parseCondition(step.if)).includes(name)).map((step) => `step ${stage.n}.${step.n}`)),
]

/** A label's new name, in every condition that names it. */
function renameInConditions(workflow: WorkflowDocument, from: string, to: string) {
  for (const component of [...workflow.stages, ...workflow.stages.flatMap((stage) => stage.steps)]) {
    if (component.if) component.if = conditionText(renameLabel(parseCondition(component.if), from, to))
  }
}

const ruleRefsOf = (rules: readonly string[]) => rules.map((ruleRef) => parseRef(ruleRef, 'rule').name)

/**
 * Applies the operations in order. Stages and steps are renumbered after each one. Ops on inputs,
 * staged before labels, change the labels those inputs became; where an input was set and by whom
 * are dropped.
 */
export function applyWorkflowOps(current: WorkflowDocument, ops: readonly WorkflowOp[], makeGuid: () => string = newGuid): WorkflowDocument {
  let workflow: WorkflowDocument = structuredClone(current)
  const condition = (text: string | undefined) => (text ? { if: labelConditionIn(workflow, text) } : {})
  const newStep = (step: z.infer<typeof StepInput>) => ({ guid: makeGuid(), n: 0, ...step, ...condition(step.if), rules: ruleRefsOf(step.rules) })
  for (const op of ops) {
    switch (op.op) {
      case 'add_stage': {
        const insertAt = op.after === undefined ? workflow.stages.length : op.after === '0' ? 0 : requireStage(workflow, op.after).n
        workflow.stages.splice(insertAt, 0, { guid: makeGuid(), n: 0, name: op.name, purpose: op.purpose, ...condition(op.if), steps: op.steps.map(newStep) })
        break
      }
      case 'change_stage': {
        const { op: _op, stage: stageRef, if: condition, ...stageChanges } = op
        const stage = requireStage(workflow, stageRef)
        Object.assign(stage, withoutUndefined(stageChanges))
        setCondition(workflow, stage, condition)
        break
      }
      case 'remove_stage': {
        const removed = requireStage(workflow, op.stage)
        workflow.stages = workflow.stages.filter((stage) => stage.guid !== removed.guid)
        break
      }
      case 'add_step': {
        const stage = requireStage(workflow, op.stage)
        let insertAt = stage.steps.length
        if (op.after === '0') insertAt = 0
        else if (op.after !== undefined) {
          const after = requireStep(workflow, op.after)
          if (after.stage.guid !== stage.guid) throw new InvalidChange(`Work step ${op.after} is not in stage ${stage.n}.`)
          insertAt = after.step.n
        }
        stage.steps.splice(insertAt, 0, newStep(op.step))
        break
      }
      case 'change_step': {
        const { op: _op, step: stepRef, ...stepChanges } = op
        const { step } = requireStep(workflow, stepRef)
        const { skippable, if: condition, ...otherChanges } = stepChanges
        Object.assign(step, withoutUndefined({ ...otherChanges, rules: stepChanges.rules && ruleRefsOf(stepChanges.rules) }))
        if (skippable === 'no') delete step.skippable
        else if (skippable !== undefined) step.skippable = skippable
        setCondition(workflow, step, condition)
        break
      }
      case 'remove_step': {
        const { stage, step: removed } = requireStep(workflow, op.step)
        stage.steps = stage.steps.filter((step) => step.guid !== removed.guid)
        break
      }
      case 'add_policy':
        if (workflow.policies.some((policy) => policy.name === op.name)) throw new InvalidChange(`Work policy "${op.name}" already exists; add rules to it.`)
        workflow.policies.push({ guid: makeGuid(), name: op.name, rules: op.rules.map((rule) => ({ guid: makeGuid(), ...rule })) })
        break
      case 'add_rule': {
        const policy = workflow.policies.find((candidate) => candidate.name === parseRef(op.policy, 'policy').name)
        if (!policy) throw new InvalidChange(`There is no work policy "${op.policy}".`)
        if (policy.rules.some((rule) => rule.id === op.rule.id)) throw new InvalidChange(`Rule "${policy.name} ${op.rule.id}" already exists.`)
        policy.rules.push({ guid: makeGuid(), ...op.rule })
        break
      }
      case 'change_rule': {
        const { policy, ruleIndex } = requireRule(workflow, op.rule)
        const rule = policy.rules[ruleIndex]!
        policy.rules[ruleIndex] = { ...rule, ...(op.text ? { rule: op.text } : {}), ...(op.verified_by ? { verified_by: op.verified_by } : {}) }
        break
      }
      case 'remove_rule': {
        const { policy, ruleIndex } = requireRule(workflow, op.rule)
        policy.rules.splice(ruleIndex, 1)
        break
      }
      case 'add_label': {
        if (workflow.labels.some((label) => label.name === op.label.name)) throw new InvalidChange(`Label "${op.label.name}" already exists; change it instead.`)
        workflow.labels.push({ guid: makeGuid(), ...op.label })
        break
      }
      case 'change_label': {
        const label = requireLabel(workflow, op.label)
        if (op.name !== undefined && op.name !== label.name) {
          if (workflow.labels.some((candidate) => candidate.name === op.name)) throw new InvalidChange(`Label "${op.name}" already exists.`)
          renameInConditions(workflow, label.name, op.name)
          label.name = op.name
        }
        if (op.description !== undefined) label.description = op.description
        break
      }
      case 'remove_label': {
        const removed = requireLabel(workflow, op.label)
        const naming = conditionsNaming(workflow, removed.name)
        if (naming.length) throw new InvalidChange(`Label "${removed.name}" is named in the if of ${naming.join(', ')}. Change those first.`)
        workflow.labels = workflow.labels.filter((label) => label.guid !== removed.guid)
        break
      }
      case 'add_input': {
        if (workflow.labels.some((label) => (label.from_input?.name ?? label.name) === op.input.name)) throw new InvalidChange(`Input "${op.input.name}" already exists; change it instead.`)
        const { set_at: _setAt, by: _by, ...input } = op.input
        workflow.labels.push(...labelsOfInputs([{ guid: makeGuid(), ...input }], workflow.labels, workflow.labels))
        break
      }
      case 'change_input': {
        const labels = labelsOfInput(workflow, op.input)
        const origin = labels[0]!.from_input ?? { guid: labels[0]!.guid, name: labels[0]!.name }
        const yesNo = labels.length === 1 && labels[0]!.from_input?.option === undefined
        // An option's label keeps its option's description and the input's instruction apart, so a description is rebuilt from them.
        const instruction = op.instruction ?? (yesNo ? labels[0]!.description : (origin.instruction ?? ''))
        const options =
          op.options ??
          (yesNo ? [{ value: 'yes', description: 'yes' }, { value: 'no', description: 'no' }] : labels.map((label) => ({ value: label.from_input!.option!, description: label.from_input!.option_description ?? label.description })))
        // Where the input is set (set_at) and by whom (by) are dropped: an op changing only those changes nothing.
        const others = workflow.labels.filter((label) => !labels.includes(label))
        const changed = labelsOfInputs([{ guid: origin.guid, name: origin.name, options, instruction }], workflow.labels, others).map((label) => {
          const before = labels.find((candidate) => candidate.guid === label.guid)
          return op.instruction === undefined && op.options === undefined && before ? before : label
        })
        const at = workflow.labels.indexOf(labels[0]!)
        workflow.labels = workflow.labels.filter((label) => !labels.includes(label))
        workflow.labels.splice(at, 0, ...changed)
        break
      }
      case 'remove_input': {
        const removed = new Set(labelsOfInput(workflow, op.input).map((label) => label.guid))
        workflow.labels = workflow.labels.filter((label) => !removed.has(label.guid))
        break
      }
      case 'add_tool_capture':
        if (workflow.tool_captures.some((capture) => capture.name === op.capture.name)) throw new InvalidChange(`Tool capture "${op.capture.name}" already exists; change it instead.`)
        workflow.tool_captures.push({ guid: makeGuid(), ...op.capture })
        break
      case 'change_tool_capture': {
        const { op: _op, capture: captureRef, ...captureChanges } = op
        Object.assign(requireToolCapture(workflow, captureRef), withoutUndefined(captureChanges))
        break
      }
      case 'remove_tool_capture': {
        const removed = requireToolCapture(workflow, op.capture)
        workflow.tool_captures = workflow.tool_captures.filter((capture) => capture.guid !== removed.guid)
        break
      }
      case 'set_objective':
        workflow.objective = { text: op.text ?? workflow.objective.text, measures: op.measures ?? workflow.objective.measures }
        break
      case 'add_measure':
        if (workflow.measures.some((measure) => measure.name === op.measure.name)) throw new InvalidChange(`Measure "${op.measure.name}" already exists; change it instead.`)
        workflow.measures.push(op.measure)
        break
      case 'change_measure': {
        const { op: _op, measure: measureName, ...measureChanges } = op
        Object.assign(requireMeasure(workflow, measureName), withoutUndefined(measureChanges))
        break
      }
      case 'remove_measure': {
        const removed = requireMeasure(workflow, op.measure)
        workflow.measures = workflow.measures.filter((measure) => measure !== removed)
        break
      }
      case 'set_key_pattern':
        if (op.pattern.trim() === '') delete workflow.key_pattern
        else workflow.key_pattern = op.pattern.trim()
        break
      case 'end_experiment':
        // Experiments ended with 0.24 (issue #66): an old staged change that ends one changes nothing.
        workflow.experiments = workflow.experiments.filter((experiment) => experiment.id !== op.id)
        break
    }
    workflow = renumberStagesAndSteps(workflow)
  }
  // No version opens or keeps a workflow experiment since 0.24 (issue #66): the ones from before end here, and their own version files keep them.
  const parsed = WorkflowDocument.safeParse({ ...workflow, experiments: [], version: bumpVersion(current.version, levelOfOps(ops)) })
  if (!parsed.success) throw new InvalidChange(`The changed workflow is invalid: ${z.prettifyError(parsed.error)}`)
  return parsed.data
}

/** What a staged version is called: its change, or how many it holds. */
export const stagedTitle = (changes: readonly { change: string }[]) => (changes.length === 1 ? changes[0]!.change : `${changes.length} changes`)

export const WORKFLOW_OP_REFERENCE = `Operations. These fields are markdown: instruction, purpose, rule, text, verified_by, definition, and an option's description; start an instruction and a rule with one sentence that sums it up. Names, references, values and conditions are plain. They name what they change by reference: a stage by its number ("1"), a step by "<stage>.<step>" ("1.2"), a rule by "<policy> <rule id>" ("pr 1.1"), a work item label by its name. Stages and steps are renumbered after each operation; refer to them as they are after the previous operation.
{"op":"add_stage","name":"build","purpose":"<what the stage achieves>","after":"1","steps":[{"name":"write the tests first","instruction":"<the work to do in this step, as an order to Agent>","gate":"self","rules":["test 1.1"],"report":["test result"]}]}   (after: the stage it follows, "0" to put it first; omit to append)
{"op":"change_stage","stage":"1","purpose":"..."}   (any of name, purpose, if ("" removes it))
{"op":"remove_stage","stage":"2"}
{"op":"add_step","stage":"1","after":"1.1","step":{"name":"...","instruction":"...","gate":"self|drillmaster|owner","rules":["<policy> <rule id>"],"report":["..."],"skippable":"self|drillmaster|owner","update":"patch|minor|major|none","if":"bug"}}   (after: the step it follows, "0" to put it first; omit to append. skippable, update and if are optional, see below)
{"op":"change_step","step":"1.2","gate":"drillmaster"}   (any of name, instruction, gate, rules, report, skippable ("no" makes it unskippable), update, if ("" removes it))
A stage's or step's if makes it apply only to some work items, by their labels: label names joined with and, or, not and parentheses, "bug", "not bug", "bug or chore", "ui and not build". A name is the value Agent reported for the label, true or false. Drillmaster skips it, saying why, for a work item it doesn't apply to; while it can't be told because a label is not reported, the work item waits for it. Use it for work only some work items need (a failing test first for a bug, a spec for a feature); use skippable when only the work can tell.
A step's skippable says who decides that a work item can skip it (for example a step not every kind of work item needs); leave it out for a step every work item must do.
A step's update lets an open work item move to the latest workflow version before the step starts, when the latest differs by at least that level; the item keeps the steps it did that are unchanged, and resumes at the first that changed. Put it on the first step of a stage that is done in a later session (for example the first build step), so work captured earlier runs on the current workflow. Leave it out (none) elsewhere.
{"op":"remove_step","step":"1.2"}
{"op":"add_policy","name":"pr","rules":[{"id":"1.1","rule":"the PR says what it changes","verified_by":"reading the PR description"}]}
{"op":"add_rule","policy":"pr","rule":{"id":"1.2","rule":"...","verified_by":"..."}}
{"op":"change_rule","rule":"pr 1.1","text":"...","verified_by":"..."}   (any of text, verified_by)
{"op":"remove_rule","rule":"pr 1.1"}
{"op":"add_label","label":{"name":"bug","description":"<when the label is true>"}}   (Agent reports every label, true or false, with the call that moves the work item, and Drillmaster checks it)
{"op":"change_label","label":"bug","description":"..."}   (any of name, description; a new name is written into every if that names the label)
{"op":"remove_label","label":"bug"}   (refused while an if names it)
{"op":"add_tool_capture","capture":{"name":"tests","command":"npm (run )?test","keep":"|~ \`^# (tests|pass|fail) \` | pattern \`# <what> <count>\`"}}   (what the trace of a Bash or PowerShell call keeps of a matching command's output, instead of its last 20 lines: command is a regular expression found anywhere in the command line (Agent often runs "cd <folder> && npm test", so don't anchor it with ^), keep a pipeline in LogQL's syntax (https://grafana.com/docs/loki/latest/logql/): line filters |= != |~ !~, | json, | logfmt, | pattern, | regexp, field filters like | count > 0, and | line_format. Add one when a gate's claim about a command's output could not be checked)
{"op":"change_tool_capture","capture":"tests","keep":"..."}   (any of command, keep)
{"op":"remove_tool_capture","capture":"tests"}
{"op":"set_objective","text":"...","measures":["gate_rejections_per_item","policy friction"]}   (measures: ones Drillmaster counts, and ones the workflow defines)
{"op":"add_measure","measure":{"name":"policy friction","short":"PF","color":"orange|rose|violet|sky","definition":"<what counts as one occurrence: something that should not happen>","show":true}}   (Drillmaster judges a defined measure on each work item delivered from then on, placing each occurrence at the step that should have caught it; show puts it on the viewer's pages. It is never judged on work items delivered before, so each version's scoreboard shows it only from then on)
{"op":"change_measure","measure":"policy friction","definition":"..."}   (any of definition, show, short, color; work items judged before keep their judgement)
{"op":"remove_measure","measure":"policy friction"}   (not while the objective uses it)
{"op":"set_key_pattern","pattern":"KEE-\\\\d+"}   (the project's own key format: a new work item's key must match the pattern whole, case kept, instead of the built-in formats (a tracker key such as KEE-2132, a GitHub issue #12, or owner/repo#12); "" removes it. Keys of work items already started stay. A patch)`

export function deliveredSinceLastRetro(state: ProjectState, events: readonly DrillmasterEvent[]) {
  const lastRetroAt = state.latestRetroId ? state.retros[state.latestRetroId]!.at : ''
  return measureDeliveredItems(events).filter((item) => item.delivered_at > lastRetroAt)
}

/** Whether a retrospective is due, and why: enough work items delivered since the last one. No experiment is judged since 0.24 (issue #66). */
export function retrospectiveDue(state: ProjectState, events: readonly DrillmasterEvent[]): string | null {
  if (!state.workflow) return null
  const sinceLast = deliveredSinceLastRetro(state, events).length
  return sinceLast >= BASELINE_WINDOW ? `${sinceLast} work items were delivered since the last retrospective` : null
}

/** A Drillmaster tool as Drillmaster is told about it: the contract the workflow works within. */
export interface ToolContract {
  name: string
  description: string
}

/**
 * Drillmaster's review of a hand-in: Agent staged these changes with Owner; Drillmaster says what it
 * sees wrong or missing, and names the open work items a change will make wait for an input. It
 * plans no experiment (issue #66): each version's scoreboard shows how it does.
 */
export function buildStageReviewPrompt(state: ProjectState, events: readonly DrillmasterEvent[], staged: StagedState, after: WorkflowDocument, tools: readonly ToolContract[]) {
  const workflow = state.workflow!
  const scoreboard = scoreboardOf(events, workflow.version)
  const openItems = Object.values(state.workItems).filter((item) => item.status === 'active')
  return [
    "You are Drillmaster. Owner and Agent staged the changes below to the workflow, in a dialogue, and Agent hands them in for Owner's approval. They apply together as one workflow version.",
    "Review them before Owner decides. Say plainly what you see wrong or missing: a change that doesn't do what its purpose says, a rule that doesn't say how it is verified, a work gate without the rules it should check, a step without an instruction written as an order to Agent, a change that works against another. Each change also says what it means for open work items: redo (they go back through the steps it touched) or go through (they keep the steps they passed). Say where that looks wrong. Name the open work items a change will make wait for an input they don't have. You only inform: Owner decides, and Agent changes the staged change if Owner wants.",
    '',
    'The staged changes, in order:',
    ...staged.changes.map((change, index) => `${index + 1}. ${change.change} (${change.open_items === 'go_through' ? 'go through' : 'redo'}): ${change.purpose || 'no purpose given'}\n   ${JSON.stringify(change.ops)}`),
    ...(staged.note ? ['', `Owner's note on the version: what Owner expects from it, or what to watch: ${staged.note}`] : []),
    '',
    "Drillmaster's tools, and what each accepts (the workflow works within these; it can't change them):",
    ...tools.map((tool) => `- ${tool.name}: ${tool.description.replace(/\n/g, ' ')}`),
    '',
    `Current workflow (version ${workflow.version}):`,
    workflowForReading(workflow),
    '',
    `The workflow after the staged changes (version ${after.version}):`,
    workflowForReading(after),
    '',
    'Open work items:',
    ...(openItems.length ? openItems.map((item) => `- ${item.work_item_id} (${item.issue}) on workflow ${item.workflow_version}, at ${item.stage === null ? 'the end' : `step ${item.stage}.${item.step}`}, labels: ${labelsOfItemInWords(state, item)}`) : ['- none']),
    '',
    `How the current version does so far (Owner's objective: "${workflow.objective.text}"):`,
    ...(scoreboard ? scoreboardLines(scoreboard) : ['- no scoreboard']),
    '',
    'Answer with JSON only:',
    '{"review":"<what you see wrong or missing, and the open work items that will wait for an input; \"Nothing to add.\" if nothing>"}',
  ].join('\n')
}

/** Drillmaster's review of a hand-in. */
export function readStageReviewAnswer(answer: unknown) {
  const reviewAnswer = (typeof answer === 'string' ? extractFirstJsonObject(answer) : answer) as { review?: unknown } | undefined
  if (!reviewAnswer || typeof reviewAnswer.review !== 'string') throw new InvalidAnswer(`Drillmaster's review has no review: ${JSON.stringify(answer).slice(0, MAX_ANSWER_IN_ERROR)}`)
  return { review: reviewAnswer.review.trim() || 'Nothing to add.' }
}

/**
 * Drillmaster's one small call on a delivered work item (issue #66): it judges the workflow's
 * measures, and writes no post mortem. It reads the item's events, and only the measures and the
 * steps of the item's workflow, not the whole workflow.
 */
export function buildMeasuresPrompt(item: WorkItemState, workflow: WorkflowDocument, events: readonly DrillmasterEvent[]) {
  // A start's label checks and refusals name its key, not the item: they join it here.
  const startRecords = new Set<DrillmasterEvent>(labelRecordsOf(events, item.work_item_id).filter((record) => !record.work_item_id))
  const itemEvents = events.filter((event) => startRecords.has(event) || ('work_item_id' in event && event.work_item_id === item.work_item_id))
  const stepLines = workflow.stages.flatMap((stage) => stage.steps.map((step) => `- ${stage.n}.${step.n} ${step.name}: ${step.instruction.replace(/\n/g, ' ')}`))
  return [
    `You are Drillmaster. Work item ${item.work_item_id} (${item.issue}) is delivered. Judge the workflow's measures on it: what Agent did (the work traces), what it reported, the verdicts, and what Owner had to say or correct.`,
    '',
    'Everything recorded for the work item, oldest first:',
    ...itemEvents.map(eventLine).slice(-MAX_EVENTS_IN_MEASURES_PROMPT),
    ...ownerKeyLines(ownerKeyCandidatesOf(events, item.work_item_id)),
    '',
    `The steps of the workflow it ran on (version ${workflow.version}):`,
    ...(stepLines.length ? stepLines : ['- none']),
    '',
    ...measuresToJudge(workflow),
    '',
    'Answer with JSON only:',
    `{${MEASURED_ANSWER_EXAMPLE}}`,
  ].join('\n')
}

/** Drillmaster's judgement of every measure the workflow defines, from its answer; it throws when the answer holds none. */
export function readMeasuresAnswer(answer: unknown, workflow: WorkflowDocument, itemEventIds: ReadonlySet<string>): MeasureJudgement[] {
  const parsed = (typeof answer === 'string' ? extractFirstJsonObject(answer) : answer) as { measured?: unknown } | undefined
  const measured = readMeasuredAnswer(workflow, itemEventIds, parsed?.measured)
  if (!measured) throw new InvalidAnswer(`Drillmaster's judgement of the measures is unreadable: ${JSON.stringify(answer).slice(0, MAX_ANSWER_IN_ERROR)}`)
  return measured
}

const MAX_QUOTED_KEY_WORDS = 1000
const quoted = (text: string) => JSON.stringify(text.length > MAX_QUOTED_KEY_WORDS ? `${text.slice(0, MAX_QUOTED_KEY_WORDS)}...` : text)

/**
 * Where Owner may have supplied the work item's key (issue #39), with what Agent asked: a key Owner
 * supplies when Agent had to ask for it is Owner's friction, at start and at resume alike.
 */
function ownerKeyLines(candidates: readonly OwnerKeyCandidate[]) {
  if (!candidates.length) return []
  return [
    '',
    "Where Owner may have supplied the work item's key: a work item starts and resumes only by its ticket's key, and when Agent has none it creates the ticket or asks Owner for the key. A key Owner supplies in chat counts toward a measure that counts Owner's friction when Agent had asked Owner for the key, at start and at resume alike; whether Agent asked, you decide from Agent's own words below. Owner naming the key unasked, as part of the request, is no friction.",
    ...candidates.map((candidate) => {
      const said = candidate.kind === 'chat' ? `Owner said in chat: ${quoted(candidate.event.prompt ?? '')}` : `Owner answered in AskUserQuestion: ${quoted((candidate.event.answers ?? []).map((answer) => `${answer.question} ${answer.answer}${answer.notes ? ` (${answer.notes})` : ''}`).join('; '))}`
      // The questions are on the AskUserQuestion's PostToolUse trace (`asked`, recorded once they were shown); its PreToolUse trace holds them only in its input.
      const questions = (candidate.asked_in?.asked ?? candidate.event.asked ?? []).map((question) => question.question).join('; ')
      const asked =
        candidate.kind === 'answer'
          ? `Agent's question: ${quoted(questions || candidate.asked_in?.input || '')}`
          : candidate.asked_in
            ? `Agent's message before it: ${quoted(candidate.asked_in.agent_message ?? '')}`
            : 'No message of Agent before it was traced.'
      return `- ${candidate.event.id}, right before the work item's ${candidate.take_up}: ${said}. ${asked}`
    }),
  ]
}

/** A retrospective as the tools show it: an old one's findings, a new one's summary, and Agent's analysis and proposals (issue #66). */
export const toRetroView = (event: RetrospectiveRan, noted?: RetroState['noted']) => ({
  retro_id: event.retro_id,
  at: event.at,
  work_items: event.work_items,
  ...(event.findings ? { findings: event.findings } : {}),
  ...(event.summary !== undefined ? { summary: event.summary } : {}),
  ...(noted ? { analysis: noted.analysis, proposals: noted.proposals } : {}),
})
