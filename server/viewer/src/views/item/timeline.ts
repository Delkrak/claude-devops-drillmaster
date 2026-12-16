import type { ItemLabelRecord, WorkItemArtifact, WorkItemTimelineEvent } from '../../types.js'

export type TimelineCategory = 'traces' | 'reports' | 'conversation' | 'lifecycle' | 'reviews'

export type TimelineProducer = 'drillmaster' | 'agent' | 'owner' | 'hooks'

export const TIMELINE_PRODUCERS: readonly { id: TimelineProducer; label: string }[] = [
  { id: 'drillmaster', label: 'Drillmaster' },
  { id: 'agent', label: 'Agent' },
  { id: 'owner', label: 'Owner' },
  { id: 'hooks', label: 'hooks' },
]

export const TIMELINE_CATEGORIES: readonly { id: TimelineCategory; label: string }[] = [
  { id: 'traces', label: 'tool traces' },
  { id: 'reports', label: 'reports & gates' },
  { id: 'conversation', label: 'conversation' },
  { id: 'lifecycle', label: 'lifecycle & labels' },
  { id: 'reviews', label: 'post-mortem & judges' },
]

export type TimelineBlock =
  | { kind: 'markdown'; label: string; text: string; tone?: 'sand' }
  | { kind: 'code'; label: string; text: string; note?: string }
  | { kind: 'kv'; label: string; items: { key: string; value: string; tone?: 'sand' }[] }
  | { kind: 'list'; label: string; items: { heading?: string; text: string; tone?: 'sand' }[] }
  | { kind: 'artifacts'; label: string; artifacts: WorkItemArtifact[] }
  | { kind: 'qa'; label: string; items: { question: string; options?: string[]; answer?: string; notes?: string }[] }

export interface FieldTokenBreakdown {
  label: string
  tokens: number
  chars: number
}

export interface TimelineEntry {
  id: string
  at: string
  type: string
  category: TimelineCategory
  producer: TimelineProducer
  badge: string
  /** 'sand' only when something was refused, sent back, failed, or waits on / came from Owner rejection. */
  tone: 'neutral' | 'sand'
  stepRef: string | null
  stepName: string | null
  summary: string
  tokens: number
  chars: number
  cumulativeTokens: number
  fieldTokens: FieldTokenBreakdown[]
  blocks: TimelineBlock[]
  searchText: string
  raw: Record<string, unknown>
}

export interface TimelineSummary {
  entries: TimelineEntry[]
  totalTokens: number
  totalChars: number
  maxTokens: number
  byCategory: Record<TimelineCategory, { count: number; tokens: number }>
  byProducer: Record<TimelineProducer, { count: number; tokens: number }>
}

/** Standard BPE approximation (~4 characters per token for mixed English prose, code, and JSON). */
export const CHARS_PER_TOKEN = 4

/** Envelope bookkeeping fields excluded when measuring the gathered information payload of an event. */
const ENVELOPE_KEYS = new Set([
  'id',
  'at',
  'workflow_version',
  'drillmaster_version',
  'writer',
  'work_item_id',
  'session_id',
  'owner_session_id',
  'step_guid',
  'tool_use_id',
])

export function estimateTokensFromChars(chars: number): number {
  if (chars <= 0) return 0
  return Math.max(1, Math.ceil(chars / CHARS_PER_TOKEN))
}

export function estimateTextTokens(text: string): number {
  return estimateTokensFromChars(text.length)
}

export function estimateValueChars(value: unknown): number {
  if (value === null || value === undefined) return 0
  if (typeof value === 'string') return value.length
  return JSON.stringify(value).length
}

/** Measures the gathered payload of an event, excluding envelope metadata. */
export function measureEventPayload(event: Record<string, unknown>): { chars: number; tokens: number } {
  const payload: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(event)) {
    if (ENVELOPE_KEYS.has(key) || value === undefined) continue
    payload[key] = value
  }
  const chars = JSON.stringify(payload).length
  return { chars, tokens: estimateTokensFromChars(chars) }
}

export function formatTokens(tokens: number): string {
  if (tokens <= 0) return '0 tok'
  if (tokens < 1000) return `~${tokens} tok`
  if (tokens < 100_000) return `~${(tokens / 1000).toFixed(1)}k tok`
  return `~${Math.round(tokens / 1000)}k tok`
}

export function formatExactTokens(tokens: number): string {
  if (tokens <= 0) return '0 tok'
  return `~${tokens.toLocaleString('en-US')} tok`
}

const SHORT_SUMMARY_LEN = 120
const oneLine = (text: string, max = SHORT_SUMMARY_LEN): string => {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean
}

const stripMcpPrefix = (tool: string): string => tool.replace(/^mcp__.*?__/, '')

function prettyJsonOrText(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return raw
  try {
    return JSON.stringify(JSON.parse(trimmed), null, 2)
  } catch {
    return raw
  }
}

