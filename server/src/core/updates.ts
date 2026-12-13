import { conditionText, mapLabels, parseCondition } from './conditions.js'
import type { NewEvent, Position } from './events.js'
import { refOfGuid, stepName } from './refs.js'
import { findVersion, type ProjectState, type WorkItemState } from './state.js'
import { compareVersions, findRule, type VersionLevel, type WorkflowDocument, type WorkStage, type WorkStep } from './workflow.js'

export type UpdateLevel = VersionLevel | 'none'

const LEVEL_RANK: Record<VersionLevel, number> = { patch: 0, minor: 1, major: 2 }

/** How much a later version differs from an earlier one: the highest part of the version that changed. */
export function levelBetween(from: string, to: string): VersionLevel | null {
  if (compareVersions(to, from) <= 0) return null
  const [fromMajor, fromMinor] = from.split('.')
  const [toMajor, toMinor] = to.split('.')
  if (fromMajor !== toMajor) return 'major'
  return fromMinor !== toMinor ? 'minor' : 'patch'
}

function findStep(workflow: WorkflowDocument, guid: string): { stage: WorkStage; step: WorkStep } | undefined {
  for (const stage of workflow.stages) {
    const step = stage.steps.find((candidate) => candidate.guid === guid)
    if (step) return { stage, step }
  }
  return undefined
}

/** JSON with keys in one order, so two documents compare equal however their keys were written. */
export const canonicalJson = (value: unknown): string =>
  JSON.stringify(value, (_key, field: unknown) =>
    field && typeof field === 'object' && !Array.isArray(field) ? Object.fromEntries(Object.entries(field).sort(([a], [b]) => a.localeCompare(b))) : field,
  )

const withoutNumber = ({ n: _n, ...rest }: { n: number } & Record<string, unknown>) => canonicalJson(rest)

/**
 * A step with the labels its `if` names given by GUID, as `workflow` lists them: a label renamed, or
 * named differently in two versions as an input's option, leaves the step unchanged.
 */
const withLabelsByGuid = (workflow: WorkflowDocument, step: WorkStep) =>
  step.if ? { ...step, if: conditionText(mapLabels(parseCondition(step.if), (name) => workflow.labels.find((label) => label.name === name)?.guid ?? name)) } : step

/** The work policies a step's rules belong to, as they are in `workflow`. */
const policiesOf = (workflow: WorkflowDocument, step: WorkStep) =>
  [...new Set(step.rules.map((ruleRef) => findRule(workflow, ruleRef)?.policy))].map((name) => canonicalJson(workflow.policies.find((policy) => policy.name === name) ?? null))

/** A step is the same when it, its stage and the policies its rules belong to are unchanged. */
export function stepUnchanged(from: WorkflowDocument, to: WorkflowDocument, guid: string) {
  const before = findStep(from, guid)
  const after = findStep(to, guid)
  if (!before || !after) return false
  return (
    withoutNumber(withLabelsByGuid(from, before.step)) === withoutNumber(withLabelsByGuid(to, after.step)) &&
    before.stage.guid === after.stage.guid &&
    before.stage.name === after.stage.name &&
    before.stage.purpose === after.stage.purpose &&
    policiesOf(from, before.step).join() === policiesOf(to, after.step).join()
  )
}

export interface ItemUpdate {
  event: NewEvent & { type: 'work_item_updated' }
  from: WorkflowDocument
  to: WorkflowDocument
  kept: string[]
  /** Steps a go-through change touched that the item keeps as it did them, or doesn't go back for. */
  went_through: string[]
  next: Position
  done: boolean
  changes: string[]
}

/**
 * The versions since `from`, as open work items take them. A step a go-through change touched, and
 * no redo change, is gone through: an item keeps it as it was. Any redo version makes the item wait
 * for a step whose update level allows it; with only go-through versions, it updates at its next step.
 */
function openItemsAnswer(state: ProjectState, from: WorkflowDocument, latest: WorkflowDocument) {
  const since = state.versions.filter((version) => compareVersions(version.version, from.version) > 0 && compareVersions(version.version, latest.version) <= 0)
  const redone = new Set<string>()
  const goneThrough = new Set<string>()
  let before = from
  for (const version of since) {
    const allowed = new Set(state.goThrough[version.version] ?? [])
    for (const guid of version.stages.flatMap((stage) => stage.steps.map((step) => step.guid))) {
      if (stepUnchanged(before, version, guid)) continue
      if (allowed.has(guid)) goneThrough.add(guid)
      else redone.add(guid)
    }
    before = version
  }
  // The strictest answer wins, per step.
  for (const guid of redone) goneThrough.delete(guid)
  return { goneThrough, onlyGoThrough: since.length > 0 && since.every((version) => state.goThroughVersions.includes(version.version)) }
}

