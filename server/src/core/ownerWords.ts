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
}

/**
 * Where Owner's words for a question start counting: since the work item started; since it last
 * reached a step (for an Owner gate or a skip, also since Owner last decided there); or since a
 * retrospective's plan was proposed.
 */
export type WordsWindow =
  | { since: 'start'; work_item_id: string }
  | { since: 'step'; work_item_id: string; stage: number; step: number; step_guid?: string; afterOwnerDecision: boolean }
  | { since: 'plan'; retro_id: string }

/** At most this many of the latest lines are read. */
export const MAX_OWNER_WORDS = 40

/** The words of a trace that records Owner speaking; undefined for any other trace. */
export function wordsOfTrace(trace: WorkTrace): string | undefined {
  if (trace.hook === 'UserPromptSubmit') return trace.prompt?.trim() || undefined
  if (trace.hook === 'PostToolUse' && trace.answers?.length) {
    return trace.answers.map((answer) => `In AskUserQuestion "${answer.question}", Owner answered "${answer.answer || '(no option)'}"${answer.notes ? ` with the note "${answer.notes}"` : ''}`).join('\n')
  }
  return undefined
}

/** What Agent said to Owner in a trace; undefined for any other trace. */
export function agentWordsOfTrace(trace: WorkTrace): string | undefined {
  if (trace.hook === 'Stop') return trace.agent_message || undefined
  if (trace.hook === 'PreToolUse' && trace.asked?.length) {
    return trace.asked.map((asked) => `Agent asked in AskUserQuestion "${asked.question}"${asked.options.length ? `, with the options: ${asked.options.join('; ')}` : ''}`).join('\n')
  }
  return undefined
}

type AtStep = { stage: number | null; step: number | null; step_guid?: string }

const isAtStep = (event: AtStep, window: Extract<WordsWindow, { since: 'step' }>) =>
  event.step_guid && window.step_guid ? event.step_guid === window.step_guid : event.stage === window.stage && event.step === window.step

/** The index of the first event in the window; events.length when it hasn't opened. */
function windowStart(events: readonly DrillmasterEvent[], window: WordsWindow) {
  if (window.since === 'start') return 0
  if (window.since === 'plan') {
    const proposed = events.findLastIndex((event) => event.type === 'retrospective_planned' && event.retro_id === window.retro_id)
    return proposed < 0 ? events.length : proposed + 1
  }
  let start = events.length
  let wasAtStep = false
  events.forEach((event, index) => {
    if (!('work_item_id' in event) || event.work_item_id !== window.work_item_id) return
    if (event.type === 'work_trace') {
      const atStep = isAtStep(event, window)
      if (atStep && !wasAtStep) start = index
      wasAtStep = atStep
    } else if (window.afterOwnerDecision && (event.type === 'gate_verdict' || event.type === 'step_skip_decided') && event.by === 'owner' && isAtStep(event, window)) {
      start = index + 1
    }
  })
  return start
}

const RETROSPECTIVE_TOOL = /(?:^|__)workflow_retrospective$/

/** The session that proposed the plan: the last to call workflow_retrospective before it was planned. */
function planSession(events: readonly DrillmasterEvent[], retroId: string) {
  const proposed = events.findLastIndex((event) => event.type === 'retrospective_planned' && event.retro_id === retroId)
  const call = events.slice(0, Math.max(proposed, 0)).findLast((event): event is WorkTrace => event.type === 'work_trace' && RETROSPECTIVE_TOOL.test(event.tool ?? ''))
  return call?.session_id
}

/**
 * The conversation in a question's window, oldest first: the latest MAX_OWNER_WORDS lines of it. A
 * work item's lines are those on it; a plan's are those in the session that proposed it.
 */
export function ownerWordsIn(events: readonly DrillmasterEvent[], window: WordsWindow): OwnerWords[] {
  const session = window.since === 'plan' ? planSession(events, window.retro_id) : undefined
  if (window.since === 'plan' && !session) return []
  const ofWorkItem = (trace: WorkTrace) => (window.since === 'plan' ? trace.session_id === session : trace.work_item_id === window.work_item_id)
  return events
    .slice(windowStart(events, window))
    .flatMap((event): OwnerWords[] => {
      if (event.type !== 'work_trace' || !ofWorkItem(event)) return []
      const owner = wordsOfTrace(event)
      if (owner) return [{ event_id: event.id, at: event.at, by: 'owner' as const, words: owner }]
      const agent = agentWordsOfTrace(event)
      return agent ? [{ event_id: event.id, at: event.at, by: 'agent' as const, words: agent }] : []
    })
    .slice(-MAX_OWNER_WORDS)
}
