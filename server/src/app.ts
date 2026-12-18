import { AsyncLocalStorage } from 'node:async_hooks'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { z } from 'zod'
import { ACCEPTED_ARTIFACTS, InvalidArtifact, isArtifactName, MAX_ARTIFACT_BYTES, readArtifactFromWorkFolder } from './adapters/artifacts.js'
import { defaultFolderOf, projectKey, readArtifactsAllowed } from './adapters/projects.js'
import { RepositoryConflict, RepositoryPublisher, type KeyedEvent } from './adapters/repositoryPublisher.js'
import { strictlyIncreasing } from './core/eventOrder.js'
import { gitBlobId, isPublishMoment } from './core/repositoryLayout.js'
import { compareVersions as compareSemver } from './core/versions.js'
import { REPORT_KINDS, type DrillmasterEvent, type GateSubmitted, type MeasureJudgement, type ReportedLabel, type NewEvent, type StepSkipRequested } from './core/events.js'
import { findWorkflowParts, findWorkItems, ITEM_STATES, MAX_LIMIT, WAITING_FOR } from './core/find.js'
import { ANSWER_LIMIT, COUNT_BY, DECIDERS, MAX_LIMIT as MAX_QUERY_LIMIT, OWNER_WORD_ROLES, queryLog, QueryRefused, type LogQuery } from './core/logQuery.js'
import { COUNT_BY_KINDS, FILTER_KINDS, NAMED_ONLY_KINDS, RECORD_GROUPS, RECORD_KINDS, SUM_KINDS } from './core/records.js'
import { FEEDBACK_REFS_HELP, FeedbackInput, resolveFeedback } from './core/feedback.js'
import { handleHook, HOOK_EVENTS, TRANSCRIPT_READ_HOOKS, type HookPayload } from './core/hooks.js'
import { nodeTranscriptFiles } from './adapters/transcriptFiles.js'
import { readSessionTranscripts, sessionsToSweep, type TranscriptReaderHost } from './transcriptReading.js'
import { itemsWaitingForMeasures } from './core/judgedMeasures.js'
import { averageMeasure, COUNTED_MEASURES, currentMeasureName, eventsOfWorkItem, lastItemsWithMeasure, judgedMeasuresOf, measureDeliveredItems, STEP_NOT_RECORDED } from './core/measures.js'
import {
  buildMeasuresPrompt,
  buildStageReviewPrompt,
  deliveredSinceLastRetro,
  InvalidChange,
  levelOfOps,
  MEASURES_REVIEW_KIND,
  readMeasuresAnswer,
  readStageReviewAnswer,
  retrospectiveDue,
  STAGE_REVIEW_KIND,
  stagedTitle,
  toRetroView,
  WORKFLOW_OP_REFERENCE,
  WorkflowOp,
} from './core/retro.js'
import { applyStagedChanges, checkEdit, checkRebase, goThroughSteps, handInName, handInVersion, namesVersion, stagedAskEffect } from './core/stage.js'
import { ownerWordsIn, wordsOfTrace, type OwnerWords } from './core/ownerWords.js'
import { placeOfQuote } from './core/stagingWords.js'
import { callOfEdit, decideOwnerQuestion, itemAbandonQuestion, MAX_EDIT_OPS_LENGTH, pendingOwnerQuestions, type ChatDecision, stagedDropQuestion, stagedEditKey, stagedEditOf, stagedEditQuestion, stagedEditWords, wordsKeyOf, wordsWindowOf, type OwnerQuestion, type StagedEdit } from './core/questions.js'
import { InvalidReference, parseRef, refOfGuid, resolveRef, stepPosition } from './core/refs.js'
import * as render from './core/render.js'
import {
  buildGatePrompt,
  buildLabelsPrompt,
  buildOwnerWordsPrompt,
  buildSkipPrompt,
  OWNER_WORDS_REVIEW_KIND,
  readOwnerWordsAnswer,
  whyInAdvanceDoesNotCount,
  readUndecidedReasons,
  readSkipAnswer,
  SKIP_REVIEW_KIND,
  GATE_REVIEW_KIND,
  InvalidAnswer,
  LABELS_REVIEW_KIND,
  readGateAnswer,
  readLabelsAnswer,
  labelRecordsOf,
  startRecordsOf,
  type LabelsAnswer,
  type LabelsToCheck,
} from './core/review.js'
import { InvalidKey, nameOf, parseTitle, sameKey, withoutWorkItemId } from './core/issueKey.js'
import { isOldToolName, OLD_TOOL_NAMES } from './core/toolNames.js'
import { ownerKeyCandidatesOf } from './core/ownerInputs.js'
import { UnavailableReviewer } from './adapters/reviewers.js'
import {
  findVersion,
  findWorkItemByTokenHash,
  foldState,
  namedLabelsOf,
  type WorkItemState,
  viewWorkflow,
  WorkflowQueryError,
  workReportsOf,
  workTracesOf,
  type ProjectState,
} from './core/state.js'
import { componentHistory } from './core/history.js'
import * as views from './core/views.js'
import { changesView, workflowEdits } from './core/changesPage.js'
import { drillmasterPageView } from './core/drillmasterPage.js'
import { retroSummary } from './core/retroSummary.js'
import { scoreboardOf, stepLabel } from './core/scoreboards.js'
import { itemTokensView, projectTokens } from './core/tokenViews.js'
import { workItemPageView, workItemsListView, workItemStepsOf } from './core/workItemPage.js'
import { workingSecondsOf } from './core/workingTime.js'
import { workflowPageView } from './core/workflowPage.js'
import * as work from './core/work.js'
import { MEASURE_COLORS, parseWorkflowZero, toSemver, type WorkflowDocument } from './core/workflow.js'
import { heldBecause, isUpgradeCommand, pinNotice, UPGRADE_SKILL } from './pins.js'
import { ReviewerFailure, type DrillmasterRepositoryPlace, type Ports, type ProjectRef, type ReviewRequest, type ReviewResult } from './ports.js'
import { LogNotLoaded, ProjectLog, stateDifference, type LogSource } from './projectLog.js'
import { VERSION } from './version.js'

/** Drillmaster's one call on a delivered work item, which judges its measures (issue #66). */
const MEASURES_TIMEOUT_MS = 180_000
/** How many delivered work items one background job judges the measures of, at most. */
const MAX_JUDGED_AT_ONCE = 5
const RETROSPECTIVE_TIMEOUT_MS = 300_000
const MAX_LAST_REPORTS = 200
const MAX_ARTIFACTS = 10
const NO_WORKFLOW_YET = 'This project has no workflow yet. Owner sets the objective first (/drillmaster:setup, which calls workflow_setup).'
export const NOT_A_PROJECT = 'This folder is not a Drillmaster project: it has no .drillmaster file. Owner sets it up with /drillmaster:setup, which is the only thing Drillmaster does here until then.'
const UNKNOWN_TOKEN = 'Unknown token. Use the agent_token that work_item_start or work_item_resume returned last.'

export class UserError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message)
  }
}

export interface ToolDefinition {
  name: string
  description: string
  inputSchema: { type: 'object'; properties: Record<string, unknown>; required?: string[] }
}

/** A tool's answer: text, and for an artifact read (issue #74) an image or a file's bytes. */
export type ToolContent =
  | { type: 'text'; text: string }
  | { type: 'image'; data: string; mimeType: string; text?: never }
  | { type: 'resource'; resource: { uri: string; mimeType: string; blob: string }; text?: never }

export interface ToolResult {
  content: ToolContent[]
  structuredContent?: Record<string, unknown>
  isError?: boolean
}

interface KnownVersions {
  workflow?: string
  items: Map<string, string>
}

export interface DrillmasterOptions {
  recordRawHookPayloads?: boolean
  /** Who this server writes as in Drillmaster repositories, and where it keeps each project's clone. */
  repositories?: { writer: string; projectsRoot: string }
  /** Compare every in-memory log with a fresh read and fold, and freeze what it hands out (issue #59). Default: DRILLMASTER_CHECK_LOG=1. */
  checkLog?: boolean
  /**
   * Whether this server may take pushed events and artifacts off the machine now (issue #68):
   * false once it stops or another server claims the project. Default: always.
   */
  mayTrim?: () => boolean
  /** How long a session start waits for the read of the project's pin. Default: 5 s (tests make it short). */
  pinReadAtSessionStartMs?: number
}

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

const StageRefArg = z.union([z.string().min(1), z.number().int().positive()]).transform(String)
const StepRefArg = z.string().min(1)

const WorkflowGetArgs = z
  .object({
    stage: StageRefArg.optional(),
    full: z.boolean().optional(),
    version: z.union([z.string(), z.number().int().nonnegative()]).optional(),
  })
  .strict()

const tokenField = z.string().min(1)
const textField = z.string().min(1)
/** Labels a call reports: a patch of the work item's labels, `{name: true|false}` (issue #39). */
const LabelsArg = z.record(z.string().min(1), z.boolean())
const ArtifactsArg = z.array(textField).max(MAX_ARTIFACTS)

const WorkItemStartArgs = z.object({ key: z.string(), title: z.string(), description: textField, labels: LabelsArg.optional(), target_stage: StageRefArg.optional() }).strict()
const WorkItemResumeArgs = z.object({ key: z.string().optional(), work_item_id: z.string().min(1).optional(), target_stage: StageRefArg.optional() }).strict()
const WorkItemUpdateArgs = z.object({ token: tokenField, patch: z.object({ key: z.string().optional(), title: z.string().optional(), description: textField.optional() }).strict(), why: z.string().optional() }).strict()
const WorkItemSkipArgs = z.object({ token: tokenField, step: StepRefArg, why: textField, labels: LabelsArg.optional() }).strict()
const WorkItemReportArgs = z.object({ token: tokenField, kind: z.enum(REPORT_KINDS), text: textField, step: StepRefArg.optional(), why: z.string().optional(), artifacts: ArtifactsArg.optional() }).strict()
const WorkItemGateArgs = z
  .object({
    token: tokenField,
    step: StepRefArg,
    text: textField,
    self_check_report: z.array(z.object({ rule: z.string().min(1), accepted: z.boolean(), evidence: textField }).strict()).default([]),
    labels: LabelsArg.optional(),
    artifacts: ArtifactsArg.optional(),
  })
  .strict()
/** Agent's short post mortem (issue #66). experiment_reflections is read only to refuse it with its fix. */
const PostMortemArg = z.object({ keep: z.array(FeedbackInput), change: z.array(FeedbackInput), experiment_reflections: z.array(z.unknown()).optional() }).strict()
/** Experiments went in 0.24 (issue #66), and their reflections with them. */
function postMortemOf(postMortem: z.infer<typeof PostMortemArg>) {
  if (postMortem.experiment_reflections !== undefined) throw new UserError('post_mortem is {keep, change}; drop experiment_reflections.')
  return postMortem
}
const WorkItemDeliverArgs = z.object({ token: tokenField, post_mortem: PostMortemArg }).strict()
const WorkItemStopArgs = z.object({ token: tokenField, why: z.string() }).strict()
const WorkItemAbandonArgs = z.object({ key: z.string().optional(), work_item_id: z.string().min(1).optional(), why: z.string(), post_mortem: PostMortemArg }).strict()

const SetupArgs = z
  .object({
    objective: z.string().min(1),
    measures: z.array(z.string()).min(1),
    define_measures: z.array(z.unknown()).optional(),
    drillmaster_repository: z.string().min(1),
    folder: z.string().regex(/^[A-Za-z0-9_-]+$/, 'a folder name has letters, digits, _ and - only').optional(),
  })
  .strict()
/**
 * {} runs a retrospective; {retro_id} reads one as recorded; {retro_id, analysis, proposals} records
 * Agent's analysis and proposals for it (issue #66).
 */
const RetroArgs = z
  .object({ retro_id: z.string().min(1).optional(), analysis: z.string().min(1).optional(), proposals: z.array(FeedbackInput).optional() })
  .strict()
  .refine((args) => (args.analysis === undefined) === (args.proposals === undefined), 'Record a retrospective with both analysis and proposals: workflow_retrospective({retro_id, analysis, proposals}).')
  .refine((args) => args.retro_id !== undefined || args.analysis === undefined, 'Name the retrospective you record: workflow_retrospective({retro_id, analysis, proposals}).')

const OpenItemsArg = z.enum(['redo', 'go_through'])
const ChangeNumber = z.number().int().positive()
const OpsArg = z.array(z.unknown()).min(1)
const PATCHED_FIELDS = ['change', 'purpose', 'ops', 'open_items'] as const
/** What a patch of one staged change changes: only the fields it gives. */
const PatchArg = z
  .object({ change: z.string().min(1).optional(), purpose: z.string().min(1).optional(), ops: OpsArg.optional(), open_items: OpenItemsArg.optional() })
  .strict()
  .refine((patch) => Object.keys(patch).length > 0, `A patch changes at least one of ${PATCHED_FIELDS.slice(0, -1).join(', ')} and ${PATCHED_FIELDS.at(-1)}.`)
const StageArgs = z.discriminatedUnion('action', [
  z.object({ action: z.literal('add'), change: z.string().min(1), purpose: z.string().min(1), ops: OpsArg, open_items: OpenItemsArg }).strict(),
  z.object({ action: z.literal('patch'), n: ChangeNumber, patch: PatchArg }).strict(),
  z.object({ action: z.literal('remove'), n: ChangeNumber }).strict(),
  z.object({ action: z.literal('show') }).strict(),
  z.object({ action: z.literal('hand_in') }).strict(),
  z.object({ action: z.literal('rebase'), changes: z.array(z.object({ n: ChangeNumber, ops: OpsArg }).strict()).optional() }).strict(),
  z.object({ action: z.literal('apply') }).strict(),
  z.object({ action: z.literal('drop') }).strict(),
  z.object({ action: z.literal('note'), text: z.string() }).strict(),
])
type StageArgs = z.infer<typeof StageArgs>

const PATCH_CALL = 'workflow_stage({action: "patch", n, patch: {change?, purpose?, ops?, open_items?}})'

/**
 * Why a call the tools took before 0.15 is refused, giving the call to make now (issue #39): no
 * old action stays as an alias, as the plugin ships the server and the skills together. Undefined
 * for any other call.
 */
export function refusalOfOldCall(toolName: string, toolArgs: unknown): string | undefined {
  const args = (typeof toolArgs === 'object' && toolArgs !== null ? toolArgs : {}) as Record<string, unknown>
  if (isOldToolName(toolName)) return refusalOfOldTool(toolName)
  const oldFields = Object.keys(OLD_FIELDS[toolName] ?? {}).filter((field) => field in args)
  if (oldFields.length) {
    return `${toolName} takes no ${oldFields.join(', ')} now: ${oldFields.map((field) => OLD_FIELDS[toolName]![field]).join('; ')}. Call ${WORK_CALLS[toolName]}.`
  }
  if (toolName === 'workflow_retrospective' && 'action' in args) {
    return args.action === 'setup'
      ? 'workflow_retrospective has no setup action now: call workflow_setup({objective, measures, define_measures?, drillmaster_repository, folder?}). The retrospective itself is workflow_retrospective({}).'
      : 'workflow_retrospective takes no action now: call workflow_retrospective({}) to run it, workflow_retrospective({retro_id}) to read one, or workflow_retrospective({retro_id, analysis, proposals}) to record your analysis and proposals.'
  }
  if (toolName !== 'workflow_stage') return undefined
  if (args.action === 'amend') return `workflow_stage has no amend action now: call ${PATCH_CALL}, giving only what changes.`
  const outside = PATCHED_FIELDS.filter((field) => field in args)
  if (args.action === 'patch' && outside.length) return `A patch takes what changes in \`patch\`: ${PATCH_CALL}, not ${outside.join(', ')} beside it.`
  return undefined
}

/** The work tools' calls, as a refusal of an old call shows them. */
const WORK_CALLS: Record<string, string> = {
  work_item_start: 'work_item_start({key, title, description, labels?, target_stage?})',
  work_item_resume: 'work_item_resume({key} or {work_item_id}, with target_stage? beside it)',
  work_item_update: 'work_item_update({token, patch: {key?, title?, description?}, why?})',
  work_item_skip: 'work_item_skip({token, step, why, labels?})',
  work_item_report: 'work_item_report({token, kind, text, step?, why?, artifacts?})',
  work_item_gate: 'work_item_gate({token, step, text, self_check_report?, labels?, artifacts?})',
  work_item_deliver: 'work_item_deliver({token, post_mortem: {keep, change}})',
  work_item_abandon: 'work_item_abandon({key} or {work_item_id}, with why and post_mortem beside it)',
  work_item_stop: 'work_item_stop({token, why})',
  work_item_status: 'work_item_status({token} or {key} or {work_item_id}, with stage? or step? beside it)',
}

const KEY_AND_TITLE = "the work item's key goes in `key` (its ticket's, such as KEE-12 or #12) and what it is in `title`"
const TARGET_STAGE = '`target_stage` names the last stage this session works on (left out, the whole work item)'
const LABELS = 'labels are `labels: {"<name>": true}` or false'
const IN_TEXT = "the report's `text` says it: a decision's what was chosen and by whom, a question's what was asked and answered"
const NO_DELIVERY_FIELDS = 'the summary is your last accepted gate hand-in, and artifacts go with work_item_report and work_item_gate'

/** The fields the work tools took before 0.15 (issue #39), with where each went. */
const OLD_FIELDS: Record<string, Record<string, string>> = {
  work_item_start: { issue: KEY_AND_TITLE, stages: TARGET_STAGE, inputs: LABELS },
  work_item_resume: { issue: 'a work item resumes by its `key`, or by its `work_item_id`', stages: TARGET_STAGE },
  work_item_report: { chosen: IN_TEXT, by: IN_TEXT, asked: IN_TEXT, answer: IN_TEXT },
  work_item_gate: { self_check: 'the self checks are `self_check_report`', inputs: LABELS },
  work_item_deliver: { pr: NO_DELIVERY_FIELDS, summary: NO_DELIVERY_FIELDS, artifacts: NO_DELIVERY_FIELDS, keep: 'the post mortem goes in `post_mortem`', change: 'the post mortem goes in `post_mortem`', experiment_reflections: 'post_mortem is {keep, change}; drop experiment_reflections' },
  work_item_status: { last: 'work_item_status gives the reports at a step or stage with `step` or `stage`' },
}

/** Why a work tool of before 0.15 is refused, with the call to make now. No old name stays as an alias. */
function refusalOfOldTool(toolName: string) {
  const now = OLD_TOOL_NAMES[toolName]!
  if (!WORK_CALLS[now]) {
    return `${toolName} is gone: labels come with the call that moves the work item, as \`labels: {"<name>": true}\` or false on ${WORK_CALLS.work_item_start}, ${WORK_CALLS.work_item_gate} or ${WORK_CALLS.work_item_skip}. Argue them in a decision report (work_item_report) before the call.`
  }
  const why = now === 'work_item_deliver' ? ' Delivery and your post mortem are one call now.' : ''
  return `${toolName} is now ${now}: the work tools are work_item_* (issue #39).${why} Call ${WORK_CALLS[now]}.`
}

const WorkItemStatusArgs = z
  .object({ token: tokenField.optional(), key: z.string().min(1).optional(), work_item_id: z.string().min(1).optional(), stage: StageRefArg.optional(), step: StepRefArg.optional() })
  .strict()
const WorkItemFindArgs = z
  .object({
    text: z.string().optional(),
    keys: z.array(z.string().min(1)).optional(),
    states: z.array(z.enum(ITEM_STATES)).optional(),
    at: z.array(z.string().min(1)).optional(),
    waiting: z.array(z.enum(WAITING_FOR)).optional(),
    labels: z.record(z.string().min(1), z.boolean().nullable()).optional(),
    limit: z.number().int().min(1).max(MAX_LIMIT).optional(),
  })
  .strict()
const QueryLogsArgs = z
  .object({
    kinds: z.array(z.string().min(1)).optional(),
    ids: z.array(z.string().min(1)).optional(),
    items: z.array(z.string().min(1)).optional(),
    item_less: z.boolean().optional(),
    steps: z.array(z.string().min(1)).optional(),
    rules: z.array(z.string().min(1)).optional(),
    versions: z.array(z.string().min(1)).optional(),
    sessions: z.array(z.string().min(1)).optional(),
    retro: z.string().min(1).optional(),
    retro_items: z.string().min(1).optional(),
    roles: z.array(z.string().min(1)).optional(),
    after_delivery: z.boolean().optional(),
    from: z.string().min(1).optional(),
    to: z.string().min(1).optional(),
    text: z.string().optional(),
    accepted: z.boolean().optional(),
    failed: z.boolean().optional(),
    report_kinds: z.array(z.string().min(1)).optional(),
    tools: z.array(z.string().min(1)).optional(),
    by: z.array(z.string().min(1)).optional(),
    view: z.enum(['records', 'counts', 'measures']).optional(),
    count_by: z.enum(COUNT_BY).optional(),
    sum: z.enum(['tokens', 'cost']).optional(),
    sort_by: z.string().min(1).optional(),
    newest_first: z.boolean().optional(),
    limit: z.number().int().min(1).max(MAX_QUERY_LIMIT).optional(),
    next: z.string().min(1).optional(),
    full: z.boolean().optional(),
    artifact: z.object({ item: z.string().min(1), name: z.string().min(1) }).strict().optional(),
  })
  .strict()
const WorkflowFindArgs = z
  .object({ refs: z.array(z.string().min(1)).optional(), text: z.string().optional(), version: z.union([z.string(), z.number().int().nonnegative()]).optional() })
  .strict()

/** Said where a refusal lists work items: finding one takes no token. */
const FIND_POINTER = 'work_item_find finds work items by words, in any state.'

/** Said in each tool that takes text: every Drillmaster text field is markdown. */
const MARKDOWN_FIELDS = 'Text fields are markdown: paragraphs, lists, `code` for paths, commands and names, **bold** for what matters.'
const MARKDOWN = 'Markdown.'
const tokenProperty = { token: { type: 'string', description: 'Your agent_token from work_item_start or work_item_resume.' } }
const targetStageProperty = {
  type: 'string',
  description: 'The last work stage this session works on, by number or by a name that matches one stage (workflow_get lists them): the session works from where the work item is through the end of that stage. Leave it out to work on the whole work item.',
}
const labelsProperty = (where: string) => ({
  type: 'object',
  additionalProperties: { type: 'boolean' },
  description: `Labels of the work item you report ${where}, by name (workflow_get lists them), each true or false: a patch of what you reported before. A stage or step whose if needs a label not reported waits for it. Drillmaster checks the labels a call adds or changes; argue them in a decision report (work_item_report) before the call.`,
})
const artifactsProperty = {
  type: 'array',
  items: { type: 'string' },
  maxItems: MAX_ARTIFACTS,
  description: `Paths of files in the work folder that show the result, such as screenshots, the changed source and tests, or a diff: ${ACCEPTED_ARTIFACTS}, at most ${MAX_ARTIFACT_BYTES / 1024 / 1024} MB each, not ignored by git.`,
}
const feedbackItemSchema = {
  type: 'object',
  properties: { refs: { type: 'array', items: { type: 'string' }, description: 'What it is about, e.g. "step 1.2", "rule pr 1.1", "tool work_item_deliver".' }, text: { type: 'string', description: MARKDOWN } },
  required: ['refs', 'text'],
}
/** A workflow post mortem, as delivery and an abandon take it. */
const postMortemProperty = (description: string) => ({
  type: 'object',
  description,
  properties: {
    keep: { type: 'array', items: feedbackItemSchema, description: 'What in the workflow helped: a line or two.' },
    change: { type: 'array', items: feedbackItemSchema, description: 'What got in the way, and how to change it: a line or two.' },
  },
  required: ['keep', 'change'],
})
const selfCheckProperty = {
  type: 'array',
  description: 'Exactly one entry per rule the gate checks.',
  items: {
    type: 'object',
    properties: { rule: { type: 'string', description: 'The rule reference, e.g. "test 1.1".' }, accepted: { type: 'boolean' }, evidence: { type: 'string', description: `What shows it, e.g. a command and its output. ${MARKDOWN}` } },
    required: ['rule', 'accepted', 'evidence'],
  },
}

