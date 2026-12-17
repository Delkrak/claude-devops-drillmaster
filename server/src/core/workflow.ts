import { z } from 'zod'
import { CONDITION_KEYWORDS, InvalidCondition, LABEL_NAME, labelsOf, parseCondition } from './conditions.js'
import { keyPatternRegExp } from './issueKey.js'
import { inputsReadBy, isOldCondition, labelConditionOf, labelsOfInputs, type OldInput } from './labels.js'
import { InvalidPipeline, parsePipeline } from './logPipeline.js'
import { currentMeasureName, isCountedMeasure, isOldMeasureName, OWNER_FRICTION } from './measures.js'
import { guidFromSeed } from './refs.js'
import { toSemver } from './versions.js'

export { bumpVersion, compareVersions, isMajorChange, toSemver } from './versions.js'

export const GateKind = z.enum(['self', 'drillmaster', 'owner'])
/** Who decides that a skippable step is skipped: Agent itself, Drillmaster, or Owner. */
export const SkipDecider = z.enum(['self', 'drillmaster', 'owner'])
/** How big a newer workflow version must be for a work item to update to it before this step. */
export const UpdateLevel = z.enum(['patch', 'minor', 'major', 'none'])

export const SEMVER = /^\d+\.\d+\.\d+$/
export const WorkflowVersion = z.string().regex(SEMVER, 'a workflow version is major.minor.patch')
export type { VersionLevel } from './versions.js'

const Guid = z.string().min(1)

export const WorkStep = z.object({
  guid: Guid,
  n: z.number().int().positive(),
  name: z.string().min(1),
  instruction: z.string(),
  gate: GateKind,
  rules: z.array(z.string().regex(/^\S+ \S+$/, 'a rule reference is "<policy> <rule id>"')),
  report: z.array(z.string()),
  skippable: SkipDecider.optional(),
  update: UpdateLevel.optional(),
  if: z.string().min(1).optional(),
})

export const WorkStage = z.object({
  guid: Guid,
  n: z.number().int().positive(),
  name: z.string().min(1),
  purpose: z.string(),
  if: z.string().min(1).optional(),
  steps: z.array(WorkStep),
})

export const PolicyRule = z.object({
  guid: Guid,
  id: z.string().min(1),
  rule: z.string().min(1),
  verified_by: z.string().min(1),
})

export const WorkPolicy = z.object({
  guid: Guid,
  name: z.string().regex(/^\S+$/, 'a work policy name has no spaces'),
  rules: z.array(PolicyRule),
})

/**
 * A label a work item has or doesn't, such as `bug` or `ui` (issue #39). Agent reports it, true or
 * false, with the call that moves the item, and Drillmaster checks it; a stage or step whose `if`
 * names it waits until it is reported.
 */
export const WorkItemLabel = z.object({
  guid: Guid,
  name: z
    .string()
    .regex(LABEL_NAME, 'a label is named with letters, digits, _ and -, starting with a letter or _')
    .refine((name) => !(CONDITION_KEYWORDS as readonly string[]).includes(name), 'and, or and not are not label names'),
  description: z.string().min(1),
  /**
   * For a label made from an input of an earlier Drillmaster: that input, and for an option's label
   * its option, the option's description and the input's instruction, which its description is made of.
   */
  from_input: z.object({ guid: Guid, name: z.string().min(1), option: z.string().optional(), option_description: z.string().optional(), instruction: z.string().optional() }).optional(),
})

/** What the trace of a Bash or PowerShell call keeps of a matching command's output, instead of its last lines. */
export const ToolCapture = z.object({
  guid: Guid,
  name: z.string().regex(/^[A-Za-z_][\w-]*$/, 'a tool capture is named with letters, digits, _ and -'),
  /** A regular expression the command must match. */
  command: z.string().min(1),
  /** A pipeline in LogQL's syntax. */
  keep: z.string().min(1),
})

