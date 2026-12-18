import type { Feedback } from './feedback.js'
import type { UsageBucket } from './tokens.js'
import type { ReadMark } from './transcripts.js'
import type { VersionLevel, WorkflowDocument } from './workflow.js'

export interface EventEnvelope {
  id: string
  at: string
  /** The workflow version the event was made under: its work item's, or the project's. */
  workflow_version?: string
  drillmaster_version?: string
  /** The Drillmaster server that wrote the event; each writes its own files in the Drillmaster repository. */
  writer?: string
  /**
   * The Claude Code session: of a hook's event, the session it came from; of an event a Drillmaster
   * tool call wrote, the session found for the call by its tool use id (issue #54), when one was.
   */
  session_id?: string
  /** Of a record made from Owner's words: the session Owner said them in (issue #54). */
  owner_session_id?: string
}

export interface ProjectInitialized extends EventEnvelope {
  type: 'project_initialized'
  dir: string
  workflow: WorkflowDocument
}

export interface WorkflowChanged extends EventEnvelope {
  type: 'workflow_changed'
  workflow: WorkflowDocument
  reason: string
  level?: VersionLevel
  retro_id?: string
  /** The proposal it applied, before retrospectives made one plan. */
  proposal?: number
  /** The plan of the retrospective it applied. */
  plan?: number
  /**
   * The staged change it applied: its hand-in and its changes. retro_ids is always [] since 0.23
   * (issue #64): changing the workflow is apart from the retrospective, and nothing reads it, but
   * older machines that import these events read it.
   */
  staged?: {
    hand_in: number
    retro_ids: string[]
    changes: { change: string; purpose: string; open_items: OpenItems }[]
    /** Before 0.24: the purpose of the experiment the version opened. */
    experiment_purpose?: string
    /** What Owner expects from the version, or what to watch (issue #66). */
    note?: string
  }
  /**
   * The steps, by GUID, that this version's changes let open work items go through: touched only by
   * go-through changes, never by a redo change. Absent: every changed step is redone, as before.
   */
  go_through?: string[]
}

/** A retrospective's proposal, from before Drillmaster made one plan of what Owner agreed. */
export interface Proposal {
  id: number
  change: string
  purpose: string
  measure: string
  hypothesis?: string
  null_hypothesis?: string
  target?: number | null
  judge_after?: number
  ops: unknown[]
  /** References to what the proposal builds on; one that an earlier proposal adds makes it depend on that one. */
  relies_on?: string[]
  depends_on?: number[]
}

export interface RetroFindings {
  opening?: string
  should: string
  did: string
  why: string
  keep: Feedback[]
  improve: Feedback[]
}

export interface RetrospectiveRan extends EventEnvelope {
  type: 'retrospective_ran'
  retro_id: string
  work_items: string[]
  /** Drillmaster's findings, before 0.24; since then a retrospective has a summary instead (issue #66). */
  findings?: RetroFindings
  /** What happened since the last retrospective, built by code, as Agent got it (issue #66). */
  summary?: string
  /** Before 0.24 only; read by nothing (issue #66). */
  proposals?: Proposal[]
}

/** One change of a retrospective's plan: what Owner agreed, as workflow operations. */
export interface PlanChange {
  id: number
  change: string
  purpose: string
  ops: unknown[]
}

/** The one workflow experiment a plan opens, for all its changes together. */
export interface PlanExperiment {
  measure: string
  purpose: string
  hypothesis?: string
  null_hypothesis?: string
  target?: number | null
  judge_after?: number
}

/** Drillmaster's plan of the changes Owner agreed after discussing a retrospective's findings. */
export interface RetrospectivePlanned extends EventEnvelope {
  type: 'retrospective_planned'
  retro_id: string
  /** What Owner agreed, in Owner's words, as Agent passed it on. */
  agreed: string
  changes: PlanChange[]
  experiment: PlanExperiment
  /** Why the plan's measure could never show an improvement: the plan then applies without an experiment. */
  experiment_problem?: string
  dropped: { change: string; error: string }[]
}

/** Owner approved or declined a retrospective's plan as a whole, in AskUserQuestion. */
export interface PlanDecided extends EventEnvelope {
  type: 'plan_decided'
  retro_id: string
  plan: number
  approved: boolean
  prompt: string
  via: 'question' | 'chat'
  comment?: string
  /** For a decision in chat: the event of Owner's words it rests on. */
  owner_words?: string
}