export const TOOLS: ToolDefinition[] = [
  {
    name: 'workflow_get',
    description:
      "Describes the workflow, which is the same for everyone in the project. With no arguments: Owner's objective and measures, the work stages with their purpose and when they apply (if), the work item labels, the current version's scoreboard (the work items delivered on it, each measure's average with the change from the version before and how many items it rests on, and rejections and judged occurrences per step), and the project's key pattern when it sets one (key_pattern: a new work item's key matches it whole). With `stage`: that work stage's work steps, each with its instruction, its work gate, the full text of the rules it checks, and what to report. With `full`: the whole workflow. With `version`: an earlier workflow version, e.g. \"1.0.0\".",
    inputSchema: {
      type: 'object',
      properties: {
        stage: { type: 'string', description: 'The work stage, by number, e.g. "1".' },
        full: { type: 'boolean', description: 'Return the whole workflow.' },
        version: { type: 'string', description: 'An earlier workflow version (major.minor.patch); 0.0.0 is the first.' },
      },
    },
  },
  {
    name: 'workflow_find',
    description: [
      'Returns the parts of the workflow that refs name or words find, each with its full text and its links both ways: the steps that check a rule, the stages and steps whose if reads a label, a step\'s stage, its rules with their text, a stage\'s steps, a policy\'s rules. It changes nothing.',
      'Use it to read the part a ref names (in a retrospective finding, a refusal or Owner\'s feedback), to check a ref before you put it in feedback, and to see what checks a rule or reads a label before a staged change.',
      '`refs`: parts by reference, e.g. "rule pr 1.1", "step 2.1", "stage 2", "policy pr", "label ui", "capture tests". `text`: words that must each appear, without case, in one part\'s text. `version`: an earlier workflow version, e.g. "1.0.0"; the latest by default.',
      'Give refs, text or both: the parts the refs name, in their order, then those the words find. workflow_get describes the whole workflow, or one stage.',
    ].join(' '),
    inputSchema: {
      type: 'object',
      properties: {
        refs: { type: 'array', items: { type: 'string' }, description: 'References to parts, e.g. ["rule pr 1.1", "step 2.1", "label ui"].' },
        text: { type: 'string', description: 'Words to find, e.g. "npm test": each must appear in one part.' },
        version: { type: 'string', description: 'An earlier workflow version (major.minor.patch); the latest by default.' },
      },
    },
  },
  {
    name: 'workflow_setup',
    description: [
      `Once per project, when Owner sets the objective. Creates workflow 0.0.0, which holds only the objective and its measures, in the Drillmaster repository, and writes .drillmaster in the work folder. A measure is one Drillmaster counts (${Object.keys(COUNTED_MEASURES).join(', ')}) or one in define_measures, which Drillmaster judges for each delivered work item from its definition.`,
      MARKDOWN_FIELDS,
    ].join('\n'),
    inputSchema: {
      type: 'object',
      properties: {
        objective: { type: 'string', description: `What Owner wants Drillmaster to achieve with the workflow. ${MARKDOWN}` },
        measures: { type: 'array', items: { type: 'string' }, description: 'The names of the measures of the objective: counted ones, and ones in define_measures.' },
        define_measures: {
          type: 'array',
          description: 'The measures Drillmaster judges, each counting something that should not happen (lower is better).',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', description: 'In plain words, e.g. "policy friction".' },
              short: { type: 'string', description: 'What its ring on the viewer says before the count: 1 to 3 capital letters, e.g. "PF".' },
              color: { type: 'string', enum: [...MEASURE_COLORS], description: 'The colour the viewer draws it in.' },
              definition: { type: 'string', description: `What counts as one occurrence, in Owner's words. ${MARKDOWN}` },
              show: { type: 'boolean', description: "Whether the viewer's pages show where it happened." },
            },
            required: ['name', 'short', 'color', 'definition', 'show'],
          },
        },
        drillmaster_repository: { type: 'string', description: "The private git repository (URL or path) that keeps the project's workflow and history: the Drillmaster repository." },
        folder: { type: 'string', description: "The project's folder in the Drillmaster repository (default: the work folder's name). One repository can hold several projects." },
      },
      required: ['objective', 'measures', 'drillmaster_repository'],
    },
  },
  {
    name: 'workflow_retrospective',
    description: [
      "Owner calls for it: it looks at what has happened since the last retrospective, and you analyse it with Owner and propose changes. It changes nothing.",
      "- {}: runs it and returns a summary built from the log, at once: the work items delivered, abandoned and stopped, rejections per step and rule, skips, Owner's words on work items, the scoreboards and notes of the workflow versions since the last retrospective and of the current one, what is staged, complaints about Drillmaster's tools, and Agent's post mortems. Its `query` names the filters that read the records behind each line with query_logs: `retro` (its time window) and `retro_items` (the work items it counts). Dig into single work items with work_item_find and work_item_status.",
      "- {retro_id, analysis, proposals}: records your analysis and proposals (a list of {refs, text}, each naming what it is about, e.g. \"step 1.2\") once you have talked them through with Owner; recording again replaces them. {retro_id}: reads a retrospective as recorded.",
      "Changing the workflow is its own flow, apart from the retrospective: /drillmaster:stage-workflow-change stages the changes Owner wants, and /drillmaster:commit-workflow-changes hands them in for Owner's approval. It can run at any time, and leaves a staged change as it is.",
      MARKDOWN_FIELDS,
    ].join('\n'),
    inputSchema: {
      type: 'object',
      properties: {
        retro_id: { type: 'string', description: 'The retrospective to read or record, retro_...' },
        analysis: { type: 'string', description: `What you and Owner see in what happened. ${MARKDOWN}` },
        proposals: { type: 'array', items: feedbackItemSchema, description: 'The changes you propose, each naming what it is about.' },
      },
    },
  },
  {
    name: 'workflow_stage',
    description: [
      "Only for changes to the Drillmaster workflow (its stages, steps, gates, policies, rules, labels). When Owner says \"stage\" about files, code or a commit, Owner means git: use git, not this tool. When it is unclear which Owner means, ask.",
      "The staged change: the changes to the Drillmaster workflow that Owner asked for or said yes to, staged one by one in a dialogue at any time (/drillmaster:stage-workflow-change), then handed in, approved by Owner and applied together as one workflow version (/drillmaster:commit-workflow-changes). Each version keeps a scoreboard of how work went on it. It is apart from any retrospective: a retrospective's proposals are only what Owner may ask for. One staged change per project, kept between sessions and machines; Owner sees the Drillmaster workflow after it, marked, on the viewer's process page.",
      '- add {change, purpose, ops, open_items}: stage one change to the Drillmaster workflow, in Owner\'s words where you can: a one-line change, its purpose (the impediment it removes or the better way it delivers), its workflow operations, and what it means for open work items: "redo" (they go back through the steps it touched, at a step that allows the update) or "go_through" (they take it at their next step and keep the steps they passed). Ask Owner which, when it is not clear.',
      "  A change to the Drillmaster workflow is staged only on Owner's own words: Drillmaster reads whether Owner asked for this change, or said yes when you asked (\"Do you want to change the Drillmaster workflow: <change>?\"). A yes stages one change; a line of Owner's that names several changes stages each. Without that, add, patch and remove are refused, and the edit waits as your question: ask it, and Owner's yes stages it at your next workflow_stage call (any action); Owner's no ends it. Never stage a change to the Drillmaster workflow you thought of yourself before Owner said yes to it. Operations over 10000 characters are refused: split the change.",
      '- patch {n, patch: {change?, purpose?, ops?, open_items?}}: change staged change n of the Drillmaster workflow: only what patch gives changes, and the other changes stay exactly as they are. remove {n}: take staged change n out. Each needs Owner\'s words, as add does.',
      '  Each change\'s operations see the workflow as the changes before it leave it. An edit that makes a later change point at another stage, step or rule than before is refused, naming the changes to fix.',
      '- show: the staged change to the Drillmaster workflow, each change with its level, the hand-in, where Owner\'s approval stands, and your question that waits for Owner. It reads Owner\'s words on them first.',
      "- hand_in: when Owner is happy with it, hand it to Owner as hand-in N, which makes workflow x.y.z (as /drillmaster:commit-workflow-changes does). Drillmaster reviews it (what it sees wrong or missing, the open work items it makes wait). Show Owner the changes, the note and the review. Owner approves it in Owner's own words by naming the version it makes (\"approve workflow 0.4.0\") or its number (\"yes to hand-in 3\"); a no or a change request sends it back. Any edit after it withdraws it. Refused while Owner's approval of the last hand-in waits to be applied.",
      '- rebase {changes?: [{n, ops}]}: when the Drillmaster workflow changed under the staged change (another machine applied a version first), give the operations of every change whose references moved. A rebase only moves references: each change must do on the new workflow exactly what it did before, or the rebase is refused; then take that change out and add it again, each with Owner\'s yes.',
      '- apply: applies the hand-in Owner approved as one workflow version (the version it names), with its note.',
      "- note {text}: the version's note: what Owner expects from it, or what to watch, in Owner's words. Set it only when Owner gives one; \"\" removes it. It withdraws a hand-in, as an edit does.",
      '- drop: throws the staged change to the Drillmaster workflow away, once Owner said so in Owner\'s own words since its last edit.',
      MARKDOWN_FIELDS,
      '',
      WORKFLOW_OP_REFERENCE,
    ].join('\n'),
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['add', 'patch', 'remove', 'show', 'hand_in', 'rebase', 'apply', 'drop', 'note'] },
        text: { type: 'string', description: `note: what Owner expects from the version, or what to watch; "" removes it. ${MARKDOWN}` },
        n: { type: 'integer', minimum: 1, description: 'patch, remove: the change, counted from 1.' },
        change: { type: 'string', description: 'add: the change to the Drillmaster workflow in one line, in Owner\'s words where you can. Markdown, one line.' },
        purpose: { type: 'string', description: `add: the impediment it removes or the better way it delivers. ${MARKDOWN}` },
        ops: { type: 'array', items: { type: 'object' }, description: 'add: the workflow operations that make the change, in order.' },
        open_items: { type: 'string', enum: ['redo', 'go_through'], description: 'add: what the change means for open work items.' },
        patch: {
          type: 'object',
          description: 'patch: what changes in change n, at least one field; the fields it leaves out stay as they are.',
          properties: {
            change: { type: 'string', description: 'The change in one line, in Owner\'s words where you can. Markdown, one line.' },
            purpose: { type: 'string', description: `The impediment it removes or the better way it delivers. ${MARKDOWN}` },
            ops: { type: 'array', items: { type: 'object' }, description: 'All the workflow operations that make the change, in order: they replace its operations.' },
            open_items: { type: 'string', enum: ['redo', 'go_through'], description: 'What the change means for open work items.' },
          },
        },
        changes: {
          type: 'array',
          description: 'rebase: the changes whose operations you rewrote for the workflow as it is now.',
          items: { type: 'object', properties: { n: { type: 'integer', minimum: 1 }, ops: { type: 'array', items: { type: 'object' } } }, required: ['n', 'ops'] },
        },
      },
      required: ['action'],
    },
  },
  {
    name: 'work_item_start',
    description: [
      "Starts a work item at the first work step that applies to it. Returns its id, your agent_token for every later work tool, and that work step in full: what to do, the gate, its rules, and what to report.",
      "key: the ticket's key, such as KEE-2132, #12 or owner/repo#12 (or as the project's key_pattern says). Never make a key up: when there is no ticket, create it first, or ask Owner for its key. A key an open work item already has is refused: resume that one.",
      'title: what the work item is, in one line of at most 80 characters, without the key. description: what it is about.',
      'labels: the labels you report at start; a start whose first step cannot be told without one is refused. Argue them in the description. target_stage: the last stage this session works on, as Owner asked; the session stops when it is done.',
      MARKDOWN_FIELDS,
    ].join('\n'),
    inputSchema: {
      type: 'object',
      properties: {
        key: { type: 'string', description: "The ticket's key, e.g. \"KEE-2132\", \"#12\" or \"owner/repo#12\"." },
        title: { type: 'string', description: 'What the work item is, in one line, without the key, e.g. "CI runner speed switch".' },
        description: { type: 'string', description: `What the work item is about: the problem and the expected result. ${MARKDOWN}` },
        labels: labelsProperty('at start'),
        target_stage: targetStageProperty,
      },
      required: ['key', 'title', 'description'],
    },
  },
  {
    name: 'work_item_resume',
    description:
      'Takes up an open work item in a later session, where it was left: by its key, or by its work item id (exactly one of them). Returns a new agent_token, which voids the earlier one, and the step to do in full. If the step allows an update and the workflow changed since, the work item moves to the latest version first. target_stage: the last stage this session works on, as Owner asked, named in the version the work item is on once resumed: when it moves to the latest version, as workflow_get lists them.',
    inputSchema: {
      type: 'object',
      properties: {
        key: { type: 'string', description: 'The key of the work item, e.g. "KEE-2132".' },
        work_item_id: { type: 'string', description: 'The id of the work item, e.g. "wi_1a2b3c4d".' },
        target_stage: targetStageProperty,
      },
    },
  },
  {
    name: 'work_item_update',
    description: `Changes the work item's key, title or description: patch gives only what changes. A new key is checked as at start, and must not be another open work item's. why: what made the change. ${MARKDOWN_FIELDS}`,
    inputSchema: {
      type: 'object',
      properties: {
        ...tokenProperty,
        patch: {
          type: 'object',
          description: 'What changes: at least one of key, title and description.',
          properties: {
            key: { type: 'string', description: "The ticket's key, e.g. \"KEE-2132\"." },
            title: { type: 'string', description: 'What the work item is, in one line, without the key.' },
            description: { type: 'string', description: `What the work item is about. ${MARKDOWN}` },
          },
        },
        why: { type: 'string', description: `What made the change. ${MARKDOWN}` },
      },
      required: ['token', 'patch'],
    },
  },
  {
    name: 'work_item_skip',
    description:
      "Skips the work step you are at, when the workflow marks it as skippable and this work item doesn't need it. The step says who decides: you (skipped at once), Drillmaster (judged from your reason and the work traces), or Owner (in Owner's own words, read by Drillmaster). labels: labels you report with it; when they make the step not apply, it is skipped by its condition, skippable or not, and your why is not kept. Returns the decision and the step to do next. " +
      MARKDOWN_FIELDS,
    inputSchema: {
      type: 'object',
      properties: {
        ...tokenProperty,
        step: { type: 'string', description: 'The step you are at, e.g. "2.3".' },
        why: { type: 'string', description: `Why this work item doesn't need the step. ${MARKDOWN}` },
        labels: labelsProperty('with the skip'),
      },
      required: ['token', 'step', 'why'],
    },
  },
  {
    name: 'work_item_report',
    description: [
      'Report to Drillmaster in real time, while you work.',
      'kind: impediment | better_way | decision (+ why; text says what was chosen and by whom) | question (text says what was asked and the answer) | assumption | required | added_step (+ why).',
      'step: the work step it is about, e.g. "1.2"; it defaults to where the work item is. artifacts: files that show what it is about.',
      "added_step is the only report after delivery: a fix Owner asked for and chose to have done right away. text: what you did; why: Owner's correction.",
      MARKDOWN_FIELDS,
    ].join('\n'),
    inputSchema: {
      type: 'object',
      properties: {
        ...tokenProperty,
        kind: { type: 'string', enum: [...REPORT_KINDS] },
        text: { type: 'string', description: MARKDOWN },
        step: { type: 'string', description: 'The work step, e.g. "1.2".' },
        why: { type: 'string', description: MARKDOWN },
        artifacts: artifactsProperty,
      },
      required: ['token', 'kind', 'text'],
    },
  },
  {
    name: 'work_item_gate',
    description:
      'Hands in the work gate of the current work step (step, e.g. "1.2"), once its work is done. self_check_report holds exactly one {rule, accepted, evidence} per rule the gate checks, and is left out at an Owner gate, which Owner judges; text is what the step requires reporting, and at an Owner gate what Owner should look at; labels reports labels of the work item with the hand-in (when they make this step not apply, it is skipped by its condition and the hand-in is not kept); artifacts are files that show the result. Returns the verdict and the next work step in full. ' +
      MARKDOWN_FIELDS,
    inputSchema: {
      type: 'object',
      properties: {
        ...tokenProperty,
        step: { type: 'string', description: 'The work step, e.g. "1.2".' },
        text: { type: 'string', description: `What the step requires reporting; at an Owner gate, what Owner should look at. ${MARKDOWN}` },
        self_check_report: selfCheckProperty,
        labels: labelsProperty('at this step'),
        artifacts: artifactsProperty,
      },
      required: ['token', 'step', 'text'],
    },
  },
  {
    name: 'work_item_deliver',
    description: `Delivers the work item with your workflow post mortem, once every work gate has passed: the work item is closed. Its summary is your last accepted gate hand-in. post_mortem: short, two or three lines in all: what in the workflow helped (keep), and what got in the way and how to change it (change). In each keep and change entry, ${FEEDBACK_REFS_HELP} ${MARKDOWN_FIELDS}`,
    inputSchema: {
      type: 'object',
      properties: {
        ...tokenProperty,
        post_mortem: postMortemProperty('Your workflow post mortem.'),
      },
      required: ['token', 'post_mortem'],
    },
  },
  {
    name: 'work_item_stop',
    description: [
      'Stops work on your work item (issue #54): this session no longer holds it, and it stays open at its step, with any gate or skip that waits on Owner. One session works on one work item at a time, so stop work on one before you start or resume another, when Owner switches you to other work or you are blocked and Owner agrees to park it.',
      "You decide it, as you decide a report: no Owner words are needed. It is not work_item_abandon, which closes the work item and needs Owner's words.",
      "After it, the token takes only work_item_status and work_item_update; any session resumes the work item with work_item_resume, which issues a new token. Owner's words on a waiting Owner gate count only in a session on the work item, so Owner decides it after the work item is resumed.",
      `why: why work stops here and what is left. ${MARKDOWN_FIELDS}`,
    ].join(' '),
    inputSchema: {
      type: 'object',
      properties: {
        ...tokenProperty,
        why: { type: 'string', description: `Why work stops here, and what is left (what is done, what isn't). ${MARKDOWN}` },
      },
      required: ['token', 'why'],
    },
  },
  {
    name: 'work_item_abandon',
    description: [
      "Abandons a work item Owner said to abandon (issue #44): it ends early, closed, not delivered, at the step it is at. Owner decides it in Owner's own words, which Drillmaster reads; Drillmaster can't dispute an abandon Owner approved, and doesn't weigh your reason. Ask Owner first, naming the work item; Owner's words count since the item's last move, and when said in a session not on the item, only when they show which item they mean.",
      'Name the work item by exactly one of `key` and `work_item_id`, as work_item_resume does: no token, so any session can abandon old work.',
      "why: why the work ends here, as Owner gave it (for work that shipped but was never closed out, say so). post_mortem: as work_item_deliver's, two or three lines about the workflow, including what in it led to the work being abandoned.",
      'An abandoned work item keeps its key, counts in no measure, and can\'t be resumed. Finished work is delivered (work_item_deliver), not abandoned.',
      `In each keep and change entry, ${FEEDBACK_REFS_HELP} ${MARKDOWN_FIELDS}`,
    ].join(' '),
    inputSchema: {
      type: 'object',
      properties: {
        key: { type: 'string', description: "The work item's key, such as KEE-12." },
        work_item_id: { type: 'string', description: 'The work item id, wi_..., instead of the key.' },
        why: { type: 'string', description: `Why the work ends here, as Owner gave it. ${MARKDOWN}` },
        post_mortem: postMortemProperty('Your workflow post mortem on the work item, as at delivery.'),
      },
      required: ['why', 'post_mortem'],
    },
  },
  {
    name: 'work_item_status',
    description: [
      'Where a work item is: its key and title, its work stage, work step and pending work gate, its labels and the labels it waits for, and what waits for Owner. Drillmaster first reads Owner\'s words on the work item, and decided_in_chat says what they decided.',
      'Name the work item by exactly one of `token`, your agent_token, for your own work item; `key` or `work_item_id`, for any work item of the project (another session\'s, or one work_item_find listed), without taking it over: the session working on it keeps its token. By key: the open work item with it, else the abandoned one, else the delivered one.',
      'With `step` (e.g. "1.2") or `stage` (e.g. "1"): also the work reports and work traces captured there.',
    ].join(' '),
    inputSchema: {
      type: 'object',
      properties: {
        token: { type: 'string', description: 'Your agent_token from work_item_start or work_item_resume; or `key` / `work_item_id` instead.' },
        key: { type: 'string', description: 'The key of a work item, e.g. "KEE-12".' },
        work_item_id: { type: 'string', description: 'The id of a work item, e.g. "wi_1a2b3c4d", in any state.' },
        stage: { type: 'string', description: 'A work stage, e.g. "1".' },
        step: { type: 'string', description: 'A work step, e.g. "1.2".' },
      },
    },
  },
  {
    name: 'work_item_find',
    description: [
      'Lists the work items of the project and finds them, in any session, without a token. It changes nothing.',
      'Use it to find the work item Owner names by words ("the login one") before work_item_resume, to see whether a ticket already has a work item before work_item_start, to see what is open or waits for Owner, and which work items are at a step.',
      'Every argument narrows the list; within a list, a work item passes when it matches any entry. `text`: words that must each appear, without case, in the key, id, title or description. `keys`: exact keys, in any state unless `states` is given. `states`: left out, the open work items. `at`: where the work item is, by the latest workflow\'s numbers: "2" or a stage\'s exact name for a stage, "2.1" for a step, "0.1" for the built-in step. `waiting`: what it waits for. `labels`: {"<name>": true, false, or null for not reported}. `limit`: at most this many (default 30).',
      'Each row says where the work item is, what it waits for and when it last moved, most recent first; `more` counts the rows past the limit, and `not_shown` the closed work items that match but `states` left out. waiting "owner" is as Drillmaster last knew it: Owner may have answered in chat since, which work_item_status reads. For one work item\'s details, call work_item_status with its key or work_item_id.',
    ].join(' '),
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'Words to find, e.g. "login page".' },
        keys: { type: 'array', items: { type: 'string' }, description: 'Keys, e.g. ["KEE-12", "#118"].' },
        states: { type: 'array', items: { type: 'string', enum: [...ITEM_STATES] }, description: 'The states to list; left out, the open work items (every state with keys).' },
        at: { type: 'array', items: { type: 'string' }, description: 'Stages and steps, e.g. ["2", "3.1", "Build"].' },
        waiting: { type: 'array', items: { type: 'string', enum: [...WAITING_FOR] }, description: 'What the work items wait for: owner, drillmaster, agent (a review failed: hand the gate in again), labels, deliver, post_mortem, or none (the agent on it is doing its step).' },
        labels: { type: 'object', additionalProperties: { type: ['boolean', 'null'] }, description: 'Labels by name, each true, false, or null for not reported.' },
        limit: { type: 'integer', minimum: 1, maximum: MAX_LIMIT, description: 'At most this many work items; 30 by default.' },
      },
    },
  },
  {
    name: 'query_logs',
    description: [
      "Queries everything Drillmaster recorded in the project, as records, in any session, without a token. It changes nothing. Use it for history across work items and steps, and to read the evidence behind a retrospective's summary.",
      `Kinds of record: ${RECORD_KINDS.join(', ')}. Groups: ${Object.entries(RECORD_GROUPS).map(([group, kinds]) => `${group} (${kinds.join(', ')})`).join('; ')}. Left out, every kind but ${NAMED_ONLY_KINDS.join(' and ')}, the bulky ones, which come only when named in \`kinds\` (the answer's \`left_out\` counts them).`,
      "Every record starts with {id, at, kind, items, step?, version?, session?}. Every filter narrows; within a list a record passes when it matches any entry. `retro: X` is the time window retrospective X's summary covers, `retro_items: X` the work items it counts (whatever their time). `items` takes keys or work_item_ids, `steps` \"1.2\" or a step's exact name as each record's own version numbered it, `rules` \"<policy> <id>\", `from` (exclusive) and `to` (inclusive) ISO times, `text` words that must each appear. `ids` reads records by id, or by event id (an occurrence's trace ids find their tool_call).",
      `Some filters carry only on some kinds: ${Object.entries(FILTER_KINDS).filter(([name]) => name !== 'steps').map(([name, kinds]) => `\`${name}\` (${kinds.join(', ')})`).join(', ')}; \`sum\` (${SUM_KINDS.join(', ')}); \`steps\` on every kind but ${RECORD_KINDS.filter((kind) => !(FILTER_KINDS.steps as readonly string[]).includes(kind)).join(', ')}; \`count_by\` ${Object.entries(COUNT_BY_KINDS).filter(([name]) => name !== 'step').map(([name, kinds]) => `"${name}" (${kinds.join(', ')})`).join(', ')}. With \`kinds\`, they narrow to the asked kinds that carry them, and a query no asked kind carries is refused. Without \`kinds\`, these filters and \`sum\` read exactly the kinds that carry them, the bulky ones too, and so does \`count_by\` alone (but "step"). \`by\` is who decided: ${DECIDERS.join(', ')}. With \`text\`, each record's \`matched_in\` names the fields the words were found in, those shown only with \`full\` too; a word may lie past a field's cut. An empty list or a text of no words is refused.`,
      'Rules: an accepted verdict passed every rule of its step, which `workflow_get({version})` lists; Agent\'s or Drillmaster\'s verdict names the rule it cites, and `rules` and `count_by: "rule"` find those; an Owner verdict judges the whole step and lists its rules as `step_rules`, so it counts under "no rule", and the measures\' `rejections_by_rule` leaves Owner\'s rejections out (they count by step); a hand-in\'s self check is Agent\'s own check per rule.',
      'Owner\'s words are the prompts as recorded, so they also hold text Claude Code put into them (task notifications, messages from other sessions, system reminders). `changed_work_after` means a Write, Edit, MultiEdit or NotebookEdit call followed them. Tokens and costs are recorded from Drillmaster 0.26.0, per step from 0.27.0. Working time counts only activity: a gap of over 30 minutes between a session\'s events counts zero, unless a call runs through it; Owner\'s waits count the same. Old judgements of measures after delivery (before 0.24) count in no measure.',
      'Cut when recorded, before any query: a tool call keeps its input\'s first 2,000 characters (`input_cut`), its output\'s last 20 lines or 2,000 characters (`output_tail`) or, with a capture, only its captured lines (at most 50 of 300 characters; `capture_found_nothing` names a capture that matched nothing; `output_may_be_shortened` when Claude Code may have shortened what the hook got); Agent\'s message keeps its first 4,000 characters (`message_cut`).',
      'Elsewhere: work items\' start times in work_item_find, and the time spent per step in work_item_status\'s `steps`.',
      `Views: "records" (default; oldest first, \`newest_first\` turns it), "counts" with \`count_by\` and \`sum\` (no texts), "measures" (a row per delivered work item: every measure's value and its rejections by step and rule; \`sort_by\` a measure; rejections on work not delivered are in the records and counts views).`,
      `Answers are at most ${ANSWER_LIMIT} characters: texts are cut to 500 characters (\`full: true\`: 8000, plus tool input, output, captures and ops, and a workflow version's edits, which are otherwise only \`edit_count\`) and \`cut\` gives their full length; \`limit\` (default 30, at most ${MAX_QUERY_LIMIT}) and \`next\`, the cursor of the answer before, page through. Every answer starts with \`total\` and, for records, \`counts_by_kind\`.`,
      'Records show each artifact\'s name, type and size. `artifact: {item, name}`, alone, reads one artifact\'s content whole, when the project allows it: `"read_artifacts": true` in its committed `.drillmaster`, which Owner decides.',
    ].join('\n'),
    inputSchema: {
      type: 'object',
      properties: {
        kinds: { type: 'array', items: { type: 'string' }, description: 'Record kinds or groups, e.g. ["gate_verdict", "skip"].' },
        ids: { type: 'array', items: { type: 'string' }, description: 'Record ids or event ids.' },
        items: { type: 'array', items: { type: 'string' }, description: 'Work items by key or work_item_id.' },
        item_less: { type: 'boolean', description: 'Only records of no work item.' },
        steps: { type: 'array', items: { type: 'string' }, description: 'Steps, e.g. ["1.2"] or a step\'s exact name.' },
        rules: { type: 'array', items: { type: 'string' }, description: 'Rules, e.g. ["pr 1.1"].' },
        versions: { type: 'array', items: { type: 'string' }, description: 'Workflow versions, e.g. ["2.1.0"].' },
        sessions: { type: 'array', items: { type: 'string' }, description: 'Claude Code session ids.' },
        retro: { type: 'string', description: 'A retrospective\'s id, retro_...: the time window its summary covers.' },
        retro_items: { type: 'string', description: 'A retrospective\'s id, retro_...: the work items its summary counts.' },
        roles: { type: 'array', items: { type: 'string', enum: [...OWNER_WORD_ROLES] }, description: 'Roles of Owner\'s words.' },
        after_delivery: { type: 'boolean', description: 'Owner\'s words said after the work item was delivered, or before.' },
        from: { type: 'string', description: 'After this ISO time.' },
        to: { type: 'string', description: 'Up to and with this ISO time.' },
        text: { type: 'string', description: 'Words that must each appear in the record\'s texts.' },
        accepted: { type: 'boolean', description: 'Verdicts, skips and label checks: accepted or not.' },
        failed: { type: 'boolean', description: 'Tool calls and reviewer calls: failed or not.' },
        report_kinds: { type: 'array', items: { type: 'string', enum: [...REPORT_KINDS] }, description: 'Kinds of work report.' },
        tools: { type: 'array', items: { type: 'string' }, description: 'Tools of tool calls and complaints, e.g. ["Bash"].' },
        by: { type: 'array', items: { type: 'string', enum: [...DECIDERS] }, description: 'Who decided a verdict, a skip or an input, e.g. ["owner"].' },
        view: { type: 'string', enum: ['records', 'counts', 'measures'], description: 'records (default), counts or measures.' },
        count_by: { type: 'string', enum: [...COUNT_BY], description: 'For view counts: what to count by.' },
        sum: { type: 'string', enum: ['tokens', 'cost'], description: 'For view counts: the sum per row, of tokens and reviewer_call records.' },
        sort_by: { type: 'string', description: 'For view measures: a measure, most first; delivered_at by default.' },
        newest_first: { type: 'boolean', description: 'Newest first.' },
        limit: { type: 'integer', minimum: 1, maximum: MAX_QUERY_LIMIT, description: 'Records or rows per page; 30 by default.' },
        next: { type: 'string', description: 'The cursor of the answer before, with the same filters.' },
        full: { type: 'boolean', description: 'Texts up to 8000 characters, and tool output and ops.' },
        artifact: {
          type: 'object',
          properties: { item: { type: 'string', description: 'The work item, by key or work_item_id.' }, name: { type: 'string', description: 'The artifact\'s name.' } },
          required: ['item', 'name'],
          description: 'Reads one artifact\'s content, alone, when the project allows it.',
        },
      },
    },
  },
]

