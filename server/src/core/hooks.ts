import type { NewEvent } from './events.js'
import { WORK_ITEM_ID_PATTERN } from './issueKey.js'
import { pendingOwnerQuestions } from './questions.js'
import { heldItemOf, type ProjectState, type WorkItemState } from './state.js'
import { handInName } from './stage.js'
import { captureToolOutput } from './toolCapture.js'
import { TAKE_UP_TOOLS, tracedToolPattern } from './toolNames.js'
import { atStep, heldNameOf, ONE_ITEM_PER_SESSION, workflowOfWorkItem } from './work.js'

export interface HookPayload {
  session_id?: string
  hook_event_name?: string
  source?: string
  tool_name?: string
  tool_input?: unknown
  tool_response?: unknown
  prompt?: string
  [key: string]: unknown
}

export interface HookOutcome {
  events: NewEvent[]
  output?: Record<string, unknown>
}

/**
 * PostToolUseFailure is how Claude Code reports a tool call that failed, such as a red test run, instead of PostToolUse.
 * SessionEnd (issue #69): the session's transcript is read to its end.
 */
export const HOOK_EVENTS = ['SessionStart', 'UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'PostToolUseFailure', 'Stop', 'SubagentStop', 'SessionEnd'] as const

/** After these hooks Drillmaster reads what the session's transcripts added (issue #69). */
export const TRANSCRIPT_READ_HOOKS: ReadonlySet<string> = new Set(['Stop', 'SubagentStop', 'SessionEnd'])

const MAX_TRANSCRIPT_PATH_LENGTH = 1000

const MAX_TRACED_INPUT_LENGTH = 2000
const MAX_TRACED_OUTPUT_LINES = 20
const MAX_TRACED_OUTPUT_LENGTH = 2000

const SECRET_KEY_NAME = /token/i
const SECRET_IN_JSON_TEXT = /(\\?"(?:agent_)?token\\?"\s*:\s*\\?")[^"\\]+/g
// Built in for now; these may become configurable regex rules per project.
const WELL_KNOWN_SECRETS: [RegExp, string][] = [
  [/(agent_token:\s*)[A-Za-z0-9_-]+/g, '$1[redacted]'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g, '[redacted private key]'],
  [/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}/g, '[redacted]'],
  [/\bgithub_pat_[A-Za-z0-9_]{20,}/g, '[redacted]'],
  [/\bsk-[A-Za-z0-9_-]{16,}/g, '[redacted]'],
  [/\bAKIA[0-9A-Z]{16}\b/g, '[redacted]'],
  [/\bxox[abposr]-[A-Za-z0-9-]{10,}/g, '[redacted]'],
  [/\b(\w*(?:password|passwd|pwd|secret|api[_-]?key))(\s*[=:]\s*)("?)[^\s"',;]+/gi, '$1$2$3[redacted]'],
]

const redactSecretText = (text: string) =>
  WELL_KNOWN_SECRETS.reduce((redacted, [pattern, replacement]) => redacted.replace(pattern, replacement), text.replace(SECRET_IN_JSON_TEXT, '$1[redacted]'))

export function redactTokens(value: unknown): unknown {
  if (typeof value === 'string') return redactSecretText(value)
  if (Array.isArray(value)) return value.map(redactTokens)
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, field]) => [key, SECRET_KEY_NAME.test(key) && typeof field === 'string' ? '[redacted]' : redactTokens(field)]),
    )
  }
  return value
}

export function truncateForTrace(value: unknown) {
  if (value === undefined) return undefined
  const text = typeof value === 'string' ? value : JSON.stringify(value)
  return text.length > MAX_TRACED_INPUT_LENGTH ? `${text.slice(0, MAX_TRACED_INPUT_LENGTH)}...` : text
}

/** What Claude Code appends to a shell command's output when the command changed directory. */
const CLAUDE_CODE_CWD_NOTE = /\s*Shell cwd was reset to [^\n]*\s*$/

/** What a tool printed, without the notes Claude Code adds to it. */
export const toolOutputText = (toolResponse: unknown) => toolResponseText(toolResponse)?.replace(CLAUDE_CODE_CWD_NOTE, '')

