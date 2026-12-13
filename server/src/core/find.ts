import { labelsOf, parseCondition } from './conditions.js'
import type { DrillmasterEvent, Position } from './events.js'
import { sameKey } from './issueKey.js'
import { parseRef, resolveRef, stepGuidAt } from './refs.js'
import { findVersion, foldState, namedLabelsOf, WorkflowQueryError, type ProjectState, type WorkItemState } from './state.js'
import { toSemver, type WorkflowDocument, type WorkStage, type WorkStep } from './workflow.js'
import { firstApplyingPosition, holdingOf, isOpen, ITEM_MOVES, labelValuesOf, Refused, sessionsLastActive, waitingForLabelsOf, withBuiltInStep, workflowOfWorkItem } from './work.js'
import { oneLineSummaryOf } from './workItemPage.js'

/**
 * Finding work items and the parts of the workflow (issue #46): what `work_item_find` and
 * `workflow_find` answer. Both only read.
 */

export const ITEM_STATES = ['active', 'delivered', 'abandoned'] as const
export type ItemState = (typeof ITEM_STATES)[number]
export const WAITING_FOR = ['owner', 'drillmaster', 'agent', 'labels', 'deliver', 'post_mortem', 'none'] as const
export type WaitingFor = (typeof WAITING_FOR)[number]
export const DEFAULT_LIMIT = 30
export const MAX_LIMIT = 200

export interface WorkItemQuery {
  text?: string
  keys?: readonly string[]
  states?: readonly ItemState[]
  at?: readonly string[]
  waiting?: readonly WaitingFor[]
  labels?: Readonly<Record<string, boolean | null>>
  limit?: number
}

export interface WorkItemRow {
  key: string | null
  title: string
  summary: string
  work_item_id: string
  state: ItemState
  stage?: string | null
  step?: string | null
  at?: string | null
  waiting?: WaitingFor
  waiting_for_labels?: string[]
  labels: Record<string, boolean>
  started_at: string
  last_activity: string
  workflow_version: string
  delivered_at?: string
  abandoned_at?: string
  abandoned_at_step?: string | null
  abandoned_why?: string
  /** An open work item that was stopped (issue #54): `stopped <when>: <why>`. */
  stopped?: string
  /** An open work item a session holds (issue #54): `held by a session, last active <when>`. */
  held?: string
}

export interface FoundWorkItems {
  items: WorkItemRow[]
  more: number
  not_shown: Partial<Record<ItemState, number>>
  note?: string
}

const STALE_OWNER_NOTE =
  'waiting "owner" is as Drillmaster last knew it: Owner may have answered in chat since; work_item_status reads it.'

/** A Drillmaster tool's own call, in a trace: not work on the item. Under any name it went by, with or without its MCP prefix. */
const DRILLMASTER_TOOL = /(?:^|__)(workflow_\w+|work_\w+|viewer_open|drillmaster_upgrade)$/

/** The decisions on a work item, which count as activity with its moves. Drillmaster's background records don't. */
const DECISIONS: ReadonlySet<DrillmasterEvent['type']> = new Set(['gate_verdict', 'step_skip_decided', 'work_item_updated', 'work_item_delivered', 'work_item_abandoned'])

/** One pass over the events: each work item's last activity, and when it was delivered. */
function activityOf(events: readonly DrillmasterEvent[]) {
  const last = new Map<string, string>()
  const deliveredAt = new Map<string, string>()
  for (const event of events) {
    if (!('work_item_id' in event) || !event.work_item_id) continue
    const id = event.work_item_id
    if (event.type === 'work_item_delivered' && !deliveredAt.has(id)) deliveredAt.set(id, event.at)
    const counts = ITEM_MOVES.has(event.type) || DECISIONS.has(event.type) || (event.type === 'work_trace' && !(event.tool && DRILLMASTER_TOOL.test(event.tool)))
    if (counts && event.at > (last.get(id) ?? '')) last.set(id, event.at)
  }
  return { last, deliveredAt, sessions: sessionsLastActive(events) }
}

const words = (text: string | undefined) => (text ?? '').toLowerCase().split(/\s+/).filter(Boolean)
const stepLabel = (stage: number, step: number, name: string) => `${stage}.${step} ${name}`

/** Where an active work item is, as the viewer shows it, in its own version: null past its last step. */
function positionOf(item: WorkItemState, workflow: WorkflowDocument): Position | null {
  if (item.status !== 'active' || item.stage === null || item.step === null) return null
  if (item.pending_gate) return { stage: item.pending_gate.stage, step: item.pending_gate.step }
  const position = firstApplyingPosition(workflow, { stage: item.stage, step: item.step }, labelValuesOf(workflow, item.labels))
  return position.stage === null ? null : position
}

