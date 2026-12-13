import type { DrillmasterEvent, WorkTrace } from './events.js'

/**
 * A line of the conversation: something Owner said (a chat prompt, or Owner's answers and notes in
 * one AskUserQuestion), or what Agent said to Owner (its message at the end of a turn, or the
 * questions it asked in AskUserQuestion). Only Owner's lines decide; Agent's show what they answer.
 */
export interface OwnerWords {
  event_id: string
  at: string
  by: 'owner' | 'agent'
  words: string
  /** An Owner line an earlier staged edit already used: what it staged on the line, and with which words. */
  used?: readonly UsedQuote[]
  /** The step the line was said at ("1.1"); none before the work item reached a step. */
  at_step?: string
  /** An Owner line of a skip's window said before the work item last reached the step (issue #15). */
  in_advance?: true
  /** Owner's own words in an Owner line: the prompt, or Owner's answers and notes, without Agent's questions. */
  own_words?: string
  /** In an abandon's window (issue #44): the line was said in a session on that work item. */
  on_item?: true
}

/** A staged edit's quote in an Owner line it used: the change it staged, the words and where they start. */
export interface UsedQuote {
  change: string
  quote: string
  /** Where the quote starts in the line; -1 when unknown, which blocks the whole line. */
  at: number
}

/**
 * Where Owner's words for a question start counting: since the work item started; since it last
 * reached a step (for an Owner gate or a skip, also since Owner last decided there); or since an
 * event (a hand-in, or the staged change's last edit), in every session.
 */
export type WordsWindow =
  | { since: 'start'; work_item_id: string }
  /**
   * `inAdvance` (a skip): from the start of the work item instead, still after Owner last decided
   * there; the lines from before the work item last reached the step are marked in advance.
   */
  | { since: 'step'; work_item_id: string; stage: number; step: number; step_guid?: string; afterOwnerDecision: boolean; inAdvance?: boolean }
  /**
   * Since an event (a hand-in, or the staged change's last edit), in every session; `used` adds the
   * Owner lines an earlier staged edit used, marked, wherever they are; `item` (an abandon, issue
   * #44) marks the lines said in a session on that work item.
   */
  | { since: 'event'; event: string | null; used?: Readonly<Record<string, readonly UsedQuote[]>>; item?: string }

/** At most this many of Owner's latest lines are read, each with what Agent said just before it. */
export const MAX_OWNER_WORDS = 40
/** At most this many of Agent's lines are kept before each of Owner's. */
const AGENT_LINES_BEFORE_OWNER = 2

/** The words of a trace that records Owner speaking; undefined for any other trace. */
export function wordsOfTrace(trace: WorkTrace): string | undefined {
  if (trace.hook === 'UserPromptSubmit') return trace.prompt?.trim() || undefined
  if (trace.hook === 'PostToolUse' && trace.answers?.length) {
    return trace.answers.map((answer) => `In AskUserQuestion "${answer.question}", Owner answered "${answer.answer || '(no option)'}"${answer.notes ? ` with the note "${answer.notes}"` : ''}`).join('\n')
  }
  return undefined
}

/** Owner's own words in a trace that records Owner speaking: an AskUserQuestion answer without Agent's question. */
export function ownWordsOfTrace(trace: WorkTrace): string | undefined {
  if (trace.hook === 'UserPromptSubmit') return trace.prompt?.trim() || undefined
  if (trace.hook === 'PostToolUse' && trace.answers?.length) return trace.answers.map((answer) => [answer.answer, answer.notes].filter(Boolean).join(' ')).join('\n')
  return undefined
}

const wordsOf = (text: string) => ` ${text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `

/**
 * Whether Owner's words name a step in full: its number as a number of its own ("2.2", "2.2." at a
 * sentence's end; not "12.2", "2.21" or "2.2.1") and its whole name as whole words, case and
 * punctuation aside.
 */
export function namesStepInFull(text: string, stage: number, step: number, name: string) {
  const number = new RegExp(`(?<![\\d.])${stage}\\.${step}(?!\\d|\\.\\d)`)
  const words = wordsOf(name)
  return words.trim() !== '' && number.test(text) && wordsOf(text).includes(words)
}

/** What Agent said to Owner in a trace; undefined for any other trace. */
export function agentWordsOfTrace(trace: WorkTrace): string | undefined {
  if (trace.hook === 'Stop') return trace.agent_message || undefined
  if (trace.hook === 'PostToolUse' && (trace.asked?.length || trace.agent_answers?.length)) {
    return [
      ...(trace.asked ?? []).map((asked) => `Agent asked in AskUserQuestion "${asked.question}"${asked.options.length ? `, with the options: ${asked.options.join('; ')}` : ''}`),
      ...(trace.agent_answers ?? []).map((answer) => `Agent filled in the answer to "${answer.question}" itself: "${answer.answer}"`),
    ].join('\n')
  }
  return undefined
}

