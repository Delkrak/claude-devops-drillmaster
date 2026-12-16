import { describeLabelsOf, evaluateCondition, parseCondition, type LabelValues } from './conditions.js'
import type { DrillmasterEvent, NewEvent, Position, ReportedLabel, ReportKind, SelfCheck } from './events.js'
import type { ExperimentReflection, Feedback } from './feedback.js'
import { parseKey, sameKey } from './issueKey.js'
import { stepGuidAt, stepName } from './refs.js'
import { findVersion, heldItemOf, type ProjectState, type WorkItemState } from './state.js'
import { updateOnReaching, type ItemUpdate } from './updates.js'
import type { WorkflowDocument, WorkStage, WorkStep } from './workflow.js'

export { firstClosingOf, ITEM_MOVES, lastMoveOf } from './closing.js'

export class Refused extends Error {}

/** A start or resume refused because its session holds another open work item (issue #54), with the event that records it. */
export class SessionHoldsItem extends Refused {
  constructor(
    message: string,
    readonly event: NewEvent,
  ) {
    super(message)
  }
}

export const ONE_ITEM_PER_SESSION = 'One session works on one work item at a time.'

/** When each session was last active: the time of its latest work trace. */
export function sessionsLastActive(events: readonly DrillmasterEvent[]) {
  const last = new Map<string, string>()
  for (const event of events) if (event.type === 'work_trace' && event.at > (last.get(event.session_id) ?? '')) last.set(event.session_id, event.at)
  return last
}

/** Whether an open work item is stopped or held, in words (issue #54): `stopped <when>: <why>`, or `held by a session, last active <when>`. */
export function holdingOf(item: WorkItemState, lastActive: ReadonlyMap<string, string>): { stopped?: string; held?: string } {
  if (item.status !== 'active') return {}
  if (item.stopped) return { stopped: `stopped ${item.stopped.at}: ${item.stopped.why.trim().split('\n')[0]!.trim()}` }
  if (item.held_by) return { held: `held by a session, last active ${lastActive.get(item.held_by) ?? 'at an unknown time'}` }
  return {}
}

/** A work item as the texts about holding name it: by key and title, never by its work item id. */
export const heldNameOf = (item: WorkItemState) => (item.key ? item.key : `"${item.title}"`)

/** What of the work item waits on Owner, if anything: its Owner gate, or Owner's decision on a skip. */
export function waitsOnOwner(item: WorkItemState) {
  if (item.pending_gate?.gate === 'owner') return "Owner's gate"
  if (item.pending_skip?.decided_by === 'owner') return "Owner's decision on a skip"
  return undefined
}

/**
 * Refuses a start or resume in a session that holds another open work item (issue #54). `named`:
 * what the call named, for the record; `namesHeld`: whether it names the item the session holds,
 * which a resume may take up again.
 */
export function refuseIfSessionHolds(
  state: ProjectState,
  sessionId: string | undefined,
  tool: 'work_item_start' | 'work_item_resume',
  named: { key?: string; work_item_id?: string },
  namesHeld: (held: WorkItemState) => boolean = () => false,
) {
  if (!sessionId) return
  const held = heldItemOf(state, sessionId)
  if (!held || namesHeld(held)) return
  const name = heldNameOf(held)
  const at = held.stage === null ? 'past its last work step' : `at work step ${held.stage}.${held.step}`
  const waits = waitsOnOwner(held)
  const message = [
    `This session holds work item ${name}${held.key ? ` "${held.title}"` : ''}, ${at}.`,
    ...(waits ? [`${name} waits for ${waits}; Owner can decide it here now, or stop ${name} first to work on something else and decide it after ${name} is resumed.`] : []),
    `${ONE_ITEM_PER_SESSION} Deliver it (work_item_deliver), ask Owner whether to abandon it (work_item_abandon), or stop it (work_item_stop, with why) first. Then start or resume.`,
  ].join('\n')
  throw new SessionHoldsItem(message, {
    type: 'take_up_refused',
    session_id: sessionId,
    tool,
    ...(named.key !== undefined ? { key: named.key.trim() } : {}),
    ...(named.work_item_id !== undefined ? { work_item_id: named.work_item_id } : {}),
    held: { work_item_id: held.work_item_id, key: held.key },
  })
}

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
  why?: string
}
export type GateArgs = { stage: number; step: number; self_check: SelfCheck[]; text: string }
export type PostMortemArgs = { keep: Feedback[]; change: Feedback[]; experiment_reflections: ExperimentReflection[] }

