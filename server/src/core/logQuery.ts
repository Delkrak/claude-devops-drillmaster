import { createHash } from 'node:crypto'
import { workflowEdits } from './changesPage.js'
import { REPORT_KINDS, type DrillmasterEvent } from './events.js'
import { sameKey } from './issueKey.js'
import { FIRST_VERSION_COUNTING_TOKENS, measureDeliveredItems, STEP_NOT_RECORDED, type ItemMeasures } from './measures.js'
import type { OwnerInputRole } from './ownerInputs.js'
import {
  DERIVED_KINDS,
  derivedRecords,
  EVENT_TYPES_OF_KIND,
  FULL_ONLY_FIELDS,
  joinedItemOf,
  NAMED_ONLY_KINDS,
  COUNT_BY_KINDS,
  FILTER_KINDS,
  SUM_KINDS,
  RECORD_GROUPS,
  RECORD_KINDS,
  recordsOfEvent,
  stepLabelOf,
  type BaseRecord,
  type RecordKind,
} from './records.js'
import { stepLabel } from './scoreboards.js'
import type { ProjectState } from './state.js'
import { whatCallDid } from './toolCalls.js'
import { currentToolName } from './toolNames.js'
import type { WorkflowDocument } from './workflow.js'
import { toSemver } from './versions.js'

/**
 * query_logs (issue #74): Agent's query over everything Drillmaster recorded, as records (records.ts).
 * Filters narrow, views shape, and every answer stays under ANSWER_LIMIT characters: long texts are
 * cut, and pages carry a cursor bound to the log as it was at the first page.
 */

/** Drillmaster's own page size, in characters of the answer's JSON (D9). */
export const ANSWER_LIMIT = 40_000
export const TEXT_LIMIT = 500
export const FULL_TEXT_LIMIT = 8_000
export const DEFAULT_LIMIT = 30
export const MAX_LIMIT = 200
export const MAX_COUNT_ROWS = 200

export const COUNT_BY = ['kind', 'item', 'step', 'rule', 'version', 'session', 'tool', 'day', 'report_kind', 'review_kind', 'by'] as const
export type CountBy = (typeof COUNT_BY)[number]
/** Who can have decided (D33): a verdict's, a skip decision's or an input's `by`. */
export const DECIDERS = ['agent', 'drillmaster', 'owner', 'condition'] as const
export const OWNER_WORD_ROLES = ['start', 'resume', 'retrospective', 'decision', 'stop', 'input', 'answer', 'drillmaster_answer'] as const satisfies readonly (OwnerInputRole | 'answer' | 'drillmaster_answer')[]

export interface LogQuery {
  kinds?: string[]
  ids?: string[]
  items?: string[]
  item_less?: boolean
  steps?: string[]
  rules?: string[]
  versions?: string[]
  sessions?: string[]
  retro?: string
  retro_items?: string
  roles?: string[]
  after_delivery?: boolean
  from?: string
  to?: string
  text?: string
  accepted?: boolean
  failed?: boolean
  report_kinds?: string[]
  tools?: string[]
  by?: string[]
  view?: 'records' | 'counts' | 'measures'
  count_by?: CountBy
  sum?: 'tokens' | 'cost'
  sort_by?: string
  newest_first?: boolean
  limit?: number
  next?: string
  full?: boolean
}

/** The log a query reads: one snapshot, so plain and derived records come from the same events (D8). */
export interface QueryLog {
  events: readonly DrillmasterEvent[]
  state: ProjectState
  toolNames: readonly string[]
  /**
   * Extra values on a measures row (working time, D23): their names, and the values of one item over
   * the events in the bound. Asked for only for the rows on the page, or every row when one sorts by them.
   */
  extraMeasures?: { names: readonly string[]; of: (events: readonly DrillmasterEvent[], workItemId: string) => Record<string, number> }
}

export class QueryRefused extends Error {}

const refuse = (message: string): never => {
  throw new QueryRefused(message)
}

/** The snapshot bound of a walk through pages: the newest time when the first page was made, and the events at that time. */
interface Bound {
  at: string
  ids: string[]
}

interface Cursor {
  hash: string
  bound: Bound
  after: { at: string; id: string } | { value: number | string | null; id: string }
}

const FILTER_KEYS = ['kinds', 'ids', 'items', 'item_less', 'steps', 'rules', 'versions', 'sessions', 'retro', 'retro_items', 'roles', 'after_delivery', 'from', 'to', 'text', 'accepted', 'failed', 'report_kinds', 'tools', 'by', 'view', 'count_by', 'sum', 'sort_by', 'newest_first'] as const

const hashOf = (query: LogQuery) => createHash('sha256').update(JSON.stringify(FILTER_KEYS.map((key) => [key, query[key] ?? null]))).digest('base64url').slice(0, 16)

const encodeCursor = (cursor: Cursor) => Buffer.from(JSON.stringify(cursor)).toString('base64url')

function decodeCursor(next: string, query: LogQuery): Cursor {
  let cursor: Cursor
  try {
    cursor = JSON.parse(Buffer.from(next, 'base64url').toString('utf8')) as Cursor
  } catch {
    return refuse('`next` is not a cursor query_logs gave: pass the `next` of the answer before, with the same filters.')
  }
  if (typeof cursor?.hash !== 'string' || !cursor.bound || !cursor.after) refuse('`next` is not a cursor query_logs gave: pass the `next` of the answer before, with the same filters.')
  if (cursor.hash !== hashOf(query)) refuse('`next` belongs to a query with other filters: pass the same filters as for the first page, or leave `next` out to start again.')
  return cursor
}

const inBound = (bound: Bound) => {
  const ids = new Set(bound.ids)
  return (event: DrillmasterEvent) => event.at < bound.at || (event.at === bound.at && ids.has(event.id))
}

function boundOf(events: readonly DrillmasterEvent[]): Bound {
  let at = ''
  for (const event of events) if (event.at > at) at = event.at
  return { at, ids: events.filter((event) => event.at === at).map((event) => event.id) }
}