const TOOL_NAMES = TOOLS.map((tool) => tool.name)

/**
 * Whether Owner's words came before the gate was handed in, or the skip asked for: a no then was
 * about an earlier version, so it doesn't send back what Agent handed in since. A yes then still
 * counts, so Owner says it once.
 */
function saidBeforeHandIn(events: readonly DrillmasterEvent[], question: OwnerQuestion, ownerWords: string) {
  if (question.kind !== 'owner_gate' && question.kind !== 'step_skip') return false
  const type = question.kind === 'owner_gate' ? 'gate_submitted' : 'step_skip_requested'
  const handedIn = events.findLastIndex((event) => event.type === type && event.work_item_id === question.work_item_id && event.stage === question.stage && event.step === question.step)
  return events.findIndex((event) => event.id === ownerWords) < handedIn
}

/** What waits for Owner's decision, as information for Agent: what Owner decides, and on what. */
const waitingForOwner = (state: ProjectState, questions: readonly OwnerQuestion[]) =>
  questions.map((waiting) => {
    const why = state.ownerWordsUndecided[wordsKeyOf(waiting)]
    return { header: waiting.header, question: waiting.question, decides_on: waiting.decides_on, ...(why ? { still_waiting_because: why } : {}) }
  })

/** A prompt's hook answer with the pin notice its session's start missed: shown to Owner, and told to Agent. */
function withLatePinNotice(output: { systemMessage?: string; hookSpecificOutput?: { additionalContext?: string } } | undefined, notice: string) {
  return {
    ...output,
    systemMessage: [output?.systemMessage, notice].filter(Boolean).join('\n\n'),
    hookSpecificOutput: { ...output?.hookSpecificOutput, hookEventName: 'UserPromptSubmit', additionalContext: [output?.hookSpecificOutput?.additionalContext, `${notice} Tell Owner.`].filter(Boolean).join('\n') },
  }
}

/**
 * How long a session start waits for the read of the project's pin, a fetch queued behind any
 * publish already running. The hook (scripts/hook.mjs) gives its SessionStart request 10 s, which
 * leaves 5 s for the rest of the answer. A notice the wait misses comes with the session's next prompt.
 */
const PIN_READ_AT_SESSION_START_MS = 5_000
/** The most sessions per project kept to be told a pin notice their start missed. */
const MAX_SESSIONS_MISSING_PIN_NOTICE = 50

export class Drillmaster {
  private readonly lockByProject = new Map<string, Promise<unknown>>()
  private readonly knownVersionsByProject = new Map<string, KnownVersions>()
  private readonly publishChainByProject = new Map<string, Promise<void>>()
  private readonly repositoryProblemByProject = new Map<string, string>()
  /** The pin of each project's Drillmaster repository, as last read; null when it has none. */
  private readonly pinByProject = new Map<string, string | null>()
  /** The pin as last read or moved here. An import clears `pinByProject`, to have it read again, but not this. */
  private readonly lastReadPinByProject = new Map<string, string | null>()
  /**
   * By project, the sessions whose start had no answer from the pin's read in time, each with
   * whether that read has finished: once it has, the session's next prompt tells the pin's notice.
   */
  private readonly missedPinNoticeByProject = new Map<string, Map<string, { readDone: boolean }>>()
  /** By project: the events the buffer keeps that this writer can't push (issue #68). */
  private readonly keptOnMachineByProject = new Map<string, number>()
  /** What the last import from the repository couldn't do; kept apart, so a publish doesn't clear it. */
  private readonly importProblemByProject = new Map<string, string>()
  private readonly projectDirsSeen = new Set<string>()
  private readonly backgroundWork = new Set<Promise<unknown>>()
  /** By project folder: the work items whose measures a background job judges right now (issue #66). */
  private readonly measuresInFlight = new Map<string, Set<string>>()
  /** The Drillmaster tool call running, with the Claude Code session found for it (issue #54); none outside a call. */
  private readonly callContext = new AsyncLocalStorage<{ sessionId?: string }>()

  private readonly ports: Ports

  constructor(
    ports: Ports,
    private readonly options: DrillmasterOptions = {},
  ) {
    this.ports = ports
    this.now = strictlyIncreasing(() => this.ports.clock.now())
  }

  /** Each project's events and state, kept in memory (issue #59). */
  private readonly logs = new Map<string, ProjectLog>()

  /** Where each project seen is kept, by key: what tells its log where the repository is (issue #68). */
  private readonly placeByKey = new Map<string, ProjectRef>()
  /** Times never repeat, so events of one call keep their order wherever they are kept (issue #68). */
  private readonly now: () => string

  /** The project's in-memory log: every read of its events and state, and every append, goes through it. */
  private logOf(projectId: string) {
    let log = this.logs.get(projectId)
    if (!log) {
      const project = this.placeByKey.get(projectId)
      // A server that writes to repositories asks the project's place when it loads: a page may ask
      // for a project before any call of it tells where its repository is.
      const source = project ? this.sourceOf(project) : this.options.repositories ? this.sourceOfKey(projectId) : undefined
      log = new ProjectLog(this.ports.store, projectId, this.options.checkLog ?? process.env.DRILLMASTER_CHECK_LOG === '1', source)
      this.logs.set(projectId, log)
    }
    return log
  }

  /** The file that keeps where a project's repository is, for a server that only knows its key (issue #68). */
  private placeFile(projectId: string) {
    return path.join(this.options.repositories!.projectsRoot, projectId, 'place.json')
  }

  /** The project of a key, as a call of it told, or as the place file kept it; undefined for one kept only here. */
  private async placeOfKey(projectId: string): Promise<ProjectRef | undefined> {
    const known = this.placeByKey.get(projectId)
    if (known) return known
    const text = await readFile(this.placeFile(projectId), 'utf8').catch(() => undefined)
    if (!text) return undefined
    const project = { key: projectId, repository: JSON.parse(text) as DrillmasterRepositoryPlace }
    this.placeByKey.set(projectId, project)
    return project
  }

  /** The source of a project known by its key alone: a project with no place kept has only its buffer. */
  private sourceOfKey(projectId: string): LogSource {
    const writer = this.options.repositories!.writer
    return {
      writer,
      read: async (options) => {
        const project = await this.placeOfKey(projectId)
        const source = project && this.sourceOf(project)
        // No place kept and no clone: a project kept only on this machine.
        if (!source && !existsSync(path.join(this.options.repositories!.projectsRoot, projectId, 'repository.git'))) return { events: [], waitingFor: [], ownWaitingFor: [] }
        if (!source) throw new Error("this server doesn't know where the project's Drillmaster repository is yet: a Drillmaster tool call or hook of the project tells it")
        return source.read(options)
      },
    }
  }

  /**
   * The repository a project's log reads besides its buffer (issue #68): the clone, as it is. Once
   * a load succeeded, versions are known afresh, pages are told, and what the buffer holds is pushed.
   */
  private sourceOf(project: ProjectRef): LogSource | undefined {
    const publisher = this.publisherFor(project)
    if (!publisher) return undefined
    return {
      writer: this.options.repositories!.writer,
      read: async ({ clone }) => {
        if (clone) await publisher.ensureClone()
        const read = await publisher.localEvents()
        const placeFile = this.placeFile(project.key)
        if (!(await readFile(placeFile).then(() => true, () => false))) await writeFile(placeFile, JSON.stringify(project.repository) + '\n')
        if (read.waitingFor.length) {
          this.importProblemByProject.set(project.key, `main doesn't have ${read.waitingFor.join(', ')} yet, so Drillmaster holds back the events of each machine from its first workflow change that names one`)
        }
        queueMicrotask(() => this.afterLoad(project))
        return read
      },
    }
  }

  /** After a load: once it is in, versions are worked out again, pages told, and the buffer pushed. */
  private afterLoad(project: ProjectRef) {
    this.runInBackground(async () => {
      const log = this.logOf(project.key)
      await log.events()
      if (!log.loaded) return
      this.knownVersionsByProject.delete(project.key)
      this.tellStored(project.key)
      if ((await log.bufferEvents()).length || (await this.ports.artifacts.list(project.key)).length) this.publishInBackground(project)
    })
  }

  projectKeyOf(projectDir: string) {
    return this.resolve(projectDir)?.key
  }

  /** The project a work folder belongs to, kept by key so its log knows its repository. */
  private resolve(projectDir: string): ProjectRef | undefined {
    const project = this.ports.projects.resolve(projectDir)
    if (project) this.placeByKey.set(project.key, project)
    return project
  }

  private projectOf(projectDir: string): ProjectRef {
    const project = this.resolve(projectDir)
    if (!project) throw new UserError(NOT_A_PROJECT, 404)
    return project
  }

  private withProjectLock<T>(projectDir: string, criticalSection: (projectId: string, project: ProjectRef) => Promise<T>): Promise<T> {
    return this.withLockOn(this.projectOf(projectDir), criticalSection)
  }

  private withLockOn<T>(project: ProjectRef, criticalSection: (projectId: string, project: ProjectRef) => Promise<T>): Promise<T> {
    const previousRun = this.lockByProject.get(project.key) ?? Promise.resolve()
    const thisRun = previousRun.then(() => criticalSection(project.key, project))
    this.lockByProject.set(project.key, thisRun.catch(() => {}))
    return thisRun
  }

  /** The versions events of a project are made under, kept as events are appended. */
  private async versionsOf(projectId: string): Promise<KnownVersions> {
    let known = this.knownVersionsByProject.get(projectId)
    if (!known) {
      const state = foldState(await this.logOf(projectId).events())
      known = { workflow: state.workflow?.version, items: new Map(Object.values(state.workItems).map((item) => [item.work_item_id, item.workflow_version])) }
      this.knownVersionsByProject.set(projectId, known)
    }
    return known
  }

  private readonly storedListeners = new Set<(projectKey: string) => void>()

  /** Calls `listener` with the project's key each time an event of it is stored or imported. Returns how to stop. */
  onStored(listener: (projectKey: string) => void) {
    this.storedListeners.add(listener)
    return () => void this.storedListeners.delete(listener)
  }

  private tellStored(projectKey: string) {
    for (const listener of this.storedListeners) listener(projectKey)
  }

  /**
   * Stores an event. `id`: one allocated before, such as for the artifacts saved under it. `publish`
   * false: the caller publishes once the whole call is stored, as a start does.
   */
  private async appendEvent(project: ProjectRef, newEvent: NewEvent, options: { id?: string; publish?: boolean } = {}): Promise<DrillmasterEvent> {
    const known = await this.versionsOf(project.key)
    const workItemId = 'work_item_id' in newEvent && typeof newEvent.work_item_id === 'string' ? newEvent.work_item_id : undefined
    const madeUnder = (workItemId ? known.items.get(workItemId) : undefined) ?? known.workflow
    const storedEvent = {
      id: options.id ?? this.ports.ids.next('ev'),
      at: this.now(),
      ...(madeUnder ? { workflow_version: madeUnder } : {}),
      drillmaster_version: VERSION,
      ...(this.options.repositories ? { writer: this.options.repositories.writer } : {}),
      ...(this.sessionOfCall() ? { session_id: this.sessionOfCall() } : {}),
      ...newEvent,
    } as DrillmasterEvent
    try {
      await this.logOf(project.key).append(storedEvent)
    } catch (error) {
      if (error instanceof LogNotLoaded) throw new UserError(error.message, 503)
      throw error
    }
    if (options.publish !== false && isPublishMoment(storedEvent)) this.publishInBackground(project)
    if (storedEvent.type === 'project_initialized' || storedEvent.type === 'workflow_changed') known.workflow = toSemver(storedEvent.workflow.version)
    if (storedEvent.type === 'work_item_started') known.items.set(storedEvent.work_item_id, toSemver(storedEvent.workflow_version))
    if (storedEvent.type === 'work_item_updated') known.items.set(storedEvent.work_item_id, storedEvent.to_version)
    this.tellStored(project.key)
    return storedEvent
  }

  /** The project's Drillmaster repository, when the project has one and this server writes to repositories. */
  private publisherFor(project: ProjectRef) {
    if (!project.repository || !this.options.repositories) return undefined
    return RepositoryPublisher.forProject(this.options.repositories.projectsRoot, project.key, project.repository, this.options.repositories.writer)
  }

  /** One change to the repository at a time per project: publishes, workflow pushes and pins. */
  private inRepositoryChain<T>(project: ProjectRef, change: () => Promise<T>): Promise<T> {
    const previous = this.publishChainByProject.get(project.key) ?? Promise.resolve()
    const thisChange = previous.then(change)
    this.publishChainByProject.set(
      project.key,
      thisChange.then(
        () => {},
        () => {},
      ),
    )
    return thisChange
  }

  private keepPin(projectKey: string, pin: string | null) {
    this.pinByProject.set(projectKey, pin)
    this.lastReadPinByProject.set(projectKey, pin)
  }

  /**
   * Why this server writes nothing to the project's Drillmaster repository now: a pin behind this
   * build (older builds can't read what it writes, and the pin invites them), newer than it, or not
   * known. Undefined when it may write. Read on first use and again after each sync.
   */
  private async repositoryHoldOf(project: ProjectRef, publisher: RepositoryPublisher): Promise<{ reason: string; problem: boolean } | undefined> {
    if (!this.pinByProject.has(project.key)) {
      try {
        this.keepPin(project.key, (await publisher.readPin()) ?? null)
      } catch (error) {
        return { reason: `its pin could not be read (${error instanceof Error ? error.message : String(error)})`, problem: true }
      }
    }
    const pin = this.pinByProject.get(project.key)
    const reason = pin ? heldBecause(pin) : undefined
    return reason ? { reason, problem: false } : undefined
  }

  /**
   * What session start tells Owner about the project's pin, when it holds this server's writes. The
   * pin is read afresh, and the read (a fetch) gets a moment. The last known pin stands until a read
   * has finished, so a slow read still tells one known before; a session that gets no answer in time
   * is told at its next prompt once the read is done (`missedPinNoticeOf`).
   */
  private async pinNoticeOf(project: ProjectRef, sessionId: string | undefined) {
    const publisher = this.publisherFor(project)
    if (!publisher) return undefined
    const state = { readDone: false }
    // In the repository chain: the read runs git on the project's clone, as publishes do.
    const read = this.runInBackground(() =>
      this.inRepositoryChain(project, async () => {
        try {
          this.keepPin(project.key, (await publisher.readPin()) ?? null)
        } catch {
          // Not known now: the next publish reads it again, and says why if it still can't.
          this.pinByProject.delete(project.key)
          this.lastReadPinByProject.delete(project.key)
        }
      }).finally(() => {
        state.readDone = true
        const pin = this.lastReadPinByProject.get(project.key)
        if (!(pin && heldBecause(pin))) this.forgetFinishedMissedPinNotices(project.key)
      }),
    )
    await Promise.race([read, new Promise((resolve) => setTimeout(resolve, this.options.pinReadAtSessionStartMs ?? PIN_READ_AT_SESSION_START_MS).unref())])
    const pin = this.pinByProject.get(project.key)
    const notice = pin && heldBecause(pin) ? pinNotice(pin) : undefined
    if (!state.readDone && !notice && sessionId) {
      const missed = this.missedPinNoticeByProject.get(project.key) ?? new Map<string, { readDone: boolean }>()
      missed.set(sessionId, state)
      for (const oldest of missed.keys()) if (missed.size > MAX_SESSIONS_MISSING_PIN_NOTICE) missed.delete(oldest)
      this.missedPinNoticeByProject.set(project.key, missed)
    }
    return notice
  }

  /** Forgets the sessions whose pin read has finished, once the pin no longer holds writes. */
  private forgetFinishedMissedPinNotices(projectKey: string) {
    const missed = this.missedPinNoticeByProject.get(projectKey)
    if (!missed) return
    for (const [sessionId, state] of missed) if (state.readDone) missed.delete(sessionId)
    if (missed.size === 0) this.missedPinNoticeByProject.delete(projectKey)
  }

  /** The pin's notice a session's start missed, once, at its first prompt after the read finished. */
  private missedPinNoticeOf(project: ProjectRef, sessionId: string | undefined) {
    const missed = sessionId === undefined ? undefined : this.missedPinNoticeByProject.get(project.key)
    const state = missed?.get(sessionId!)
    if (!state?.readDone) return undefined
    missed!.delete(sessionId!)
    if (missed!.size === 0) this.missedPinNoticeByProject.delete(project.key)
    // Not the cached pin: the start's own import, or a sync, may have cleared it since the read.
    const pin = this.lastReadPinByProject.get(project.key)
    return pin && heldBecause(pin) ? pinNotice(pin) : undefined
  }

  /** A failure is kept to tell Agent, and the next publish retries it; a pin that holds writes skips it quietly. */
  private publishInBackground(project: ProjectRef) {
    const publisher = this.publisherFor(project)
    if (!publisher) return
    this.runInBackground(() =>
      this.inRepositoryChain(project, async () => {
        const hold = await this.repositoryHoldOf(project, publisher)
        if (hold) {
          if (hold.problem) this.repositoryProblemByProject.set(project.key, hold.reason)
          return
        }
        const log = this.logOf(project.key)
        const events = await log.events()
        // A log that couldn't read the repository would publish without its history: never (issue #68).
        if (!log.loaded) return
        try {
          await publisher.publish(events, (workItemId, name) => this.artifactBytes(project, publisher, workItemId, name))
          this.repositoryProblemByProject.delete(project.key)
        } catch (error) {
          this.repositoryProblemByProject.set(project.key, error instanceof Error ? error.message : String(error))
          return
        }
        await this.trimPushed(project, publisher).catch((error: unknown) => {
          this.repositoryProblemByProject.set(project.key, `taking pushed events off this machine failed: ${error instanceof Error ? error.message : String(error)}`)
        })
      }),
    )
  }

