import type { Artifact, AskedEdit, ChangeStaged, DrillmasterEvent, NotedProposal, PlanChange, PlanExperiment, Proposal, StagedChange, StagingEventOf, WorkTrace } from './events.js'
import type { UsedQuote } from './ownerWords.js'
import type { ReadMark } from './transcripts.js'
import { stepGuidAt } from './refs.js'
import { nameOf, namedOf } from './issueKey.js'
import { labelsOfInputSet } from './labels.js'
import { findRule, migrateWorkflow, toSemver, type WorkflowDocument } from './workflow.js'

/** A question of Drillmaster's to Owner by its key, the same each time it is asked, for Owner's words on it. */
export const questionKeyOf = (question: { kind: string } & Partial<{ work_item_id: string; stage: number | null; step: number | null; retro_id: string; proposal: number; plan: number; hand_in: number; edit: string; last_move: string }>) =>
  // An abandon's words are read again once the work item moved (issue #44).
  question.kind === 'item_abandon'
    ? `item_abandon ${question.work_item_id} ${question.last_move}`
    : question.kind === 'proposal'
    ? `proposal ${question.retro_id} ${question.proposal}`
    : question.kind === 'retro_plan'
      ? `retro_plan ${question.retro_id} ${question.plan}`
      : question.kind === 'staged_change'
        ? `staged_change hand-in ${question.hand_in}`
        : question.kind === 'staged_drop'
          ? `staged_drop ${question.edit}`
          : question.kind === 'staged_edit'
            ? `staged_edit ${question.edit}`
            : `${question.kind} ${question.work_item_id} ${question.stage}.${question.step}`

export interface WorkItemState {
  work_item_id: string
  /** The work item's key, such as KEE-12; null only for an item started before keys without one. */
  key: string | null
  title: string
  /** How the work item is named everywhere: `nameOf` its key and title. */
  issue: string
  description: string
  workflow_version: string
  token_hash: string
  stage: number | null
  step: number | null
  /** `text` is what Agent reported with the gate. */
  pending_gate: { stage: number; step: number; gate: 'drillmaster' | 'owner'; text: string; review_failed?: string } | null
  gates_done: boolean
  status: 'active' | 'delivered' | 'abandoned'
  /** Owner had it abandoned (issue #44): when, Agent's reason, Owner's words, and the step it stopped at. */
  abandoned: { at: string; why: string; quote: string; owner_words: string; stage: number | null; step: number | null } | null
  /** Before 0.15: the pull request the work item was delivered as. */
  pr: string | null
  summary: string | null
  /** The files Agent handed in with reports and gates, and an old delivery's. */
  artifacts: Artifact[]
  /**
   * What Agent reported of the work item's labels, by label GUID, so a renamed label keeps its
   * value; `name` as the defining version gave it then. A missing label was not reported yet.
   */
  labels: Record<string, { name: string; value: boolean }>
  sessions: string[]
  /** The session that holds the work item (issue #54): the one that took it up last, until a stop, a delivery or an abandon. */
  held_by: string | null
  /** Whether the latest take-up was made by a call whose session was found; a later session_bound then changes nothing. */
  taken_up_in_call: boolean
  /** Work on it stopped, and why (issue #54); the next resume clears it, a delivery or abandon keeps it as history. */
  stopped: { at: string; why: string; stage: number | null; step: number | null; implicit: 'switched' | null } | null
  started_at: string
  traces: number
  reports: number
  /** What Agent reported taking as true without being told. */
  /** The assumptions Agent reported, each with the step it was reported at. */
  assumptions: { text: string; stage: number | null; step: number | null }[]
  rejections: number
  /** GUIDs of the steps whose gate passed, and of the steps skipped. */
  passed_step_guids: string[]
  skipped_step_guids: string[]
  /** Of the skipped steps, those skipped because their `if` wasn't met. */
  condition_skipped_step_guids: string[]
  pending_skip: { stage: number; step: number; decided_by: 'drillmaster' | 'owner'; why: string } | null
  /** The last stage the current session works on, by GUID; null for every stage, or a session before 0.15. */
  target_stage_guid: string | null
  /** Before 0.15: the stages the current session works on, by GUID; null for every stage. */
  stage_guids: string[] | null
  resumed: number
  last_update: { from_version: string; to_version: string } | null
  /** GUIDs of the steps whose Owner gate Owner approved. */
  owner_approved_step_guids: string[]
  /**
   * Of those, the steps a workflow update sent the work item back through: Owner has approved them
   * once, so Drillmaster judges their gate for Owner from then on.
   */
  owner_gates_for_drillmaster: string[]
  post_mortems: ('agent' | 'drillmaster')[]
  /** When it was first delivered or abandoned (the first closing wins, issue #44): replies after it are "after delivery" (issue #69). */
  closed_at: string | null
  /** Drillmaster judged the workflow's measures on it, or tried to (issue #66): measures_judged. */
  measures_judged: boolean
  /**
   * Where the item was, from when (round 31): its start's step, then each move to another step, at a
   * passing verdict, an accepted skip, an input that goes back, and an update. Its working time and
   * its replies' tokens go to the step it was at.
   */
  positions: ItemPosition[]
}

/**
 * Where a work item was from `at` on: a step by its GUID in the item's workflow version then, or by
 * its numbers alone for a step without one (the built-in 0.1); `stage` null past its last step.
 */
export interface ItemPosition {
  at: string
  stage: number | null
  step: number | null
  step_guid: string | null
}

