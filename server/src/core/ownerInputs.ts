import { deliveryCounts, firstClosingOf } from './closing.js'
import type { DrillmasterEvent, FrictionPlaced, WorkTrace } from './events.js'
import { currentToolName, READ_ONLY_TOOLS, TAKE_UP_TOOLS, tracedToolPattern } from './toolNames.js'

/**
 * What an Owner input led to: starting or resuming a work item, a retrospective, a decision Owner
 * made in chat (Drillmaster read it as Owner accepting a question), Agent stopping work on its work
 * item with nothing taken up after (issue #54), or none of those.
 */
export type OwnerInputRole = 'start' | 'resume' | 'retrospective' | 'decision' | 'stop' | 'input'

export interface OwnerInput {
  event_id: string
  at: string
  session_id: string
  prompt: string
  role: OwnerInputRole
  /** The work item it belongs to; none for a retrospective, or outside a work item. */
  work_item_id: string | null
  stage: number | null
  step_guid: string | null
  after_delivery: boolean
  /** Whether Agent changed the work after it, before Owner's next input in the session. */
  changed_work_after: boolean
}

export interface FrictionJudgement {
  event: string
  friction: boolean
  why: string
}

/** The calls that take up a work item, under their names now and before 0.15 (issue #39). */
const TAKE_UP_TOOL = tracedToolPattern(TAKE_UP_TOOLS)
/** Setup, the retrospective and the staged change: Owner's words before them are the dialogue about the workflow, not friction on a work item. Setup was workflow_retrospective's action before 0.15 (issue #39). */
const RETROSPECTIVE_TOOL = tracedToolPattern(['workflow_setup', 'workflow_retrospective', 'workflow_stage'])
/** The Drillmaster calls that only read, under any name they went by. */
const READ_ONLY_TOOL = tracedToolPattern(READ_ONLY_TOOLS)
/** The Drillmaster calls that act, so they tell what an input led to; reading the workflow or a status does not. */
const isActingDrillmasterTool = (tool: string) => /(?:^|__)(work_\w+|workflow_\w+)$/.test(tool) && !READ_ONLY_TOOL.test(tool)
/** The call that stops work on a work item (issue #54): it settles no input, as the take-up after it may. */
const STOP_TOOL = tracedToolPattern(['work_item_stop'])
/** Tools that change the work, so an input after delivery that one follows corrected it. */
const WORK_CHANGING_TOOLS = /^(Write|Edit|MultiEdit|NotebookEdit|Bash|PowerShell)$/

interface Open {
  input: OwnerInput
  takesUp?: 'start' | 'resume'
  /** Agent stopped work on its work item after it: it is a stop unless a take-up follows. */
  stopped?: true
}

/**
 * Owner's chat prompts, each where it belongs: an input after which Agent's next Drillmaster call
 * takes up a work item (work_item_start or work_item_resume) belongs to it, as its start or resume; one after which it
 * is workflow_setup, workflow_retrospective or workflow_stage belongs to the dialogue about the workflow (role 'retrospective', also when it stages a change apart from one); any other belongs to the work item the
 * session is on.
 */
