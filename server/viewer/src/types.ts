// What the server's viewer API returns (server/src/core/workflowPage.ts, workItemPage.ts, changesPage.ts and drillmasterPage.ts).

export interface WorkItemRef {
  work_item_id: string
  issue: string
  /** An open work item whose work was stopped (issue #54): it stays at its step, marked so. */
  stopped?: true
}

export interface WorkflowPageStep {
  n: number
  guid: string
  name: string
  gate: 'self' | 'drillmaster' | 'owner'
  if: string | null
  when: string | null
  alternative: { input: string; value: string } | null
  here_now: WorkItemRef[]
  waiting_here?: WorkItemRef[]
  marks?: MarkCount[]
  reviews: { passed: number; sent_back: number }
  process: StepProcess
  /** Optional canonical average working time per item (seconds) populated by backend. */
  working_seconds?: number | null
  /** Optional canonical average USD token cost per item populated by backend. */
  cost?: number | null
}

/** What a step asks: the work, how it is checked, and the labels whether it applies reads. */
export interface StepProcess {
  instruction: string
  gate: 'self' | 'drillmaster' | 'owner'
  report: string[]
  skippable: 'self' | 'drillmaster' | 'owner' | null
  update: 'patch' | 'minor' | 'major' | 'none' | null
  when: string | null
  labels: { name: string; description: string }[]
  rules: { ref: string; policy: string; id: string; rule: string; verified_by: string }[]
}

/** A stage the staged change takes out, as it is now, with its steps. */
export interface RemovedStage {
  n: number
  name: string
  steps: { ref: string; name: string }[]
}

/** A step of the workflow after the staged change, marked by how the staged change made it. */
export interface AfterStep extends Omit<WorkflowPageStep, 'here_now' | 'waiting_here' | 'marks' | 'reviews'> {
  mark: 'new' | 'changed' | 'moved' | null
  was_at: string | null
  was: (StepProcess & { name: string }) | null
}

export interface WorkflowPageMeasure {
  name: string
  short: string
  color: string
  definition: string
  show: boolean
}

export interface AfterMeasure extends WorkflowPageMeasure {
  mark: 'new' | 'changed' | null
  was: WorkflowPageMeasure | null
}

export interface AfterStage {
  n: number
  guid: string
  name: string
  purpose: string
  if: string | null
  when: string | null
  mark: 'new' | 'changed' | null
  was?: { name: string; purpose: string; when: string | null } | null
  steps: AfterStep[]
  removed: { ref: string; name: string }[]
}

export interface ToolCaptureLine {
  name: string
  command: string
  keep: string
}

/** The staged change, as the band at the top of the process page names it. */
export interface StagedBand {
  base_version: string
  after_version: string | null
  level: string | null
  does_not_apply: string | null
  workflow_moved: { from: string; to: string } | null
  changes: { n: number; change: string; purpose: string; open_items: 'redo' | 'go_through'; level: string }[]
  /** What Owner expects from the version it makes, or what to watch (issue #66). */
  note: string | null
  hand_in: {
    n: number
    /** The workflow version it makes, which Owner approves by naming (issue #64); null when it can't be told. */
    version: string | null
    review: string
    decided: 'approved' | 'declined' | null
    waiting_for_owner: boolean
  } | null
}

export interface WorkflowPageStage {
  n: number
  guid: string
  name: string
  purpose: string
  if: string | null
  when: string | null
  here_now: WorkItemRef[]
  waiting_here?: WorkItemRef[]
  marks: MarkCount[]
  steps: WorkflowPageStep[]
  /** Optional canonical average working time per item (seconds) populated by backend. */
  working_seconds?: number | null
  /** Optional canonical average USD token cost per item populated by backend. */
  cost?: number | null
}

/** A measure the pages show. */
export interface ShownMeasure {
  name: string
  short: string
  color: string
  definition: string
}

/** How often a shown measure happened in one place, and on which work items. */
export interface MarkCount {
  measure: string
  count: number
  items: WorkItemRef[]
}

/** Agent's question that waits for Owner: an edit Agent wanted to stage, which Owner's yes stages. */
export interface AskedBand {
  ask: string
  edit: 'add' | 'patch' | 'remove'
  change: string | null
  purpose: string | null
  does: string[]
  does_not_apply: string | null
  asked_at: string
}

export interface WorkflowPagePolicyRule {
  guid: string
  id: string
  ref: string
  rule: string
  verified_by: string
  steps: { ref: string; step_guid: string; stage_n: number; step_n: number; stage_name: string; step_name: string }[]
}

export interface WorkflowPagePolicy {
  guid: string
  name: string
  rules: WorkflowPagePolicyRule[]
}