/**
 * 'prompt' is from Drillmaster before 0.3, when a word filter read Owner's chat words; 'chat' is
 * since 0.6, when Drillmaster's judge reads that Owner accepted in Owner's own words.
 */
export type DecidedVia = 'prompt' | 'question' | 'chat'

/** What an applied change means for open work items: redo the steps it touched, or let it go through. */
export type OpenItems = 'redo' | 'go_through'

/** One change of the staged change: what Owner and Agent agreed, as workflow operations. */
export interface StagedChange {
  change: string
  purpose: string
  ops: unknown[]
  open_items: OpenItems
  /** The event that added it: its new stages, steps and rules take their GUIDs from it. */
  added_by: string
}

/**
 * Every staging event names `base`, the staging event it was made on (null for the first ever). One
 * whose base is no longer the latest was made on an older staged change, on another machine, and is
 * ignored.
 */
interface StagingEvent extends EventEnvelope {
  base: string | null
}

/** Agent added, amended or removed one change of the staged change. */
export interface ChangeStaged extends StagingEvent {
  type: 'change_staged'
  edit: 'add' | 'amend' | 'remove'
  /** amend, remove: the change, counted from 1. */
  n?: number
  change?: string
  purpose?: string
  ops?: unknown[]
  open_items?: OpenItems
  /** The workflow version the change was checked against: the staged change's base version. */
  on_version: string
  /** Owner's words that asked for the edit, or said yes to it: the event of them, and the words, short. */
  owner_words?: string
  quote?: string
  /** Where the quote starts in Owner's line. */
  quote_at?: number
  /** The edit's key, as its question names it. */
  key?: string
  /** Owner's lines read for the edit, which it used up: Owner's yes there counts for no other edit. */
  words_used?: string[]
}

/** Agent moved the staged change onto the workflow as it is now, after fixing its references. */
export interface StageRebased extends StagingEvent {
  type: 'stage_rebased'
  version: string
  /** The changes whose operations Agent rewrote for the workflow as it is now, by number. */
  ops?: { n: number; ops: unknown[] }[]
}

/** Agent handed the staged change to Owner, with Drillmaster's review of it (and before 0.24, the experiment it planned). */
export interface StageHandedIn extends StagingEvent {
  type: 'stage_handed_in'
  hand_in: number
  review: string
  /** Before 0.24 (issue #66): the experiment Drillmaster planned. */
  experiment?: PlanExperiment
  /** Why the measure could never show an improvement, or why there is nothing to measure: no experiment then. */
  experiment_problem?: string
  /** The workflow version the staged change makes: Owner approves the hand-in by naming it (issue #64). */
  version?: string
}

/** Owner approved, or sent back, a hand-in, in Owner's own words. */
export interface StageDecided extends StagingEvent {
  type: 'stage_decided'
  hand_in: number
  approved: boolean
  by: 'owner'
  via: 'chat'
  quote: string
  /** The event of Owner's words it rests on. */
  owner_words?: string
}

/** Owner had the staged change thrown away, in Owner's own words. */
export interface StageDropped extends StagingEvent {
  type: 'stage_dropped'
  quote: string
  owner_words?: string
}

/** Agent set the staged change's note: what Owner expects from the version, or what to watch (issue #66). Empty removes it. */
export interface StageNoted extends StagingEvent {
  type: 'stage_noted'
  note: string
}

export type StagingEventOf = ChangeStaged | StageRebased | StageHandedIn | StageDecided | StageDropped | StageNoted

/** An edit of the staged change, as Agent asks for it: add, amend or remove one change. */
export interface AskedEdit {
  action: 'add' | 'amend' | 'remove'
  n?: number
  change?: string
  purpose?: string
  ops?: unknown[]
  open_items?: OpenItems
}

/**
 * Agent wanted to stage an edit Owner had not asked for: it waits as Agent's question to Owner, and
 * Owner's yes stages it. Not a staging event: it doesn't move the staged change.
 */
export interface StageAsked extends EventEnvelope {
  type: 'stage_asked'
  staging: AskedEdit
  /** The edit's key, as its question names it. */
  key: string
  /** The question, as Agent asks it. */
  ask: string
  on_version: string
}

/** Owner said no to Agent's waiting question: it waits no more. */
export interface StageAskAnswered extends EventEnvelope {
  type: 'stage_ask_answered'
  /** The stage_asked event. */
  ask: string
  quote: string
  owner_words?: string
}

export interface OwnerDecided extends EventEnvelope {
  type: 'owner_decided'
  retro_id: string
  approved: number[]
  declined: number[]
  prompt: string
  via?: DecidedVia
  comment?: string
}