let derivedBuilds = 0
/** How many derived lists were made so far: for the cache's test. */
export const derivedBuildCount = () => derivedBuilds

/** Derived lists, per snapshot's events and bound (D8): a cache of the tool's own. */
const derivedCache = new WeakMap<readonly DrillmasterEvent[], Map<string, BaseRecord[]>>()

function derivedOf(log: QueryLog, kind: RecordKind, bound: Bound, eventsInBound: () => DrillmasterEvent[]) {
  let byKey = derivedCache.get(log.events)
  if (!byKey) derivedCache.set(log.events, (byKey = new Map()))
  const key = `${kind}|${bound.at}|${bound.ids.join(',')}`
  let records = byKey.get(key)
  if (!records) {
    derivedBuilds++
    records = derivedRecords(kind, eventsInBound(), log.state, log.toolNames)
    byKey.set(key, records)
  }
  return records
}

/** A record as Agent gets it: its head, then its own fields. */
export interface OutRecord {
  id: string
  at: string
  kind: RecordKind
  items: string[]
  step?: string
  version?: string
  session?: string
  [field: string]: unknown
}

interface Matched {
  base: BaseRecord
  itemIds: string[]
  step: string | null
  /** With `text`: the fields the words were found in, by the names the record shows (D32). */
  matchedIn?: string[]
}

/** Fields `named` shows under another name (D32). */
const SHOWN_NAMES: Readonly<Record<string, string>> = { target_stage_guid: 'target_stage', kept_step_guids: 'kept_steps', go_through_step_guids: 'go_through_steps', work_item_ids: 'work_items' }