/**
 * The one step of a work item whose workflow has no stages yet: `0.1 "do the work"`, a self gate
 * with no rules (issue #39). Its stage and step have no GUID, so its events carry stage 0 and step 1
 * and no step_guid.
 */
export const BUILT_IN_STEP = { stage: 0, step: 1, name: 'do the work' } as const
const BUILT_IN_STAGE: WorkStage = {
  guid: '',
  n: BUILT_IN_STEP.stage,
  name: 'the work',
  purpose: 'The workflow has no work stages yet: do your best, and Owner steps in where needed.',
  steps: [
    {
      guid: '',
      n: BUILT_IN_STEP.step,
      name: BUILT_IN_STEP.name,
      instruction: 'The workflow has no work stages yet: do the work as well as you can, and hand in this gate when it is done.',
      gate: 'self',
      rules: [],
      report: ['what you did, and how you checked it'],
    },
  ],
}

/** A workflow as a work item runs it: one with no stages yet has the built-in step. */
export const withBuiltInStep = (workflow: WorkflowDocument): WorkflowDocument => (workflow.stages.length ? workflow : { ...workflow, stages: [BUILT_IN_STAGE] })

/** A work item runs on its own workflow version; it moves to a newer one only at an update step. */
/**
 * The workflow version a work item runs on, as the work item sees it: an Owner gate that Owner
 * approved once, and that a workflow update sent the work item back through, is a Drillmaster gate.
 * A version with no stages has the built-in step.
 */
export function workflowOfWorkItem(state: ProjectState, item: WorkItemState): WorkflowDocument {
  const found = findVersion(state, item.workflow_version)
  if (!found) throw new Error(`Work item ${item.work_item_id} runs on unknown workflow version ${item.workflow_version}`)
  const workflow = withBuiltInStep(found)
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

/**
 * The labels patch a call reports, `{name: true|false}`, by label GUID. A name is read in `workflows`
 * in order: the item's own version, then the project's latest, so a label a newer version adds can
 * be reported before the item reaches it. A name none of them lists is refused.
 */
export function patchOfLabels(workflows: readonly WorkflowDocument[], labels: Readonly<Record<string, boolean>>): ReportedLabel[] {
  const patch = new Map<string, ReportedLabel>()
  for (const [name, value] of Object.entries(labels)) {
    const label = workflows.map((workflow) => workflow.labels.find((candidate) => candidate.name === name)).find((candidate) => candidate !== undefined)
    if (!label) {
      const known = [...new Set(workflows.flatMap((workflow) => workflow.labels.map((candidate) => candidate.name)))]
      throw new Refused(`The workflow lists no label "${name}"; ${known.length ? `its labels are ${known.join(', ')}` : 'it lists no labels'}. Nothing is stored.`)
    }
    patch.set(label.guid, { guid: label.guid, name: label.name, value })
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

/** A label a call is waiting for, as results show it (`waiting_for_labels`). */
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
    ...(moved.waitingFor.length ? { waiting_for_labels: moved.waitingFor.map(describeWait) } : {}),
    ...(moved.update ? { update: describeUpdate(moved.update) } : {}),
  }
}

/** The labels and what needs them, as a refusal and a result name them. */
export const labelsWaitedFor = (waits: readonly LabelWait[]) =>
  `${waits.map((wait) => `\`${wait.name}\`${wait.description ? ` (${wait.description})` : ''}`).join(', ')}, which ${waits[0]!.needed_by.ref} needs to tell whether it applies`

/** The call that moves the work item, as a refusal names it. */
type MovingCall = 'gate' | 'skip'
const TOOL_OF_CALL: Record<MovingCall, string> = { gate: 'work_item_gate', skip: 'work_item_skip' }

/** How Agent reports labels: with the call that moves the work item, which is accepted with them. */
const howToReport = (what: MovingCall) => `Send them with this call (${TOOL_OF_CALL[what]}), as \`labels: {"<name>": true}\` or false.`

