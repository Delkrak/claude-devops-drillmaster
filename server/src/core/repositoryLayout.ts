import { createHash } from 'node:crypto'
import type { DrillmasterEvent } from './events.js'
import { writtenBeforeMeasuresWereJudged } from './measures.js'
import { isStagingEvent } from './state.js'
import type { ProjectState, WorkItemState } from './state.js'
import type { WorkflowDocument } from './workflow.js'
import { compareVersions, toSemver } from './versions.js'

/**
 * Where everything of a project lives in its Drillmaster repository, under the project's folder.
 * Main is the source of truth: the pin, every workflow version, the project's events and every
 * merged work item. Each writer (Drillmaster server) writes its own event files, so branches from
 * different machines merge without conflicts; the version files are only ever added.
 */

/** The layout this Drillmaster writes. A repository says its own in the pin file; none means 1. */
export const LAYOUT = 2
/** The first Drillmaster version that writes layout 2: a pin may not go back before it. */
export const FIRST_VERSION_OF_LAYOUT = '0.10.0'

export const itemBranch = (workItemId: string) => `drillmaster/${workItemId}`
export const pinFile = (folder: string) => `${folder}/drillmaster.json`
export const versionsFolder = (folder: string) => `${folder}/workflows`
export const versionFile = (folder: string, version: unknown) => `${versionsFolder(folder)}/${toSemver(version)}.json`
/** Layout 1's one workflow file, the current version only. The move to layout 2 deletes it. */
export const layoutOneWorkflowFile = (folder: string) => `${folder}/workflow.json`
export const itemFolder = (folder: string, workItemId: string) => `${folder}/items/${workItemId}`
export const artifactFile = (folder: string, workItemId: string, name: string) => `${itemFolder(folder, workItemId)}/artifacts/${name}`

export const workflowJson = (workflow: WorkflowDocument) => JSON.stringify(workflow, null, 2) + '\n'

/** The id git gives a file with this content, computed here so unchanged files never reach git. */
export const gitBlobId = (content: string | Buffer) => {
  const bytes = typeof content === 'string' ? Buffer.from(content, 'utf8') : content
  return createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex')
}

/** The version in a version file's path, or undefined for any other path. */
export const versionOfFile = (folder: string, filePath: string) => {
  const prefix = `${versionsFolder(folder)}/`
  if (!filePath.startsWith(prefix) || !filePath.endsWith('.json')) return undefined
  const version = filePath.slice(prefix.length, -'.json'.length)
  return /^\d+\.\d+\.\d+$/.test(version) ? version : undefined
}

/** The highest version among version files' paths. */
export const highestVersion = (folder: string, paths: readonly string[]) =>
  paths
    .map((filePath) => versionOfFile(folder, filePath))
    .filter((version): version is string => version !== undefined)
    .sort(compareVersions)
    .at(-1)

const RETROSPECTIVE_TYPES: ReadonlySet<string> = new Set(['retrospective_ran', 'retrospective_noted', 'retrospective_planned', 'plan_decided', 'owner_decided'])
const OWNER_TYPES: ReadonlySet<string> = new Set(['owner_asked', 'owner_commented', 'owner_words_judged'])

const workItemOf = (event: DrillmasterEvent) => ('work_item_id' in event && event.work_item_id ? event.work_item_id : undefined)

/** The UTC day of an event, as `yyyy-mm-dd`. */
export const dayOf = (at: string) => {
  const time = new Date(at)
  return Number.isNaN(time.getTime()) ? at.slice(0, 10) : time.toISOString().slice(0, 10)
}

/** The folder an event goes to, relative to the project's folder: by its work item, else by its kind. */
export function eventFolder(event: DrillmasterEvent): string {
  const workItemId = workItemOf(event)
  if (workItemId) return `items/${workItemId}/${event.type === 'work_trace' ? 'traces' : 'events'}`
  if (isStagingEvent(event)) return 'staged'
  if (event.type === 'project_initialized' || event.type === 'workflow_changed') return 'workflow'
  if (RETROSPECTIVE_TYPES.has(event.type) && 'retro_id' in event && event.retro_id) return `retrospectives/${event.retro_id}`
  if (OWNER_TYPES.has(event.type)) return 'owner'
  if (event.type === 'session_registered' || event.type === 'session_transcript') return 'sessions'
  if (event.type === 'work_trace') return `traces/${dayOf(event.at)}`
  return 'drillmaster'
}

