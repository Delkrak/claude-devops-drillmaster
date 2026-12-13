import { describeLabelsOf, evaluateCondition, parseCondition, type LabelValues } from './conditions.js'
import type { Artifact, InputAnswer, NewEvent, Position, ReportedLabel, ReportKind, SelfCheck } from './events.js'
import type { ExperimentReflection, Feedback } from './feedback.js'
import { parseKey } from './issueKey.js'
import { stepGuidAt, stepName } from './refs.js'
import { findVersion, type ProjectState, type WorkItemState } from './state.js'
import { updateOnReaching, type ItemUpdate } from './updates.js'
import type { WorkflowDocument, WorkItemLabel, WorkStep } from './workflow.js'

export class Refused extends Error {}

/**
 * A new work item's key as it is stored (issue #39): in the pattern of the project's latest
 * workflow version when it sets one, else in a built-in format. Start and update check a key they
 * set with it; keys of items already started are never checked again.
 */
export const parseNewKey = (state: Pick<ProjectState, 'workflow'>, text: string) => parseKey(text, state.workflow?.key_pattern)

export interface Decision {
  events: NewEvent[]
  answer: Record<string, unknown>
}

export type ReportArgs = {
  kind: ReportKind
  text: string
  stage?: number
  step?: number
  chosen?: string
  by?: string
  why?: string
  asked?: string
  answer?: string
}
export type GateArgs = { stage: number; step: number; self_check: SelfCheck[]; text: string }
export type DeliverArgs = { pr: string; summary: string; artifacts: Artifact[] }
export type PostMortemArgs = { keep: Feedback[]; change: Feedback[]; experiment_reflections: ExperimentReflection[] }
/** A work item runs on its own workflow version; it moves to a newer one only at an update step. */
/**
 * The workflow version a work item runs on, as the work item sees it: an Owner gate that Owner
 * approved once, and that a workflow update sent the work item back through, is a Drillmaster gate.
 */
export function workflowOfWorkItem(state: ProjectState, item: WorkItemState): WorkflowDocument {
  const workflow = findVersion(state, item.workflow_version)
  if (!workflow) throw new Error(`Work item ${item.work_item_id} runs on unknown workflow version ${item.workflow_version}`)
  const forDrillmaster = new Set(item.owner_gates_for_drillmaster)
  const judgedByOwner = (step: WorkStep) => step.gate === 'owner' && !forDrillmaster.has(step.guid)
  if (workflow.stages.every((stage) => stage.steps.every((step) => step.gate !== 'owner' || judgedByOwner(step)))) return workflow
  return {
    ...workflow,
    stages: workflow.stages.map((stage) => ({
      ...stage,
      steps: stage.steps.map((step) => (step.gate !== 'owner' || judgedByOwner(step) ? step : { ...step, gate: 'drillmaster', instruction: `${OWNER_APPROVED_ONCE} ${step.instruction}`.trim() })),
    })),
  }
}

/** What Agent reads at an Owner gate that Drillmaster now judges for Owner. */
export const OWNER_APPROVED_ONCE =
  'Owner approved this gate before a workflow update sent the work item back through it, so Drillmaster judges it for Owner this time: hand it in with one self check per rule, and Owner is not asked.'

/** An update as a tool's answer tells it. */
export const describeUpdate = (update: ItemUpdate) => ({ from_version: update.from.version, to_version: update.to.version, kept: update.kept, ...(update.went_through.length ? { went_through: update.went_through } : {}), changes: update.changes })

export function stepAt(workflow: WorkflowDocument, stage: number, step: number): WorkStep | undefined {
  return workflow.stages.find((candidate) => candidate.n === stage)?.steps.find((candidate) => candidate.n === step)
}
export function nextPosition(workflow: WorkflowDocument, stage: number, step: number): { next: Position; done: boolean } {
  const currentStage = workflow.stages.find((candidate) => candidate.n === stage)
  if (currentStage && step < currentStage.steps.length) return { next: { stage, step: step + 1 }, done: false }
  const nextStage = workflow.stages.find((candidate) => candidate.n > stage && candidate.steps.length > 0)
  if (nextStage) return { next: { stage: nextStage.n, step: 1 }, done: false }
  return { next: { stage: null, step: null }, done: true }
}

/** A work step's position with its GUID, as events record it. */
export function atStep<Stage extends number | null, Step extends number | null>(workflow: WorkflowDocument, stage: Stage, step: Step) {
  const guid = stage !== null && step !== null ? stepGuidAt(workflow, stage, step) : undefined
  return { stage, step, ...(guid ? { step_guid: guid } : {}) }
}

