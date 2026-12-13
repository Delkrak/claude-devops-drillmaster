import type { DrillmasterEvent, WorkItemAbandoned, WorkItemDelivered } from './events.js'

/**
 * How a work item closes (issue #44): delivered, or abandoned by Owner. The first closing event
 * wins: a delivery that crossed an abandon (a server that doesn't know abandoning, or two machines
 * through the repository's import) is kept but changes nothing, and the reverse likewise. The fold,
 * the measures and the reading of Owner's inputs all follow this one rule.
 */
export type Closing = WorkItemDelivered | WorkItemAbandoned

/** Each work item's first closing event, by work item id. */
export function firstClosingOf(events: readonly DrillmasterEvent[]): Map<string, Closing> {
  const closings = new Map<string, Closing>()
  for (const event of events) {
    if ((event.type === 'work_item_delivered' || event.type === 'work_item_abandoned') && !closings.has(event.work_item_id)) closings.set(event.work_item_id, event)
  }
  return closings
}

/** Whether this delivery is the one that closed its work item, and not one that came after an abandon. */
export const deliveryCounts = (closings: ReadonlyMap<string, Closing>, delivery: WorkItemDelivered) => closings.get(delivery.work_item_id)?.id === delivery.id

/**
 * The events that move a work item, as Agent's own calls write them: Owner's words to abandon it
 * count since the latest of them (issue #44). Verdicts, review failures and workflow updates are
 * not moves: Drillmaster's background review, or an Owner decision read from chat, can write them
 * after Owner spoke. Nor are records about the item (traces, judgements, label checks, post
 * mortems), since every trace of a session on the item carries its id. `input_set` is old: no tool
 * writes it any more, and it is read as Agent's move.
 */
export const ITEM_MOVES: ReadonlySet<DrillmasterEvent['type']> = new Set([
  'work_item_started',
  'work_item_resumed',
  'work_reported',
  'gate_submitted',
  'step_skip_requested',
  'labels_reported',
  'work_item_edited',
  'input_set',
])

/** The id of the work item's last move. */
export function lastMoveOf(events: readonly DrillmasterEvent[], workItemId: string): string | undefined {
  return events.findLast((event) => ITEM_MOVES.has(event.type) && 'work_item_id' in event && event.work_item_id === workItemId)?.id
}