export interface SessionState {
  session_id: string
  /** The work item the session's traces go on: the one it took up last, until it stops work on it or is taken over. */
  work_item_id: string | null
  /** The work item the session left by a stop or a take-over (issue #54), until it takes up another. */
  left: { work_item_id: string; how: 'stopped' | 'taken_over'; at: string } | null
  /** When the session was registered: a reply in its transcript dated before was copied there, by a fork (issue #69). */
  registered_at: string | null
  /** Every change of `work_item_id`, in order, so a reply is booked on the item the session was on at its time (issue #69). */
  history: { at: string; work_item_id: string | null }[]
  /** Its Claude Code transcript, as the hooks named it (issue #69). */
  transcript_path: string | null
}

/** A retrospective's latest plan: what Owner agreed, and whether Owner approved it and it was applied. */
export interface RetroPlan {
  n: number
  agreed: string
  changes: PlanChange[]
  experiment: PlanExperiment
  experiment_problem?: string
  dropped: { change: string; error: string }[]
  decided: 'approved' | 'declined' | null
  applied: boolean
}

export interface RetroState {
  retro_id: string
  at: string
  /** Before retrospectives made one plan: each proposal decided and applied on its own. */
  proposals: Proposal[]
  approved: number[]
  declined: number[]
  applied: number[]
  plan: RetroPlan | null
  /** Agent's analysis and proposals, as Agent last recorded them (issue #66). */
  noted: { at: string; analysis: string; proposals: NotedProposal[] } | null
}

/** A hand-in of the staged change: what Owner decides on, and Owner's decision. */
export interface HandIn {
  n: number
  event: string
  at: string
  review: string
  /** The workflow version it makes: what Owner approves by naming (issue #64). Absent on hand-ins before 0.23. */
  version?: string
  decided: 'approved' | 'declined' | null
  /** Owner's words it was decided on. */
  quote?: string
}

/** The one staged change of the project: the changes so far, in order, and where Owner's approval stands. */
export interface StagedState {
  changes: StagedChange[]
  /** The workflow version the changes are checked against. */
  base_version: string
  began_at: string
  /** The last edit (add, amend, remove or rebase): Owner's words on dropping it count from there. */
  last_edit: { event: string; at: string }
  /** The latest hand-in; null before the first, and after an edit withdrew it. */
  hand_in: HandIn | null
  /** What Owner expects from the version, or what to watch (issue #66). */
  note?: string
}

export interface ProjectState {
  initialized: boolean
  retros: Record<string, RetroState>
  latestRetroId: string | null
  workflow?: WorkflowDocument
  versions: WorkflowDocument[]
  sessions: Record<string, SessionState>
  workItems: Record<string, WorkItemState>
  /** Drillmaster's own AskUserQuestion calls, by tool use id: from events before 0.7, which no longer asks. */
  ownerAsked: Record<string, string[]>
  /** The AskUserQuestion calls, by tool use id, whose input Agent filled in with answers itself. */
  agentFilledIn: Record<string, true>
  /** Owner's last words on a question Owner left undecided, by the question's key: from events before 0.7. */
  ownerComments: Record<string, string>
  /** For each question Drillmaster's judge read Owner's words for: the latest of those words it read. */
  ownerWordsJudged: Record<string, string>
  /** For each question Drillmaster's judge read and left waiting: why, in its words. */
  ownerWordsUndecided: Record<string, string>
  traceCount: number
  eventCount: number
  /** The staged change, or null when nothing is staged. */
  staged: StagedState | null
  /** The latest staging event that counted: the base the next one must name. */
  latestStagingEvent: string | null
  /** Owner's words about staging a change count from here: the workflow's last change, the last staged edit, or the last drop of the staged change. */
  stagingWordsSince: string | null
  /** Owner's lines the last staged edit used up, each with every change staged on it and its quote: read again, marked. */
  stagingWordsUsed: Record<string, UsedQuote[]>
  /** Agent's question that waits for Owner: an edit Owner had not asked for, which Owner's yes stages. */
  stageAsk: { event: string; at: string; staging: AskedEdit; key: string; ask: string; on_version: string } | null
  /** Staging events made on an older staged change, on another machine, and so ignored. */
  ignoredStaging: { event: string; at: string; type: string; why: string }[]
  /** How many hand-ins there have been: the next is numbered one more. */
  handIns: number
  /** For each workflow version, the steps its changes let open work items go through. */
  goThrough: Record<string, string[]>
  /** The workflow versions whose every change lets open work items go through: they update at their next step. */
  goThroughVersions: string[]
  /** Where the last read of each transcript stopped, by `transcriptKey` (issue #69). */
  transcriptMarks: Record<string, ReadMark & { at: string }>
}

/**
 * The events in time order, except that a staging event comes after the event it was made on. Two
 * machines' clocks never agree exactly: an edit made on another machine's latest staging event can
 * carry an earlier time than that event, and in time order it would look stale.
 */
function inStagingOrder(events: readonly DrillmasterEvent[]): readonly DrillmasterEvent[] {
  const ids = new Set(events.map((event) => event.id))
  const waitingFor = new Map<string, DrillmasterEvent[]>()
  const emitted = new Set<string>()
  const ordered: DrillmasterEvent[] = []
  const emit = (event: DrillmasterEvent) => {
    ordered.push(event)
    emitted.add(event.id)
    const waiting = waitingFor.get(event.id)
    if (!waiting) return
    waitingFor.delete(event.id)
    for (const next of waiting) emit(next)
  }
  for (const event of events) {
    const base = isStagingEvent(event) ? event.base : null
    if (base && ids.has(base) && !emitted.has(base) && base !== event.id) {
      waitingFor.set(base, [...(waitingFor.get(base) ?? []), event])
      continue
    }
    emit(event)
  }
  // A base that never came (a cycle can't, as a base is made first): keep the rest in time order.
  for (const waiting of waitingFor.values()) for (const event of waiting) if (!emitted.has(event.id)) emit(event)
  return ordered
}

