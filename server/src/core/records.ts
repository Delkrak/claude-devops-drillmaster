import { deliveryCounts, firstClosingOf } from './closing.js'
import { complaintsByTool } from './drillmasterPage.js'
import type { Artifact, DrillmasterEvent, MeasureJudgement, WorkTrace } from './events.js'
import type { Feedback } from './feedback.js'
import { ownerInputsOf } from './ownerInputs.js'
import { refOfGuid, stepGuidAt } from './refs.js'
import { itemJoiningStartRecord } from './review.js'
import type { ProjectState } from './state.js'
import { GATE_TOOL_NAME, FINISHED_CALL_HOOKS, shownToolName } from './toolCalls.js'
import { totalsOf } from './tokenViews.js'
import { toSemver } from './versions.js'
import type { WorkflowDocument } from './workflow.js'

/**
 * Records (issue #74): what Drillmaster recorded, as Agent reads it with query_logs. A record is a
 * stable projection of one event, or of one part of it, under a record kind. Internals (token
 * hashes, raw hook payloads, writers, transcript paths, workflow documents) and legacy records stay
 * out (round 27 Amendment A).
 */

export const ITEM_KINDS = ['item_started', 'item_resumed', 'item_edited', 'item_updated', 'item_stopped', 'item_abandoned', 'item_delivered'] as const
export const STAGING_KINDS = ['change_staged', 'stage_rebased', 'stage_handed_in', 'stage_decided', 'stage_dropped', 'stage_noted', 'stage_asked', 'stage_ask_answered'] as const

export const RECORD_KINDS = [
  ...ITEM_KINDS,
  'take_up_refused',
  'gate_submitted',
  'gate_verdict',
  'review_failed',
  'skip_requested',
  'skip_decided',
  'input_set',
  'labels_reported',
  'labels_checked',
  'labels_needed',
  'report',
  'post_mortem',
  'measures_judged',
  'owner_words',
  'agent_question',
  'agent_message',
  'tool_call',
  'owner_question',
  'tokens',
  'reviewer_call',
  'workflow_version',
  ...STAGING_KINDS,
  'retrospective',
  'complaint',
  'session',
] as const
export type RecordKind = (typeof RECORD_KINDS)[number]

/** Names that stand for several kinds. */
export const RECORD_GROUPS: Readonly<Record<string, readonly RecordKind[]>> = {
  item: ITEM_KINDS,
  holding: ['item_stopped', 'item_resumed', 'take_up_refused'],
  skip: ['skip_requested', 'skip_decided'],
  labels: ['labels_reported', 'labels_checked', 'labels_needed'],
  staging: STAGING_KINDS,
}

/** The bulky kinds: in an answer only when asked for by name (Owner's Q3). */
export const NAMED_ONLY_KINDS: readonly RecordKind[] = ['tool_call', 'tokens']

/** The kinds made from more than one event, or from the whole log: made only when a query needs them. */
export const DERIVED_KINDS: ReadonlySet<RecordKind> = new Set(['owner_words', 'agent_question', 'complaint', 'retrospective'])

/** The kinds whose records can have a step (D26): `steps` and `count_by: "step"` carry on these only. */
export const STEP_KINDS: readonly RecordKind[] = [
  'item_started',
  'item_updated',
  'item_stopped',
  'item_abandoned',
  'gate_submitted',
  'gate_verdict',
  'review_failed',
  'skip_requested',
  'skip_decided',
  'input_set',
  'labels_reported',
  'labels_checked',
  'labels_needed',
  'report',
  'owner_words',
  'agent_question',
  'agent_message',
  'tool_call',
  'owner_question',
  'tokens',
  'reviewer_call',
]

/** The kinds `sum` adds up (D27). */
export const SUM_KINDS: readonly RecordKind[] = ['tokens', 'reviewer_call']

/** The kinds each kind-specific filter carries on, from the records' facets (D26). */
export const FILTER_KINDS = {
  accepted: ['gate_verdict', 'skip_decided', 'labels_checked'],
  failed: ['tool_call', 'reviewer_call'],
  rules: ['gate_submitted', 'gate_verdict'],
  report_kinds: ['report'],
  roles: ['owner_words'],
  after_delivery: ['owner_words'],
  tools: ['tool_call', 'complaint'],
  by: ['gate_verdict', 'skip_decided', 'input_set'],
  steps: STEP_KINDS,
} as const satisfies Record<string, readonly RecordKind[]>