const describePosition = (position: Position) => (position.stage === null ? 'past the last work stage' : `work step ${position.stage}.${position.step}`)

/** An item's labels: what Agent reported, by label GUID. */
export type LabelDictionary = Readonly<Record<string, { name: string; value: boolean }>>

/**
 * The labels of a dictionary by their names in `workflow`, read by GUID, so a renamed label keeps
 * its value: the values a condition of that version reads. A label not reported is undefined.
 */
export function labelValuesOf(workflow: WorkflowDocument, labels: LabelDictionary): LabelValues {
  return Object.fromEntries(workflow.labels.map((label) => [label.name, labels[label.guid]?.value]))
}

/** A work item as it is once `patch` is reported: every test of a call reads its labels this way. */
export const withLabels = <Item extends { labels: LabelDictionary }>(item: Item, patch: readonly ReportedLabel[]): Item => ({
  ...item,
  labels: { ...item.labels, ...Object.fromEntries(patch.map((label) => [label.guid, { name: label.name, value: label.value }])) },
})

/** The entries of a patch that add or flip a label: those it leaves unchanged are dropped, neither stored nor checked. */
export const changedLabels = (labels: LabelDictionary, patch: readonly ReportedLabel[]) => patch.filter((label) => labels[label.guid]?.value !== label.value)

export const labelsReportedEvent = (workflow: WorkflowDocument, workItemId: string, at: Position, labels: readonly ReportedLabel[]): NewEvent => ({
  type: 'labels_reported',
  work_item_id: workItemId,
  ...atStep(workflow, at.stage, at.step),
  labels: [...labels],
})

const inputNameOf = (label: WorkItemLabel) => label.from_input?.name ?? label.name

/**
 * The labels an input of the tools before labels names, in the first of `workflows` that has it:
 * an input's labels, with its options, else the label of that name, yes or no.
 */
function labelsOfInputName(workflows: readonly WorkflowDocument[], name: string): { labels: WorkItemLabel[]; byOption: boolean } | undefined {
  for (const workflow of workflows) {
    const ofInput = workflow.labels.filter((label) => inputNameOf(label) === name)
    if (ofInput.length) return { labels: ofInput, byOption: ofInput.some((label) => label.from_input?.option !== undefined) }
    const own = workflow.labels.find((label) => label.name === name)
    if (own) return { labels: [own], byOption: false }
  }
  return undefined
}

/**
 * Phase 2 of round 17: the labels patch Agent's `inputs` (the tools before labels) report. A yes/no
 * input, or a label of its own name, is that label, yes or no; an option is that option's label
 * true, and the input's other labels false. A name is read in `workflows` in order: the item's own
 * version, then the project's latest, so a label a newer version adds can be reported early.
 */
export function patchOfInputs(workflows: readonly WorkflowDocument[], inputs: readonly InputAnswer[]): ReportedLabel[] {
  const patch = new Map<string, ReportedLabel>()
  for (const input of inputs) {
    const named = labelsOfInputName(workflows, input.name)
    if (!named) {
      const labels = [...new Set(workflows.flatMap((workflow) => workflow.labels.map((label) => label.name)))]
      const inputs = [...new Set(workflows.flatMap((workflow) => workflow.labels.filter((label) => label.from_input).map(inputNameOf)))]
      const known = [...(labels.length ? [`its labels are ${labels.join(', ')}`] : []), ...(inputs.length ? [`its inputs are ${inputs.join(', ')}`] : [])]
      throw new Refused(`The workflow lists no label or input "${input.name}"${known.length ? `; ${known.join('; ')}` : ''}.`)
    }
    const options = named.byOption ? named.labels.map((label) => label.from_input!.option!) : ['yes', 'no']
    if (!options.includes(input.value)) throw new Refused(`"${input.value}" is not an option of input "${input.name}": pick one of ${options.join(', ')}.`)
    for (const label of named.labels) patch.set(label.guid, { guid: label.guid, name: label.name, value: named.byOption ? label.from_input!.option === input.value : input.value === 'yes' })
  }
  return [...patch.values()]
}

/** The stage or step whose `if` can't be told: what a label not reported is needed by. */
export interface NeededBy {
  kind: 'stage' | 'step'
  guid: string
  name: string
  /** How texts name it: `step 1.3 "escalate"`, `stage 2 "refine"`. */
  ref: string
}

/** A label not reported that a stage's or step's `if` can't be told without. */
export interface LabelWait {
  guid: string
  name: string
  description: string
  /** The workflow version whose condition needs it, which defines it. */
  version: string
  needed_by: NeededBy
}

type Applicability = { applies: true } | { applies: false; why: string } | { applies: 'unknown'; waits: LabelWait[] }