/** The state of each events array whose state is already known: a project's in-memory log registers them (issue #59). */
const knownStates = new WeakMap<readonly DrillmasterEvent[], ProjectState>()

/** How many times the whole log was folded, for the tests that guard against a fold per call. */
export const foldCounter = { full: 0 }

/** Records `state` as the fold of `events`: `foldState(events)` answers it without folding. The array must never change. */
export function registerFold(events: readonly DrillmasterEvent[], state: ProjectState) {
  knownStates.set(events, state)
}

/** The project's state from its events: the known state of the array, or a full fold of it. */
export function foldState(events: readonly DrillmasterEvent[]): ProjectState {
  const known = knownStates.get(events)
  if (known) return known
  foldCounter.full++
  return replay(events)
}

/** A full fold of `events`, never answered from a known state: for checking the known ones. */
export function replay(events: readonly DrillmasterEvent[]): ProjectState {
  const state = emptyState()
  for (const event of inStagingOrder(events)) applyEvent(state, event)
  return state
}

function emptyState(): ProjectState {
  return {
    initialized: false,
    retros: {},
    latestRetroId: null,
    versions: [],
    sessions: {},
    workItems: {},
    ownerAsked: {},
    agentFilledIn: {},
    ownerComments: {},
    ownerWordsJudged: {},
    ownerWordsUndecided: {},
    traceCount: 0,
    eventCount: 0,
    staged: null,
    latestStagingEvent: null,
    stagingWordsSince: null,
    stagingWordsUsed: {},
    stageAsk: null,
    ignoredStaging: [],
    handIns: 0,
    goThrough: {},
    goThroughVersions: [],
    transcriptMarks: {},
  }
}

/**
 * Applies one event to `state`, changing it: the fold is these, in `inStagingOrder`. An event that
 * is last in that order can be applied to the state of the events before it, with the same result
 * as a full fold (issue #59).
 */
