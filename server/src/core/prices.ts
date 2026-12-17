import type { TokenCounts, UsageBucket } from './tokens.js'

/**
 * List prices in US dollars per million tokens (issue #69, Owner's Q3: a table in code, updated
 * with releases). Cache writes cost 1.25x input for 5 minutes and 2x for 1 hour; cache reads differ
 * per model. Checked against Claude Code's own costUSD: claude-haiku-5-5 (every kind) and
 * claude-sonnet-5-5 (input, output, cache read, 1h write). The rest are from Anthropic's price list.
 */
export interface ModelPrice {
  input: number
  output: number
  cache_read: number
  /** The long-prompt prices (prompt over `threshold` tokens), as a factor on every kind. */
  long?: { threshold: number; factor: number }
}

const standard = (input: number, output: number, cacheRead = input / 10): ModelPrice => ({ input, output, cache_read: cacheRead })

export const MODEL_PRICES: Record<string, ModelPrice> = {
  'claude-fable-5-2': standard(8, 40, 0.2),
  'claude-mythos-5-2': standard(8, 40, 0.2),
  'claude-fable-5-1': standard(10, 50),
  'claude-mythos-5-1': standard(10, 50),
  'claude-fable-5': standard(10, 50),
  'claude-opus-5-5': standard(4, 20, 0.2),
  'claude-opus-5': standard(5, 25),
  'claude-opus-4-8': standard(5, 25),
  'claude-opus-4-7': standard(5, 25),
  'claude-opus-4-6': standard(5, 25),
  'claude-sonnet-5-5': standard(2, 10, 0.1),
  'claude-sonnet-5': standard(2, 10),
  'claude-sonnet-4-6': standard(3, 15),
  // The long-prompt tier ($0.50 / $2.50 over 100K) is from the price list, not checked against Claude Code.
  'claude-haiku-5-5': { ...standard(0.1, 0.5), long: { threshold: 100_000, factor: 5 } },
  'claude-haiku-4-5': standard(1, 5),
}

/** Fast mode costs twice the standard price, on every model that has it. */
export const FAST_FACTOR = 2
/** Web searches cost $10 per thousand. */
export const WEB_SEARCH_PRICE = 10 / 1000

/** The model's id in the price table: without a date suffix (`-20251001`) or a context note (`[1m]`). */
export const priceModelOf = (model: string) => model.replace(/\[[^\]]*\]$/, '').replace(/-\d{8}$/, '')

export const priceOf = (model: string): ModelPrice | undefined => MODEL_PRICES[priceModelOf(model)]

/** Whether a reply with this many prompt tokens (input, cache reads and writes) is in the model's long-prompt tier. */
export function isLongPrompt(model: string, promptTokens: number) {
  const long = priceOf(model)?.long
  return long !== undefined && promptTokens > long.threshold
}

/** What the tokens of one bucket cost at list price, or null when the model is not in the table. */
export function costOfBucket(bucket: UsageBucket): number | null {
  const price = priceOf(bucket.model)
  if (!price) return null
  const factor = (bucket.speed === 'fast' ? FAST_FACTOR : 1) * (bucket.tier === 'long' ? (price.long?.factor ?? 1) : 1)
  return costOfCounts(bucket, price, factor)
}

function costOfCounts(counts: TokenCounts, price: ModelPrice, factor: number) {
  const perToken =
    counts.input * price.input + counts.output * price.output + counts.cache_read * price.cache_read + counts.cache_write_5m * price.input * 1.25 + counts.cache_write_1h * price.input * 2
  return (perToken / 1_000_000) * factor + counts.web_search_requests * WEB_SEARCH_PRICE
}

/** What the buckets cost: the sum, and the models not in the table (whose cost is not known). */
export function costOf(buckets: readonly UsageBucket[]): { cost: number; unknownModels: string[] } {
  let cost = 0
  const unknownModels = new Set<string>()
  for (const bucket of buckets) {
    const bucketCost = costOfBucket(bucket)
    if (bucketCost === null) unknownModels.add(bucket.model)
    else cost += bucketCost
  }
  return { cost, unknownModels: [...unknownModels] }
}