  /** An artifact's bytes: the file kept on this machine, or else the clone's (issue #68). */
  private async artifactBytes(project: ProjectRef, publisher: RepositoryPublisher | undefined, workItemId: string, name: string) {
    if (!isArtifactName(name) || !isArtifactName(workItemId)) return undefined
    const local = await this.ports.artifacts.read(project.key, workItemId, name).catch(() => undefined)
    if (local || !publisher) return local
    return publisher.readArtifact(workItemId, name).catch(() => undefined)
  }

  /** The file that marks a project whose buffer was trimmed once (issue #68), and what that changed, until a brief says it. */
  private bufferedMarker(project: ProjectRef) {
    return path.join(this.options.repositories!.projectsRoot, project.key, 'buffered.json')
  }

  /**
   * After a publish, takes off this machine what the remote has (issue #68): the buffer's events
   * found in their files on the fetched remote, and the artifacts whose blob it has. Only while
   * this server may write, after a fetch that saw a pin of at least this version. Artifacts go in a
   * task of their own, under the project lock, which nothing in the repository chain takes.
   */
  private async trimPushed(project: ProjectRef, publisher: RepositoryPublisher) {
    if (this.options.mayTrim && !this.options.mayTrim()) return
    const log = this.logOf(project.key)
    if (!log.loaded) return
    const buffer = await log.bufferEvents()
    const localArtifacts = await this.ports.artifacts.list(project.key)
    if (buffer.length === 0 && localArtifacts.length === 0) return
    const remote = await publisher.checkRemote(buffer, localArtifacts)
    if (!remote.pin || compareSemver(remote.pin, VERSION) < 0) return
    if (this.options.mayTrim && !this.options.mayTrim()) return
    if (remote.ids.size) {
      await this.noteFirstTrim(project, log, buffer)
      await log.trim(remote.ids)
    }
    const state = await log.state()
    const writer = this.options.repositories!.writer
    const stuck = buffer.filter((event) => {
      if (remote.ids.has(event.id)) return false
      if (event.writer !== undefined && event.writer !== writer) return true
      const workItemId = 'work_item_id' in event && typeof event.work_item_id === 'string' ? event.work_item_id : undefined
      return workItemId !== undefined && !state.workItems[workItemId]
    })
    if (stuck.length) this.keptOnMachineByProject.set(project.key, stuck.length)
    else this.keptOnMachineByProject.delete(project.key)
    const pushed = localArtifacts.filter(({ workItemId, name }) => (remote.artifactBlobs.get(`${workItemId}/${name}`)?.size ?? 0) > 0)
    if (pushed.length === 0) return
    this.runInBackground(() =>
      this.withLockOn(project, async () => {
        for (const { workItemId, name } of pushed) {
          const bytes = await this.ports.artifacts.read(project.key, workItemId, name)
          if (bytes && remote.artifactBlobs.get(`${workItemId}/${name}`)!.has(gitBlobId(bytes))) await this.ports.artifacts.remove(project.key, workItemId, name)
        }
      }),
    )
  }

  /**
   * Before a project's first trim (issue #68): an old log loses its own order of events stored in
   * the same millisecond, which Drillmaster now orders by where they sit in the repository. If that
   * changed the folded state, the trim goes on (Owner's choice), and the next brief says what
   * changed, once. A marker file says the first trim is done.
   */
  private async noteFirstTrim(project: ProjectRef, log: ProjectLog, buffer: readonly DrillmasterEvent[]) {
    const marker = this.bufferedMarker(project)
    if (await readFile(marker, 'utf8').then(() => true, () => false)) return
    const inBuffer = new Set(buffer.map((event) => event.id))
    const memory = (await log.events()).filter((event) => inBuffer.has(event.id))
    const byId = new Map(memory.map((event) => [event.id, event]))
    const inFileOrder = buffer.map((event) => byId.get(event.id)).filter((event): event is DrillmasterEvent => event !== undefined)
    const changed = memory.length === inFileOrder.length ? stateDifference(foldState(inFileOrder), foldState(memory)) : undefined
    await writeFile(marker, JSON.stringify({ since: VERSION, ...(changed ? { changed: changed.split(':')[0] } : {}) }) + '\n')
  }

  /** The notes about this machine's buffer a brief gives Owner (issue #68); a note of the first trim is given once. */
  private async storeNotesOf(project: ProjectRef) {
    const notes: string[] = []
    const log = this.logOf(project.key)
    if (!log.loaded && log.loadProblem) notes.push(log.notLoadedMessage())
    const kept = this.keptOnMachineByProject.get(project.key)
    if (kept) notes.push(`${kept} event${kept === 1 ? '' : 's'} that the Drillmaster repository doesn't have ${kept === 1 ? 'is' : 'are'} kept on this machine: events of other machines no longer in their files, or of work items this machine doesn't know yet.`)
    if (this.options.repositories && this.publisherFor(project)) {
      const marker = this.bufferedMarker(project)
      const text = await readFile(marker, 'utf8').catch(() => undefined)
      const changed = text ? (JSON.parse(text) as { changed?: string }).changed : undefined
      if (changed) {
        notes.push(`Drillmaster ${VERSION} keeps this project's events in the Drillmaster repository only, and orders events stored in the same millisecond by where they sit there. On this machine that changed ${changed.replace(/^state\.workItems\./, 'work item ').replace(/^state\./, "the project's ")} from what the old local log gave.`)
        await writeFile(marker, JSON.stringify({ since: VERSION }) + '\n')
      }
    }
    return notes
  }

  /**
   * Moves the project's pin to this build's version, on Owner's own words: Owner's latest message
   * is the upgrade command, as typed (Agent calling the skill by itself is no message of Owner's).
   * Never back. What the hold kept is published at once, and this server serves on.
   */
  async movePin(projectDir: string) {
    const project = this.projectOf(projectDir)
    const publisher = this.publisherFor(project)
    if (!publisher) throw new UserError('This project has no Drillmaster repository to pin a version in.', 409)
    const log = this.logOf(project.key)
    const events = await log.events()
    // The pin never moves before a publish that can't run (issue #68).
    if (!log.loaded) throw new UserError(`${log.notLoadedMessage()} Nothing moved.`, 503)
    const latest = events.findLast((event) => event.type === 'work_trace' && event.hook === 'UserPromptSubmit')
    const words = latest?.type === 'work_trace' ? wordsOfTrace(latest) : undefined
    if (!words || !isUpgradeCommand(words)) {
      const said = words ? `; Owner's latest message is "${words.length > 80 ? `${words.slice(0, 80)}...` : words}"` : ''
      throw new UserError(`Drillmaster moves the pin only when Owner's latest message is the command ${UPGRADE_SKILL}${said}. Nothing moved. Ask Owner to type it (again, if Owner just did: a message can be missed).`, 403)
    }
    return this.inRepositoryChain(project, async () => {
      // Never back, never below the repository's layout: the publisher's own rule for every pin. From
      // the pin a fetch that worked shows, never from the clone as last fetched (round 30, D5e).
      const from =
        (await publisher.checkPin(VERSION).catch((error: unknown) => {
          if (error instanceof RepositoryConflict) throw new UserError(`${error.message} Nothing moved. Update the plugin as the Drillmaster README says ("Upgrading").`, 409)
          throw new UserError(`${error instanceof Error ? error.message : String(error)} Nothing moved.`, 503)
        })) ?? null
      if (from !== VERSION) await publisher.pushPin(VERSION)
      this.keepPin(project.key, VERSION)
      let published = true
      try {
        await publisher.publish(await this.logOf(project.key).events(), (workItemId, name) => this.artifactBytes(project, publisher, workItemId, name))
        this.repositoryProblemByProject.delete(project.key)
      } catch (error) {
        published = false
        this.repositoryProblemByProject.set(project.key, error instanceof Error ? error.message : String(error))
      }
      if (published) {
        await this.trimPushed(project, publisher).catch((error: unknown) => {
          this.repositoryProblemByProject.set(project.key, `taking pushed events off this machine failed: ${error instanceof Error ? error.message : String(error)}`)
        })
      }
      return { from, to: VERSION, moved: from !== VERSION, published }
    })
  }

  /** Fetches what other machines pushed, for every project this server has seen, every `intervalMs`. */
  syncRepositoriesEvery(intervalMs: number, onTick?: () => void) {
    const timer = setInterval(() => {
      onTick?.()
      for (const projectDir of this.projectDirsSeen) {
        this.runInBackground(async () => {
          const project = this.resolve(projectDir)
          // A log that couldn't read the clone tries again, without network (issue #68).
          if (project) await this.logOf(project.key).retryLoad({ clone: false })
          await this.importFromRepository(projectDir)
        })
      }
    }, intervalMs)
    timer.unref()
    return () => clearInterval(timer)
  }

  private async importFromRepository(projectDir: string) {
    const project = this.resolve(projectDir)
    const publisher = project && this.publisherFor(project)
    if (!project || !publisher) return
    let imported: KeyedEvent[]
    try {
      imported = await publisher.importKeyedEvents()
      // The fetch may have brought a pin another machine moved.
      this.pinByProject.delete(project.key)
      if (publisher.waitingFor.length) {
        this.importProblemByProject.set(project.key, `main doesn't have ${publisher.waitingFor.join(', ')} yet, so the import holds back each machine's events from its first workflow change that names one`)
      } else this.importProblemByProject.delete(project.key)
    } catch (error) {
      this.importProblemByProject.set(project.key, error instanceof Error ? error.message : String(error))
      return
    }
    await this.withProjectLock(projectDir, async (projectId, project) => {
      const unseen = await this.logOf(projectId).importEvents(imported)
      if (unseen.length) {
        this.knownVersionsByProject.delete(projectId)
        this.tellStored(projectId)
      }
    })
  }

  private repositoryProblemOf(projectId: string) {
    const problems = [this.repositoryProblemByProject.get(projectId), this.importProblemByProject.get(projectId)].filter((problem): problem is string => problem !== undefined)
    return problems.length ? [...new Set(problems)].join('; ') : undefined
  }

  /**
   * One call of Drillmaster's reviewer, and the tokens it used recorded as reviewer_used in its own
   * turn of the lock, right after it settles and before its answer is read, whatever comes of it
   * (issue #69). Never call it inside the project's lock. `step_guid`: the step the call judges, null
   * for a call of no step (round 31); written out either way.
   */
  private async review(project: ProjectRef, request: ReviewRequest, booking: { work_item_ids: string[]; key?: string; step_guid: string | null }): Promise<ReviewResult> {
    let result: ReviewResult | undefined
    let failure: unknown
    try {
      result = await this.ports.reviewer.review(request)
    } catch (error) {
      failure = error
    }
    const known = failure instanceof ReviewerFailure ? failure : undefined
    const usage = result ? (result.usage ?? []) : (known?.usage ?? [])
    const unknownAttempts = result ? (result.unknownAttempts ?? 0) + (result.usage ? 0 : 1) : (known?.unknownAttempts ?? 1)
    await this.withLockOn(project, () => this.appendEvent(project, { type: 'reviewer_used', kind: request.kind, ...booking, usage, unknown_attempts: unknownAttempts, failed: !result }))
    if (!result) throw failure
    return result
  }

  /** Runs `task` in the background, outside any tool call, so what it stores names no session (issue #54). */
  private runInBackground(task: () => Promise<unknown>) {
    const tracked = this.callContext.exit(task).catch((error: unknown) => console.error('Drillmaster background work failed:', error))
    this.backgroundWork.add(tracked)
    void tracked.finally(() => this.backgroundWork.delete(tracked))
    return tracked
  }

  /** The session of the Drillmaster tool call running, when one was found for it. */
  private sessionOfCall() {
    return this.callContext.getStore()?.sessionId
  }

  async idle() {
    while (this.backgroundWork.size > 0) await Promise.all([...this.backgroundWork])
  }

  async events(projectDir: string) {
    return this.logOf(this.projectOf(projectDir).key).events()
  }

  async state(projectDir: string): Promise<ProjectState> {
    return this.logOf(this.projectOf(projectDir).key).state()
  }

  /** A page or view of the project's log, made again only once the log changed. */
  private pageOf<T>(projectId: string, key: string, make: (events: readonly DrillmasterEvent[]) => T) {
    return this.logOf(projectId).page(key, (snapshot) => make(snapshot.events))
  }

  async projectView(projectId: string) {
    const view = await this.pageOf(projectId, 'project', (events) => views.projectView(projectId, events))
    if (!view) throw new UserError(`No project ${projectId}`, 404)
    return view
  }

  async workItemView(projectId: string, workItemId: string) {
    const view = await this.pageOf(projectId, `item-view ${workItemId}`, (events) => views.workItemView(events, workItemId))
    if (!view) throw new UserError(`No work item ${workItemId} in project ${projectId}`, 404)
    return view
  }

  async workflowPage(projectId: string, at?: string) {
    const page = await this.pageOf(projectId, `workflow ${at ?? ''}`, (events) => workflowPageView(events, at))
    if (!page) throw new UserError(`No project ${projectId}`, 404)
    return page
  }

  async workItemPage(projectId: string, workItemId: string, at?: string) {
    const page = await this.pageOf(projectId, `item ${workItemId} ${at ?? ''}`, (events) => workItemPageView(events, workItemId, at))
    if (!page) throw new UserError(`No work item ${workItemId} in project ${projectId}`, 404)
    return page
  }

  async drillmasterPage(projectId: string, at?: string) {
    return this.pageOf(projectId, `drillmaster ${at ?? ''}`, (events) => drillmasterPageView(events, TOOL_NAMES, at))
  }

  async changesPage(projectId: string, at?: string) {
    return this.pageOf(projectId, `changes ${at ?? ''}`, (events) => changesView(events, at))
  }

  async workItemsList(projectId: string, at?: string) {
    return this.pageOf(projectId, `list ${at ?? ''}`, (events) => workItemsListView(events, at))
  }

  async componentHistory(projectId: string, guid: string) {
    const history = await this.pageOf(projectId, `history ${guid}`, (events) => componentHistory(events, guid))
    if (!history) throw new UserError(`No workflow component ${guid} in project ${projectId}`, 404)
    return history
  }

  async artifact(projectId: string, workItemId: string, name: string) {
    const item = (await this.logOf(projectId).state()).workItems[workItemId]
    const recorded = item?.artifacts.find((artifact) => artifact.name === name)
    const project = await this.placeOfKey(projectId).catch(() => undefined)
    // Kept on this machine, or else read from the clone once pushed (issue #68).
    const bytes = recorded ? (project ? await this.artifactBytes(project, this.publisherFor(project), workItemId, name) : await this.ports.artifacts.read(projectId, workItemId, name)) : undefined
    if (!recorded || !bytes) throw new UserError(`No artifact ${name} on work item ${workItemId}`, 404)
    return { mediaType: recorded.media_type, bytes }
  }

  /**
   * Sets a work folder up as a Drillmaster project: the pin and workflow 0.0.0 are pushed to the
   * Drillmaster repository first, then `.drillmaster` names it in the work folder.
   */
  async init(projectDir: string, objective: unknown, repository: { url: string; folder?: string }, definedMeasures: unknown = []) {
    const parsedWorkflow = parseWorkflowZero(objective, definedMeasures)
    if (!parsedWorkflow.success) {
      throw new UserError(`Invalid objective: ${z.prettifyError(parsedWorkflow.error)}`)
    }
    const workflow = parsedWorkflow.data
    const existing = this.resolve(projectDir)
    const place = { url: repository.url, folder: repository.folder ?? existing?.repository?.folder ?? defaultFolderOf(projectDir) }
    if (existing?.repository && (existing.repository.url !== place.url || existing.repository.folder !== place.folder)) {
      throw new UserError(`This folder belongs to the project in ${existing.repository.url} (folder ${existing.repository.folder}), as its .drillmaster says. Setup doesn't move it to another one.`, 409)
    }
    if (existing) {
      const log = this.logOf(existing.key)
      await log.events()
      if (!log.loaded) throw new UserError(log.notLoadedMessage(), 503)
    }
    if (existing && foldState(await this.logOf(existing.key).events()).initialized) {
      throw new UserError('This project already has a workflow. It changes only through a staged change Owner approves: /drillmaster:stage-workflow-change, then /drillmaster:commit-workflow-changes.', 409)
    }
    // Checked before anything is pushed, so a folder that can't be linked leaves no half-set-up project behind.
    const linkProblem = this.ports.projects.linkProblem(projectDir)
    if (linkProblem) throw new UserError(linkProblem, 409)
    const candidate: ProjectRef = { key: projectKey(place), repository: place }
    const publisher = this.publisherFor(candidate)
    if (publisher) {
      await publisher.setUp(workflow, VERSION).catch((error: unknown) => {
        if (error instanceof RepositoryConflict) throw new UserError(error.message, 409)
        throw new UserError(`The Drillmaster repository ${place.url} does not take a push from Drillmaster: ${error instanceof Error ? error.message : String(error)}`)
      })
    }
    if (publisher) this.keepPin(candidate.key, VERSION)
    const project = await this.ports.projects.link(projectDir, place)
    await this.withProjectLock(projectDir, () => this.appendEvent(project, { type: 'project_initialized', dir: path.resolve(projectDir), workflow }))
    return { workflow, project }
  }

