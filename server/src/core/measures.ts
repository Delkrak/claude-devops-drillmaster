import type { DrillmasterEvent, MeasureJudgement } from './events.js'
import { nameOf, namedOf, type Named } from './issueKey.js'
import { deliveryCounts, firstClosingOf } from './closing.js'
import { frictionJudgementsOf, isFriction, ownerInputsOf } from './ownerInputs.js'
import { compareVersions, toSemver } from './versions.js'

/** The measures Drillmaster counts from every work item's events. */
export const COUNTED_MEASURES = {
  gate_rejections_per_item: 'Work gate rejections per work item',
  review_rounds_per_item: 'Drillmaster and Owner gate hand-ins per work item',
  minutes_per_item: 'Minutes from start to delivery',
  tool_calls_per_item: 'Tool calls per work item',
} as const

export type CountedMeasure = keyof typeof COUNTED_MEASURES

export const COUNTED_MEASURE_NAMES = Object.keys(COUNTED_MEASURES) as CountedMeasure[]

export const isCountedMeasure = (name: string): name is CountedMeasure => Object.hasOwn(COUNTED_MEASURES, name)

/**
 * The measure Drillmaster judged with a friction judge of its own before workflows defined their
 * measures. A workflow that names it keeps it as a measure it defines.
 */
export const OWNER_FRICTION = {
  name: 'owner_friction_per_item',
  short: 'OF',
  color: 'orange',
  definition:
    "Owner's inputs on a work item that were friction: Owner had to correct, redirect or add to the work, rather than approve it or answer a question Agent asked. An Owner gate Owner rejected counts too.",
  show: true,
} as const

/** The first Drillmaster that judges a workflow's measures in its post mortem, instead of judging friction apart. */
const FIRST_VERSION_JUDGING_MEASURES = '0.4.0'

/** Measures as earlier Drillmasters named them. */
const OLD_MEASURE_NAMES: Record<string, string> = { owner_corrections_per_item: OWNER_FRICTION.name }

export const currentMeasureName = (name: string): string => OLD_MEASURE_NAMES[name] ?? name
export const isOldMeasureName = (name: string) => name in OLD_MEASURE_NAMES

export interface ItemMeasures {
  work_item_id: string
  issue: string
  workflow_version: string
  delivered_at: string
  /** By measure; a judged measure Drillmaster has not judged for the item is missing. */
  values: Record<string, number>
  /** Inputs set before labels (issue #39), by name. */
  inputs: Record<string, string>
  /** Labels Agent reported, by label GUID. */
  labels: Record<string, boolean>
  /** GUIDs of the steps whose gate passed. */
  passed_step_guids: string[]
  /** Gate rejections by the rule they cite. */
  rejections_by_rule: Record<string, number>
  /** Gate rejections by the GUID of their step; an old verdict without one under STEP_NOT_RECORDED. */
  rejections_by_step: Record<string, number>
}

/** Where a gate rejection recorded before verdicts named their step counts. */
export const STEP_NOT_RECORDED = 'step not recorded'

const zeroCounts = (): Record<CountedMeasure, number> => ({
  gate_rejections_per_item: 0,
  review_rounds_per_item: 0,
  minutes_per_item: 0,
  tool_calls_per_item: 0,
})

const judgedValues = (judgements: readonly MeasureJudgement[]) => Object.fromEntries(judgements.map((judgement) => [judgement.measure, judgement.occurrences.length]))

/** Whether a Drillmaster that judged friction apart, before workflows defined their measures, wrote it. */
export const writtenBeforeMeasuresWereJudged = (drillmasterVersion: string | undefined) => drillmasterVersion === undefined || compareVersions(drillmasterVersion, FIRST_VERSION_JUDGING_MEASURES) < 0

export const eventsOfWorkItem = (events: readonly DrillmasterEvent[], workItemId: string) => events.filter((event) => 'work_item_id' in event && event.work_item_id === workItemId)

/**
 * The events that judged a work item's measures: Drillmaster's post mortem with its judgement
 * (before 0.24), its judgement of what happened after it (before 0.24), and measures_judged with a
 * judgement (issue #66). marksOf and judgedMeasuresOf both read these.
 */