export interface WorkflowPage {
  at: string
  workflow_version: string
  stages: WorkflowPageStage[]
  policies?: WorkflowPagePolicy[]
  delivered: number
  abandoned: number
  waiting_to_deliver: WorkItemRef[]
  /** Open work items at the built-in step 0.1 "do the work", which a workflow with no stages yet gives them. */
  at_built_in_step: WorkItemRef[]
  measures: ShownMeasure[]
  workflow_measures?: WorkflowPageMeasure[]
  no_step: MarkCount[]
  tool_captures: ToolCaptureLine[]
  /** The project's own key format, which a new work item's key must match; null: the built-in formats. */
  key_pattern: string | null
  staged: StagedBand | null
  asked: AskedBand | null
  after: {
    workflow_version: string
    stages: AfterStage[]
    policies?: WorkflowPagePolicy[]
    workflow_measures?: AfterMeasure[]
    removed_measures?: WorkflowPageMeasure[]
    removed_stages: RemovedStage[]
    tool_captures: ToolCaptureLine[]
    key_pattern: string | null
  } | null
}

/** One occurrence of a shown measure on a work item. */
export interface ItemMark {
  measure: string
  at: string
  why: string
  prompts: string[]
}

export interface WorkItemPageStep {
  n: number
  guid: string
  name: string
  gate: 'self' | 'drillmaster' | 'owner'
  if: string | null
  when: string | null
  alternative: { input: string; value: string } | null
  status: 'passed' | 'skipped' | 'here' | 'ahead'
  happened: {
    skip: { by: string; why: string } | null
    verdicts: { at: string; by: string; accepted: boolean; why: string }[]
    reports: { kind: string; text: string; artifacts: WorkItemArtifact[] }[]
    submitted: string | null
    submitted_artifacts: WorkItemArtifact[]
    waiting_for: 'drillmaster' | 'owner' | null
  }
  evidence: {
    self_check: { rule: string; accepted: boolean; evidence: string }[]
    kept_output: { tool: string; name: string; lines: string[] }[]
  }
  calls: { at: string; tool: string; did: string; failed: boolean }[]
  marks: ItemMark[]
  /** Active working time spent on this step in seconds (populated by backend when tracked). */
  working_seconds?: number
  /** USD token cost attributed to this step (null when not tracked per step). */
  cost?: number | null
  /** Token count attributed to this step (null when not tracked per step). */
  tokens?: number | null
}

/** A label check or a call refused for labels not reported, its start's included (issue #39). */
export type ItemLabelRecord =
  | { type: 'labels_checked'; at: string; at_start: boolean; step: string | null; labels: { name: string; value: boolean }[]; accepted: boolean; why: string; error: string | null }
  | { type: 'labels_needed'; at: string; at_start: boolean; step: string | null; labels: { name: string }[]; needed_by: { kind: 'stage' | 'step'; name: string } }

export interface WorkItemPage {
  at: string
  work_item_id: string
  /** How the work item is named: `KEY: title`, the key alone, or the title alone for an old item without a key. */
  issue: string
  key: string | null
  title: string
  /** The labels it reported true: "bug, ui". */
  kind: string | null
  description: string
  status: 'active' | 'delivered' | 'abandoned'
  workflow_version: string
  stages: {
    n: number
    guid: string
    name: string
    steps: WorkItemPageStep[]
    working_seconds?: number
    cost?: number | null
    tokens?: number | null
  }[]
  delivered: { at: string; summary: string | null; artifacts: WorkItemArtifact[]; added_steps: { at: string; text: string; why: string }[]; post_mortems: { author: string; keep: string[]; change: string[] }[] } | null
  /** A work item Owner had abandoned (issue #44): its route's step marked `here` is where it stopped. */
  abandoned: { at: string; why: string; quote: string; step: string | null; post_mortems: { author: string; keep: string[]; change: string[] }[] } | null
  /** An open work item whose work was stopped (issue #54), until it is resumed. */
  stopped: { at: string; why: string; step: string | null; implicit: boolean } | null
  /** Each stop and take-over of the work item, oldest first (issue #54). */
  holding: { at: string; kind: 'stopped' | 'left' | 'taken_over'; step: string | null; why: string }[]
  measures: ShownMeasure[]
  marks_no_step: ItemMark[]
  /** Each label of its workflow version, then any other it reported; value null for one not reported yet. */
  labels: { name: string; description: string; value: boolean | null }[]
  label_records: ItemLabelRecord[]
  /** The tokens Agent and Drillmaster spent on it (issue #69). */
  tokens: ItemTokensView
  /** Total active working time spent on this work item in seconds (populated by backend when tracked). */
  working_seconds?: number
  measures_judged?: boolean
}

/** One model's tokens, by kind, and what they cost when its price is known (issue #69). */
export interface TokenLine {
  model: string
  speed: 'standard' | 'fast'
  tier?: 'long'
  replies: number
  tokens: number
  kinds: { input: number; output: number; cache_write_5m: number; cache_write_1h: number; cache_read: number; web_search_requests: number }
  cost: number | null
}

export interface TokenTotals {
  tokens: number
  cost: number | null
  lines: TokenLine[]
}

export interface ItemTokensView {
  /** Agent's, up to its delivery; null when none of its transcripts was read. */
  agent: TokenTotals | null
  /** Agent's after the delivery, apart: in no measure. */
  agent_after_delivery: TokenTotals | null
  drillmaster: TokenTotals
  drillmaster_calls: number
  /** Why the numbers are partial, when they are. */
  partial: string[]
}