/** The kinds each `count_by` value carries on; the others carry on every kind (D26). */
export const COUNT_BY_KINDS: Readonly<Record<string, readonly RecordKind[]>> = {
  rule: FILTER_KINDS.rules,
  tool: FILTER_KINDS.tools,
  report_kind: ['report'],
  review_kind: ['reviewer_call'],
  by: FILTER_KINDS.by,
  step: STEP_KINDS,
}

/** A step as an event places it: by its GUID, else by its numbers (before GUIDs, and the built-in step 0.1). */
export interface StepPlace {
  guid?: string
  stage?: number
  step?: number
  /** Numbers to find by their GUID in the record's own version: a gate call names its step by them. */
  resolve?: true
}

/**
 * The part of a record that depends on its event alone, made once per event object. Item ids,
 * step GUIDs and versions are named at query time, from the query's own snapshot.
 */
export interface BaseRecord {
  id: string
  event_id: string
  at: string
  kind: RecordKind
  item_ids: string[]
  /** A start's record, which names a key and no item: it joins the item that start made, at query time. */
  join_key?: string
  /**
   * The items an Owner's question names by its keys (D25), and its step when the keys name exactly
   * one item and one step: the step is named at query time, in the version that item was on then.
   */
  asked?: { items: string[]; place?: { item: string; stage: number; step: number } }
  step?: StepPlace
  version?: string
  session?: string
  fields: Record<string, unknown>
  /** For filters: rules, tool, failed, accepted, report kind, review kind, role, after delivery. */
  facets: Facets
}

export interface Facets {
  rules?: string[]
  tool?: string
  failed?: boolean
  accepted?: boolean
  report_kind?: string
  review_kind?: string
  role?: string
  after_delivery?: boolean
  /** Who decided (D33): a verdict's, a skip decision's or an input's `by`. */
  by?: string
  /** Tokens and cost, for sums. */
  tokens?: number
  cost?: number | null
}

/** Fields that only come with `full` (D4): bulky or rarely needed. */
export const FULL_ONLY_FIELDS: ReadonlySet<string> = new Set(['output', 'captures', 'input', 'ops'])

const placeOf = (event: { step_guid?: string; stage?: number | null; step?: number | null }): StepPlace | undefined =>
  event.step_guid ? { guid: event.step_guid } : typeof event.stage === 'number' && typeof event.step === 'number' ? { stage: event.stage, step: event.step } : undefined

const positionOf = (position: { stage: number | null; step: number | null }) => (position.stage === null ? null : `${position.stage}.${position.step}`)

const artifactsOf = (artifacts: readonly Artifact[] | undefined) => (artifacts ?? []).map((artifact) => ({ name: artifact.name, path: artifact.path, media_type: artifact.media_type, bytes: artifact.bytes }))

const feedbackOf = (feedback: readonly Feedback[]) => feedback.map((entry) => ({ text: entry.text, refs: entry.refs.map((mention) => mention.ref) }))

/** What the hooks keep of a trace (`hooks.ts`): an input's first 2,000 characters, an output's last 20 lines, a message's first 4,000. */
const MAX_RECORDED_INPUT = 2000
const MAX_RECORDED_OUTPUT_LINES = 20
const MAX_RECORDED_MESSAGE = 4000

const sessionOf = (event: DrillmasterEvent) => event.session_id ?? event.owner_session_id

let projections = 0
/** How many events were projected so far: for the cache's test. */
export const projectionCount = () => projections

const cache = new WeakMap<DrillmasterEvent, BaseRecord[]>()

/** The records an event gives on its own, made once per event object (D8). Derived kinds are not among them. */
export function recordsOfEvent(event: DrillmasterEvent): BaseRecord[] {
  let records = cache.get(event)
  if (!records) {
    projections++
    records = project(event)
    cache.set(event, records)
  }
  return records
}

