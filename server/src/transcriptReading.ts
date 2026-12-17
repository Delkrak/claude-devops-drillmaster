import { sessionTranscriptOf, subagentTranscriptsOf } from './adapters/transcriptFiles.js'
import type { DrillmasterEvent, NewEvent, TokensUsedPart } from './core/events.js'
import { transcriptKey, type ProjectState } from './core/state.js'
import { partsOfReplies } from './core/tokenBooking.js'
import { readTranscriptChunk, type ReadMark, type TranscriptReply } from './core/transcripts.js'
import type { TranscriptFiles } from './ports.js'

/** How much of a transcript one read takes before it commits what it found (issue #69). */
export const TRANSCRIPT_CHUNK_BYTES = 8 * 1024 * 1024
/** A read that found nothing to count records how far it got only once it got this far. */
export const MARK_ONLY_AFTER_BYTES = 1024 * 1024
/** The sweep at session start reads transcripts that changed this recently. */
export const SWEEP_DAYS = 7
/** How many times a read starts over when another read committed first. */
const MAX_RETRIES = 5

/** What the reader needs from Drillmaster: the state, and one turn of the project's lock to commit in. */
export interface TranscriptReaderHost {
  files: TranscriptFiles
  state(): Promise<ProjectState>
  /** Runs `commit` in one turn of the lock with the state then; the events it returns are appended. */
  commit(commit: (state: ProjectState) => NewEvent[]): Promise<void>
}

/**
 * Reads what the session's transcript, and each of its subagents', added since the last read, and
 * records the tokens of the replies on work items as tokens_used (issue #69). Reading and parsing
 * run outside the lock; a commit counts only if no other read moved the mark in the meantime.
 */
export async function readSessionTranscripts(host: TranscriptReaderHost, sessionId: string) {
  const session = (await host.state()).sessions[sessionId]
  const sessionFile = sessionTranscriptOf(sessionId, session?.transcript_path)
  if (!sessionFile) return
  const transcripts = [{ transcript: 'session', file: sessionFile }, ...(await subagentTranscriptsOf(host.files, sessionFile, sessionId))]
  for (const { transcript, file } of transcripts) await readTranscript(host, sessionId, transcript, file)
}

async function readTranscript(host: TranscriptReaderHost, sessionId: string, transcript: string, file: string) {
  const key = transcriptKey(sessionId, transcript)
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    const state = await host.state()
    const committed = markOf(state.transcriptMarks[key])
    const outcome = await readFrom(host.files, file, committed, { ownTranscript: transcript === 'session', notBefore: state.sessions[sessionId]?.registered_at ?? undefined })
    if (outcome === 'unchanged') return
    let raced = false
    await host.commit((fresh) => {
      if ((fresh.transcriptMarks[key]?.offset ?? 0) !== committed.offset) {
        raced = true
        return []
      }
      const parts = outcome.replies.length ? partsOfReplies(fresh, sessionId, outcome.replies) : []
      if (!parts.length && outcome.mark.offset - committed.offset <= MARK_ONLY_AFTER_BYTES && !outcome.shrunk) return []
      return [tokensUsedEvent(sessionId, transcript, committed.offset, outcome.mark, parts)]
    })
    if (!raced) return
  }
}

const markOf = (stored: ReadMark | undefined): ReadMark => (stored ? { offset: stored.offset, ...(stored.last_message_id ? { last_message_id: stored.last_message_id, last_usage: stored.last_usage } : {}) } : { offset: 0 })

type ReadOutcome = 'unchanged' | { replies: TranscriptReply[]; mark: ReadMark; shrunk: boolean }

/** The replies from `mark` to the last whole line, chunk by chunk; a file shorter than its mark starts again at its end. */
async function readFrom(files: TranscriptFiles, file: string, mark: ReadMark, options: { ownTranscript: boolean; notBefore?: string }): Promise<ReadOutcome> {
  const stat = await files.stat(file)
  if (!stat || stat.size === mark.offset) return 'unchanged'
  if (stat.size < mark.offset) return { replies: [], mark: { offset: stat.size }, shrunk: true }
  const replies: TranscriptReply[] = []
  let current = mark
  while (current.offset < stat.size) {
    const chunk = await files.read(file, current.offset, Math.min(TRANSCRIPT_CHUNK_BYTES, stat.size - current.offset))
    const read = readTranscriptChunk(chunk, current, options)
    if (read.consumed === 0) break
    replies.push(...read.replies)
    current = read.mark
  }
  return current.offset === mark.offset ? 'unchanged' : { replies, mark: current, shrunk: false }
}

function tokensUsedEvent(sessionId: string, transcript: string, from: number, mark: ReadMark, parts: TokensUsedPart[]): NewEvent {
  const items = new Set(parts.map((part) => part.work_item_id))
  return {
    type: 'tokens_used',
    session_id: sessionId,
    transcript,
    read: { from, ...mark },
    parts,
    ...(items.size === 1 ? { work_item_id: [...items][0]! } : {}),
  }
}

/**
 * The sessions whose transcripts the sweep at session start reads (issue #69): those with a
 * transcript on this machine that changed in the last SWEEP_DAYS, unless the session ended and its
 * transcript was read to its end. Catches what a crash or a stopped server left unread.
 */
export async function sessionsToSweep(files: TranscriptFiles, state: ProjectState, events: readonly DrillmasterEvent[], nowMs: number) {
  const ended = new Set(events.flatMap((event) => (event.type === 'work_trace' && event.hook === 'SessionEnd' ? [event.session_id] : [])))
  const sweep: string[] = []
  for (const session of Object.values(state.sessions)) {
    const file = sessionTranscriptOf(session.session_id, session.transcript_path)
    if (!file) continue
    const stat = await files.stat(file)
    if (!stat || nowMs - stat.mtimeMs > SWEEP_DAYS * 24 * 60 * 60 * 1000) continue
    if (ended.has(session.session_id) && state.transcriptMarks[transcriptKey(session.session_id, 'session')]?.offset === stat.size) continue
    sweep.push(session.session_id)
  }
  return sweep
}