export const eventFile = (folder: string, writer: string, event: DrillmasterEvent) => `${folder}/${eventFolder(event)}/${writer}.jsonl`

/**
 * Closed, delivered or abandoned (issue #44), with Agent's post mortem, and nothing left for
 * Drillmaster to judge: abandoned (it counts in no measure), its measures judged or tried
 * (measures_judged, issue #66), an old Drillmaster post mortem, or delivered before Drillmaster
 * judged measures (`deliveredBeforeJudging`, never judged now). Its branch merges to main.
 */
export const isComplete = (item: WorkItemState, deliveredBeforeJudging: ReadonlySet<string> = new Set()) =>
  item.status !== 'active' &&
  item.post_mortems.includes('agent') &&
  (item.status === 'abandoned' || item.measures_judged || item.post_mortems.includes('drillmaster') || deliveredBeforeJudging.has(item.work_item_id))

/** The work items delivered before Drillmaster judged measures (before 0.4): nothing judges them now. */
export const deliveredBeforeJudgingOf = (events: readonly DrillmasterEvent[]) =>
  new Set(events.flatMap((event) => (event.type === 'work_item_delivered' && writtenBeforeMeasuresWereJudged(event.drillmaster_version) ? [event.work_item_id] : [])))

const toJsonl = (lines: readonly unknown[]) => lines.map((line) => JSON.stringify(line)).join('\n') + (lines.length ? '\n' : '')

const holdsWorkflow = (event: DrillmasterEvent): event is Extract<DrillmasterEvent, { workflow: WorkflowDocument }> =>
  (event.type === 'project_initialized' || event.type === 'workflow_changed') && Boolean(event.workflow)

/** A workflow event as the repository keeps it: naming its version file instead of holding the workflow. */
export interface SlimWorkflowLine {
  workflow_file: string
}

/**
 * The version files the events make, as `{path: text}`: the first event of each version decides
 * its text. Versions whose file is in `versionBlobs` (the files main has, by path) are left out:
 * a version file is only ever added.
 */
export function versionFilesOf(events: readonly DrillmasterEvent[], folder: string, versionBlobs: ReadonlyMap<string, string>) {
  const files: Record<string, string> = {}
  for (const event of events) {
    if (!holdsWorkflow(event)) continue
    const filePath = versionFile(folder, event.workflow.version)
    if (!versionBlobs.has(filePath) && !(filePath in files)) files[filePath] = workflowJson(event.workflow)
  }
  return files
}

/**
 * The files this writer owns in the repository, and the version files it adds. A workflow event
 * names its version file only when that file holds exactly its workflow; otherwise it keeps it.
 */
export function filesOfWriter(events: readonly DrillmasterEvent[], state: ProjectState, folder: string, writer: string, versionBlobs: ReadonlyMap<string, string> = new Map()) {
  const ours = events.filter((event) => (event.writer ?? writer) === writer)
  const versions = versionFilesOf(events, folder, versionBlobs)
  const blobOfVersion = (filePath: string) => versionBlobs.get(filePath) ?? (versions[filePath] === undefined ? undefined : gitBlobId(versions[filePath]))
  const lineOf = (event: DrillmasterEvent): unknown => {
    if (!holdsWorkflow(event)) return event
    const filePath = versionFile(folder, event.workflow.version)
    if (blobOfVersion(filePath) !== gitBlobId(workflowJson(event.workflow))) return event
    const { workflow: _workflow, ...rest } = event
    return { ...rest, workflow_file: filePath.slice(folder.length + 1) } satisfies SlimWorkflowLine
  }
  const linesByFile = new Map<string, unknown[]>()
  for (const event of ours) {
    const filePath = eventFile(folder, writer, event)
    linesByFile.set(filePath, [...(linesByFile.get(filePath) ?? []), lineOf(event)])
  }
  const filesUnder = (prefix: string) => Object.fromEntries([...linesByFile].filter(([filePath]) => filePath.startsWith(prefix)).map(([filePath, lines]) => [filePath, toJsonl(lines)]))
  const project = Object.fromEntries([...linesByFile].filter(([filePath]) => !filePath.startsWith(`${folder}/items/`)).map(([filePath, lines]) => [filePath, toJsonl(lines)]))
  const deliveredBeforeJudging = deliveredBeforeJudgingOf(events)
  const items = Object.values(state.workItems).map((item) => ({
    item,
    branch: itemBranch(item.work_item_id),
    folder: itemFolder(folder, item.work_item_id),
    files: filesUnder(`${itemFolder(folder, item.work_item_id)}/`),
    artifacts: artifactsOf(ours, item.work_item_id),
    complete: isComplete(item, deliveredBeforeJudging),
  }))
  return { project, versions, items: items.filter((entry) => Object.keys(entry.files).length > 0) }
}