export function applyEvent(state: ProjectState, event: DrillmasterEvent) {
  state.eventCount++
  switch (event.type) {
    case 'change_staged':
    case 'stage_rebased':
    case 'stage_handed_in':
    case 'stage_decided':
    case 'stage_dropped':
    case 'stage_noted':
      foldStaging(state, event)
      break
    case 'project_initialized': {
      const workflow = migrateWorkflow(event.workflow)
      state.initialized = true
      state.workflow = workflow
      state.versions = [workflow]
      break
    }
    case 'workflow_changed': {
      const workflow = migrateWorkflow(event.workflow, state.workflow)
      state.workflow = workflow
      state.stagingWordsSince = event.id
      state.stagingWordsUsed = {}
      state.stageAsk = null
      state.versions.push(workflow)
      if (event.go_through?.length) state.goThrough[workflow.version] = event.go_through
      if (event.staged?.changes.length && event.staged.changes.every((change) => change.open_items === 'go_through')) state.goThroughVersions.push(workflow.version)
      if (event.staged) {
        state.staged = null
        state.latestStagingEvent = event.id
      }
      if (event.retro_id && event.proposal !== undefined) state.retros[event.retro_id]?.applied.push(event.proposal)
      if (event.retro_id && event.plan !== undefined) {
        const plan = state.retros[event.retro_id]?.plan
        if (plan?.n === event.plan) plan.applied = true
      }
      break
    }
    case 'retrospective_ran':
      state.retros[event.retro_id] = { retro_id: event.retro_id, at: event.at, proposals: event.proposals ?? [], approved: [], declined: [], applied: [], plan: null, noted: null }
      state.latestRetroId = event.retro_id
      break
    case 'owner_decided': {
      const retro = state.retros[event.retro_id]
      if (retro) {
        retro.approved = [...new Set([...retro.approved, ...event.approved])]
        retro.declined = [...new Set([...retro.declined, ...event.declined])]
      }
      break
    }
    case 'retrospective_planned': {
      const retro = state.retros[event.retro_id]
      if (retro) {
        retro.plan = {
          n: (retro.plan?.n ?? 0) + 1,
          agreed: event.agreed,
          changes: event.changes,
          experiment: event.experiment,
          ...(event.experiment_problem ? { experiment_problem: event.experiment_problem } : {}),
          dropped: event.dropped,
          decided: null,
          applied: false,
        }
      }
      break
    }
    case 'plan_decided': {
      const plan = state.retros[event.retro_id]?.plan
      if (plan?.n === event.plan) plan.decided = event.approved ? 'approved' : 'declined'
      break
    }
    case 'owner_commented':
      state.ownerComments[event.question] = event.comment
      break
    case 'stage_asked':
      state.stageAsk = { event: event.id, at: event.at, staging: event.staging, key: event.key, ask: event.ask, on_version: event.on_version }
      break
    case 'stage_ask_answered':
      if (state.stageAsk?.event === event.ask) state.stageAsk = null
      break
    case 'owner_words_judged':
      // A reading that failed read nothing: the same words are read again.
      if (!event.error) {
        for (const judged of event.judged) {
          state.ownerWordsJudged[judged.question] = judged.last_words
          if (judged.undecided_why) state.ownerWordsUndecided[judged.question] = judged.undecided_why
          else delete state.ownerWordsUndecided[judged.question]
        }
      }
      break
    case 'owner_asked':
      state.ownerAsked[event.tool_use_id] = event.questions
      break
    case 'session_registered': {
      const session = (state.sessions[event.session_id] ??= newSession(event.session_id))
      session.registered_at ??= event.at
      break
    }
    case 'session_transcript':
      ;(state.sessions[event.session_id] ??= newSession(event.session_id)).transcript_path = event.path
      break
    case 'tokens_used':
      state.transcriptMarks[transcriptKey(event.session_id, event.transcript)] = { ...markOf(event.read), at: event.at }
      break
    case 'work_item_started': {
      const named = namedOf(event)
      state.workItems[event.work_item_id] = {
        work_item_id: event.work_item_id,
        ...named,
        issue: nameOf(named),
        description: event.description ?? '',
        workflow_version: toSemver(event.workflow_version),
        token_hash: event.token_hash,
        stage: event.stage,
        step: event.step,
        pending_gate: null,
        gates_done: event.stage === null,
        status: 'active',
        abandoned: null,
        pr: null,
        summary: null,
        artifacts: [],
        labels: {},
        sessions: [],
        held_by: null,
        taken_up_in_call: false,
        stopped: null,
        started_at: event.at,
        traces: 0,
        reports: 0,
        assumptions: [],
        rejections: 0,
        passed_step_guids: [],
        skipped_step_guids: [],
        condition_skipped_step_guids: [],
        pending_skip: null,
        target_stage_guid: event.target_stage_guid ?? null,
        stage_guids: event.stage_guids ?? null,
        resumed: 0,
        last_update: null,
        owner_approved_step_guids: [],
        owner_gates_for_drillmaster: [],
        post_mortems: [],
        closed_at: null,
        measures_judged: false,
        positions: [],
      }
      moveTo(state, state.workItems[event.work_item_id]!, event.at, event)
      if (event.session_id) takeUp(state, state.workItems[event.work_item_id]!, event.session_id, event.at, true)
      break
    }
    case 'work_item_edited': {
      const item = state.workItems[event.work_item_id]
      if (item) {
        if (event.changes.key) item.key = event.changes.key.to
        if (event.changes.title) item.title = event.changes.title.to
        if (event.changes.description) item.description = event.changes.description.to
        item.issue = nameOf(item)
      }
      break
    }
    case 'work_reported': {
      const item = state.workItems[event.work_item_id]
      if (item) {
        item.reports++
        item.artifacts.push(...(event.artifacts ?? []))
        if (event.kind === 'assumption') item.assumptions.push({ text: event.text, stage: event.stage, step: event.step })
      }
      break
    }
    case 'gate_submitted': {
      const item = state.workItems[event.work_item_id]
      if (item) {
        item.reports++
        item.artifacts.push(...(event.artifacts ?? []))
        if (event.gate !== 'self') item.pending_gate = { stage: event.stage, step: event.step, gate: event.gate, text: event.text }
      }
      break
    }
    case 'gate_verdict': {
      delete state.ownerComments[questionKeyOf({ kind: 'owner_gate', work_item_id: event.work_item_id, stage: event.stage, step: event.step })]
      const item = state.workItems[event.work_item_id]
      if (item) {
        item.pending_gate = null
        item.stage = event.next.stage
        item.step = event.next.step
        item.gates_done = event.done
        if (!event.accepted) item.rejections++
        // What Agent assumed at the step belongs to the version Owner sent back: Agent reports again what still holds.
        if (!event.accepted && event.by === 'owner') item.assumptions = item.assumptions.filter((assumption) => assumption.stage !== event.stage || assumption.step !== event.step)
        const guid = event.step_guid ?? stepGuidOfItem(state, item, event.stage, event.step)
        if (event.accepted && guid) item.passed_step_guids.push(guid)
        // A passing verdict moves it on; a rejection that sends the work back moves it back (round 31).
        moveTo(state, item, event.at, event.next)
        if (event.accepted && guid && event.by === 'owner' && !item.owner_approved_step_guids.includes(guid)) item.owner_approved_step_guids.push(guid)
      }
      break
    }
    case 'review_failed': {
      const item = state.workItems[event.work_item_id]
      if (item?.pending_gate) item.pending_gate.review_failed = event.error
      break
    }
    case 'work_item_delivered': {
      const item = state.workItems[event.work_item_id]
      // The first closing event wins (issue #44): a delivery that crossed an abandon is kept, but changes nothing.
      if (item && item.status === 'active') {
        item.status = 'delivered'
        item.closed_at = event.at
        item.pr = event.pr ?? null
        item.summary = event.summary ?? null
        item.artifacts.push(...(event.artifacts ?? []))
      }
      if (item) item.held_by = null
      break
    }
    case 'work_item_abandoned': {
      const item = state.workItems[event.work_item_id]
      if (item && item.status === 'active') {
        item.status = 'abandoned'
        item.closed_at = event.at
        item.abandoned = { at: event.at, why: event.why, quote: event.quote, owner_words: event.owner_words, stage: event.stage, step: event.step }
        item.pending_gate = null
        item.pending_skip = null
      }
      if (item) item.held_by = null
      break
    }
    case 'work_item_resumed': {
      const item = state.workItems[event.work_item_id]
      if (item) {
        Object.assign(item, { token_hash: event.token_hash, target_stage_guid: event.target_stage_guid ?? null, stage_guids: event.stage_guids ?? null, resumed: item.resumed + 1, stopped: null })
        if (event.session_id) takeUp(state, item, event.session_id, event.at, true)
      }
      break
    }
    case 'work_item_stopped': {
      const item = state.workItems[event.work_item_id]
      if (item) {
        release(state, item, 'stopped', event.at)
        item.stopped = { at: event.at, why: event.why, stage: event.stage, step: event.step, implicit: event.implicit ?? null }
      }
      break
    }
    case 'work_item_updated': {
      const item = state.workItems[event.work_item_id]
      if (item) {
        const kept = new Set(event.kept)
        const sentBack = item.owner_approved_step_guids.filter((guid) => !kept.has(guid) && !item.owner_gates_for_drillmaster.includes(guid))
        Object.assign(item, {
          workflow_version: event.to_version,
          owner_gates_for_drillmaster: [...item.owner_gates_for_drillmaster, ...sentBack],
          stage: event.resumes_at.stage,
          step: event.resumes_at.step,
          pending_gate: null,
          gates_done: event.done,
          passed_step_guids: item.passed_step_guids.filter((guid) => kept.has(guid)),
          skipped_step_guids: item.skipped_step_guids.filter((guid) => kept.has(guid)),
          condition_skipped_step_guids: item.condition_skipped_step_guids.filter((guid) => kept.has(guid)),
          last_update: { from_version: event.from_version, to_version: event.to_version },
        })
        moveTo(state, item, event.at, event.resumes_at)
      }
      break
    }
    case 'step_skip_requested': {
      const item = state.workItems[event.work_item_id]
      if (item && event.decided_by !== 'self') item.pending_skip = { stage: event.stage, step: event.step, decided_by: event.decided_by, why: event.why }
      break
    }
    case 'step_skip_decided': {
      delete state.ownerComments[questionKeyOf({ kind: 'step_skip', work_item_id: event.work_item_id, stage: event.stage, step: event.step })]
      const item = state.workItems[event.work_item_id]
      if (item) {
        item.pending_skip = null
        const guid = event.step_guid ?? stepGuidOfItem(state, item, event.stage, event.step)
        if (event.accepted) {
          if (guid) item.skipped_step_guids.push(guid)
          if (guid && event.by === 'condition') item.condition_skipped_step_guids.push(guid)
          // A step that no longer applies closes the gate still pending there, as after review_failed.
          if (event.by === 'condition' && item.pending_gate?.stage === event.stage && item.pending_gate.step === event.step) item.pending_gate = null
          item.stage = event.next.stage
          item.step = event.next.step
          item.gates_done = event.done
          moveTo(state, item, event.at, event.next)
        }
      }
      break
    }
    case 'labels_reported': {
      const item = state.workItems[event.work_item_id]
      if (item) for (const label of event.labels) item.labels[label.guid] = { name: label.name, value: label.value }
      break
    }
    case 'input_set': {
      const item = state.workItems[event.work_item_id]
      if (!item) break
      // An input set before labels reports every label made from it, in the item's version then.
      for (const label of labelsOfInputSet(findVersion(state, item.workflow_version)?.labels ?? [], event.name, event.value)) item.labels[label.guid] = { name: label.name, value: label.value }
      if (event.goes_back) {
        const kept = new Set(event.goes_back.kept)
        Object.assign(item, {
          stage: event.goes_back.to.stage,
          step: event.goes_back.to.step,
          gates_done: false,
          passed_step_guids: item.passed_step_guids.filter((guid) => kept.has(guid)),
          skipped_step_guids: item.skipped_step_guids.filter((guid) => kept.has(guid)),
          condition_skipped_step_guids: item.condition_skipped_step_guids.filter((guid) => kept.has(guid)),
        })
        moveTo(state, item, event.at, event.goes_back.to)
      }
      break
    }
    case 'post_mortem_written': {
      const item = state.workItems[event.work_item_id]
      if (item) item.post_mortems.push(event.author)
      break
    }
    case 'measures_judged': {
      const item = state.workItems[event.work_item_id]
      if (item) item.measures_judged = true
      break
    }
    case 'retrospective_noted': {
      const retro = state.retros[event.retro_id]
      if (retro) retro.noted = { at: event.at, analysis: event.analysis, proposals: event.proposals }
      break
    }
    case 'session_bound': {
      const item = state.workItems[event.work_item_id]
      // A call that knew its session took it up already: its hook, maybe late, changes nothing (issue #54).
      if (item?.taken_up_in_call) break
      if (item) takeUp(state, item, event.session_id, event.at, false)
      else setSessionItem((state.sessions[event.session_id] ??= newSession(event.session_id)), event.work_item_id, event.at)
      break
    }
    case 'work_trace':
      state.traceCount++
      if (event.hook === 'PreToolUse' && event.agent_answers?.length && event.tool_use_id) state.agentFilledIn[event.tool_use_id] = true
      if (event.work_item_id) {
        const item = state.workItems[event.work_item_id]
        if (item) item.traces++
      }
      break
  }
}