/**
 * Whether a step applies to a work item with these labels: its stage's `if`, read first, and its
 * own, with names read in `workflow`. Unknown while a label it can't be told without is not reported.
 */
export function applicabilityOf(workflow: WorkflowDocument, stageNumber: number, stepNumber: number, labels: LabelValues): Applicability {
  const stage = workflow.stages.find((candidate) => candidate.n === stageNumber)!
  const step = stage.steps.find((candidate) => candidate.n === stepNumber)!
  const conditions: [NeededBy, string | undefined][] = [
    [{ kind: 'stage', guid: stage.guid, name: stage.name, ref: `stage ${stage.n} "${stage.name}"` }, stage.if],
    [{ kind: 'step', guid: step.guid, name: step.name, ref: `step ${stage.n}.${step.n} "${step.name}"` }, step.if],
  ]
  for (const [neededBy, text] of conditions) {
    if (!text) continue
    const condition = parseCondition(text)
    const result = evaluateCondition(condition, labels)
    if (result === false) return { applies: false, why: `${neededBy.ref} applies only when ${text}, and ${describeLabelsOf(condition, labels)}.` }
    if (result !== true) {
      const waits = result.missing.map((name) => {
        const label = workflow.labels.find((candidate) => candidate.name === name)
        return { guid: label?.guid ?? name, name, description: label?.description ?? '', version: workflow.version, needed_by: neededBy }
      })
      return { applies: 'unknown', waits }
    }
  }
  return { applies: true }
}

interface Walked {
  position: { next: Position; done: boolean }
  skipped: { stage: number; step: number; why: string; after: { next: Position; done: boolean } }[]
  /** The labels the step it stops at waits for, when one of them decides whether it applies. */
  waitingFor: LabelWait[]
}

/** The walk from `from` past the steps whose stage's or step's `if` is false, stopping at one that applies or can't be told. */
function walk(workflow: WorkflowDocument, from: { next: Position; done: boolean }, labels: LabelValues): Walked {
  const walked: Walked = { position: from, skipped: [], waitingFor: [] }
  while (walked.position.next.stage !== null && walked.position.next.step !== null) {
    const { stage, step } = walked.position.next
    const applicability = applicabilityOf(workflow, stage, step, labels)
    if (applicability.applies === true) break
    if (applicability.applies === 'unknown') return { ...walked, waitingFor: applicability.waits }
    const after = nextPosition(workflow, stage, step)
    walked.skipped.push({ stage, step, why: applicability.why, after })
    walked.position = after
  }
  return walked
}

const firstPosition = (workflow: WorkflowDocument): { next: Position; done: boolean } => {
  const firstStage = workflow.stages.find((stage) => stage.steps.length > 0)
  return firstStage ? { next: { stage: firstStage.n, step: 1 }, done: false } : { next: { stage: null, step: null }, done: true }
}

/** Where a work item with these labels starts: its first step that applies, or that waits for a label to tell. */
export const startPosition = (workflow: WorkflowDocument, labels: LabelValues): Position => walk(workflow, firstPosition(workflow), labels).position.next

/** Where a start with these labels goes: its first step that applies, and the labels a step it can't tell needs. */
export function startWalk(workflow: WorkflowDocument, labels: LabelValues) {
  const walked = walk(workflow, firstPosition(workflow), labels)
  return { first: firstPosition(workflow), startsAt: walked.position.next, waitingFor: walked.waitingFor }
}

export function firstApplyingPosition(workflow: WorkflowDocument, from: Position, labels: LabelValues): Position {
  return from.stage === null ? from : walk(workflow, { next: from, done: false }, labels).position.next
}

interface StepsSkipped {
  events: NewEvent[]
  position: { next: Position; done: boolean }
  skippedGuids: string[]
  waitingFor: LabelWait[]
}

function skipStepsThatDontApply(workflow: WorkflowDocument, item: WorkItemState, from: { next: Position; done: boolean }): StepsSkipped {
  const walked = walk(workflow, from, labelValuesOf(workflow, item.labels))
  return {
    events: walked.skipped.map(({ stage, step, why, after }) => ({ type: 'step_skip_decided', work_item_id: item.work_item_id, ...atStep(workflow, stage, step), accepted: true, by: 'condition', why, ...after })),
    position: walked.position,
    skippedGuids: walked.skipped.map(({ stage, step }) => stepGuidAt(workflow, stage, step)!),
    waitingFor: walked.waitingFor,
  }
}

export interface MovedOn {
  events: NewEvent[]
  next: Position
  done: boolean
  sessionDone: boolean
  update?: ItemUpdate
  /** The labels the step it stops at can't be told without: a call that makes this move is refused. */
  waitingFor: LabelWait[]
}