/** Runs a query on one snapshot of the log. Refusals throw QueryRefused, with words for Agent. */
export function queryLog(log: QueryLog, query: LogQuery) {
  const view = query.view ?? 'records'
  if (query.retro !== undefined && (query.from !== undefined || query.to !== undefined)) refuse('`retro` is a time window of its own: leave out `from` and `to` with it, or use them without `retro`.')
  if (view !== 'counts' && (query.count_by !== undefined || query.sum !== undefined)) refuse('`count_by` and `sum` go with view "counts".')
  if (view === 'counts' && query.count_by === undefined) refuse(`view "counts" needs \`count_by\`: one of ${COUNT_BY.join(', ')}.`)
  if (view !== 'measures' && query.sort_by !== undefined) refuse('`sort_by` goes with view "measures".')
  if (query.from !== undefined && Number.isNaN(Date.parse(query.from))) refuse(`\`from\` is no time: give an ISO time, e.g. "2026-11-09T10:00:00Z".`)
  if (query.to !== undefined && Number.isNaN(Date.parse(query.to))) refuse(`\`to\` is no time: give an ISO time, e.g. "2026-11-09T10:00:00Z".`)

  if (query.from !== undefined && query.to !== undefined && Date.parse(query.from) >= Date.parse(query.to)) refuse('`from` must be before `to`: `from` is exclusive and `to` inclusive, so a window from a time to itself holds nothing.')
  if (query.item_less === true && query.items !== undefined) refuse('`items` and `item_less: true` exclude each other: `item_less` keeps only records of no work item.')
  if (query.item_less === true && query.retro_items !== undefined) refuse('`retro_items` and `item_less: true` exclude each other: `retro_items` keeps only records of work items.')

  // An empty list or a text of no words filters nothing anyone meant (D37), in every view.
  for (const key of LIST_FILTERS) if (Array.isArray(query[key]) && (query[key] as unknown[]).length === 0) refuse(`\`${key}\` is an empty list: give at least one entry, or leave \`${key}\` out.`)
  if (query.text !== undefined && !query.text.trim()) refuse('`text` has no words: give words to find, or leave `text` out.')
  for (const value of query.by ?? []) if (!(DECIDERS as readonly string[]).includes(value)) refuse(`There is no decider "${value}". \`by\` takes: ${DECIDERS.join(', ')}.`)

  const cursor = query.next !== undefined ? decodeCursor(query.next, query) : undefined
  const bound = cursor?.bound ?? boundOf(log.events)
  const isInBound = inBound(bound)
  let eventsInBoundCache: DrillmasterEvent[] | undefined
  const eventsInBound = () => (eventsInBoundCache ??= log.events.filter(isInBound))

  const context = contextOf(log)
  const window = windowOf(log, query)
  const itemFilter = itemsOf(log, query)

  if (view === 'measures') return measuresView(log, query, context, window, itemFilter, bound, cursor, eventsInBound)

  for (const role of query.roles ?? []) if (!(OWNER_WORD_ROLES as readonly string[]).includes(role)) refuse(`There is no role "${role}" of Owner's words. Roles: ${OWNER_WORD_ROLES.join(', ')}.`)
  for (const kind of query.report_kinds ?? []) if (!(REPORT_KINDS as readonly string[]).includes(kind)) refuse(`There is no report kind "${kind}". Report kinds: ${REPORT_KINDS.join(', ')}.`)
  checkVersions(log, query.versions)
  checkSessions(log, query.sessions)
  const stepMatch = stepMatcherOf(log, query.steps)
  checkRules(log, query.rules)

  const named = query.kinds ? expandKinds(query.kinds) : undefined
  const { kinds, leftOutKinds, sumKinds } = kindsOf(query, named)

  // The tools that were called, for `tools` and its refusal.
  const tools = query.tools?.map((tool) => currentToolName(tool.replace(/^mcp__.*?__/, '')))
  if (tools) {
    const called = toolsCalledOf(eventsInBound())
    const unknown = tools.filter((tool) => !called.has(tool))
    if (unknown.length) refuse(`No call of ${unknown.map((tool) => `"${tool}"`).join(', ')} is recorded. The tools that were called: ${[...called].sort().join(', ') || 'none'}.`)
  }
  const wordsOf = query.text?.toLowerCase().split(/\s+/).filter(Boolean)
  const ids = query.ids ? new Set(query.ids) : undefined

  const matches = (base: BaseRecord, itemIds: string[], stepBase: Pick<BaseRecord, 'step' | 'version'> = base): Matched | undefined => {
    if (ids && !ids.has(base.id) && !ids.has(base.event_id)) return undefined
    if (!window(base.at)) return undefined
    if (itemFilter && !itemIds.some((id) => itemFilter.has(id))) return undefined
    if (query.item_less && itemIds.length > 0) return undefined
    if (query.versions && !(base.version && query.versions.includes(base.version))) return undefined
    if (query.sessions && !(base.session && query.sessions.includes(base.session))) return undefined
    if (query.rules && !(base.facets.rules ?? []).some((rule) => query.rules!.includes(rule))) return undefined
    if (query.accepted !== undefined && base.facets.accepted !== query.accepted) return undefined
    if (query.failed !== undefined && base.facets.failed !== query.failed) return undefined
    if (query.report_kinds && !(base.facets.report_kind && query.report_kinds.includes(base.facets.report_kind))) return undefined
    if (query.roles && !(base.facets.role && query.roles.includes(base.facets.role))) return undefined
    if (query.after_delivery !== undefined && base.facets.after_delivery !== query.after_delivery) return undefined
    if (tools && !(base.facets.tool && tools.includes(base.facets.tool))) return undefined
    if (query.by && !(base.facets.by && query.by.includes(base.facets.by))) return undefined
    const step = context.stepOf(stepBase)
    if (stepMatch && !stepMatch(step)) return undefined
    if (wordsOf?.length) {
      const text = textOf(base.fields).toLowerCase()
      if (!wordsOf.every((word) => text.includes(word))) return undefined
      const matchedIn = Object.entries(base.fields)
        .filter(([, value]) => {
          const fieldText = textOf(value).toLowerCase()
          return wordsOf.some((word) => fieldText.includes(word))
        })
        .map(([key]) => SHOWN_NAMES[key] ?? key)
      return { base, itemIds, step, matchedIn }
    }
    return { base, itemIds, step }
  }

  const matched: Matched[] = []
  const leftOut: Record<string, number> = {}
  const plainKinds = new Set([...kinds, ...leftOutKinds].filter((kind) => !DERIVED_KINDS.has(kind)))
  const eventTypes = new Set([...plainKinds].flatMap((kind) => EVENT_TYPES_OF_KIND[kind] ?? []))
  const events = eventsInBound()
  events.forEach((event, index) => {
    if (!eventTypes.has(event.type) || !window(event.at)) return
    if (ids && !ids.has(event.id) && ![...ids].some((id) => id.startsWith(`${event.id}#`))) return
    for (const base of recordsOfEvent(event)) {
      if (!plainKinds.has(base.kind)) continue
      let itemIds = base.join_key !== undefined ? [...base.item_ids, ...[joinedItemOf(events, index, base.join_key)].filter((id): id is string => id !== undefined)] : base.item_ids
      let stepBase: Pick<BaseRecord, 'step' | 'version'> = base
      if (base.asked) {
        // An Owner's question names its items by its keys; one the state doesn't know is dropped (D25).
        itemIds = [...new Set([...base.item_ids, ...base.asked.items.filter((id) => log.state.workItems[id] !== undefined)])]
        const place = base.asked.place
        if (place && log.state.workItems[place.item]) stepBase = { step: { stage: place.stage, step: place.step, resolve: true }, version: itemVersionAt(events, index, place.item) }
      }
      const match = matches(base, itemIds, stepBase)
      if (!match) continue
      if (kinds.has(base.kind)) matched.push(match)
      else leftOut[base.kind] = (leftOut[base.kind] ?? 0) + 1
    }
  })
  for (const kind of kinds) {
    if (!DERIVED_KINDS.has(kind)) continue
    for (const base of derivedOf(log, kind, bound, eventsInBound)) {
      const match = matches(base, base.item_ids)
      if (match) matched.push(match)
    }
  }
  const order = (a: Matched, b: Matched) => a.base.at.localeCompare(b.base.at) || a.base.id.localeCompare(b.base.id)
  matched.sort(query.newest_first ? (a, b) => order(b, a) : order)

  const counts_by_kind: Record<string, number> = {}
  for (const match of matched) counts_by_kind[match.base.kind] = (counts_by_kind[match.base.kind] ?? 0) + 1
  const head = {
    total: matched.length,
    ...(view === 'records' ? { counts_by_kind } : {}),
    ...(Object.keys(leftOut).length || leftOutKinds.length ? { left_out: Object.fromEntries(leftOutKinds.map((kind) => [kind, leftOut[kind] ?? 0])) } : {}),
    as_of: bound.at,
    ...(ids ? { not_records: notRecordsOf(log, [...ids], matched, events) } : {}),
  }
  if (view === 'counts') return { ...head, ...countsOf(matched, query.count_by!, query.sum, sumKinds, context, query.newest_first === true) }

  const startAt = cursor ? matched.findIndex((match) => (query.newest_first ? order(match, afterOf(cursor)) < 0 : order(match, afterOf(cursor)) > 0)) : 0
  const rest = startAt < 0 ? [] : matched.slice(startAt)
  const limit = Math.min(query.limit ?? DEFAULT_LIMIT, MAX_LIMIT)
  const out = rest.slice(0, limit).map((match) => context.out(match, query.full === true))
  const page = fitPage(head, out)
  const last = rest[page.records.length - 1]
  const more = rest.length > page.records.length
  return {
    ...head,
    records: page.records,
    ...(page.stoppedForSize ? { note: `This page stopped at ${page.records.length} records to stay under ${ANSWER_LIMIT} characters; \`next\` reads on.` } : {}),
    ...(more && last ? { next: encodeCursor({ hash: hashOf(query), bound, after: { at: last.base.at, id: last.base.id } }) } : {}),
  }
}

/** The workflow version a work item was on at an event: its last start or update at or before it (D25). */
function itemVersionAt(events: readonly DrillmasterEvent[], index: number, workItemId: string): string | undefined {
  for (let i = index; i >= 0; i--) {
    const event = events[i]!
    if (event.type === 'work_item_updated' && event.work_item_id === workItemId) return toSemver(event.to_version)
    if (event.type === 'work_item_started' && event.work_item_id === workItemId) return toSemver(event.workflow_version)
  }
  return undefined
}

