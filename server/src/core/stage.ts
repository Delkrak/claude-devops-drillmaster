import { z } from 'zod'
import { workflowEdits } from './changesPage.js'
import type { StagedChange } from './events.js'
import { guidFromSeed } from './refs.js'
import { findVersion, type ProjectState } from './state.js'
import { applyWorkflowOps, InvalidChange, levelOfOps, WorkflowOp } from './retro.js'
import { canonicalJson, stepUnchanged } from './updates.js'
import { bumpVersion, type VersionLevel, type WorkflowDocument } from './workflow.js'

/** What one staged change did to the workflow: the GUIDs of what it added, changed or removed. */
export interface ChangeEffect {
  touched: string[]
  steps: string[]
}

const parseOps = (ops: unknown[]) => z.array(WorkflowOp).min(1).parse(ops)

/** New stages, steps and rules of a change take GUIDs from the event that added it, so every reading agrees. */
const guidsOf = (change: Pick<StagedChange, 'added_by'>) => {
  let count = 0
  return () => guidFromSeed(`${change.added_by}#${count++}`)
}

const stepsOf = (workflow: WorkflowDocument) => workflow.stages.flatMap((stage) => stage.steps.map((step) => step.guid))

/** Everything with a GUID in the workflow, as it reads: what a change touched is what reads differently after it. */
function partsOf(workflow: WorkflowDocument) {
  const parts = new Map<string, string>()
  for (const stage of workflow.stages) {
    const { steps, n: _n, ...rest } = stage
    parts.set(stage.guid, canonicalJson(rest))
    for (const step of steps) {
      const { n: _stepN, ...stepRest } = step
      parts.set(step.guid, canonicalJson(stepRest))
    }
  }
  for (const policy of workflow.policies) for (const rule of policy.rules) parts.set(rule.guid, canonicalJson({ policy: policy.name, ...rule }))
  for (const input of workflow.inputs) parts.set(input.guid, canonicalJson(input))
  for (const capture of workflow.tool_captures) parts.set(capture.guid, canonicalJson(capture))
  return parts
}

export function effectOf(before: WorkflowDocument, after: WorkflowDocument): ChangeEffect {
  const partsBefore = partsOf(before)
  const partsAfter = partsOf(after)
  const touched = [...new Set([...partsBefore.keys(), ...partsAfter.keys()])].filter((guid) => partsBefore.get(guid) !== partsAfter.get(guid)).sort()
  const steps = [...new Set([...stepsOf(before), ...stepsOf(after)])].filter((guid) => !stepUnchanged(before, after, guid)).sort()
  return { touched, steps }
}

export interface StagedResult {
  /** The workflow after every change, versioned as the base version bumped by the changes' level. */
  workflow: WorkflowDocument
  level: VersionLevel
  effects: ChangeEffect[]
}

/**
 * The staged changes applied in order to the workflow they were staged on, each with what it did.
 * Throws InvalidChange naming the change that doesn't apply.
 */
export function applyStagedChanges(base: WorkflowDocument, changes: readonly Pick<StagedChange, 'change' | 'ops' | 'added_by'>[]): StagedResult {
  let workflow = base
  const effects: ChangeEffect[] = []
  const allOps: WorkflowOp[] = []
  for (const [index, change] of changes.entries()) {
    let ops: WorkflowOp[]
    try {
      ops = parseOps(change.ops)
      const after = { ...applyWorkflowOps(workflow, ops, guidsOf(change)), version: base.version }
      effects.push(effectOf(workflow, after))
      workflow = after
    } catch (error) {
      const why = error instanceof z.ZodError ? z.prettifyError(error) : (error as Error).message
      throw new InvalidChange(`Change ${index + 1} ("${change.change}") doesn't apply: ${why}`)
    }
    allOps.push(...ops)
  }
  const level = levelOfOps(allOps)
  return { workflow: { ...workflow, version: allOps.length ? bumpVersion(base.version, level) : base.version }, level, effects }
}

/**
 * Checks an edit of the staged change: every change must still apply, and every change after the
 * edited one must touch the same stages, steps and rules as before it. A step reference is a number,
 * so an edit that adds or removes a step can make a later change hit another step: that is refused,
 * naming the changes whose references to fix. `checkFrom` is the first change in `after` that must be
 * unchanged in effect: after an amended one, or where a removed one was.
 */
export function checkEdit(base: WorkflowDocument, before: readonly StagedChange[], after: readonly StagedChange[], checkFrom: number): StagedResult {
  const result = applyStagedChanges(base, after)
  if (!before.length) return result
  const earlier = applyStagedChanges(base, before)
  const effectByAdd = new Map(before.map((change, index) => [change.added_by, earlier.effects[index]!]))
  const drifted = after
    .map((change, index) => ({ change, index, effect: result.effects[index]! }))
    .filter(({ index }) => index >= checkFrom)
    .filter(({ change, effect }) => {
      const was = effectByAdd.get(change.added_by)
      return was && was.touched.join() !== effect.touched.join()
    })
  if (drifted.length) {
    throw new InvalidChange(
      `This edit makes ${drifted.map(({ index, change }) => `change ${index + 1} ("${change.change}")`).join(', ')} touch other stages, steps or rules than before: their references are numbers, and this edit moves what they point at. Amend them first, or make this edit last.`,
    )
  }
  return result
}

/** The steps the open work items go through: touched by a go-through change, and by no redo change. */
export function goThroughSteps(changes: readonly Pick<StagedChange, 'open_items'>[], effects: readonly ChangeEffect[]) {
  const redone = new Set(effects.flatMap((effect, index) => (changes[index]!.open_items === 'redo' ? effect.steps : [])))
  return [...new Set(effects.flatMap((effect, index) => (changes[index]!.open_items === 'go_through' ? effect.steps : [])))].filter((guid) => !redone.has(guid)).sort()
}

/**
 * What Agent's waiting question would do to the workflow, in words: the edit applied to a copy of
 * the staged change, and the workflow after it compared with the workflow after the staged change.
 */
export function stagedAskEffect(state: ProjectState): string[] | { error: string } {
  const ask = state.stageAsk
  if (!ask || !state.workflow) return []
  const base = findVersion(state, state.staged?.base_version ?? ask.on_version) ?? state.workflow
  const changes = state.staged?.changes ?? []
  const edit = ask.staging
  const asked =
    edit.action === 'add'
      ? [...changes, { change: edit.change ?? '', purpose: edit.purpose ?? '', ops: edit.ops ?? [], open_items: edit.open_items ?? 'redo', added_by: ask.event }]
      : edit.action === 'remove'
        ? changes.filter((_change, index) => index !== (edit.n ?? 0) - 1)
        : changes.map((change, index) => (index === (edit.n ?? 0) - 1 ? { ...change, ...(edit.ops ? { ops: edit.ops } : {}) } : change))
  try {
    const before = changes.length ? applyStagedChanges(base, changes).workflow : base
    const after = applyStagedChanges(base, asked).workflow
    const edits = workflowEdits(before, after).map((edited) => `${edited.what} ${edited.ref}${edited.name ? ` "${edited.name}"` : ''}${edited.was ? ` (was ${edited.was})` : ''}`)
    return edits.length ? edits : ['changes no stage, step or rule (only the objective, inputs or captures, or the words about it)']
  } catch (error) {
    return { error: (error as Error).message }
  }
}