/**
 * Checks the update a work item reaching `next` is due. The step it reaches says, in the item's own
 * workflow version, how big a newer version must be to update to it; when every newer version lets
 * open items go through, any step not marked `update: none` takes it. On an update the item moves to
 * the latest version and keeps every step it passed or skipped that is unchanged or gone through,
 * from the first step on; it resumes at the first step that is not, even one before where it was. A
 * step a go-through change added behind it, it doesn't go back for.
 */
export function updateOnReaching(state: ProjectState, item: WorkItemState, itemWorkflow: WorkflowDocument, next: Position, doneNow: readonly string[] = []): ItemUpdate | undefined {
  const latest = state.workflow
  // Compared as written: the work item's view of its version turns some Owner gates into Drillmaster gates.
  const from = findVersion(state, itemWorkflow.version) ?? itemWorkflow
  if (!latest || next.stage === null || next.step === null) return undefined
  const reached = from.stages.find((stage) => stage.n === next.stage)?.steps.find((step) => step.n === next.step)
  const newer = levelBetween(from.version, latest.version)
  if (!newer) return undefined
  const { goneThrough, onlyGoThrough } = openItemsAnswer(state, from, latest)
  if (onlyGoThrough) {
    if (reached?.update === 'none') return undefined
  } else {
    const wanted = reached?.update ?? 'none'
    if (wanted === 'none' || LEVEL_RANK[newer] < LEVEL_RANK[wanted]) return undefined
  }

  const done = new Set([...item.passed_step_guids, ...item.skipped_step_guids, ...doneNow])
  const latestSteps = latest.stages.flatMap((stage) => stage.steps.map((step) => ({ stage, step })))
  const lastDone = latestSteps.findLastIndex(({ step }) => done.has(step.guid))
  const isNew = (guid: string) => !findStep(from, guid)
  const kept: string[] = []
  const wentThrough: string[] = []
  let resumesAt: Position & { step_guid?: string } = { stage: null, step: null }
  for (const [index, { stage, step }] of latestSteps.entries()) {
    if (done.has(step.guid) && stepUnchanged(from, latest, step.guid)) {
      kept.push(step.guid)
      continue
    }
    if (goneThrough.has(step.guid) && (done.has(step.guid) || (isNew(step.guid) && index < lastDone))) {
      kept.push(step.guid)
      wentThrough.push(step.guid)
      continue
    }
    resumesAt = { stage: stage.n, step: step.n, step_guid: step.guid }
    break
  }
  const finished = resumesAt.stage === null
  return {
    event: { type: 'work_item_updated', work_item_id: item.work_item_id, from_version: from.version, to_version: latest.version, kept, resumes_at: resumesAt, done: finished },
    from,
    to: latest,
    kept: kept.map((guid) => refOfGuid(latest, guid)!.name),
    went_through: wentThrough.map((guid) => refOfGuid(latest, guid)!.name),
    next: { stage: resumesAt.stage, step: resumesAt.step },
    done: finished,
    changes: describeWorkflowChange(from, latest),
  }
}

/** What changed in the work steps between two versions, matched by GUID. */
export function describeWorkflowChange(from: WorkflowDocument, to: WorkflowDocument) {
  const lines: string[] = []
  const stepsOf = (workflow: WorkflowDocument) => workflow.stages.flatMap((stage) => stage.steps.map((step) => ({ label: stepName(stage.n, step.n), step })))
  const before = stepsOf(from)
  for (const { label, step } of stepsOf(to)) {
    const earlier = before.find((candidate) => candidate.step.guid === step.guid)
    if (!earlier) lines.push(`- new: step ${label} "${step.name}" (${step.gate} gate)`)
    else if (!stepUnchanged(from, to, step.guid)) lines.push(`- changed: step ${label} "${step.name}"${earlier.label !== label ? ` (was ${earlier.label})` : ''}`)
    else if (earlier.label !== label) lines.push(`- moved: step ${label} "${step.name}" (was ${earlier.label})`)
  }
  for (const { label, step } of before) if (!findStep(to, step.guid)) lines.push(`- removed: step ${label} "${step.name}"`)
  return lines.length ? lines : ['- the work steps are the same']
}