function toolResponseText(toolResponse: unknown): string | undefined {
  if (toolResponse === undefined || toolResponse === null) return undefined
  if (typeof toolResponse === 'string') return toolResponse
  if (Array.isArray(toolResponse)) {
    const texts = toolResponse.map((part) => (part && typeof part === 'object' && typeof (part as { text?: unknown }).text === 'string' ? (part as { text: string }).text : JSON.stringify(part)))
    return texts.join('\n')
  }
  if (typeof toolResponse === 'object') {
    const { stdout, stderr, content, error } = toolResponse as { stdout?: unknown; stderr?: unknown; content?: unknown; error?: unknown }
    const streams = [stdout, stderr].filter((stream): stream is string => typeof stream === 'string' && stream !== '')
    if (streams.length) return streams.join('\n')
    if (typeof error === 'string') return error
    if (typeof content === 'string') return content
    if (Array.isArray(content)) return toolResponseText(content)
  }
  return JSON.stringify(toolResponse)
}

export function outputTailForTrace(toolResponse: unknown) {
  const text = toolResponseText(toolResponse)
  if (!text?.trim()) return undefined
  const tail = text.trimEnd().split(/\r?\n/).slice(-MAX_TRACED_OUTPUT_LINES).join('\n')
  const capped = tail.length > MAX_TRACED_OUTPUT_LENGTH ? `...${tail.slice(-MAX_TRACED_OUTPUT_LENGTH)}` : tail
  return redactSecretText(capped)
}

export function exitCodeOf(toolResponse: unknown): number | undefined {
  if (!toolResponse || typeof toolResponse !== 'object') return undefined
  const { exit_code, exitCode, returnCode, code } = toolResponse as Record<string, unknown>
  const found = [exit_code, exitCode, returnCode, code].find((candidate) => typeof candidate === 'number')
  return found as number | undefined
}

/** A take-up call, under its name now or before 0.15 (whose recorded payloads still replay). */
const TAKE_UP_TOOL = tracedToolPattern(TAKE_UP_TOOLS)
/** The work item a result names: `work_item_id: wi_...`, in its text or its JSON. No refusal text matches it. */
const NAMED_WORK_ITEM = new RegExp(`${WORK_ITEM_ID_PATTERN.source}\\s*\\\\?"?([A-Za-z0-9_-]+)`)

/**
 * The work item a work_item_start or work_item_resume call took up, which binds the session to it.
 * A result the hook can see is an error took nothing up.
 */
export function takenUpWorkItemId(payload: HookPayload): string | undefined {
  if (payload.hook_event_name !== 'PostToolUse' || !payload.tool_name || !TAKE_UP_TOOL.test(payload.tool_name) || toolResponseIsError(payload.tool_response)) return undefined
  return NAMED_WORK_ITEM.exec(JSON.stringify(payload.tool_response ?? ''))?.[1]
}

function toolResponseIsError(toolResponse: unknown) {
  if (!toolResponse || typeof toolResponse !== 'object') return false
  const { isError, is_error, error, success } = toolResponse as { isError?: unknown; is_error?: unknown; error?: unknown; success?: unknown }
  return isError === true || is_error === true || (error !== undefined && error !== null) || success === false
}

export interface HookContext {
  /** Why a workflow retrospective is due, if it is. */
  retrospectiveDue?: string | null
  /** Why the last push to the Drillmaster repository failed, if it did. */
  repositoryProblem?: string
  /** The project's pin holds this server's writes: shown to Owner, and told to Agent. */
  pinNotice?: string
  /** What Owner is told once about where this machine keeps events (issue #68), each line as it is. */
  storeNotes?: string[]
}