/**
 * Moves a work item on to `from`: past the steps that don't apply to its labels, then through the
 * update the step it lands on asks for, and past the steps of the newer version that don't apply,
 * read in that version. `doneNow` are the GUIDs of the steps done with this move. An item that is
 * `alreadyThere` only checks for an update when its step no longer applies.
 */
export function moveOn(state: ProjectState, item: WorkItemState, workflow: WorkflowDocument, from: { next: Position; done: boolean }, options: { doneNow?: readonly string[]; alreadyThere?: boolean } = {}): MovedOn {
  const first = skipStepsThatDontApply(workflow, item, from)
  const reachedAnotherStep = !options.alreadyThere || first.events.length > 0
  const update = reachedAnotherStep ? updateOnReaching(state, item, workflow, first.position.next, [...(options.doneNow ?? []), ...first.skippedGuids]) : undefined
  if (!update) {
    return { events: first.events, ...first.position, waitingFor: first.waitingFor, sessionDone: outsideSessionStages(workflow, item, first.position.next) }
  }
  const second = skipStepsThatDontApply(update.to, item, { next: update.next, done: update.done })
  return {
    events: [...first.events, update.event, ...second.events],
    ...second.position,
    update,
    waitingFor: second.waitingFor,
    sessionDone: outsideSessionStages(update.to, item, second.position.next),
  }
}

/** The steps a move skipped because their `if` wasn't met, with why. */
export const skippedByCondition = (events: readonly NewEvent[]) =>
  events.flatMap((event) => (event.type === 'step_skip_decided' && event.by === 'condition' ? [{ step: stepName(event.stage, event.step), why: event.why }] : []))

/** A label a call is waiting for, as results show it. In phase 2 of round 17 the results' field is still `waiting_for_inputs`. */
export const describeWait = (wait: LabelWait) => ({ label: wait.name, description: wait.description, needed_by: wait.needed_by.ref })
export type DescribedWait = ReturnType<typeof describeWait>

/** The answer fields of a move, as the tools give them. */
export function describeMove(moved: MovedOn) {
  const skipped = skippedByCondition(moved.events)
  return {
    next: moved.next,
    done: moved.done,
    session_done: moved.sessionDone,
    ...(skipped.length ? { skipped_by_condition: skipped } : {}),
    ...(moved.waitingFor.length ? { waiting_for_inputs: moved.waitingFor.map(describeWait) } : {}),
    ...(moved.update ? { update: describeUpdate(moved.update) } : {}),
  }
}

/** The labels and what needs them, as a refusal and a result name them. */
export const labelsWaitedFor = (waits: readonly LabelWait[]) =>
  `${waits.map((wait) => `\`${wait.name}\`${wait.description ? ` (${wait.description})` : ''}`).join(', ')}, which ${waits[0]!.needed_by.ref} needs to tell whether it applies`

/** How Agent reports labels in phase 2 of round 17: the tools before labels name them inputs. */
const HOW_TO_REPORT = 'Report them with `inputs` on this call, or with work_input (each label made from an input is reported by that input, yes or no or one of its options).'

/**
 * A call refused because a stage's or step's `if` can't be told without labels not reported. The
 * refusal is logged: `event` is the labels_needed to store, though nothing of the call is.
 */
export class LabelsNeeded extends Refused {
  constructor(
    message: string,
    readonly event: NewEvent,
  ) {
    super(message)
  }
}

/** The labels_needed of a call at `at`, of a work item, or of a start by its key. */
export function labelsNeededEvent(workflow: WorkflowDocument, of: { work_item_id: string } | { key: string }, at: Position, waits: readonly LabelWait[]): NewEvent {
  const { ref: _ref, ...neededBy } = waits[0]!.needed_by
  return { type: 'labels_needed', ...of, ...atStep(workflow, at.stage, at.step), labels: waits.map((wait) => ({ guid: wait.guid, name: wait.name })), needed_by: neededBy }
}

/** The refusal of a gate or skip whose move past its step can't be told. */
function refuseUntellableMove(workflow: WorkflowDocument, item: WorkItemState, moved: MovedOn) {
  if (!moved.waitingFor.length) return
  throw new LabelsNeeded(
    `The work item can't move past ${describePosition(item)}: it needs label ${labelsWaitedFor(moved.waitingFor)}, and they are not reported. ${HOW_TO_REPORT} Nothing is stored.`,
    labelsNeededEvent(workflow, { work_item_id: item.work_item_id }, item, moved.waitingFor),
  )
}

