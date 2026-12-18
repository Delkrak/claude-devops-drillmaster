import path from 'node:path'
import type { DrillmasterEvent } from '../core/events.js'
import type { OrderKey } from '../core/eventOrder.js'
import {
  artifactFile,
  eventFile,
  itemBranch,
  filesOfWriter,
  FIRST_VERSION_OF_LAYOUT,
  gitBlobId,
  highestVersion,
  isStaleInItem,
  isStaleOnMain,
  LAYOUT,
  layoutOfPin,
  layoutOneWorkflowFile,
  mergeMessage,
  pinFile,
  versionFile,
  versionOfFile,
  versionsFolder,
  workflowJson,
} from '../core/repositoryLayout.js'
import { foldState } from '../core/state.js'
import { compareVersions, refusesPinMove, toSemver } from '../core/versions.js'
import type { WorkflowDocument } from '../core/workflow.js'
import type { DrillmasterRepositoryPlace } from '../ports.js'
import { GitError, GitRepository, type GitRepositoryOptions } from './gitRepository.js'

const MAIN = 'main'
const REMOTE_MAIN = `refs/remotes/origin/${MAIN}`
const PIN_ATTEMPTS = 3
const WORKFLOW_ATTEMPTS = 3

/** Another machine changed what this one was about to change. */
export class RepositoryConflict extends Error {}

/** The repository is in a layout this Drillmaster doesn't know: it writes nothing there, and reads nothing. */
export class RepositoryLayoutTooNew extends RepositoryConflict {}

/** The project has no clone on this machine yet. */
export class NoClone extends Error {}

/** An event as the repository holds it, with where it sits there (issue #68). */
export interface KeyedEvent {
  event: DrillmasterEvent
  key: OrderKey
}

/** What a read of the repository gives: its events, and the version files some of them wait for. */
export interface RepositoryRead {
  events: KeyedEvent[]
  /** Every version file a held-back event waits for. */
  waitingFor: string[]
  /** The version files events in this writer's own files wait for: a load with any is not whole. */
  ownWaitingFor: string[]
}

/** What the remote has of some events and artifacts, read after a fetch (issue #68). */
export interface RemoteCheck {
  /** The pin on the remote's main, as just fetched. */
  pin: string | undefined
  /** The ids of the events asked about that the remote has, in the file each belongs to. */
  ids: Set<string>
  /** By `<work item id>/<name>`: the blob ids the remote has for that artifact. */
  artifactBlobs: Map<string, Set<string>>
}

type Pin = Record<string, unknown>
const pinJson = (pin: Pin) => JSON.stringify(pin, null, 2) + '\n'

/**
 * Keeps a project in its Drillmaster repository: one writer's event files, the version files it
 * adds, and the pin on main. It writes only to a repository whose layout it knows (LAYOUT), and
 * moves one in an older layout to its own.
 */
export class RepositoryPublisher {
  private readonly git: GitRepository

  constructor(
    cloneDir: string,
    private readonly place: DrillmasterRepositoryPlace,
    private readonly writer: string,
    gitOptions: GitRepositoryOptions = {},
  ) {
    this.git = new GitRepository(cloneDir, place.url, gitOptions)
  }

  static forProject(projectsRoot: string, projectKey: string, place: DrillmasterRepositoryPlace, writer: string) {
    return new RepositoryPublisher(path.join(projectsRoot, projectKey, 'repository.git'), place, writer)
  }

  /** The writer's own event files and the artifacts of the items it delivered, which a push lays on top of the remote. */
  private readonly ownsEventFile = (filePath: string) => filePath.startsWith(`${this.place.folder}/`) && (filePath.endsWith(`/${this.writer}.jsonl`) || filePath.includes('/artifacts/'))
  /** Version files are shared by every writer: added where the remote lacks them, never replaced. */
  private readonly isVersionFile = (filePath: string) => versionOfFile(this.place.folder, filePath) !== undefined

  private async mainAsTheRemoteHasIt() {
    await this.git.ensureClone()
    await this.git.fetch()
    await this.git.adoptRemote(MAIN)
  }

  private async remoteFiles() {
    if (!(await this.git.tip(REMOTE_MAIN))) return []
    return this.git.filesUnder(REMOTE_MAIN, this.place.folder)
  }