export function ownerInputsOf(events: readonly DrillmasterEvent[]): OwnerInput[] {
  const decisionWords = new Set(events.flatMap((event) => ('owner_words' in event && typeof event.owner_words === 'string' ? [event.owner_words] : [])))
  const inputs: OwnerInput[] = []
  const openBySession = new Map<string, Open>()
  const deliveredItems = new Set<string>()
  // A delivery after the item was abandoned doesn't make what Owner says next "after delivery" (issue #44).
  const closings = firstClosingOf(events)
  const settle = (sessionId: string) => openBySession.delete(sessionId)
  const latestBySession = new Map<string, OwnerInput>()
  // The session that last took up each work item, for a stop whose call had no session found.
  const takenUpBy = new Map<string, string>()
  // Each session's latest trace or binding: a take-up's PostToolUse right after its binding took the item up.
  const lastOfSession = new Map<string, DrillmasterEvent>()
  for (const event of events) {
    if (event.type === 'work_item_delivered' && deliveryCounts(closings, event)) deliveredItems.add(event.work_item_id)
    if ((event.type === 'work_item_started' || event.type === 'work_item_resumed') && event.session_id) takenUpBy.set(event.work_item_id, event.session_id)
    if (event.type === 'work_item_stopped' && !event.implicit) {
      // An accepted stop (issue #54): what Owner said before it is a stop, unless a take-up follows.
      const sessionId = event.session_id ?? takenUpBy.get(event.work_item_id)
      const open = sessionId === undefined ? undefined : openBySession.get(sessionId)
      if (open && !open.takesUp) {
        open.stopped = true
        Object.assign(open.input, { role: 'stop', work_item_id: null, after_delivery: false })
      }
      continue
    }
    const before = 'session_id' in event && typeof event.session_id === 'string' ? lastOfSession.get(event.session_id) : undefined
    if (event.type === 'session_bound' || event.type === 'work_trace') lastOfSession.set(event.session_id, event)
    if (event.type === 'session_bound') {
      takenUpBy.set(event.work_item_id, event.session_id)
      const open = openBySession.get(event.session_id)
      if (open?.takesUp) {
        open.input.work_item_id = event.work_item_id
        open.input.after_delivery = deliveredItems.has(event.work_item_id)
        settle(event.session_id)
      }
      continue
    }
    if (event.type !== 'work_trace') continue
    if (event.hook === 'UserPromptSubmit') {
      const input: OwnerInput = {
        event_id: event.id,
        at: event.at,
        session_id: event.session_id,
        prompt: event.prompt ?? '',
        role: decisionWords.has(event.id) ? 'decision' : 'input',
        work_item_id: event.work_item_id,
        stage: event.stage,
        step_guid: event.step_guid ?? null,
        after_delivery: event.work_item_id !== null && deliveredItems.has(event.work_item_id),
        changed_work_after: false,
      }
      inputs.push(input)
      // A decision is what the input led to already; any other waits for what Agent does next.
      if (input.role === 'decision') settle(event.session_id)
      else openBySession.set(event.session_id, { input })
      latestBySession.set(event.session_id, input)
      continue
    }
    if (event.hook === 'PostToolUse' && WORK_CHANGING_TOOLS.test(event.tool ?? '')) {
      const latest = latestBySession.get(event.session_id)
      if (latest) latest.changed_work_after = true
    }
    const open = openBySession.get(event.session_id)
    const tookUpNothing = (event.hook === 'PostToolUse' || event.hook === 'PostToolUseFailure') && !(before?.type === 'session_bound')
    if (open?.takesUp && TAKE_UP_TOOL.test(event.tool ?? '') && tookUpNothing) {
      // A take-up refused, also when the hook saw no error (issue #54): the input waits again.
      delete open.takesUp
      open.input.role = open.stopped ? 'stop' : 'input'
      continue
    }
    if (!open || open.takesUp || !event.tool || !isActingDrillmasterTool(event.tool) || STOP_TOOL.test(event.tool)) continue
    const takeUp = TAKE_UP_TOOL.exec(event.tool)?.[1]
    if (takeUp) {
      open.input.role = currentToolName(takeUp) === 'work_item_start' ? 'start' : 'resume'
      open.takesUp = open.input.role as 'start' | 'resume'
      // The session is bound before the PostToolUse trace of a take-up, so the trace names the work item.
      if (event.hook === 'PostToolUse' && event.work_item_id && !tookUpNothing) {
        open.input.work_item_id = event.work_item_id
        open.input.after_delivery = deliveredItems.has(event.work_item_id)
        settle(event.session_id)
      }
    } else {
      if (RETROSPECTIVE_TOOL.test(event.tool)) Object.assign(open.input, { role: 'retrospective', work_item_id: null, after_delivery: false })
      settle(event.session_id)
    }
  }
  return inputs
}

/**
 * Whether an input counts as friction: as the friction judge decided, or, until it has, by what it
 * led to. A start or resume is not; an input during the work item is; one after delivery is when
 * Agent then changed the work.
 */
export function isFriction(input: OwnerInput, judgements: ReadonlyMap<string, FrictionJudgement>) {
  const judged = judgements.get(input.event_id)
  if (judged) return judged.friction
  if (input.role !== 'input') return false
  return !input.after_delivery || input.changed_work_after
}

export function frictionJudgementsOf(events: readonly DrillmasterEvent[]) {
  const judgements = new Map<string, FrictionJudgement>()
  for (const event of events) if (event.type === 'owner_inputs_judged') for (const judgement of event.inputs) judgements.set(judgement.event, judgement)
  return judgements
}