/**
 * Which call carries labels a step can't be told without, naming only a call accepted then: while a
 * Drillmaster gate whose review failed is pending, a skip is refused, so the labels go with the gate.
 */
const whichCall = (what: MovingCall, gatePending: boolean) =>
  gatePending
    ? 'Send them with work_item_gate (`labels`) as you hand the gate in again: when they make the step not apply, it is skipped by its condition and the hand-in is not kept; when they make it apply, the gate is judged.'
    : `${howToReport(what)} When they make the step you are at not apply, send them with work_item_skip (the step need not be skippable for that); when they make it apply, do the step's work and send them with its gate (work_item_gate).`

/** What a result says once every work gate has passed. */
export const DELIVER_LINE = 'Every work gate has passed. Deliver the work item with your post mortem: work_item_deliver({token, post_mortem: {keep, change}}), two or three lines in all.'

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
function refuseUntellableMove(workflow: WorkflowDocument, item: WorkItemState, moved: MovedOn, what: MovingCall) {
  if (!moved.waitingFor.length) return
  throw new LabelsNeeded(
    `The work item can't move past ${describePosition(item)}: it needs label ${labelsWaitedFor(moved.waitingFor)}, and they are not reported. ${howToReport(what)} Nothing is stored.`,
    labelsNeededEvent(workflow, { work_item_id: item.work_item_id }, item, moved.waitingFor),
  )
}

/**
 * The step the work item is at, judged first with the labels the call reports, wherever its labels
 * came from. True: the call goes on. Unknown: refused. False: the step is skipped as one whose
 * condition is false, and the item moves on from it; that walk gets the move test.
 */
function judgeCurrentStep(state: ProjectState, workflow: WorkflowDocument, item: WorkItemState, what: MovingCall): { applies: true } | { applies: false; why: string; moved: MovedOn } {
  const stage = item.stage!
  const step = item.step!
  const applicability = applicabilityOf(workflow, stage, step, labelValuesOf(workflow, item.labels))
  if (applicability.applies === true) return { applies: true }
  if (applicability.applies === 'unknown') {
    throw new LabelsNeeded(
      [
        `Whether step ${stage}.${step} applies depends on label ${labelsWaitedFor(applicability.waits)}, and they are not reported. Nothing is stored.`,
        `${whichCall(what, item.pending_gate !== null)}${what === 'skip' ? ' A skip that sends labels making the step not apply is not judged: the step is skipped by its condition.' : ''}`,
      ].join(' '),
      labelsNeededEvent(workflow, { work_item_id: item.work_item_id }, item, applicability.waits),
    )
  }
  const moved = moveOn(state, item, workflow, { next: { stage, step }, done: false }, { alreadyThere: true })
  refuseUntellableMove(workflow, item, moved, what)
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
      note: `Step ${item.stage}.${item.step} no longer applies to the work item, so it is skipped by its condition: ${notKept} ${judged.moved.done ? DELIVER_LINE : `Next: ${describePosition(judged.moved.next)}.`}`,
    },
  }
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

/** What an abandoned work item says when a call would change it (issue #44). */
export const abandonedLine = (item: WorkItemState) =>
  `Work item ${item.work_item_id} was abandoned${item.abandoned ? ` (${firstLine(item.abandoned.why)})` : ''}: it doesn't change any more. Reopening a closed work item isn't possible yet.`

const firstLine = (text: string) => text.trim().split('\n')[0]!.trim()

/** A closed work item takes no more work: a delivered one only a fix Owner asked for, an abandoned one nothing. */
function refuseIfClosed(item: WorkItemState) {
  if (item.status === 'abandoned') throw new Refused(abandonedLine(item))
  if (item.status === 'delivered') throw new Refused(`Work item ${item.work_item_id} is delivered: only an added_step report, a fix Owner asked for, goes on it now.`)
  refuseIfStopped(item)
}