  private async remotePin(): Promise<Pin | undefined> {
    const text = await this.git.readFile(REMOTE_MAIN, pinFile(this.place.folder))
    return text ? (JSON.parse(text) as Pin) : undefined
  }

  private refuseNewer(layout: number | undefined) {
    if (layout !== undefined && layout > LAYOUT) {
      throw new RepositoryLayoutTooNew(
        `Folder "${this.place.folder}" of ${this.place.url} is in layout ${layout}, newer than layout ${LAYOUT} this Drillmaster knows, so it writes nothing there and reads nothing from it; the events stay on this machine. Upgrade Drillmaster to the version the repository pins.`,
      )
    }
  }

  /**
   * Changes the pin file by setting only this change's fields in the file main has. When another
   * machine pushed first, its pin stands and the change is made again on top of it.
   */
  private async changePin(change: (pin: Pin) => Pin, message: string) {
    for (let attempt = 1; attempt <= PIN_ATTEMPTS; attempt++) {
      await this.mainAsTheRemoteHasIt()
      const pin = (await this.remotePin()) ?? {}
      this.refuseNewer(layoutOfPin(pinJson(pin)))
      const next = change(pin)
      if (pinJson(next) === pinJson(pin)) return
      const onLocalMain = await this.git.readFile(`refs/heads/${MAIN}`, pinFile(this.place.folder))
      if (onLocalMain === pinJson(next) && (await this.git.tryPush(MAIN))) return
      await this.git.writeFiles(MAIN, { [pinFile(this.place.folder)]: pinJson(next) }, message)
      if (await this.git.tryPush(MAIN)) return
      // Another machine pushed first: its main, with this writer's own files on top, but not this pin.
      await this.git.push(MAIN, this.ownsEventFile, { addOnly: this.isVersionFile })
    }
    throw new RepositoryConflict(`The pin of folder "${this.place.folder}" kept changing on another machine; try again.`)
  }

  /**
   * Refuses a repository in a newer layout and moves one in an older layout to this one's mark,
   * before anything else is written. Returns false when main has no pin yet (no setup).
   */
  private async layoutKnown() {
    const pin = await this.remotePin()
    if (!pin) return false
    const layout = layoutOfPin(pinJson(pin))!
    this.refuseNewer(layout)
    if (layout < LAYOUT) await this.changePin((current) => ({ ...current, layout: LAYOUT }), `${this.place.folder}: layout ${LAYOUT}`)
    return true
  }

  /** Starts the project's folder on main with the pin and its first workflow version, refusing a folder that has a project already. */
  async setUp(workflow: WorkflowDocument, drillmasterVersion: string) {
    await this.mainAsTheRemoteHasIt()
    const folder = this.place.folder
    const files = await this.remoteFiles()
    const ownFile = versionFile(folder, workflow.version)
    const versionFiles = files.filter((file) => this.isVersionFile(file.path))
    const layoutOne = files.find((file) => file.path === layoutOneWorkflowFile(folder))
    if (versionFiles.length || layoutOne) {
      // A setup that pushed, then failed before it linked the work folder, left this very workflow and
      // no history: running setup again finishes it. Anything else is another project's folder.
      const noHistory = !files.some((file) => file.path.endsWith('.jsonl'))
      const thisWorkflow = gitBlobId(workflowJson(workflow))
      const unfinished = layoutOne ? layoutOne.blob === thisWorkflow && !versionFiles.length : versionFiles.length === 1 && versionFiles[0]!.path === ownFile && versionFiles[0]!.blob === thisWorkflow
      if (unfinished && noHistory) return
      throw new RepositoryConflict(`Folder "${folder}" of ${this.place.url} already holds a Drillmaster project. Pick another folder.`)
    }
    await this.git.writeFiles(
      MAIN,
      { [pinFile(folder)]: pinJson({ drillmaster_version: drillmasterVersion, layout: LAYOUT }), [ownFile]: workflowJson(workflow) },
      `${folder}: set up, workflow ${workflow.version}`,
    )
    await this.git.push(MAIN, (filePath) => this.ownsEventFile(filePath) || filePath === pinFile(folder), { addOnly: this.isVersionFile })
  }