export const WorkflowExperiment = z.object({
  id: z.number().int().positive(),
  change: z.string().min(1),
  purpose: z.string().min(1),
  hypothesis: z.string(),
  null_hypothesis: z.string(),
  measure: z.string().min(1),
  baseline: z.number(),
  baseline_sd: z.number().nonnegative(),
  /** How many delivered work items the baseline was taken from, when fewer than the baseline window. */
  baseline_items: z.number().int().nonnegative().optional(),
  target: z.number().nullable(),
  judge_after: z.number().int().positive(),
  /** GUIDs of the steps the change touched; an experiment counts only the work items that went through one. None: every item counts. */
  affects: z.array(Guid).optional(),
  /**
   * Its baseline was taken by an earlier definition of its measure, so it is taken again from the
   * work items delivered before the experiment.
   */
  rebaseline: z.boolean().optional(),
  version: WorkflowVersion,
  started: z.string().min(1),
})

export const Objective = z.object({
  text: z.string().min(1),
  measures: z.array(z.string().min(1)).min(1),
})

/** A measure the workflow defines: Drillmaster judges it for each delivered work item from the definition. */
/** The colours the viewer draws a measure in. */
export const MEASURE_COLORS = ['orange', 'rose', 'violet', 'sky'] as const

export const JudgedMeasure = z.object({
  name: z.string().regex(/^\S(.*\S)?$/, 'a measure name does not start or end with a space'),
  /** What its ring on the viewer's pages says before the count, e.g. "PF". */
  short: z.string().regex(/^[A-Z0-9]{1,3}$/, 'a short name is 1 to 3 capital letters or digits, e.g. "PF"'),
  color: z.enum(MEASURE_COLORS),
  /** What counts as one occurrence; every measure counts what should not happen, so lower is better. */
  definition: z.string().min(1),
  /** Whether the viewer's pages show where it happened. */
  show: z.boolean(),
})

export const WorkflowDocument = z
  .object({
    version: WorkflowVersion,
    objective: Objective,
    stages: z.array(WorkStage),
    policies: z.array(WorkPolicy),
    labels: z.array(WorkItemLabel),
    tool_captures: z.array(ToolCapture),
    measures: z.array(JudgedMeasure).default([]),
    experiments: z.array(WorkflowExperiment),
    /**
     * The project's own key format (issue #39): a new work item's key must match it whole, instead
     * of the built-in formats. Keys of items already started are never checked again.
     */
    key_pattern: z.string().min(1).optional(),
  })
  .superRefine((workflow, refinement) => {
    const issue = (message: string) => refinement.addIssue({ code: 'custom', message })
    if (workflow.key_pattern !== undefined && !compiles(workflow.key_pattern)) issue(`the key pattern ${workflow.key_pattern} is not a regular expression`)
    workflow.stages.forEach((stage, stageIndex) => {
      if (stage.n !== stageIndex + 1) issue(`work stage ${stageIndex + 1} is numbered ${stage.n}`)
      stage.steps.forEach((step, stepIndex) => {
        if (step.n !== stepIndex + 1) issue(`work step ${stage.n}.${stepIndex + 1} is numbered ${stage.n}.${step.n}`)
        for (const ruleRef of step.rules) {
          if (!findRule(workflow, ruleRef)) issue(`work step ${stage.n}.${step.n} references unknown rule "${ruleRef}"`)
        }
      })
    })
    const labelNames = new Set<string>()
    for (const label of workflow.labels) {
      if (labelNames.has(label.name)) issue(`label "${label.name}" is defined twice`)
      labelNames.add(label.name)
    }
    for (const stage of workflow.stages) {
      if (stage.if) for (const problem of conditionProblems(workflow, stage.if)) issue(`the if of work stage ${stage.n}: ${problem}`)
      for (const step of stage.steps) {
        if (step.if) for (const problem of conditionProblems(workflow, step.if)) issue(`the if of work step ${stage.n}.${step.n}: ${problem}`)
      }
    }
    const captureNames = new Set<string>()
    for (const capture of workflow.tool_captures) {
      if (captureNames.has(capture.name)) issue(`tool capture "${capture.name}" is defined twice`)
      captureNames.add(capture.name)
      try {
        new RegExp(capture.command)
      } catch {
        issue(`tool capture "${capture.name}": its command ${capture.command} is not a regular expression`)
      }
      try {
        parsePipeline(capture.keep)
      } catch (error) {
        if (!(error instanceof InvalidPipeline)) throw error
        issue(`tool capture "${capture.name}": ${error.message}`)
      }
    }
    const measureNames = new Set<string>()
    for (const measure of workflow.measures) {
      if (isCountedMeasure(measure.name)) issue(`measure "${measure.name}" is one Drillmaster counts, so the workflow cannot define it`)
      if (measureNames.has(measure.name)) issue(`measure "${measure.name}" is defined twice`)
      measureNames.add(measure.name)
    }
    for (const name of workflow.objective.measures) if (!isMeasureOf(workflow, name)) issue(`the objective's measure "${name}" is neither counted by Drillmaster nor defined by the workflow`)
    for (const experiment of workflow.experiments) if (!isMeasureOf(workflow, experiment.measure)) issue(`workflow experiment ${experiment.id} measures "${experiment.measure}", which is neither counted by Drillmaster nor defined by the workflow`)
    const guids = guidsOf(workflow)
    const repeated = guids.find((guid, index) => guids.indexOf(guid) !== index)
    if (repeated) issue(`GUID ${repeated} is used twice`)
  })