export interface OwnerAsked extends EventEnvelope {
  type: 'owner_asked'
  session_id: string
  tool_use_id: string
  questions: string[]
}

export interface SessionRegistered extends EventEnvelope {
  type: 'session_registered'
  session_id: string
  source: string
}

/** Where a session's Claude Code transcript is on the machine that ran it (issue #69, Owner's Q4: kept in the events). */
export interface SessionTranscript extends EventEnvelope {
  type: 'session_transcript'
  session_id: string
  path: string
}

/** The tokens of a session's replies on one work item, read from its transcript (issue #69). */
export interface TokensUsedPart {
  work_item_id: string
  /** The item was delivered or abandoned before these replies. */
  closed: boolean
  first_at: string
  last_at: string
  /**
   * The step the item was at when these replies were made (round 31): null when at no step, such as
   * past the last step before the delivery, or after it. Written on every part from 0.27.0; a part
   * without it is from before, when the step was not recorded.
   */
  step_guid?: string | null
  usage: UsageBucket[]
}

/**
 * One read of a session's transcript, or of one of its subagents' (issue #69): the tokens of the
 * replies on work items, by item, and where the read stopped. Replies outside work items are read
 * past and not counted (Owner's Q5); a read that counted none only moves its mark.
 */
export interface TokensUsed extends EventEnvelope {
  type: 'tokens_used'
  session_id: string
  /** "session", or "agent-<agent id>" for a subagent's transcript. */
  transcript: string
  /** Where the read started (`from`) and stopped. */
  read: ReadMark & { from: number }
  parts: TokensUsedPart[]
  /** The item of every part, when they share one: the event then goes with that item's events. */
  work_item_id?: string
}

/**
 * One call of Drillmaster's reviewer and the tokens it used (issue #69), recorded whatever the call
 * then did. Booked in equal shares on the items named; a start's labels check names none and its
 * key instead, and joins the item that start made (`labelRecordsOf`).
 */
export interface ReviewerUsed extends EventEnvelope {
  type: 'reviewer_used'
  kind: string
  work_item_ids: string[]
  key?: string
  usage: UsageBucket[]
  /** Attempts whose usage is not known: a timeout or a crash. */
  unknown_attempts: number
  failed: boolean
  /**
   * The step the call judged (round 31): a gate's or a skip's, and a labels check made at a gate or a
   * skip. Null for a call of no step: a start's labels check, Owner's words, the measures, a staged
   * change. Written on every call from 0.27.0; a call without it is from before.
   */
  step_guid?: string | null
}

export interface WorkItemStarted extends EventEnvelope {
  type: 'work_item_started'
  work_item_id: string
  /** The work item's name (`nameOf`), for servers before 0.15; before 0.15, the issue Agent gave. */
  issue: string
  /** From 0.15: the work item's key and title. Absent on older events, whose issue is split. */
  key?: string
  title?: string
  /** From 0.15: the last stage the session works on; the session stops after it. */
  target_stage_guid?: string
  description?: string
  workflow_version: string
  token_hash: string
  stage: number | null
  step: number | null
  /** GUIDs of the stages this session works on; absent for every stage. From 0.15, every stage up to the target, for servers before it. */
  stage_guids?: string[]
}

/** A later session takes the work item up, with a new token that voids the old one. */
export interface WorkItemResumed extends EventEnvelope {
  type: 'work_item_resumed'
  work_item_id: string
  token_hash: string
  /** The session that held the work item when this resume, by a call whose session was found, took it over (issue #54). */
  took_over_from?: string
  target_stage_guid?: string
  stage_guids?: string[]
}

/** A label Agent reported for a work item: its GUID, its name as the defining version gave it then, and true or false. */
export interface ReportedLabel {
  guid: string
  name: string
  value: boolean
}

/**
 * Agent reported labels of a work item (issue #39): a patch of the item's labels, a dictionary of
 * what Agent reported, by label GUID. Written with the start, gate or skip that carries it (and in
 * phase 2 of round 17 by the input tool of then), at the item's position when the call was made.
 */
export interface LabelsReported extends EventEnvelope {
  type: 'labels_reported'
  work_item_id: string
  stage: number | null
  step: number | null
  step_guid?: string
  labels: ReportedLabel[]
}

/**
 * Drillmaster checked the labels a call reports (issue #39), as it judges a gate. A disagreement
 * refuses the call; `error` when the reviewer failed. A start's check runs before the work item
 * exists: it names the start's key, and no work item.
 */