export const measureJudgementEventsOf = (events: readonly DrillmasterEvent[]) =>
  events.filter(
    (event): event is Extract<DrillmasterEvent, { type: 'post_mortem_written' | 'late_measures_judged' | 'measures_judged' }> & { measured: MeasureJudgement[] } =>
      (event.type === 'post_mortem_written' && event.author === 'drillmaster' && event.measured !== undefined) ||
      event.type === 'late_measures_judged' ||
      (event.type === 'measures_judged' && event.measured !== undefined),
  )

/**
 * Each delivered work item's judged measures: its post mortem's or measures_judged's, with the
 * occurrences Drillmaster judged later added. A work item whose measures were never judged has none.
 */
export function judgedMeasuresOf(events: readonly DrillmasterEvent[]) {
  const judgementsByItemId = new Map<string, MeasureJudgement[]>()
  for (const event of measureJudgementEventsOf(events)) {
    if (event.type !== 'late_measures_judged') {
      judgementsByItemId.set(event.work_item_id, event.measured)
      continue
    }
    const judgements = judgementsByItemId.get(event.work_item_id)
    if (!judgements) continue
    const merged = judgements.map((judgement) => ({ ...judgement, occurrences: [...judgement.occurrences, ...(event.measured.find((late) => late.measure === judgement.measure)?.occurrences ?? [])] }))
    const newlyJudged = event.measured.filter((late) => !judgements.some((judgement) => judgement.measure === late.measure))
    judgementsByItemId.set(event.work_item_id, [...merged, ...newlyJudged])
  }
  return judgementsByItemId
}

export function measureDeliveredItems(events: readonly DrillmasterEvent[]): ItemMeasures[] {
  const items = new Map<
    string,
    {
      issue: string
      named: Named
      workflowVersion: string
      startedAt: string
      deliveredAt?: string
      deliveredBy?: string
      counts: Record<CountedMeasure, number>
      oldFriction: number
      inputs: Record<string, string>
      labels: Record<string, boolean>
      passedSteps: string[]
      rejectionsByRule: Record<string, number>
      rejectionsByStep: Record<string, number>
    }
  >()
  const closings = firstClosingOf(events)
  for (const event of events) {
    if (event.type === 'work_item_started') {
      items.set(event.work_item_id, { issue: nameOf(namedOf(event)), named: namedOf(event), workflowVersion: toSemver(event.workflow_version), startedAt: event.at, counts: zeroCounts(), oldFriction: 0, inputs: {}, labels: {}, passedSteps: [], rejectionsByRule: {}, rejectionsByStep: {} })
      continue
    }
    if (event.type === 'work_item_updated') {
      const updated = items.get(event.work_item_id)
      if (updated) updated.workflowVersion = event.to_version
      continue
    }
    if (event.type === 'work_item_edited') {
      const edited = items.get(event.work_item_id)
      if (edited) {
        if (event.changes.key) edited.named.key = event.changes.key.to
        if (event.changes.title) edited.named.title = event.changes.title.to
        edited.issue = nameOf(edited.named)
      }
      continue
    }
    if (event.type === 'input_set') {
      const measured = items.get(event.work_item_id)
      if (measured) measured.inputs[event.name] = event.value
      continue
    }
    if (event.type === 'labels_reported') {
      const measured = items.get(event.work_item_id)
      if (measured) for (const label of event.labels) measured.labels[label.guid] = label.value
      continue
    }
    if (!('work_item_id' in event) || !event.work_item_id) continue
    const item = items.get(event.work_item_id)
    if (!item) continue
    if (item.deliveredAt) continue
    switch (event.type) {
      case 'work_trace':
        if (event.hook === 'PostToolUse' || event.hook === 'PostToolUseFailure') item.counts.tool_calls_per_item++
        break
      case 'gate_submitted':
        if (event.gate !== 'self') item.counts.review_rounds_per_item++
        break
      case 'gate_verdict':
        if (event.accepted && event.step_guid) item.passedSteps.push(event.step_guid)
        if (!event.accepted) item.counts.gate_rejections_per_item++
        if (!event.accepted) item.rejectionsByStep[event.step_guid ?? STEP_NOT_RECORDED] = (item.rejectionsByStep[event.step_guid ?? STEP_NOT_RECORDED] ?? 0) + 1
        if (!event.accepted && event.rule) for (const rule of event.rule.split(', ')) item.rejectionsByRule[rule] = (item.rejectionsByRule[rule] ?? 0) + 1
        if (event.by === 'owner' && !event.accepted) item.oldFriction++
        break
      case 'work_item_delivered':
        // A delivery after the item was abandoned changes nothing (issue #44): the item counts in no measure.
        if (!deliveryCounts(closings, event)) break
        item.deliveredAt = event.at
        item.deliveredBy = event.drillmaster_version
        item.counts.minutes_per_item = Math.round(((Date.parse(event.at) - Date.parse(item.startedAt)) / 60000) * 10) / 10
        break
    }
  }
  const judgedByItemId = judgedMeasuresOf(events)
  const frictionJudgements = frictionJudgementsOf(events)
  for (const input of ownerInputsOf(events)) {
    const item = input.work_item_id ? items.get(input.work_item_id) : undefined
    if (item && isFriction(input, frictionJudgements)) item.oldFriction++
  }
  return [...items.entries()]
    .filter(([, item]) => item.deliveredAt)
    .map(([workItemId, item]) => ({
      work_item_id: workItemId,
      issue: item.issue,
      workflow_version: item.workflowVersion,
      delivered_at: item.deliveredAt!,
      values: {
        ...(!judgedByItemId.has(workItemId) && writtenBeforeMeasuresWereJudged(item.deliveredBy) ? { [OWNER_FRICTION.name]: item.oldFriction } : {}),
        ...judgedValues(judgedByItemId.get(workItemId) ?? []),
        ...item.counts,
      },
      inputs: item.inputs,
      labels: item.labels,
      passed_step_guids: item.passedSteps,
      rejections_by_rule: item.rejectionsByRule,
      rejections_by_step: item.rejectionsByStep,
    }))
    .sort((a, b) => a.delivered_at.localeCompare(b.delivered_at))
}