const afterOf = (cursor: Cursor): Matched => {
  const after = cursor.after as { at: string; id: string }
  return { base: { at: after.at, id: after.id } as BaseRecord, itemIds: [], step: null }
}

/** The kind-specific filters that narrow the kinds, and, without `kinds`, widen them to their own (D26). */
const FACET_FILTERS = ['accepted', 'failed', 'rules', 'report_kinds', 'roles', 'after_delivery', 'tools', 'by'] as const
const LIST_FILTERS = ['kinds', 'ids', 'items', 'steps', 'rules', 'versions', 'sessions', 'roles', 'report_kinds', 'tools', 'by'] as const
const carries = (name: string, kinds: readonly RecordKind[]) => `\`${name}\` (${kinds.join(', ')})`

/**
 * The kinds a query reads (D26, D27). With `kinds`, the facet filters and `steps` narrow them, and
 * a query that no asked kind carries is refused; without `kinds` (and `ids`), the facet filters and
 * `sum` mean exactly the kinds that carry them, the bulky ones too. `sum` and `count_by` never
 * narrow: each is refused when no kind left carries it.
 */
function kindsOf(query: LogQuery, named: RecordKind[] | undefined) {
  const facets = FACET_FILTERS.filter((filter) => query[filter] !== undefined)
  const narrowing: (keyof typeof FILTER_KINDS)[] = [...facets, ...(query.steps !== undefined ? (['steps'] as const) : [])]
  const described = (names: readonly (keyof typeof FILTER_KINDS)[]) => names.map((name) => carries(name, FILTER_KINDS[name])).join(' and ')
  let kinds: RecordKind[]
  let left: RecordKind[]
  let leftOutKinds: readonly RecordKind[] = []
  if (named) {
    kinds = named
    left = named.filter((kind) => narrowing.every((filter) => (FILTER_KINDS[filter] as readonly RecordKind[]).includes(kind)))
    if (!left.length) refuse(`No asked kind carries ${described(narrowing)}${narrowing.length > 1 ? ' together' : ''}. Asked: ${named.join(', ')}.`)
  } else if (query.ids !== undefined) {
    kinds = left = [...RECORD_KINDS]
  } else if (query.count_by !== undefined && query.count_by !== 'step' && COUNT_BY_KINDS[query.count_by] && !facets.length && query.sum === undefined) {
    // count_by alone counts the kinds that carry its field, the bulky ones too (D31).
    kinds = [...COUNT_BY_KINDS[query.count_by]!]
    left = kinds.filter((kind) => narrowing.every((filter) => (FILTER_KINDS[filter] as readonly RecordKind[]).includes(kind)))
    if (!left.length) refuse(`No kind carries ${carries(`count_by: "${query.count_by}"`, kinds)} and ${described(narrowing)} together.`)
  } else if (facets.length || query.sum !== undefined) {
    const wanted = [...facets.map((filter) => FILTER_KINDS[filter] as readonly RecordKind[]), ...(query.sum !== undefined ? [SUM_KINDS] : [])]
    kinds = RECORD_KINDS.filter((kind) => wanted.every((list) => list.includes(kind)))
    if (!kinds.length) refuse(`No kind carries ${[described(facets), ...(query.sum !== undefined ? [carries('sum', SUM_KINDS)] : [])].filter(Boolean).join(' and ')} together.`)
    left = kinds.filter((kind) => narrowing.every((filter) => (FILTER_KINDS[filter] as readonly RecordKind[]).includes(kind)))
  } else {
    kinds = RECORD_KINDS.filter((kind) => !NAMED_ONLY_KINDS.includes(kind))
    left = kinds
    leftOutKinds = NAMED_ONLY_KINDS
  }
  const sumKinds = left.filter((kind) => SUM_KINDS.includes(kind))
  if (query.sum !== undefined && !sumKinds.length) refuse(`No asked kind carries ${carries('sum', SUM_KINDS)}: it adds up their tokens or cost. Asked: ${kinds.join(', ')}.`)
  const countKinds = query.count_by !== undefined ? COUNT_BY_KINDS[query.count_by] : undefined
  if (countKinds && !left.some((kind) => countKinds.includes(kind))) refuse(`No asked kind carries ${carries(`count_by: "${query.count_by}"`, countKinds)}. Asked: ${left.join(', ')}.`)
  return { kinds: new Set(kinds), leftOutKinds, sumKinds }
}

/** Every kind a list of kinds and groups names. */
function expandKinds(names: readonly string[]): RecordKind[] {
  return [
    ...new Set(
      names.flatMap((name) => {
        if (RECORD_GROUPS[name]) return [...RECORD_GROUPS[name]!]
        if ((RECORD_KINDS as readonly string[]).includes(name)) return [name as RecordKind]
        return refuse(`There is no record kind "${name}". Kinds: ${RECORD_KINDS.join(', ')}. Groups: ${Object.entries(RECORD_GROUPS).map(([group, kinds]) => `${group} (${kinds.join(', ')})`).join('; ')}.`)
      }),
    ),
  ]
}

/** Every string in a record's fields, whole: what `text` searches. */
function textOf(value: unknown): string {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) return value.map(textOf).join('\n')
  if (value && typeof value === 'object') return Object.values(value).map(textOf).join('\n')
  return ''
}

/** The time window of `retro`, `from` and `to`: (from, to]. */
function windowOf(log: QueryLog, query: LogQuery): (at: string) => boolean {
  if (query.retro !== undefined) {
    const { from, to } = retroWindowOf(log, query.retro)
    return (at) => (from === null || at > from) && at <= to
  }
  const from = query.from !== undefined ? new Date(query.from).toISOString() : undefined
  const to = query.to !== undefined ? new Date(query.to).toISOString() : undefined
  return (at) => (from === undefined || at > from) && (to === undefined || at <= to)
}