/** A step's place in the latest version, by its GUID; the built-in step by position. */
interface LatestPlace {
  stepGuid: string | null
  stageGuid: string | null
  at: string | null
  builtIn: boolean
}

function latestPlaceOf(latest: WorkflowDocument | undefined, workflow: WorkflowDocument, position: Position): LatestPlace {
  const guid = stepGuidAt(workflow, position.stage!, position.step!)
  if (position.stage === 0 && !guid) return { stepGuid: null, stageGuid: null, at: '0.1', builtIn: true }
  const stage = latest?.stages.find((candidate) => candidate.steps.some((candidate) => candidate.guid === guid))
  const step = stage?.steps.find((candidate) => candidate.guid === guid)
  return { stepGuid: guid ?? null, stageGuid: stage?.guid ?? null, at: stage && step ? `${stage.n}.${step.n}` : null, builtIn: false }
}

function waitingOf(item: WorkItemState, position: Position | null, labelWaits: readonly string[]): WaitingFor | undefined {
  if (item.status === 'delivered' && !item.post_mortems.includes('agent')) return 'post_mortem'
  if (item.status !== 'active') return undefined
  if (item.pending_gate?.gate === 'owner' || item.pending_skip?.decided_by === 'owner') return 'owner'
  if (item.pending_gate?.review_failed) return 'agent'
  if (item.pending_gate || item.pending_skip) return 'drillmaster'
  if (labelWaits.length) return 'labels'
  if (position === null) return 'deliver'
  return 'none'
}

interface Candidate {
  item: WorkItemState
  row: WorkItemRow
  place: LatestPlace | null
}

function candidateOf(state: ProjectState, item: WorkItemState, activity: ReturnType<typeof activityOf>): Candidate {
  const workflow = workflowOfWorkItem(state, item)
  const position = positionOf(item, workflow)
  const place = position ? latestPlaceOf(state.workflow, workflow, position) : null
  const labelWaits = item.status === 'active' ? [...new Set(waitingForLabelsOf(state, item).map((wait) => wait.name))] : []
  const waiting = waitingOf(item, position, labelWaits)
  const named = (stage: number, step: number) => {
    const found = workflow.stages.find((candidate) => candidate.n === stage)
    const name = found?.steps.find((candidate) => candidate.n === step)?.name
    return { stage: found ? `${found.n} ${found.name}` : null, step: name ? stepLabel(stage, step, name) : null }
  }
  const common = {
    key: item.key,
    title: item.title,
    summary: oneLineSummaryOf(item.description),
    work_item_id: item.work_item_id,
    state: item.status,
  }
  const tail = {
    labels: Object.fromEntries(namedLabelsOf(state, item).map((label) => [label.name, label.value])),
    started_at: item.started_at,
    last_activity: activity.last.get(item.work_item_id) ?? item.started_at,
    workflow_version: item.workflow_version,
  }
  let row: WorkItemRow
  if (item.status === 'active') {
    const shown = position ? named(position.stage!, position.step!) : { stage: null, step: null }
    row = { ...common, ...shown, at: place?.at ?? null, waiting, ...(labelWaits.length ? { waiting_for_labels: labelWaits } : {}), ...holdingOf(item, activity.sessions), ...tail }
  } else if (item.status === 'delivered') {
    row = { ...common, ...(waiting ? { waiting } : {}), ...tail, delivered_at: activity.deliveredAt.get(item.work_item_id) ?? tail.last_activity }
  } else {
    const stopped = item.abandoned
    const stoppedAt = stopped && stopped.stage !== null && stopped.step !== null ? named(stopped.stage, stopped.step).step : null
    row = { ...common, ...tail, abandoned_at: stopped?.at ?? tail.last_activity, abandoned_at_step: stoppedAt, abandoned_why: stopped ? firstLine(stopped.why) : '' }
  }
  return { item, row, place }
}

const firstLine = (text: string) => text.trim().split('\n')[0]!.trim()

/** What an `at` entry names in the latest version. */
type AtEntry = { kind: 'step' | 'stage'; guid: string } | { kind: 'built-in' }

function listOfStages(latest: WorkflowDocument) {
  return latest.stages.map((stage) => `${stage.n} ${stage.name} (${stage.steps.map((step) => stepLabel(stage.n, step.n, step.name)).join(', ')})`).join('; ')
}

