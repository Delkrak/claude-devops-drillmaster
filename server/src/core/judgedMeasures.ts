import { z } from 'zod'
import { deliveryCounts, firstClosingOf } from './closing.js'
import type { DrillmasterEvent, MeasureJudgement } from './events.js'
import { writtenBeforeMeasuresWereJudged } from './measures.js'
import { stepGuidAt } from './refs.js'
import type { WorkflowDocument } from './workflow.js'

/** What Drillmaster is told about the measures it judges for a delivered work item. */
export function measuresToJudge(workflow: WorkflowDocument): string[] {
  if (workflow.measures.length === 0) return []
  return [
    'The measures the workflow defines. Each counts something that should not happen. For each measure, list every occurrence on this work item that its definition counts, judged from everything recorded above, Owner\'s inputs included.',
    'For each occurrence, name the work step that should have caught it ("3.1"), or null when no step of the workflow covers it; the ids of the recorded events it is about; and why it counts, in one sentence.',
    'List each measure, with no occurrences when nothing counts.',
    ...workflow.measures.map((measure) => `- "${measure.name}": ${measure.definition}`),
  ]
}

export const MEASURED_ANSWER_EXAMPLE = '"measured":[{"measure":"<its name>","occurrences":[{"step":"3.1","events":["<event id>"],"why":"<one sentence>"}]}]'

const Occurrence = z.object({ step: z.unknown(), events: z.array(z.string()).catch([]), why: z.string().catch('') })
const MeasuredAnswer = z.array(z.object({ measure: z.string(), occurrences: z.array(Occurrence.loose()).catch([]) }).loose())

const stepGuidOfAnswer = (workflow: WorkflowDocument, step: unknown) => {
  const stepRef = typeof step === 'string' ? /^(?:step\s+)?(\d+)\.(\d+)$/.exec(step.trim()) : null
  return stepRef ? (stepGuidAt(workflow, Number(stepRef[1]), Number(stepRef[2])) ?? null) : null
}

/**
 * Drillmaster's judgement of every measure the workflow defines: a measure it left out counts no
 * occurrences, a measure the workflow doesn't define is dropped, and so is an event that isn't the
 * work item's. Undefined when the answer holds no judgement to read: the measures stay unjudged.
 */
export function readMeasuredAnswer(workflow: WorkflowDocument, itemEventIds: ReadonlySet<string>, measured: unknown): MeasureJudgement[] | undefined {
  if (workflow.measures.length === 0) return []
  const parsed = MeasuredAnswer.safeParse(measured)
  if (!parsed.success) return undefined
  const answered = parsed.data
  return workflow.measures.map((measure) => ({
    measure: measure.name,
    occurrences: answered
      .filter((candidate) => candidate.measure === measure.name)
      .flatMap((candidate) => candidate.occurrences)
      .map((occurrence) => ({ step_guid: stepGuidOfAnswer(workflow, occurrence.step), events: occurrence.events.filter((id) => itemEventIds.has(id)), why: occurrence.why })),
  }))
}

/** One recorded event as Drillmaster reads it, by its id: a trace in a line, anything else as JSON. */
export const eventLine = (event: DrillmasterEvent) =>
  event.type === 'work_trace'
    ? `- ${event.id} ${event.hook}${event.tool ? ` ${event.tool}` : ''}${event.input ? ` ${event.input}` : ''}${event.prompt ? ` Owner: "${event.prompt}"` : ''}`
    : `- ${JSON.stringify(event)}`

/** How often Drillmaster tries to judge a delivered work item's measures before it leaves them unjudged (issue #66). */
export const MEASURES_ATTEMPTS = 2

/**
 * The delivered work items whose measures Drillmaster has still to judge (issue #66), oldest
 * delivery first: delivered by a Drillmaster that judges measures (one before 0.4 judged friction
 * apart, and judging it now would wipe that), with no judgement yet (an old Drillmaster post mortem,
 * written or failed, is one), and fewer failed tries than MEASURES_ATTEMPTS. An abandoned item
 * counts in no measure, so it never waits.
 */
export function itemsWaitingForMeasures(events: readonly DrillmasterEvent[]): string[] {
  const closings = firstClosingOf(events)
  const judged = new Set<string>()
  const failures = new Map<string, number>()
  for (const event of events) {
    if (event.type === 'post_mortem_written' && event.author === 'drillmaster') judged.add(event.work_item_id)
    if (event.type !== 'measures_judged') continue
    if (event.measured) judged.add(event.work_item_id)
    else failures.set(event.work_item_id, (failures.get(event.work_item_id) ?? 0) + 1)
  }
  return events.flatMap((event) =>
    event.type === 'work_item_delivered' &&
    deliveryCounts(closings, event) &&
    !writtenBeforeMeasuresWereJudged(event.drillmaster_version) &&
    !judged.has(event.work_item_id) &&
    (failures.get(event.work_item_id) ?? 0) < MEASURES_ATTEMPTS
      ? [event.work_item_id]
      : [],
  )
}
