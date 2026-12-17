import { isLongPrompt } from './prices.js'
import { zeroTokens, type TokenCounts } from './tokens.js'

/**
 * Reading Claude Code's transcripts for the tokens Agent used (issue #69). A transcript is JSON
 * lines; each reply of the model is written as one line per content block, every line with the
 * same message id and the same usage. Drillmaster reads only what was added since its last read.
 */

/** Where the last read of a transcript stopped. */
export interface ReadMark {
  /** The byte offset after the last whole line read. */
  offset: number
  /** The last reply counted, whose further lines add only what they add to its usage. */
  last_message_id?: string
  last_usage?: TokenCounts
}

/** One reply's tokens, or what more lines of an already counted reply added. */
export interface TranscriptReply {
  message_id: string
  /** The timestamp of the reply's first line read. */
  at: string
  model: string
  speed: 'standard' | 'fast'
  tier?: 'long'
  usage: TokenCounts
}

export interface ReadOptions {
  /** A session's own transcript, where a subagent's line (isSidechain) is not the session's reply. */
  ownTranscript: boolean
  /** Replies dated before this were copied into the transcript (a fork's history): not counted. */
  notBefore?: string
}

export interface ChunkRead {
  replies: TranscriptReply[]
  mark: ReadMark
  /** The bytes of `chunk` read: up to and with its last newline. A half-written last line waits. */
  consumed: number
}

const ASSISTANT_LINE = '"type":"assistant"'
const SYNTHETIC_MODEL = '<synthetic>'

interface AssistantLine {
  type?: unknown
  timestamp?: unknown
  isSidechain?: unknown
  message?: { id?: unknown; model?: unknown; usage?: RawUsage }
}

interface RawUsage {
  input_tokens?: unknown
  output_tokens?: unknown
  cache_creation_input_tokens?: unknown
  cache_read_input_tokens?: unknown
  cache_creation?: { ephemeral_5m_input_tokens?: unknown; ephemeral_1h_input_tokens?: unknown }
  server_tool_use?: { web_search_requests?: unknown }
  speed?: unknown
}

const count = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0)

/** The tokens of a usage report by kind; cache writes without a split by lifetime count as 5-minute writes. */
export function tokensOfUsage(usage: RawUsage): TokenCounts {
  const written = count(usage.cache_creation_input_tokens)
  const split = usage.cache_creation
  const oneHour = split ? count(split.ephemeral_1h_input_tokens) : 0
  const fiveMinutes = split ? count(split.ephemeral_5m_input_tokens) : written
  return {
    input: count(usage.input_tokens),
    output: count(usage.output_tokens),
    cache_write_5m: fiveMinutes,
    cache_write_1h: oneHour,
    cache_read: count(usage.cache_read_input_tokens),
    web_search_requests: count(usage.server_tool_use?.web_search_requests),
  }
}

const hasTokens = (counts: TokenCounts) => Object.values(counts).some((value) => value > 0)

/** What `later` adds to `earlier`: each kind's increase, never less than nothing. */
const increase = (later: TokenCounts, earlier: TokenCounts): TokenCounts => {
  const added = zeroTokens()
  for (const kind of Object.keys(added) as (keyof TokenCounts)[]) added[kind] = Math.max(0, later[kind] - earlier[kind])
  return added
}

/**
 * Reads the replies in `chunk`, the bytes of a transcript from `mark.offset` on. Only whole lines
 * are read; a reply is counted once per message id, at its first line's timestamp, and further
 * lines of a counted reply (also of the last one of the previous read) add only their increase.
 */
export function readTranscriptChunk(chunk: Uint8Array, mark: ReadMark, options: ReadOptions): ChunkRead {
  const lastNewline = chunk.lastIndexOf(0x0a)
  if (lastNewline < 0) return { replies: [], mark, consumed: 0 }
  const text = new TextDecoder().decode(chunk.subarray(0, lastNewline + 1))
  const replies: TranscriptReply[] = []
  let lastId = mark.last_message_id
  let lastUsage = mark.last_usage
  for (const line of text.split('\n')) {
    if (!line.includes(ASSISTANT_LINE)) continue
    let parsed: AssistantLine
    try {
      parsed = JSON.parse(line) as AssistantLine
    } catch {
      continue
    }
    if (parsed.type !== 'assistant' || !parsed.message || typeof parsed.message.id !== 'string' || !parsed.message.usage) continue
    const model = typeof parsed.message.model === 'string' ? parsed.message.model : ''
    if (!model || model === SYNTHETIC_MODEL) continue
    if (options.ownTranscript && parsed.isSidechain === true) continue
    const at = typeof parsed.timestamp === 'string' ? parsed.timestamp : ''
    if (options.notBefore && at && at < options.notBefore) continue
    const usage = tokensOfUsage(parsed.message.usage)
    const id = parsed.message.id
    const counted = id === lastId && lastUsage ? increase(usage, lastUsage) : usage
    if (id === lastId && lastUsage) lastUsage = maxOf(lastUsage, usage)
    else {
      lastId = id
      lastUsage = usage
    }
    if (!hasTokens(counted)) continue
    const prompt = usage.input + usage.cache_read + usage.cache_write_5m + usage.cache_write_1h
    replies.push({
      message_id: id,
      at,
      model,
      speed: parsed.message.usage.speed === 'fast' ? 'fast' : 'standard',
      ...(isLongPrompt(model, prompt) ? { tier: 'long' as const } : {}),
      usage: counted,
    })
  }
  return {
    replies: mergeRepliesById(replies),
    mark: { offset: mark.offset + lastNewline + 1, ...(lastId ? { last_message_id: lastId } : {}), ...(lastUsage ? { last_usage: lastUsage } : {}) },
    consumed: lastNewline + 1,
  }
}

const maxOf = (a: TokenCounts, b: TokenCounts): TokenCounts => {
  const most = zeroTokens()
  for (const kind of Object.keys(most) as (keyof TokenCounts)[]) most[kind] = Math.max(a[kind], b[kind])
  return most
}

/** One entry per reply: an increase read later in the same chunk joins its reply, at the reply's first time. */
function mergeRepliesById(replies: readonly TranscriptReply[]): TranscriptReply[] {
  const merged: TranscriptReply[] = []
  for (const reply of replies) {
    const previous = merged.at(-1)
    if (previous && previous.message_id === reply.message_id) {
      for (const kind of Object.keys(previous.usage) as (keyof TokenCounts)[]) previous.usage[kind] += reply.usage[kind]
      continue
    }
    merged.push({ ...reply, usage: { ...reply.usage } })
  }
  return merged
}