function summarizeToolInput(input: string | undefined): string {
  if (!input) return ''
  try {
    const parsed = JSON.parse(input) as Record<string, unknown>
    if (typeof parsed.command === 'string') return oneLine(parsed.command)
    if (typeof parsed.file_path === 'string') return oneLine(parsed.file_path)
    if (typeof parsed.pattern === 'string') return oneLine(parsed.pattern)
    if (typeof parsed.kind === 'string' && typeof parsed.text === 'string') return oneLine(`${parsed.kind}: ${parsed.text}`)
    if (typeof parsed.step === 'string') return `step ${parsed.step.replace(/^step\s+/, '')}`
    if (typeof parsed.key === 'string') return typeof parsed.title === 'string' ? oneLine(`${parsed.key}: ${parsed.title}`) : parsed.key
    if (typeof parsed.issue === 'string') return typeof parsed.description === 'string' ? oneLine(`${parsed.issue} — ${parsed.description}`) : parsed.issue
    if (typeof parsed.title === 'string') return oneLine(parsed.title)
    if (typeof parsed.query === 'string') return oneLine(parsed.query)
    if (typeof parsed.url === 'string') return oneLine(parsed.url)
  } catch {
    // fall through
  }
  return oneLine(input)
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : []
}

function asArtifacts(value: unknown): WorkItemArtifact[] {
  return asArray<WorkItemArtifact>(value).filter((item) => item && typeof item.name === 'string')
}

function fieldBreakdownOf(fields: readonly [string, unknown][]): FieldTokenBreakdown[] {
  const result: FieldTokenBreakdown[] = []
  for (const [label, value] of fields) {
    const chars = estimateValueChars(value)
    if (chars > 0) result.push({ label, chars, tokens: estimateTokensFromChars(chars) })
  }
  return result
}

function formatPosition(pos: unknown): string | null {
  if (!pos || typeof pos !== 'object') return null
  const { stage, step } = pos as { stage?: number | null; step?: number | null }
  if (typeof stage === 'number' && typeof step === 'number') return `${stage}.${step}`
  return null
}

function formatFeedbackItems(raw: unknown): { heading?: string; text: string }[] {
  return asArray<unknown>(raw).map((entry) => {
    if (typeof entry === 'string') return { text: entry }
    if (entry && typeof entry === 'object') {
      const obj = entry as { text?: string; refs?: { ref?: string }[] }
      const refs = asArray<{ ref?: string }>(obj.refs)
        .map((r) => r.ref)
        .filter((r): r is string => Boolean(r))
      return {
        heading: refs.length > 0 ? refs.join(', ') : undefined,
        text: obj.text ?? JSON.stringify(entry),
      }
    }
    return { text: String(entry) }
  })
}

