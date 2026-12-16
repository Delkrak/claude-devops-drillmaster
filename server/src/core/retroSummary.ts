import { complaintsByTool } from './drillmasterPage.js'
import type { DrillmasterEvent } from './events.js'
import { measureDeliveredItems, rejectionsByRule, STEP_NOT_RECORDED } from './measures.js'
import { ownerInputsOf } from './ownerInputs.js'
import { scoreboardLines, scoreboardsOf, stepLabel } from './scoreboards.js'
import type { ProjectState, WorkItemState } from './state.js'
import { holdingOf, sessionsLastActive } from './work.js'

/** How many entries each list of the summary shows; the rest are counted (issue #66). */
export const SUMMARY_LIST_CAP = 30
/** How many complaints about one tool the summary quotes. */
const QUOTED_COMPLAINTS = 3
/** How long a quoted text gets in the summary. */
const MAX_QUOTED = 300

const short = (text: string) => {
  const oneLine = text.replace(/\s+/g, ' ').trim()
  return oneLine.length > MAX_QUOTED ? `${oneLine.slice(0, MAX_QUOTED)}...` : oneLine
}

/** A list of the summary: at most SUMMARY_LIST_CAP lines, then how many more; "none" when empty. */
function capped(lines: readonly string[]) {
  if (lines.length === 0) return ['- none']
  return lines.length > SUMMARY_LIST_CAP ? [...lines.slice(0, SUMMARY_LIST_CAP), `- and ${lines.length - SUMMARY_LIST_CAP} more`] : [...lines]
}

const stepOf = (stage: number | null, step: number | null) => (stage === null ? 'delivery' : `step ${stage}.${step}`)

/** An open item: stopped, or held by a session and when it was last active (issue #54). */
function holdingNote(item: WorkItemState, lastActive: ReadonlyMap<string, string>) {
  const holding = holdingOf(item, lastActive)
  if (holding.stopped) return ' (stopped)'
  return holding.held ? ` (${holding.held})` : ''
}

/** A stopped item: where and when, and why, or that its session left it without a stop. */
function stoppedLine(item: WorkItemState) {
  const stopped = item.stopped!
  const at = stopped.stage === null ? 'delivery' : `step ${stopped.stage}.${stopped.step}`
  return `- ${item.issue} (${item.work_item_id}) at ${at}, ${stopped.implicit ? `left without a stop, ${stopped.at}` : stopped.at}: ${short(stopped.why)}`
}

/**
 * What happened since the last retrospective, built from the log with no reviewer call (issue #66):
 * the work items, rejections, skips, Owner's words on work items, the workflow versions' scoreboards
 * and notes, what is staged, complaints about Drillmaster's tools, and Agent's post mortems. Every
 * list is capped, so the summary stays small on a long log. Agent analyses it with Owner.
 */