/** The retrospectives with a summary (from 0.24): the only ones `retro` and `retro_items` name. */
function retrospectivesOf(log: QueryLog) {
  return log.events.filter((event): event is Extract<DrillmasterEvent, { type: 'retrospective_ran' }> => event.type === 'retrospective_ran')
}

function retroOf(log: QueryLog, retroId: string) {
  const all = retrospectivesOf(log)
  const retro = all.find((event) => event.retro_id === retroId && event.summary !== undefined)
  if (!retro) {
    const known = all.filter((event) => event.summary !== undefined).map((event) => `${event.retro_id} (${event.at})`)
    refuse(`There is no retrospective ${retroId} with a summary (one from before 0.24 has none). ${known.length ? `The retrospectives: ${known.join(', ')}.` : 'There is none yet.'}`)
  }
  return { retro: retro!, all }
}

/** X's window: after the retrospective before it (any, old ones too), up to and with X (`retroSummary`). */
function retroWindowOf(log: QueryLog, retroId: string) {
  const { retro, all } = retroOf(log, retroId)
  const before = all.filter((event) => event.at < retro.at).map((event) => event.at).sort().at(-1) ?? null
  return { from: before, to: retro.at }
}

/** The work items a query keeps: `items` (keys or ids) and `retro_items`, both when both are given. */
function itemsOf(log: QueryLog, query: LogQuery): Set<string> | undefined {
  let kept: Set<string> | undefined
  if (query.items) {
    const items = Object.values(log.state.workItems)
    kept = new Set(
      query.items.flatMap((wanted) => {
        const found = items.filter((item) => item.work_item_id === wanted || (item.key !== null && sameKey(item.key, wanted)))
        if (found.length) return found.map((item) => item.work_item_id)
        const recent = [...items].sort((a, b) => b.started_at.localeCompare(a.started_at)).slice(0, 30)
        return refuse(`There is no work item "${wanted}". ${recent.length ? `The latest: ${recent.map((item) => (item.key ? `${item.key} (${item.work_item_id})` : item.work_item_id)).join(', ')}${items.length > recent.length ? `, and ${items.length - recent.length} more (work_item_find finds them)` : ''}.` : 'There are no work items yet.'}`)
      }),
    )
  }
  if (query.retro_items !== undefined) {
    const { retro } = retroOf(log, query.retro_items)
    const ofRetro = new Set(retro.work_items)
    kept = kept ? new Set([...kept].filter((id) => ofRetro.has(id))) : ofRetro
  }
  return kept
}

function checkVersions(log: QueryLog, versions: readonly string[] | undefined) {
  if (!versions) return
  const known = log.state.versions.map((version) => version.version)
  for (const version of versions) if (!known.includes(version)) refuse(`There is no workflow version ${version}. The versions: ${known.join(', ')}.`)
}

function checkSessions(log: QueryLog, sessions: readonly string[] | undefined) {
  if (!sessions) return
  const lastAt = new Map<string, string>()
  for (const event of log.events) if (event.session_id) lastAt.set(event.session_id, event.at)
  for (const session of sessions) {
    if (lastAt.has(session)) continue
    const latest = [...lastAt.entries()].sort((a, b) => b[1].localeCompare(a[1])).slice(0, 10).map(([id]) => id)
    refuse(`No event of session ${session} is recorded. ${latest.length ? `The latest sessions: ${latest.join(', ')}.` : 'No session is recorded yet.'}`)
  }
}