function describeEvent(event: WorkItemTimelineEvent): {
  category: TimelineCategory
  badge: string
  tone: 'neutral' | 'sand'
  summary: string
  fieldTokens: FieldTokenBreakdown[]
  blocks: TimelineBlock[]
} {
  const blocks: TimelineBlock[] = []

  switch (event.type) {
    case 'work_trace': {
      const hook = asString(event.hook) ?? 'trace'
      const tool = asString(event.tool) ? stripMcpPrefix(asString(event.tool)!) : null
      const input = asString(event.input)
      const output = asString(event.output)
      const prompt = asString(event.prompt)
      const agentMessage = asString(event.agent_message)
      const asked = asArray<{ question: string; options?: string[] }>(event.asked)
      const answers = asArray<{ question: string; answer: string; notes?: string }>(event.answers)
      const agentAnswers = asArray<{ question: string; answer: string; notes?: string }>(event.agent_answers)
      const captures = asArray<{ name: string; lines?: string[]; fields?: Record<string, string>[] }>(event.captures)
      const captureNothing = asArray<string>(event.capture_found_nothing)
      const failed = event.error === true || hook === 'PostToolUseFailure'
      const exitCode = typeof event.exit_code === 'number' ? event.exit_code : null

      const isConversation = Boolean(prompt || agentMessage || asked.length > 0 || answers.length > 0 || agentAnswers.length > 0)
      const category: TimelineCategory = isConversation ? 'conversation' : 'traces'

      let badge = hook.toLowerCase()
      if (prompt) badge = 'owner prompt'
      else if (agentMessage) badge = 'agent message'
      else if (answers.length > 0) badge = 'owner answered'
      else if (agentAnswers.length > 0) badge = 'agent answered'
      else if (asked.length > 0) badge = 'agent asked'
      else if (hook === 'PreToolUse') badge = 'tool start'
      else if (hook === 'PostToolUse') badge = failed ? 'tool error' : 'tool call'
      else if (hook === 'PostToolUseFailure') badge = 'tool failed'
      else if (hook === 'SessionStart') badge = 'session start'
      else if (hook === 'Stop') badge = 'turn stop'

      let summary = ''
      if (prompt) {
        summary = oneLine(prompt)
      } else if (agentMessage) {
        summary = oneLine(agentMessage)
      } else if (answers.length > 0) {
        summary = oneLine(answers.map((a) => `${a.question} → ${a.answer}`).join(' · '))
      } else if (agentAnswers.length > 0) {
        summary = oneLine(agentAnswers.map((a) => `${a.question} → ${a.answer}`).join(' · '))
      } else if (asked.length > 0) {
        summary = oneLine(asked.map((q) => q.question).join(' · '))
      } else if (tool) {
        const argSummary = summarizeToolInput(input)
        summary = argSummary ? `${tool} · ${argSummary}` : tool
      } else {
        summary = hook
      }

      const meta: { key: string; value: string; tone?: 'sand' }[] = [{ key: 'hook', value: hook }]
      if (tool) meta.push({ key: 'tool', value: tool })
      if (exitCode !== null) meta.push({ key: 'exit code', value: String(exitCode), tone: exitCode !== 0 ? 'sand' : undefined })
      if (failed) meta.push({ key: 'status', value: 'failed', tone: 'sand' })
      if (captureNothing.length > 0) meta.push({ key: 'empty captures', value: captureNothing.join(', ') })
      blocks.push({ kind: 'kv', label: 'trace', items: meta })

      if (prompt) blocks.push({ kind: 'markdown', label: 'Owner prompt', text: prompt })
      if (agentMessage) blocks.push({ kind: 'markdown', label: 'Agent message', text: agentMessage })
      if (asked.length > 0) blocks.push({ kind: 'qa', label: 'questions asked', items: asked })
      if (answers.length > 0) blocks.push({ kind: 'qa', label: 'Owner answers', items: answers })
      if (agentAnswers.length > 0) blocks.push({ kind: 'qa', label: 'Agent-filled answers', items: agentAnswers })
      if (input) blocks.push({ kind: 'code', label: 'tool input', text: prettyJsonOrText(input) })
      for (const capture of captures) {
        const lines = asArray<string>(capture.lines)
        blocks.push({
          kind: 'code',
          label: `captured · ${capture.name}`,
          text: lines.length > 0 ? lines.join('\n') : JSON.stringify(capture.fields ?? [], null, 2),
        })
      }
      if (output) {
        blocks.push({
          kind: 'code',
          label: 'tool output',
          text: output,
          note: event.output_may_be_shortened === true ? 'output was shortened when captured' : undefined,
        })
      }

      const fieldTokens = fieldBreakdownOf([
        ['prompt', prompt],
        ['agent message', agentMessage],
        ['questions', asked.length ? asked : undefined],
        ['answers', answers.length ? answers : undefined],
        ['agent answers', agentAnswers.length ? agentAnswers : undefined],
        ['input', input],
        ['captures', captures.length ? captures : undefined],
        ['output', output],
      ])

      return { category, badge, tone: failed ? 'sand' : 'neutral', summary, fieldTokens, blocks }
    }

    case 'work_reported': {
      const kind = asString(event.kind) ?? 'report'
      const text = asString(event.text) ?? ''
      const artifacts = asArtifacts(event.artifacts)
      const chosen = asString(event.chosen)
      const by = asString(event.by)
      const why = asString(event.why)
      const asked = asString(event.asked)
      const answer = asString(event.answer)

      blocks.push({ kind: 'markdown', label: kind.replace(/_/g, ' '), text })
      const extra: { key: string; value: string }[] = []
      if (chosen) extra.push({ key: 'chosen', value: chosen })
      if (by) extra.push({ key: 'by', value: by })
      if (asked) extra.push({ key: 'asked', value: asked })
      if (answer) extra.push({ key: 'answer', value: answer })
      if (extra.length > 0) blocks.push({ kind: 'kv', label: 'details', items: extra })
      if (why) blocks.push({ kind: 'markdown', label: 'why', text: why })
      if (artifacts.length > 0) blocks.push({ kind: 'artifacts', label: 'artifacts', artifacts })

      return {
        category: 'reports',
        badge: `report · ${kind.replace(/_/g, ' ')}`,
        tone: kind === 'impediment' || kind === 'added_step' ? 'sand' : 'neutral',
        summary: oneLine(text || kind),
        fieldTokens: fieldBreakdownOf([
          ['text', text],
          ['why', why],
          ['artifacts', artifacts.length ? artifacts : undefined],
        ]),
        blocks,
      }
    }

    case 'gate_submitted': {
      const gate = asString(event.gate) ?? 'self'
      const text = asString(event.text) ?? ''
      const selfCheck = asArray<{ rule: string; accepted: boolean; evidence: string }>(event.self_check)
      const artifacts = asArtifacts(event.artifacts)
      const captureTraces = asArray<string>(event.capture_traces)

      blocks.push({ kind: 'markdown', label: `Agent hand-in (${gate} gate)`, text })
      if (selfCheck.length > 0) {
        blocks.push({
          kind: 'list',
          label: `self-check · ${selfCheck.length}`,
          items: selfCheck.map((check) => ({
            heading: `${check.accepted ? '✓' : '✗'} ${check.rule}`,
            text: check.evidence,
            tone: check.accepted ? undefined : 'sand',
          })),
        })
      }
      if (captureTraces.length > 0) {
        blocks.push({ kind: 'kv', label: 'evidence traces', items: [{ key: 'capture traces', value: captureTraces.join(', ') }] })
      }
      if (artifacts.length > 0) blocks.push({ kind: 'artifacts', label: 'handed-in artifacts', artifacts })

      return {
        category: 'reports',
        badge: `gate hand-in · ${gate}`,
        tone: 'neutral',
        summary: oneLine(text || `${gate} gate submitted`),
        fieldTokens: fieldBreakdownOf([
          ['hand-in text', text],
          ['self-check', selfCheck.length ? selfCheck : undefined],
          ['artifacts', artifacts.length ? artifacts : undefined],
        ]),
        blocks,
      }
    }

    case 'gate_verdict': {
      const accepted = event.accepted === true
      const by = asString(event.by) ?? 'agent'
      const via = asString(event.via)
      const why = asString(event.why) ?? ''
      const rule = asString(event.rule)
      const nextPos = formatPosition(event.next)

      const meta: { key: string; value: string; tone?: 'sand' }[] = [
        { key: 'verdict', value: accepted ? 'passed' : 'sent back', tone: accepted ? undefined : 'sand' },
        { key: 'by', value: by },
      ]
      if (via) meta.push({ key: 'via', value: via })
      if (rule) meta.push({ key: 'rule', value: rule, tone: accepted ? undefined : 'sand' })
      if (nextPos) meta.push({ key: 'next step', value: nextPos })
      if (event.done === true) meta.push({ key: 'gates', value: 'all done' })
      blocks.push({ kind: 'kv', label: 'verdict', items: meta })
      if (why) blocks.push({ kind: 'markdown', label: 'reason', text: why, tone: accepted ? undefined : 'sand' })

      return {
        category: 'reports',
        badge: accepted ? `passed · ${by}` : `sent back · ${by}`,
        tone: accepted ? 'neutral' : 'sand',
        summary: oneLine(why || (accepted ? `Accepted by ${by}` : `Sent back by ${by}`)),
        fieldTokens: fieldBreakdownOf([['why', why]]),
        blocks,
      }
    }

    case 'review_failed': {
      const error = asString(event.error) ?? 'Review failed'
      blocks.push({ kind: 'markdown', label: 'review error', text: error, tone: 'sand' })
      return {
        category: 'reports',
        badge: 'review failed',
        tone: 'sand',
        summary: oneLine(error),
        fieldTokens: fieldBreakdownOf([['error', error]]),
        blocks,
      }
    }

    case 'step_skip_requested': {
      const decidedBy = asString(event.decided_by) ?? 'drillmaster'
      const why = asString(event.why) ?? ''
      blocks.push({ kind: 'kv', label: 'skip request', items: [{ key: 'decided by', value: decidedBy }] })
      if (why) blocks.push({ kind: 'markdown', label: 'reason', text: why })
      return {
        category: 'reports',
        badge: 'skip requested',
        tone: 'neutral',
        summary: oneLine(why || `Skip requested (${decidedBy})`),
        fieldTokens: fieldBreakdownOf([['why', why]]),
        blocks,
      }
    }

    case 'step_skip_decided': {
      const accepted = event.accepted === true
      const by = asString(event.by) ?? 'condition'
      const why = asString(event.why) ?? ''
      const nextPos = formatPosition(event.next)
      const meta: { key: string; value: string; tone?: 'sand' }[] = [
        { key: 'decision', value: accepted ? 'skipped' : 'skip refused', tone: accepted ? undefined : 'sand' },
        { key: 'by', value: by },
      ]
      if (nextPos) meta.push({ key: 'next step', value: nextPos })
      blocks.push({ kind: 'kv', label: 'skip decision', items: meta })
      if (why) blocks.push({ kind: 'markdown', label: 'reason', text: why })
      return {
        category: 'reports',
        badge: accepted ? `skipped · ${by}` : `skip refused · ${by}`,
        tone: accepted ? 'neutral' : 'sand',
        summary: oneLine(why || (accepted ? `Skipped (${by})` : `Skip refused (${by})`)),
        fieldTokens: fieldBreakdownOf([['why', why]]),
        blocks,
      }
    }

    case 'work_item_started': {
      const issue = asString(event.issue) ?? ''
      const description = asString(event.description) ?? ''
      const meta: { key: string; value: string }[] = []
      if (issue) meta.push({ key: 'issue', value: issue })
      if (asString(event.workflow_version)) meta.push({ key: 'workflow', value: `v${asString(event.workflow_version)}` })
      blocks.push({ kind: 'kv', label: 'started', items: meta })
      if (description) blocks.push({ kind: 'markdown', label: 'description', text: description })
      return {
        category: 'lifecycle',
        badge: 'started',
        tone: 'neutral',
        summary: oneLine(description ? `${issue} — ${description}` : issue || 'Work item started'),
        fieldTokens: fieldBreakdownOf([
          ['issue', issue],
          ['description', description],
        ]),
        blocks,
      }
    }

    case 'work_item_resumed': {
      const stageGuids = asArray<string>(event.stage_guids)
      const tookOverFrom = asString(event.took_over_from)
      const items: { key: string; value: string; tone?: 'sand' }[] = [
        { key: 'scope', value: stageGuids.length > 0 ? `${stageGuids.length} stages` : 'all remaining stages' },
      ]
      if (tookOverFrom) items.push({ key: 'took over from', value: tookOverFrom, tone: 'sand' })
      blocks.push({ kind: 'kv', label: 'resumed', items })
      return {
        category: 'lifecycle',
        badge: tookOverFrom ? 'taken over' : 'resumed',
        tone: tookOverFrom ? 'sand' : 'neutral',
        summary: tookOverFrom ? `Taken over from session ${tookOverFrom.slice(0, 8)}…` : 'Later session took up this work item',
        fieldTokens: [],
        blocks,
      }
    }

    case 'work_item_stopped': {
      const why = asString(event.why) ?? ''
      const implicit = asString(event.implicit)
      if (implicit) blocks.push({ kind: 'kv', label: 'stop', items: [{ key: 'implicit', value: implicit, tone: 'sand' }] })
      if (why) blocks.push({ kind: 'markdown', label: 'why stopped', text: why, tone: implicit ? 'sand' : undefined })
      return {
        category: 'lifecycle',
        badge: implicit ? 'left without stop' : 'stopped',
        tone: implicit ? 'sand' : 'neutral',
        summary: oneLine(why || (implicit ? 'Session switched to another item without stopping' : 'Work item stopped')),
        fieldTokens: fieldBreakdownOf([['why', why]]),
        blocks,
      }
    }

    case 'take_up_refused': {
      const tool = asString(event.tool) ?? 'take up'
      const held = event.held as { work_item_id?: string; key?: string | null } | undefined
      const heldLabel = held?.key ?? held?.work_item_id ?? 'another work item'
      blocks.push({
        kind: 'kv',
        label: 'refused',
        items: [
          { key: 'tool', value: tool },
          { key: 'held item', value: heldLabel, tone: 'sand' },
        ],
      })
      return {
        category: 'lifecycle',
        badge: 'take-up refused',
        tone: 'sand',
        summary: oneLine(`${tool} refused: session already holds ${heldLabel}`),
        fieldTokens: [],
        blocks,
      }
    }

    case 'work_item_edited': {
      const changes = (event.changes ?? {}) as Record<string, { from?: string | null; to?: string }>
      const why = asString(event.why)
      const items = Object.entries(changes).map(([field, diff]) => ({
        heading: field,
        text: `${diff.from ?? '(none)'} → ${diff.to ?? '(none)'}`,
      }))
      if (items.length > 0) blocks.push({ kind: 'list', label: 'changes', items })
      if (why) blocks.push({ kind: 'markdown', label: 'why', text: why })
      return {
        category: 'lifecycle',
        badge: 'edited',
        tone: 'neutral',
        summary: oneLine(`Updated ${Object.keys(changes).join(', ')}${why ? ` — ${why}` : ''}`),
        fieldTokens: fieldBreakdownOf([
          ['changes', changes],
          ['why', why],
        ]),
        blocks,
      }
    }

    case 'work_item_updated': {
      const from = asString(event.from_version) ?? '?'
      const to = asString(event.to_version) ?? '?'
      const kept = asArray<string>(event.kept)
      const resumesAt = formatPosition(event.resumes_at)
      const meta: { key: string; value: string }[] = [
        { key: 'workflow', value: `v${from} → v${to}` },
        { key: 'kept steps', value: String(kept.length) },
      ]
      if (resumesAt) meta.push({ key: 'resumes at', value: resumesAt })
      blocks.push({ kind: 'kv', label: 'workflow update', items: meta })
      return {
        category: 'lifecycle',
        badge: 'workflow updated',
        tone: 'neutral',
        summary: `Moved workflow v${from} → v${to} (${kept.length} steps kept)`,
        fieldTokens: fieldBreakdownOf([['kept', kept.length ? kept : undefined]]),
        blocks,
      }
    }

    case 'session_bound': {
      const sid = asString(event.session_id) ?? ''
      blocks.push({ kind: 'kv', label: 'session', items: [{ key: 'session id', value: sid || 'bound' }] })
      return {
        category: 'lifecycle',
        badge: 'session bound',
        tone: 'neutral',
        summary: sid ? `Bound session ${sid.slice(0, 8)}…` : 'Session bound to work item',
        fieldTokens: [],
        blocks,
      }
    }

    case 'labels_reported': {
      const labels = asArray<{ name: string; value: boolean }>(event.labels)
      const text = labels.map((l) => `${l.name}=${l.value}`).join(', ')
      blocks.push({ kind: 'kv', label: 'labels reported', items: labels.map((l) => ({ key: l.name, value: String(l.value) })) })
      return {
        category: 'lifecycle',
        badge: 'labels reported',
        tone: 'neutral',
        summary: oneLine(text || 'Labels reported'),
        fieldTokens: fieldBreakdownOf([['labels', labels]]),
        blocks,
      }
    }

    case 'labels_checked': {
      const labels = asArray<{ name: string; value: boolean }>(event.labels)
      const accepted = event.accepted === true
      const why = asString(event.why) ?? ''
      const error = asString(event.error)
      const labelStr = labels.map((l) => `${l.name}=${l.value}`).join(', ')
      blocks.push({
        kind: 'kv',
        label: 'label check',
        items: [
          { key: 'result', value: error ? 'check failed' : accepted ? 'agreed' : 'disagreed', tone: accepted && !error ? undefined : 'sand' },
          { key: 'labels', value: labelStr || '(none)' },
        ],
      })
      if (why) blocks.push({ kind: 'markdown', label: 'why', text: why, tone: accepted ? undefined : 'sand' })
      if (error && error !== why) blocks.push({ kind: 'markdown', label: 'error', text: error, tone: 'sand' })
      return {
        category: 'lifecycle',
        badge: error ? 'label check failed' : accepted ? 'labels agreed' : 'labels disagreed',
        tone: accepted && !error ? 'neutral' : 'sand',
        summary: oneLine(why || labelStr || 'Labels checked'),
        fieldTokens: fieldBreakdownOf([
          ['labels', labels],
          ['why', why],
        ]),
        blocks,
      }
    }

    case 'labels_needed': {
      const labels = asArray<{ name: string }>(event.labels)
      const neededBy = event.needed_by as { kind?: string; name?: string } | undefined
      const names = labels.map((l) => l.name).join(', ')
      const target = neededBy?.name ? `${neededBy.kind ?? 'step'} "${neededBy.name}"` : 'workflow condition'
      blocks.push({
        kind: 'kv',
        label: 'labels needed',
        items: [
          { key: 'missing labels', value: names, tone: 'sand' },
          { key: 'needed by', value: target },
        ],
      })
      return {
        category: 'lifecycle',
        badge: 'labels needed',
        tone: 'sand',
        summary: oneLine(`Refused: missing ${names} (needed by ${target})`),
        fieldTokens: fieldBreakdownOf([['labels', labels]]),
        blocks,
      }
    }

    case 'input_set': {
      const name = asString(event.name) ?? ''
      const value = asString(event.value) ?? ''
      const explanation = asString(event.explanation)
      const by = asString(event.by) ?? 'agent'
      blocks.push({
        kind: 'kv',
        label: 'input',
        items: [
          { key: name || 'input', value },
          { key: 'by', value: by },
        ],
      })
      if (explanation) blocks.push({ kind: 'markdown', label: 'explanation', text: explanation })
      return {
        category: 'lifecycle',
        badge: 'input set',
        tone: 'neutral',
        summary: oneLine(`${name} = ${value}${explanation ? ` — ${explanation}` : ''}`),
        fieldTokens: fieldBreakdownOf([['explanation', explanation]]),
        blocks,
      }
    }

    case 'work_item_delivered': {
      const summaryText = asString(event.summary) ?? ''
      const pr = asString(event.pr)
      const artifacts = asArtifacts(event.artifacts)
      if (pr) blocks.push({ kind: 'kv', label: 'delivery', items: [{ key: 'PR', value: pr }] })
      if (summaryText) blocks.push({ kind: 'markdown', label: 'delivery summary', text: summaryText })
      if (artifacts.length > 0) blocks.push({ kind: 'artifacts', label: 'delivery artifacts', artifacts })
      return {
        category: 'lifecycle',
        badge: 'delivered',
        tone: 'neutral',
        summary: oneLine(summaryText || (pr ? `Delivered (${pr})` : 'Work item delivered')),
        fieldTokens: fieldBreakdownOf([
          ['summary', summaryText],
          ['artifacts', artifacts.length ? artifacts : undefined],
        ]),
        blocks,
      }
    }

    case 'work_item_abandoned': {
      const why = asString(event.why) ?? ''
      const quote = asString(event.quote)
      if (why) blocks.push({ kind: 'markdown', label: 'why abandoned', text: why, tone: 'sand' })
      if (quote) blocks.push({ kind: 'markdown', label: "Owner's words", text: `“${quote}”`, tone: 'sand' })
      return {
        category: 'lifecycle',
        badge: 'abandoned',
        tone: 'sand',
        summary: oneLine(why || quote || 'Work item abandoned'),
        fieldTokens: fieldBreakdownOf([
          ['why', why],
          ['quote', quote],
        ]),
        blocks,
      }
    }

    case 'post_mortem_written': {
      const author = asString(event.author) ?? 'agent'
      const keep = formatFeedbackItems(event.keep)
      const change = formatFeedbackItems(event.change)
      const reflections = asArray<{ version?: string; measure?: string; text?: string }>(event.experiment_reflections)
      const measured = asArray<{ measure: string; occurrences: { step_guid: string | null; why: string }[] }>(event.measured)

      if (keep.length > 0) blocks.push({ kind: 'list', label: `${author}: keep (${keep.length})`, items: keep })
      if (change.length > 0) {
        blocks.push({
          kind: 'list',
          label: `${author}: change (${change.length})`,
          items: change.map((item) => ({ ...item, tone: 'sand' as const })),
        })
      }
      if (reflections.length > 0) {
        blocks.push({
          kind: 'list',
          label: `experiment reflections (${reflections.length})`,
          items: reflections.map((r) => ({ heading: [r.version && `v${r.version}`, r.measure].filter(Boolean).join(' · ') || undefined, text: r.text ?? JSON.stringify(r) })),
        })
      }
      if (measured.length > 0) {
        const occItems = measured.flatMap((m) =>
          m.occurrences.length > 0
            ? m.occurrences.map((o) => ({ heading: m.measure, text: o.why, tone: 'sand' as const }))
            : [{ heading: m.measure, text: '0 occurrences' }],
        )
        blocks.push({ kind: 'list', label: 'measures judged', items: occItems })
      }

      const parts = [keep.length && `${keep.length} keep`, change.length && `${change.length} change`, measured.length && `${measured.length} measures`].filter(Boolean)
      return {
        category: 'reviews',
        badge: `post-mortem · ${author}`,
        tone: 'neutral',
        summary: parts.length > 0 ? `${author === 'drillmaster' ? 'Drillmaster' : 'Agent'} post-mortem: ${parts.join(', ')}` : `${author} post-mortem`,
        fieldTokens: fieldBreakdownOf([
          ['keep', keep.length ? event.keep : undefined],
          ['change', change.length ? event.change : undefined],
          ['reflections', reflections.length ? reflections : undefined],
          ['measured', measured.length ? measured : undefined],
        ]),
        blocks,
      }
    }

    case 'owner_inputs_judged': {
      const inputs = asArray<{ event: string; friction: boolean; why: string }>(event.inputs)
      const frictionCount = inputs.filter((i) => i.friction).length
      blocks.push({
        kind: 'list',
        label: `judged inputs · ${inputs.length}`,
        items: inputs.map((item) => ({
          heading: `${item.friction ? 'friction' : 'not friction'} · ${item.event}`,
          text: item.why,
          tone: item.friction ? 'sand' : undefined,
        })),
      })
      return {
        category: 'reviews',
        badge: 'inputs judged',
        tone: frictionCount > 0 ? 'sand' : 'neutral',
        summary: `${inputs.length} Owner ${inputs.length === 1 ? 'input' : 'inputs'} judged (${frictionCount} friction)`,
        fieldTokens: fieldBreakdownOf([['inputs', inputs]]),
        blocks,
      }
    }

    case 'friction_placed': {
      const inputs = asArray<{ event: string; step_guid: string | null; why: string }>(event.inputs)
      blocks.push({
        kind: 'list',
        label: `friction placed · ${inputs.length}`,
        items: inputs.map((item) => ({
          heading: item.step_guid ? `placed at step · ${item.event}` : `no step covers it · ${item.event}`,
          text: item.why,
          tone: 'sand',
        })),
      })
      return {
        category: 'reviews',
        badge: 'friction placed',
        tone: inputs.length > 0 ? 'sand' : 'neutral',
        summary: oneLine(inputs[0]?.why ?? `${inputs.length} friction ${inputs.length === 1 ? 'input' : 'inputs'} placed`),
        fieldTokens: fieldBreakdownOf([['inputs', inputs]]),
        blocks,
      }
    }

    case 'late_measures_judged': {
      const measured = asArray<{ measure: string; occurrences: { why: string }[] }>(event.measured)
      const occCount = measured.reduce((sum, m) => sum + m.occurrences.length, 0)
      blocks.push({
        kind: 'list',
        label: 'late measures judged',
        items: measured.flatMap((m) =>
          m.occurrences.length > 0
            ? m.occurrences.map((o) => ({ heading: m.measure, text: o.why, tone: 'sand' as const }))
            : [{ heading: m.measure, text: '0 occurrences' }],
        ),
      })
      return {
        category: 'reviews',
        badge: 'late measures',
        tone: occCount > 0 ? 'sand' : 'neutral',
        summary: `${measured.length} ${measured.length === 1 ? 'measure' : 'measures'} judged after delivery (${occCount} ${occCount === 1 ? 'occurrence' : 'occurrences'})`,
        fieldTokens: fieldBreakdownOf([['measured', measured]]),
        blocks,
      }
    }

    case 'owner_commented': {
      const question = asString(event.question) ?? ''
      const comment = asString(event.comment) ?? ''
      if (question) blocks.push({ kind: 'kv', label: 'question', items: [{ key: 'key', value: question }] })
      if (comment) blocks.push({ kind: 'markdown', label: 'Owner comment', text: comment })
      return {
        category: 'conversation',
        badge: 'owner comment',
        tone: 'neutral',
        summary: oneLine(comment || question || 'Owner commented'),
        fieldTokens: fieldBreakdownOf([['comment', comment]]),
        blocks,
      }
    }

    default: {
      blocks.push({ kind: 'code', label: 'event data', text: JSON.stringify(event, null, 2) })
      return {
        category: 'lifecycle',
        badge: event.type.replace(/_/g, ' '),
        tone: 'neutral',
        summary: event.type.replace(/_/g, ' '),
        fieldTokens: [],
        blocks,
      }
    }
  }
}