export function handleHook(state: ProjectState, hookEvent: string, payload: HookPayload, recordRaw: boolean, context: HookContext = {}): HookOutcome {
  if (!state.initialized || !state.workflow) return { events: [] }
  const sessionId = payload.session_id
  if (!sessionId) return { events: [] }

  const events: NewEvent[] = []
  const knownSession = state.sessions[sessionId]
  if (!knownSession) {
    events.push({ type: 'session_registered', session_id: sessionId, source: hookEvent === 'SessionStart' ? (payload.source ?? 'startup') : 'implicit' })
  }
  // Where the session's transcript is (issue #69): every hook names it, recorded when it is new.
  const transcriptPath = payload.transcript_path
  if (typeof transcriptPath === 'string' && transcriptPath && transcriptPath.length <= MAX_TRANSCRIPT_PATH_LENGTH && knownSession?.transcript_path !== transcriptPath) {
    events.push({ type: 'session_transcript', session_id: sessionId, path: transcriptPath })
  }

  // Binding comes first, so this PostToolUse trace already belongs to the new work item.
  let workItemId = knownSession?.work_item_id ?? null
  const takenUpId = takenUpWorkItemId({ ...payload, hook_event_name: hookEvent })
  if (takenUpId && state.workItems[takenUpId]) {
    // The safety net (issue #54): a take-up whose call had no session found, while the session held
    // another item, leaves that one, stopped. A call that found its session released it already.
    const held = heldItemOf(state, sessionId)
    if (held && held.work_item_id !== takenUpId) {
      const name = heldNameOf(state.workItems[takenUpId]!)
      events.push({ type: 'work_item_stopped', work_item_id: held.work_item_id, why: `This session took up ${name} without stopping it`, stage: held.stage, step: held.step, implicit: 'switched', session_id: sessionId })
    }
    events.push({ type: 'session_bound', session_id: sessionId, work_item_id: takenUpId })
    workItemId = takenUpId
  }
  const item = workItemId ? state.workItems[workItemId] : undefined

  const trace: NewEvent = {
    type: 'work_trace',
    session_id: sessionId,
    work_item_id: workItemId,
    ...(item ? atStep(workflowOfWorkItem(state, item), item.stage, item.step) : { stage: null, step: null }),
    hook: hookEvent,
  }
  if (payload.tool_name) {
    trace.tool = payload.tool_name
    trace.input = truncateForTrace(redactTokens(payload.tool_input))
  }
  if (hookEvent === 'PostToolUse' || hookEvent === 'PostToolUseFailure') {
    const failed = hookEvent === 'PostToolUseFailure'
    const response = failed ? (payload.error ?? payload.tool_response) : payload.tool_response
    const exitCode = exitCodeOf(response)
    trace.error = failed || toolResponseIsError(response) || (exitCode !== undefined && exitCode !== 0)
    if (exitCode !== undefined) trace.exit_code = exitCode
    const workflow = item ? workflowOfWorkItem(state, item) : state.workflow
    const captured = captureToolOutput(workflow, payload.tool_name, payload.tool_input, toolOutputText(response), (text) => redactTokens(text) as string)
    if (captured?.captures.length) trace.captures = captured.captures
    if (captured?.foundNothing.length) trace.capture_found_nothing = captured.foundNothing
    if (captured?.mayBeShortened) trace.output_may_be_shortened = true
    if (!captured?.captures.length) {
      const output = outputTailForTrace(redactTokens(response))
      if (output) trace.output = output
    }
  }
  if (hookEvent === 'UserPromptSubmit' && typeof payload.prompt === 'string') trace.prompt = redactSecretText(payload.prompt)
  if (hookEvent === 'Stop' && typeof payload.last_assistant_message === 'string' && payload.last_assistant_message.trim()) {
    trace.agent_message = capped(redactSecretText(payload.last_assistant_message.trim()), MAX_AGENT_MESSAGE_LENGTH)
  }
  // Owner's answers reach PostToolUse in tool_input too, so only PreToolUse shows what Agent
  // filled in itself: those answers are Agent's words, never Owner's.
  if (hookEvent === 'PreToolUse' && payload.tool_name === ASK_USER_QUESTION) {
    const filledIn = ownerAnswersOf({ answers: ((payload.tool_input ?? {}) as AskUserQuestionInput).answers })
    if (filledIn.length) trace.agent_answers = filledIn
  }
  if (hookEvent === 'PostToolUse' && payload.tool_name === ASK_USER_QUESTION) {
    // Recorded once the question was shown: a call refused or denied never reached Owner.
    const asked = questionsAskedOf(payload.tool_input)
    if (asked.length) trace.asked = asked
    const answers = ownerAnswersOf(payload.tool_response)
    const filledInByAgent = typeof payload.tool_use_id === 'string' && state.agentFilledIn[payload.tool_use_id]
    if (answers.length) trace[filledInByAgent ? 'agent_answers' : 'answers'] = answers
  }
  if (recordRaw) trace.raw = redactTokens(payload)
  if (typeof payload.tool_use_id === 'string') trace.tool_use_id = payload.tool_use_id
  events.push(trace)

  if (hookEvent === 'SessionStart') return { events, output: briefSession(state, item, context, sessionId) }
  if (hookEvent === 'UserPromptSubmit') return { events, output: questionsWaiting(state, workItemId) }
  return { events }
}

const OWNER_DECIDES =
  "Owner decides Owner gates, skips and hand-ins of the staged change (a hand-in by the workflow version it makes, or its number) in Owner's own words, in chat or in answers to your own questions: Drillmaster reads what Owner said, and records what Owner accepted or rejected, when work_item_status is called (for a hand-in, workflow_stage show or apply; for your question to stage a change, any workflow_stage call)."

