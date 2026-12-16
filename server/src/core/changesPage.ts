import type { DrillmasterEvent, RetrospectiveRan, WorkflowChanged } from './events.js'
import { judgeExperiment } from './experiments.js'
import { measureDeliveredItems } from './measures.js'
import { stepName } from './refs.js'
import { scoreboardsOf, type Scoreboard } from './scoreboards.js'
import { foldState } from './state.js'
import { canonicalJson, stepUnchanged } from './updates.js'
import type { WorkflowDocument } from './workflow.js'

export interface WorkflowEdit {
  what: 'new' | 'changed' | 'moved' | 'removed'
  /** key_pattern: the project's own key format (issue #39); its name is the pattern, and a changed one's was the pattern before. */
  kind: 'step' | 'rule' | 'key_pattern'
  ref: string
  name: string
  was: string | null
}

export interface ChangeRow {
  at: string
  /** Null for an event written before Drillmaster recorded the version it was made on. */
  from_version: string | null
  version: string
  change: string
  purpose: string | null
  hypothesis: string | null
  measure: string | null
  before: number | null
  before_sd: number | null
  /** How many work items the baseline came from, when fewer than five: a weak baseline. */
  before_items: number | null
  after: number | null
  counted: number
  judge_after: number | null
  /** An experiment's verdict, for a version before 0.24 that opened one; null since (issue #66). */
  outcome: 'significant' | 'below target' | 'not significant' | 'insufficient data' | null
  /** The version opened an experiment, before 0.24: the measure, before and after are the experiment's. Otherwise they are the scoreboard's, on the objective's first measure. */
  experiment: boolean
  /** How work went on the version (issue #66). */
  scoreboard: Scoreboard | null
  /** What Owner expects from the version, or what to watch. */
  note: string | null
  edits: WorkflowEdit[]
  /** The staged change it applied: each change with its purpose, and what it meant for open work items. Null for a version from before staging. */
  /** The hand-in it applied, and its changes; no retrospective (issue #64). */
  staged: { hand_in: number; changes: { change: string; purpose: string; open_items: 'redo' | 'go_through' }[] } | null
}

const stepsOf = (workflow: WorkflowDocument) => workflow.stages.flatMap((stage) => stage.steps.map((step) => ({ ref: stepName(stage.n, step.n), step })))
const rulesOf = (workflow: WorkflowDocument) => workflow.policies.flatMap((policy) => policy.rules.map((rule) => ({ ref: `${policy.name} ${rule.id}`, rule })))

export function workflowEdits(from: WorkflowDocument, to: WorkflowDocument): WorkflowEdit[] {
  const edits: WorkflowEdit[] = []
  const stepsBefore = stepsOf(from)
  for (const { ref, step } of stepsOf(to)) {
    const earlierStep = stepsBefore.find((candidate) => candidate.step.guid === step.guid)
    if (!earlierStep) edits.push({ what: 'new', kind: 'step', ref: `step ${ref}`, name: step.name, was: null })
    else if (!stepUnchanged(from, to, step.guid)) edits.push({ what: 'changed', kind: 'step', ref: `step ${ref}`, name: step.name, was: earlierStep.ref !== ref ? `step ${earlierStep.ref}` : null })
    else if (earlierStep.ref !== ref) edits.push({ what: 'moved', kind: 'step', ref: `step ${ref}`, name: step.name, was: `step ${earlierStep.ref}` })
  }
  const stepGuidsAfter = new Set(stepsOf(to).map(({ step }) => step.guid))
  for (const { ref, step } of stepsBefore) if (!stepGuidsAfter.has(step.guid)) edits.push({ what: 'removed', kind: 'step', ref: `step ${ref}`, name: step.name, was: null })
  const rulesBefore = rulesOf(from)
  for (const { ref, rule } of rulesOf(to)) {
    const earlierRule = rulesBefore.find((candidate) => candidate.rule.guid === rule.guid)
    if (!earlierRule) edits.push({ what: 'new', kind: 'rule', ref: `rule ${ref}`, name: rule.rule, was: null })
    else if (canonicalJson(earlierRule.rule) !== canonicalJson(rule)) edits.push({ what: 'changed', kind: 'rule', ref: `rule ${ref}`, name: rule.rule, was: null })
  }
  const ruleGuidsAfter = new Set(rulesOf(to).map(({ rule }) => rule.guid))
  for (const { ref, rule } of rulesBefore) if (!ruleGuidsAfter.has(rule.guid)) edits.push({ what: 'removed', kind: 'rule', ref: `rule ${ref}`, name: rule.rule, was: null })
  const [patternBefore, patternAfter] = [from.key_pattern, to.key_pattern]
  if (patternBefore !== patternAfter) {
    const ref = 'key pattern'
    if (patternBefore === undefined) edits.push({ what: 'new', kind: 'key_pattern', ref, name: patternAfter!, was: null })
    else if (patternAfter === undefined) edits.push({ what: 'removed', kind: 'key_pattern', ref, name: patternBefore, was: null })
    else edits.push({ what: 'changed', kind: 'key_pattern', ref, name: patternAfter, was: patternBefore })
  }
  return edits
}