function checkRules(log: QueryLog, rules: readonly string[] | undefined) {
  if (!rules) return
  const known = new Set(log.state.versions.flatMap((version) => version.policies.flatMap((policy) => policy.rules.map((rule) => `${policy.name} ${rule.id}`))))
  for (const event of log.events) {
    if (event.type === 'gate_verdict' && event.rule) for (const rule of event.rule.split(', ')) known.add(rule)
    if (event.type === 'gate_submitted') for (const check of event.self_check) known.add(check.rule)
  }
  for (const rule of rules) {
    if (known.has(rule)) continue
    const latest = log.state.workflow?.policies.flatMap((policy) => policy.rules.map((entry) => `${policy.name} ${entry.id}`)) ?? []
    refuse(`There is no rule "${rule}". Rules are named "<policy> <id>", e.g. "pr 1.1". ${latest.length ? `The latest workflow's rules: ${latest.join(', ')}.` : 'The latest workflow has no rules.'}`)
  }
}

/** `steps`: "1.2" or a step's exact name, against each record's own step (D5). A step no version knows is refused. */
function stepMatcherOf(log: QueryLog, steps: readonly string[] | undefined): ((label: string | null) => boolean) | undefined {
  if (!steps) return undefined
  const all = log.state.versions.flatMap((version) => version.stages.flatMap((stage) => stage.steps.map((step) => ({ numbers: `${stage.n}.${step.n}`, name: step.name.toLowerCase() }))))
  const wanted = steps.map((step) => step.trim().replace(/^step\s+/i, ''))
  for (const step of wanted) {
    if (step === '0.1' || all.some((known) => known.numbers === step || known.name === step.toLowerCase())) continue
    const latest = log.state.workflow?.stages.flatMap((stage) => stage.steps.map((entry) => `${stage.n}.${entry.n} ${entry.name}`)) ?? []
    refuse(`No workflow version has a step "${step}". The latest version's steps: ${latest.join('; ') || 'none'}; "0.1" is the built-in step.`)
  }
  return (label) => {
    if (label === null) return false
    const space = label.indexOf(' ')
    const numbers = space < 0 ? label : label.slice(0, space)
    const name = space < 0 ? '' : label.slice(space + 1).toLowerCase()
    return wanted.some((step) => step === numbers || step.toLowerCase() === name)
  }
}

function toolsCalledOf(events: readonly DrillmasterEvent[]) {
  const called = new Set<string>()
  for (const event of events) for (const base of event.type === 'work_trace' ? recordsOfEvent(event) : []) if (base.facets.tool) called.add(base.facets.tool)
  return called
}

/** Why an id gives no record (D5). */
function notRecordsOf(log: QueryLog, ids: readonly string[], matched: readonly Matched[], events: readonly DrillmasterEvent[]) {
  const found = new Set(matched.flatMap((match) => [match.base.id, match.base.event_id]))
  const byId = new Map(log.events.map((event) => [event.id, event] as const))
  return ids.flatMap((id) => {
    if (found.has(id)) return []
    const event = byId.get(id.split('#')[0]!)
    if (!event) return [{ id, why: 'no such event' }]
    if (!events.includes(event)) return [{ id, why: 'recorded after this walk began (see as_of)' }]
    if (id.includes('#')) return [{ id, why: 'no such record of the event (or other filters left it out)' }]
    return [{ id, why: whyNoRecord(event) }]
  })
}

const LEGACY_TYPES: ReadonlySet<string> = new Set(['retrospective_planned', 'plan_decided', 'owner_decided', 'complaints_grouped', 'owner_inputs_judged', 'friction_placed'])

function whyNoRecord(event: DrillmasterEvent): string {
  if (LEGACY_TYPES.has(event.type)) return 'a legacy record'
  if (event.type === 'retrospective_ran' && event.summary === undefined) return 'a legacy record (a retrospective from before 0.24)'
  if (event.type === 'post_mortem_written' && event.author === 'drillmaster') return "a legacy record (Drillmaster's post mortem; its judged measures, if any, are a measures_judged record)"
  if (event.type === 'work_trace') {
    if (event.hook === 'PreToolUse') return "a PreToolUse trace: the call's record is its PostToolUse trace's tool_call"
    return `a ${event.hook} trace, which gives no record of its own`
  }
  if (event.type === 'session_transcript') return 'an internal record (a transcript path on one machine)'
  return 'its record is not among the kinds asked for, or other filters left it out'
}

/** What a query needs of the log to name records: items by key, steps by name, versions by document. */
function contextOf(log: QueryLog) {
  const versionDocs = new Map(log.state.versions.map((version) => [version.version, version] as const))
  const newestFirst = [...log.state.versions].reverse()
  const stepLabels = new Map<string, string | null>()
  const projectDir = log.events.find((event) => event.type === 'project_initialized')?.dir ?? ''
  const ignored = new Map(log.state.ignoredStaging.map((entry) => [entry.event, entry.why] as const))
  const versionIndex = new Map(log.state.versions.map((version, index) => [version.version, index] as const))
  const itemLabel = (id: string) => {
    const item = log.state.workItems[id]
    return item?.key ? `${item.key} (${id})` : id
  }
  const stepOf = (base: Pick<BaseRecord, 'step' | 'version'>) => {
    if (!base.step) return null
    const key = `${base.version ?? ''}|${base.step.guid ?? `${base.step.stage}.${base.step.step}`}|${base.step.resolve ? 1 : 0}`
    if (!stepLabels.has(key)) stepLabels.set(key, stepLabelOf(base.step, base.version ? versionDocs.get(base.version) : undefined, newestFirst))
    return stepLabels.get(key) ?? null
  }
  const guidLabel = (guid: string, version: string | undefined) => stepOf({ step: { guid }, version }) ?? guid
  const stageLabel = (guid: string, version: string | undefined) => {
    for (const doc of [...(version && versionDocs.get(version) ? [versionDocs.get(version)!] : []), ...newestFirst]) {
      const stage = doc.stages.find((candidate) => candidate.guid === guid)
      if (stage) return `${stage.n} ${stage.name}`
    }
    return guid
  }

  /** GUID fields named for Agent, in the record's version; a workflow version's edits from the one before. */
  const named = (base: BaseRecord, full: boolean): Record<string, unknown> => {
    const fields: Record<string, unknown> = { ...base.fields }
    if ('target_stage_guid' in fields) {
      const guid = fields.target_stage_guid as string | null
      delete fields.target_stage_guid
      fields.target_stage = guid ? stageLabel(guid, base.version) : null
    }
    for (const key of ['kept_step_guids', 'go_through_step_guids'] as const) {
      if (!(key in fields)) continue
      const guids = fields[key] as string[]
      delete fields[key]
      fields[key.replace('_step_guids', '_steps')] = guids.map((guid) => guidLabel(guid, base.version))
    }
    if (fields.goes_back && typeof fields.goes_back === 'object') {
      const goesBack = fields.goes_back as { to: string | null; kept_step_guids: string[] }
      fields.goes_back = { to: goesBack.to, kept_steps: goesBack.kept_step_guids.map((guid) => guidLabel(guid, base.version)) }
    }
    if (Array.isArray(fields.measures)) {
      fields.measures = (fields.measures as { measure: string; occurrences: { step_guid: string | null; events: string[]; why: string }[] }[]).map((judgement) => ({
        measure: judgement.measure,
        occurrences: judgement.occurrences.map((occurrence) => ({ step: occurrence.step_guid ? guidLabel(occurrence.step_guid, base.version) : null, events: occurrence.events, why: occurrence.why })),
      }))
    }
    // Whole here, and cut below like any text (D28); the viewer's page keeps its 110 characters.
    if (base.kind === 'tool_call') fields.did = whatCallDid(fields.input as string | undefined, projectDir, Infinity)
    if (base.kind === 'workflow_version') {
      const index = versionIndex.get(fields.version as string)
      const doc = index === undefined ? undefined : log.state.versions[index]
      const before = index === undefined || index === 0 ? undefined : log.state.versions[index - 1]
      const edits = doc && before ? workflowEdits(before, doc).map((edit) => ({ what: edit.what, kind: edit.kind, ref: edit.ref, name: edit.name, was: edit.was })) : []
      // A count unless `full`: one setup version's edits would fill a first page (D29).
      if (full) fields.edits = edits
      else fields.edit_count = edits.length
    }
    if (base.kind === 'retrospective') {
      const ids = fields.work_item_ids as string[]
      delete fields.work_item_ids
      fields.work_items = ids.map(itemLabel)
    }
    if ((STAGING_TYPES as readonly string[]).includes(base.kind) && ignored.has(base.event_id)) fields.ignored = ignored.get(base.event_id)
    return fields
  }

  const out = (match: Matched, full: boolean): OutRecord => {
    const { base } = match
    const fields = named(base, full)
    if (!full) for (const key of FULL_ONLY_FIELDS) delete fields[key]
    const cut: Record<string, number> = {}
    const limit = full ? FULL_TEXT_LIMIT : TEXT_LIMIT
    const cutFields = cutTexts(fields, limit, cut, '') as Record<string, unknown>
    return {
      id: base.id,
      at: base.at,
      kind: base.kind,
      items: match.itemIds.map(itemLabel),
      ...(match.step !== null ? { step: match.step } : {}),
      ...(base.version !== undefined ? { version: base.version } : {}),
      ...(base.session !== undefined ? { session: base.session } : {}),
      ...cutFields,
      ...(Object.keys(cut).length ? { cut } : {}),
      ...(match.matchedIn ? { matched_in: match.matchedIn } : {}),
    }
  }
  return { itemLabel, stepOf, out, versionDocs, newestFirst }
}

const STAGING_TYPES = RECORD_GROUPS.staging!

/** Each text longer than `limit` cut to it; `cut` gets each one's path and full length. */
function cutTexts(value: unknown, limit: number, cut: Record<string, number>, path: string): unknown {
  if (typeof value === 'string') {
    if (value.length <= limit) return value
    // A text cut again keeps its full length from the first cut.
    cut[path] ??= value.length
    return `${value.slice(0, limit)}...`
  }
  if (Array.isArray(value)) return value.map((entry, index) => cutTexts(entry, limit, cut, `${path}[${index}]`))
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, cutTexts(entry, limit, cut, path ? `${path}.${key}` : key)]))
  return value
}

