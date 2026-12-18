import type { DrillmasterEvent } from './events.js'
import { foldState, lastStepOf, stepKeyOf, type ProjectState } from './state.js'

/**
 * A work item's working time (round 31, D20), derived from the recorded events alone: the clock runs
 * only while a session holds the item, and its seconds go to the step the item was at.
 *
 * - A holding opens at a start or a resume; a resume by the session that already holds the item opens
 *   none. Its session is the take-up's, else the one the hook's session_bound bound for it; failing
 *   both it has none, and runs to the item's latest own event.
 * - It closes at the first of a stop (a switch to another item included), the delivery, the abandon,
 *   and the holding session's SessionEnd. When another take-up comes first (after a crash or a closed
 *   terminal), it ends at the holding session's last own event on the item, as an open item's does.
 * - A session's own events on the item are its traces and its Drillmaster calls, never the records
 *   made in the background (tokens, reviewer calls, measures judgements, Owner's words judged).
 * - Within a holding only activity counts (D40): between its start, its end and the holding session's
 *   own events, a gap of over 30 minutes counts zero, unless a call (PreToolUse to PostToolUse, not
 *   one that waits on Owner) runs through it. Owner's waits count like any gap.
 */

export interface Holding {
  from: string
  to: string
  /** The session that held the item; null when none was found for the take-up. */
  session: string | null
}

export interface WorkingTime {
  /** The item's working time, in whole seconds: its holdings' counted spans, gaps over 30 minutes left out (D40). */
  seconds: number
  /** Whole seconds by step key (`stepKeyOf`): the step GUID, or "stage.step" for a step without one. */
  bySteps: ReadonlyMap<string, number>
  holdings: Holding[]
  /** Where time past the last step went (`lastStepOf`); null for an item never at a step. */
  lastStep: string | null
}

/** Records the session made in the background, or that Owner's words made: never a session's own event (Q9). */
const BACKGROUND_TYPES: ReadonlySet<string> = new Set(['tokens_used', 'reviewer_used', 'measures_judged', 'late_measures_judged', 'owner_words_judged', 'session_transcript'])

const isOwnEventOfItem = (event: DrillmasterEvent, workItemId: string) =>
  'work_item_id' in event && event.work_item_id === workItemId && !BACKGROUND_TYPES.has(event.type) && !('owner_words' in event && event.owner_words)

const CLOSING_TYPES: ReadonlySet<string> = new Set(['work_item_stopped', 'work_item_delivered', 'work_item_abandoned'])

/** The held intervals of a work item, oldest first. */
export function holdingsOf(events: readonly DrillmasterEvent[], workItemId: string): Holding[] {
  const holdings: Holding[] = []
  let open: { from: string; session: string | null; lastOwn: string } | null = null
  const close = (to: string) => {
    if (!open) return
    holdings.push({ from: open.from, to: to < open.from ? open.from : to, session: open.session })
    open = null
  }
  for (const event of events) {
    const onItem = 'work_item_id' in event && event.work_item_id === workItemId
    if (onItem && (event.type === 'work_item_started' || event.type === 'work_item_resumed')) {
      const session = event.session_id ?? null
      if (open && open.session !== null && open.session === session) continue
      if (open) close(open.lastOwn)
      open = { from: event.at, session, lastOwn: event.at }
      continue
    }
    if (!open) continue
    // The hook binds the session for a take-up whose call found none.
    if (event.type === 'session_bound' && onItem && open.session === null) {
      open.session = event.session_id
      continue
    }
    if (onItem && CLOSING_TYPES.has(event.type)) {
      close(event.at)
      continue
    }
    if (event.type === 'work_trace' && event.hook === 'SessionEnd' && open.session !== null && event.session_id === open.session) {
      close(event.at)
      continue
    }
    if (isOwnEventOfItem(event, workItemId) && (open.session === null || event.session_id === open.session) && event.at > open.lastOwn) open.lastOwn = event.at
  }
  if (open) close((open as { lastOwn: string }).lastOwn)
  return holdings
}

/** The longest gap between two times of activity that counts (round 31 D40): a longer one counts zero. */
export const MAX_COUNTED_GAP_SECONDS = 30 * 60
/** Calls that wait on Owner rather than run: their time is a wait, counted like any gap (D40). */
const WAITING_TOOLS: ReadonlySet<string> = new Set(['AskUserQuestion', 'ExitPlanMode'])

interface Activity {
  /** Each session's own events on the item, in whole seconds. */
  times: Map<string | null, number[]>
  /** Each session's running calls, from PreToolUse to its PostToolUse, in whole seconds. */
  calls: Map<string | null, [number, number][]>
}

/** What a work item's sessions did on it: the times of their own events, and their running calls. */
function activityOf(events: readonly DrillmasterEvent[], workItemId: string): Activity {
  const times = new Map<string | null, number[]>()
  const calls = new Map<string | null, [number, number][]>()
  const started = new Map<string, number>()
  for (const event of events) {
    if (!isOwnEventOfItem(event, workItemId)) continue
    const session = 'session_id' in event && typeof event.session_id === 'string' ? event.session_id : null
    if (!times.has(session)) times.set(session, [])
    times.get(session)!.push(secondsAt(event.at))
    if (event.type !== 'work_trace' || !event.tool_use_id || WAITING_TOOLS.has(event.tool ?? '')) continue
    const key = `${session} ${event.tool_use_id}`
    if (event.hook === 'PreToolUse') started.set(key, secondsAt(event.at))
    else if ((event.hook === 'PostToolUse' || event.hook === 'PostToolUseFailure') && started.has(key)) {
      if (!calls.has(session)) calls.set(session, [])
      calls.get(session)!.push([started.get(key)!, secondsAt(event.at)])
      started.delete(key)
    }
  }
  return { times, calls }
}

