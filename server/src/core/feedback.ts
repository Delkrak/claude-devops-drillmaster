import { z } from 'zod'
import type { DrillmasterEvent } from './events.js'
import { InvalidReference, resolveRef } from './refs.js'
import { currentToolName } from './toolNames.js'
import type { WorkflowDocument } from './workflow.js'

/** A reference as feedback stores it: as it was written, and the GUID behind it (none for a tool). */
export interface RefMention {
  ref: string
  guid: string | null
}

/** One piece of feedback, and the components of the workflow, or the tools, it is about. */
export interface Feedback {
  refs: RefMention[]
  text: string
}

export const FeedbackInput = z.object({ refs: z.array(z.string().min(1)), text: z.string().min(1) }).strict()
export type FeedbackInput = z.infer<typeof FeedbackInput>

export const FEEDBACK_REFS_HELP =
  'refs name what it is about: "step 1.2", "stage 1", "rule pr 1.1", "policy pr", "label bug", "capture tests", or "tool work_item_deliver" for Drillmaster itself. Leave refs empty for the workflow as a whole.'

/**
 * Resolves each entry's references in `workflow`. With `unknownRefs: 'refuse'` a reference to
 * nothing is an error the writer must fix; with 'drop' it is left out, for answers no one can fix.
 */
export function resolveFeedback(workflow: WorkflowDocument, entries: readonly FeedbackInput[], toolNames: readonly string[], unknownRefs: 'refuse' | 'drop'): Feedback[] {
  return entries.map((entry) => ({
    text: entry.text,
    refs: entry.refs.flatMap((text) => {
      try {
        const resolved = resolveRef(workflow, text, { toolNames })
        return [{ ref: resolved.ref, guid: resolved.guid }]
      } catch (error) {
        if (unknownRefs === 'drop' && error instanceof InvalidReference) return []
        throw error
      }
    }),
  }))
}

const asFeedbackList = (value: unknown): Feedback[] => {
  if (Array.isArray(value)) return value as Feedback[]
  return typeof value === 'string' && value.trim() ? [{ refs: [], text: value }] : []
}

const inputRefs = (entries: readonly Feedback[]) =>
  entries.map((entry) => ({ ...entry, refs: entry.refs.map((mention) => (mention.ref.startsWith('metric ') ? { ...mention, ref: `input ${mention.ref.slice('metric '.length)}` } : mention)) }))

/**
 * Reads events written by earlier Drillmasters: feedback written as text becomes lists without refs,
 * and metrics become work item inputs.
 */
export function migrateEvent(raw: DrillmasterEvent): DrillmasterEvent {
  const event = (raw as { type: string }).type === 'metric_recorded' ? ({ ...raw, type: 'input_set' } as DrillmasterEvent) : raw
  if (event.type === 'post_mortem_written' && Array.isArray(event.keep)) return { ...event, keep: inputRefs(event.keep), change: inputRefs(event.change) }
  if (event.type === 'post_mortem_written') {
    // An old free_text is Agent's own words: it joins change. Experiment reflections are dropped (issue #66).
    const legacy = event as unknown as { keep: unknown; change: unknown; experiment_reflections?: unknown; free_text?: unknown }
    const { free_text: freeText, experiment_reflections: _reflections, ...rest } = legacy
    return {
      ...(rest as unknown as DrillmasterEvent & { type: 'post_mortem_written' }),
      keep: asFeedbackList(legacy.keep),
      change: [...asFeedbackList(legacy.change), ...asFeedbackList(freeText)],
    }
  }
  return event
}

export interface DrillmasterFeedback {
  at: string
  tool: string
  text: string
  from: string
  work_item_id: string | null
}

/**
 * The feedback each event holds, each entry with where it comes from: Agent's post mortems, and the
 * latest proposals Agent recorded for a retrospective (issue #66).
 */
export function feedbackOfEvents(events: readonly DrillmasterEvent[]) {
  const latestNoted = new Map<string, string>()
  for (const event of events) if (event.type === 'retrospective_noted') latestNoted.set(event.retro_id, event.id)
  return events.map((event) => {
    const entries: { entry: Feedback; from: string; workItemId: string | null }[] =
      event.type === 'post_mortem_written' && event.author === 'agent'
        ? [...event.keep, ...event.change].map((entry) => ({ entry, from: "agent's post mortem", workItemId: event.work_item_id }))
        : event.type === 'retrospective_noted' && latestNoted.get(event.retro_id) === event.id
          ? event.proposals.map((entry) => ({ entry, from: `retrospective ${event.retro_id}, proposed`, workItemId: null }))
          : []
    return { event, entries }
  })
}

/** Every piece of feedback that names one of Drillmaster's tools: feedback on Drillmaster itself. */
export function feedbackOnDrillmaster(events: readonly DrillmasterEvent[]): DrillmasterFeedback[] {
  return feedbackOfEvents(events).flatMap(({ event, entries }) => {
    return entries.flatMap(({ entry, from, workItemId }) =>
      entry.refs.filter((mention) => mention.ref.startsWith('tool ')).map((mention) => ({ at: event.at, tool: currentToolName(mention.ref.slice('tool '.length)), text: entry.text, from, work_item_id: workItemId })),
    )
  })
}