/** The event types whose records `recordsOfEvent` makes, by kind: a query looks only at these. */
export const EVENT_TYPES_OF_KIND: Readonly<Record<string, readonly DrillmasterEvent['type'][]>> = {
  item_started: ['work_item_started'],
  item_resumed: ['work_item_resumed'],
  item_edited: ['work_item_edited'],
  item_updated: ['work_item_updated'],
  item_stopped: ['work_item_stopped'],
  item_abandoned: ['work_item_abandoned'],
  item_delivered: ['work_item_delivered'],
  take_up_refused: ['take_up_refused'],
  gate_submitted: ['gate_submitted'],
  gate_verdict: ['gate_verdict'],
  review_failed: ['review_failed'],
  skip_requested: ['step_skip_requested'],
  skip_decided: ['step_skip_decided'],
  input_set: ['input_set'],
  labels_reported: ['labels_reported'],
  labels_checked: ['labels_checked'],
  labels_needed: ['labels_needed'],
  report: ['work_reported'],
  post_mortem: ['post_mortem_written'],
  measures_judged: ['measures_judged', 'late_measures_judged', 'post_mortem_written'],
  agent_message: ['work_trace'],
  tool_call: ['work_trace'],
  owner_question: ['owner_asked', 'owner_commented', 'owner_words_judged'],
  tokens: ['tokens_used'],
  reviewer_call: ['reviewer_used'],
  workflow_version: ['project_initialized', 'workflow_changed'],
  change_staged: ['change_staged'],
  stage_rebased: ['stage_rebased'],
  stage_handed_in: ['stage_handed_in'],
  stage_decided: ['stage_decided'],
  stage_dropped: ['stage_dropped'],
  stage_noted: ['stage_noted'],
  stage_asked: ['stage_asked'],
  stage_ask_answered: ['stage_ask_answered'],
  session: ['session_registered', 'session_bound'],
}