/** Whether a key pattern compiles, alone and as the whole match a key is checked with. */
function compiles(pattern: string) {
  try {
    new RegExp(pattern)
    keyPatternRegExp(pattern)
    return true
  } catch {
    return false
  }
}

/** What is wrong with a condition: it may name only labels the workflow lists. */
function conditionProblems(workflow: Pick<WorkflowDocument, 'labels'>, text: string): string[] {
  let condition
  try {
    condition = parseCondition(text)
  } catch (error) {
    if (error instanceof InvalidCondition) return [error.message]
    throw error
  }
  return labelsOf(condition).flatMap((name) => (workflow.labels.some((label) => label.name === name) ? [] : [`it names label "${name}", which the workflow doesn't list`]))
}

const guidsOf = (workflow: Pick<WorkflowDocument, 'stages' | 'policies' | 'labels' | 'tool_captures'>) => [
  ...workflow.stages.flatMap((stage) => [stage.guid, ...stage.steps.map((step) => step.guid)]),
  ...workflow.policies.flatMap((policy) => [policy.guid, ...policy.rules.map((rule) => rule.guid)]),
  ...workflow.labels.map((label) => label.guid),
  ...workflow.tool_captures.map((capture) => capture.guid),
]

export type WorkflowDocument = z.infer<typeof WorkflowDocument>
export type WorkStage = z.infer<typeof WorkStage>
export type WorkStep = z.infer<typeof WorkStep>
export type WorkPolicy = z.infer<typeof WorkPolicy>
export type PolicyRule = z.infer<typeof PolicyRule>
export type Objective = z.infer<typeof Objective>
export type WorkItemLabel = z.infer<typeof WorkItemLabel>
export type ToolCapture = z.infer<typeof ToolCapture>
export type JudgedMeasure = z.infer<typeof JudgedMeasure>
export type WorkflowExperiment = z.infer<typeof WorkflowExperiment>

export const FIRST_VERSION = '0.0.0'

const emptyWorkflow = (objective: unknown, measures: unknown) => ({ version: FIRST_VERSION, objective, stages: [], policies: [], labels: [], tool_captures: [], measures, experiments: [] })

export const workflowZero = (objective: Objective, measures: JudgedMeasure[] = []): WorkflowDocument => WorkflowDocument.parse(emptyWorkflow(objective, measures))

/** Workflow 0.0.0 from what Owner gave at setup, or why it is invalid. */
export const parseWorkflowZero = (objective: unknown, measures: unknown) => WorkflowDocument.safeParse(emptyWorkflow(objective, measures))

/** Whether the measure is one Drillmaster counts or one the workflow defines. */
export const isMeasureOf = (workflow: Pick<WorkflowDocument, 'measures'>, name: string) => isCountedMeasure(name) || workflow.measures.some((measure) => measure.name === name)

/** The workflow as JSON for a reader: GUIDs are Drillmaster's bookkeeping, references are what readers use. */
export const workflowForReading = (workflow: WorkflowDocument) => JSON.stringify(workflow, (key, value) => (key === 'guid' || key === 'from_input' || key === 'experiments' ? undefined : value), 2)

export function findRule(workflow: Pick<WorkflowDocument, 'policies'>, ruleRef: string) {
  const [policyName, ruleId] = ruleRef.split(' ')
  const policy = workflow.policies.find((candidate) => candidate.name === policyName)
  const rule = policy?.rules.find((candidate) => candidate.id === ruleId)
  return rule ? { ref: ruleRef, policy: policyName!, ...rule } : undefined
}