  /**
   * Pushes the next workflow version's file to main, before it applies anywhere. Refuses when main's
   * highest version is no longer `current`, or has `next` already, because another machine changed
   * the workflow first.
   */
  async pushWorkflow(current: WorkflowDocument, next: WorkflowDocument, message: string) {
    const folder = this.place.folder
    const nextFile = versionFile(folder, next.version)
    for (let attempt = 1; attempt <= WORKFLOW_ATTEMPTS; attempt++) {
      await this.mainAsTheRemoteHasIt()
      await this.layoutKnown()
      const paths = (await this.remoteFiles()).map((file) => file.path)
      const layoutOne = paths.includes(layoutOneWorkflowFile(folder)) ? await this.git.readFile(REMOTE_MAIN, layoutOneWorkflowFile(folder)) : undefined
      const onMain = highestVersion(folder, paths) ?? (layoutOne === undefined ? undefined : toSemver(JSON.parse(layoutOne).version))
      if ((onMain !== undefined && compareVersions(onMain, toSemver(current.version)) !== 0) || paths.includes(nextFile)) {
        throw new RepositoryConflict(`The workflow on main is version ${onMain}, not ${current.version}: another machine changed it first.`)
      }
      await this.git.writeFiles(MAIN, { [nextFile]: workflowJson(next) }, message)
      if (await this.git.tryPush(MAIN)) return
      // Another machine pushed first: its main, with this writer's own files on top, but not this version, which is checked again.
      await this.git.push(MAIN, this.ownsEventFile, { addOnly: (filePath) => this.isVersionFile(filePath) && filePath !== nextFile })
    }
    throw new RepositoryConflict(`Main kept moving on another machine while workflow ${next.version} was pushed; try again.`)
  }

  /**
   * Refuses a pin that moves back, one too old to know the repository's layout, or a repository this
   * Drillmaster doesn't know, writing nothing.
   */
  /** Checks the pin may move to this version, from a fetch that worked; returns the pin it saw. */
  async checkPin(drillmasterVersion: string): Promise<string | undefined> {
    // Only reads: the project's server may still be writing to the clone's main.
    await this.git.ensureClone()
    await this.git.fetch()
    const pin = (await this.remotePin()) ?? {}
    const layout = layoutOfPin(pinJson(pin))!
    this.refuseNewer(layout)
    if (layout >= LAYOUT && compareVersions(drillmasterVersion, FIRST_VERSION_OF_LAYOUT) < 0) {
      throw new RepositoryConflict(`Drillmaster ${drillmasterVersion} doesn't know layout ${layout} of folder "${this.place.folder}": pin ${FIRST_VERSION_OF_LAYOUT} or later.`)
    }
    const back = refusesPinMove(typeof pin.drillmaster_version === 'string' ? pin.drillmaster_version : undefined, drillmasterVersion)
    if (back) throw new RepositoryConflict(back)
    return typeof pin.drillmaster_version === 'string' ? pin.drillmaster_version : undefined
  }

  /** Pins a Drillmaster version, keeping the layout; never one too old to know the repository's layout. */
  async pushPin(drillmasterVersion: string) {
    await this.checkPin(drillmasterVersion)
    await this.changePin((pin) => ({ ...pin, drillmaster_version: drillmasterVersion }), `${this.place.folder}: Drillmaster ${drillmasterVersion}`)
  }

  /** The pin on the remote's main: fetched now, or as last fetched when the remote can't be reached. */
  async readPin(): Promise<string | undefined> {
    await this.git.ensureClone()
    await this.git.fetch().catch(() => {})
    const version = (await this.remotePin())?.drillmaster_version
    return typeof version === 'string' ? version : undefined
  }

  /**
   * The pin on the remote's main, read without taking any lock: main is fetched only into
   * `FETCH_HEAD` (round 30, D5h). For the pin reads at a session's start, which the hook and the MCP
   * shim make in processes Claude Code may end at once. Not `strict`: when the fetch fails, or names
   * no main, it is the pin as last fetched. `strict`: a failed fetch throws, and a fetch that names
   * no main (another fetch overwrote `FETCH_HEAD` meanwhile) is run once more first.
   */
  async readPinWithoutLock({ strict = false }: { strict?: boolean } = {}): Promise<string | undefined> {
    await this.git.ensureClone()
    let commit: string | undefined
    try {
      commit = (await this.git.fetchMainWithoutLock()) ?? (strict ? await this.git.fetchMainWithoutLock() : undefined)
    } catch (error) {
      if (strict) throw error
    }
    if (!commit && strict) throw new GitError(`A fetch of main from ${this.place.url} worked, but named no commit of main, twice.`)
    const text = await this.git.readFile(commit ?? REMOTE_MAIN, pinFile(this.place.folder))
    const version = text ? (JSON.parse(text) as Pin).drillmaster_version : undefined
    return typeof version === 'string' ? version : undefined
  }

