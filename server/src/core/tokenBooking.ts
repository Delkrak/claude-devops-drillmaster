import type { DrillmasterEvent, ReviewerUsed, TokensUsedPart } from './events.js'
import { itemJoiningStartRecord, OWNER_WORDS_REVIEW_KIND } from './review.js'
import { positionAt, sessionItemAt, type ProjectState } from './state.js'
import { addBuckets, scaleBuckets, type UsageBucket } from './tokens.js'
import type { TranscriptReply } from './transcripts.js'

/**
 * Booking tokens on work items (issue #69): Agent's replies on the item its session was on at the
 * reply's time, Drillmaster's reviewer calls on the items they were made for. Nothing outside work
 * items is counted (Owner's Q5).
 */

const bucketOfReply = (reply: TranscriptReply): UsageBucket => ({ model: reply.model, speed: reply.speed, ...(reply.tier ? { tier: reply.tier } : {}), ...reply.usage, replies: 1 })

/**
 * The replies of a session's read, as parts by item, by whether the item was closed, and by the step
 * the item was at (round 31): replies on no item are left out. A reply at no step (past the last
 * step, after the delivery) or at a step without a GUID has `step_guid` null.
 */
export function partsOfReplies(state: ProjectState, sessionId: string, replies: readonly TranscriptReply[]): TokensUsedPart[] {
  const parts: TokensUsedPart[] = []
  for (const reply of replies) {
    const workItemId = sessionItemAt(state, sessionId, reply.at)
    if (!workItemId) continue
    const item = state.workItems[workItemId]
    const closedAt = item?.closed_at ?? null
    const closed = closedAt !== null && reply.at >= closedAt
    const position = item ? positionAt(item, reply.at) : undefined
    const stepGuid = position && position.stage !== null ? position.step_guid : null
    const part = parts.find((each) => each.work_item_id === workItemId && each.closed === closed && each.step_guid === stepGuid)
    if (!part) {
      parts.push({ work_item_id: workItemId, closed, first_at: reply.at, last_at: reply.at, step_guid: stepGuid, usage: [bucketOfReply(reply)] })
      continue
    }
    if (reply.at < part.first_at) part.first_at = reply.at
    if (reply.at > part.last_at) part.last_at = reply.at
    part.usage = addBuckets(part.usage, [bucketOfReply(reply)])
  }
  return parts
}

/** What a work item's work cost in tokens: Agent's, before and after it closed, and Drillmaster's. */
export interface ItemTokens {
  agent: UsageBucket[]
  /** Agent's replies after the item was delivered or abandoned (Owner's Q1: not in the measures). */
  agentAfterClosing: UsageBucket[]
  drillmaster: UsageBucket[]
  /** Drillmaster's calls on it, and those whose usage is not known (a timeout). */
  drillmasterCalls: number
  drillmasterUnknownAttempts: number
  /** Whether any of Agent's replies were read on it. */
  agentRead: boolean
  /**
   * Where its tokens were spent (round 31), Agent's and Drillmaster's together: at a step by its GUID;
   * on the last step, wherever that is (replies at no step or after closing, the measures judgement,
   * reviews of a step without a GUID); on no step (a start's labels check, Owner's words, a staged change).
   */
  atSteps: Map<string, UsageBucket[]>
  atLastStep: UsageBucket[]
  atNoStep: UsageBucket[]
  /** Some of its token records were written before 0.27.0, which recorded no step: its tokens per step are not known. */
  stepsUnknown: boolean
}

const emptyItemTokens = (): ItemTokens => ({ agent: [], agentAfterClosing: [], drillmaster: [], drillmasterCalls: 0, drillmasterUnknownAttempts: 0, agentRead: false, atSteps: new Map(), atLastStep: [], atNoStep: [], stepsUnknown: false })

/**
 * Reviewer calls of no step (round 31): Owner's words are no step's work, so they count on the item
 * only. A staged change's review names no item, so it is booked on none.
 */
const isNoStepReview = (kind: string) => kind === OWNER_WORDS_REVIEW_KIND

/** Where tokens go (round 31): at a step, on the item's last step, or on no step. */
type Placement = { step: string } | 'last' | 'none'

function placeTokens(tokens: ItemTokens, placement: Placement, usage: readonly UsageBucket[]) {
  if (placement === 'none') tokens.atNoStep = addBuckets(tokens.atNoStep, usage)
  else if (placement === 'last') tokens.atLastStep = addBuckets(tokens.atLastStep, usage)
  else tokens.atSteps.set(placement.step, addBuckets(tokens.atSteps.get(placement.step) ?? [], usage))
}

/** A part's place: its step, or the last step for one at no step or after closing (Owner's Q10). */
const placementOfPart = (part: TokensUsedPart): Placement => (!part.closed && typeof part.step_guid === 'string' ? { step: part.step_guid } : 'last')

/** A reviewer call's place: the step it judged; a start's labels check, Owner's words and a staged change none; the measures the last step. */
function placementOfReview(event: ReviewerUsed, joinedStart: boolean): Placement {
  if (typeof event.step_guid === 'string') return { step: event.step_guid }
  if (joinedStart || isNoStepReview(event.kind)) return 'none'
  return 'last'
}

/** Every work item's tokens, from tokens_used (by its parts) and reviewer_used (by the items it names, or the start it joins). */
export function tokensByItem(events: readonly DrillmasterEvent[]): Map<string, ItemTokens> {
  const byItem = new Map<string, ItemTokens>()
  const of = (workItemId: string) => {
    let tokens = byItem.get(workItemId)
    if (!tokens) byItem.set(workItemId, (tokens = emptyItemTokens()))
    return tokens
  }
  events.forEach((event, index) => {
    if (event.type === 'tokens_used') {
      for (const part of event.parts) {
        const tokens = of(part.work_item_id)
        tokens.agentRead = true
        if (part.closed) tokens.agentAfterClosing = addBuckets(tokens.agentAfterClosing, part.usage)
        else tokens.agent = addBuckets(tokens.agent, part.usage)
        if (!('step_guid' in part)) tokens.stepsUnknown = true
        placeTokens(tokens, placementOfPart(part), part.usage)
      }
      return
    }
    if (event.type !== 'reviewer_used') return
    const joined = event.work_item_ids.length === 0 && event.key !== undefined ? itemJoiningStartRecord(events, index, event.key) : undefined
    const itemIds = joined ? [joined] : event.work_item_ids
    if (itemIds.length === 0) return
    const share = 1 / itemIds.length
    // A call booked to more than one item (Owner's words) is placed on no step of any (round 31).
    const placement = itemIds.length > 1 ? 'none' : placementOfReview(event, joined !== undefined)
    for (const workItemId of itemIds) {
      const tokens = of(workItemId)
      const usage = share === 1 ? event.usage : scaleBuckets(event.usage, share)
      tokens.drillmaster = addBuckets(tokens.drillmaster, usage)
      tokens.drillmasterCalls++
      tokens.drillmasterUnknownAttempts += event.unknown_attempts
      if (!('step_guid' in event)) tokens.stepsUnknown = true
      placeTokens(tokens, placement, usage)
    }
  })
  return byItem
}