/** A short name from a measure's words: their first letters, e.g. "PF" for "policy friction". */
const shortNameOf = (name: string) =>
  name
    .split(/[\s_]+/)
    .filter((word) => word && word !== 'per')
    .map((word) => word[0]!.toUpperCase())
    .join('')
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 3) || 'M'

/**
 * Reads a workflow document written by any earlier Drillmaster, also from before labels, when work
 * items had inputs (`labelsOfInputs`, issue #39), and before inputs were called metrics (with
 * categories, taken at a step): conditions on inputs become conditions on their labels. Missing text becomes an empty
 * string, which the retrospective is asked to fill in. A component without a GUID takes the GUID
 * of the component with its name in `previous`, the version before it, so it is followed across
 * versions; a new one gets a GUID made from its name. A workflow that names owner friction, which
 * Drillmaster once judged on its own, defines it.
 */
export function migrateWorkflow(raw: unknown, previous?: WorkflowDocument): WorkflowDocument {
  const { storage: _storage, metrics: oldMetrics, inputs: oldInputs, ...document } = structuredClone(raw) as Record<string, any>
  const version = toSemver(document.version)
  const used = new Set<string>()
  const guidFor = (existing: unknown, earlier: string | undefined, seed: string) => {
    let guid = typeof existing === 'string' && existing ? existing : earlier && !used.has(earlier) ? earlier : guidFromSeed(seed)
    for (let attempt = 1; used.has(guid); attempt++) guid = guidFromSeed(`${seed}#${attempt}`)
    used.add(guid)
    return guid
  }
  const earlierStage = (name: string) => previous?.stages.find((stage) => stage.name === name)
  const earlierStep = (stageName: string, name: string) =>
    earlierStage(stageName)?.steps.find((step) => step.name === name) ?? previous?.stages.flatMap((stage) => stage.steps).find((step) => step.name === name)
  const earlierPolicy = (name: string) => previous?.policies.find((policy) => policy.name === name)
  const objectiveMeasures: string[] = (document.objective?.measures ?? []).map(currentMeasureName)
  const measures: Record<string, any>[] = document.measures ?? []
  const labels = labelsOf_(document, oldInputs ?? oldMetrics, previous, guidFor)
  const labelCondition = (text: unknown) => (typeof text === 'string' && isOldCondition(text) ? labelConditionOf(text, labels.converted) : text)
  const namesOwnerFriction = [...objectiveMeasures, ...(document.experiments ?? []).map((experiment: Record<string, any>) => currentMeasureName(experiment.measure))].includes(OWNER_FRICTION.name)
  return {
    ...document,
    version,
    ...(document.objective ? { objective: { ...document.objective, measures: objectiveMeasures } } : {}),
    measures: (namesOwnerFriction && !measures.some((measure) => measure.name === OWNER_FRICTION.name) ? [...measures, { ...OWNER_FRICTION }] : measures).map((measure, index) => ({
      short: shortNameOf(measure.name),
      color: MEASURE_COLORS[index % MEASURE_COLORS.length],
      ...measure,
    })),
    stages: (document.stages ?? []).map((stage: Record<string, any>) => ({
      ...stage,
      ...(stage.if ? { if: labelCondition(stage.if) } : {}),
      guid: guidFor(stage.guid, earlierStage(stage.name)?.guid, `stage:${stage.name}`),
      purpose: stage.purpose ?? '',
      steps: (stage.steps ?? []).map((step: Record<string, any>) => ({
        ...step,
        ...(step.if ? { if: labelCondition(step.if) } : {}),
        guid: guidFor(step.guid, earlierStep(stage.name, step.name)?.guid, `step:${stage.name}/${step.name}`),
        instruction: step.instruction ?? '',
        rules: (step.rules ?? []).map((ruleRef: string) => ruleRef.replace(/^rule\s+/, '')),
      })),
    })),
    policies: (document.policies ?? []).map((policy: Record<string, any>) => ({
      ...policy,
      guid: guidFor(policy.guid, earlierPolicy(policy.name)?.guid, `policy:${policy.name}`),
      rules: (policy.rules ?? []).map((rule: Record<string, any>) => ({
        ...rule,
        guid: guidFor(rule.guid, earlierPolicy(policy.name)?.rules.find((candidate) => candidate.id === rule.id)?.guid, `rule:${policy.name} ${rule.id}`),
      })),
    })),
    labels: labels.all,
    tool_captures: (document.tool_captures ?? []).map((capture: Record<string, any>) => ({
      ...capture,
      guid: guidFor(capture.guid, previous?.tool_captures.find((candidate) => candidate.name === capture.name)?.guid, `capture:${capture.name}`),
    })),
    experiments: (document.experiments ?? []).map((experiment: Record<string, any>) => ({
      hypothesis: '',
      null_hypothesis: '',
      baseline_sd: 0,
      target: null,
      judge_after: 3,
      version,
      ...experiment,
      measure: currentMeasureName(experiment.measure),
      ...(isOldMeasureName(experiment.measure) ? { rebaseline: true } : {}),
    })),
  } as WorkflowDocument
}