/**
 * What `applyEvent` does with a work trace, as a new state that shares every part the trace
 * doesn't change: most of what a project appends is traces, and copying the whole state for each
 * would cost a hook more than the rest of it (issue #59). Keep it in step with the `work_trace` case.
 */
export function withTrace(state: ProjectState, event: WorkTrace): ProjectState {
  const next: ProjectState = { ...state, eventCount: state.eventCount + 1, traceCount: state.traceCount + 1 }
  if (event.hook === 'PreToolUse' && event.agent_answers?.length && event.tool_use_id) next.agentFilledIn = { ...state.agentFilledIn, [event.tool_use_id]: true }
  const item = event.work_item_id ? state.workItems[event.work_item_id] : undefined
  if (item) next.workItems = { ...state.workItems, [item.work_item_id]: { ...item, traces: item.traces + 1 } }
  return next
}
/** A staging event counts only when it was made on the latest one; otherwise it was made on an older staged change. */
const STAGING_TYPES: ReadonlySet<string> = new Set(['change_staged', 'stage_rebased', 'stage_handed_in', 'stage_decided', 'stage_dropped', 'stage_noted'])

/** An event of the staged change, which the repository keeps apart from the project's events. */
export const isStagingEvent = (event: DrillmasterEvent): event is Extract<DrillmasterEvent, StagingEventOf> => STAGING_TYPES.has(event.type)