/** The size of a value inside the answer as the tool returns it (JSON, indented by 2, at depth 2). */
const sizeInAnswer = (value: unknown) => {
  const text = JSON.stringify(value, null, 2)
  return text.length + (text.split('\n').length * 4) + 6
}

/** As many records as fit in ANSWER_LIMIT with the answer's head; at least one, its longest texts cut further. */
function fitPage(head: Record<string, unknown>, records: OutRecord[]) {
  let used = JSON.stringify({ ...head, records: [], next: 'x'.repeat(200), note: 'x'.repeat(200) }, null, 2).length
  const kept: OutRecord[] = []
  for (const record of records) {
    const size = sizeInAnswer(record)
    if (used + size > ANSWER_LIMIT) {
      if (kept.length === 0) kept.push(shrinkToFit(record, ANSWER_LIMIT - used))
      return { records: kept, stoppedForSize: true }
    }
    kept.push(record)
    used += size
  }
  return { records: kept, stoppedForSize: false }
}

/** One record over the bound alone: its longest texts cut further until it fits, `cut` saying so. */
function shrinkToFit(record: OutRecord, room: number): OutRecord {
  let limit = FULL_TEXT_LIMIT
  let shrunk = record
  while (sizeInAnswer(shrunk) > room && limit > 50) {
    limit = Math.floor(limit / 2)
    const cut: Record<string, number> = { ...((record.cut as Record<string, number>) ?? {}) }
    const { id, at, kind, items, step, version, session, cut: _cut, ...fields } = record
    const recut = cutTexts(fields, limit, cut, '') as Record<string, unknown>
    shrunk = { id, at, kind, items, ...(step !== undefined ? { step } : {}), ...(version !== undefined ? { version } : {}), ...(session !== undefined ? { session } : {}), ...recut, cut }
  }
  return shrunk
}

function countsOf(matched: readonly Matched[], countBy: CountBy, sum: 'tokens' | 'cost' | undefined, sumKinds: readonly RecordKind[], context: ReturnType<typeof contextOf>, newestFirst: boolean) {
  const rows = new Map<string, { count: number; summed: number; tokens: number; cost: number; unknownCost: number }>()
  let several = false
  for (const match of matched) {
    const values = valuesOf(match, countBy, context)
    if (values.length > 1) several = true
    for (const value of values) {
      let row = rows.get(value)
      if (!row) rows.set(value, (row = { count: 0, summed: 0, tokens: 0, cost: 0, unknownCost: 0 }))
      row.count++
      // Only tokens and reviewer calls are summed: a row without one has no sum, not a sum of 0 (D27).
      if (!sumKinds.includes(match.base.kind)) continue
      row.summed++
      row.tokens += match.base.facets.tokens ?? 0
      if (match.base.facets.cost === null) row.unknownCost++
      else row.cost += match.base.facets.cost ?? 0
    }
  }
  // Days in date order, the newest kept past the cap (D36); every other field by count.
  const byDay = countBy === 'day'
  const sorted = byDay ? [...rows.entries()].sort((a, b) => a[0].localeCompare(b[0])) : [...rows.entries()].sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0]))
  const kept = byDay ? sorted.slice(-MAX_COUNT_ROWS) : sorted.slice(0, MAX_COUNT_ROWS)
  if (byDay && newestFirst) kept.reverse()
  const summedNone = sum !== undefined && ![...rows.values()].some((row) => row.summed > 0)
  const notes = [
    ...(several ? [`A record of several ${countBy}s counts once under each, so the rows can add up to more than total.`] : []),
    ...(summedNone ? [`Nothing here had ${sum} to sum. Tokens and costs are recorded from Drillmaster ${FIRST_VERSION_COUNTING_TOKENS} on, and per step from 0.27.0, and a session's transcript may not have been read.`] : []),
  ]
  const shown = kept.map(([value, row]) => ({
    [countBy]: value,
    count: row.count,
    ...(sum === 'tokens' ? { tokens: row.summed ? row.tokens : null } : {}),
    ...(sum === 'cost' ? { cost: row.summed ? Math.round(row.cost * 1e6) / 1e6 : null, ...(row.unknownCost ? { records_of_unknown_price: row.unknownCost } : {}) } : {}),
  }))
  return {
    count_by: countBy,
    ...(sum !== undefined ? { sum_over: [...sumKinds] } : {}),
    rows: shown,
    ...(sorted.length > MAX_COUNT_ROWS ? { more_rows: sorted.length - MAX_COUNT_ROWS } : {}),
    ...(notes.length ? { note: notes.join(' ') } : {}),
  }
}