  /**
   * The version files the remote's main has, by path, with their blob ids. Only the remote's count:
   * a version file that never reached it may differ from one another machine pushed there.
   */
  private async versionBlobs() {
    if (!(await this.git.tip(REMOTE_MAIN))) return new Map<string, string>()
    return new Map((await this.git.filesUnder(REMOTE_MAIN, versionsFolder(this.place.folder))).map((file) => [file.path, file.blob]))
  }

  /**
   * Writes this writer's events in the repository's layout, with the version files main lacks. A
   * repository in layout 1 is marked first, then this writer's old files go in the same commit as
   * its new ones. Offline, it goes by main as last fetched; with nothing fetched, it writes nothing.
   */
  async publish(events: readonly DrillmasterEvent[], readArtifact: (workItemId: string, name: string) => Promise<Buffer | undefined> = async () => undefined) {
    await this.git.ensureClone()
    await this.git.fetch().catch(() => {})
    if (!(await this.layoutKnown())) return
    const folder = this.place.folder
    const files = filesOfWriter(events, foldState(events), folder, this.writer, await this.versionBlobs())
    // The artifacts a tree already has are kept by it: only those it lacks are read (issue #68).
    const treePaths = new Map<string, Set<string>>()
    const pathsOn = async (ref: string) => {
      if (!treePaths.has(ref)) treePaths.set(ref, (await this.git.tip(ref)) ? new Set((await this.git.filesUnder(ref, `${folder}/items`)).map((file) => file.path)) : new Set())
      return treePaths.get(ref)!
    }
    const itemFilesOf = async (entry: (typeof files.items)[number], branch: string) => {
      const itemFiles: Record<string, string | Buffer> = { ...entry.files }
      const has = (await this.git.tip(`refs/heads/${branch}`)) ? await pathsOn(`refs/heads/${branch}`) : await pathsOn(`refs/heads/${MAIN}`)
      for (const artifact of entry.artifacts) {
        const filePath = artifactFile(folder, entry.item.work_item_id, artifact.name)
        if (has.has(filePath)) continue
        const bytes = await readArtifact(entry.item.work_item_id, artifact.name)
        if (bytes) itemFiles[filePath] = bytes
      }
      return itemFiles
    }
    // Merged items are on main: what comes after (a fix-now added step, a late correction) goes on
    // main with the project's events, in one commit, so a move to this layout is one commit too.
    const merged: typeof files.items = []
    // Another machine may have merged it: the remote's main counts too, since publish doesn't adopt it.
    for (const entry of files.items) if ((await this.git.hasPath(MAIN, entry.folder)) || (await this.git.hasPath(REMOTE_MAIN, entry.folder))) merged.push(entry)
    const onMain: Record<string, string | Buffer> = { ...files.project, ...files.versions }
    for (const entry of merged) Object.assign(onMain, await itemFilesOf(entry, MAIN))
    const staleOfItem = merged.map((entry) => isStaleInItem(entry.folder, this.writer, entry.files))
    const staleOfProject = isStaleOnMain(folder, this.writer, files.project)
    const staleOnMain = (filePath: string) => staleOfProject(filePath) || staleOfItem.some((stale) => stale(filePath))
    const moving = (await this.git.tip(`refs/heads/${MAIN}`)) !== null && (await this.git.filesUnder(`refs/heads/${MAIN}`, folder)).some((file) => staleOnMain(file.path))
    const message = moving ? `Drillmaster: project events, moved to layout ${LAYOUT}` : 'Drillmaster: project events'
    await this.git.writeFiles(MAIN, onMain, message, { under: folder, stale: staleOnMain })
    // Whatever main has that the remote lacks is pushed, also a commit an earlier push failed to take (issue #68).
    if (await this.isAhead(MAIN)) await this.git.push(MAIN, this.ownsEventFile, { addOnly: this.isVersionFile, stale: staleOnMain })
    // A complete item whose merge reached main only now: its branch goes.
    for (const entry of merged) if (entry.complete && (await this.git.tip(`refs/heads/${entry.branch}`))) await this.git.deleteBranch(entry.branch)
    for (const entry of files.items) {
      if (merged.includes(entry)) continue
      const workItemId = entry.item.work_item_id
      const itemFiles = await itemFilesOf(entry, entry.branch)
      const stale = isStaleInItem(entry.folder, this.writer, entry.files)
      const where = entry.item.stage === null ? 'past its last work step' : `at work step ${entry.item.stage}.${entry.item.step}`
      await this.git.writeFiles(entry.branch, itemFiles, `${workItemId} (${entry.item.issue}) ${where}`, { under: entry.folder, stale })
      if (await this.isAhead(entry.branch)) await this.git.push(entry.branch, this.ownsEventFile, { stale })
      if (!entry.complete) continue
      await this.git.squashMerge(entry.branch, entry.folder, mergeMessage(entry.item))
      await this.git.push(MAIN, this.ownsEventFile, { addOnly: this.isVersionFile })
      await this.git.deleteBranch(entry.branch)
    }
  }