/**
 * The step the work item is at, judged first with the labels the call reports, wherever its labels
 * came from. True: the call goes on. Unknown: refused. False: the step is skipped as one whose
 * condition is false, and the item moves on from it; that walk gets the move test.
 */
function judgeCurrentStep(state: ProjectState, workflow: WorkflowDocument, item: WorkItemState, what: 'gate' | 'skip'): { applies: true } | { applies: false; why: string; moved: MovedOn } {
  const stage = item.stage!
  const step = item.step!
  const applicability = applicabilityOf(workflow, stage, step, labelValuesOf(workflow, item.labels))
  if (applicability.applies === true) return { applies: true }
  if (applicability.applies === 'unknown') {
    throw new LabelsNeeded(
      [
        `Whether step ${stage}.${step} applies depends on label ${labelsWaitedFor(applicability.waits)}, and they are not reported. Nothing is stored.`,
        `${HOW_TO_REPORT} When they make the step not apply, the work item moves on (work_input is enough); when they make it apply, do the step's work and hand in its gate with them.${what === 'skip' ? ' A skip is not needed for a step that does not apply.' : ''}`,
      ].join(' '),
      labelsNeededEvent(workflow, { work_item_id: item.work_item_id }, item, applicability.waits),
    )
  }
  const moved = moveOn(state, item, workflow, { next: { stage, step }, done: false }, { alreadyThere: true })
  refuseUntellableMove(workflow, item, moved)
  return { applies: false, why: applicability.why, moved }
}

/** The answer of a call whose step no longer applies: the step is skipped by its condition, and what the call brought is not kept. */
function noLongerApplies(workflow: WorkflowDocument, item: WorkItemState, judged: { why: string; moved: MovedOn }, events: readonly NewEvent[], notKept: string): Decision {
  return {
    events: [...events, ...judged.moved.events],
    answer: {
      no_longer_applies: `${judged.why[0]!.toUpperCase()}${judged.why.slice(1)}`,
      stage: item.stage,
      step: item.step,
      ...describeMove(judged.moved),
      note: `Step ${item.stage}.${item.step} no longer applies to the work item, so it is skipped by its condition: ${notKept} ${judged.moved.done ? 'Every work gate has passed. Deliver the work item.' : `Next: ${describePosition(judged.moved.next)}.`}`,
    },
  }
}

/**
 * Labels Agent reports on their own (phase 2 of round 17's work_input): they count for the steps
 * ahead, the step the item is at included. The item moves only when its step turns false.
 */
export function refuseLabelReport(item: WorkItemState) {
  refuseIfDelivered(item)
  if (item.pending_gate) throw new Refused(`The ${item.pending_gate.gate} gate of ${describePosition(item)} is pending. Report the labels once it is decided${item.pending_gate.review_failed ? ', or with `inputs` on the gate when you hand it in again' : ''}.`)
  if (item.pending_skip) throw new Refused(`A skip of step ${item.pending_skip.stage}.${item.pending_skip.step} is waiting for a decision.`)
}

export function reportLabels(state: ProjectState, item: WorkItemState, patch: readonly ReportedLabel[]): Decision {
  refuseLabelReport(item)
  const workflow = workflowOfWorkItem(state, item)
  const reported = labelsReportedEvent(workflow, item.work_item_id, item, patch)
  const labels = patch.map((label) => ({ label: label.name, value: label.value }))
  if (item.stage === null || item.step === null) return { events: [reported], answer: { labels, next: { stage: null, step: null }, done: item.gates_done, session_done: false } }
  const moved = moveOn(state, withLabels(item, patch), workflow, { next: { stage: item.stage, step: item.step }, done: false }, { alreadyThere: true })
  return { events: [reported, ...moved.events], answer: { labels, ...describeMove(moved) } }
}

/**
 * What labels a work item waits for: the step it is at can't be told without them, else the move
 * past it, as its gate or skip would make it, can't. Each with what needs it.
 */
export function waitingForLabelsOf(state: ProjectState, item: WorkItemState): LabelWait[] {
  if (item.status !== 'active' || item.stage === null || item.step === null) return []
  const workflow = workflowOfWorkItem(state, item)
  const applicability = applicabilityOf(workflow, item.stage, item.step, labelValuesOf(workflow, item.labels))
  if (applicability.applies === 'unknown') return applicability.waits
  if (item.pending_skip || (item.pending_gate && !item.pending_gate.review_failed)) return []
  const from = applicability.applies === false ? { next: { stage: item.stage, step: item.step }, done: false } : nextPosition(workflow, item.stage, item.step)
  const doneNow = applicability.applies === false ? [] : [stepGuidAt(workflow, item.stage, item.step)!]
  return moveOn(state, item, workflow, from, { doneNow, alreadyThere: applicability.applies === false }).waitingFor
}

