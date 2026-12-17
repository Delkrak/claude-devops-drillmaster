import type { DrillmasterEvent } from './events.js'
import { tokenMeasuresOf } from './measures.js'
import { costOfBucket } from './prices.js'
import { tokensByItem, type ItemTokens } from './tokenBooking.js'
import { addBuckets, countsOf, totalTokens, type TokenCounts, type UsageBucket } from './tokens.js'

/** One model's tokens on a page (issue #69): by kind, so cost can be told, and what they cost when the model is known. */
export interface TokenLine {
  model: string
  speed: 'standard' | 'fast'
  tier?: 'long'
  replies: number
  tokens: number
  kinds: TokenCounts
  cost: number | null
}

export interface TokenTotals {
  tokens: number
  /** Null when a model's price is not known. */
  cost: number | null
  lines: TokenLine[]
}

/** What a work item's work cost in tokens, as its page shows it (issue #69). */
export interface ItemTokensView {
  /** Agent's, up to its delivery or abandon; null when none of its transcripts was read. */
  agent: TokenTotals | null
  /** Agent's after it, shown apart: not in the measures (Owner's Q1). */
  agent_after_delivery: TokenTotals | null
  drillmaster: TokenTotals
  drillmaster_calls: number
  /** Why the numbers are partial, when they are: the reasons the measures leave the item out. */
  partial: string[]
}

const rounded = (value: number) => Math.round(value)

export function totalsOf(buckets: readonly UsageBucket[]): TokenTotals {
  let cost: number | null = 0
  const lines = buckets.map((bucket): TokenLine => {
    const lineCost = costOfBucket(bucket)
    cost = lineCost === null || cost === null ? null : cost + lineCost
    const kinds = countsOf([bucket])
    return {
      model: bucket.model,
      speed: bucket.speed,
      ...(bucket.tier ? { tier: bucket.tier } : {}),
      replies: rounded(bucket.replies),
      tokens: rounded(totalTokens(kinds)),
      kinds: Object.fromEntries(Object.entries(kinds).map(([kind, value]) => [kind, rounded(value)])) as unknown as TokenCounts,
      cost: lineCost,
    }
  })
  return { tokens: rounded(totalTokens(countsOf(buckets))), cost, lines: lines.sort((a, b) => b.tokens - a.tokens) }
}

const startedByOf = (events: readonly DrillmasterEvent[], workItemId: string) => {
  const started = events.find((event) => event.type === 'work_item_started' && event.work_item_id === workItemId)
  return started?.drillmaster_version
}

export function itemTokensView(events: readonly DrillmasterEvent[], workItemId: string, byItem: ReadonlyMap<string, ItemTokens> = tokensByItem(events)): ItemTokensView {
  const tokens = byItem.get(workItemId)
  const partial = [...new Set(Object.values(tokenMeasuresOf(tokens, startedByOf(events, workItemId)).leftOut))]
  return {
    agent: tokens?.agentRead && (tokens.agent.length || !tokens.agentAfterClosing.length) ? totalsOf(tokens.agent) : null,
    agent_after_delivery: tokens?.agentAfterClosing.length ? totalsOf(tokens.agentAfterClosing) : null,
    drillmaster: totalsOf(tokens?.drillmaster ?? []),
    drillmaster_calls: tokens?.drillmasterCalls ?? 0,
    partial,
  }
}

/** The project's running total (issue #69): every work item's tokens, Agent's after a delivery too; nothing outside items. */
export interface ProjectTokens {
  items: number
  agent: TokenTotals
  drillmaster: TokenTotals
  /** The total is partial: some reviewer call's tokens are not known. */
  unknown_reviewer_calls: number
}

export function projectTokens(events: readonly DrillmasterEvent[]): ProjectTokens {
  let agent: UsageBucket[] = []
  let drillmaster: UsageBucket[] = []
  let unknown = 0
  const byItem = tokensByItem(events)
  for (const tokens of byItem.values()) {
    agent = addBuckets(agent, [...tokens.agent, ...tokens.agentAfterClosing])
    drillmaster = addBuckets(drillmaster, tokens.drillmaster)
    unknown += tokens.drillmasterUnknownAttempts
  }
  return { items: byItem.size, agent: totalsOf(agent), drillmaster: totalsOf(drillmaster), unknown_reviewer_calls: unknown }
}

/** A cost in words: "$0.0123", "$1.23", or "cost not known". */
export const costInWords = (cost: number | null) => (cost === null ? 'cost not known' : cost < 1 ? `$${cost.toFixed(4)}` : `$${cost.toFixed(2)}`)

/** A token count in words: "812 tokens", "12.3k tokens", "1.2M tokens". */
export const tokensInWords = (tokens: number) =>
  tokens < 1000 ? `${tokens} tokens` : tokens < 1_000_000 ? `${(tokens / 1000).toFixed(1)}k tokens` : `${(tokens / 1_000_000).toFixed(1)}M tokens`