/** The project's running total of tokens on its work items (issue #69). */
export interface ProjectTokens {
  items: number
  agent: TokenTotals
  drillmaster: TokenTotals
  unknown_reviewer_calls: number
}

export interface WorkItemsList {
  measures: ShownMeasure[]
  items: WorkItemsEntry[]
  tokens: ProjectTokens
}

export interface WorkItemsEntry {
  work_item_id: string
  issue: string
  key: string | null
  title: string
  kind: string | null
  summary: string
  status: 'active' | 'delivered' | 'abandoned'
  started_at: string
  at_step: string | null
  /** Where an open item's work was stopped (issue #54), until it is resumed. */
  stopped_at: string | null
  marks: { measure: string; count: number }[]
}

export interface WorkflowEdit {
  what: 'new' | 'changed' | 'moved' | 'removed'
  kind: 'step' | 'rule' | 'key_pattern'
  ref: string
  name: string
  was: string | null
}

export interface ChangeRow {
  at: string
  from_version: string | null
  version: string
  change: string
  purpose: string | null
  /** The objective's first measure, on this version's scoreboard and the version before it (issue #66). */
  measure: string | null
  before: number | null
  after: number | null
  counted: number
  scoreboard: Scoreboard | null
  note: string | null
  edits: WorkflowEdit[]
  /** The hand-in it applied, and its changes; no retrospective (issue #64). */
  staged: { hand_in: number; changes: { change: string; purpose: string; open_items: 'redo' | 'go_through' }[] } | null
}

/** How work went on a workflow version (issue #66). */
export interface Scoreboard {
  version: string
  at: string | null
  note: string | null
  delivered: { work_item_id: string; issue: string }[]
  abandoned: number
  measures: { name: string; kind: 'counted' | 'judged'; average: number | null; items: number; before: { version: string; average: number; items: number } | null; definition_changed?: boolean; left_out?: Record<string, number> }[]
  steps: { step: string; rejections: number; occurrences: Record<string, number> }[]
}

export interface Complaint {
  id: string
  at: string
  source: 'agent post mortem' | 'agent impediment' | 'a measure'
  work_item_id: string
  issue: string
  text: string
}

export interface DrillmasterPage {
  /** Each tool's complaints, newest first. */
  tools: { tool: string; heard: number; complaints: Complaint[] }[]
  uncovered: Complaint[]
}

export interface ProjectMeasureTrend {
  name: string
  last_5: number | null
  all: number | null
  per_item: { work_item_id: string; issue: string; value: number | null }[]
  by_label: { label: string; options: { option: string; items: number; mean: number | null }[] }[]
}

export interface RetroFindingItem {
  text: string
  refs: { ref: string; guid?: string | null }[]
}

export interface RetrospectiveView {
  retro_id: string
  at: string
  work_items: string[]
  /** The summary built from the log, and Agent's analysis and proposals once recorded (issue #66). */
  summary: string
  analysis?: string
  noted_proposals?: RetroFindingItem[]
  /** The versions applied after it until the next retrospective, by time (issue #64). */
  applied: {
    version: string
    at: string
    hand_in?: number
    changes?: { change: string; purpose: string }[]
  }[]
}

export interface ProjectView {
  summary: {
    id: string
    dir: string
    objective: string
    workflow_version: string
    work_items: number
    active: number
    abandoned: number
    last_activity: string | null
  }
  measures: ProjectMeasureTrend[]
  work_items: { work_item_id: string; issue: string; status: string }[]
  retrospectives: RetrospectiveView[]
}

export interface WorkItemArtifact {
  name: string
  path?: string
  media_type?: string
  bytes?: number
}

/** A raw gathered event returned in `WorkItemDetailView.timeline` (secrets stripped by the server). */
export interface WorkItemTimelineEvent {
  id: string
  at: string
  type: string
  workflow_version?: string
  drillmaster_version?: string
  writer?: string
  work_item_id?: string | null
  session_id?: string
  stage?: number | null
  step?: number | null
  step_guid?: string
  [key: string]: unknown
}

export interface WorkItemDetailView {
  item: {
    work_item_id: string
    issue: string
    pr?: string | null
    artifacts?: (WorkItemArtifact | string)[]
  }
  workflow?: {
    version: string
    stages: { n: number; guid: string; name: string; steps: { n: number; guid: string; name: string }[] }[]
  }
  timeline?: WorkItemTimelineEvent[]
}

export interface ComponentHistoryEntry {
  id: string
  at: string
  type: string
  work_item_id: string | null
  text: string
}

export interface ComponentHistory {
  guid: string
  kind: string
  current: { kind: string; name: string; ref: string; guid: string; title?: string } | null
  versions: {
    version: string
    at: string
    reason: string
    name: string | null
    definition: Record<string, unknown> | null
    change: 'added' | 'changed' | 'same' | 'removed'
  }[]
  feedback: ComponentHistoryEntry[]
  activity: ComponentHistoryEntry[]
}