function refuseIfDelivered(item: WorkItemState) {
  if (item.status === 'delivered') throw new Refused(`Work item ${item.work_item_id} is delivered. Only its post mortem remains.`)
}

export function recordReport(workflow: WorkflowDocument, item: WorkItemState, args: ReportArgs): Decision {
  if (args.kind === 'added_step') {
    if (item.status !== 'delivered') throw new Refused('An added step is a fix to delivered work. Before delivery, the work steps cover it.')
    if (!args.why) throw new Refused("An added step needs `why`: Owner's correction that asked for it.")
  } else {
    refuseIfDelivered(item)
  }
  if (args.kind === 'decision' && !(args.chosen && args.by && args.why)) {
    throw new Refused('A decision report needs `chosen`, `by` and `why`.')
  }
  if (args.kind === 'question' && !(args.asked && args.answer)) {
    throw new Refused('A question report needs `asked` and `answer`. Ask Drillmaster first; report it once answered.')
  }
  const { kind, text, chosen, by, why, asked, answer } = args
  const event: NewEvent = {
    type: 'work_reported',
    work_item_id: item.work_item_id,
    ...atStep(workflow, args.stage ?? item.stage, args.step ?? item.step),
    kind,
    text,
    ...(kind === 'decision' ? { chosen, by, why } : {}),
    ...(kind === 'question' ? { asked, answer } : {}),
    ...(kind === 'added_step' ? { why } : {}),
  }
  return { events: [event], answer: { recorded: kind, stage: event.stage, step: event.step } }
}

/**
 * `captureTraces` are the traces at the step whose tool captures kept output: the gate's evidence.
 * `patch` are the labels the gate reports, the entries that add or flip one: they count from now,
 * whatever the verdict, and every test of the hand-in reads them.
 */
export function handInGate(state: ProjectState, unlabelled: WorkItemState, args: GateArgs, captureTraces: readonly string[] = [], patch: readonly ReportedLabel[] = []): Decision {
  refuseIfDelivered(unlabelled)
  const workflow = workflowOfWorkItem(state, unlabelled)
  if (unlabelled.stage === null) {
    throw new Refused(
      workflow.stages.length === 0
        ? 'The workflow has no work stages, so there are no work gates. Deliver when the work is done.'
        : 'Every work gate has passed. Deliver the work item.',
    )
  }
  if (unlabelled.pending_skip) {
    throw new Refused(`Your skip of step ${unlabelled.pending_skip.stage}.${unlabelled.pending_skip.step} waits for ${unlabelled.pending_skip.decided_by === 'owner' ? "Owner's" : "Drillmaster's"} decision (work_status).`)
  }
  if (unlabelled.pending_gate && !(unlabelled.pending_gate.gate === 'drillmaster' && unlabelled.pending_gate.review_failed)) {
    throw new Refused(`The ${unlabelled.pending_gate.gate} gate of ${describePosition(unlabelled)} is pending. Wait for its verdict (work_status).`)
  }
  if (args.stage !== unlabelled.stage || args.step !== unlabelled.step) {
    throw new Refused(`The work item is at ${describePosition(unlabelled)}, not ${args.stage}.${args.step}. Work steps are carried out in order.`)
  }
  refuseOutsideSessionStages(workflow, unlabelled, args)
  const item = withLabels(unlabelled, patch)
  const reported = patch.length ? [labelsReportedEvent(workflow, item.work_item_id, item, patch)] : []
  const current = judgeCurrentStep(state, workflow, item, 'gate')
  if (!current.applies) return noLongerApplies(workflow, item, current, reported, `the hand-in was not kept${reported.length ? '; the labels are' : ''}.`)
  const step = stepAt(workflow, args.stage, args.step)!
  if (step.gate === 'owner' && args.self_check.length > 0) {
    throw new Refused(`Step ${args.stage}.${args.step} has an Owner gate: Owner judges it, against ${step.rules.length ? step.rules.join(', ') : 'what Owner wants'}. Hand it in with no self_check, and with text saying what Owner should look at.`)
  }
  const checkedRules = args.self_check.map((check) => check.rule)
  const missingRules = step.gate === 'owner' ? [] : step.rules.filter((ruleRef) => !checkedRules.includes(ruleRef))
  const unreferencedRules = checkedRules.filter((ruleRef) => !step.rules.includes(ruleRef))
  if (missingRules.length || unreferencedRules.length || new Set(checkedRules).size !== checkedRules.length) {
    throw new Refused(
      `The gate of work step ${args.stage}.${args.step} references ${step.rules.length ? step.rules.join(', ') : 'no rules'}. ` +
        'Give exactly one self check per referenced rule.' +
        (missingRules.length ? ` Missing: ${missingRules.join(', ')}.` : '') +
        (unreferencedRules.length ? ` Not referenced: ${unreferencedRules.join(', ')}.` : ''),
    )
  }

  const submitted: NewEvent = {
    type: 'gate_submitted',
    work_item_id: item.work_item_id,
    ...atStep(workflow, args.stage, args.step),
    gate: step.gate,
    self_check: args.self_check,
    text: args.text,
    ...(captureTraces.length ? { capture_traces: [...captureTraces] } : {}),
  }
  const failedCheck = step.gate === 'self' ? args.self_check.find((check) => !check.accepted) : undefined
  const passed = failedCheck ? { next: { stage: args.stage, step: args.step }, done: false } : nextPosition(workflow, args.stage, args.step)
  // The move past the step, as the verdict will make it: a self gate whose self check failed doesn't move the item, so it is not tested.
  const moved = failedCheck ? undefined : moveOn(state, item, workflow, passed, { doneNow: [step.guid] })
  if (moved) refuseUntellableMove(workflow, item, moved)
  if (step.gate !== 'self') {
    return {
      events: [...reported, submitted],
      answer: {
        verdict: 'pending',
        gate: step.gate,
        stage: args.stage,
        step: args.step,
        note: step.gate === 'owner' ? "Owner decides this gate in Owner's own words. Drillmaster reads Owner's answer when work_status is called." : 'Drillmaster is judging this gate. Check work_status.',
      },
    }
  }
  const verdict: NewEvent = {
    type: 'gate_verdict',
    work_item_id: item.work_item_id,
    ...atStep(workflow, args.stage, args.step),
    accepted: !failedCheck,
    by: 'agent',
    why: failedCheck ? `Self check failed: ${failedCheck.evidence}` : 'Self check passed.',
    rule: failedCheck?.rule ?? null,
    ...passed,
  }
  return {
    events: [...reported, submitted, verdict, ...(moved?.events ?? [])],
    answer: {
      verdict: failedCheck ? 'rejected' : 'accepted',
      by: 'agent',
      rule: failedCheck?.rule ?? null,
      why: verdict.why,
      ...(moved ? describeMove(moved) : { next: passed.next, done: false, session_done: false }),
      note: failedCheck
        ? `Fix it and submit the gate of ${args.stage}.${args.step} again. A rejection is an impediment: report what got in the way.`
        : moved!.done
          ? 'Every work gate has passed. Deliver the work item.'
          : `Next: ${describePosition(moved!.next)}.`,
    },
  }
}