/** Work on an open item that was stopped takes nothing until it is resumed (issue #54); a closed one gets the closed message. */
function refuseIfStopped(item: WorkItemState) {
  if (item.status === 'active' && item.stopped) throw new Refused(`You stopped work item ${heldNameOf(item)} (${firstLine(item.stopped.why)}). Resume it (work_item_resume) to go on.`)
}

export function recordReport(workflow: WorkflowDocument, item: WorkItemState, args: ReportArgs): Decision {
  if (args.kind === 'added_step') {
    if (item.status === 'abandoned') throw new Refused(`${abandonedLine(item)} An added step is a fix to delivered work.`)
    if (item.status !== 'delivered') throw new Refused('An added step is a fix to delivered work. Before delivery, the work steps cover it.')
    if (!args.why) throw new Refused("An added step needs `why`: Owner's correction that asked for it.")
  } else {
    refuseIfClosed(item)
  }
  if (args.kind === 'decision' && !args.why?.trim()) {
    throw new Refused('A decision report needs `why`. Its text says what was chosen and by whom.')
  }
  const { kind, text, why } = args
  const event: NewEvent = {
    type: 'work_reported',
    work_item_id: item.work_item_id,
    ...atStep(workflow, args.stage ?? item.stage, args.step ?? item.step),
    kind,
    text,
    ...((kind === 'decision' || kind === 'added_step') && why ? { why } : {}),
  }
  return { events: [event], answer: { recorded: kind, stage: event.stage, step: event.step } }
}

/**
 * `captureTraces` are the traces at the step whose tool captures kept output: the gate's evidence.
 * `patch` are the labels the gate reports, the entries that add or flip one: they count from now,
 * whatever the verdict, and every test of the hand-in reads them.
 */