function project(event: DrillmasterEvent): BaseRecord[] {
  const head = (kind: RecordKind, fields: Record<string, unknown>, more: Partial<BaseRecord> = {}): BaseRecord => ({
    id: event.id,
    event_id: event.id,
    at: event.at,
    kind,
    item_ids: 'work_item_id' in event && typeof event.work_item_id === 'string' ? [event.work_item_id] : [],
    ...(event.workflow_version !== undefined ? { version: toSemver(event.workflow_version) } : {}),
    ...(sessionOf(event) ? { session: sessionOf(event) } : {}),
    fields,
    facets: {},
    ...more,
  })
  switch (event.type) {
    case 'work_item_started':
      return [
        head('item_started', { key: event.key ?? null, title: event.title ?? event.issue, description: event.description ?? '', target_stage_guid: event.target_stage_guid ?? null, starts_at: positionOf(event) }, { step: placeOf(event) }),
      ]
    case 'work_item_resumed':
      return [head('item_resumed', { took_over_from: event.took_over_from ?? null, target_stage_guid: event.target_stage_guid ?? null })]
    case 'work_item_edited':
      return [head('item_edited', { changes: event.changes, why: event.why ?? '' })]
    case 'work_item_updated':
      return [
        head('item_updated', { from_version: event.from_version, to_version: event.to_version, kept_step_guids: event.kept, resumes_at: positionOf(event.resumes_at), done: event.done }, { version: toSemver(event.to_version), step: placeOf(event.resumes_at) }),
      ]
    case 'work_item_stopped':
      return [head('item_stopped', { why: event.why, implicit: event.implicit ?? null }, { step: placeOf(event) })]
    case 'work_item_abandoned':
      return [head('item_abandoned', { why: event.why, quote: event.quote }, { step: placeOf(event) })]
    case 'work_item_delivered':
      return [head('item_delivered', { summary: event.summary ?? '', ...(event.pr ? { pr: event.pr } : {}), artifacts: artifactsOf(event.artifacts) })]
    case 'take_up_refused':
      return [
        head(
          'take_up_refused',
          { tool: event.tool, named: event.key ?? event.work_item_id ?? null, held: event.held.work_item_id },
          { item_ids: [...new Set([...(event.work_item_id ? [event.work_item_id] : []), event.held.work_item_id])] },
        ),
      ]
    case 'gate_submitted':
      return [
        head(
          'gate_submitted',
          { gate: event.gate, text: event.text, self_check: event.self_check.map((check) => ({ rule: check.rule, accepted: check.accepted, evidence: check.evidence })), artifacts: artifactsOf(event.artifacts), capture_traces: event.capture_traces ?? [] },
          { step: placeOf(event), facets: { rules: event.self_check.map((check) => check.rule) } },
        ),
      ]
    case 'gate_verdict': {
      const rules = event.rule ? event.rule.split(', ') : []
      // Owner judges the whole step: an Owner verdict names its step's rules, none of them failed (D34).
      const owners = event.by === 'owner'
      return [
        head(
          'gate_verdict',
          { accepted: event.accepted, by: event.by, ...(event.via ? { via: event.via } : {}), ...(owners ? { step_rules: rules } : { rules }), why: event.why, next: positionOf(event.next), done: event.done },
          { step: placeOf(event), facets: { ...(owners ? {} : { rules }), accepted: event.accepted, by: event.by } },
        ),
      ]
    }
    case 'review_failed':
      return [head('review_failed', { error: event.error }, { step: placeOf(event) })]
    case 'step_skip_requested':
      return [head('skip_requested', { decided_by: event.decided_by, why: event.why }, { step: placeOf(event) })]
    case 'step_skip_decided':
      return [
        head('skip_decided', { accepted: event.accepted, by: event.by, ...(event.via ? { via: event.via } : {}), why: event.why, next: positionOf(event.next), done: event.done }, { step: placeOf(event), facets: { accepted: event.accepted, by: event.by } }),
      ]
    case 'input_set':
      return [
        head(
          'input_set',
          { name: event.name, value: event.value, explanation: event.explanation ?? '', by: event.by, goes_back: event.goes_back ? { to: positionOf(event.goes_back.to), kept_step_guids: event.goes_back.kept } : null },
          { step: placeOf(event), facets: { by: event.by } },
        ),
      ]
    case 'labels_reported':
      return [head('labels_reported', { labels: event.labels.map((label) => ({ guid: label.guid, name: label.name, value: label.value })) }, { step: placeOf(event) })]
    case 'labels_checked':
      return [
        head(
          'labels_checked',
          { labels: event.labels.map((label) => ({ guid: label.guid, name: label.name, value: label.value })), accepted: event.accepted, why: event.why, error: event.error ?? null },
          { step: placeOf(event), facets: { accepted: event.accepted }, ...(event.work_item_id ? {} : event.key !== undefined ? { join_key: event.key } : {}) },
        ),
      ]
    case 'labels_needed':
      return [
        head(
          'labels_needed',
          { labels: event.labels.map((label) => ({ guid: label.guid, name: label.name })), needed_by: event.needed_by },
          { step: placeOf(event), ...(event.work_item_id ? {} : event.key !== undefined ? { join_key: event.key } : {}) },
        ),
      ]
    case 'work_reported': {
      const fields: Record<string, unknown> = { report_kind: event.kind, text: event.text }
      for (const field of ['why', 'chosen', 'by', 'asked', 'answer'] as const) if (event[field] !== undefined) fields[field] = event[field]
      fields.artifacts = artifactsOf(event.artifacts)
      return [head('report', fields, { step: placeOf(event), facets: { report_kind: event.kind } })]
    }
    case 'post_mortem_written':
      // Drillmaster's own post mortem is a legacy record, but its judged measures count (round 27 AQ1).
      if (event.author === 'drillmaster') return event.measured ? [head('measures_judged', measuredFields(event.measured, event.judged_through))] : []
      return [head('post_mortem', { keep: feedbackOf(event.keep), change: feedbackOf(event.change) })]
    case 'measures_judged':
      return [head('measures_judged', { ...measuredFields(event.measured ?? [], event.judged_through), ...(event.error ? { error: event.error } : {}) })]
    case 'late_measures_judged':
      return [head('measures_judged', { ...measuredFields(event.measured, event.through), late: true })]
    case 'work_trace':
      return traceRecords(event, head)
    case 'owner_asked':
      return [head('owner_question', { asked: 'drillmaster', questions: event.questions })]
    case 'owner_commented':
      return [head('owner_question', { asked: 'owner_comment', question: event.question, comment: event.comment }, askedOf([event.question]))]
    case 'owner_words_judged':
      return [
        head(
          'owner_question',
          {
            asked: 'owner_words_judged',
            judged: event.judged.map((judged) => ({ question: judged.question, last_words: judged.last_words, ...(judged.undecided_why ? { undecided_why: judged.undecided_why } : {}) })),
            ...(event.error ? { error: event.error } : {}),
          },
          askedOf(event.judged.map((judged) => judged.question)),
        ),
      ]
    case 'tokens_used':
      return event.parts.map((part, index) => {
        const totals = totalsOf(part.usage)
        const stepGuid = (part as { step_guid?: string | null }).step_guid
        return head(
          'tokens',
          { transcript: event.transcript, closed: part.closed, first_at: part.first_at, last_at: part.last_at, tokens: totals.tokens, cost: totals.cost, lines: totals.lines.map((line) => ({ model: line.model, tokens: line.tokens, cost: line.cost })) },
          { id: index === 0 ? event.id : `${event.id}#tokens:${index + 1}`, item_ids: [part.work_item_id], ...(stepGuid ? { step: { guid: stepGuid } } : {}), facets: { tokens: totals.tokens, cost: totals.cost } },
        )
      })
    case 'reviewer_used': {
      const totals = totalsOf(event.usage)
      const stepGuid = (event as { step_guid?: string | null }).step_guid
      return [
        head(
          'reviewer_call',
          { review_kind: event.kind, failed: event.failed, unknown_attempts: event.unknown_attempts, tokens: totals.tokens, cost: totals.cost, lines: totals.lines.map((line) => ({ model: line.model, tokens: line.tokens, cost: line.cost })) },
          {
            item_ids: event.work_item_ids,
            ...(event.work_item_ids.length === 0 && event.key !== undefined ? { join_key: event.key } : {}),
            ...(stepGuid ? { step: { guid: stepGuid } } : {}),
            facets: { failed: event.failed, review_kind: event.kind, tokens: totals.tokens, cost: totals.cost },
          },
        ),
      ]
    }
    case 'project_initialized':
      return [head('workflow_version', { version: event.workflow.version, reason: 'the project was set up' }, { version: event.workflow.version })]
    case 'workflow_changed':
      return [
        head(
          'workflow_version',
          {
            version: event.workflow.version,
            ...(event.level ? { level: event.level } : {}),
            reason: event.reason,
            note: event.staged?.note ?? null,
            staged_changes: (event.staged?.changes ?? []).map((change) => ({ change: change.change, purpose: change.purpose, open_items: change.open_items })),
            ...(event.staged ? { hand_in: event.staged.hand_in } : {}),
            go_through_step_guids: event.go_through ?? [],
          },
          { version: event.workflow.version },
        ),
      ]
    case 'change_staged':
      return [
        head('change_staged', {
          edit: event.edit,
          ...(event.n !== undefined ? { n: event.n } : {}),
          ...(event.change !== undefined ? { change: event.change } : {}),
          ...(event.purpose !== undefined ? { purpose: event.purpose } : {}),
          ...(event.open_items ? { open_items: event.open_items } : {}),
          on_version: event.on_version,
          ...(event.quote !== undefined ? { quote: event.quote } : {}),
          ...(event.ops ? { ops: event.ops } : {}),
        }),
      ]
    case 'stage_rebased':
      return [head('stage_rebased', { on_version: event.version, ...(event.ops ? { ops: event.ops } : {}) })]
    case 'stage_handed_in':
      return [head('stage_handed_in', { hand_in: event.hand_in, makes_version: event.version ?? null, review: event.review })]
    case 'stage_decided':
      return [head('stage_decided', { hand_in: event.hand_in, approved: event.approved, quote: event.quote })]
    case 'stage_dropped':
      return [head('stage_dropped', { quote: event.quote })]
    case 'stage_noted':
      return [head('stage_noted', { note: event.note })]
    case 'stage_asked':
      return [head('stage_asked', { ask: event.ask, edit: { action: event.staging.action, ...(event.staging.n !== undefined ? { n: event.staging.n } : {}), ...(event.staging.change !== undefined ? { change: event.staging.change } : {}), ...(event.staging.purpose !== undefined ? { purpose: event.staging.purpose } : {}) }, on_version: event.on_version })]
    case 'stage_ask_answered':
      return [head('stage_ask_answered', { ask: event.ask, quote: event.quote })]
    case 'session_registered':
      return [head('session', { what: 'registered', source: event.source })]
    case 'session_bound':
      return [head('session', { what: 'bound' })]
    default:
      return []
  }
}

