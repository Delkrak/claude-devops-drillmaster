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
  for (const label of workflow.labels) parts.set(label.guid, canonicalJson(label))
  for (const capture of workflow.tool_captures) parts.set(capture.guid, canonicalJson(capture))
  // The project's own key format has no GUID: there is one, or none (issue #39).
  if (workflow.key_pattern !== undefined) parts.set(KEY_PATTERN_PART, canonicalJson(workflow.key_pattern))
  return parts
}

/** The key pattern among the parts a change touched, which are otherwise GUIDs. */
const KEY_PATTERN_PART = 'key_pattern'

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
      `This edit makes ${drifted.map(({ index, change }) => `change ${index + 1} ("${change.change}")`).join(', ')} touch other stages, steps or rules than before: their references are numbers, and this edit moves what they point at. Patch them first, or make this edit last.`,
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
    return edits.length ? edits : ['changes no stage, step or rule (only the objective, labels or captures, or the words about it)']
  } catch (error) {
    return { error: (error as Error).message }
  }
}

type Part = Record<string, unknown>

/** Everything in the workflow a change can touch, by GUID or name; a stage or step also says where it is. */
function placedParts(workflow: WorkflowDocument) {
  const parts = new Map<string, Part>()
  workflow.stages.forEach((stage, stageIndex) => {
    const { steps, n: _n, ...rest } = stage
    parts.set(stage.guid, { ...rest, after: workflow.stages[stageIndex - 1]?.guid ?? null })
    steps.forEach((step, stepIndex) => {
      const { n: _stepN, ...stepRest } = step
      parts.set(step.guid, { ...stepRest, in: stage.guid, after: steps[stepIndex - 1]?.guid ?? null })
    })
  })
  for (const policy of workflow.policies) for (const rule of policy.rules) parts.set(rule.guid, { policy: policy.name, ...rule })
  for (const label of workflow.labels) parts.set(label.guid, { ...label })
  for (const capture of workflow.tool_captures) parts.set(capture.guid, { ...capture })
  parts.set('objective', { objective: workflow.objective })
  if (workflow.key_pattern !== undefined) parts.set(KEY_PATTERN_PART, { key_pattern: workflow.key_pattern })
  for (const measure of workflow.measures ?? []) parts.set(`measure ${typeof measure === 'string' ? measure : (measure as { name: string }).name}`, typeof measure === 'string' ? { measure } : { ...(measure as object) })
  for (const experiment of workflow.experiments ?? []) parts.set(`experiment ${(experiment as { id?: number }).id ?? canonicalJson(experiment)}`, { ...(experiment as object) })
  return parts
}

/** Where a part already there sits moves when another is added or removed next to it: that is not what the change did to it. */
const PLACE_KEYS = new Set(['in', 'after'])

/**
 * What a change did: what it added (whole, with where), what it took out, and for what it changed,
 * each field it set and each list item it added or took out. Not the values after it, so a change
 * still does the same where another version changed other fields or items of the same thing.
 */
export function whatChangeDid(before: WorkflowDocument, after: WorkflowDocument) {
  const partsBefore = placedParts(before)
  const partsAfter = placedParts(after)
  const did: Record<string, unknown> = {}
  for (const key of new Set([...partsBefore.keys(), ...partsAfter.keys()])) {
    const was = partsBefore.get(key)
    const is = partsAfter.get(key)
    if (!was) did[key] = { added: is }
    else if (!is) did[key] = { removed: true }
    else {
      const fields: Record<string, unknown> = {}
      for (const field of new Set([...Object.keys(was), ...Object.keys(is)])) {
        if (PLACE_KEYS.has(field) || canonicalJson(was[field] ?? null) === canonicalJson(is[field] ?? null)) continue
        const [from, to] = [was[field], is[field]]
        if (Array.isArray(from) && Array.isArray(to)) {
          const fromItems = new Set(from.map((item) => canonicalJson(item)))
          const toItems = new Set(to.map((item) => canonicalJson(item)))
          fields[field] = { added: [...toItems].filter((item) => !fromItems.has(item)).sort(), removed: [...fromItems].filter((item) => !toItems.has(item)).sort() }
        } else fields[field] = { set: to ?? null }
      }
      if (Object.keys(fields).length) did[key] = { changed: fields }
    }
  }
  return did
}

/**
 * Checks a rebase: every change must do on the new workflow exactly what it did on the one it was
 * staged on (whatChangeDid), at the same level. A rebase only moves references; one that would
 * change what a change does is refused, naming it. Returns the staged result on the new workflow.
 */
export function checkRebase(oldBase: WorkflowDocument, oldChanges: readonly StagedChange[], newBase: WorkflowDocument, newChanges: readonly StagedChange[]): StagedResult {
  const result = applyStagedChanges(newBase, newChanges)
  const didEach = (base: WorkflowDocument, changes: readonly StagedChange[]) => {
    let workflow = base
    return changes.map((change) => {
      const ops = parseOps(change.ops)
      const next = { ...applyWorkflowOps(workflow, ops, guidsOf(change)), version: base.version }
      const did = { did: canonicalJson(whatChangeDid(workflow, next)), level: levelOfOps(ops) }
      workflow = next
      return did
    })
  }
  const was = didEach(oldBase, oldChanges)
  const is = didEach(newBase, newChanges)
  const differ = newChanges.map((change, index) => ({ change, index })).filter(({ index }) => was[index]!.did !== is[index]!.did || was[index]!.level !== is[index]!.level)
  if (differ.length) {
    throw new InvalidChange(
      `Not rebased: on workflow ${newBase.version}, ${differ.map(({ index, change }) => `change ${index + 1} ("${change.change}")`).join(', ')} would do something else than it did on ${oldBase.version}. A rebase only moves references. Take ${differ.length === 1 ? 'that change' : 'those changes'} out and add ${differ.length === 1 ? 'it' : 'them'} again on the new workflow, each with Owner's yes (workflow_stage remove, rebase, then add).`,
    )
  }
  return result
}

/**
 * The workflow version the current hand-in makes, which Owner approves by naming (issue #64): stored
 * at hand-in since 0.23, computed for older hand-ins, and undefined when the changes no longer apply.
 * It means something only while the staged change is on the current workflow version.
 */
export function handInVersion(state: ProjectState): string | undefined {
  const staged = state.staged
  if (!staged?.hand_in) return undefined
  if (staged.hand_in.version) return staged.hand_in.version
  const base = findVersion(state, staged.base_version) ?? state.workflow
  if (!base) return undefined
  try {
    return applyStagedChanges(base, staged.changes).workflow.version
  } catch {
    return undefined
  }
}

/** How Owner is asked about the current hand-in: by the workflow version it makes, with its number. */
export function handInName(state: ProjectState): string {
  const n = state.staged?.hand_in?.n
  const version = handInVersion(state)
  return version ? `workflow ${version} (hand-in ${n})` : `hand-in ${n}`
}

/** Whether words name this workflow version exactly: 1.1.0, not 11.1.0, 0.1.1.0, 1.1.01 or 1.1.0.1 (issue #64). */
export function namesVersion(words: string, version: string) {
  return new RegExp(`(?<![\\d.])${version.replace(/\./g, '\\.')}(?!\\.?\\d)`).test(words)
}