export function handInGate(state: ProjectState, unlabelled: WorkItemState, args: GateArgs, captureTraces: readonly string[] = [], patch: readonly ReportedLabel[] = []): Decision {
  refuseIfClosed(unlabelled)
  const workflow = workflowOfWorkItem(state, unlabelled)
  if (unlabelled.stage === null) {
    throw new Refused(
      DELIVER_LINE,
    )
  }
  if (unlabelled.pending_skip) {
    throw new Refused(`Your skip of step ${unlabelled.pending_skip.stage}.${unlabelled.pending_skip.step} waits for ${unlabelled.pending_skip.decided_by === 'owner' ? "Owner's" : "Drillmaster's"} decision (work_item_status).`)
  }
  if (unlabelled.pending_gate && !(unlabelled.pending_gate.gate === 'drillmaster' && unlabelled.pending_gate.review_failed)) {
    throw new Refused(`The ${unlabelled.pending_gate.gate} gate of ${describePosition(unlabelled)} is pending. Wait for its verdict (work_item_status).`)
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
    throw new Refused(`Step ${args.stage}.${args.step} has an Owner gate: Owner judges it, against ${step.rules.length ? step.rules.join(', ') : 'what Owner wants'}. Hand it in with no self_check_report, and with text saying what Owner should look at.`)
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
  if (moved) refuseUntellableMove(workflow, item, moved, 'gate')
  if (step.gate !== 'self') {
    return {
      events: [...reported, submitted],
      answer: {
        verdict: 'pending',
        gate: step.gate,
        stage: args.stage,
        step: args.step,
        note: step.gate === 'owner' ? "Owner decides this gate in Owner's own words. Drillmaster reads Owner's answer when work_item_status is called." : 'Drillmaster is judging this gate. Check work_item_status.',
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
          ? DELIVER_LINE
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
  refuseIfClosed(unlabelled)
  if (unlabelled.pending_gate) {
    throw new Refused(`The ${unlabelled.pending_gate.gate} gate of ${describePosition(unlabelled)} is pending.${unlabelled.pending_gate.review_failed ? ' Send labels that make the step not apply with work_item_gate (`labels`) when you hand it in again.' : ''}`)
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
  refuseUntellableMove(workflow, item, moveOn(state, item, workflow, nextPosition(workflow, args.stage, args.step), { doneNow: [step.guid] }), 'skip')
  const requested: NewEvent = { type: 'step_skip_requested', work_item_id: item.work_item_id, ...atStep(workflow, args.stage, args.step), decided_by: step.skippable, why: args.why }
  if (step.skippable !== 'self') {
    return {
      events: [...reported, requested],
      answer: { skip: 'pending', decided_by: step.skippable, stage: args.stage, step: args.step, note: step.skippable === 'owner' ? "Owner decides this skip in Owner's own words. Drillmaster reads Owner's answer when work_item_status is called." : 'Drillmaster is judging this skip.' },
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
      ...(moved?.done ? { note: DELIVER_LINE } : {}),
    },
  }
}

/**
 * True when `position` lies in a stage this session doesn't work on, so the session stops before it:
 * a stage after the session's target stage in the item's workflow, so a stage a workflow update
 * inserts before the target is still done. A target a workflow update removed lets the session run
 * to the end of the item. A session started before 0.15 names its stages: one not among them is outside.
 */
export function outsideSessionStages(workflow: WorkflowDocument, item: Pick<WorkItemState, 'target_stage_guid' | 'stage_guids'>, position: Position) {
  if (position.stage === null) return false
  if (item.target_stage_guid !== null) {
    const target = workflow.stages.find((candidate) => candidate.guid === item.target_stage_guid)
    return target !== undefined && position.stage > target.n
  }
  if (item.stage_guids === null) return false
  const stage = workflow.stages.find((candidate) => candidate.n === position.stage)
  return stage !== undefined && !item.stage_guids.includes(stage.guid)
}

/** Whether a stage is one this session works on. */
export const inSession = (workflow: WorkflowDocument, item: Pick<WorkItemState, 'target_stage_guid' | 'stage_guids'>) => (stage: Pick<WorkStage, 'n'>) =>
  !outsideSessionStages(workflow, item, { stage: stage.n, step: 1 })

/** The stages this session works on, as Agent and Owner name them. */
export function sessionStagesOf(workflow: WorkflowDocument, item: Pick<WorkItemState, 'target_stage_guid' | 'stage_guids'>) {
  if (item.target_stage_guid === null && item.stage_guids === null) return 'every stage'
  const stages = workflow.stages.filter(inSession(workflow, item))
  if (stages.length === workflow.stages.length) return 'every stage'
  return stages.map((stage) => `stage ${stage.n} "${stage.name}"`).join(', ') || 'no stage'
}

/** How a later session takes the work item up: by its key, or by its work item id. */
export const resumeLine = (item: Pick<WorkItemState, 'key' | 'work_item_id'>) =>
  `A later session takes it up with work_item_resume, ${item.key ? `by key ${item.key}, or ` : ''}by the work item id ${item.work_item_id}.`

function refuseOutsideSessionStages(workflow: WorkflowDocument, item: WorkItemState, position: Position) {
  if (!outsideSessionStages(workflow, item, position)) return
  throw new Refused(`Step ${position.stage}.${position.step} is in a stage this session doesn't work on; it works on ${sessionStagesOf(workflow, item)}. Stop here and tell Owner where the work item is. ${resumeLine(item)}`)
}

/**
 * Open: active, or delivered without Agent's post mortem (which only old data holds, as delivery
 * writes both at once). An abandoned item is closed (issue #44). Resume by key and resume by id
 * read it.
 */
export const isOpen = (item: WorkItemState) => item.status === 'active' || (item.status === 'delivered' && !item.post_mortems.includes('agent'))

const hasKey = (item: WorkItemState, key: string) => item.key !== null && sameKey(item.key, key)

/** The open work items that hold this key, compared without case. */
export const openItemsWithKey = (state: ProjectState, key: string) => Object.values(state.workItems).filter((item) => isOpen(item) && hasKey(item, key))

/** The abandoned work items with this key, compared without case. */
export const abandonedItemsWithKey = (state: ProjectState, key: string) => Object.values(state.workItems).filter((item) => item.status === 'abandoned' && hasKey(item, key))

/**
 * The work items that hold a key, so no other item may start with it or take it: the open ones,
 * and the abandoned ones, which keep their key (Owner's answer to issue #44). A delivered item
 * holds no key.
 */
export const keyHolders = (state: ProjectState, key: string) => Object.values(state.workItems).filter((item) => (isOpen(item) || item.status === 'abandoned') && hasKey(item, key))

/** Where an open work item is, in a line of a list. */
export const whereItemIs = (item: WorkItemState) =>
  item.status === 'abandoned'
    ? `abandoned ${item.abandoned ? `${item.abandoned.at.slice(0, 10)}: ${firstLine(item.abandoned.why)}` : ''}`.trim()
    : item.status === 'delivered'
      ? 'delivered, without your post mortem'
      : item.stage === null
        ? 'past its last step, to deliver'
        : `at step ${item.stage}.${item.step}`

/** A work item in a line: its id, key and title, where it is, and, when given, when it last moved. */
export const itemLine = (item: WorkItemState, lastMovedAt?: string) =>
  `- ${item.work_item_id}${item.key ? ` ${item.key}` : ''}${item.title ? ` "${item.title}"` : ''}, ${whereItemIs(item)}${lastMovedAt ? `, last moved ${lastMovedAt.slice(0, 10)}` : ''}`

export function refuseUndeliverable(item: WorkItemState) {
  refuseIfClosed(item)
  if (item.pending_gate) throw new Refused(`The ${item.pending_gate.gate} gate of ${describePosition(item)} is still pending.`)
  if (!item.gates_done) throw new Refused(`The work item is at ${describePosition(item)}. Every work gate must pass before delivery.`)
}

/**
 * The summary of a delivered work item: the text of its last accepted gate hand-in, whatever its
 * step. When there is none because every step was skipped, Drillmaster says that nothing was done,
 * and why each step was skipped. An old item that passed no gate and skipped no step has none.
 */
export function summaryOf(events: readonly DrillmasterEvent[], workItemId: string): string | undefined {
  const handedIn = new Map<string, string>()
  let summary: string | undefined
  const skipped: string[] = []
  for (const event of events) {
    if (!('work_item_id' in event) || event.work_item_id !== workItemId) continue
    if (event.type === 'gate_submitted') handedIn.set(stepName(event.stage, event.step), event.text)
    if (event.type === 'gate_verdict' && event.accepted) summary = handedIn.get(stepName(event.stage, event.step)) ?? summary
    if (event.type === 'step_skip_decided' && event.accepted) skipped.push(`- step ${stepName(event.stage, event.step)}: ${event.why}`)
  }
  if (summary !== undefined) return summary
  return skipped.length ? ['Nothing was done: every step was skipped, as Drillmaster recorded.', '', ...skipped].join('\n') : undefined
}

/**
 * Delivers a work item with Agent's post mortem: the item is closed at once. An old item already
 * delivered without Agent's post mortem gets only the post mortem.
 */
export function deliverWorkItem(item: WorkItemState, args: { summary: string | undefined; postMortem: PostMortemArgs }): Decision {
  const postMortem: NewEvent = { type: 'post_mortem_written', work_item_id: item.work_item_id, author: 'agent', ...args.postMortem }
  if (item.status === 'delivered') {
    if (item.post_mortems.includes('agent')) throw new Refused(`Work item ${item.work_item_id} is delivered, with your post mortem: it is closed.`)
    return { events: [postMortem], answer: { delivered: item.work_item_id, post_mortem: 'recorded', note: 'The work item was delivered before; your post mortem is recorded, and the work item is closed.' } }
  }
  refuseUndeliverable(item)
  if (item.key === null) {
    throw new Refused(`Work item ${item.work_item_id} has no key, so it can't be delivered. Set its key first: work_item_update({token, patch: {key}}), with the ticket's key (create the ticket, or ask Owner for its key).`)
  }
  return {
    events: [{ type: 'work_item_delivered', work_item_id: item.work_item_id, ...(args.summary !== undefined ? { summary: args.summary } : {}) }, postMortem],
    answer: { delivered: item.work_item_id, key: item.key, post_mortem: 'recorded', ...(args.summary !== undefined ? { summary: args.summary } : {}) },
  }
}