function foldStaging(state: ProjectState, event: StagingEventOf) {
  if (event.base !== state.latestStagingEvent) {
    state.ignoredStaging.push({ event: event.id, at: event.at, type: event.type, why: `made on ${event.base ?? 'nothing staged'}, but the staged change had moved on to ${state.latestStagingEvent ?? 'nothing staged'}` })
    return
  }
  // A staged edit, a rebase or a drop changes what Agent's waiting question was asked on: it waits no more.
  if (event.type === 'change_staged' || event.type === 'stage_rebased' || event.type === 'stage_dropped') state.stageAsk = null
  if (event.type === 'stage_dropped') {
    state.stagingWordsSince = event.id
    state.stagingWordsUsed = {}
  }
  const staged = state.staged
  if (event.type === 'change_staged') {
    const named = event.edit === 'add' ? (event.change ?? '') : (staged?.changes[(event.n ?? 0) - 1]?.change ?? '')
    const edited = staged ?? { changes: [], base_version: event.on_version, began_at: event.at, last_edit: { event: event.id, at: event.at }, hand_in: null }
    if (event.edit === 'add') {
      edited.changes.push({ change: event.change ?? '', purpose: event.purpose ?? '', ops: event.ops ?? [], open_items: event.open_items ?? 'redo', added_by: event.id })
    } else {
      const index = (event.n ?? 0) - 1
      const old = edited.changes[index]
      if (!old) return
      if (event.edit === 'remove') edited.changes.splice(index, 1)
      else
        edited.changes[index] = {
          ...old,
          ...(event.change !== undefined ? { change: event.change } : {}),
          ...(event.purpose !== undefined ? { purpose: event.purpose } : {}),
          ...(event.ops !== undefined ? { ops: event.ops } : {}),
          ...(event.open_items !== undefined ? { open_items: event.open_items } : {}),
        }
    }
    edited.last_edit = { event: event.id, at: event.at }
    edited.hand_in = null
    state.staged = edited.changes.length ? edited : null
    useStagingWords(state, event, event.edit === 'add' ? named : `${event.edit} "${named}"`)
  } else if (event.type === 'stage_rebased') {
    if (!staged) return
    staged.base_version = event.version
    for (const rewritten of event.ops ?? []) {
      const change = staged.changes[rewritten.n - 1]
      if (change) change.ops = rewritten.ops
    }
    staged.last_edit = { event: event.id, at: event.at }
    staged.hand_in = null
  } else if (event.type === 'stage_handed_in') {
    if (!staged) return
    state.handIns = Math.max(state.handIns, event.hand_in)
    // A hand-in from before 0.24 planned an experiment, and its review speaks of it: it is withdrawn,
    // so Agent hands in again (issue #66). Its number still counts.
    staged.hand_in = event.experiment ? null : {
      n: event.hand_in,
      event: event.id,
      at: event.at,
      review: event.review,
      ...(event.version ? { version: event.version } : {}),
      decided: null,
    }
  } else if (event.type === 'stage_decided') {
    if (staged?.hand_in?.n === event.hand_in) Object.assign(staged.hand_in, { decided: event.approved ? 'approved' : 'declined', quote: event.quote })
  } else if (event.type === 'stage_noted') {
    // A note changes what Owner approves, so it withdraws a hand-in; it is no edit of the workflow.
    if (!staged) return
    if (event.note.trim()) staged.note = event.note
    else delete staged.note
    staged.hand_in = null
  } else {
    state.staged = null
  }
  state.latestStagingEvent = event.id
}

/**
 * A staged edit uses Owner's words up: they count from it on, and the lines read for it are read
 * again only marked, with what they staged, so a line naming more than one change stages each.
 */
function useStagingWords(state: ProjectState, event: ChangeStaged, change: string) {
  state.stagingWordsSince = event.id
  if (!event.owner_words) {
    state.stagingWordsUsed = {}
    return
  }
  const used: Record<string, UsedQuote[]> = {}
  for (const line of new Set([...(event.words_used ?? []), event.owner_words])) used[line] = [...(state.stagingWordsUsed[line] ?? [])]
  used[event.owner_words]!.push({ change, quote: event.quote ?? '', at: event.quote_at ?? -1 })
  state.stagingWordsUsed = used
}

/**
 * The item is at `position` from `at` on (round 31): a step given by numbers only is named by its
 * GUID in the item's workflow version now. Kept only when it moves to another step.
 */
function moveTo(state: ProjectState, item: WorkItemState, at: string, position: { stage: number | null; step: number | null; step_guid?: string }) {
  const guid = position.stage === null || position.step === null ? null : position.step_guid || stepGuidOfItem(state, item, position.stage, position.step) || null
  const last = item.positions.at(-1)
  if (last && last.stage === position.stage && last.step === position.step && last.step_guid === guid) return
  item.positions.push({ at, stage: position.stage, step: position.step, step_guid: guid })
}

/** Where the item was at `at`, by its positions (round 31); its first before its start. Undefined for an item with none. */
export function positionAt(item: Pick<WorkItemState, 'positions'>, at: string): ItemPosition | undefined {
  const positions = item.positions ?? []
  return positions.findLast((position) => position.at <= at) ?? positions[0]
}