export interface LabelsChecked extends EventEnvelope {
  type: 'labels_checked'
  work_item_id?: string
  key?: string
  stage: number | null
  step: number | null
  step_guid?: string
  labels: ReportedLabel[]
  accepted: boolean
  /** Why Drillmaster disagrees: which labels, and why. The error when the check failed. */
  why: string
  error?: string
}

/**
 * A start, gate or skip refused because a stage's or step's `if` can't be told without labels that
 * are not reported (issue #39). Logged only: it changes nothing in the fold and counts in no measure.
 */
export interface LabelsNeeded extends EventEnvelope {
  type: 'labels_needed'
  work_item_id?: string
  key?: string
  stage: number | null
  step: number | null
  step_guid?: string
  labels: { guid: string; name: string }[]
  needed_by: { kind: 'stage' | 'step'; guid: string; name: string }
}

/** Agent changed a work item's key, title or description (work_item_update). */
export interface WorkItemEdited extends EventEnvelope {
  type: 'work_item_edited'
  work_item_id: string
  changes: { key?: { from: string | null; to: string }; title?: { from: string; to: string }; description?: { from: string; to: string } }
  why?: string
}

/** A work item moved to a newer workflow version at an update step, keeping the steps it had done that are unchanged. */
export interface WorkItemUpdated extends EventEnvelope {
  type: 'work_item_updated'
  work_item_id: string
  from_version: string
  to_version: string
  /** GUIDs of the steps kept as done. */
  kept: string[]
  resumes_at: Position & { step_guid?: string }
  done: boolean
}

export type SkipDecider = 'self' | 'drillmaster' | 'owner'

export interface StepSkipRequested extends EventEnvelope {
  type: 'step_skip_requested'
  work_item_id: string
  stage: number
  step: number
  step_guid?: string
  decided_by: SkipDecider
  why: string
}

export interface StepSkipDecided extends EventEnvelope {
  type: 'step_skip_decided'
  work_item_id: string
  stage: number
  step: number
  step_guid?: string
  accepted: boolean
  /** 'condition' when the step's or its stage's `if` isn't met, with no request. */
  by: 'agent' | 'drillmaster' | 'owner' | 'condition'
  via?: DecidedVia
  /** For a decision in chat: the event of Owner's words it rests on. */
  owner_words?: string
  why: string
  next: Position
  done: boolean
}

export interface SessionBound extends EventEnvelope {
  type: 'session_bound'
  session_id: string
  work_item_id: string
}

export interface WorkTrace extends EventEnvelope {
  type: 'work_trace'
  session_id: string
  work_item_id: string | null
  stage: number | null
  step: number | null
  step_guid?: string
  hook: string
  tool?: string
  tool_use_id?: string
  input?: string
  error?: boolean
  exit_code?: number
  /** The last lines of what the tool printed, unless a tool capture kept what it printed instead. */
  output?: string
  /** What the workflow's tool captures kept of a shell command's output. */
  captures?: { name: string; lines: string[]; fields: Record<string, string>[] }[]
  /** Tool captures whose command matched, but whose pipeline kept nothing. */
  capture_found_nothing?: string[]
  output_may_be_shortened?: boolean
  prompt?: string
  /** Agent's message at the end of its turn (Stop), as Owner read it. */
  agent_message?: string
  /** The questions Agent asked Owner in AskUserQuestion (PreToolUse), with their options. */
  asked?: { question: string; options: string[] }[]
  /** What Owner answered in AskUserQuestion, each question in full, with Owner's note. */
  answers?: { question: string; answer: string; notes?: string }[]
  /** Answers Agent filled in itself in an AskUserQuestion call: Agent's words, never Owner's. */
  agent_answers?: { question: string; answer: string; notes?: string }[]
  raw?: unknown
}

export const REPORT_KINDS = ['impediment', 'better_way', 'decision', 'question', 'assumption', 'required', 'added_step'] as const
export type ReportKind = (typeof REPORT_KINDS)[number]

export interface WorkReported extends EventEnvelope {
  type: 'work_reported'
  work_item_id: string
  stage: number | null
  step: number | null
  step_guid?: string
  kind: ReportKind
  text: string
  /** Before 0.15: a decision's choice and who made it, a question's question and answer. */
  chosen?: string
  by?: string
  why?: string
  asked?: string
  answer?: string
  /** From 0.15: files that show what the report is about, stored under the event. */
  artifacts?: Artifact[]
}