/** A reminder, while decisions wait for Owner: Owner's message may decide one, and Drillmaster reads it when asked to. */
function questionsWaiting(state: ProjectState, workItemId: string | null) {
  const waiting = pendingOwnerQuestions(state).filter((question) => ('work_item_id' in question ? question.work_item_id === workItemId : true))
  if (waiting.length === 0) return undefined
  // The staged change's questions (a hand-in, Agent's question to stage an edit) are read by workflow_stage, not work_item_status.
  const ofStaging = (question: (typeof waiting)[number]) => question.kind === 'staged_change' || question.kind === 'staged_edit'
  const plan = waiting.some(ofStaging)
  const work = waiting.some((question) => !ofStaging(question))
  const call = work ? `work_item_status${plan ? ' (for the staged change, workflow_stage show)' : ''}` : 'workflow_stage show'
  const asks = waiting.map((question) => question.header.toLowerCase()).join(', ')
  return {
    hookSpecificOutput: {
      hookEventName: 'UserPromptSubmit',
      additionalContext: `Drillmaster: ${waiting.length} decision${waiting.length > 1 ? 's wait' : ' waits'} for Owner (${asks}). Drillmaster reads Owner's words, and records what Owner accepted or rejected, when ${call} is called.`,
    },
  }
}

const ASK_USER_QUESTION = 'AskUserQuestion'
const MAX_ANSWER_LENGTH = 2000
const MAX_AGENT_MESSAGE_LENGTH = 4000

const capped = (text: string, maxLength: number) => (text.length > maxLength ? `${text.slice(0, maxLength)}...` : text)

/** The questions Agent asks in an AskUserQuestion call, each with its options, as Owner sees them. */
function questionsAskedOf(input: unknown) {
  const { questions } = (input ?? {}) as AskUserQuestionInput
  return (Array.isArray(questions) ? questions : []).flatMap((question) => {
    if (typeof question?.question !== 'string') return []
    const options = (Array.isArray(question.options) ? question.options : []).flatMap((option) =>
      typeof option?.label === 'string' ? [capped(redactSecretText(`${option.label}${typeof option.description === 'string' && option.description ? `: ${option.description}` : ''}`), MAX_ANSWER_LENGTH)] : [],
    )
    return [{ question: capped(redactSecretText(question.question), MAX_ANSWER_LENGTH), options }]
  })
}

/** The answers and notes in an AskUserQuestion result (or input), kept whole, unlike a tool's output. */
function ownerAnswersOf(response: unknown) {
  const { answers = {}, annotations = {} } = (response ?? {}) as { answers?: Record<string, unknown>; annotations?: Record<string, { notes?: unknown } | undefined> }
  return [...new Set([...Object.keys(answers), ...Object.keys(annotations)])].flatMap((question) => {
    const answer = typeof answers[question] === 'string' ? (redactTokens(answers[question]) as string).slice(0, MAX_ANSWER_LENGTH) : ''
    const notes = annotations[question]?.notes
    const note = typeof notes === 'string' && notes.trim() ? (redactTokens(notes.trim()) as string).slice(0, MAX_ANSWER_LENGTH) : undefined
    return answer || note ? [{ question, answer, ...(note ? { notes: note } : {}) }] : []
  })
}

interface AskUserQuestionInput {
  questions?: { question?: unknown; header?: unknown; options?: { label?: unknown; description?: unknown }[] }[]
  answers?: Record<string, unknown>
}

/** Where the staged change stands, and its hand-in: apart from any retrospective (issue #64). */
function stagingLine(state: ProjectState) {
  const staged = state.staged
  if (!staged) return undefined
  const count = `${staged.changes.length} change${staged.changes.length === 1 ? '' : 's'}`
  const handIn = staged.hand_in
  const named = handIn ? handInName(state) : ''
  const stands = !handIn
    ? 'not handed in yet: when Owner is happy with it, /drillmaster:commit-workflow-changes hands it in and asks Owner'
    : handIn.decided === 'approved'
      ? `Owner approved ${named}: apply it (/drillmaster:commit-workflow-changes does)`
      : handIn.decided === 'declined'
        ? `Owner sent ${named} back: stage what Owner asks (/drillmaster:stage-workflow-change)`
        : `${named} waits for Owner (/drillmaster:commit-workflow-changes asks)`
  const moved = staged.base_version !== state.workflow?.version ? ` The workflow changed under it (${staged.base_version} to ${state.workflow?.version}): rebase it.` : ''
  return `A staged change of ${count} to workflow ${staged.base_version} is open, ${stands}. workflow_stage show shows it; Owner sees the workflow after it on the viewer's process page.${moved}`
}