function atEntryOf(latest: WorkflowDocument | undefined, entry: string): AtEntry {
  const text = entry.trim().replace(/^(stage|step)\s+/i, '')
  if (text === '0' || text === '0.1') return { kind: 'built-in' }
  const stages = latest?.stages ?? []
  const refuse = (why: string) =>
    new Refused(
      `${why} ${stages.length ? `The stages and steps of workflow ${latest!.version}: ${listOfStages(latest!)}.` : `Workflow ${latest?.version ?? ''} has no work stages yet.`.replace('  ', ' ')} "0.1", the built-in step of a workflow version without stages, is always accepted.`,
    )
  const stepMatch = /^(\d+)\.(\d+)$/.exec(text)
  if (stepMatch) {
    const step = stages.find((stage) => stage.n === Number(stepMatch[1]))?.steps.find((candidate) => candidate.n === Number(stepMatch[2]))
    if (!step) throw refuse(`There is no stage or step "${entry}" in the latest workflow.`)
    return { kind: 'step', guid: step.guid }
  }
  if (/^\d+$/.test(text)) {
    const stage = stages.find((candidate) => candidate.n === Number(text))
    if (!stage) throw refuse(`There is no stage or step "${entry}" in the latest workflow.`)
    return { kind: 'stage', guid: stage.guid }
  }
  const byName = stages.filter((stage) => stage.name === text)
  if (byName.length === 1) return { kind: 'stage', guid: byName[0]!.guid }
  if (byName.length > 1) throw new Refused(`Several stages of workflow ${latest!.version} are named "${text}": name it by its number, ${byName.map((stage) => stage.n).join(', ')}.`)
  throw refuse(`There is no stage or step "${entry}" in the latest workflow: a stage is named by its number or its exact name, a step by <stage>.<step>.`)
}

const isAt = (place: LatestPlace | null, entry: AtEntry) => {
  if (!place) return false
  if (entry.kind === 'built-in') return place.builtIn
  return entry.kind === 'step' ? place.stepGuid === entry.guid : place.stageGuid === entry.guid
}

/** The GUID a label name means for a work item: in its own version, else the latest, else a name its row shows. */
function labelGuidFor(state: ProjectState, item: WorkItemState, name: string): string | undefined {
  const own = findVersion(state, item.workflow_version)?.labels.find((label) => label.name === name)
  if (own) return own.guid
  const latest = state.workflow?.labels.find((label) => label.name === name)
  if (latest) return latest.guid
  return namedLabelsOf(state, item).find((label) => label.name === name)?.guid
}

/** Refuses a label name that no workflow version defines and no work item's row shows. */
function refuseUnknownLabels(state: ProjectState, names: readonly string[]) {
  const known = new Set([...state.versions.flatMap((version) => version.labels.map((label) => label.name)), ...Object.values(state.workItems).flatMap((item) => namedLabelsOf(state, item).map((label) => label.name))])
  const unknown = names.filter((name) => !known.has(name))
  if (!unknown.length) return
  const latest = state.workflow?.labels.map((label) => label.name) ?? []
  throw new Refused(`There is no label ${unknown.map((name) => `"${name}"`).join(', ')} in any workflow version.${latest.length ? ` The labels of workflow ${state.workflow!.version}: ${latest.join(', ')}.` : ''}`)
}

/** How an item ranks for `text`: an exact key or id first, then a title holding every word, then the rest. */
function rankOf(item: WorkItemState, query: readonly string[]) {
  if (query.some((word) => (item.key !== null && sameKey(item.key, word)) || item.work_item_id.toLowerCase() === word)) return 0
  const title = item.title.toLowerCase()
  return query.every((word) => title.includes(word)) ? 1 : 2
}