function valuesOf(match: Matched, countBy: CountBy, context: ReturnType<typeof contextOf>): string[] {
  const { base } = match
  switch (countBy) {
    case 'kind':
      return [base.kind]
    case 'item':
      return match.itemIds.length ? match.itemIds.map(context.itemLabel) : ['no work item']
    case 'step':
      return [match.step ?? 'no step']
    case 'rule':
      return base.facets.rules?.length ? base.facets.rules : ['no rule']
    case 'version':
      return [base.version ?? 'no version']
    case 'session':
      return [base.session ?? 'no session']
    case 'tool':
      return [base.facets.tool ?? 'no tool']
    case 'day':
      return [base.at.slice(0, 10)]
    case 'report_kind':
      return [base.facets.report_kind ?? 'no report']
    case 'review_kind':
      return [base.facets.review_kind ?? 'no review']
    case 'by':
      return [base.facets.by ?? 'no by']
  }
}

/** view "measures": a row per delivered item whose delivery counts, as `measureDeliveredItems` computes it (D6). */
function measuresView(
  log: QueryLog,
  query: LogQuery,
  context: ReturnType<typeof contextOf>,
  window: (at: string) => boolean,
  itemFilter: Set<string> | undefined,
  bound: Bound,
  cursor: Cursor | undefined,
  eventsInBound: () => DrillmasterEvent[],
) {
  const applying = new Set(['items', 'versions', 'retro_items', 'retro', 'from', 'to', 'sort_by', 'newest_first', 'limit', 'next', 'view', 'full'])
  const other = Object.entries(query).filter(([key, value]) => value !== undefined && !applying.has(key)).map(([key]) => key)
  if (other.length) refuse(`view "measures" takes items, versions, retro_items, retro, from, to, sort_by, newest_first, limit and next; not ${other.join(', ')}.`)
  checkVersions(log, query.versions)
  const events = eventsInBound()
  const extraValues = new Map<string, Record<string, number>>()
  const extraOf = (workItemId: string) => {
    if (!log.extraMeasures) return undefined
    if (!extraValues.has(workItemId)) extraValues.set(workItemId, log.extraMeasures.of(events, workItemId))
    return extraValues.get(workItemId)
  }
  const rows = measureDeliveredItems(events).filter(
    (item) => window(item.delivered_at) && (!itemFilter || itemFilter.has(item.work_item_id)) && (!query.versions || query.versions.includes(item.workflow_version)),
  )
  const measureNames = [...new Set(rows.flatMap((row) => Object.keys(row.values)))]
  const sortBy = query.sort_by ?? 'delivered_at'
  if (sortBy !== 'delivered_at' && !measureNames.includes(sortBy) && !log.extraMeasures?.names.includes(sortBy)) {
    refuse(`There is no measure "${sortBy}" on these rows. Sort by delivered_at or a measure: ${[...measureNames, ...(log.extraMeasures?.names ?? [])].join(', ') || 'none'}.`)
  }
  const valueOf = (row: ItemMeasures): number | string | null => (sortBy === 'delivered_at' ? row.delivered_at : ((row.values[sortBy] ?? extraOf(row.work_item_id)?.[sortBy]) ?? null))
  // A measure sorts most first; delivered_at oldest first; newest_first turns either. Rows without a value go last.
  const descending = (sortBy !== 'delivered_at') !== (query.newest_first === true)
  const compare = (a: { value: number | string | null; id: string }, b: { value: number | string | null; id: string }) => {
    if (a.value === null || b.value === null) return a.value === b.value ? a.id.localeCompare(b.id) : a.value === null ? 1 : -1
    const byValue = a.value < b.value ? -1 : a.value > b.value ? 1 : 0
    return (descending ? -byValue : byValue) || a.id.localeCompare(b.id)
  }
  const keyed = rows.map((row) => ({ row, key: { value: valueOf(row), id: row.work_item_id } })).sort((a, b) => compare(a.key, b.key))
  const after = cursor?.after as { value: number | string | null; id: string } | undefined
  const startAt = after ? keyed.findIndex((entry) => compare(entry.key, after) > 0) : 0
  const rest = startAt < 0 ? [] : keyed.slice(startAt)
  const limit = Math.min(query.limit ?? DEFAULT_LIMIT, MAX_LIMIT)
  const page = rest.slice(0, limit)
  const head = { total: rows.length, as_of: bound.at }
  const outRows = page.map(({ row }) => measureRow(row, context, extraOf(row.work_item_id)))
  const fitted: unknown[] = []
  let used = JSON.stringify({ ...head, rows: [], next: 'x'.repeat(200) }, null, 2).length
  for (const row of outRows) {
    const size = sizeInAnswer(row)
    if (used + size > ANSWER_LIMIT && fitted.length) break
    fitted.push(row)
    used += size
  }
  const last = rest[fitted.length - 1]
  return {
    ...head,
    rows: fitted,
    ...(rest.length > fitted.length && last ? { next: encodeCursor({ hash: hashOf(query), bound, after: last.key }) } : {}),
  }
}

function measureRow(row: ItemMeasures, context: ReturnType<typeof contextOf>, extra: Record<string, unknown> | undefined) {
  const version = context.versionDocs.get(row.workflow_version) ?? (context.newestFirst[0] as WorkflowDocument | undefined)
  const stepName = (guid: string) => (guid === STEP_NOT_RECORDED || !version ? guid : stepLabel(context.newestFirst, version, guid))
  return {
    work_item: context.itemLabel(row.work_item_id),
    version: row.workflow_version,
    delivered_at: row.delivered_at,
    values: row.values,
    ...(extra ?? {}),
    rejections_by_step: Object.fromEntries(Object.entries(row.rejections_by_step).map(([guid, count]) => [stepName(guid), count])),
    rejections_by_rule: row.rejections_by_rule,
    ...(row.left_out ? { left_out: row.left_out } : {}),
  }
}
