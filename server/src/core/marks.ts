// Where the measures the viewer shows happened, for the pages: each occurrence Drillmaster judged of a
// measure the workflow shows.

import type { DrillmasterEvent } from './events.js'
import { judgedMeasuresOf, measureJudgementEventsOf } from './measures.js'
import type { WorkflowDocument } from './workflow.js'

/** A measure the pages show, in the order the key lists them. */
export interface ShownMeasure {
  name: string
  short: string
  /** One of the workflow's measure colours. */
  color: string
  definition: string
}

/** One occurrence of a shown measure on a work item. */
export interface Mark {
  measure: string
  work_item_id: string
  /** The step that should have caught it; null when no step covers it. */
  step_guid: string | null
  at: string
  why: string
  /** What Owner said, in the events it is about. */
  prompts: string[]
}

/**
 * The marks of the measures the workflow shows, with those measures; of one work item when it is
 * named.
 */
export function marksOf(events: readonly DrillmasterEvent[], workflow: WorkflowDocument, workItemId?: string): { measures: ShownMeasure[]; marks: Mark[] } {
  const isOfTheWorkItem = (id: string | null | undefined) => workItemId === undefined || id === workItemId
  const shown = workflow.measures.filter((measure) => measure.show)
  const promptByEventId = new Map(events.flatMap((event) => (event.type === 'work_trace' && event.prompt !== undefined ? [[event.id, event.prompt] as const] : [])))
  const atByEventId = new Map(events.map((event) => [event.id, event.at]))
  const occurrenceMarks: Mark[] = []

  for (const event of measureJudgementEventsOf(events)) {
    if (!isOfTheWorkItem(event.work_item_id)) continue
    for (const judgement of event.measured) {
      if (!shown.some((measure) => measure.name === judgement.measure)) continue
      for (const occurrence of judgement.occurrences) {
        occurrenceMarks.push({
          measure: judgement.measure,
          work_item_id: event.work_item_id,
          step_guid: occurrence.step_guid,
          at: occurrence.events.map((id) => atByEventId.get(id) ?? '').filter(Boolean).sort()[0] ?? event.at,
          why: occurrence.why,
          prompts: occurrence.events.flatMap((id) => promptByEventId.get(id) ?? []),
        })
      }
    }
  }
  // Late occurrences count only on top of a judgement of the measures.
  const judgedItemIds = new Set(judgedMeasuresOf(events).keys())
  const measures: ShownMeasure[] = shown.map((measure) => ({ name: measure.name, short: measure.short, color: measure.color, definition: measure.definition }))
  return { measures, marks: occurrenceMarks.filter((mark) => judgedItemIds.has(mark.work_item_id)).sort((a, b) => a.at.localeCompare(b.at)) }
}

/** How many marks of each measure, in the order of the measures; measures without marks are left out. */
export const countsByMeasure = (measures: readonly ShownMeasure[], marks: readonly Mark[]) =>
  measures.flatMap((measure) => {
    const count = marks.filter((mark) => mark.measure === measure.name).length
    return count ? [{ measure: measure.name, count }] : []
  })