/** Classifies who generated a timeline event: Drillmaster, Agent, Owner, or raw Claude Code hooks. */
export function producerOfEvent(event: WorkItemTimelineEvent): TimelineProducer {
  switch (event.type) {
    case 'gate_verdict':
    case 'step_skip_decided':
      return event.by === 'owner' ? 'owner' : event.by === 'agent' ? 'agent' : 'drillmaster'
    case 'post_mortem_written':
      return event.author === 'drillmaster' ? 'drillmaster' : 'agent'
    case 'input_set':
      return event.by === 'owner' ? 'owner' : event.by === 'drillmaster' ? 'drillmaster' : 'agent'
    case 'review_failed':
    case 'labels_checked':
    case 'labels_needed':
    case 'take_up_refused':
    case 'owner_inputs_judged':
    case 'friction_placed':
    case 'late_measures_judged':
    case 'work_item_updated':
      return 'drillmaster'
    case 'work_item_stopped':
      return asString(event.implicit) ? 'drillmaster' : 'agent'
    case 'owner_commented':
    case 'work_item_abandoned':
      return 'owner'
    case 'session_bound':
      return 'hooks'
    case 'work_trace': {
      const hasOwnerWords = Boolean(asString(event.prompt) || asArray(event.answers).length > 0)
      if (hasOwnerWords) return 'owner'
      const hasAgentWords = Boolean(asString(event.agent_message) || asArray(event.asked).length > 0 || asArray(event.agent_answers).length > 0)
      if (hasAgentWords) return 'agent'
      return 'hooks'
    }
    default:
      return 'agent'
  }
}