export interface SelfCheck {
  rule: string
  accepted: boolean
  evidence: string
}

export interface GateSubmitted extends EventEnvelope {
  type: 'gate_submitted'
  work_item_id: string
  stage: number
  step: number
  step_guid?: string
  gate: 'self' | 'drillmaster' | 'owner'
  self_check: SelfCheck[]
  text: string
  /** The traces at this step whose tool captures kept output, as evidence for the gate. */
  capture_traces?: string[]
  /** From 0.15: files that show the result, stored under the event. */
  artifacts?: Artifact[]
}

export interface InputAnswer {
  name: string
  value: string
  explanation?: string
}

/** A work item input set before labels, at the start (no step) or at a step; a later one changes it. */
export interface InputSet extends EventEnvelope {
  type: 'input_set'
  work_item_id: string
  stage: number | null
  step: number | null
  step_guid?: string
  name: string
  value: string
  explanation?: string
  by: 'agent' | 'drillmaster' | 'owner'
  /** For an input Owner set in chat: the event of Owner's words it rests on. */
  owner_words?: string
  /**
   * When the change makes a step that was skipped by its condition apply: the step the work item
   * goes back to, and the GUIDs of the done steps before it, which it keeps.
   */
  goes_back?: { to: Position & { step_guid?: string }; kept: string[] }
}

export interface Position {
  stage: number | null
  step: number | null
}

export interface GateVerdict extends EventEnvelope {
  type: 'gate_verdict'
  work_item_id: string
  stage: number
  step: number
  step_guid?: string
  accepted: boolean
  by: 'agent' | 'drillmaster' | 'owner'
  via?: DecidedVia
  /** For a decision in chat: the event of Owner's words it rests on. */
  owner_words?: string
  why: string
  rule: string | null
  next: Position
  done: boolean
}

export interface ReviewFailed extends EventEnvelope {
  type: 'review_failed'
  work_item_id: string
  stage: number
  step: number
  step_guid?: string
  error: string
}

export interface WorkItemDelivered extends EventEnvelope {
  type: 'work_item_delivered'
  work_item_id: string
  /** Before 0.15: the pull request, and the artifacts of the delivery. */
  pr?: string
  /** From 0.15: the text of the last accepted gate hand-in; what Drillmaster says when every step was skipped. */
  summary?: string
  artifacts?: Artifact[]
}

/**
 * Owner had the work item abandoned, in Owner's own words, which Drillmaster read (issue #44): it
 * ends early, closed, at the step it stopped. Stored with Agent's post mortem. `stage` and `step`
 * are null past its last step.
 */
export interface WorkItemAbandoned extends EventEnvelope {
  type: 'work_item_abandoned'
  work_item_id: string
  /** Agent's account of why the work ends here, as Owner gave it. */
  why: string
  /** Owner's words, short, and the event they were said in. */
  quote: string
  owner_words: string
  stage: number | null
  step: number | null
}

/**
 * Work on a work item stopped (issue #54): the session that held it no longer does, and the item
 * stays open at its step. `implicit: 'switched'` when the session took up another item without
 * stopping it, which the PostToolUse hook found; `session_id` then names that session.
 */
export interface WorkItemStopped extends EventEnvelope {
  type: 'work_item_stopped'
  work_item_id: string
  why: string
  stage: number | null
  step: number | null
  implicit?: 'switched'
}

/** A start or resume refused because its session held another open work item (issue #54). */
export interface TakeUpRefused extends EventEnvelope {
  type: 'take_up_refused'
  session_id: string
  tool: 'work_item_start' | 'work_item_resume'
  /** What the refused call named: the work item a resume named, when it was found, and the key. */
  work_item_id?: string
  key?: string
  /** The work item the session held. */
  held: { work_item_id: string; key: string | null }
}

export interface Artifact {
  name: string
  path: string
  media_type: string
  bytes: number
}

/** The friction judge's verdict on each of Owner's inputs on a work item. Drillmaster 0.3 wrote it. */
export interface OwnerInputsJudged extends EventEnvelope {
  type: 'owner_inputs_judged'
  work_item_id: string
  inputs: { event: string; friction: boolean; why: string }[]
}

export interface ComplaintsGrouped extends EventEnvelope {
  type: 'complaints_grouped'
  /** Each problem names the complaints it groups by their ids (see drillmasterPage.ts). */
  groups: { tool: string; summary: string; complaints: string[] }[]
}