/** The question key forms that name a work item (`questionKeyOf`): `<kind> <work item id> <stage>.<step> | <last move>`. */
const ITEM_QUESTION_KEY = /^(owner_gate|step_skip|item_abandon) (\S+)(?: (\d+)\.(\d+))?/

/** What an Owner's question's keys name (D25): its items, and its step when there is exactly one of each. */
function askedOf(keys: readonly string[]): Partial<BaseRecord> {
  const named = keys.flatMap((key) => {
    const match = ITEM_QUESTION_KEY.exec(key)
    if (!match) return []
    const stage = match[3] === undefined ? undefined : Number(match[3])
    return [{ item: match[2]!, ...(stage !== undefined ? { stage, step: Number(match[4]) } : {}) }]
  })
  if (!named.length) return {}
  const items = [...new Set(named.map((entry) => entry.item))]
  const places = [...new Set(named.filter((entry) => entry.stage !== undefined).map((entry) => `${entry.item} ${entry.stage}.${entry.step}`))]
  const only = items.length === 1 && places.length === 1 && named.every((entry) => entry.stage !== undefined) ? named[0]! : undefined
  return { asked: { items, ...(only ? { place: { item: only.item, stage: only.stage!, step: only.step! } } : {}) } }
}

function measuredFields(measured: readonly MeasureJudgement[], through: string | undefined) {
  return {
    measures: measured.map((judgement) => ({ measure: judgement.measure, occurrences: judgement.occurrences.map((occurrence) => ({ step_guid: occurrence.step_guid, events: occurrence.events, why: occurrence.why })) })),
    ...(through ? { judged_through: through } : {}),
  }
}