type AtStep = { stage: number | null; step: number | null; step_guid?: string }

const isAtStep = (event: AtStep, window: Extract<WordsWindow, { since: 'step' }>) =>
  event.step_guid && window.step_guid ? event.step_guid === window.step_guid : event.stage === window.stage && event.step === window.step

/**
 * The index of the first event in the window (events.length when it hasn't opened), and of the
 * first one at the step: lines before it are in advance.
 */
function windowBounds(events: readonly DrillmasterEvent[], window: WordsWindow): { start: number; atStep: number } {
  const start = windowStart(events, window)
  if (window.since !== 'step' || !window.inAdvance) return { start, atStep: start }
  // The last Owner decision at the step still cuts: an earlier "skip" can't undo a later "don't skip".
  const decided = window.afterOwnerDecision ? events.findLastIndex((event) => 'work_item_id' in event && event.work_item_id === window.work_item_id && isOwnerDecisionAt(event, window)) : -1
  return { start: decided + 1, atStep: start }
}

const isOwnerDecisionAt = (event: DrillmasterEvent, window: Extract<WordsWindow, { since: 'step' }>) =>
  (event.type === 'gate_verdict' || event.type === 'step_skip_decided') && event.by === 'owner' && isAtStep(event, window)

/** The index of the first event in the window; events.length when it hasn't opened. */
function windowStart(events: readonly DrillmasterEvent[], window: WordsWindow) {
  if (window.since === 'start') return 0
  if (window.since === 'event') {
    // No event to count from: every word so far counts.
    if (window.event === null) return 0
    const index = events.findIndex((event) => event.id === window.event)
    return index < 0 ? events.length : index + 1
  }
  let start = events.length
  let wasAtStep = false
  events.forEach((event, index) => {
    if (!('work_item_id' in event) || event.work_item_id !== window.work_item_id) return
    if (event.type === 'work_trace') {
      const atStep = isAtStep(event, window)
      if (atStep && !wasAtStep) start = index
      wasAtStep = atStep
    } else if (window.afterOwnerDecision && isOwnerDecisionAt(event, window)) {
      start = index + 1
    }
  })
  return start
}

/**
 * The conversation in a question's window, oldest first: Owner's latest MAX_OWNER_WORDS lines, each
 * after the Agent lines just before it, which show what Owner answered. Agent lines after Owner's
 * last line answer nothing and are left out. A work item's lines are those on it; since an event,
 * every session's.
 */
export function ownerWordsIn(events: readonly DrillmasterEvent[], window: WordsWindow): OwnerWords[] {
  const ofWorkItem = (trace: WorkTrace) => window.since === 'event' || trace.work_item_id === window.work_item_id
  const used = window.since === 'event' ? (window.used ?? {}) : {}
  const { start, atStep } = windowBounds(events, window)
  // Used lines can be before the window: read from the start then, keeping only them before it.
  const from = Object.keys(used).length ? 0 : start
  const turns: OwnerWords[][] = []
  let agentLines: OwnerWords[] = []
  for (const [offset, event] of events.slice(from).entries()) {
    if (event.type !== 'work_trace' || !ofWorkItem(event)) continue
    const agent = agentWordsOfTrace(event)
    if (agent) agentLines.push({ event_id: event.id, at: event.at, by: 'agent', words: agent })
    const owner = wordsOfTrace(event)
    if (owner) {
      const usedHere = used[event.id]
      const index = from + offset
      const own = ownWordsOfTrace(event)
      const line: OwnerWords = {
        event_id: event.id,
        at: event.at,
        by: 'owner',
        words: owner,
        ...(usedHere ? { used: usedHere } : {}),
        ...(event.stage !== null && event.step !== null ? { at_step: `${event.stage}.${event.step}` } : {}),
        ...(index >= start && index < atStep ? { in_advance: true as const } : {}),
        ...(own ? { own_words: own } : {}),
        ...(window.since === 'event' && window.item !== undefined && event.work_item_id === window.item ? { on_item: true as const } : {}),
      }
      if (index >= start || usedHere) turns.push([...agentLines.slice(-AGENT_LINES_BEFORE_OWNER), line])
      agentLines = []
    }
  }
  return turns.slice(-MAX_OWNER_WORDS).flat()
}