  async hook(projectDir: string, hookEvent: string, payload: unknown) {
    if (!(HOOK_EVENTS as readonly string[]).includes(hookEvent)) throw new UserError(`Unknown hook event: ${hookEvent}`, 404)
    if (typeof payload !== 'object' || payload === null) throw new UserError('The hook payload must be a JSON object')
    // A folder without .drillmaster isn't traced.
    const resolved = this.resolve(projectDir)
    if (!resolved) return { stored: 0, output: undefined }
    const sessionId = (payload as HookPayload).session_id
    const notice = hookEvent === 'SessionStart' ? await this.pinNoticeOf(resolved, typeof sessionId === 'string' ? sessionId : undefined) : undefined
    const lateNotice = hookEvent === 'UserPromptSubmit' && typeof sessionId === 'string' ? this.missedPinNoticeOf(resolved, sessionId) : undefined
    const log = this.logOf(resolved.key)
    await log.events()
    // A log that couldn't read the clone tries again at a session's start, cloning if it must (issue #68).
    if (hookEvent === 'SessionStart' && !log.loaded) await log.retryLoad({ clone: true })
    if (!log.loaded) {
      // It stores nothing: events from a partial state would be wrong. The session's start still says why.
      this.projectDirsSeen.add(projectDir)
      if (hookEvent !== 'SessionStart') return { stored: 0, output: undefined }
      const message = [log.notLoadedMessage(), ...(notice ? [notice] : [])].join(' ')
      return { stored: 0, output: { systemMessage: message, hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: `${message} Tell Owner.` } } }
    }
    const storeNotes = hookEvent === 'SessionStart' ? await this.storeNotesOf(resolved) : []
    const answer = await this.withProjectLock(projectDir, async (projectId, project) => {
      const events = await this.logOf(projectId).events()
      const state = foldState(events)
      const context = hookEvent === 'SessionStart' ? { retrospectiveDue: retrospectiveDue(state, events), repositoryProblem: this.repositoryProblemOf(projectId), pinNotice: notice, storeNotes } : {}
      if (hookEvent === 'SessionStart') this.runInBackground(() => this.importFromRepository(projectDir))
      this.projectDirsSeen.add(projectDir)
      const outcome = handleHook(state, hookEvent, payload as HookPayload, this.options.recordRawHookPayloads ?? false, context)
      for (const event of outcome.events) await this.appendEvent(project, event)
      // A project not imported here yet has no brief, but the pin's notice still reaches Owner.
      const output = notice && !outcome.output ? { systemMessage: notice, hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: `${notice} Tell Owner.` } } : outcome.output
      return { stored: outcome.events.length, output: lateNotice ? withLatePinNotice(output, lateNotice) : output }
    })
    // Once the hook's events are stored, apart from its answer (issue #69): the tokens the session's
    // replies used, and at a session's start any transcript a crash or a stopped server left unread.
    if (typeof sessionId === 'string' && TRANSCRIPT_READ_HOOKS.has(hookEvent)) this.runInBackground(async () => this.readTranscriptsOf(resolved, sessionId))
    if (hookEvent === 'SessionStart') this.runInBackground(async () => this.sweepTranscripts(resolved))
    return answer
  }

  tools() {
    return TOOLS
  }

  /** By project and session: a transcript read running, and whether another was asked for meanwhile. */
  private readonly transcriptReads = new Map<string, { again: boolean }>()

  private transcriptHost(project: ProjectRef): TranscriptReaderHost {
    return {
      files: this.ports.transcripts ?? nodeTranscriptFiles,
      state: () => this.logOf(project.key).state(),
      commit: (commit) =>
        this.withLockOn(project, async (projectId) => {
          for (const event of commit(await this.logOf(projectId).state())) await this.appendEvent(project, event)
        }),
    }
  }

  /** Reads the session's transcripts (issue #69); a read asked for while one runs runs once more after it. */
  private async readTranscriptsOf(project: ProjectRef, sessionId: string) {
    const key = `${project.key}|${sessionId}`
    const running = this.transcriptReads.get(key)
    if (running) {
      running.again = true
      return
    }
    const read = { again: true }
    this.transcriptReads.set(key, read)
    try {
      while (read.again) {
        read.again = false
        await readSessionTranscripts(this.transcriptHost(project), sessionId)
      }
    } finally {
      this.transcriptReads.delete(key)
    }
  }

  private async sweepTranscripts(project: ProjectRef) {
    const log = this.logOf(project.key)
    const sessions = await sessionsToSweep(this.ports.transcripts ?? nodeTranscriptFiles, await log.state(), await log.events(), Date.parse(this.ports.clock.now()))
    for (const sessionId of sessions) await this.readTranscriptsOf(project, sessionId)
  }

  /**
   * Runs a Drillmaster tool call. `toolUseId`: Claude Code's id of the call, which the shim forwards;
   * the call's session is the one whose PreToolUse trace has it (issue #54), and every event the call
   * writes names it. A call with none found goes ahead without a session.
   */
  async callTool(projectDir: string, toolName: string, toolArgs: unknown, toolUseId?: string): Promise<ToolResult> {
    const sessionId = toolUseId ? await this.sessionOfToolUse(projectDir, toolUseId) : undefined
    return this.callContext.run(sessionId ? { sessionId } : {}, () => this.runToolCall(projectDir, toolName, toolArgs))
  }

  /**
   * The session of the PreToolUse trace with this tool use id, read in one turn of the project lock:
   * the hook's request came first and asked for the lock first. None in a folder that is no project yet.
   */
  private async sessionOfToolUse(projectDir: string, toolUseId: string): Promise<string | undefined> {
    const project = this.resolve(projectDir)
    if (!project) return undefined
    return this.withLockOn(project, async (projectId) => {
      const events = await this.logOf(projectId).events()
      const trace = events.findLast((event) => event.type === 'work_trace' && event.hook === 'PreToolUse' && event.tool_use_id === toolUseId)
      return trace?.type === 'work_trace' ? trace.session_id : undefined
    })
  }

  private async runToolCall(projectDir: string, toolName: string, toolArgs: unknown): Promise<ToolResult> {
    try {
      const oldCall = refusalOfOldCall(toolName, toolArgs)
      if (oldCall) throw new UserError(oldCall)
      // A log that couldn't read the repository answers nothing from a partial state (issue #68).
      const project = this.resolve(projectDir)
      if (project) {
        const log = this.logOf(project.key)
        await log.events()
        if (!log.loaded) throw new UserError(log.notLoadedMessage(), 503)
      }
      switch (toolName) {
        case 'workflow_get':
          return jsonResult(await this.describeWorkflow(projectDir, parseToolArgs(WorkflowGetArgs, toolArgs)))
        case 'work_item_start':
          return await this.startWorkItem(projectDir, parseToolArgs(WorkItemStartArgs, toolArgs))
        case 'work_item_resume':
          return await this.resumeWorkItem(projectDir, parseToolArgs(WorkItemResumeArgs, toolArgs))
        case 'work_item_update':
          return await this.updateWorkItem(projectDir, parseToolArgs(WorkItemUpdateArgs, toolArgs))
        case 'work_item_skip':
          return await this.skipStep(projectDir, parseToolArgs(WorkItemSkipArgs, toolArgs))
        case 'work_item_report':
          return await this.reportWork(projectDir, parseToolArgs(WorkItemReportArgs, toolArgs))
        case 'work_item_gate':
          return await this.handInGate(projectDir, parseToolArgs(WorkItemGateArgs, toolArgs))
        case 'work_item_deliver':
          return await this.deliver(projectDir, parseToolArgs(WorkItemDeliverArgs, toolArgs))
        case 'work_item_abandon':
          return await this.abandon(projectDir, parseToolArgs(WorkItemAbandonArgs, toolArgs))
        case 'work_item_stop':
          return await this.stopWork(projectDir, parseToolArgs(WorkItemStopArgs, toolArgs))
        case 'work_item_status': {
          const statusArgs = parseToolArgs(WorkItemStatusArgs, toolArgs)
          const statusItem = statusItemOf(await this.state(projectDir), statusArgs)
          const decidedInChat = await this.decideFromOwnerWords(projectDir, (question) => 'work_item_id' in question && question.work_item_id === statusItem.work_item_id)
          const status = await this.buildWorkStatus(projectDir, statusItem.work_item_id, statusArgs)
          return jsonResult(decidedInChat.length ? { decided_in_chat: decidedInChat, ...status } : status)
        }
        case 'work_item_find':
          return jsonResult(findWorkItems(await this.events(projectDir), parseToolArgs(WorkItemFindArgs, toolArgs)))
        case 'query_logs':
          return await this.queryLogs(projectDir, parseToolArgs(QueryLogsArgs, toolArgs))
        case 'workflow_find': {
          const findArgs = parseToolArgs(WorkflowFindArgs, toolArgs)
          return jsonResult(findWorkflowParts(foldState(await this.events(projectDir)), findArgs))
        }
        case 'workflow_setup': {
          const setupArgs = parseToolArgs(SetupArgs, toolArgs)
          const { workflow } = await this.init(projectDir, { text: setupArgs.objective, measures: setupArgs.measures.map(currentMeasureName) }, { url: setupArgs.drillmaster_repository, folder: setupArgs.folder }, setupArgs.define_measures)
          return jsonResult({
            workflow,
            note: 'Workflow 0.0.0 holds only the objective. Agent does its best, Owner steps in where needed, and the workflow grows from that. Commit .drillmaster with the code: it is how Drillmaster knows this folder.',
          })
        }
        case 'workflow_retrospective': {
          const args = parseToolArgs(RetroArgs, toolArgs)
          if (args.retro_id === undefined) return jsonResult(await this.runRetrospective(projectDir))
          if (args.analysis === undefined) return jsonResult(await this.readRetrospective(projectDir, args.retro_id))
          return jsonResult(await this.recordRetrospective(projectDir, args.retro_id, args.analysis, args.proposals ?? []))
        }
        case 'workflow_stage':
          return jsonResult(await this.stage(projectDir, parseToolArgs(StageArgs, toolArgs)))
        default:
          throw new UserError(`Unknown tool: ${toolName}`, 404)
      }
    } catch (error) {
      const isCallersMistake =
        error instanceof UserError ||
        error instanceof WorkflowQueryError ||
        error instanceof work.Refused ||
        error instanceof InvalidChange ||
        error instanceof InvalidAnswer ||
        error instanceof InvalidArtifact ||
        error instanceof InvalidReference ||
        error instanceof InvalidKey
      if (isCallersMistake) return { content: [{ type: 'text', text: withoutWorkItemId(error.message) }], isError: true }
      throw error
    }
  }

  private async describeWorkflow(projectDir: string, query: z.infer<typeof WorkflowGetArgs>) {
    const events = await this.events(projectDir)
    const state = foldState(events)
    const view = viewWorkflow(state, { ...query, stage: query.stage === undefined ? undefined : Number(parseRef(query.stage, 'stage').name), version: query.version === undefined ? undefined : toSemver(query.version) })
    if (view.kind !== 'overview') return view
    const deliveredItems = measureDeliveredItems(events)
    const measures = Object.fromEntries(
      view.objective.measures.map((measure) => [
        measure,
        { last_5: averageMeasure(lastItemsWithMeasure(deliveredItems, measure), measure), all: averageMeasure(deliveredItems, measure), delivered: deliveredItems.length },
      ]),
    )
    // The version's scoreboard, in place of the experiments' verdicts (issue #66).
    // The project's running total of tokens on its work items (issue #69).
    return { ...view, measures, scoreboard: scoreboardOf(events, view.version) ?? null, tokens: projectTokens(events) }
  }

  private async startWorkItem(projectDir: string, args: z.infer<typeof WorkItemStartArgs>): Promise<ToolResult> {
    // A delivered item whose measures are still unjudged is tried again (issue #66).
    this.runInBackground(() => this.judgeWaitingMeasures(projectDir))
    const started = await this.runLabelled(projectDir, (state, events) => {
      // First: a session holding another item is told so before anything else is checked (issue #54).
      work.refuseIfSessionHolds(state, this.sessionOfCall(), 'work_item_start', { key: args.key })
      if (!state.workflow) throw new UserError(NO_WORKFLOW_YET)
      const workflow = work.withBuiltInStep(state.workflow)
      const key = work.parseNewKey(state, args.key)
      const title = parseTitle(args.title, key)
      refuseKeyOfOpenItem(state, key)
      const patch = work.patchOfLabels([workflow], args.labels ?? {})
      const target = args.target_stage === undefined ? undefined : targetStageOf(state.workflow, args.target_stage)
      // The label test gives the start position: the first step that applies, past those whose if is false.
      const walked = work.startWalk(workflow, work.labelValuesOf(workflow, work.withLabels({ labels: {} }, patch).labels))
      if (walked.waitingFor.length) {
        throw new work.LabelsNeeded(
          `The work item can't start: it needs label ${work.labelsWaitedFor(walked.waitingFor)}, and they are not reported. Send them with the start, as \`labels: {"<name>": true}\` or false, and argue them in its description. Nothing is stored.`,
          work.labelsNeededEvent(workflow, { key }, walked.startsAt, walked.waitingFor),
        )
      }
      const startsAt = walked.startsAt
      const startStage = workflow.stages.find((stage) => stage.n === startsAt.stage)
      if (target && startStage && startStage.n > target.n) {
        throw new UserError(
          `This work item starts at step ${startsAt.stage}.${startsAt.step}, in stage ${startStage.n} "${startStage.name}", past stage ${target.n} "${target.name}", the last this session works on (target_stage). Name a later target_stage, or leave it out. To go on with an open work item, use work_item_resume.`,
        )
      }
      const name = nameOf({ key, title })
      // Every stage up to the target, for servers before 0.15, which read the session's stages.
      const session = target ? { target_stage_guid: target.guid, stage_guids: state.workflow.stages.filter((stage) => stage.n <= target.n).map((stage) => stage.guid) } : {}
      return {
        patch,
        snapshot: JSON.stringify([workflow.version, startsAt, work.keyHolders(state, key).map((item) => item.work_item_id)]),
        record: { key },
        at: work.atStep(workflow, startsAt.stage, startsAt.step),
        check: { workflows: [workflow], key, name, description: args.description, at: startsAt, itemEvents: [], records: startRecordsOf(events, key) },
        store: async (project: ProjectRef, projectId: string) => {
          const agentToken = this.ports.ids.secret()
          const workItemId = this.ports.ids.next('wi')
          // Starting is a publish moment once the whole start is stored, not at each of its events.
          const whole = { publish: false }
          await this.appendEvent(
            project,
            { type: 'work_item_started', work_item_id: workItemId, issue: name, key, title, description: args.description, workflow_version: workflow.version, token_hash: hashToken(agentToken), ...walked.first.next, ...session },
            whole,
          )
          if (patch.length) await this.appendEvent(project, work.labelsReportedEvent(workflow, workItemId, startsAt, patch), whole)
          const after = foldState(await this.logOf(projectId).events())
          const item = after.workItems[workItemId]!
          const moved = work.moveOn(after, item, workflow, walked.first, { alreadyThere: true })
          for (const movedEvent of moved.events) await this.appendEvent(project, movedEvent, whole)
          this.publishInBackground(project)
          const move = work.describeMove(moved)
          const answer = { work_item_id: workItemId, key, title, agent_token: agentToken, workflow_version: workflow.version, ...moved.next, ...move }
          const markdown = this.withHoldLine(
            render.renderStarted({ workItemId, agentToken, name, key, workflow, move, sessionStages: target ? work.sessionStagesOf(workflow, item) : undefined, inSession: work.inSession(workflow, item) }),
            item,
          )
          return { markdown, answer, workItemId }
        },
      }
    })
    return this.withOwnerQuestions(projectDir, started.workItemId, started.markdown, started.answer)
  }

  private async resumeWorkItem(projectDir: string, args: z.infer<typeof WorkItemResumeArgs>): Promise<ToolResult> {
    if ((args.key === undefined) === (args.work_item_id === undefined)) {
      throw new UserError('Name the work item to resume by exactly one of `key` and `work_item_id`: work_item_resume({key: "KEE-12"}), or with its work item id instead.')
    }
    const resumed = await this.withProjectLock(projectDir, async (projectId, project) => {
      const { events, state } = await this.logOf(projectId).snapshot()
      // A session holding another item is told so before an unknown or closed item is (issue #54).
      const sessionId = this.sessionOfCall()
      try {
        work.refuseIfSessionHolds(state, sessionId, 'work_item_resume', { key: args.key, work_item_id: namedItemOf(state, args)?.work_item_id }, (held) =>
          args.work_item_id !== undefined ? held.work_item_id === args.work_item_id.trim() : held.key !== null && sameKey(held.key, args.key!),
        )
      } catch (refusal) {
        if (refusal instanceof work.SessionHoldsItem) await this.appendEvent(project, refusal.event)
        throw refusal
      }
      const item = openItemOf(state, args)
      const takenOverFrom = sessionId && item.held_by && item.held_by !== sessionId ? item.held_by : undefined
      const workflow = work.workflowOfWorkItem(state, item)
      const canMoveOn = item.status === 'active' && !item.pending_gate && !item.pending_skip && item.stage !== null
      const moved = canMoveOn ? work.moveOn(state, { ...item, target_stage_guid: null, stage_guids: null }, workflow, { next: { stage: item.stage, step: item.step }, done: item.gates_done }) : undefined
      // The target is named as workflow_get lists the stages: in the version the work item is on once
      // this resume has moved it, where it then stands.
      const targetWorkflow = moved?.update?.to ?? findVersion(state, item.workflow_version)!
      const standsAt = moved ? moved.next.stage : item.stage
      const target = args.target_stage === undefined ? undefined : targetStageOf(targetWorkflow, args.target_stage)
      if (target && standsAt !== null && target.n < standsAt) {
        throw new UserError(`The work item is already at stage ${standsAt}, past stage ${target.n} "${target.name}": name stage ${standsAt} or a later one as target_stage, or leave it out.`)
      }
      const session = target ? { target_stage_guid: target.guid, stage_guids: targetWorkflow.stages.filter((stage) => stage.n <= target.n).map((stage) => stage.guid) } : {}
      const agentToken = this.ports.ids.secret()
      await this.appendEvent(project, { type: 'work_item_resumed', work_item_id: item.work_item_id, token_hash: hashToken(agentToken), ...session, ...(takenOverFrom ? { took_over_from: takenOverFrom } : {}) })
      for (const movedEvent of moved?.events ?? []) await this.appendEvent(project, movedEvent)
      const update = moved?.update
      const after = foldState(await this.logOf(projectId).events())
      const current = after.workItems[item.work_item_id]!
      const currentWorkflow = work.workflowOfWorkItem(after, current)
      const position = { stage: current.stage, step: current.step }
      const move = {
        ...(moved ? work.describeMove(moved) : { next: position, done: current.gates_done }),
        session_done: work.outsideSessionStages(currentWorkflow, current, position),
      }
      const answer = { work_item_id: current.work_item_id, key: current.key, title: current.title, agent_token: agentToken, workflow_version: current.workflow_version, stage: current.stage, step: current.step, ...move }
      const markdown = render.renderResumed({
        workItemId: current.work_item_id,
        agentToken,
        name: current.issue,
        workflow: currentWorkflow,
        item: current,
        sessionStages: work.sessionStagesOf(currentWorkflow, current),
        inSession: work.inSession(currentWorkflow, current),
        outsideSession: work.outsideSessionStages(currentWorkflow, current, current),
        update: update && work.describeUpdate(update),
        move,
      })
      const takeOver = takenOverFrom ? `${work.heldNameOf(current)} was held by another session, last active ${lastActiveOf(events, takenOverFrom) ?? 'at an unknown time'}; its token is now void.` : undefined
      return { markdown: this.withHoldLine(takeOver ? `${markdown}\n\n${takeOver}` : markdown, current), answer, workItemId: current.work_item_id }
    })
    return this.withOwnerQuestions(projectDir, resumed.workItemId, resumed.markdown, resumed.answer)
  }

  /** Changes a work item's key, title or description: a publish moment. */
  private async updateWorkItem(projectDir: string, args: z.infer<typeof WorkItemUpdateArgs>): Promise<ToolResult> {
    return this.withProjectLock(projectDir, async (projectId, project) => {
      const state = foldState(await this.logOf(projectId).events())
      const item = findWorkItemByTokenHash(state, hashToken(args.token))
      if (!item) throw new UserError(UNKNOWN_TOKEN, 403)
      if (!work.isOpen(item)) throw new UserError(item.status === 'abandoned' ? work.abandonedLine(item) : `Work item ${item.work_item_id} is closed: it was delivered with your post mortem, so it doesn't change any more.`)
      const { patch } = args
      if (patch.key === undefined && patch.title === undefined && patch.description === undefined) throw new UserError('A patch changes at least one of key, title and description.')
      const key = patch.key === undefined ? item.key : work.parseNewKey(state, patch.key)
      if (patch.key !== undefined) refuseKeyOfOpenItem(state, key!, item.work_item_id)
      // A new title is checked in full; a title kept is checked only against a new key, as titles folded from old events are never checked.
      const title = patch.title !== undefined ? parseTitle(patch.title, key ?? undefined) : item.title
      if (patch.title === undefined && patch.key !== undefined && title) refuseTitleOfKey(title, key!)
      const changes = {
        ...(key !== item.key ? { key: { from: item.key, to: key! } } : {}),
        ...(title !== item.title ? { title: { from: item.title, to: title } } : {}),
        ...(patch.description !== undefined && patch.description !== item.description ? { description: { from: item.description, to: patch.description } } : {}),
      }
      if (Object.keys(changes).length === 0) throw new UserError('Nothing changes: the work item already has what the patch gives.')
      await this.appendEvent(project, { type: 'work_item_edited', work_item_id: item.work_item_id, changes, ...(args.why?.trim() ? { why: args.why } : {}) })
      const changed = Object.entries(changes).map(([field, change]) => (field === 'description' ? 'the description' : `${field} "${change.to}"${change.from ? ` (was "${change.from}")` : ''}`))
      const name = nameOf({ key, title })
      return workResult(`**Updated** ${item.work_item_id}: ${changed.join(', ')}. It is ${name} now.`, { work_item_id: item.work_item_id, key, title, changed: Object.keys(changes) })
    })
  }

  private async skipStep(projectDir: string, args: z.infer<typeof WorkItemSkipArgs>): Promise<ToolResult> {
    const requested = await this.runLabelled(projectDir, (state, events) => {
      const item = findWorkItemByTokenHash(state, hashToken(args.token))
      if (!item) throw new UserError(UNKNOWN_TOKEN, 403)
      const workflow = work.workflowOfWorkItem(state, item)
      const patch = work.changedLabels(item.labels, work.patchOfLabels([workflow, ...(state.workflow ? [state.workflow] : [])], args.labels ?? {}))
      const decision = work.requestSkip(state, item, { ...stepOfRef(workflow, args.step), why: args.why }, patch)
      return {
        ...this.plannedOfItem(state, events, item, patch, {}),
        store: async (project: ProjectRef) => {
          for (const newEvent of decision.events) await this.appendEvent(project, newEvent)
          return { answer: decision.answer as unknown as render.SkipOutcome, workItemId: item.work_item_id }
        },
      }
    })
    const answer = requested.answer.skip === 'pending' && requested.answer.decided_by === 'drillmaster' ? await this.judgeSkip(projectDir, requested.workItemId) : requested.answer
    const state = await this.state(projectDir)
    const item = state.workItems[requested.workItemId]!
    const workflow = work.workflowOfWorkItem(state, item)
    const markdown = 'no_longer_applies' in answer ? render.renderNoLongerApplies(workflow, answer as unknown as render.NoLongerApplies, item) : render.renderSkipOutcome(workflow, answer, item)
    return this.withOwnerQuestions(projectDir, requested.workItemId, markdown, answer as unknown as Record<string, unknown>)
  }

  /** Judged outside the project lock, like a Drillmaster gate. */
  private async judgeSkip(projectDir: string, workItemId: string): Promise<render.SkipOutcome> {
    const events = await this.events(projectDir)
    const state = foldState(events)
    const item = state.workItems[workItemId]!
    const request = events.filter((event) => event.type === 'step_skip_requested' && event.work_item_id === workItemId).at(-1) as StepSkipRequested
    const workflow = work.workflowOfWorkItem(state, item)
    let verdict: { accepted: boolean; why: string }
    try {
      const { answer } = await this.review(this.projectOf(projectDir), { kind: SKIP_REVIEW_KIND, prompt: buildSkipPrompt(workflow, item, request, events) }, { work_item_ids: [workItemId], step_guid: request.step_guid ?? null })
      verdict = readSkipAnswer(answer)
    } catch (error) {
      verdict = { accepted: false, why: `Drillmaster could not judge the skip (${error instanceof Error ? error.message : String(error)}). Do the step.` }
    }
    return this.withProjectLock(projectDir, async (projectId, project) => {
      const current = foldState(await this.logOf(projectId).events())
      const currentItem = current.workItems[workItemId]!
      if (currentItem.pending_skip?.decided_by !== 'drillmaster') return { skip: 'pending', stage: request.stage, step: request.step, note: 'The skip was decided while Drillmaster judged it. Check work_item_status.' }
      const decision = work.decideSkip(current, currentItem, { ...verdict, by: 'drillmaster' })
      for (const newEvent of decision.events) await this.appendEvent(project, newEvent)
      return decision.answer as unknown as render.SkipOutcome
    })
  }

  /**
   * Stores a call's events. The files of `artifacts` are saved under the event that carries them (a
   * report, or a gate hand-in), its id allocated first; a call that stores no such event saves none.
   */
  private async storeEvents(project: ProjectRef, projectId: string, workItemId: string, events: readonly NewEvent[], artifacts: readonly WorkFolderFile[]) {
    const stored: DrillmasterEvent[] = []
    for (const newEvent of events) {
      if (artifacts.length && (newEvent.type === 'work_reported' || newEvent.type === 'gate_submitted')) {
        // Nothing is saved for an event the log would refuse, and a refused one leaves no file (issue #68).
        const log = this.logOf(projectId)
        if (!log.loaded) throw new UserError(log.notLoadedMessage(), 503)
        const id = this.ports.ids.next('ev')
        const saved = await Promise.all(artifacts.map((artifact) => this.ports.artifacts.save(projectId, workItemId, artifact, id)))
        try {
          stored.push(await this.appendEvent(project, { ...newEvent, artifacts: saved }, { id }))
        } catch (error) {
          await Promise.all(saved.map((artifact) => this.ports.artifacts.remove(projectId, workItemId, artifact.name).catch(() => {})))
          throw error
        }
      } else stored.push(await this.appendEvent(project, newEvent))
    }
    return stored
  }

  private async reportWork(projectDir: string, args: z.infer<typeof WorkItemReportArgs>): Promise<ToolResult> {
    const files = await readFromWorkFolder(projectDir, args.artifacts)
    const reported = await this.withProjectLock(projectDir, async (projectId, project) => {
      const state = foldState(await this.logOf(projectId).events())
      if (!state.workflow) throw new UserError(NO_WORKFLOW_YET)
      const item = findWorkItemByTokenHash(state, hashToken(args.token))
      if (!item) throw new UserError(UNKNOWN_TOKEN, 403)
      const workflow = work.workflowOfWorkItem(state, item)
      const decision = work.recordReport(workflow, item, { kind: args.kind, text: args.text, why: args.why, ...(args.step === undefined ? {} : stepOfRef(workflow, args.step)) })
      const stored = await this.storeEvents(project, projectId, item.work_item_id, decision.events, files)
      const artifacts = stored.flatMap((event) => (event.type === 'work_reported' ? (event.artifacts ?? []).map((artifact) => artifact.name) : []))
      return { recorded: decision.answer, answer: { ...decision.answer, ...(artifacts.length ? { artifacts } : {}) }, workItemId: item.work_item_id, artifacts }
    })
    const markdown = render.renderReported(String(reported.recorded.recorded), { stage: reported.recorded.stage as number | null, step: reported.recorded.step as number | null }, reported.artifacts)
    return this.withOwnerQuestions(projectDir, reported.workItemId, markdown, reported.answer, false)
  }

  private async handInGate(projectDir: string, args: z.infer<typeof WorkItemGateArgs>): Promise<ToolResult> {
    const files = await readFromWorkFolder(projectDir, args.artifacts)
    const outcome = await this.runLabelled(projectDir, (state, events) => {
      if (!state.workflow) throw new UserError(NO_WORKFLOW_YET)
      const item = findWorkItemByTokenHash(state, hashToken(args.token))
      if (!item) throw new UserError(UNKNOWN_TOKEN, 403)
      const workflow = work.workflowOfWorkItem(state, item)
      const at = stepOfRef(workflow, args.step)
      const patch = work.changedLabels(item.labels, work.patchOfLabels([workflow, state.workflow], args.labels ?? {}))
      const captureTraces = workTracesOf(events, item.work_item_id, at).filter((trace) => trace.captures?.length).map((trace) => trace.id)
      const decision = work.handInGate(state, item, { ...at, self_check: args.self_check_report, text: args.text }, captureTraces, patch)
      return {
        ...this.plannedOfItem(state, events, item, patch, { handIn: args.text }),
        // The files are saved once the call's refusals and label test ran for the last time, just before its events are stored.
        store: async (project: ProjectRef, projectId: string) => {
          const stored = await this.storeEvents(project, projectId, item.work_item_id, decision.events, files)
          const submitted = stored.find((event) => event.type === 'gate_submitted')
          return { answer: decision.answer, gateSubmissionToJudge: submitted?.type === 'gate_submitted' && submitted.gate === 'drillmaster' ? submitted.id : undefined, workItemId: item.work_item_id }
        },
      }
    })
    // A Drillmaster gate is judged outside the project lock, so hooks keep flowing meanwhile.
    const answer = (outcome.gateSubmissionToJudge ? await this.judgeDrillmasterGate(projectDir, outcome.gateSubmissionToJudge) : outcome.answer) as Record<string, unknown>
    const state = await this.state(projectDir)
    const item = state.workItems[outcome.workItemId]!
    const workflow = work.workflowOfWorkItem(state, item)
    const markdown = 'no_longer_applies' in answer ? render.renderNoLongerApplies(workflow, answer as unknown as render.NoLongerApplies, item) : render.renderGateOutcome(workflow, answer as unknown as render.GateOutcome, item)
    return this.withOwnerQuestions(projectDir, outcome.workItemId, markdown, answer, true)
  }

  /** Delivers the work item with Agent's post mortem, in one call: Drillmaster's post mortem follows. */
  private async deliver(projectDir: string, args: z.infer<typeof WorkItemDeliverArgs>): Promise<ToolResult> {
    const delivered = await this.withProjectLock(projectDir, async (projectId, project) => {
      const events = await this.logOf(projectId).events()
      const state = foldState(events)
      if (!state.workflow) throw new UserError(NO_WORKFLOW_YET)
      const item = findWorkItemByTokenHash(state, hashToken(args.token))
      if (!item) throw new UserError(UNKNOWN_TOKEN, 403)
      const workflow = work.workflowOfWorkItem(state, item)
      const { keep, change } = postMortemOf(args.post_mortem)
      const postMortem = { keep: resolveFeedback(workflow, keep, TOOL_NAMES, 'refuse'), change: resolveFeedback(workflow, change, TOOL_NAMES, 'refuse') }
      const decision = work.deliverWorkItem(item, { summary: work.summaryOf(events, item.work_item_id), postMortem })
      for (const newEvent of decision.events) await this.appendEvent(project, newEvent)
      return { answer: decision.answer, workItemId: item.work_item_id }
    })
    // Drillmaster judges the measures on it, and on any delivered item still waiting (issue #66).
    this.runInBackground(() => this.judgeWaitingMeasures(projectDir))
    let markdown = render.renderDelivered(delivered.answer as Parameters<typeof render.renderDelivered>[0])
    const events = await this.events(projectDir)
    const due = retrospectiveDue(foldState(events), events)
    if (due) markdown += `\n\nA workflow retrospective is due: ${due}. Suggest it to Owner (/drillmaster:retrospective); Owner decides when.`
    return this.withOwnerQuestions(projectDir, delivered.workItemId, markdown, delivered.answer, false)
  }

  /**
   * Stops work on a work item (issue #54): the session holding it no longer does, and it stays open
   * at its step. Agent's call, as a report is; Owner's words read in it are read as deliver's are.
   */
  private async stopWork(projectDir: string, args: z.infer<typeof WorkItemStopArgs>): Promise<ToolResult> {
    if (!args.why.trim()) throw new UserError('A stop needs `why`: why work stops here, and what is left.')
    const workItemId = await this.withProjectLock(projectDir, async (projectId, project) => {
      const state = foldState(await this.logOf(projectId).events())
      const item = findWorkItemByTokenHash(state, hashToken(args.token))
      if (!item) throw new UserError(UNKNOWN_TOKEN, 403)
      const name = work.heldNameOf(item)
      if (item.status === 'abandoned') throw new work.Refused(`${work.abandonedLine(item)} It holds no session.`)
      if (item.status === 'delivered') throw new work.Refused(`Work item ${name} is delivered: it is closed and holds no session.`)
      if (item.stopped) throw new work.Refused(`Work on ${name} is already stopped, at ${item.stopped.at}: ${item.stopped.why}`)
      await this.appendEvent(project, { type: 'work_item_stopped', work_item_id: item.work_item_id, why: args.why, stage: item.stage, step: item.step })
      return item.work_item_id
    })
    const answerOf = (item: WorkItemState) => ({ stopped: item.key ?? item.work_item_id, stage: item.stage, step: item.step, why: args.why })
    const markdownOf = (state: ProjectState) => {
      const item = state.workItems[workItemId]!
      const name = work.heldNameOf(item)
      const at = item.stage === null ? 'past its last work step' : `at step ${item.stage}.${item.step}`
      const resumeCall = item.key ? `work_item_resume({key: "${item.key}"})` : 'work_item_resume, by its work item id'
      const waits = item.status === 'active' && work.waitsOnOwner(item) ? ` Owner's words on it count only in a session on ${name}: Owner decides it after ${name} is resumed.` : ''
      return `Work item ${name} is stopped ${at}. This session holds no work item now: start or resume one. ${name} stays open; any session resumes it with ${resumeCall}.${waits}`
    }
    return this.withOwnerQuestions(projectDir, workItemId, markdownOf, answerOf((await this.state(projectDir)).workItems[workItemId]!), false)
  }

  /**
   * Abandons a work item Owner said to abandon (issue #44): it ends early, closed, with Agent's reason
   * and post mortem; Drillmaster's post mortem follows, as after a delivery. Drillmaster only reads
   * whether Owner said it, and can't dispute it. The reason and the post mortem are checked first,
   * since a reading of Owner's words is recorded: a refusal after it would leave a corrected call with
   * no new words to read.
   */
  private async abandon(projectDir: string, args: z.infer<typeof WorkItemAbandonArgs>): Promise<ToolResult> {
    if ((args.key === undefined) === (args.work_item_id === undefined)) {
      throw new UserError('Name the work item to abandon by exactly one of `key` and `work_item_id`: work_item_abandon({key: "KEE-12", why, post_mortem}), or with its work item id instead.')
    }
    const why = args.why.trim()
    if (!why) throw new UserError('An abandon needs `why`: why the work ends here, as Owner gave it.')
    const events = await this.events(projectDir)
    const state = foldState(events)
    if (!state.workflow) throw new UserError(NO_WORKFLOW_YET)
    const item = openItemOf(state, args, { events, action: 'abandon' })
    if (item.status !== 'active') throw new UserError(`Work item ${item.work_item_id} was delivered before, without your post mortem: deliver it with your post mortem instead (work_item_deliver), which closes it.`)
    const workflow = work.workflowOfWorkItem(state, item)
    const { keep, change } = postMortemOf(args.post_mortem)
    const postMortem = { keep: resolveFeedback(workflow, keep, TOOL_NAMES, 'refuse'), change: resolveFeedback(workflow, change, TOOL_NAMES, 'refuse') }
    const workItemId = item.work_item_id
    const questionNow = (current: ProjectState, currentEvents: readonly DrillmasterEvent[]) => {
      const lastMove = work.lastMoveOf(currentEvents, workItemId)
      return lastMove ? itemAbandonQuestion(current, { work_item_id: workItemId, last_move: lastMove, why, post_mortem: postMortem }) : undefined
    }
    const read = await this.readOwnerWords(
      projectDir,
      (question) => question.kind === 'item_abandon' && question.work_item_id === workItemId,
      (current, currentEvents) => [questionNow(current, currentEvents)].filter((question) => question !== undefined),
    )
    const afterEvents = await this.events(projectDir)
    const after = foldState(afterEvents)
    const now = after.workItems[workItemId]!
    if (now.status === 'delivered') throw new UserError(`Work item ${now.issue} was delivered while Drillmaster read Owner's words, so it isn't abandoned.`, 409)
    if (now.status !== 'abandoned') {
      const question = questionNow(after, afterEvents)
      const undecidedWhy = question ? after.ownerWordsUndecided[wordsKeyOf(question)] : undefined
      const reason = this.ports.reviewer instanceof UnavailableReviewer
        ? "Drillmaster's reviewer is off, so it reads none of Owner's words: turn it on with DRILLMASTER_REVIEWER=claude, or in a sandbox start it with --reviewer claude. Nothing is stored."
        : read.error
        ? `Drillmaster could not read Owner's words: ${read.error}${/[.!?]$/.test(read.error) ? '' : '.'} Nothing is stored.`
        : read.rejected.length
          ? "Owner's words say not to abandon it."
          : undecidedWhy
            ? undecidedWhy
            : "Drillmaster did not find Owner saying to abandon it since its last move. Words Drillmaster already read without finding it don't count twice: Owner says it again, naming the work item."
      throw new UserError(`Work item ${now.issue} stays open. ${reason} Owner decides an abandon in Owner's own words.`, 403)
    }
    // An abandoned item counts in no measure: nothing to judge on it, but an earlier delivered item may wait (issue #66).
    this.runInBackground(() => this.judgeWaitingMeasures(projectDir))
    const answer = { abandoned: workItemId, key: now.key, why: now.abandoned!.why, at: now.abandoned!.stage === null ? null : `${now.abandoned!.stage}.${now.abandoned!.step}`, post_mortem: 'recorded', decided_in_chat: read.lines }
    const markdown = render.renderAbandoned(now)
    return this.withOwnerQuestions(projectDir, workItemId, markdown, answer, false)
  }

  /**
   * The result, with what waits for Owner on the work item: first Drillmaster reads what Owner already
   * said and decides what Owner accepted or rejected; what still waits is shown as information.
   */
  /** A take-up's answer: the session now holds the item (issue #54). */
  private withHoldLine(markdown: string, item: WorkItemState) {
    return `${markdown}\n\nThis session now holds ${work.heldNameOf(item)}: stop work on it (work_item_stop) before taking up another. ${work.ONE_ITEM_PER_SESSION}`
  }

  /** `markdown`: the call's answer, or how to word it from the state after Owner's words were read. */
  private async withOwnerQuestions(projectDir: string, workItemId: string, markdownOrWording: string | ((state: ProjectState) => string), answer: Record<string, unknown>, showsLabels = true): Promise<ToolResult> {
    const ofWorkItem = (question: OwnerQuestion) => 'work_item_id' in question && question.work_item_id === workItemId
    const decidedInChat: string[] = []
    // Read again while a reading decides something: what it decided can bear on another question of the work item.
    for (let reading = 0; reading < MAX_OWNER_WORDS_READINGS; reading++) {
      const decided = await this.decideFromOwnerWords(projectDir, ofWorkItem)
      decidedInChat.push(...decided)
      if (decided.length === 0) break
    }
    const state = await this.state(projectDir)
    const questions = pendingOwnerQuestions(state).filter(ofWorkItem)
    const waiting = questions.length ? waitingForOwner(state, questions) : undefined
    const item = state.workItems[workItemId]!
    const markdown = typeof markdownOrWording === 'string' ? markdownOrWording : markdownOrWording(state)
    // The gate or skip this call left waiting for Owner, which Owner had already decided in chat.
    const settledInChat = decidedInChat.length > 0 && ((answer.verdict === 'pending' && !item.pending_gate) || (answer.skip === 'pending' && !item.pending_skip))
    const settlement = settledInChat ? (await this.events(projectDir)).findLast((event) => (event.type === 'gate_verdict' || event.type === 'step_skip_decided') && event.work_item_id === workItemId) : undefined
    const outcome = settlement && 'accepted' in settlement && settlement.accepted ? 'accepted' : 'rejected'
    const shownAnswer = settledInChat
      ? { ...answer, ...(answer.verdict ? { verdict: outcome } : { skip: outcome }), by: 'owner', via: 'chat', note: undefined, next: { stage: item.stage, step: item.step }, done: item.status !== 'active' || item.stage === null }
      : answer
    // The labels the work item waits for, as it is now: the step's own, else those the move past it needs.
    const waitingForLabels = showsLabels ? work.waitingForLabelsOf(state, item).map(work.describeWait) : []
    const { waiting_for_labels: _shownBefore, ...withoutLabels } = shownAnswer
    const labelsAnswer = showsLabels ? { ...withoutLabels, ...(waitingForLabels.length ? { waiting_for_labels: waitingForLabels } : {}) } : shownAnswer
    const labelsText = waitingForLabels.length && (settledInChat || !answer.waiting_for_labels) ? [render.renderWaitingForLabels(waitingForLabels)] : []
    const text = [...(settledInChat ? [] : [markdown]), ...(decidedInChat.length ? [render.renderDecidedInChat(decidedInChat)] : []), ...labelsText, ...(waiting ? [render.renderWaitingForOwner(waiting)] : [])].join('\n\n')
    return workResult(text, { ...labelsAnswer, ...(decidedInChat.length ? { decided_in_chat: decidedInChat } : {}), ...(waiting ? { waiting_for_owner: waiting } : {}) })
  }

  /**
   * Drillmaster's judge reads what Owner said since each pending question's window opened, when Owner
   * said something it hasn't read yet, and decides each question Owner already accepted or rejected,
   * as Owner's decision in chat. If the judge fails, nothing is decided: the question keeps waiting.
   */
  private async decideFromOwnerWords(projectDir: string, isOfInterest: (question: OwnerQuestion) => boolean, extraQuestions: (state: ProjectState, events: readonly DrillmasterEvent[]) => OwnerQuestion[] = () => []): Promise<string[]> {
    return (await this.readOwnerWords(projectDir, isOfInterest, extraQuestions)).lines
  }

  /**
   * decideFromOwnerWords, with the reading's error, if it failed. One reading stages at most one edit
   * of the staged change: another it would stage is left unread, so it is read again on words the
   * first did not use up. A staged edit on an Owner line an earlier edit used counts only where its
   * quote names something else in that line (placeOfQuote).
   */
  private async readOwnerWords(projectDir: string, isOfInterest: (question: OwnerQuestion) => boolean, extraQuestions: (state: ProjectState, events: readonly DrillmasterEvent[]) => OwnerQuestion[] = () => []): Promise<{ lines: string[]; rejected: string[]; error?: string }> {
    const questionsOf = (state: ProjectState, events: readonly DrillmasterEvent[]) => [...new Map([...pendingOwnerQuestions(state), ...extraQuestions(state, events)].map((question) => [wordsKeyOf(question), question])).values()]
    const events = await this.events(projectDir)
    const state = foldState(events)
    const toRead = questionsOf(state, events)
      .filter(isOfInterest)
      .flatMap((question) => {
        const key = wordsKeyOf(question)
        const words = ownerWordsIn(events, wordsWindowOf(state, question))
        const lastOwnerWords = words.findLast((line) => line.by === 'owner')
        return lastOwnerWords && state.ownerWordsJudged[key] !== lastOwnerWords.event_id ? [{ key, question, words, lastOwnerWords: lastOwnerWords.event_id }] : []
      })
    if (toRead.length === 0) return { lines: [], rejected: [] }
    let decisions: ReturnType<typeof readOwnerWordsAnswer> = []
    let undecided: Record<string, string> = {}
    let error: string | undefined
    try {
      // Booked in equal shares on the work items it read Owner's words for; one on the staged change only, on none.
      const workItemIds = [...new Set(toRead.flatMap(({ question }) => ('work_item_id' in question ? [question.work_item_id] : [])))]
      const { answer } = await this.review(this.projectOf(projectDir), { kind: OWNER_WORDS_REVIEW_KIND, prompt: buildOwnerWordsPrompt(toRead) }, { work_item_ids: workItemIds, step_guid: null })
      decisions = readOwnerWordsAnswer(toRead, answer)
      undecided = readUndecidedReasons(toRead, answer, decisions)
    } catch (failure) {
      error = failure instanceof Error ? failure.message : String(failure)
    }
    return this.withProjectLock(projectDir, async (projectId, project) => {
      const lines: string[] = []
      const rejected: string[] = []
      const unread = new Set<string>()
      let stagedOne = false
      for (const decision of decisions) {
        const currentEvents = await this.logOf(projectId).events()
        const current = foldState(currentEvents)
        const question = questionsOf(current, currentEvents).find((candidate) => wordsKeyOf(candidate) === decision.key)
        if (!question) continue
        // Words from before a skip's step count only to skip it, naming the step in full (issue #15).
        const inAdvance = whyInAdvanceDoesNotCount(toRead.find((read) => read.key === decision.key)!, decision)
        if (inAdvance) {
          undecided[decision.key] = inAdvance
          continue
        }
        if (decision.decision === 'rejected' && saidBeforeHandIn(events, question, decision.owner_words)) continue
        // Owner approves a hand-in by naming the workflow version it makes, or its number, so a yes about something else can't approve it (issue #64).
        const version = question.kind === 'staged_change' ? handInVersion(current) : undefined
        if (question.kind === 'staged_change' && decision.decision === 'accepted' && !namesHandIn(toRead, decision, question.hand_in, version)) {
          undecided[decision.key] = version
            ? `Owner's yes ("${decision.quote}") did not name workflow ${version} (or hand-in ${question.hand_in}); it counts only when it does ("approve workflow ${version}").`
            : `Owner's yes ("${decision.quote}") did not name hand-in ${question.hand_in}; it counts only when it does ("yes to hand-in ${question.hand_in}").`
          continue
        }
        // Words said outside the work item's sessions abandon it only when they show they mean it (issue #44): which item, never whether to.
        if (question.kind === 'item_abandon' && decision.decision === 'accepted') {
          const item = current.workItems[question.work_item_id]!
          if (!showsItem(toRead, decision, item)) {
            undecided[decision.key] = `Owner's words ("${decision.quote}") were said in a session not on work item ${item.issue}, and don't show they mean it: Owner names it (${[item.key, item.work_item_id].filter(Boolean).join(' or ')}), or answers your question that names it.`
            continue
          }
        }
        let chat: ChatDecision = decision
        if (question.kind === 'staged_edit' && decision.decision === 'accepted') {
          if (stagedOne) {
            unread.add(decision.key)
            continue
          }
          const words = toRead.find((read) => read.key === decision.key)!.words
          const line = words.find((candidate) => candidate.by === 'owner' && candidate.event_id === decision.owner_words)!
          const place = placeOfQuote(line, decision.quote, decision.quote_verbatim)
          if ('why' in place) {
            undecided[decision.key] = place.why
            continue
          }
          const usedUp = words.filter((candidate) => candidate.by === 'owner' && !candidate.used).map((candidate) => candidate.event_id)
          chat = { ...decision, quote_at: place.at, words_used: [...new Set([...usedUp, line.event_id])] }
          stagedOne = true
        }
        const decided = decideOwnerQuestion(current, question, chat)
        for (const newEvent of decided.events) await this.appendEvent(project, withOwnerSession(currentEvents, newEvent))
        lines.push(...decided.lines)
        if (decision.decision === 'rejected') rejected.push(decision.key)
      }
      const judged = toRead.filter(({ key }) => !unread.has(key))
      if (judged.length) await this.appendEvent(project, { type: 'owner_words_judged', judged: judged.map(({ key, lastOwnerWords }) => ({ question: key, last_words: lastOwnerWords, ...(undecided[key] ? { undecided_why: undecided[key] } : {}) })), ...(error ? { error } : {}) })
      return { lines, rejected, ...(error ? { error } : {}) }
    })
  }

  /**
   * Judges the measures of the delivered work items still waiting for it, oldest first, at most
   * MAX_JUDGED_AT_ONCE at a time (issue #66): one small call each, never two for the same item at once.
   */
  private async judgeWaitingMeasures(projectDir: string) {
    // A log that couldn't read the repository judges nothing: its state is partial (issue #68).
    const project = this.resolve(projectDir)
    if (project) {
      const log = this.logOf(project.key)
      await log.events()
      if (!log.loaded) return
    }
    const inFlight = this.measuresInFlight.get(projectDir) ?? new Set<string>()
    this.measuresInFlight.set(projectDir, inFlight)
    const waiting = itemsWaitingForMeasures(await this.events(projectDir))
      .filter((workItemId) => !inFlight.has(workItemId))
      .slice(0, MAX_JUDGED_AT_ONCE)
    for (const workItemId of waiting) inFlight.add(workItemId)
    try {
      for (const workItemId of waiting) await this.judgeMeasures(projectDir, workItemId)
    } finally {
      for (const workItemId of waiting) inFlight.delete(workItemId)
    }
  }

  /**
   * Drillmaster's one small call on a delivered work item (issue #66): it judges the workflow's
   * measures, and writes no post mortem. With no measures in its workflow there is nothing to ask. A
   * failure is recorded, and the item is tried once more.
   */
  private async judgeMeasures(projectDir: string, workItemId: string) {
    const events = await this.events(projectDir)
    const state = foldState(events)
    const item = state.workItems[workItemId]
    if (!item) return
    const workflow = work.workflowOfWorkItem(state, item)
    const itemEvents = eventsOfWorkItem(events, workItemId)
    const judgedThrough = itemEvents.at(-1)?.id
    let judged: { measured: MeasureJudgement[]; judged_through?: string } | { error: string }
    if (workflow.measures.length === 0) judged = { measured: [], ...(judgedThrough ? { judged_through: judgedThrough } : {}) }
    else {
      try {
        const { answer } = await this.review(this.projectOf(projectDir), { kind: MEASURES_REVIEW_KIND, prompt: buildMeasuresPrompt(item, workflow, events), minTimeoutMs: MEASURES_TIMEOUT_MS }, { work_item_ids: [workItemId], step_guid: null })
        // Owner's words that gave the key, which the prompt quotes, are occurrences of the work item too.
        const keyCandidates = ownerKeyCandidatesOf(events, workItemId).map((candidate) => candidate.event.id)
        const measured = readMeasuresAnswer(answer, workflow, new Set([...itemEvents.map((event) => event.id), ...keyCandidates]))
        judged = { measured, ...(judgedThrough ? { judged_through: judgedThrough } : {}) }
      } catch (error) {
        judged = { error: error instanceof Error ? error.message : String(error) }
      }
    }
    await this.withProjectLock(projectDir, async (projectId, project) => {
      // Judged meanwhile, on another machine or by an earlier call: nothing more to record.
      if (!itemsWaitingForMeasures(await this.logOf(projectId).events()).includes(workItemId)) return
      await this.appendEvent(project, { type: 'measures_judged', work_item_id: workItemId, ...judged })
    })
  }

  /**
   * A retrospective (issue #66): a summary of what happened since the last one, built from the log
   * with no reviewer call. Agent analyses it with Owner, and records its analysis and proposals.
   */
  private async runRetrospective(projectDir: string) {
    const events = await this.events(projectDir)
    const state = foldState(events)
    if (!state.workflow) throw new UserError(NO_WORKFLOW_YET)
    const reviewedItems = deliveredSinceLastRetro(state, events)
    const summary = retroSummary(state, events, TOOL_NAMES)
    return this.withProjectLock(projectDir, async (_projectId, project) => {
      const retroId = this.ports.ids.next('retro')
      const storedEvent = await this.appendEvent(project, { type: 'retrospective_ran', retro_id: retroId, work_items: reviewedItems.map((item) => item.work_item_id), summary })
      return {
        ...toRetroView(storedEvent as Extract<DrillmasterEvent, { type: 'retrospective_ran' }>),
        query: { retro: retroId, retro_items: retroId },
        note: `This retrospective changes nothing. Give Owner the summary in brief, then analyse it with Owner: dig into what stands out with query_logs (with \`retro: "${retroId}"\` for the records of the time this summary covers, \`retro_items: "${retroId}"\` for every record of the work items it counts), work_item_find and work_item_status, say what you see and why, and propose changes to the workflow, each naming what it is about. When the talk is done, record your analysis and the proposals with workflow_retrospective({retro_id: "${retroId}", analysis, proposals}), then ask Owner "Shall I open staging?": a yes loads /drillmaster:stage-workflow-change, and stages no change by itself.`,
      }
    })
  }

  /** A retrospective as recorded: its summary, and Agent's analysis and proposals. One from before 0.24 is not known (issue #66). */
  private async readRetrospective(projectDir: string, retroId: string) {
    const events = await this.events(projectDir)
    const state = foldState(events)
    const event = events.find((candidate): candidate is Extract<DrillmasterEvent, { type: 'retrospective_ran' }> => views.isRetrospectiveOfNow(candidate) && candidate.retro_id === retroId)
    if (!event) throw new UserError(`There is no retrospective ${retroId}.`, 404)
    return toRetroView(event, state.retros[retroId]?.noted)
  }

  /** Records Agent's analysis and proposals for a retrospective; recording again replaces them (issue #66). */
  private async recordRetrospective(projectDir: string, retroId: string, analysis: string, proposals: readonly FeedbackInput[]) {
    await this.withProjectLock(projectDir, async (projectId, project) => {
      const events = await this.logOf(projectId).events()
      const state = foldState(events)
      if (!state.workflow) throw new UserError(NO_WORKFLOW_YET)
      if (!events.some((event) => views.isRetrospectiveOfNow(event) && event.retro_id === retroId)) throw new UserError(`There is no retrospective ${retroId}: record the analysis of the one workflow_retrospective({}) returned.`, 404)
      await this.appendEvent(project, { type: 'retrospective_noted', retro_id: retroId, analysis, proposals: resolveFeedback(state.workflow, proposals, TOOL_NAMES, 'refuse') })
    })
    return { ...(await this.readRetrospective(projectDir, retroId)), note: "Recorded. It shows on the viewer's retrospectives tab, and workflow_retrospective({retro_id}) reads it later." }
  }

  private async stage(projectDir: string, args: StageArgs) {
    if (args.action === 'add' || args.action === 'patch' || args.action === 'remove') return this.editStaged(projectDir, stagedEditOf(args))
    // Agent's waiting question first, whatever Agent calls: Owner's yes to it stages it.
    const asked = await this.decideFromOwnerWords(projectDir, (question) => question.kind === 'staged_edit')
    try {
      const result: Record<string, unknown> = await this.stageAction(projectDir, args)
      return asked.length ? { ...result, decided_in_chat: [...asked, ...((result.decided_in_chat as string[] | undefined) ?? [])] } : result
    } catch (error) {
      if (asked.length && error instanceof UserError) throw new UserError(`${asked.join(' ')} ${error.message}`, error.status)
      throw error
    }
  }

  private async stageAction(projectDir: string, args: Exclude<StageArgs, { action: 'add' | 'patch' | 'remove' }>) {
    switch (args.action) {
      case 'show': {
        const decidedInChat = await this.decideFromOwnerWords(projectDir, (question) => question.kind === 'staged_change')
        const view = this.stagedView(await this.events(projectDir))
        return decidedInChat.length ? { decided_in_chat: decidedInChat, ...view } : view
      }
      case 'rebase':
        return this.rebaseStaged(projectDir, args.changes ?? [])
      case 'hand_in':
        return this.handInStaged(projectDir)
      case 'apply': {
        const decidedInChat = await this.decideFromOwnerWords(projectDir, (question) => question.kind === 'staged_change')
        const applied = await this.applyStaged(projectDir)
        return decidedInChat.length ? { decided_in_chat: decidedInChat, ...applied } : applied
      }
      case 'drop':
        return this.dropStaged(projectDir)
      case 'note':
        return this.noteStaged(projectDir, args.text)
    }
  }

  /** The staged version's note: what Owner expects from it, or what to watch (issue #66). */
  private noteStaged(projectDir: string, text: string) {
    return this.withProjectLock(projectDir, async (_projectId, project) => {
      const state = foldState(await this.events(projectDir))
      if (!state.staged) throw new UserError('Nothing is staged: a note goes with the staged change. Stage a change first (workflow_stage add).', 409)
      await this.appendEvent(project, { type: 'stage_noted', base: state.latestStagingEvent, note: text.trim() })
      return { ...this.stagedView(await this.events(projectDir)), note: text.trim() ? 'The note is staged. It withdrew any hand-in: /drillmaster:commit-workflow-changes hands it in again.' : 'The note is removed.' }
    })
  }

  /** The staged change as Agent shows it to Owner. */
  private stagedView(events: readonly DrillmasterEvent[]) {
    const state = foldState(events)
    const staged = state.staged
    const ignored = state.ignoredStaging.length ? { ignored_from_other_machines: state.ignoredStaging } : {}
    const asking = this.waitingQuestion(state)
    if (!staged || !state.workflow) return { staged: null, ...asking, ...ignored, note: 'Nothing is staged. Stage a change to the Drillmaster workflow that Owner asked for or said yes to with workflow_stage add.' }
    const base = findVersion(state, staged.base_version) ?? state.workflow
    const moved = staged.base_version !== state.workflow.version
    let after: { version: string; level: string } | { error: string }
    try {
      const applied = applyStagedChanges(base, staged.changes)
      after = { version: applied.workflow.version, level: applied.level }
    } catch (error) {
      after = { error: (error as Error).message }
    }
    const waiting = pendingOwnerQuestions(state).filter((question) => question.kind === 'staged_change')
    return {
      changes: staged.changes.map((change, index) => ({ n: index + 1, change: change.change, purpose: change.purpose, open_items: change.open_items, level: levelOf(change.ops), ops: change.ops })),
      staged_on: staged.base_version,
      ...('error' in after ? { does_not_apply: after.error } : { after_version: after.version, level: after.level }),
      ...(moved
        ? {
            workflow_moved: {
              from: staged.base_version,
              to: state.workflow.version,
              edits: workflowEdits(base, state.workflow),
              note: "The workflow changed under the staged change. Check every change's references against the workflow as it is now (workflow_get), and rebase, giving the operations of each change whose references moved.",
            },
          }
        : {}),
      ...(staged.note ? { version_note: staged.note } : {}),
      hand_in: staged.hand_in ? { n: staged.hand_in.n, ...(handInVersion(state) ? { version: handInVersion(state) } : {}), review: staged.hand_in.review, decided: staged.hand_in.decided } : null,
      ...(waiting.length ? { waiting_for_owner: waitingForOwner(state, waiting) } : {}),
      ...asking,
      ...ignored,
    }
  }

  /** Agent's question that waits for Owner, and what the edit would do: shown until Owner answers. */
  private waitingQuestion(state: ProjectState) {
    const ask = state.stageAsk
    if (!ask) return {}
    return {
      waiting_question: {
        ask: ask.ask,
        ...callOfEdit(ask.staging),
        does: stagedAskEffect(state),
        asked_at: ask.at,
        note: "Agent asked Owner this, and it waits: Owner's yes stages it at the next workflow_stage call, and Owner's no ends it.",
      },
    }
  }

  /**
   * One edit of the staged change, staged only on Owner's own words: Drillmaster reads whether Owner
   * asked for it, or said yes when Agent asked, and stages it then. Without that it stays unstaged,
   * and Agent gets the question to ask Owner.
   */
  private async editStaged(projectDir: string, args: StagedEdit) {
    const edit = args
    const key = `staged_edit ${stagedEditKey(edit)}`
    if ('ops' in args && args.ops && JSON.stringify(args.ops).length > MAX_EDIT_OPS_LENGTH) {
      throw new UserError(`Not staged: this change's workflow operations are longer than ${MAX_EDIT_OPS_LENGTH} characters, too long for Drillmaster to show Owner whole. Split it into smaller changes, and ask Owner about each.`)
    }
    // Experiments went in 0.24 (issue #66): a change staged before still applies, but none stages one now.
    if ('ops' in args && Array.isArray(args.ops) && args.ops.some((op) => (op as { op?: unknown } | null)?.op === 'end_experiment')) {
      throw new UserError('Not staged: there are no experiments to end since Drillmaster 0.24; drop the end_experiment operation.')
    }
    const before = await this.withProjectLock(projectDir, async () => {
      const state = foldState(await this.events(projectDir))
      if (!state.workflow) throw new UserError(NO_WORKFLOW_YET)
      const staged = state.staged
      const base = findVersion(state, staged?.base_version ?? state.workflow.version) ?? state.workflow
      const changes = staged?.changes ?? []
      if (args.action !== 'add' && !changes[args.n - 1]) throw new UserError(changes.length ? `There is no change ${args.n}: the staged change has ${changes.length}.` : 'Nothing is staged yet.')
      // An added change takes its GUIDs from its own event, which doesn't exist yet; it comes last, so nothing is checked after it.
      const after =
        args.action === 'add'
          ? [...changes, { change: args.change, purpose: args.purpose, ops: args.ops, open_items: args.open_items, added_by: 'new' }]
          : args.action === 'remove'
            ? changes.filter((_change, index) => index !== args.n - 1)
            : changes.map((change, index) =>
                index === args.n - 1
                  ? { ...change, ...(args.change ? { change: args.change } : {}), ...(args.purpose ? { purpose: args.purpose } : {}), ...(args.ops ? { ops: args.ops } : {}), ...(args.open_items ? { open_items: args.open_items } : {}) }
                  : change,
              )
      checkEdit(base, changes, after, args.action === 'add' ? after.length : args.action === 'remove' ? args.n - 1 : args.n)
      return { eventCount: state.eventCount, handIn: staged?.hand_in?.n, ask: `Do you want to ${stagedEditWords(state, edit)}?` }
    })
    const editKey = stagedEditKey(edit)
    const stagedHere = (events: readonly DrillmasterEvent[]) => events.slice(before.eventCount).some((event) => event.type === 'change_staged' && event.key === editKey)
    const decided: string[] = []
    let saidNo = false
    let error: string | undefined
    // A reading stages one edit: when it staged another, this one is read again on what is left.
    for (let reading = 0; reading < 2; reading++) {
      // This edit, and Agent's waiting question: Owner's yes to it stages it at any workflow_stage call.
      const read = await this.readOwnerWords(projectDir, (question) => question.kind === 'staged_edit', (state) => [stagedEditQuestion(state, edit)].filter((question) => question !== undefined))
      decided.push(...read.lines)
      saidNo ||= read.rejected.includes(key)
      error = read.error
      if (saidNo || !read.lines.length || stagedHere(await this.events(projectDir))) break
    }
    const events = await this.events(projectDir)
    const state = foldState(events)
    if (!stagedHere(events)) {
      if (saidNo) throw new UserError(decided.join(' '), 403)
      // It waits as Agent's question to Owner, shown where Owner looks, until Owner answers.
      await this.withProjectLock(projectDir, async (_projectId, project) => {
        const now = foldState(await this.events(projectDir))
        if (now.stageAsk?.key !== editKey) await this.appendEvent(project, { type: 'stage_asked', staging: edit, key: editKey, ask: before.ask, on_version: now.staged?.base_version ?? now.workflow!.version })
      })
      const others = decided.length ? `${decided.join(' ')} ` : ''
      const why = state.ownerWordsUndecided[key]
      const found = error
        ? `Drillmaster could not read Owner's words: ${error}${/[.!?]$/.test(error) ? '' : '.'}${/No reviewer is configured/.test(error) ? " Drillmaster's reviewer is off (DRILLMASTER_REVIEWER); turn it on with DRILLMASTER_REVIEWER=claude, or in a sandbox start it with --reviewer claude." : ''} This is not Owner's answer.`
        : `Drillmaster did not find Owner asking for this change to the Drillmaster workflow, or saying yes to it.${why ? ` ${why}` : ''}`
      throw new UserError(
        `${others}Not staged: ${found} Ask Owner: "${before.ask}" It waits as your question: workflow_stage show and the viewer's process page show it, and Owner's yes stages it at your next workflow_stage call. Owner's words about files, commits or code are about git, not about the Drillmaster workflow.`,
        403,
      )
    }
    const withdrawn = before.handIn ? ` Hand-in ${before.handIn} is withdrawn.` : ''
    return {
      ...this.stagedView(events),
      decided_in_chat: decided,
      note: `Staged. Owner sees the Drillmaster workflow after the staged changes on the viewer's process page.${withdrawn} A yes stages one change: ask Owner about the next. When Owner is happy with it, /drillmaster:commit-workflow-changes hands it in and asks Owner.`,
    }
  }

  private rebaseStaged(projectDir: string, rewritten: readonly { n: number; ops: unknown[] }[]) {
    return this.withProjectLock(projectDir, async (_projectId, project) => {
      const state = foldState(await this.events(projectDir))
      const staged = state.staged
      if (!staged || !state.workflow) throw new UserError('Nothing is staged.')
      if (staged.base_version === state.workflow.version && rewritten.length === 0) return { ...this.stagedView(await this.events(projectDir)), note: `The staged change is already on workflow ${state.workflow.version}.` }
      for (const change of rewritten) if (!staged.changes[change.n - 1]) throw new UserError(`There is no change ${change.n}: the staged change has ${staged.changes.length}.`)
      const changes = staged.changes.map((change, index) => ({ ...change, ops: rewritten.find((candidate) => candidate.n === index + 1)?.ops ?? change.ops }))
      // Every rebase is checked, also on the version it is on: it may move references, never change what a change does.
      checkRebase(findVersion(state, staged.base_version) ?? state.workflow, staged.changes, state.workflow, changes)
      await this.appendEvent(project, { type: 'stage_rebased', base: state.latestStagingEvent, version: state.workflow.version, ...(rewritten.length ? { ops: rewritten.map((change) => ({ n: change.n, ops: change.ops })) } : {}) })
      return { ...this.stagedView(await this.events(projectDir)), note: `The staged change is now on workflow ${state.workflow.version}. When Owner is happy with it, /drillmaster:commit-workflow-changes hands it in again and asks Owner.` }
    })
  }

  private async handInStaged(projectDir: string) {
    const events = await this.events(projectDir)
    const state = foldState(events)
    const staged = state.staged
    if (!staged || !state.workflow) throw new UserError('Nothing is staged. Stage what Owner agrees first (workflow_stage add).')
    if (staged.base_version !== state.workflow.version) throw new UserError(`The workflow changed under the staged change (${staged.base_version} to ${state.workflow.version}). Check each change's references, and rebase first (workflow_stage show says what changed).`, 409)
    // A new hand-in would throw Owner's approval away: an approved one is applied, not handed in again (issue #64).
    if (staged.hand_in?.decided === 'approved') throw new UserError(`Owner approved ${handInName(state)}: apply it (workflow_stage apply), as /drillmaster:commit-workflow-changes does. It is not handed in again.`, 409)
    const after = applyStagedChanges(state.workflow, staged.changes)
    // Recorded, on no work item: the workflow's change is no item's work.
    const { answer } = await this.review(this.projectOf(projectDir), { kind: STAGE_REVIEW_KIND, prompt: buildStageReviewPrompt(state, events, staged, after.workflow, TOOLS), minTimeoutMs: RETROSPECTIVE_TIMEOUT_MS }, { work_item_ids: [], step_guid: null })
      .catch((error: unknown) => {
        throw new UserError(`Drillmaster could not review the staged change: ${error instanceof Error ? error.message : String(error)}`)
      })
    const reviewed = readStageReviewAnswer(answer)
    return this.withProjectLock(projectDir, async (_projectId, project) => {
      const now = foldState(await this.events(projectDir))
      if (now.latestStagingEvent !== state.latestStagingEvent) throw new UserError('The staged change changed while Drillmaster reviewed it. Show it to Owner again (workflow_stage show), and hand it in again.', 409)
      const handIn = now.handIns + 1
      const version = after.workflow.version
      await this.appendEvent(project, { type: 'stage_handed_in', base: now.latestStagingEvent, hand_in: handIn, ...reviewed, version })
      return {
        ...this.stagedView(await this.events(projectDir)),
        note: `Handed in as hand-in ${handIn}, which makes workflow ${version}. Show Owner every change, the note, and Drillmaster's review, and ask Owner in your own question (nothing filled in): "Approve workflow ${version} (hand-in ${handIn})" or "Send it back". A yes counts only when it names workflow ${version} or hand-in ${handIn}. workflow_stage show or apply reads Owner's answer.`,
      }
    })
  }

  /** The hand-in Owner approved, applied as one workflow version, with its note; no experiment (issue #66). */
  private applyStaged(projectDir: string) {
    return this.withProjectLock(projectDir, async (_projectId, project) => {
      const events = await this.events(projectDir)
      const state = foldState(events)
      const staged = state.staged
      if (!staged || !state.workflow) throw new UserError('Nothing is staged.', 409)
      const handIn = staged.hand_in
      if (!handIn) throw new UserError('The staged change is not handed in. /drillmaster:commit-workflow-changes hands it in and asks Owner.', 409)
      if (handIn.decided !== 'approved') {
        const undecidedWhy = state.ownerWordsUndecided[`staged_change hand-in ${handIn.n}`]
        throw new UserError(
          handIn.decided === 'declined'
            ? `Owner sent ${handInName(state)} back. Stage what Owner asks (/drillmaster:stage-workflow-change), then run /drillmaster:commit-workflow-changes again.`
            : `Owner has not approved ${handInName(state)}. Owner decides it in Owner's own words, naming it ("${handInVersion(state) ? `approve workflow ${handInVersion(state)}` : `yes to hand-in ${handIn.n}`}"); apply reads Owner's answer.${undecidedWhy ? ` Drillmaster read Owner's latest words and did not decide it: ${undecidedWhy}` : ''}`,
          403,
        )
      }
      const workflow = state.workflow
      if (staged.base_version !== workflow.version) throw new UserError(`The workflow changed under the staged change (${staged.base_version} to ${workflow.version}). Check each change's references, rebase, and hand it in again.`, 409)
      const after = applyStagedChanges(workflow, staged.changes)
      const title = stagedTitle(staged.changes)
      const next = after.workflow
      const goThrough = goThroughSteps(staged.changes, after.effects)
      await this.pushWorkflowFirst(project, workflow, next, [`workflow ${next.version}: ${title}`, ...(staged.changes.length > 1 ? ['', ...staged.changes.map((change) => `- ${change.change}`)] : [])].join('\n'))
      await this.appendEvent(project, {
        type: 'workflow_changed',
        workflow: next,
        reason: title,
        level: after.level,
        staged: {
          hand_in: handIn.n,
          // Kept for older machines that import this event (issue #64); nothing reads it now.
          retro_ids: [],
          changes: staged.changes.map((change) => ({ change: change.change, purpose: change.purpose, open_items: change.open_items })),
          ...(staged.note ? { note: staged.note } : {}),
        },
        ...(goThrough.length ? { go_through: goThrough } : {}),
      })
      const openItems = Object.values(state.workItems).filter((item) => item.status === 'active').map((item) => item.work_item_id)
      return {
        hand_in: handIn.n,
        workflow_version: next.version,
        level: after.level,
        changes: staged.changes.map((change) => ({ change: change.change, open_items: change.open_items })),
        ...(staged.note ? { version_note: staged.note } : {}),
        ...(openItems.length ? { note: `Open work items (${openItems.join(', ')}) stay on their workflow version until their next step that allows the update; go-through changes reach them at their next step.` } : {}),
      }
    })
  }

  private async dropStaged(projectDir: string) {
    const before = foldState(await this.events(projectDir))
    if (!before.staged) throw new UserError('Nothing is staged.')
    const decided = await this.decideFromOwnerWords(projectDir, (question) => question.kind === 'staged_drop', (state) => [stagedDropQuestion(state)].filter((question) => question !== undefined))
    const state = foldState(await this.events(projectDir))
    if (state.staged) {
      const why = state.ownerWordsUndecided[`staged_drop ${state.staged.last_edit.event}`]
      throw new UserError(`Drillmaster did not find Owner saying to drop the staged change since its last edit, so it stays.${why ? ` ${why}` : ''} Owner decides it in Owner's own words.`, 403)
    }
    return { dropped: true, decided_in_chat: decided }
  }

  /** A workflow change applies only once main of the Drillmaster repository has it. */
  private async pushWorkflowFirst(project: ProjectRef, current: WorkflowDocument, next: WorkflowDocument, message: string) {
    const publisher = this.publisherFor(project)
    if (!publisher) return
    await this.inRepositoryChain(project, async () => {
      const hold = await this.repositoryHoldOf(project, publisher)
      if (hold) throw new UserError(`This server writes nothing to the Drillmaster repository while ${hold.reason}. Owner's approval stands: once that is done, apply again.`, 409)
      await publisher.pushWorkflow(current, next, message)
    }).catch((error: unknown) => {
      if (error instanceof UserError) throw error
      const reason = error instanceof Error ? error.message : String(error)
      throw new UserError(`The Drillmaster repository didn't take workflow ${next.version}, so it doesn't apply: ${reason}. Owner's approval stands: once the repository takes it, apply again.`, 409)
    })
  }

  /**
   * Runs a call that reports labels (issue #39), as a Drillmaster gate is judged. `plan` runs the
   * call's refusals and the label test on the state as it is, and says what to store. When the call
   * adds or flips a label, Drillmaster checks those labels outside the project lock, so hooks keep
   * flowing; then, in the lock again, the call is planned again and refused when the work item moved
   * meanwhile. Every check is recorded. A disagreement, or a check that failed, refuses the call. A
   * refusal for labels not reported is logged, though nothing of the call is stored.
   */
  private async runLabelled<T>(projectDir: string, plan: (state: ProjectState, events: readonly DrillmasterEvent[]) => PlannedCall<T>): Promise<T> {
    const planIn = async (projectId: string, project: ProjectRef) => {
      const events = await this.logOf(projectId).events()
      try {
        return plan(foldState(events), events)
      } catch (refusal) {
        if (refusal instanceof work.LabelsNeeded || refusal instanceof work.SessionHoldsItem) await this.appendEvent(project, refusal.event)
        throw refusal
      }
    }
    const first = await this.withProjectLock(projectDir, async (projectId, project) => {
      const planned = await planIn(projectId, project)
      return planned.patch.length ? { kind: 'check' as const, planned } : { kind: 'stored' as const, stored: await planned.store(project, projectId) }
    })
    if (first.kind === 'stored') return first.stored
    const planned = first.planned
    // A check at a gate or a skip judges that step; a start's, none (round 31).
    const checkedStep = 'work_item_id' in planned.record ? (planned.at.step_guid ?? null) : null
    const checked = await this.checkLabels(this.projectOf(projectDir), { ...planned.check, labels: planned.patch }, checkedStep)
    return this.withProjectLock(projectDir, async (projectId, project) => {
      await this.appendEvent(project, {
        type: 'labels_checked',
        ...planned.record,
        ...planned.at,
        labels: [...planned.patch],
        ...('error' in checked ? { accepted: false, why: checked.error, error: checked.error } : { accepted: checked.accepted, why: checked.why }),
      })
      const atStart = 'key' in planned.record
      if ('error' in checked) {
        const reviewerOff = this.ports.reviewer instanceof UnavailableReviewer
        const what = atStart ? 'tell Owner' : 'report the impediment (work_item_report) and tell Owner'
        throw new UserError(
          reviewerOff
            ? `Drillmaster could not check your labels (${checked.error}), so nothing is stored: no reviewer is on. ${what[0]!.toUpperCase()}${what.slice(1)}.`
            : `Drillmaster could not check your labels (${checked.error}), so nothing is stored. Call again; if it keeps failing, ${what}.`,
          503,
        )
      }
      if (!checked.accepted) {
        throw new UserError(
          [
            `Drillmaster disagrees with your labels, so nothing is stored. ${checked.why}`,
            '',
            atStart
              ? 'Correct them and start again, or argue them in the description and send them again.'
              : 'Correct them and call again, or argue them in a decision report (work_item_report) before the call and send them again.',
          ].join('\n'),
          409,
        )
      }
      const again = await planIn(projectId, project)
      if (again.snapshot !== planned.snapshot || JSON.stringify(again.patch) !== JSON.stringify(planned.patch)) throw new UserError(atStart ? START_CHANGED_WHILE_CHECKED : CHANGED_WHILE_CHECKED, 409)
      return again.store(project, projectId)
    })
  }

  /** Drillmaster's check of the labels a call reports: its answer, or why it could not check. */
  private async checkLabels(project: ProjectRef, check: LabelsToCheck, stepGuid: string | null): Promise<LabelsAnswer | { error: string }> {
    try {
      // A start's check, before its work item exists, names its key: it joins the item that start makes.
      const booking = check.workItemId ? { work_item_ids: [check.workItemId], step_guid: stepGuid } : { work_item_ids: [], ...(check.key !== undefined ? { key: check.key } : {}), step_guid: null }
      const { answer } = await this.review(project, { kind: LABELS_REVIEW_KIND, prompt: buildLabelsPrompt(check) }, booking)
      return readLabelsAnswer(answer)
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) }
    }
  }

  /** What a call on a work item reports and Drillmaster checks, but what it stores. */
  private plannedOfItem(state: ProjectState, events: readonly DrillmasterEvent[], item: WorkItemState, patch: readonly ReportedLabel[], extra: Pick<LabelsToCheck, 'handIn'>) {
    const workflow = work.workflowOfWorkItem(state, item)
    const at = { stage: item.stage, step: item.step }
    return {
      patch,
      // What must not move while Drillmaster checks: the token, the position, a pending gate or skip, and the labels.
      snapshot: JSON.stringify([item.token_hash, item.status, item.workflow_version, item.stage, item.step, item.gates_done, item.pending_gate, item.pending_skip, item.labels]),
      record: { work_item_id: item.work_item_id },
      at: work.atStep(workflow, at.stage, at.step),
      check: {
        workflows: [workflow, ...(state.workflow ? [state.workflow] : [])],
        workItemId: item.work_item_id,
        ...(item.key ? { key: item.key } : {}),
        name: item.issue,
        description: item.description,
        at,
        ...extra,
        itemEvents: eventsOfWorkItem(events, item.work_item_id),
        records: labelRecordsOf(events, item.work_item_id),
      },
    }
  }

  private async judgeDrillmasterGate(projectDir: string, submissionId: string) {
    const events = await this.events(projectDir)
    const submission = events.find((event): event is GateSubmitted => event.type === 'gate_submitted' && event.id === submissionId)!
    const state = foldState(events)
    const item = state.workItems[submission.work_item_id]!
    const workflow = work.workflowOfWorkItem(state, item)

    let judgement: ReturnType<typeof readGateAnswer> | { error: string }
    try {
      const { answer } = await this.review(this.projectOf(projectDir), { kind: GATE_REVIEW_KIND, prompt: buildGatePrompt(workflow, item, submission, events) }, { work_item_ids: [item.work_item_id], step_guid: submission.step_guid ?? null })
      judgement = readGateAnswer(workflow, submission, answer)
    } catch (error) {
      judgement = { error: error instanceof Error ? error.message : String(error) }
    }

    return this.withProjectLock(projectDir, async (projectId, project) => {
      const currentItem = foldState(await this.logOf(projectId).events()).workItems[item.work_item_id]
      const stillPending =
        currentItem?.pending_gate?.gate === 'drillmaster' && currentItem.pending_gate.stage === submission.stage && currentItem.pending_gate.step === submission.step
      if (currentItem?.status === 'abandoned') return { verdict: 'superseded', note: 'The work item was abandoned while Drillmaster was judging this gate.' }
      if (!stillPending) return { verdict: 'superseded', note: 'This gate was decided while Drillmaster was judging it. Check work_item_status.' }
      const gatePosition = { work_item_id: item.work_item_id, ...work.atStep(workflow, submission.stage, submission.step) }
      if ('error' in judgement) {
        await this.appendEvent(project, { type: 'review_failed', ...gatePosition, error: judgement.error })
        return {
          verdict: 'pending',
          gate: 'drillmaster',
          ...gatePosition,
          note: `Drillmaster could not judge this gate (${judgement.error}). Hand the gate in again, or report the impediment.`,
        }
      }
      const { verdict } = judgement
      await this.appendEvent(project, { type: 'gate_verdict', ...gatePosition, by: 'drillmaster', ...verdict })
      const afterVerdict = foldState(await this.logOf(projectId).events())
      const moved = verdict.accepted ? work.moveOn(afterVerdict, afterVerdict.workItems[item.work_item_id]!, workflow, verdict, { doneNow: [gatePosition.step_guid!] }) : undefined
      for (const movedEvent of moved?.events ?? []) await this.appendEvent(project, movedEvent)
      return {
        verdict: verdict.accepted ? 'accepted' : 'rejected',
        by: 'drillmaster',
        rule: verdict.rule,
        why: verdict.why,
        stage: submission.stage,
        step: submission.step,
        ...(moved ? work.describeMove(moved) : { next: verdict.next, done: verdict.done, session_done: false }),
      }
    })
  }

  /** The status of a work item, whichever way the call named it. */
  private async buildWorkStatus(projectDir: string, workItemId: string, args: z.infer<typeof WorkItemStatusArgs>) {
    const events = await this.events(projectDir)
    const state = foldState(events)
    const item = state.workItems[workItemId]!
    const waitingForLabels = work.waitingForLabelsOf(state, item).map(work.describeWait)
    const status: Record<string, unknown> = {
      work_item_id: item.work_item_id,
      key: item.key,
      title: item.title,
      workflow_version: item.workflow_version,
      status: item.status,
      ...(item.abandoned ? { abandoned: item.abandoned } : {}),
      ...work.holdingOf(item, work.sessionsLastActive(events)),
      stage: item.stage,
      step: item.step,
      pending_gate: item.pending_gate,
      gates_done: item.gates_done,
      ...(item.pr ? { pr: item.pr } : {}),
      ...(item.summary !== null ? { summary: item.summary } : {}),
      ...(item.artifacts.length ? { artifacts: item.artifacts.map((artifact) => artifact.name) } : {}),
      sessions: item.sessions,
      traces: item.traces,
      reports: item.reports,
      rejections: item.rejections,
      post_mortems: item.post_mortems.filter((author) => author === 'agent'),
      description: item.description,
      // By the name the item's version gives each label, else the latest's: a rename shows, and two labels of one name stay apart.
      labels: Object.fromEntries(namedLabelsOf(state, item).map((label) => [label.name, label.value])),
      ...(waitingForLabels.length ? { waiting_for_labels: waitingForLabels } : {}),
      passed_steps: stepNamesOf(work.workflowOfWorkItem(state, item), item.passed_step_guids),
      skipped_steps: stepNamesOf(work.workflowOfWorkItem(state, item), item.skipped_step_guids),
      pending_skip: item.pending_skip,
      last_update: item.last_update,
      session_stages: work.sessionStagesOf(work.workflowOfWorkItem(state, item), item),
      // Round 31 (D23): its working time, and time, tokens and cost per stage and step.
      ...workItemStepsOf(events, item.work_item_id),
    }
    const verdicts = events.filter((event) => event.type === 'gate_verdict' && event.work_item_id === item.work_item_id)
    status.last_verdict = verdicts.at(-1) ?? null
    // Agent's question to stage an edit is read by workflow_stage: work_item_status would show it without reading it.
    const ownerQuestions = pendingOwnerQuestions(state).filter((question) => question.kind !== 'staged_edit' && (!('work_item_id' in question) || question.work_item_id === item.work_item_id))
    if (ownerQuestions.length) status.waiting_for_owner = waitingForOwner(state, ownerQuestions)
    if (args.stage !== undefined || args.step !== undefined) {
      const atStep = args.step !== undefined ? stepPosition(parseRef(args.step, 'step').name) ?? {} : { stage: Number(parseRef(args.stage!, 'stage').name) }
      status.captured = {
        reports: workReportsOf(events, item.work_item_id, atStep),
        traces: workTracesOf(events, item.work_item_id, atStep).map(({ raw: _raw, ...trace }) => trace),
      }
    }
    Object.assign(status, itemHistoryOf(events, state, item))
    return status
  }

  /**
   * query_logs (issue #74): records of everything recorded, read from one snapshot of the log in
   * memory, outside the project lock; or one artifact's content, when the project allows it.
   */
  private async queryLogs(projectDir: string, args: z.infer<typeof QueryLogsArgs>): Promise<ToolResult> {
    const { artifact, ...query } = args
    if (artifact) {
      const others = Object.entries(query).filter(([, value]) => value !== undefined).map(([key]) => key)
      if (others.length) throw new UserError(`\`artifact\` reads one artifact and takes nothing else: call query_logs({artifact: {item, name}}) alone, not with ${others.join(', ')}.`)
      return this.readArtifactForAgent(projectDir, artifact.item.trim(), artifact.name)
    }
    const snapshot = await this.logOf(this.projectOf(projectDir).key).snapshot()
    try {
      return jsonResult(queryLog(
          {
            events: snapshot.events,
            state: snapshot.state,
            toolNames: TOOL_NAMES,
            extraMeasures: { names: ['working_seconds'], of: (events, workItemId) => ({ working_seconds: workingSecondsOf(events, workItemId, snapshot.state) }) },
          },
          query as LogQuery,
        ))
    } catch (error) {
      if (error instanceof QueryRefused) throw new UserError(error.message)
      throw error
    }
  }

  /** One artifact's content, whole, as uploaded (issue #74, Owner's Q4): when the committed `.drillmaster` allows it. */
  private async readArtifactForAgent(projectDir: string, itemRef: string, name: string): Promise<ToolResult> {
    const project = this.projectOf(projectDir)
    if (!readArtifactsAllowed(projectDir)) {
      throw new UserError(
        'Reading artifacts is off in this project. `"read_artifacts": true` in the project\'s .drillmaster, committed, turns it on: Owner decides it. Records still show each artifact\'s name, type and size.',
        403,
      )
    }
    const state = await this.state(projectDir)
    const byId = state.workItems[itemRef]
    const found = byId ? [byId] : Object.values(state.workItems).filter((item) => item.key !== null && sameKey(item.key, itemRef))
    if (!found.length) throw new UserError(`There is no work item ${itemRef}. ${FIND_POINTER}`, 404)
    if (found.length > 1) throw new UserError([`Several work items have key ${itemRef}, so it doesn't tell which artifact to read:`, ...found.map((item) => work.itemLine(item)), 'Name one by its work_item_id instead.'].join('\n'), 409)
    const item = found[0]!
    const recorded = item.artifacts.find((candidate) => candidate.name === name)
    if (!recorded) {
      const list = item.artifacts.map((candidate) => `${candidate.name} (${candidate.media_type}, ${candidate.bytes} bytes)`)
      throw new UserError(`Work item ${item.work_item_id} has no artifact ${name}. ${list.length ? `Its artifacts: ${list.join(', ')}.` : 'It has no artifacts.'}`, 404)
    }
    const read = await this.artifact(project.key, item.work_item_id, name).catch(() => undefined)
    if (!read) throw new UserError(`Artifact ${name} of ${item.work_item_id} is on neither this machine nor its clone of the Drillmaster repository yet: the machine that attached it has not pushed it.`, 404)
    const bytes = Buffer.from(read.bytes)
    const about = `${name} of ${item.key ?? item.work_item_id}: ${read.mediaType}, ${bytes.length} bytes.`
    if (RASTER_IMAGES.has(read.mediaType)) return { content: [{ type: 'text', text: about }, { type: 'image', data: bytes.toString('base64'), mimeType: read.mediaType }] }
    try {
      return { content: [{ type: 'text', text: new TextDecoder('utf-8', { fatal: true }).decode(bytes) }] }
    } catch {
      // Not UTF-8 (a Latin-1 log, say): the bytes whole, as a file.
      return {
        content: [
          { type: 'text', text: `${about} It is not UTF-8 text: its bytes follow, whole.` },
          { type: 'resource', resource: { uri: `drillmaster-artifact://${item.work_item_id}/${encodeURIComponent(name)}`, mimeType: read.mediaType, blob: bytes.toString('base64') } },
        ],
      }
    }
  }
}