/** A trace's records: a finished tool call, Agent's end-of-turn message. Owner's words and Agent's questions are derived (D8). */
function traceRecords(event: WorkTrace, head: (kind: RecordKind, fields: Record<string, unknown>, more?: Partial<BaseRecord>) => BaseRecord): BaseRecord[] {
  if (event.hook === 'Stop' && event.agent_message !== undefined) {
    // The hook cut a long message at 4,000 characters with "..." (D28).
    const cutWhenRecorded = event.agent_message.length === MAX_RECORDED_MESSAGE + 3 && event.agent_message.endsWith('...')
    return [head('agent_message', { message: event.agent_message, ...(cutWhenRecorded ? { message_cut: true } : {}) }, { step: placeOf(event) })]
  }
  if (!FINISHED_CALL_HOOKS.has(event.hook) || !event.tool) return []
  const failed = event.error === true || event.hook === 'PostToolUseFailure'
  const tool = shownToolName(event.tool)
  // What it did is worked out at query time, relative to the project's folder.
  const fields: Record<string, unknown> = { tool, did: '', failed }
  if (event.exit_code !== undefined) fields.exit_code = event.exit_code
  if (event.input !== undefined) fields.input = event.input
  if (event.output !== undefined) fields.output = event.output
  if (event.captures?.length) fields.captures = event.captures.map((capture) => ({ name: capture.name, lines: capture.lines, fields: capture.fields }))
  // What the hook cut before storing it (D28): the record says so, as the query's own `cut` can't.
  if (event.input !== undefined && event.input.length === MAX_RECORDED_INPUT + 3 && event.input.endsWith('...')) fields.input_cut = true
  if (event.output !== undefined && (event.output.startsWith('...') || event.output.split(/\r?\n/).length >= MAX_RECORDED_OUTPUT_LINES)) fields.output_tail = true
  if (event.output_may_be_shortened) fields.output_may_be_shortened = true
  if (event.capture_found_nothing?.length) fields.capture_found_nothing = event.capture_found_nothing
  return [head('tool_call', fields, { step: gateCallStep(event) ?? placeOf(event), facets: { tool, failed } })]
}

/** A gate call is traced after the item moved on: it is placed at the step its input names, as the item page does. */
function gateCallStep(event: WorkTrace): StepPlace | undefined {
  if (!GATE_TOOL_NAME.test(event.tool ?? '') || !event.input) return undefined
  try {
    const named = (JSON.parse(event.input) as { step?: unknown }).step
    if (typeof named !== 'string') return undefined
    const match = /^(?:step\s+)?(\d+)\.(\d+)$/.exec(named.trim())
    return match ? { stage: Number(match[1]), step: Number(match[2]), resolve: true } : undefined
  } catch {
    return undefined
  }
}