/**
 * The key a step's working time and tokens are kept by (round 31): its GUID, or "stage.step" for a
 * step without one (the built-in 0.1). Null past the last step.
 */
export const stepKeyOf = (position: Pick<ItemPosition, 'stage' | 'step' | 'step_guid'>): string | null =>
  position.stage === null || position.step === null ? null : (position.step_guid ?? `${position.stage}.${position.step}`)

/**
 * The item's last step (round 31, Owner's Q10): the last step it was at. For a delivered item, the
 * step whose passing verdict or skip ended its route; for an abandoned one, the step it stopped at,
 * or its last passed or skipped step when it was abandoned past the last one. What came on no step,
 * past the route and after the delivery, counts on it. Null for an item that was never at a step.
 */
export function lastStepOf(item: Pick<WorkItemState, 'positions'>): string | null {
  const last = (item.positions ?? []).findLast((position) => position.stage !== null)
  return last ? stepKeyOf(last) : null
}

function stepGuidOfItem(state: ProjectState, item: WorkItemState, stage: number, step: number) {
  const workflow = findVersion(state, item.workflow_version)
  return workflow ? stepGuidAt(workflow, stage, step) : undefined
}

export function firstPosition(workflow: WorkflowDocument): { stage: number | null; step: number | null } {
  const firstStage = workflow.stages.find((stage) => stage.steps.length > 0)
  return firstStage ? { stage: firstStage.n, step: 1 } : { stage: null, step: null }
}

const newSession = (sessionId: string): SessionState => ({ session_id: sessionId, work_item_id: null, left: null, registered_at: null, history: [], transcript_path: null })

/** The key of a transcript's read mark: its session and which transcript ("session" or "agent-<id>"). */
export const transcriptKey = (sessionId: string, transcript: string) => `${sessionId}|${transcript}`

const markOf = ({ from: _from, ...mark }: ReadMark & { from: number }): ReadMark => mark

/** The session goes on `workItemId` from `at` on: its traces and its replies' tokens go there (issue #69). */
function setSessionItem(session: SessionState, workItemId: string | null, at: string) {
  if (session.work_item_id !== workItemId || session.history.length === 0) session.history.push({ at, work_item_id: workItemId })
  session.work_item_id = workItemId
}

/** The work item session `sessionId` was on at `at`, by its history (issue #69); null when on none. */
export function sessionItemAt(state: ProjectState, sessionId: string, at: string): string | null {
  const history = state.sessions[sessionId]?.history ?? []
  return history.findLast((entry) => entry.at <= at)?.work_item_id ?? null
}

/**
 * Session `sessionId` takes up `item` (issue #54): it holds it and its traces go on it. The session
 * holding it before is taken over and moved off it, only while it is still on it; an item the
 * session held before is released, only while it still held it.
 */
function takeUp(state: ProjectState, item: WorkItemState, sessionId: string, at: string, inCall: boolean) {
  const session = (state.sessions[sessionId] ??= newSession(sessionId))
  item.taken_up_in_call = inCall
  if (item.held_by && item.held_by !== sessionId) moveOff(state, item, item.held_by, 'taken_over', at)
  for (const other of Object.values(state.workItems)) if (other !== item && other.held_by === sessionId) other.held_by = null
  if (item.status === 'active') item.held_by = sessionId
  setSessionItem(session, item.work_item_id, at)
  session.left = null
  if (!item.sessions.includes(sessionId)) item.sessions.push(sessionId)
}

/** A stop: the session holding the item no longer does, and its traces go on no item. */
function release(state: ProjectState, item: WorkItemState, how: 'stopped', at: string) {
  if (item.held_by) moveOff(state, item, item.held_by, how, at)
  item.held_by = null
}

function moveOff(state: ProjectState, item: WorkItemState, sessionId: string, how: 'stopped' | 'taken_over', at: string) {
  const session = state.sessions[sessionId]
  if (session?.work_item_id !== item.work_item_id) return
  setSessionItem(session, null, at)
  session.left = { work_item_id: item.work_item_id, how, at }
}

/** The open work item session `sessionId` holds (issue #54), if any. */
export const heldItemOf = (state: ProjectState, sessionId: string): WorkItemState | undefined =>
  Object.values(state.workItems).find((item) => item.held_by === sessionId && item.status === 'active')

export const findWorkItemByTokenHash = (state: ProjectState, tokenHash: string) =>
  Object.values(state.workItems).find((item) => item.token_hash === tokenHash)
export function workReportsOf(events: readonly DrillmasterEvent[], workItemId: string, atStep?: { stage?: number; step?: number }) {
  return events.filter(
    (event): event is Extract<DrillmasterEvent, { type: 'work_reported' | 'gate_submitted' }> =>
      (event.type === 'work_reported' || event.type === 'gate_submitted') &&
      event.work_item_id === workItemId &&
      (atStep?.stage === undefined || event.stage === atStep.stage) &&
      (atStep?.step === undefined || event.step === atStep.step),
  )
}
export function workTracesOf(events: readonly DrillmasterEvent[], workItemId: string, atStep?: { stage?: number; step?: number }) {
  return events.filter(
    (event): event is WorkTrace =>
      event.type === 'work_trace' &&
      event.work_item_id === workItemId &&
      (atStep?.stage === undefined || event.stage === atStep.stage) &&
      (atStep?.step === undefined || event.step === atStep.step),
  )
}
export type WorkflowView =
  | {
      kind: 'overview'
      version: string
      objective: WorkflowDocument['objective']
      stages: { n: number; name: string; purpose: string; if?: string; steps: number }[]
      labels: WorkflowDocument['labels']
      tool_captures: WorkflowDocument['tool_captures']
      /** The project's own key format, when it has one (issue #39). */
      key_pattern?: string
    }
  | { kind: 'stage'; version: string; stage: { n: number; name: string; purpose: string; if?: string }; steps: StepView[] }
  | { kind: 'full'; workflow: WorkflowDocument }