/** The images an artifact read returns as an image; SVG is text. */
const RASTER_IMAGES: ReadonlySet<string> = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp'])

/** What work_item_status adds of one item's history (issue #74): its tokens, its measures with their occurrences, Agent's post mortem. */
function itemHistoryOf(events: readonly DrillmasterEvent[], state: ProjectState, item: WorkItemState) {
  const tokens = itemTokensView(events, item.work_item_id)
  const shortTotals = (totals: { tokens: number; cost: number | null; lines: { model: string; tokens: number; cost: number | null }[] } | null) =>
    totals ? { tokens: totals.tokens, cost: totals.cost, lines: totals.lines.map((line) => ({ model: line.model, tokens: line.tokens, cost: line.cost })) } : null
  const history: Record<string, unknown> = {
    tokens: { agent: shortTotals(tokens.agent), agent_after_delivery: shortTotals(tokens.agent_after_delivery), drillmaster: shortTotals(tokens.drillmaster), drillmaster_calls: tokens.drillmaster_calls, ...(tokens.partial.length ? { partial: tokens.partial } : {}) },
  }
  const row = item.status === 'delivered' ? measureDeliveredItems(events).find((measured) => measured.work_item_id === item.work_item_id) : undefined
  if (row) {
    const versionsNewestFirst = [...state.versions].reverse()
    const workflow = findVersion(state, row.workflow_version) ?? state.workflow!
    const stepName = (guid: string | null) => (guid === null ? null : stepLabel(versionsNewestFirst, workflow, guid))
    const judged = judgedMeasuresOf(events).get(item.work_item_id) ?? []
    history.measures = {
      version: row.workflow_version,
      delivered_at: row.delivered_at,
      values: row.values,
      rejections_by_step: Object.fromEntries(Object.entries(row.rejections_by_step).map(([guid, count]) => [guid === STEP_NOT_RECORDED ? guid : stepName(guid), count])),
      rejections_by_rule: row.rejections_by_rule,
      ...(row.left_out ? { left_out: row.left_out } : {}),
      occurrences: Object.fromEntries(judged.map((judgement) => [judgement.measure, judgement.occurrences.map((occurrence) => ({ step: stepName(occurrence.step_guid), why: occurrence.why, events: occurrence.events }))])),
    }
  }
  const postMortem = events.findLast((event) => event.type === 'post_mortem_written' && event.work_item_id === item.work_item_id && event.author === 'agent')
  if (postMortem?.type === 'post_mortem_written') history.post_mortem = { keep: postMortem.keep.map((entry) => ({ refs: entry.refs.map((ref) => ref.ref), text: entry.text })), change: postMortem.change.map((entry) => ({ refs: entry.refs.map((ref) => ref.ref), text: entry.text })) }
  return history
}