export function changesView(events: readonly DrillmasterEvent[], at?: string): ChangeRow[] {
  const eventsUntilAt = at ? events.filter((event) => event.at <= at) : events
  const state = foldState(eventsUntilAt)
  const deliveredItems = measureDeliveredItems(eventsUntilAt)
  const retrospectives = eventsUntilAt.filter((event): event is RetrospectiveRan => event.type === 'retrospective_ran')
  const scoreboards = new Map(scoreboardsOf(eventsUntilAt).map((scoreboard) => [scoreboard.version, scoreboard]))
  // Each change adds one version after the project's first workflow: the i-th runs from version i to
  // version i + 1, also for events written before they recorded the version they were made on.
  const eventsSinceStart = eventsUntilAt.slice(eventsUntilAt.findLastIndex((event) => event.type === 'project_initialized') + 1)
  const changes = eventsSinceStart.filter((event): event is WorkflowChanged => event.type === 'workflow_changed')
  return changes
    .flatMap((change, index): ChangeRow[] => {
      const from = state.versions[index]
      const to = state.versions[index + 1]
      // Writing the first steps, as setup or a seed does, changes nothing that was there.
      if (!from || !to || from.stages.length === 0) return []
      const proposal = retrospectives.find((retro) => retro.retro_id === change.retro_id)?.proposals.find((candidate) => candidate.id === change.proposal)
      const experiment = to.experiments.find((candidate) => candidate.version === to.version)
      const verdict = experiment ? judgeExperiment(experiment, deliveredItems, [], to) : undefined
      const scoreboard = scoreboards.get(to.version) ?? null
      // Without an experiment, the headline is the objective's first measure on this version and on the one before.
      const headline = scoreboard?.measures.find((measure) => measure.name === to.objective.measures[0])
      return [{
        at: change.at,
        from_version: change.workflow_version ?? null,
        version: to.version,
        change: change.reason,
        purpose: proposal?.purpose ?? (change.staged ? (experiment?.purpose ?? change.staged.experiment_purpose ?? (change.staged.changes.length === 1 ? change.staged.changes[0]!.purpose : null)) : null),
        hypothesis: experiment?.hypothesis || proposal?.hypothesis || null,
        measure: experiment?.measure ?? headline?.name ?? null,
        before: verdict ? verdict.baseline : (headline?.before?.average ?? null),
        before_sd: verdict?.baseline_sd ?? null,
        before_items: verdict ? (verdict.baseline_items ?? null) : (headline?.before?.items ?? null),
        after: verdict ? verdict.mean : (headline?.average ?? null),
        counted: verdict ? Math.min(verdict.counted, verdict.judge_after) : (headline?.items ?? 0),
        judge_after: verdict?.judge_after ?? null,
        outcome: !verdict ? null : verdict.status === 'running' ? 'insufficient data' : !verdict.null_rejected ? 'not significant' : verdict.target_met ? 'significant' : 'below target',
        experiment: Boolean(verdict),
        scoreboard,
        note: change.staged?.note ?? null,
        edits: workflowEdits(from, to),
        staged: change.staged ? { hand_in: change.staged.hand_in, changes: change.staged.changes } : null,
      }]
    })
    .reverse()
}