/**
 * The records made from the whole log, by kind (D8): Owner's words (`ownerInputsOf`, and Owner's
 * answers to AskUserQuestion), Agent's questions, complaints about Drillmaster's tools, and the
 * retrospectives with what Agent noted. Made from the query's own events.
 */
export function derivedRecords(kind: RecordKind, events: readonly DrillmasterEvent[], state: ProjectState, toolNames: readonly string[]): BaseRecord[] {
  switch (kind) {
    case 'owner_words':
      return ownerWordsRecords(events, state)
    case 'agent_question':
      return agentQuestionRecords(events)
    case 'complaint':
      return complaintRecords(events, toolNames)
    case 'retrospective':
      return retrospectiveRecords(events, state)
    default:
      return []
  }
}

const traceHead = (event: WorkTrace) => ({
  at: event.at,
  event_id: event.id,
  ...(event.workflow_version !== undefined ? { version: toSemver(event.workflow_version) } : {}),
  session: event.session_id,
  ...(placeOf(event) ? { step: placeOf(event) } : {}),
})

function ownerWordsRecords(events: readonly DrillmasterEvent[], state: ProjectState): BaseRecord[] {
  const traces = new Map(events.flatMap((event) => (event.type === 'work_trace' ? [[event.id, event] as const] : [])))
  const records: BaseRecord[] = ownerInputsOf(events).map((input) => {
    const trace = traces.get(input.event_id)!
    return {
      id: input.event_id,
      kind: 'owner_words',
      item_ids: input.work_item_id ? [input.work_item_id] : [],
      ...traceHead(trace),
      fields: { words: input.prompt, role: input.role, after_delivery: input.after_delivery, changed_work_after: input.changed_work_after },
      facets: { role: input.role, after_delivery: input.after_delivery },
    }
  })
  // Owner's answers to questions in AskUserQuestion: to Agent's own, or to one Drillmaster asked (before 0.7).
  const drillmasterQuestions = new Set(Object.values(state.ownerAsked).flat())
  const closings = firstClosingOf(events)
  const deliveredAt = new Map<string, string>()
  for (const event of events) if (event.type === 'work_item_delivered' && deliveryCounts(closings, event)) deliveredAt.set(event.work_item_id, event.at)
  for (const event of events) {
    if (event.type !== 'work_trace' || !event.answers?.length) continue
    event.answers.forEach((answer, index) => {
      const role = drillmasterQuestions.has(answer.question) ? 'drillmaster_answer' : 'answer'
      const delivered = event.work_item_id ? deliveredAt.get(event.work_item_id) : undefined
      const afterDelivery = delivered !== undefined && event.at > delivered
      records.push({
        id: `${event.id}#owner_words:${index + 1}`,
        kind: 'owner_words',
        item_ids: event.work_item_id ? [event.work_item_id] : [],
        ...traceHead(event),
        fields: { words: answer.answer, ...(answer.notes ? { notes: answer.notes } : {}), role, after_delivery: afterDelivery, question: answer.question },
        facets: { role, after_delivery: afterDelivery },
      })
    })
  }
  return records
}

const ASK_USER_QUESTION = /(?:^|__)AskUserQuestion$/

function agentQuestionRecords(events: readonly DrillmasterEvent[]): BaseRecord[] {
  const preByToolUse = new Map<string, WorkTrace>()
  const records: BaseRecord[] = []
  for (const event of events) {
    if (event.type !== 'work_trace' || !ASK_USER_QUESTION.test(event.tool ?? '')) continue
    if (event.hook === 'PreToolUse') {
      if (event.tool_use_id) preByToolUse.set(event.tool_use_id, event)
      continue
    }
    if (event.hook !== 'PostToolUse' || !event.asked?.length) continue
    const pre = event.tool_use_id ? preByToolUse.get(event.tool_use_id) : undefined
    // Agent's own answers are read once: from the PreToolUse trace, else from the PostToolUse one.
    const agentAnswers = pre?.agent_answers ?? event.agent_answers ?? []
    records.push({
      id: pre ? pre.id : `${event.id}#agent_question:1`,
      kind: 'agent_question',
      item_ids: event.work_item_id ? [event.work_item_id] : [],
      ...traceHead(event),
      event_id: pre?.id ?? event.id,
      fields: {
        questions: event.asked.map((asked) => ({ question: asked.question, options: asked.options })),
        agent_answers: agentAnswers.map((answer) => ({ question: answer.question, answer: answer.answer, by: 'agent' })),
      },
      facets: {},
    })
  }
  return records
}