  /** Whether the local branch has commits the fetched remote one lacks (or the remote has no such branch). */
  private async isAhead(branch: string) {
    const local = await this.git.tip(`refs/heads/${branch}`)
    if (!local) return false
    const remote = await this.git.tip(`refs/remotes/origin/${branch}`)
    return !remote || !(await this.git.isAncestor(local, remote))
  }

  /**
   * Every event in the repository, in either layout. A workflow event that names its version file
   * gets its workflow back from it; while that file can't be read yet, the event and every later
   * event of the same writer wait for the next import, so each writer's events still come in order.
   */
  async importEvents(): Promise<DrillmasterEvent[]> {
    return (await this.importKeyedEvents()).map((keyed) => keyed.event)
  }

  /** The import, with where each event sits in the repository. */
  async importKeyedEvents(): Promise<KeyedEvent[]> {
    await this.git.ensureClone()
    await this.git.fetch()
    this.refuseNewer(layoutOfPin(await this.git.readFile(REMOTE_MAIN, pinFile(this.place.folder))))
    const read = await this.eventsOf(await this.git.readJsonlEntries(this.place.folder))
    this.waitingFor = read.waitingFor
    return read.events
  }

  /**
   * Every event of the clone as it is, without network: local branches and fetched ones (issue
   * #68). Any git error throws, as does a clone that isn't there or a layout this Drillmaster
   * doesn't know. Events of this writer's own files that wait for a version file are reported.
   */
  async localEvents(): Promise<RepositoryRead> {
    if (!this.git.hasClone()) throw new NoClone(`There is no clone of ${this.place.url} on this machine yet.`)
    const pinText = (await this.git.readFile(REMOTE_MAIN, pinFile(this.place.folder))) ?? (await this.git.readFile(`refs/heads/${MAIN}`, pinFile(this.place.folder)))
    this.refuseNewer(layoutOfPin(pinText))
    return this.eventsOf(await this.git.readJsonlEntries(this.place.folder, { strict: true }))
  }

  /** Clones the repository when this machine has no clone of it yet. */
  ensureClone() {
    return this.git.ensureClone()
  }

  private async eventsOf(entries: readonly { path: string; text: string }[]): Promise<RepositoryRead> {
    const folder = this.place.folder
    const workflows = new Map<string, WorkflowDocument | undefined>()
    const workflowIn = async (workflowFile: string) => {
      if (!workflows.has(workflowFile)) {
        const filePath = `${folder}/${workflowFile}`
        const text = (await this.git.readFile(REMOTE_MAIN, filePath)) ?? (await this.git.readFile(`refs/heads/${MAIN}`, filePath))
        workflows.set(workflowFile, text === undefined ? undefined : (JSON.parse(text) as WorkflowDocument))
      }
      return workflows.get(workflowFile)
    }
    const keyed: KeyedEvent[] = []
    const waitFromByWriter = new Map<string, string>()
    const waitingFor = new Set<string>()
    const ownWaitingFor = new Set<string>()
    for (const entry of entries) {
      const relative = entry.path.startsWith(`${folder}/`) ? entry.path.slice(folder.length + 1) : entry.path
      const writer = path.posix.basename(relative, '.jsonl')
      const lines = entry.text.split('\n').filter((line) => line.trim() !== '')
      for (const [line, text] of lines.entries()) {
        const parsed = JSON.parse(text) as DrillmasterEvent & { workflow_file?: string }
        const key = { writer, path: relative, line }
        if (parsed.workflow_file === undefined) {
          keyed.push({ event: parsed, key })
          continue
        }
        const { workflow_file: workflowFile, ...event } = parsed
        const workflow = await workflowIn(workflowFile)
        if (workflow) keyed.push({ event: { ...event, workflow } as DrillmasterEvent, key })
        else {
          waitingFor.add(workflowFile)
          if (writer === this.writer) ownWaitingFor.add(workflowFile)
          const from = waitFromByWriter.get(writer)
          if (from === undefined || parsed.at < from) waitFromByWriter.set(writer, parsed.at)
        }
      }
    }
    const events = keyed.filter(({ event, key }) => {
      const from = waitFromByWriter.get(key.writer)
      return from === undefined || event.at < from
    })
    return { events, waitingFor: [...waitingFor].sort(), ownWaitingFor: [...ownWaitingFor].sort() }
  }