export function retroSummary(state: ProjectState, events: readonly DrillmasterEvent[], toolNames: readonly string[]): string {
  const workflow = state.workflow!
  const lastRetroAt = state.latestRetroId ? state.retros[state.latestRetroId]!.at : ''
  const since = (at: string) => at > lastRetroAt
  const issueOf = (workItemId: string) => state.workItems[workItemId]?.issue ?? workItemId
  const versionsNewestFirst = [...state.versions].reverse()

  const delivered = measureDeliveredItems(events).filter((item) => since(item.delivered_at))
  const deliveredLines = delivered.map(
    (item) => `- ${item.issue} (${item.work_item_id}), on workflow ${item.workflow_version}: ${item.values.minutes_per_item} minutes, ${item.values.gate_rejections_per_item} rejections, ${item.values.tool_calls_per_item} tool calls`,
  )
  const items = Object.values(state.workItems)
  const abandonedLines = items
    .filter((item) => item.status === 'abandoned' && since(item.abandoned!.at))
    .map((item) => `- ${item.issue} (${item.work_item_id}) at ${stepOf(item.abandoned!.stage, item.abandoned!.step)}: ${short(item.abandoned!.why)}`)
  const open = items.filter((item) => item.status === 'active')
  const stoppedLines = open.filter((item) => item.stopped && since(item.stopped.at)).map(stoppedLine)
  const lastActive = sessionsLastActive(events)
  const refusedTakeUps = events.filter((event) => event.type === 'take_up_refused' && since(event.at)).length
  const openLines = open.map((item) => `- ${item.issue} (${item.work_item_id}) at ${stepOf(item.stage, item.step)}, on workflow ${item.workflow_version}${holdingNote(item, lastActive)}`)

  const rejectionsByStep = new Map<string, number>()
  for (const item of delivered) {
    for (const [guid, count] of Object.entries(item.rejections_by_step)) {
      const label = guid === STEP_NOT_RECORDED ? STEP_NOT_RECORDED : stepLabel(versionsNewestFirst, workflow, guid)
      rejectionsByStep.set(label, (rejectionsByStep.get(label) ?? 0) + count)
    }
  }
  const byCount = <T extends [string, number]>(entries: T[]) => entries.sort((a, b) => b[1] - a[1])
  const stepRejectionLines = byCount([...rejectionsByStep.entries()]).map(([step, count]) => `- ${step}: ${count}`)
  const ruleRejectionLines = byCount(Object.entries(rejectionsByRule(delivered))).map(([rule, count]) => `- rule ${rule}: ${count}`)

  const skips = new Map<string, { asked: number; accepted: number; declined: number }>()
  const skipOf = (stage: number, step: number, guid: string | undefined) => {
    const label = guid ? stepLabel(versionsNewestFirst, workflow, guid) : `${stage}.${step}`
    let counts = skips.get(label)
    if (!counts) skips.set(label, (counts = { asked: 0, accepted: 0, declined: 0 }))
    return counts
  }
  for (const event of events) {
    if (!since(event.at)) continue
    if (event.type === 'step_skip_requested') skipOf(event.stage, event.step, event.step_guid).asked++
    // A step skipped because its `if` isn't met is no skip anyone asked for.
    if (event.type === 'step_skip_decided' && event.by !== 'condition') skipOf(event.stage, event.step, event.step_guid)[event.accepted ? 'accepted' : 'declined']++
  }
  const skipLines = [...skips.entries()].map(([step, counts]) => `- ${step}: ${counts.asked} asked, ${counts.accepted} approved, ${counts.declined} declined`)

  // Owner's words on work items: chat inputs while the item was open, answers to Agent's own questions, and words Drillmaster left undecided.
  const words = new Map<string, { inputs: number; answers: number }>()
  const wordsOf = (workItemId: string) => {
    let counts = words.get(workItemId)
    if (!counts) words.set(workItemId, (counts = { inputs: 0, answers: 0 }))
    return counts
  }
  // What Owner says after a delivery is talk about it, often the retrospective's own, read in the chat: not counted on the item.
  for (const input of ownerInputsOf(events)) if (input.role === 'input' && input.work_item_id && !input.after_delivery && since(input.at)) wordsOf(input.work_item_id).inputs++
  const drillmasterQuestions = new Set(Object.values(state.ownerAsked).flat())
  for (const event of events) {
    if (event.type !== 'work_trace' || !event.work_item_id || !since(event.at)) continue
    const answers = (event.answers ?? []).filter((answer) => !drillmasterQuestions.has(answer.question))
    if (answers.length) wordsOf(event.work_item_id).answers += answers.length
  }
  const wordLines = [...words.entries()]
    .sort((a, b) => b[1].inputs + b[1].answers - (a[1].inputs + a[1].answers))
    .map(([workItemId, counts]) => `- ${issueOf(workItemId)} (${workItemId}): ${counts.inputs} inputs from Owner, ${counts.answers} answers to your questions`)
  const promptOf = new Map(events.flatMap((event) => (event.type === 'work_trace' && event.prompt !== undefined ? [[event.id, event.prompt] as const] : [])))
  const undecidedLines = events.flatMap((event) =>
    event.type === 'owner_words_judged' && since(event.at)
      ? event.judged.flatMap((judged) => (judged.undecided_why ? [`- ${judged.question}, after Owner said "${short(promptOf.get(judged.last_words) ?? '')}": ${short(judged.undecided_why)}`] : []))
      : [],
  )

  const scoreboards = scoreboardsOf(events)
  const shownVersions = scoreboards.filter((scoreboard) => scoreboard.version === workflow.version || (scoreboard.at !== null && since(scoreboard.at)))
  const staged = state.staged
  const stagedLines = staged
    ? [
        `- staged, not applied yet (${staged.hand_in ? `hand-in ${staged.hand_in.n}${staged.hand_in.version ? ` for workflow ${staged.hand_in.version}` : ''}, ${staged.hand_in.decided ?? 'undecided'}` : 'not handed in'}):`,
        ...staged.changes.map((change) => `  - "${change.change}" (purpose: ${short(change.purpose)})`),
        ...(staged.note ? [`  - note: ${short(staged.note)}`] : []),
      ]
    : ['- nothing staged']

  const complaintLines = [...complaintsByTool(events, toolNames).entries()].flatMap(([tool, complaints]) => {
    const recent = complaints.filter((complaint) => since(complaint.at))
    if (!recent.length) return []
    const newest = [...recent].sort((a, b) => b.at.localeCompare(a.at)).slice(0, QUOTED_COMPLAINTS)
    return [`- ${tool}: ${recent.length} complaints`, ...newest.map((complaint) => `  - ${complaint.issue} (${complaint.source}): ${short(complaint.text)}`)]
  })

  const postMortemLines = events.flatMap((event) => {
    if (event.type !== 'post_mortem_written' || event.author !== 'agent' || !since(event.at)) return []
    const entries = (label: string, list: readonly { text: string }[]) => (list.length ? [`${label}: ${short(list.map((entry) => entry.text).join(' / '))}`] : [])
    const said = [...entries('helped', event.keep), ...entries('got in the way', event.change)].join('; ')
    return [`- ${issueOf(event.work_item_id)} (${event.work_item_id}): ${said || 'nothing said'}`]
  })

  return [
    `# What happened ${lastRetroAt ? `since the last retrospective (${state.latestRetroId}, ${lastRetroAt})` : 'since the project began: this is the first retrospective'}`,
    '',
    `## Work items delivered (${delivered.length})`,
    ...capped(deliveredLines),
    '',
    `## Work items abandoned (${abandonedLines.length})`,
    ...capped(abandonedLines),
    '',
    `## Work items stopped and still open (${stoppedLines.length})`,
    ...capped(stoppedLines),
    '',
    `## Open work items (${openLines.length})`,
    ...capped(openLines),
    `- take-ups refused because the session held another open work item: ${refusedTakeUps}`,
    '',
    '## Gate rejections on the delivered items, per step',
    ...capped(stepRejectionLines),
    '',
    '## Gate rejections on the delivered items, per rule',
    ...capped(ruleRejectionLines),
    '',
    '## Skips, per step',
    ...capped(skipLines),
    '',
    "## Owner's words on work items",
    ...capped(wordLines),
    '',
    "## Owner's words Drillmaster left undecided, with why (Owner may have had to say it again)",
    ...capped(undecidedLines),
    '',
    '## Workflow versions: the ones applied since, and the current one, with their scoreboards and notes',
    ...shownVersions.flatMap(scoreboardLines),
    ...stagedLines,
    '',
    "## Complaints about Drillmaster's tools",
    ...capped(complaintLines),
    '',
    "## Agent's post mortems",
    ...capped(postMortemLines),
  ].join('\n')
}