function complaintRecords(events: readonly DrillmasterEvent[], toolNames: readonly string[]): BaseRecord[] {
  const byId = new Map(events.map((event) => [event.id, event] as const))
  const counts = new Map<string, number>()
  const records: BaseRecord[] = []
  const all = [...complaintsByTool(events, toolNames).entries()].flatMap(([tool, complaints]) => complaints.map((complaint) => ({ tool, complaint })))
  all.sort((a, b) => a.complaint.at.localeCompare(b.complaint.at) || a.complaint.id.localeCompare(b.complaint.id) || a.tool.localeCompare(b.tool))
  for (const { tool, complaint } of all) {
    const eventId = complaint.id.split('#')[0]!
    const event = byId.get(eventId)
    const n = (counts.get(eventId) ?? 0) + 1
    counts.set(eventId, n)
    records.push({
      id: `${eventId}#complaint:${n}`,
      event_id: eventId,
      at: complaint.at,
      kind: 'complaint',
      item_ids: complaint.work_item_id ? [complaint.work_item_id] : [],
      ...(event?.workflow_version !== undefined ? { version: toSemver(event.workflow_version) } : {}),
      ...(event && sessionOf(event) ? { session: sessionOf(event) } : {}),
      fields: { tool, source: complaint.source, text: complaint.text },
      facets: { tool },
    })
  }
  return records
}

function retrospectiveRecords(events: readonly DrillmasterEvent[], state: ProjectState): BaseRecord[] {
  let previousAt: string | null = null
  const records: BaseRecord[] = []
  const ran = events.filter((event): event is Extract<DrillmasterEvent, { type: 'retrospective_ran' }> => event.type === 'retrospective_ran').sort((a, b) => a.at.localeCompare(b.at))
  for (const event of ran) {
    // A retrospective before 0.24 has no summary: a legacy record, but it still bounds the next window.
    if (event.summary !== undefined) {
      const noted = state.retros[event.retro_id]?.noted
      records.push({
        id: event.id,
        event_id: event.id,
        at: event.at,
        kind: 'retrospective',
        item_ids: [],
        ...(event.workflow_version !== undefined ? { version: toSemver(event.workflow_version) } : {}),
        ...(sessionOf(event) ? { session: sessionOf(event) } : {}),
        fields: {
          retro_id: event.retro_id,
          window: { from: previousAt, to: event.at },
          work_item_ids: event.work_items,
          summary: event.summary,
          analysis: noted?.analysis ?? null,
          proposals: noted ? feedbackOf(noted.proposals) : [],
        },
        facets: {},
      })
    }
    previousAt = event.at
  }
  return records
}

/** A step's label in a version: "1.2 Name" by its GUID, else its numbers; null when no version has it. */
export function stepLabelOf(place: StepPlace, version: WorkflowDocument | undefined, versionsNewestFirst: readonly WorkflowDocument[]): string | null {
  if (place.guid) {
    for (const candidate of [...(version ? [version] : []), ...versionsNewestFirst]) {
      const ref = refOfGuid(candidate, place.guid)
      if (ref?.kind === 'step') return `${ref.name} ${ref.title}`
    }
    return null
  }
  if (place.stage === undefined || place.step === undefined) return null
  const numbers = `${place.stage}.${place.step}`
  // An event before GUIDs, or at the built-in step 0.1, is named by its numbers alone.
  const guid = place.resolve && version ? stepGuidAt(version, place.stage, place.step) : undefined
  const ref = guid ? refOfGuid(version!, guid) : undefined
  return ref ? `${ref.name} ${ref.title}` : numbers
}

/** The item a start's record joins (`labelRecordsOf`), found in the query's own events. */
export const joinedItemOf = (events: readonly DrillmasterEvent[], index: number, key: string) => itemJoiningStartRecord(events, index, key)