/**
 * The work item a status call names (issue #46): by exactly one of the caller's token, a key or a
 * work item id. A key is compared without case and never format-checked: the open work items with
 * it, else the abandoned ones, which keep it, else the delivered ones, the ticket's earlier work.
 */
function statusItemOf(state: ProjectState, args: z.infer<typeof WorkItemStatusArgs>): WorkItemState {
  const given = (['token', 'key', 'work_item_id'] as const).filter((field) => args[field] !== undefined)
  if (given.length !== 1) {
    throw new UserError(
      `Name the work item by exactly one of \`token\`, \`key\` and \`work_item_id\`: work_item_status({token}) for your own work item, or {key: "KEE-12"} or {work_item_id} for any work item of the project, with stage? or step? beside it${given.length ? `, not ${given.join(' and ')}` : ''}.`,
    )
  }
  if (args.token !== undefined) {
    const item = findWorkItemByTokenHash(state, hashToken(args.token))
    if (!item) throw new UserError(UNKNOWN_TOKEN, 403)
    return item
  }
  if (args.work_item_id !== undefined) {
    const item = state.workItems[args.work_item_id.trim()]
    if (!item) throw new UserError(`There is no work item ${args.work_item_id}. ${FIND_POINTER}`)
    return item
  }
  const key = args.key!.trim()
  const delivered = Object.values(state.workItems).filter((item) => item.status === 'delivered' && !work.isOpen(item) && item.key !== null && sameKey(item.key, key))
  const ranks = [work.openItemsWithKey(state, key), work.abandonedItemsWithKey(state, key), delivered]
  const found = ranks.find((items) => items.length > 0)
  if (!found) throw new UserError(`No work item has key ${key}. ${FIND_POINTER}`)
  if (found.length > 1) throw new UserError([`Several work items have key ${key}, so it doesn't tell which to show:`, ...found.map((item) => work.itemLine(item)), 'Name one by its work_item_id instead.'].join('\n'), 409)
  return found[0]!
}

