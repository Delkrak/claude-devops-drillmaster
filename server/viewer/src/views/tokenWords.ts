import type { TokenLine, TokenTotals } from '../types'

/** A token count in words: "812 tokens", "12.3k tokens", "1.2M tokens" (issue #69). */
export const tokensInWords = (tokens: number) =>
  tokens < 1000 ? `${tokens} tokens` : tokens < 1_000_000 ? `${(tokens / 1000).toFixed(1)}k tokens` : `${(tokens / 1_000_000).toFixed(1)}M tokens`

/** A cost at list price: "$0.0123" under a dollar, "$1.23" over; "cost not known" for a model not in the price table. */
export const costInWords = (cost: number | null) => (cost === null ? 'cost not known' : cost < 1 ? `$${cost.toFixed(4)}` : `$${cost.toFixed(2)}`)

export const totalsInWords = (totals: TokenTotals) => `${tokensInWords(totals.tokens)} · ${costInWords(totals.cost)}`

const KIND_WORDS: [keyof TokenLine['kinds'], string][] = [
  ['input', 'input'],
  ['output', 'output'],
  ['cache_read', 'cache read'],
  ['cache_write_5m', 'cache write 5m'],
  ['cache_write_1h', 'cache write 1h'],
  ['web_search_requests', 'web searches'],
]

/** One model's line: its tokens by kind, so its cost can be checked. */
export function lineInWords(line: TokenLine) {
  const model = `${line.model}${line.speed === 'fast' ? ' (fast)' : ''}${line.tier === 'long' ? ' (long prompts)' : ''}`
  const kinds = KIND_WORDS.filter(([kind]) => line.kinds[kind] > 0).map(([kind, words]) => `${words} ${line.kinds[kind].toLocaleString('en-US')}`)
  return `${model}: ${line.replies} ${line.replies === 1 ? 'reply' : 'replies'}, ${kinds.join(', ') || 'no tokens'} · ${costInWords(line.cost)}`
}

/** A measure's value in words: cost to four decimals, the rest to two. */
export const measureValueInWords = (measure: string, value: number | null) =>
  value === null ? '–' : measure.endsWith('_cost_per_item') ? costInWords(value) : String(Math.round(value * 100) / 100)