/**
 * The labels of a workflow document: its own, or those its inputs (or older metrics) become. An
 * input keeps the GUID it had in `previous`, as it was seeded when it was a metric.
 */
function labelsOf_(document: Record<string, any>, oldInputs: unknown, previous: WorkflowDocument | undefined, guidFor: (existing: unknown, earlier: string | undefined, seed: string) => string) {
  if (Array.isArray(document.labels)) {
    const all = document.labels.map(({ set_at: _setAt, by: _by, ...label }: Record<string, any>): WorkItemLabel => {
      const guid = guidFor(label.guid, previous?.labels.find((candidate) => candidate.name === label.name)?.guid, `label:${label.name}`)
      return { ...(label as WorkItemLabel), guid, ...(label.from_input ? { from_input: optionOriginOf(label as WorkItemLabel, previous?.labels.find((candidate) => candidate.guid === guid)) } : {}) }
    })
    return { all, converted: all.flatMap((label) => (label.from_input ? [{ ...label, from_input: label.from_input }] : [])) }
  }
  // Where an input was set (set_at, or a metric's at) and by whom are dropped: every label is Agent's, reported with any call.
  const inputs: OldInput[] = ((oldInputs ?? []) as Record<string, any>[]).map(({ at: _at, at_step: _atStep, set_at: _setAt, by: _by, categories, ...input }) => ({
    ...(input as OldInput),
    guid: guidFor(input.guid, previous?.labels.find((label) => label.from_input?.name === input.name)?.from_input?.guid, `metric:${input.name}`),
    options: input.options ?? categories,
    instruction: input.instruction ?? '',
  }))
  // An option's label has a GUID seeded from its input's; it counts as used, as every other GUID.
  const converted = labelsOfInputs(inputs, previous?.labels).map((label) => (label.guid === label.from_input.guid ? label : { ...label, guid: guidFor(label.guid, undefined, label.guid) }))
  return { all: converted, converted }
}

/**
 * Where an option's label came from, in full. A document stored before labels kept the option's
 * description and the input's instruction has them filled in: from the label of its GUID in the
 * version before, else from its description, "<option description>. <instruction> One of: ...".
 */
function optionOriginOf(label: WorkItemLabel, earlier: WorkItemLabel | undefined): NonNullable<WorkItemLabel['from_input']> {
  const origin = label.from_input!
  if (origin.option === undefined || (origin.option_description !== undefined && origin.instruction !== undefined)) return origin
  const kept = earlier?.from_input
  if (kept?.guid === origin.guid && kept.option === origin.option && kept.option_description !== undefined && kept.instruction !== undefined) {
    return { ...origin, option_description: origin.option_description ?? kept.option_description, instruction: origin.instruction ?? kept.instruction }
  }
  const told = label.description.replace(/\s*One of: [^]*$/, '')
  const end = told.search(/[.!?](\s|$)/)
  const [optionDescription, instruction] = end < 0 ? [told, ''] : [told.slice(0, told[end] === '.' ? end : end + 1), told.slice(end + 1).trim()]
  return { ...origin, option_description: origin.option_description ?? optionDescription.trim(), instruction: origin.instruction ?? instruction }
}

export { inputsReadBy }