  /**
   * After a fetch, what the remote has of these events and artifacts (issue #68): each event is
   * looked for in the file it belongs to, on the remote's main and, for a work item's event, on
   * its fetched branch. One listing per ref, one read of the files' contents. A failed fetch throws.
   */
  async checkRemote(events: readonly DrillmasterEvent[], artifacts: readonly { workItemId: string; name: string }[] = []): Promise<RemoteCheck> {
    await this.git.ensureClone()
    await this.git.fetch()
    const folder = this.place.folder
    const pinText = await this.git.readFile(REMOTE_MAIN, pinFile(folder))
    const pinVersion = pinText ? (JSON.parse(pinText) as Pin).drillmaster_version : undefined
    const refsOf = (workItemId: string | undefined) => [REMOTE_MAIN, ...(workItemId ? [`refs/remotes/origin/${itemBranch(workItemId)}`] : [])]
    // One listing of the fetched refs, so a ref that isn't there costs no git process.
    const commits = new Map((await this.git.refs({ remoteOnly: true })).map(({ ref, commit }) => [ref, commit]))
    const listings = new Map<string, Map<string, string>>()
    const listing = async (ref: string) => {
      if (!listings.has(ref)) {
        const commit = commits.get(ref)
        listings.set(ref, commit ? new Map((await this.git.filesUnder(commit, folder)).map((file) => [file.path, file.blob])) : new Map())
      }
      return listings.get(ref)!
    }
    const wanted = new Set<string>()
    for (const event of events) {
      const workItemId = 'work_item_id' in event && typeof event.work_item_id === 'string' ? event.work_item_id : undefined
      const filePath = eventFile(folder, event.writer ?? this.writer, event)
      for (const ref of refsOf(workItemId)) {
        const blob = (await listing(ref)).get(filePath)
        if (blob) wanted.add(blob)
      }
    }
    const blobs = [...wanted]
    const ids = new Set<string>()
    for (const bytes of await this.git.readBlobs(blobs)) {
      if (!bytes) continue
      for (const line of bytes.toString('utf8').split('\n')) {
        if (line.trim() === '') continue
        const id = (JSON.parse(line) as { id?: unknown }).id
        if (typeof id === 'string') ids.add(id)
      }
    }
    const artifactBlobs = new Map<string, Set<string>>()
    for (const { workItemId, name } of artifacts) {
      const found = new Set<string>()
      for (const ref of refsOf(workItemId)) {
        const blob = (await listing(ref)).get(artifactFile(folder, workItemId, name))
        if (blob) found.add(blob)
      }
      artifactBlobs.set(`${workItemId}/${name}`, found)
    }
    return { pin: typeof pinVersion === 'string' ? pinVersion : undefined, ids, artifactBlobs }
  }

  /** An artifact's bytes from the clone: main, then the remote's, then the item's branch, local and fetched. */
  async readArtifact(workItemId: string, name: string): Promise<Buffer | undefined> {
    const filePath = artifactFile(this.place.folder, workItemId, name)
    for (const ref of [`refs/heads/${MAIN}`, REMOTE_MAIN, `refs/heads/${itemBranch(workItemId)}`, `refs/remotes/origin/${itemBranch(workItemId)}`]) {
      const bytes = await this.git.readBytes(ref, filePath)
      if (bytes) return bytes
    }
    return undefined
  }

  /** The version files the last import waited for: the events from the first that names one on wait. */
  waitingFor: string[] = []
}
