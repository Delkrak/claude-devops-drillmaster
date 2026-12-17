import type { DrillmasterEvent, TokensUsedPart } from './events.js'
import { itemJoiningStartRecord } from './review.js'
import { sessionItemAt, type ProjectState } from './state.js'
import { addBuckets, scaleBuckets, type UsageBucket } from './tokens.js'
import type { TranscriptReply } from './transcripts.js'

/**
 * Booking tokens on work items (issue #69): Agent's replies on the item its session was on at the
 * reply's time, Drillmaster's reviewer calls on the items they were made for. Nothing outside work
 * items is counted (Owner's Q5).
 */

const bucketOfReply = (reply: TranscriptReply): UsageBucket => ({ model: reply.model, speed: reply.speed, ...(reply.tier ? { tier: reply.tier } : {}), ...reply.usage, replies: 1 })

/** The replies of a session's read, as parts by item and by whether the item was closed: replies on no item are left out. */
export function partsOfReplies(state: ProjectState, sessionId: string, replies: readonly TranscriptReply[]): TokensUsedPart[] {
  const parts: TokensUsedPart[] = []
  for (const reply of replies) {
    const workItemId = sessionItemAt(state, sessionId, reply.at)
    if (!workItemId) continue
    const closedAt = state.workItems[workItemId]?.closed_at ?? null
    const closed = closedAt !== null && reply.at >= closedAt
    const part = parts.find((each) => each.work_item_id === workItemId && each.closed === closed)
    if (!part) {
      parts.push({ work_item_id: workItemId, closed, first_at: reply.at, last_at: reply.at, usage: [bucketOfReply(reply)] })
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
}

const emptyItemTokens = (): ItemTokens => ({ agent: [], agentAfterClosing: [], drillmaster: [], drillmasterCalls: 0, drillmasterUnknownAttempts: 0, agentRead: false })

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
      }
      return
    }
    if (event.type !== 'reviewer_used') return
    const joined = event.work_item_ids.length === 0 && event.key !== undefined ? itemJoiningStartRecord(events, index, event.key) : undefined
    const itemIds = joined ? [joined] : event.work_item_ids
    if (itemIds.length === 0) return
    const share = 1 / itemIds.length
    for (const workItemId of itemIds) {
      const tokens = of(workItemId)
      tokens.drillmaster = addBuckets(tokens.drillmaster, share === 1 ? event.usage : scaleBuckets(event.usage, share))
      tokens.drillmasterCalls++
      tokens.drillmasterUnknownAttempts += event.unknown_attempts
    }
  })
  return byItem
}