/**
 * This writer's event files outside the work items that `made` lacks, and layout 1's workflow
 * file: what a publish to main deletes. Other writers' files, artifacts and version files are never stale.
 */
export const isStaleOnMain = (folder: string, writer: string, made: Readonly<Record<string, unknown>>) => (filePath: string) =>
  filePath === layoutOneWorkflowFile(folder) ||
  (filePath.startsWith(`${folder}/`) && !filePath.startsWith(`${folder}/items/`) && filePath.endsWith(`/${writer}.jsonl`) && !(filePath in made))

/** This writer's event files in one work item's folder that `made` lacks. */
export const isStaleInItem = (itemFolderPath: string, writer: string, made: Readonly<Record<string, unknown>>) => (filePath: string) =>
  filePath.startsWith(`${itemFolderPath}/`) && filePath.endsWith(`/${writer}.jsonl`) && !(filePath in made)

/** The layout a pin file names: 1 when it names none. */
export const layoutOfPin = (pinText: string | undefined) => {
  if (!pinText) return undefined
  const layout = (JSON.parse(pinText) as { layout?: unknown }).layout
  return typeof layout === 'number' ? layout : 1
}

export function isPublishMoment(event: DrillmasterEvent) {
  switch (event.type) {
    case 'gate_verdict':
    case 'step_skip_decided':
      return event.accepted && (event.done || event.next.stage !== event.stage)
    case 'project_initialized':
    case 'workflow_changed':
    case 'retrospective_ran':
    case 'owner_decided':
    case 'work_item_delivered':
    case 'work_item_abandoned':
    case 'work_item_stopped':
    case 'post_mortem_written':
    case 'measures_judged':
    case 'retrospective_noted':
    case 'stage_noted':
    case 'work_item_updated':
    case 'work_item_edited':
    case 'change_staged':
    case 'stage_rebased':
    case 'stage_handed_in':
    case 'stage_decided':
    case 'stage_dropped':
      return true
    default:
      return false
  }
}

export const mergeMessage = (item: WorkItemState) =>
  item.status === 'abandoned'
    ? `${item.work_item_id} (${item.issue}): abandoned ${abandonedWhere(item)} on workflow ${item.workflow_version}: ${(item.abandoned?.why ?? '').trim().split('\n')[0]!.trim()}`
    : `${item.work_item_id} (${item.issue}): delivered ${item.pr ? `as ${item.pr} ` : ''}on workflow ${item.workflow_version}, ${item.rejections} gate rejection${item.rejections === 1 ? '' : 's'}`

const abandonedWhere = (item: WorkItemState) => (item.abandoned?.stage == null ? 'past its last step' : `at step ${item.abandoned.stage}.${item.abandoned.step}`)

/** The artifacts of a work item that these events hold: its reports' and gate hand-ins', and an old delivery's. */
const artifactsOf = (events: readonly DrillmasterEvent[], workItemId: string) =>
  events.flatMap((event) =>
    (event.type === 'work_reported' || event.type === 'gate_submitted' || event.type === 'work_item_delivered') && event.work_item_id === workItemId ? (event.artifacts ?? []) : [],
  )