export type SkipArgs = { stage: number; step: number; why: string }

/**
 * Agent asks to skip its current step, which the workflow marks as skippable. `patch` are the
 * labels the skip reports; a step they make not apply is skipped by its condition, skippable or not.
 */
export function requestSkip(state: ProjectState, unlabelled: WorkItemState, args: SkipArgs, patch: readonly ReportedLabel[] = []): Decision {
  refuseIfDelivered(unlabelled)
  if (unlabelled.pending_gate) {
    throw new Refused(`The ${unlabelled.pending_gate.gate} gate of ${describePosition(unlabelled)} is pending.${unlabelled.pending_gate.review_failed ? ' Send labels that make the step not apply with work_gate (`inputs`) when you hand it in again.' : ''}`)
  }
  if (unlabelled.pending_skip) throw new Refused(`A skip of step ${unlabelled.pending_skip.stage}.${unlabelled.pending_skip.step} is already waiting for a decision.`)
  if (args.stage !== unlabelled.stage || args.step !== unlabelled.step) {
    throw new Refused(`The work item is at ${describePosition(unlabelled)}. Only the step you are at can be skipped, not ${args.stage}.${args.step}.`)
  }
  const workflow = workflowOfWorkItem(state, unlabelled)
  refuseOutsideSessionStages(workflow, unlabelled, args)
  const item = withLabels(unlabelled, patch)
  const reported = patch.length ? [labelsReportedEvent(workflow, item.work_item_id, item, patch)] : []
  const current = judgeCurrentStep(state, workflow, item, 'skip')
  if (!current.applies) return noLongerApplies(workflow, item, current, reported, `your why was not kept (an argument goes in a decision report)${reported.length ? '; the labels are' : ''}.`)
  const step = stepAt(workflow, args.stage, args.step)!
  if (!step.skippable) throw new Refused(`Step ${args.stage}.${args.step} "${step.name}" is not skippable in workflow ${workflow.version}. Do its work and hand in its gate.`)
  refuseUntellableMove(workflow, item, moveOn(state, item, workflow, nextPosition(workflow, args.stage, args.step), { doneNow: [step.guid] }))
  const requested: NewEvent = { type: 'step_skip_requested', work_item_id: item.work_item_id, ...atStep(workflow, args.stage, args.step), decided_by: step.skippable, why: args.why }
  if (step.skippable !== 'self') {
    return {
      events: [...reported, requested],
      answer: { skip: 'pending', decided_by: step.skippable, stage: args.stage, step: args.step, note: step.skippable === 'owner' ? "Owner decides this skip in Owner's own words. Drillmaster reads Owner's answer when work_status is called." : 'Drillmaster is judging this skip.' },
    }
  }
  const decided = decideSkip(state, item, { accepted: true, by: 'agent', why: args.why })
  return { events: [...reported, requested, ...decided.events], answer: decided.answer }
}