export interface StepView {
  n: string
  name: string
  instruction: string
  if?: string
  gate: string
  rules: { ref: string; rule: string; verified_by: string }[]
  report: string[]
}

export interface WorkflowQuery {
  stage?: number
  full?: boolean
  version?: string
}

export const findVersion = (state: ProjectState, version: string) => state.versions.find((candidate) => candidate.version === version)

/** Where a label's name was read: the work item's own version, the latest, or the name stored when it was reported. */
type LabelNameSource = 'item' | 'latest' | 'stored'

function resolveLabelName(state: Pick<ProjectState, 'versions' | 'workflow'>, item: Pick<WorkItemState, 'workflow_version' | 'labels'> | undefined, guid: string, stored?: string): { name: string; source: LabelNameSource } {
  const own = item ? state.versions.find((version) => version.version === item.workflow_version)?.labels.find((label) => label.guid === guid) : undefined
  if (own) return { name: own.name, source: 'item' }
  const latest = state.workflow?.labels.find((label) => label.guid === guid)
  if (latest) return { name: latest.name, source: 'latest' }
  return { name: item?.labels[guid]?.name ?? stored ?? guid, source: 'stored' }
}

/**
 * A label's name as readers show it, followed by its GUID: in the work item's own version, else in
 * the latest, else the name stored when it was reported (`stored` for a label the item no longer holds).
 */
export const labelNameOf = (state: Pick<ProjectState, 'versions' | 'workflow'>, item: Pick<WorkItemState, 'workflow_version' | 'labels'> | undefined, guid: string, stored?: string) =>
  resolveLabelName(state, item, guid, stored).name

/**
 * A work item's labels by the names readers show, each GUID once. Two GUIDs that come to one name (a
 * label renamed in a newer version and its name given to another) stay apart: the item's own
 * version keeps the name, and the other says where its name was read.
 */
export function namedLabelsOf(state: Pick<ProjectState, 'versions' | 'workflow'>, item: Pick<WorkItemState, 'workflow_version' | 'labels'>): { guid: string; name: string; value: boolean }[] {
  const resolved = Object.entries(item.labels).map(([guid, label]) => ({ guid, value: label.value, ...resolveLabelName(state, item, guid) }))
  const shownNames = new Map<string, string>()
  for (const source of ['item', 'latest', 'stored'] as const) {
    for (const label of resolved.filter((candidate) => candidate.source === source)) {
      const where = source === 'latest' ? `in workflow ${state.workflow!.version}` : 'as reported'
      const taken = new Set(shownNames.values())
      let name = taken.has(label.name) ? `${label.name} (${where})` : label.name
      for (let n = 2; taken.has(name); n++) name = `${label.name} (${where}, ${n})`
      shownNames.set(label.guid, name)
    }
  }
  return resolved.map((label) => ({ guid: label.guid, name: shownNames.get(label.guid)!, value: label.value }))
}

export class WorkflowQueryError extends Error {}

export function viewWorkflow(state: ProjectState, query: WorkflowQuery): WorkflowView {
  if (!state.workflow) {
    throw new WorkflowQueryError('This project has no workflow yet. Owner sets the objective first (/drillmaster:setup, which calls workflow_setup).')
  }
  const workflow = query.version === undefined ? state.workflow : findVersion(state, query.version)
  if (!workflow) {
    throw new WorkflowQueryError(`There is no workflow version ${query.version}; the latest is ${state.workflow.version}.`)
  }
  if (query.full) return { kind: 'full', workflow }
  if (query.stage !== undefined) {
    const stage = workflow.stages.find((candidate) => candidate.n === query.stage)
    if (!stage) {
      throw new WorkflowQueryError(
        workflow.stages.length === 0
          ? `Workflow version ${workflow.version} has no work stages yet.`
          : `There is no work stage ${query.stage}; the work stages are 1-${workflow.stages.length}.`,
      )
    }
    return {
      kind: 'stage',
      version: workflow.version,
      stage: { n: stage.n, name: stage.name, purpose: stage.purpose, ...(stage.if ? { if: stage.if } : {}) },
      steps: stage.steps.map((step) => ({
        n: `${stage.n}.${step.n}`,
        name: step.name,
        instruction: step.instruction,
        ...(step.if ? { if: step.if } : {}),
        gate: step.gate,
        rules: step.rules.map((ruleRef) => {
          const rule = findRule(workflow, ruleRef)!
          return { ref: ruleRef, rule: rule.rule, verified_by: rule.verified_by }
        }),
        report: step.report,
      })),
    }
  }
  return {
    kind: 'overview',
    version: workflow.version,
    objective: workflow.objective,
    stages: workflow.stages.map((stage) => ({ n: stage.n, name: stage.name, purpose: stage.purpose, ...(stage.if ? { if: stage.if } : {}), steps: stage.steps.length })),
    // Where a label came from (an input before 0.15) is left out, as workflowForReading leaves it out.
    labels: workflow.labels.map(({ from_input: _origin, ...label }) => label),
    tool_captures: workflow.tool_captures,
    ...(workflow.key_pattern !== undefined ? { key_pattern: workflow.key_pattern } : {}),
  }
}
