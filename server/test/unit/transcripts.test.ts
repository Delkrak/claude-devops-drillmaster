import { describe, expect, it } from 'vitest'
import { costOf, costOfBucket, priceModelOf } from '../../src/core/prices.js'
import { addBuckets, totalTokens, type TokenCounts, type UsageBucket } from '../../src/core/tokens.js'
import { readTranscriptChunk, type ReadMark } from '../../src/core/transcripts.js'

/**
 * Lines shaped as Claude Code 2.1.350 writes them (issue #69), with the usage of a real throwaway
 * session (ids and paths made up): a reply is one line per content block, each with its usage.
 */
const assistantLine = (id: string, at: string, usage: Record<string, unknown>, extra: Record<string, unknown> = {}, model = 'claude-haiku-5-5') =>
  JSON.stringify({
    parentUuid: 'p',
    isSidechain: false,
    message: { id, model, type: 'message', role: 'assistant', content: [{ type: 'text', text: 'x' }], usage },
    requestId: `req_${id}`,
    type: 'assistant',
    uuid: `u_${id}_${at}`,
    timestamp: at,
    sessionId: 's1',
    ...extra,
  })

const usage = (input: number, output: number, cacheWrite1h: number, cacheRead: number, cacheWrite5m = 0) => ({
  input_tokens: input,
  cache_creation_input_tokens: cacheWrite1h + cacheWrite5m,
  cache_read_input_tokens: cacheRead,
  output_tokens: output,
  server_tool_use: { web_search_requests: 0, web_fetch_requests: 0 },
  service_tier: 'standard',
  cache_creation: { ephemeral_1h_input_tokens: cacheWrite1h, ephemeral_5m_input_tokens: cacheWrite5m },
  speed: 'standard',
})

const userLine = JSON.stringify({ type: 'user', message: { role: 'user', content: 'say "type":"assistant" please' }, timestamp: '2026-12-17T13:01:36.000Z' })
const attachmentLine = JSON.stringify({ type: 'attachment', attachment: { big: 'x'.repeat(500) } })

const mainTranscript = [
  JSON.stringify({ type: 'session-owner' }),
  userLine,
  attachmentLine,
  assistantLine('msg_1', '2026-12-17T13:01:37.818Z', usage(2, 214, 13749, 26810)),
  assistantLine('msg_1', '2026-12-17T13:01:38.156Z', usage(2, 214, 13749, 26810)),
  assistantLine('msg_2', '2026-12-17T13:01:40.737Z', usage(2, 179, 5531, 40559)),
  assistantLine('msg_2', '2026-12-17T13:01:40.980Z', usage(2, 179, 5531, 40559)),
  assistantLine('msg_3', '2026-12-17T13:01:44.017Z', usage(2, 123, 761, 46090)),
  assistantLine('msg_3', '2026-12-17T13:01:44.181Z', usage(2, 123, 761, 46090)),
  JSON.stringify({ type: 'cost-state', totalCostUSD: 0.011 }),
]
const subagentTranscript = [
  assistantLine('msg_s1', '2026-12-17T13:01:40.392Z', usage(2, 149, 0, 0, 37410), { isSidechain: true, agentId: 'a1' }),
  assistantLine('msg_s1', '2026-12-17T13:01:40.573Z', usage(2, 149, 0, 0, 37410), { isSidechain: true, agentId: 'a1' }),
  assistantLine('msg_s2', '2026-12-17T13:01:42.010Z', usage(2, 54, 0, 37410, 3654), { isSidechain: true, agentId: 'a1' }),
]

const bytes = (lines: string[]) => new TextEncoder().encode(lines.map((line) => `${line}\n`).join(''))
const start: ReadMark = { offset: 0 }

const sum = (replies: { usage: TokenCounts }[]) =>
  replies.reduce((total, reply) => {
    for (const [kind, value] of Object.entries(reply.usage) as [string, number][]) total[kind] = (total[kind] ?? 0) + value
    return total
  }, {} as Record<string, number>)