/** What the brief says of the work item the session holds or left (issue #54), after the line on its item. */
function holdingLine(state: ProjectState, item: WorkItemState | undefined, sessionId: string) {
  const takeUp = 'Start or resume one (work_item_start, work_item_resume).'
  if (item && item.status === 'active' && item.held_by === sessionId) {
    return `This session holds it: ${ONE_ITEM_PER_SESSION.toLowerCase().replace(/\.$/, '')}. Deliver it, ask Owner whether to abandon it, or stop work on it (work_item_stop, with why) before taking up another.`
  }
  const left = state.sessions[sessionId]?.left
  const leftItem = left ? state.workItems[left.work_item_id] : undefined
  if (left && leftItem && !item) {
    const name = heldNameOf(leftItem)
    if (left.how === 'stopped') return `You stopped work on ${name} (${leftItem.stopped?.why ?? 'no reason kept'}); it stays open. ${takeUp}`
    return `${name} was taken up in another session; this session holds no work item. ${takeUp}`
  }
  return item ? undefined : ONE_ITEM_PER_SESSION
}

function briefSession(state: ProjectState, item: WorkItemState | undefined, context: HookContext, sessionId: string) {
  const workflow = state.workflow!
  const holding = holdingLine(state, item, sessionId)
  const lines = [
    `Drillmaster runs this project (workflow version ${workflow.version}). Owner's objective: "${workflow.objective.text}".`,
    'Every action you take is recorded in the work traces. Load the /drillmaster:concept skill if any Drillmaster term is unclear.',
    item?.status === 'abandoned'
      ? `Your last work item, ${item.work_item_id} (${item.issue}), was abandoned, as Owner said: it is closed. Start new work with work_item_start, or take up one from an earlier session with work_item_resume.`
      : item?.status === 'delivered'
      ? `Your last work item, ${item.work_item_id} (${item.issue}), is delivered. What Owner asks for on it still counts on it; start new work with work_item_start, or take up one from an earlier session with work_item_resume.`
      : item
        ? `You are on work item ${item.work_item_id} (${item.issue}), at ${item.stage === null ? 'no work stage yet' : `work step ${item.stage}.${item.step}`}.`
        : "Start every work item with the work_item_start tool, with its ticket's key (create the ticket first, or ask Owner for its key), or take up one from an earlier session with work_item_resume, and report to Drillmaster as you go. The /drillmaster:work skill shows how.",
    ...(holding ? [holding] : []),
  ]
  if (item?.pending_gate) {
    lines.push(`The ${item.pending_gate.gate} gate of work step ${item.pending_gate.stage}.${item.pending_gate.step} is pending.`)
  }
  const ownerQuestions = pendingOwnerQuestions(state)
  if (ownerQuestions.length) {
    const ofStaging = ownerQuestions.filter((question) => question.kind === 'staged_change' || question.kind === 'staged_edit').length
    const shows =
      ofStaging === ownerQuestions.length
        ? 'workflow_stage show shows what Owner decides on'
        : `work_item_status shows what Owner decides on${ofStaging ? ' (for a hand-in, or your question to stage a change, workflow_stage show)' : ''}`
    lines.push(`${ownerQuestions.length} decision${ownerQuestions.length > 1 ? 's wait' : ' waits'} for Owner (${ownerQuestions.map((question) => question.header.toLowerCase()).join(', ')}); ${shows}.`)
  }
  lines.push(OWNER_DECIDES)
  const staging = stagingLine(state)
  if (staging) lines.push(staging)
  if (context.repositoryProblem) {
    lines.push(`The Drillmaster repository could not be updated (${context.repositoryProblem}). Drillmaster keeps every event and tries again at the next stage end; tell Owner.`)
  }
  for (const note of context.storeNotes ?? []) lines.push(`${note} Tell Owner.`)
  if (context.retrospectiveDue) {
    lines.push(`A workflow retrospective is due: ${context.retrospectiveDue}. Suggest it to Owner (/drillmaster:retrospective); Owner decides when.`)
  }
  if (workflow.stages.length === 0) {
    lines.push('The workflow has no work stages yet: do your best, and Owner will step in where needed. The workflow grows from that.')
  }
  if (context.pinNotice) lines.push(`${context.pinNotice} Tell Owner.`)
  return { ...(context.pinNotice ? { systemMessage: context.pinNotice } : {}), hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: lines.join('\n') } }
}