/** Drillmaster 0.3 wrote it. */
export interface FrictionPlaced extends EventEnvelope {
  type: 'friction_placed'
  work_item_id: string
  inputs: { event: string; step_guid: string | null; why: string }[]
}

/** Where a judged measure happened on a work item: at a step, or where no step should have caught it. */
export interface MeasureOccurrence {
  step_guid: string | null
  /** The ids of the events it is about. */
  events: string[]
  why: string
}

export interface MeasureJudgement {
  measure: string
  occurrences: MeasureOccurrence[]
}

/** Drillmaster's judgement of the measures on what happened to a work item after its post mortem, such as Owner's corrections after delivery. */
export interface LateMeasuresJudged extends EventEnvelope {
  type: 'late_measures_judged'
  work_item_id: string
  /** The last event of the work item it judged. */
  through: string
  measured: MeasureJudgement[]
}

/**
 * Drillmaster's judgement of the workflow's measures on a delivered work item (issue #66), in place
 * of its post mortem. With `error` and no `measured`: the judgement failed, and the measures stay
 * unjudged; it is tried once more.
 */
export interface MeasuresJudged extends EventEnvelope {
  type: 'measures_judged'
  work_item_id: string
  measured?: MeasureJudgement[]
  /** The last event of the work item the judgement read. */
  judged_through?: string
  error?: string
}

/** A change Agent proposed in a retrospective: what it is about, and the proposal (issue #66). */
export type NotedProposal = Feedback

/** Agent's analysis and proposals of a retrospective, as Agent recorded them with Owner (issue #66). The latest per retrospective counts. */
export interface RetrospectiveNoted extends EventEnvelope {
  type: 'retrospective_noted'
  retro_id: string
  analysis: string
  proposals: NotedProposal[]
}

/** Owner answered one of Drillmaster's questions with words of their own instead of deciding it. */
export interface OwnerCommented extends EventEnvelope {
  type: 'owner_commented'
  /** Which question: its key (questionKeyOf in state.ts). */
  question: string
  work_item_id?: string
  comment: string
}

export interface PostMortemWritten extends EventEnvelope {
  type: 'post_mortem_written'
  work_item_id: string
  author: 'agent' | 'drillmaster'
  keep: Feedback[]
  change: Feedback[]
  /** Before 0.24: Agent's reflections on experiments, which went in 0.24 (issue #66); read by nothing. */
  experiment_reflections?: unknown[]
  /** Drillmaster's judgement of each measure the workflow defines; missing when it could not judge them. */
  measured?: MeasureJudgement[]
  /** The last event of the work item the judgement read; what came after is judged later. */
  judged_through?: string
}

/**
 * Drillmaster's judge read Owner's words for these questions: each with the latest of Owner's words
 * it read, so the same words aren't read twice. What it found Owner accepted follows as decisions.
 */
export interface OwnerWordsJudged extends EventEnvelope {
  type: 'owner_words_judged'
  /** undecided_why: why Drillmaster read Owner's words and left the question waiting. */
  judged: { question: string; last_words: string; undecided_why?: string }[]
  error?: string
}

export type DrillmasterEvent =
  | ProjectInitialized
  | WorkflowChanged
  | SessionRegistered
  | SessionTranscript
  | TokensUsed
  | ReviewerUsed
  | WorkItemStarted
  | WorkItemResumed
  | WorkItemUpdated
  | StepSkipRequested
  | StepSkipDecided
  | SessionBound
  | WorkTrace
  | WorkReported
  | GateSubmitted
  | GateVerdict
  | ReviewFailed
  | InputSet
  | WorkItemDelivered
  | WorkItemAbandoned
  | WorkItemStopped
  | TakeUpRefused
  | WorkItemEdited
  | LabelsReported
  | LabelsChecked
  | LabelsNeeded
  | PostMortemWritten
  | LateMeasuresJudged
  | MeasuresJudged
  | RetrospectiveNoted
  | OwnerInputsJudged
  | FrictionPlaced
  | ComplaintsGrouped
  | RetrospectiveRan
  | OwnerDecided
  | RetrospectivePlanned
  | PlanDecided
  | OwnerAsked
  | OwnerCommented
  | OwnerWordsJudged
  | ChangeStaged
  | StageRebased
  | StageHandedIn
  | StageDecided
  | StageDropped
  | StageNoted
  | StageAsked
  | StageAskAnswered

export type NewEvent = DrillmasterEvent extends infer E
  ? E extends DrillmasterEvent
    ? Omit<E, 'id' | 'at'>
    : never
  : never