/** Where Drillmaster 0.3 placed each input its friction judge called friction: the step that should have caught it. */
export function frictionPlacementsOf(events: readonly DrillmasterEvent[]) {
  const placementByEventId = new Map<string, FrictionPlaced['inputs'][number]>()
  for (const event of events) if (event.type === 'friction_placed') for (const placement of event.inputs) placementByEventId.set(placement.event, placement)
  return placementByEventId
}

/** Where Owner may have supplied a work item's key when Agent took it up (issue #39). */
export interface OwnerKeyCandidate {
  /** Owner's words in chat (UserPromptSubmit), or Owner's answer in AskUserQuestion (its PostToolUse). */
  event: WorkTrace
  kind: 'chat' | 'answer'
  /** Where Agent asked: the Stop trace with Agent's message before Owner's words, or the AskUserQuestion's PreToolUse trace; null when none was traced. */
  asked_in: WorkTrace | null
  take_up: 'start' | 'resume'
}

/**
 * The calls that took up a work item: each work_item_start or work_item_resume that bound its session
 * to it, by its PostToolUse trace. The hook binds the session (`session_bound`) right before it
 * records that trace; a refused call binds nothing, and its trace carries the work item the session
 * was already on, even when the hook could not see that it was refused.
 */
export function takeUpsOf(events: readonly DrillmasterEvent[], workItemId: string): WorkTrace[] {
  const lastOfSession = new Map<string, DrillmasterEvent>()
  const takeUps: WorkTrace[] = []
  for (const event of events) {
    if (event.type !== 'work_trace' && event.type !== 'session_bound') continue
    const before = lastOfSession.get(event.session_id)
    lastOfSession.set(event.session_id, event)
    if (event.type !== 'work_trace' || event.hook !== 'PostToolUse' || event.work_item_id !== workItemId || event.error || !TAKE_UP_TOOL.test(event.tool ?? '')) continue
    if (before?.type === 'session_bound' && before.work_item_id === workItemId) takeUps.push(event)
  }
  return takeUps
}

/**
 * Where Owner may have supplied the key of a take-up: Owner's start- or resume-role input right
 * before the call, and Owner's answer in an AskUserQuestion right before it, not one whose answers
 * Agent filled in itself. Drillmaster's post mortem decides whether Agent had asked for the key.
 */
export function ownerKeyCandidates(events: readonly DrillmasterEvent[], takeUp: WorkTrace): OwnerKeyCandidate[] {
  const before = events.slice(0, events.indexOf(takeUp)).filter((event): event is WorkTrace => event.type === 'work_trace' && event.session_id === takeUp.session_id)
  const role = currentToolName(TAKE_UP_TOOL.exec(takeUp.tool ?? '')?.[1] ?? '') === 'work_item_start' ? 'start' : 'resume'
  const promptIndex = before.findLastIndex((trace) => trace.hook === 'UserPromptSubmit')
  const prompt = before[promptIndex]
  const candidates: OwnerKeyCandidate[] = []
  const input = prompt && ownerInputsOf(events).find((candidate) => candidate.event_id === prompt.id)
  if (prompt && (input?.role === 'start' || input?.role === 'resume')) {
    const asked = before.slice(0, promptIndex).findLast((trace) => trace.hook === 'Stop' && trace.agent_message)
    candidates.push({ event: prompt, kind: 'chat', asked_in: asked ?? null, take_up: role })
  }
  const answered = before.slice(promptIndex + 1).findLast((trace) => trace.hook === 'PostToolUse' && /(?:^|__)AskUserQuestion$/.test(trace.tool ?? '') && trace.answers?.length)
  if (answered) {
    const asked = before.findLast((trace) => trace.hook === 'PreToolUse' && trace.tool_use_id !== undefined && trace.tool_use_id === answered.tool_use_id)
    candidates.push({ event: answered, kind: 'answer', asked_in: asked ?? null, take_up: role })
  }
  return candidates
}

/** Every take-up's candidates of a work item, oldest first. */
export const ownerKeyCandidatesOf = (events: readonly DrillmasterEvent[], workItemId: string) => takeUpsOf(events, workItemId).flatMap((takeUp) => ownerKeyCandidates(events, takeUp))