/** Gate rejections by the rule they cite, over the items. */
export function rejectionsByRule(items: readonly ItemMeasures[]) {
  const counts: Record<string, number> = {}
  for (const item of items) for (const [rule, count] of Object.entries(item.rejections_by_rule)) counts[rule] = (counts[rule] ?? 0) + count
  return counts
}

/** The items with a value for the measure: every item for a counted measure, the judged ones for a judged one. */
export const itemsWithMeasure = (items: readonly ItemMeasures[], measure: string) => items.filter((item) => item.values[measure] !== undefined)

export function averageMeasure(items: readonly ItemMeasures[], measure: string): number | null {
  const values = itemsWithMeasure(items, measure).map((item) => item.values[measure]!)
  if (values.length === 0) return null
  return Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 100) / 100
}

export const BASELINE_WINDOW = 5

export const lastItemsWithMeasure = (items: readonly ItemMeasures[], measure: string) => itemsWithMeasure(items, measure).slice(-BASELINE_WINDOW)

export const measureBaseline = (items: readonly ItemMeasures[], measure: string) => averageMeasure(lastItemsWithMeasure(items, measure), measure) ?? 0

export function standardDeviation(values: readonly number[]) {
  if (values.length === 0) return 0
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length
  const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length
  return Math.round(Math.sqrt(variance) * 100) / 100
}

export const measureBaselineSd = (items: readonly ItemMeasures[], measure: string) => standardDeviation(lastItemsWithMeasure(items, measure).map((item) => item.values[measure]!))

/** The value of a label for a delivered item: reported, or from the input it was made from; undefined if not reported. */
export function labelOfItem(item: Pick<ItemMeasures, 'inputs' | 'labels'>, label: { guid: string; from_input?: { name: string; option?: string } }): boolean | undefined {
  if (label.guid in item.labels) return item.labels[label.guid]
  const value = label.from_input ? item.inputs[label.from_input.name] : undefined
  if (value === undefined) return undefined
  return label.from_input!.option !== undefined ? value === label.from_input!.option : value === 'yes'
}

export function splitMeasureByLabel(items: readonly ItemMeasures[], measure: string, label: { guid: string; from_input?: { name: string; option?: string } }) {
  const itemsByOption = new Map<string, ItemMeasures[]>()
  for (const item of itemsWithMeasure(items, measure)) {
    const value = labelOfItem(item, label)
    const option = value === undefined ? 'not reported' : String(value)
    itemsByOption.set(option, [...(itemsByOption.get(option) ?? []), item])
  }
  return [...itemsByOption.entries()].map(([option, optionItems]) => ({ option, items: optionItems.length, mean: averageMeasure(optionItems, measure) }))
}