/**
 * The spans of a holding that count, in whole seconds (D40): between its start, its end and the
 * holding session's own events, a gap of at most 30 minutes counts, a longer one counts zero unless
 * it lies inside a running call. A holding with no session takes any session's events.
 */
function countedSpansOf(holding: Holding, activity: Activity): [number, number][] {
  const from = secondsAt(holding.from)
  const to = secondsAt(holding.to)
  const ofSession = <T>(map: Map<string | null, T[]>) => (holding.session === null ? [...map.values()].flat() : (map.get(holding.session) ?? []))
  const points = [...new Set([from, to, ...ofSession(activity.times).filter((time) => time > from && time < to)])].sort((a, b) => a - b)
  const calls = ofSession(activity.calls).map(([start, end]) => [Math.max(start, from), Math.min(end, to)] as const)
  const spans: [number, number][] = []
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1]!, points[i]!]
    if (b - a <= MAX_COUNTED_GAP_SECONDS || calls.some(([start, end]) => start <= a && b <= end)) spans.push([a, b])
  }
  return spans
}

/** A time in whole seconds: every interval is cut at whole seconds, so the steps' seconds add up to the item's. */
const secondsAt = (at: string) => Math.floor(Date.parse(at) / 1000)

/** A work item's working time, in all and by step; `state` the fold of `events`, when the caller has it. */
export function workingTimeOf(events: readonly DrillmasterEvent[], workItemId: string, state: ProjectState = foldState(events)): WorkingTime {
  const item = state.workItems[workItemId]
  const holdings = item ? holdingsOf(events, workItemId) : []
  const positions = item?.positions ?? []
  const lastStep = item ? lastStepOf(item) : null
  const bySteps = new Map<string, number>()
  let seconds = 0
  const activity = item ? activityOf(events, workItemId) : undefined
  for (const [from, to] of holdings.flatMap((holding) => countedSpansOf(holding, activity!))) {
    seconds += to - from
    // The item's positions over the holding: each from its own time, the first from the holding's start.
    positions.forEach((position, index) => {
      const start = Math.max(from, index === 0 ? -Infinity : secondsAt(position.at))
      const next = positions[index + 1]
      const end = Math.min(to, next ? secondsAt(next.at) : Infinity)
      if (end <= start) return
      const key = stepKeyOf(position) ?? lastStep
      if (key !== null) bySteps.set(key, (bySteps.get(key) ?? 0) + (end - start))
    })
  }
  return { seconds, bySteps, holdings, lastStep }
}

/**
 * The events a holding reads, per work item: those naming the item and every SessionEnd trace, in log
 * order. Made in one pass per events array, so many items' working times don't each scan the log.
 */
const timeEventsCache = new WeakMap<readonly DrillmasterEvent[], Map<string, DrillmasterEvent[]>>()
function timeEventsOf(events: readonly DrillmasterEvent[], workItemId: string): readonly DrillmasterEvent[] {
  let byItem = timeEventsCache.get(events)
  if (!byItem) {
    const own = new Map<string, number[]>()
    const sessionEnds: number[] = []
    events.forEach((event, index) => {
      if (event.type === 'work_trace' && event.hook === 'SessionEnd') sessionEnds.push(index)
      else if ('work_item_id' in event && typeof event.work_item_id === 'string') {
        if (!own.has(event.work_item_id)) own.set(event.work_item_id, [])
        own.get(event.work_item_id)!.push(index)
      }
    })
    byItem = new Map()
    for (const [id, indexes] of own) {
      const merged: DrillmasterEvent[] = []
      let i = 0
      let j = 0
      while (i < indexes.length || j < sessionEnds.length) {
        if (j >= sessionEnds.length || (i < indexes.length && indexes[i]! < sessionEnds[j]!)) merged.push(events[indexes[i++]!]!)
        else merged.push(events[sessionEnds[j++]!]!)
      }
      byItem.set(id, merged)
    }
    timeEventsCache.set(events, byItem)
  }
  return byItem.get(workItemId) ?? []
}

/** A work item's working time in whole seconds, for readers that need many items' (round 31): from its own events only. */
export const workingSecondsOf = (events: readonly DrillmasterEvent[], workItemId: string, state?: ProjectState) =>
  workingTimeOf(timeEventsOf(events, workItemId), workItemId, state ?? foldState(events)).seconds

/** A workflow step's key for its time and tokens (`stepKeyOf`): its GUID, or its numbers when it has none (the built-in 0.1). */
export const keyOfWorkflowStep = (stage: number, step: { n: number; guid: string }) => step.guid || `${stage}.${step.n}`

/** A workflow step's working seconds. */
export const secondsOfStep = (time: WorkingTime, stage: number, step: { n: number; guid: string }) => time.bySteps.get(keyOfWorkflowStep(stage, step)) ?? 0