/** The decision on a skip: an accepted one moves the work item past the step. */
export function decideSkip(state: ProjectState, item: WorkItemState, verdict: { accepted: boolean; by: 'agent' | 'drillmaster' | 'owner'; why: string; via?: 'question' | 'chat'; owner_words?: string }): Decision {
  const workflow = workflowOfWorkItem(state, item)
  const stage = item.stage!
  const stepNumber = item.step!
  const skipped = verdict.accepted ? nextPosition(workflow, stage, stepNumber) : { next: { stage, step: stepNumber }, done: false }
  const moved = verdict.accepted ? moveOn(state, item, workflow, skipped, { doneNow: [stepGuidAt(workflow, stage, stepNumber)!] }) : undefined
  return {
    events: [{ type: 'step_skip_decided', work_item_id: item.work_item_id, ...atStep(workflow, stage, stepNumber), ...verdict, ...skipped }, ...(moved?.events ?? [])],
    answer: {
      skip: verdict.accepted ? 'accepted' : 'rejected',
      by: verdict.by,
      why: verdict.why,
      stage,
      step: stepNumber,
      ...(moved ? describeMove(moved) : { next: skipped.next, done: false, session_done: false }),
    },
  }
}

/** True when `position` lies in a stage this session doesn't work on, so the session stops before it. */
export function outsideSessionStages(workflow: WorkflowDocument, item: WorkItemState, position: Position) {
  if (item.stage_guids === null || position.stage === null) return false
  const stage = workflow.stages.find((candidate) => candidate.n === position.stage)
  return stage !== undefined && !item.stage_guids.includes(stage.guid)
}

/** The stages this session works on, as Agent and Owner name them. */
export const sessionStagesOf = (workflow: WorkflowDocument, item: WorkItemState) =>
  item.stage_guids === null ? 'every stage' : workflow.stages.filter((stage) => item.stage_guids!.includes(stage.guid)).map((stage) => `stage ${stage.n} "${stage.name}"`).join(', ') || 'no stage'

function refuseOutsideSessionStages(workflow: WorkflowDocument, item: WorkItemState, position: Position) {
  if (!outsideSessionStages(workflow, item, position)) return
  throw new Refused(
    `Step ${position.stage}.${position.step} is in a stage this session doesn't work on; it works on ${sessionStagesOf(workflow, item)}. Stop here and tell Owner where the work item is. A later session takes it up with work_resume.`,
  )
}

export function refuseUndeliverable(item: WorkItemState) {
  refuseIfDelivered(item)
  if (item.pending_gate) throw new Refused(`The ${item.pending_gate.gate} gate of ${describePosition(item)} is still pending.`)
  if (!item.gates_done) throw new Refused(`The work item is at ${describePosition(item)}. Every work gate must pass before delivery.`)
}

export function deliverWorkItem(item: WorkItemState, args: DeliverArgs): Decision {
  refuseUndeliverable(item)
  return {
    events: [{ type: 'work_item_delivered', work_item_id: item.work_item_id, pr: args.pr, summary: args.summary, artifacts: args.artifacts }],
    answer: { delivered: item.work_item_id, pr: args.pr, artifacts: args.artifacts.map((artifact) => artifact.name), note: 'Now write your workflow post mortem (work_post_mortem).' },
  }
}

export function recordPostMortem(item: WorkItemState, args: PostMortemArgs): Decision {
  if (item.status !== 'delivered') throw new Refused('A workflow post mortem is written once the work item is delivered.')
  if (item.post_mortems.includes('agent')) throw new Refused('You already wrote the workflow post mortem for this work item.')
  return {
    events: [{ type: 'post_mortem_written', work_item_id: item.work_item_id, author: 'agent', ...args }],
    answer: { recorded: 'post_mortem', work_item_id: item.work_item_id },
  }
}