describe('reading a transcript (issue #69)', () => {
  it('counts each reply once over its lines, at its first line, and matches Claude Code own totals with the subagent', () => {
    const main = readTranscriptChunk(bytes(mainTranscript), start, { ownTranscript: true })
    const sub = readTranscriptChunk(bytes(subagentTranscript), start, { ownTranscript: false })
    expect(main.replies.map((reply) => [reply.message_id, reply.at])).toEqual([
      ['msg_1', '2026-12-17T13:01:37.818Z'],
      ['msg_2', '2026-12-17T13:01:40.737Z'],
      ['msg_3', '2026-12-17T13:01:44.017Z'],
    ])
    // The run's modelUsage, as `claude -p --output-format json` reported it.
    expect(sum([...main.replies, ...sub.replies])).toEqual({ input: 10, output: 719, cache_write_5m: 41064, cache_write_1h: 20041, cache_read: 150869, web_search_requests: 0 })
    expect(main.mark.offset).toBe(bytes(mainTranscript).length)
  })

  it('continues from its mark, and a reply split over two reads counts once, with a later increase added', () => {
    const all = bytes(mainTranscript)
    const firstPart = bytes(mainTranscript.slice(0, 4))
    const first = readTranscriptChunk(firstPart, start, { ownTranscript: true })
    expect(first.replies.map((reply) => reply.message_id)).toEqual(['msg_1'])
    const second = readTranscriptChunk(all.subarray(first.mark.offset), first.mark, { ownTranscript: true })
    expect(second.replies.map((reply) => reply.message_id)).toEqual(['msg_2', 'msg_3'])
    const grown = readTranscriptChunk(bytes([assistantLine('msg_3', '2026-12-17T13:01:45.000Z', usage(2, 150, 761, 46090))]), second.mark, { ownTranscript: true })
    expect(grown.replies).toEqual([expect.objectContaining({ message_id: 'msg_3', usage: expect.objectContaining({ output: 27, input: 0, cache_read: 0 }) })])
  })

  it('leaves a half-written line for the next read', () => {
    const line = assistantLine('msg_1', '2026-12-17T13:01:37.818Z', usage(2, 214, 13749, 26810))
    const half = new TextEncoder().encode(`${userLine}\n${line.slice(0, 40)}`)
    const read = readTranscriptChunk(half, start, { ownTranscript: true })
    expect(read.replies).toEqual([])
    expect(read.consumed).toBe(new TextEncoder().encode(`${userLine}\n`).length)
    expect(readTranscriptChunk(new TextEncoder().encode(line.slice(0, 40)), start, { ownTranscript: true }).consumed).toBe(0)
  })

  it('skips other lines, synthetic replies, subagent lines in a session transcript and copied history', () => {
    const lines = [
      userLine,
      assistantLine('msg_x', '2026-12-17T13:00:00.000Z', usage(0, 0, 0, 0), {}, '<synthetic>'),
      assistantLine('msg_side', '2026-12-17T13:02:00.000Z', usage(1, 1, 0, 0), { isSidechain: true }),
      assistantLine('msg_old', '2026-12-17T13:01:00.000Z', usage(1, 1, 0, 0)),
      assistantLine('msg_new', '2026-12-17T13:03:00.000Z', usage(1, 1, 0, 0)),
    ]
    const read = readTranscriptChunk(bytes(lines), start, { ownTranscript: true, notBefore: '2026-12-17T13:02:30.000Z' })
    expect(read.replies.map((reply) => reply.message_id)).toEqual(['msg_new'])
    expect(readTranscriptChunk(bytes(lines), start, { ownTranscript: false }).replies.map((reply) => reply.message_id)).toEqual(['msg_side', 'msg_old', 'msg_new'])
  })

  it('keeps fast speed, web searches and the long-prompt tier', () => {
    const fast = { ...usage(10, 10, 0, 0), speed: 'fast', server_tool_use: { web_search_requests: 2 } }
    const read = readTranscriptChunk(bytes([assistantLine('msg_f', '2026-12-17T13:03:00.000Z', fast, {}, 'claude-opus-5-5'), assistantLine('msg_l', '2026-12-17T13:04:00.000Z', usage(5, 5, 0, 150_000))]), start, { ownTranscript: true })
    expect(read.replies.map((reply) => [reply.speed, reply.tier, reply.usage.web_search_requests])).toEqual([
      ['fast', undefined, 2],
      ['standard', 'long', 0],
    ])
  })
})

const bucket = (model: string, counts: Partial<UsageBucket>): UsageBucket => ({ model, speed: 'standard', input: 0, output: 0, cache_write_5m: 0, cache_write_1h: 0, cache_read: 0, web_search_requests: 0, replies: 1, ...counts })

describe('prices (issue #69)', () => {
  it("give Claude Code's own costUSD for Haiku 5.5 and Sonnet 5.5", () => {
    const haiku = bucket('claude-haiku-5-5', { input: 10, output: 719, cache_read: 150869, cache_write_5m: 41064, cache_write_1h: 20041 })
    expect(costOfBucket(haiku)).toBeCloseTo(0.01101039, 9)
    const sonnet = bucket('claude-sonnet-5-5', { input: 2, output: 4, cache_read: 26810, cache_write_1h: 12815 })
    expect(costOfBucket(sonnet)).toBeCloseTo(0.053985, 9)
  })

  it('double for fast mode, scale the long tier, add web searches, and leave an unknown model out', () => {
    const base = bucket('claude-opus-5-5', { input: 1_000_000 })
    expect(costOfBucket(base)).toBeCloseTo(4, 9)
    expect(costOfBucket({ ...base, speed: 'fast' })).toBeCloseTo(8, 9)
    expect(costOfBucket(bucket('claude-haiku-5-5', { input: 1_000_000, tier: 'long' }))).toBeCloseTo(0.5, 9)
    expect(costOfBucket(bucket('claude-opus-5-5', { web_search_requests: 3 }))).toBeCloseTo(0.03, 9)
    expect(costOf([base, bucket('claude-new-9', { input: 5 })])).toEqual({ cost: 4, unknownModels: ['claude-new-9'] })
  })

  it('know a model under a date suffix or a context note', () => {
    expect(priceModelOf('claude-haiku-4-5-20251001')).toBe('claude-haiku-4-5')
    expect(priceModelOf('claude-opus-4-6[1m]')).toBe('claude-opus-4-6')
  })

  it('sum buckets by model, speed and tier, and count every token kind as tokens', () => {
    const summed = addBuckets([bucket('m', { input: 1, cache_read: 5 })], [bucket('m', { input: 2 }), bucket('m', { input: 3, speed: 'fast' })])
    expect(summed.map((each) => [each.speed, each.input, each.replies])).toEqual([
      ['standard', 3, 2],
      ['fast', 3, 1],
    ])
    expect(totalTokens(summed[0]!)).toBe(8)
  })
})