export function producerLabel(producer: TimelineProducer): string {
  return TIMELINE_PRODUCERS.find((p) => p.id === producer)?.label ?? producer
}

function startLabelRecordToEvent(record: ItemLabelRecord, index: number): WorkItemTimelineEvent {
  if (record.type === 'labels_checked') {
    return {
      id: `start-label-checked-${index}-${record.at}`,
      at: record.at,
      type: 'labels_checked',
      stage: null,
      step: null,
      labels: record.labels,
      accepted: record.accepted,
      why: record.why,
      ...(record.error ? { error: record.error } : {}),
    }
  }
  return {
    id: `start-label-needed-${index}-${record.at}`,
    at: record.at,
    type: 'labels_needed',
    stage: null,
    step: null,
    labels: record.labels,
    needed_by: record.needed_by,
  }
}

/**
 * Builds the chronological timeline of all gathered information for a work item, including
 * approximate token usage per entry, cumulative totals, and per-category summaries.
 */
export function buildTimeline(
  events: readonly WorkItemTimelineEvent[],
  options?: {
    at?: string | null
    stepNames?: ReadonlyMap<string, string>
    startLabelRecords?: readonly ItemLabelRecord[]
  },
): TimelineSummary {
  const at = options?.at ?? null
  const stepNames = options?.stepNames

  const existingKeys = new Set(events.map((e) => `${e.type}@${e.at}`))
  const extraStartEvents = (options?.startLabelRecords ?? [])
    .filter((record) => record.at_start && !existingKeys.has(`${record.type}@${record.at}`))
    .map(startLabelRecordToEvent)

  const combined = [...events, ...extraStartEvents]
    .filter((event) => !at || event.at <= at)
    .map((event, order) => ({ event, order }))
    .sort((a, b) => a.event.at.localeCompare(b.event.at) || a.order - b.order)

  const byCategory: Record<TimelineCategory, { count: number; tokens: number }> = {
    traces: { count: 0, tokens: 0 },
    reports: { count: 0, tokens: 0 },
    conversation: { count: 0, tokens: 0 },
    lifecycle: { count: 0, tokens: 0 },
    reviews: { count: 0, tokens: 0 },
  }
  const byProducer: Record<TimelineProducer, { count: number; tokens: number }> = {
    drillmaster: { count: 0, tokens: 0 },
    agent: { count: 0, tokens: 0 },
    owner: { count: 0, tokens: 0 },
    hooks: { count: 0, tokens: 0 },
  }

  let totalTokens = 0
  let totalChars = 0
  let maxTokens = 0
  const entries: TimelineEntry[] = []

  for (const { event } of combined) {
    const { chars, tokens } = measureEventPayload(event)
    totalTokens += tokens
    totalChars += chars
    if (tokens > maxTokens) maxTokens = tokens

    const described = describeEvent(event)
    const producer = producerOfEvent(event)
    byCategory[described.category].count += 1
    byCategory[described.category].tokens += tokens
    byProducer[producer].count += 1
    byProducer[producer].tokens += tokens

    const stepRef = typeof event.stage === 'number' && typeof event.step === 'number' ? `${event.stage}.${event.step}` : null
    const stepName = (event.step_guid && stepNames?.get(event.step_guid)) || (stepRef && stepNames?.get(stepRef)) || null

    const searchText = [
      producerLabel(producer),
      described.badge,
      described.summary,
      stepRef ?? '',
      stepName ?? '',
      event.type,
      asString(event.tool) ?? '',
      asString(event.prompt) ?? '',
      asString(event.agent_message) ?? '',
      asString(event.text) ?? '',
      asString(event.why) ?? '',
      asString(event.output) ?? '',
      asString(event.input) ?? '',
    ]
      .join(' ')
      .toLowerCase()

    entries.push({
      id: event.id,
      at: event.at,
      type: event.type,
      category: described.category,
      producer,
      badge: described.badge,
      tone: described.tone,
      stepRef,
      stepName,
      summary: described.summary,
      tokens,
      chars,
      cumulativeTokens: totalTokens,
      fieldTokens: described.fieldTokens,
      blocks: described.blocks,
      searchText,
      raw: event,
    })
  }

  return { entries, totalTokens, totalChars, maxTokens, byCategory, byProducer }
}
