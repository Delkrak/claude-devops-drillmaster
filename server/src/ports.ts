import type { Artifact, DrillmasterEvent } from './core/events.js'

export interface EventStore {
  append(projectId: string, event: DrillmasterEvent): Promise<void>
  read(projectId: string): Promise<DrillmasterEvent[]>
  projectIds(): Promise<string[]>
  /** How much the project's log holds, in the store's own unit: bytes of a file, or events. Grows by `sizeOf` with each append. */
  size(projectId: string): Promise<number>
  /** How much `append(event)` adds to `size`. */
  sizeOf(event: DrillmasterEvent): number
  /** True when `read` gives each event as `JSON.parse` of what was appended, with no undefined properties. */
  readonly readsJson: boolean
  /**
   * What tells one rewrite of the project's log from another (issue #68): a file's id, which a
   * rename over it changes. With `size`, it shows a write this server didn't make.
   */
  identity(projectId: string): Promise<string>
  /**
   * Takes these events out of the project's log, keeping every other one and every append made
   * meanwhile. A rewrite by another process meanwhile stops it, leaving the log as it is.
   */
  remove(projectId: string, ids: ReadonlySet<string>): Promise<void>
}

export interface ArtifactStore {
  /** Saves a file as an artifact named `<eventId>-<name>`: under the event that carries it, so files of the same name don't overwrite each other. */
  save(projectId: string, workItemId: string, artifact: { relativePath: string; mediaType: string; bytes: Buffer }, eventId: string): Promise<Artifact>
  read(projectId: string, workItemId: string, name: string): Promise<Buffer | undefined>
  /** Every artifact kept on this machine, by work item. */
  list(projectId: string): Promise<{ workItemId: string; name: string }[]>
  /** Deletes an artifact kept on this machine, and its work item's folder once empty. */
  remove(projectId: string, workItemId: string, name: string): Promise<void>
}

export interface Clock {
  now(): string
}

export interface Ids {
  next(prefix: string): string
  secret(): string
}

export interface ReviewRequest {
  kind: string
  prompt: string
  minTimeoutMs?: number
}

export interface ReviewResult {
  answer: unknown
}

export interface Reviewer {
  review(request: ReviewRequest): Promise<ReviewResult>
}

export interface Ports {
  store: EventStore
  artifacts: ArtifactStore
  clock: Clock
  ids: Ids
  reviewer: Reviewer
  projects: ProjectResolver
}

/** Where a project's history is kept: a folder in a Drillmaster repository, a private git repository. */
export interface DrillmasterRepositoryPlace {
  url: string
  folder: string
}

export interface ProjectRef {
  key: string
  /** Null for a project kept only on this machine, as in tests. */
  repository: DrillmasterRepositoryPlace | null
}

/** Which project a work folder belongs to. */
export interface ProjectResolver {
  /** Undefined when the folder isn't a Drillmaster project yet. */
  resolve(projectDir: string): ProjectRef | undefined
  /** Makes the folder part of the project kept at `repository`. */
  link(projectDir: string, repository: DrillmasterRepositoryPlace): Promise<ProjectRef>
  /** Why the folder can't be linked, checked before setup pushes anything; undefined when it can. */
  linkProblem(projectDir: string): string | undefined
}
