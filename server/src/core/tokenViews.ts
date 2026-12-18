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

/**
 * A work item's tokens per step (round 31, D21): Agent's replies at each step and Drillmaster's
 * reviews of it; the last step (`lastStepOf`) also takes what came at no step, past the route and
 * after the delivery or abandon, and the measures judgement (Owner's Q10). `steps` is null when some
 * of its token records were written before 0.27.0, which recorded no step; the item total stays.
 */
export interface ItemStepTokens {
  /** By step key (`stepKeyOf`): a step GUID, or "stage.step" for the last step when it has no GUID. */
  steps: ReadonlyMap<string, TokenTotals> | null
  /** What stays on no step: a start's labels check, Owner's words reviews, and what had no last step to go to. */
  no_step: TokenTotals
  /** The item's total: every token booked on it, its steps' and the rest. */
  total: TokenTotals
  /** The buckets of each step, for sums over several steps (`tokensOfSteps`). */
  buckets: ReadonlyMap<string, UsageBucket[]> | null
}

export function stepTokensOf(events: readonly DrillmasterEvent[], workItemId: string, lastStep: string | null, byItem: ReadonlyMap<string, ItemTokens> = tokensByItem(events)): ItemStepTokens {
  const tokens = byItem.get(workItemId)
  const total = totalsOf(tokens ? [...tokens.agent, ...tokens.agentAfterClosing, ...tokens.drillmaster] : [])
  const buckets = new Map<string, UsageBucket[]>(tokens?.atSteps ?? [])
  let noStep = tokens?.atNoStep ?? []
  if (tokens?.atLastStep.length) {
    if (lastStep === null) noStep = addBuckets(noStep, tokens.atLastStep)
    else buckets.set(lastStep, addBuckets(buckets.get(lastStep) ?? [], tokens.atLastStep))
  }
  const known = !tokens?.stepsUnknown
  return {
    steps: known ? new Map([...buckets].map(([step, stepBuckets]) => [step, totalsOf(stepBuckets)])) : null,
    no_step: totalsOf(noStep),
    total,
    buckets: known ? buckets : null,
  }
}

/** The tokens and cost of some steps together (a stage's, or one step's): nulls when the item's steps are not known (round 31). */
export function tokensOfSteps(stepTokens: ItemStepTokens, stepKeys: readonly string[]): { tokens: number | null; cost: number | null } {
  if (!stepTokens.buckets) return { tokens: null, cost: null }
  const totals = totalsOf(addBuckets([], stepKeys.flatMap((key) => stepTokens.buckets!.get(key) ?? [])))
  return { tokens: totals.tokens, cost: totals.cost }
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
