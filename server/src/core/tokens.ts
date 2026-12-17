/** Tokens by kind, as Claude reports them for a reply or a call (issue #69). */
export interface TokenCounts {
  input: number
  output: number
  cache_write_5m: number
  cache_write_1h: number
  cache_read: number
  web_search_requests: number
}

/** The tokens of one model at one speed and price tier, and how many replies they came from. */
export interface UsageBucket extends TokenCounts {
  model: string
  speed: 'standard' | 'fast'
  /** A reply whose prompt went over the model's long-prompt threshold, priced higher (Haiku 5.5). */
  tier?: 'long'
  replies: number
}

export const zeroTokens = (): TokenCounts => ({ input: 0, output: 0, cache_write_5m: 0, cache_write_1h: 0, cache_read: 0, web_search_requests: 0 })

export const TOKEN_KINDS = ['input', 'output', 'cache_write_5m', 'cache_write_1h', 'cache_read'] as const

/** Every token, cache reads included (issue #69, Owner's Q2): web searches are not tokens. */
export const totalTokens = (counts: TokenCounts) => TOKEN_KINDS.reduce((sum, kind) => sum + counts[kind], 0)

const bucketKey = (bucket: Pick<UsageBucket, 'model' | 'speed' | 'tier'>) => `${bucket.model}|${bucket.speed}|${bucket.tier ?? ''}`

/** The buckets with `added` added to them, matched by model, speed and tier. */
export function addBuckets(buckets: readonly UsageBucket[], added: readonly UsageBucket[]): UsageBucket[] {
  const byKey = new Map(buckets.map((bucket) => [bucketKey(bucket), { ...bucket }]))
  for (const bucket of added) {
    const existing = byKey.get(bucketKey(bucket))
    if (!existing) {
      byKey.set(bucketKey(bucket), { ...bucket })
      continue
    }
    for (const kind of [...TOKEN_KINDS, 'web_search_requests', 'replies'] as const) existing[kind] += bucket[kind]
  }
  return [...byKey.values()]
}

/** The buckets scaled by `share` (an equal part of a call booked on several items), kept as whole tokens rounded at the end by the reader. */
export const scaleBuckets = (buckets: readonly UsageBucket[], share: number): UsageBucket[] =>
  buckets.map((bucket) => {
    const scaled = { ...bucket }
    for (const kind of [...TOKEN_KINDS, 'web_search_requests', 'replies'] as const) scaled[kind] = bucket[kind] * share
    return scaled
  })

/** All tokens of the buckets, by kind. */
export function countsOf(buckets: readonly UsageBucket[]): TokenCounts {
  const counts = zeroTokens()
  for (const bucket of buckets) for (const kind of [...TOKEN_KINDS, 'web_search_requests'] as const) counts[kind] += bucket[kind]
  return counts
}