/** The session's target stage: by number, or by a name that matches exactly one stage. */
function targetStageOf(workflow: WorkflowDocument, ref: string) {
  const text = ref.trim().replace(/^stage\s+/i, '')
  const byNumber = /^\d+$/.test(text) ? workflow.stages.find((stage) => stage.n === Number(text)) : undefined
  const byName = workflow.stages.filter((stage) => stage.name === text)
  const stage = byNumber ?? (byName.length === 1 ? byName[0] : undefined)
  if (stage) return stage
  if (workflow.stages.length === 0) throw new UserError(`Workflow ${workflow.version} has no work stages yet, so there is no target_stage to name: leave it out.`)
  if (byName.length > 1) throw new UserError(`Several stages of workflow ${workflow.version} are named "${text}": name the target_stage by its number.`)
  throw new UserError(`There is no stage ${text} in workflow ${workflow.version}.`)
}

/**
 * Refuses a key another open work item holds (issue #39), as far as this server knows: naming each
 * such item, and saying to resume it; by its key when it is the only one, else by its work item id,
 * as a resume by a key several hold is refused. `except`: the work item whose key it is to be.
 */
function refuseKeyOfOpenItem(state: ProjectState, key: string, except?: string) {
  const holders = work.keyHolders(state, key).filter((item) => item.work_item_id !== except)
  const open = holders.filter(work.isOpen)
  if (!open.length) {
    // An abandoned work item keeps its key (issue #44).
    if (!holders.length) return
    throw new UserError(
      [`Key ${key} is held by an abandoned work item, which keeps its key:`, ...holders.map((item) => work.itemLine(item)), "Reopening a closed work item isn't possible yet: ask Owner for the key to use instead.", FIND_POINTER].join('\n'),
      409,
    )
  }
  const one = open.length === 1
  const resume = one ? `Resume it with work_item_resume({key: "${key}"}) instead.` : 'Resume one of them by its work item id: work_item_resume({work_item_id}) instead.'
  const holding = one ? 'An open work item already has' : `${open.length} open work items already have`
  throw new UserError([`${holding} key ${key}: a key is unique among open work items.`, ...open.map((item) => work.itemLine(item)), resume, FIND_POINTER].join('\n'), 409)
}

/** Refuses a title kept through a change of key that is now the key, or starts with it (as parseTitle does for a new title). */
function refuseTitleOfKey(title: string, key: string) {
  if (sameKey(title, key)) throw new InvalidKey(`The title "${title}" is the new key ${key}: give a title that says what the work item is, in \`patch.title\`.`)
  if (sameKey(title.split(/[\s:]/)[0] ?? '', key)) throw new InvalidKey(`The title starts with the new key ${key}: give it without the key, in \`patch.title\`.`)
}

/**
 * The open work item a resume or an abandon names, by key (compared without case, never
 * format-checked) or by id. With the events, the list of open items says when each last moved, to
 * help find old abandoned work (issue #44).
 */
/** The open work item a resume names, when it names exactly one, without refusing. */
function namedItemOf(state: ProjectState, args: { key?: string; work_item_id?: string }): WorkItemState | undefined {
  if (args.work_item_id !== undefined) {
    const item = state.workItems[args.work_item_id.trim()]
    return item && work.isOpen(item) ? item : undefined
  }
  const matching = args.key === undefined ? [] : work.openItemsWithKey(state, args.key)
  return matching.length === 1 ? matching[0] : undefined
}

/** A record made from Owner's words, with the session Owner said them in (issue #54), when its trace has one. */
function withOwnerSession(events: readonly DrillmasterEvent[], newEvent: NewEvent): NewEvent {
  if (!('owner_words' in newEvent) || typeof newEvent.owner_words !== 'string' || newEvent.owner_session_id) return newEvent
  const trace = events.find((event) => event.id === newEvent.owner_words)
  return trace?.type === 'work_trace' ? { ...newEvent, owner_session_id: trace.session_id } : newEvent
}

/** When a session was last active: the time of its latest work trace. */
function lastActiveOf(events: readonly DrillmasterEvent[], sessionId: string) {
  return events.findLast((event) => event.type === 'work_trace' && event.session_id === sessionId)?.at
}

function openItemOf(state: ProjectState, args: { key?: string; work_item_id?: string }, options: { events?: readonly DrillmasterEvent[]; action?: 'resume' | 'abandon' } = {}): WorkItemState {
  const action = options.action ?? 'resume'
  const open = Object.values(state.workItems).filter(work.isOpen)
  const lastMovedAt = (item: WorkItemState) => {
    const id = options.events ? work.lastMoveOf(options.events, item.work_item_id) : undefined
    return id ? options.events!.find((event) => event.id === id)?.at : undefined
  }
  const openList = open.length ? ['The open work items:', ...open.map((item) => work.itemLine(item, lastMovedAt(item)))] : ['There are no open work items.']
  if (args.work_item_id !== undefined) {
    const item = state.workItems[args.work_item_id.trim()]
    if (!item) throw new UserError([`There is no work item ${args.work_item_id}.`, ...openList, FIND_POINTER].join('\n'))
    if (item.status === 'abandoned') throw new UserError(`${work.abandonedLine(item)} Its key stays with it.`)
    if (!work.isOpen(item)) throw new UserError(`Work item ${item.work_item_id} is closed: it was delivered, with your post mortem.${action === 'resume' ? ' Start new work with work_item_start.' : ''}`)
    return item
  }
  const key = args.key!
  const matching = work.openItemsWithKey(state, key)
  if (matching.length === 1) return matching[0]!
  if (matching.length > 1) throw new UserError([`Several open work items have key ${key.trim()}, so it doesn't tell which to ${action}:`, ...matching.map((item) => work.itemLine(item)), action === 'resume' ? 'Resume one of them by its work item id instead.' : 'Abandon one of them by its work item id instead.'].join('\n'), 409)
  const abandoned = work.abandonedItemsWithKey(state, key)
  if (abandoned.length) {
    throw new UserError([`No open work item has key ${key.trim()}. It is held by abandoned work, which keeps its key; reopening a closed work item isn't possible yet:`, ...abandoned.map((item) => work.itemLine(item)), FIND_POINTER].join('\n'))
  }
  throw new UserError([`No open work item has key ${key.trim()}.`, ...openList, action === 'resume' ? 'Start a new work item with work_item_start, or resume an open one by its key or its work item id.' : 'Abandon an open one by its key or its work item id.', FIND_POINTER].join('\n'))
}

/** A file read from the work folder, to save as an artifact. */
type WorkFolderFile = Awaited<ReturnType<typeof readArtifactFromWorkFolder>>

/** Reads the artifacts a call names before anything is stored, so a path that can't be one refuses the call. */
const readFromWorkFolder = (projectDir: string, paths: readonly string[] | undefined) => Promise.all((paths ?? []).map((artifactPath) => readArtifactFromWorkFolder(projectDir, artifactPath)))

const stepNamesOf = (workflow: WorkflowDocument, guids: readonly string[]) => guids.map((guid) => refOfGuid(workflow, guid)?.name ?? guid)

const CHANGED_WHILE_CHECKED = 'The work item changed while Drillmaster checked the labels, so nothing is stored. Call again.'
const START_CHANGED_WHILE_CHECKED = 'The project changed while Drillmaster checked the labels of the start, so nothing is stored. Start again.'

/**
 * A call that reports labels, planned on the project's state: the labels it adds or flips, what
 * Drillmaster checks and what the check's record names, and how to store the call.
 */
interface PlannedCall<T> {
  patch: readonly ReportedLabel[]
  /** What must not move while Drillmaster checks. */
  snapshot: string
  /** The work item, or a start's key before it exists, and the position the record names. */
  record: { work_item_id: string } | { key: string }
  at: { stage: number | null; step: number | null; step_guid?: string }
  check: Omit<LabelsToCheck, 'labels'>
  store: (project: ProjectRef, projectId: string) => Promise<T>
}


function stepOfRef(workflow: WorkflowDocument, stepRef: string) {
  return stepPosition(resolveRef(workflow, stepRef, { impliedKind: 'step' }).name)!
}

function parseToolArgs<T>(schema: z.ZodType<T>, toolArgs: unknown): T {
  const parsed = schema.safeParse(toolArgs ?? {})
  if (!parsed.success) throw new UserError(z.prettifyError(parsed.error))
  return parsed.data
}

/** A staged change's version level, or '?' for operations this version can't read. */
function levelOf(ops: unknown[]) {
  const parsed = z.array(WorkflowOp).safeParse(ops)
  return parsed.success ? levelOfOps(parsed.data) : '?'
}

/** Whether Owner's words that approved a hand-in name its number. */
/**
 * Whether Owner's words for an abandon show which work item they mean (issue #44): said in a
 * session on it; or the item's key, work item id or title is in Owner's line (an AskUserQuestion
 * answer's line holds Agent's question too), in the judge's quote, or in Agent's line just before
 * Owner's. It checks only which item Owner meant, never whether to abandon it.
 */
function showsItem(read: readonly { key: string; words: readonly OwnerWords[] }[], decision: { key: string; owner_words: string; quote: string }, item: WorkItemState) {
  const words = read.find((question) => question.key === decision.key)?.words ?? []
  const index = words.findIndex((line) => line.by === 'owner' && line.event_id === decision.owner_words)
  const line = words[index]
  if (!line) return false
  if (line.on_item) return true
  const agentBefore = index > 0 && words[index - 1]!.by === 'agent' ? words[index - 1]!.words : ''
  const plain = (text: string) => ` ${text.toLowerCase().replace(/[^\p{L}\p{N}#_-]+/gu, ' ').trim()} `
  const said = plain([line.words, decision.quote, agentBefore].join(' '))
  return [item.key, item.work_item_id, item.title].some((name) => name && plain(name).trim() !== '' && said.includes(plain(name)))
}

function namesHandIn(read: readonly { key: string; words: readonly { event_id: string; by: string; words: string }[] }[], decision: { key: string; owner_words: string }, handIn: number, version?: string) {
  const words = read.find((question) => question.key === decision.key)?.words.find((line) => line.by === 'owner' && line.event_id === decision.owner_words)?.words ?? ''
  return new RegExp(`hand[\\s-]?in\\s*(?:#|no\\.?\\s*|number\\s*)?${handIn}(?!\\d|\\.\\d)`, 'i').test(words) || (version !== undefined && namesVersion(words, version))
}

const jsonResult = (value: unknown): ToolResult => ({
  content: [{ type: 'text', text: JSON.stringify(value, null, 2) }],
  structuredContent: value as Record<string, unknown>,
})

/** How many times in one call Drillmaster reads Owner's words for questions that became due. */
const MAX_OWNER_WORDS_READINGS = 3

const workResult = (markdown: string, answer: unknown): ToolResult => ({ content: [{ type: 'text', text: markdown }], structuredContent: answer as Record<string, unknown> })