/** The project's work items an agent asks for: every argument narrows the list. */
export function findWorkItems(events: readonly DrillmasterEvent[], query: WorkItemQuery): FoundWorkItems {
  const state = foldState(events)
  const atEntries = query.at?.map((entry) => atEntryOf(state.workflow, entry))
  const labelFilter = Object.entries(query.labels ?? {})
  refuseUnknownLabels(
    state,
    labelFilter.map(([name]) => name),
  )
  const query_ = words(query.text)
  const states = query.states ?? (query.keys ? ITEM_STATES : undefined)
  const activity = activityOf(events)
  const passesAllButStates = (candidate: Candidate) => {
    const { item, row, place } = candidate
    if (query_.length) {
      const haystack = [item.key ?? '', item.work_item_id, item.title, item.description].map((text) => text.toLowerCase())
      if (!query_.every((word) => haystack.some((text) => text.includes(word)))) return false
    }
    if (query.keys && !query.keys.some((key) => item.key !== null && sameKey(item.key, key))) return false
    if (atEntries && !atEntries.some((entry) => isAt(place, entry))) return false
    if (query.waiting && !(row.waiting && query.waiting.includes(row.waiting))) return false
    for (const [name, wanted] of labelFilter) {
      const guid = labelGuidFor(state, item, name)
      if (!guid || (item.labels[guid]?.value ?? null) !== wanted) return false
    }
    return true
  }
  const inStates = (item: WorkItemState) => (states ? states.includes(item.status) : isOpen(item))
  const matching = Object.values(state.workItems)
    .map((item) => candidateOf(state, item, activity))
    .filter(passesAllButStates)
  const notShown: Partial<Record<ItemState, number>> = {}
  for (const { item } of matching.filter((candidate) => !inStates(candidate.item))) notShown[item.status] = (notShown[item.status] ?? 0) + 1
  const shown = matching
    .filter((candidate) => inStates(candidate.item))
    .sort(
      (a, b) =>
        (query_.length ? rankOf(a.item, query_) - rankOf(b.item, query_) : 0) ||
        b.row.last_activity.localeCompare(a.row.last_activity) ||
        a.item.work_item_id.localeCompare(b.item.work_item_id),
    )
  const limit = query.limit ?? DEFAULT_LIMIT
  const items = shown.slice(0, limit).map((candidate) => candidate.row)
  return { items, more: shown.length - items.length, not_shown: notShown, ...(items.some((row) => row.waiting === 'owner') ? { note: STALE_OWNER_NOTE } : {}) }
}

// workflow_find

export interface WorkflowPartsQuery {
  refs?: readonly string[]
  text?: string
  /** As workflow_get takes it: "1.2.0", or a major version as a number. */
  version?: string | number
}

type Link = { ref: string; name: string; gate: WorkStep['gate'] }

const stepRef = (stage: WorkStage, step: WorkStep) => `step ${stage.n}.${step.n}`
const ruleRefOf = (policyName: string, ruleId: string) => `rule ${policyName} ${ruleId}`

/** The label names a condition reads, as refs; none for a condition that doesn't parse. */
function labelRefsOf(condition: string | undefined) {
  if (!condition) return []
  try {
    return labelsOf(parseCondition(condition)).map((name) => `label ${name}`)
  } catch {
    return []
  }
}

/** The parts of one workflow version, with their links both ways. */
function partsOf(workflow: WorkflowDocument) {
  const steps = workflow.stages.flatMap((stage) => stage.steps.map((step) => ({ stage, step })))
  const checkedBy = (policyName: string, ruleId: string): Link[] =>
    steps.filter(({ step }) => step.rules.includes(`${policyName} ${ruleId}`)).map(({ stage, step }) => ({ ref: stepRef(stage, step), name: step.name, gate: step.gate }))
  const rulePart = (policy: WorkflowDocument['policies'][number], rule: WorkflowDocument['policies'][number]['rules'][number]) => ({
    kind: 'rule' as const,
    ref: ruleRefOf(policy.name, rule.id),
    policy: `policy ${policy.name}`,
    rule: rule.rule,
    verified_by: rule.verified_by,
    checked_by: checkedBy(policy.name, rule.id),
  })
  const stepPart = (stage: WorkStage, step: WorkStep) => ({
    kind: 'step' as const,
    ref: stepRef(stage, step),
    name: step.name,
    stage: { ref: `stage ${stage.n}`, name: stage.name },
    instruction: step.instruction,
    gate: step.gate,
    ...(step.skippable ? { skippable: step.skippable } : {}),
    ...(step.update ? { update: step.update } : {}),
    ...(step.if ? { if: step.if } : {}),
    report: step.report,
    rules: step.rules.map((ruleRef) => {
      const [policyName, ruleId] = ruleRef.split(' ')
      const rule = workflow.policies.find((policy) => policy.name === policyName)?.rules.find((candidate) => candidate.id === ruleId)
      return { ref: `rule ${ruleRef}`, rule: rule?.rule ?? null, verified_by: rule?.verified_by ?? null }
    }),
    labels: labelRefsOf(step.if),
    experiments: (workflow.experiments ?? [])
      .filter((experiment) => !experiment.affects || experiment.affects.includes(step.guid))
      .map((experiment) => ({ id: experiment.id, change: experiment.change, ...(experiment.affects ? {} : { affects: 'every step' as const }) })),
  })
  const stagePart = (stage: WorkStage) => ({
    kind: 'stage' as const,
    ref: `stage ${stage.n}`,
    name: stage.name,
    purpose: stage.purpose,
    ...(stage.if ? { if: stage.if } : {}),
    steps: stage.steps.map((step): Link => ({ ref: stepRef(stage, step), name: step.name, gate: step.gate })),
    labels: labelRefsOf(stage.if),
  })
  const labelPart = (label: WorkflowDocument['labels'][number]) => ({
    kind: 'label' as const,
    ref: `label ${label.name}`,
    description: label.description,
    used_by: [...workflow.stages.filter((stage) => labelRefsOf(stage.if).includes(`label ${label.name}`)).map((stage) => `stage ${stage.n}`), ...steps.filter(({ step }) => labelRefsOf(step.if).includes(`label ${label.name}`)).map(({ stage, step }) => stepRef(stage, step))],
  })
  const policyPart = (policy: WorkflowDocument['policies'][number]) => ({
    kind: 'policy' as const,
    ref: `policy ${policy.name}`,
    rules: policy.rules.map((rule) => {
      const { kind: _kind, policy: _policy, ...inline } = rulePart(policy, rule)
      return inline
    }),
  })
  const capturePart = (capture: WorkflowDocument['tool_captures'][number]) => ({ kind: 'capture' as const, ref: `capture ${capture.name}`, command: capture.command, keep: capture.keep })

  /** Every part in the workflow's order, each with its GUID and the texts words are found in. Policies are found by their rules. */
  const all = [
    ...workflow.stages.flatMap((stage) => [
      { kind: 'stage', guid: stage.guid, texts: [stage.name, stage.purpose], part: stagePart(stage) },
      ...stage.steps.map((step) => ({ kind: 'step', guid: step.guid, texts: [step.name, step.instruction, ...step.report, step.gate], part: stepPart(stage, step) })),
    ]),
    ...workflow.policies.flatMap((policy) => [
      { kind: 'policy', guid: policy.guid, texts: [] as string[], part: policyPart(policy) },
      ...policy.rules.map((rule) => ({ kind: 'rule', guid: rule.guid, texts: [rule.rule, rule.verified_by, rule.id, policy.name], part: rulePart(policy, rule) })),
    ]),
    ...workflow.labels.map((label) => ({ kind: 'label', guid: label.guid, texts: [label.name, label.description], part: labelPart(label) })),
    ...workflow.tool_captures.map((capture) => ({ kind: 'capture', guid: capture.guid, texts: [capture.name, capture.command, capture.keep], part: capturePart(capture) })),
  ]
  return all
}

export type WorkflowPart = ReturnType<typeof partsOf>[number]['part']

/** The parts of the workflow that refs name or words find, with their full texts and links both ways. */
export function findWorkflowParts(state: ProjectState, query: WorkflowPartsQuery): { version: string; parts: WorkflowPart[] } {
  if (!state.workflow) throw new WorkflowQueryError('This project has no workflow yet. Owner sets the objective first (/drillmaster:setup, which calls workflow_setup).')
  const found = query.version === undefined ? state.workflow : findVersion(state, toSemver(query.version))
  if (!found) throw new WorkflowQueryError(`There is no workflow version ${query.version}; the latest is ${state.workflow.version}.`)
  const refs = query.refs ?? []
  const query_ = words(query.text)
  if (!refs.length && !query_.length) throw new Refused('workflow_find needs `refs` or `text`: the parts refs name, or the parts words find. workflow_get describes the whole workflow, or one stage.')
  const workflow = withBuiltInStep(found)
  const all = partsOf(workflow)
  const chosen: (typeof all)[number][] = []
  const add = (entry: (typeof all)[number]) => {
    if (!chosen.includes(entry)) chosen.push(entry)
  }
  for (const ref of refs) {
    if (parseRef(ref).kind === 'tool') throw new Refused(`"${ref}" names a Drillmaster tool, not a part of the workflow: workflow_find reads stages, steps, policies, rules, labels and captures.`)
    const resolved = resolveRef(workflow, ref)
    const named = all.filter((entry) => entry.kind === resolved.kind && entry.guid === resolved.guid)
    // An input with options, named as it was before labels, is the labels its options became.
    const options = resolved.kind === 'label' && !named.length ? all.filter((entry) => entry.kind === 'label' && workflow.labels.some((label) => label.guid === entry.guid && label.from_input?.guid === resolved.guid)) : []
    for (const entry of [...named, ...options]) add(entry)
  }
  if (query_.length) {
    for (const entry of all) {
      const texts = entry.texts.map((text) => text.toLowerCase())
      if (query_.every((word) => texts.some((text) => text.includes(word)))) add(entry)
    }
  }
  return { version: found.version, parts: chosen.map((entry) => entry.part) }
}
