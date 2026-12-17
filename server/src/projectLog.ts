import { isDeepStrictEqual } from 'node:util'
import type { KeyedEvent, RepositoryRead } from './adapters/repositoryPublisher.js'
import { APPENDED, compareKeyed, keyOfNew, type OrderKey } from './core/eventOrder.js'
import type { DrillmasterEvent } from './core/events.js'
import { migrateEvent } from './core/feedback.js'
import { applyEvent, foldState, isStagingEvent, registerFold, replay, withTrace, type ProjectState } from './core/state.js'
import type { EventStore } from './ports.js'

/** How many times a project's whole log was read from its store, for the tests that guard against a read per call. */
export const readCounter = { full: 0 }

/** The project's events and the state folded from them, at one moment. Neither ever changes. */
export interface LogSnapshot {
  events: readonly DrillmasterEvent[]
  state: ProjectState
  /** One more for every change of the events. */
  version: number
}

/** An event as a read of a JSONL log gives it: no undefined properties, nothing shared with the caller. */
const jsonForm = (event: DrillmasterEvent): DrillmasterEvent => JSON.parse(JSON.stringify(event))

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value)
    for (const inner of Object.values(value)) deepFreeze(inner)
  }
  return value
}

/** How `read` orders events (stores.ts `inTimeOrder`): by `at`, a tie kept in the order of the file. */
const isBeforeInFile = (a: DrillmasterEvent, b: DrillmasterEvent) => a.at < b.at

/**
 * Where a project kept in a Drillmaster repository has its events besides the buffer (issue #68):
 * the repository as the local clone has it. `read` throws when it can't read all of it; `clone`
 * clones first when there is no clone yet.
 */
export interface LogSource {
  writer: string
  read(options: { clone: boolean }): Promise<RepositoryRead>
}

/** The log of a project kept in a Drillmaster repository holds what it couldn't read: it stores nothing. */
export class LogNotLoaded extends Error {}

/**
 * One project's events and folded state, kept in memory (issue #59). The log is read from the store
 * once; each event appended through it is placed where a read would put it, and applied to the state
 * on its own when it is the last one of the fold's order. Every change makes a new events array and,
 * when asked for, a new state: a snapshot a caller holds never changes.
 *
 * Every operation runs on one queue, so a size check never sees one of this log's own appends half
 * done. Writes it didn't make (another server, a test) change the store's size: the log is then
 * read again in full.
 *
 * `check`: every snapshot is compared with a fresh read and fold, and events and states are frozen,
 * so a caller that changes one throws. For the tests.
 */
export class ProjectLog {
  private held: readonly DrillmasterEvent[] = []
  private ids = new Set<string>()
  /** The ids a staging event names as its base: such an event, arriving, changes the order before it. */
  private bases = new Set<string>()
  private folded: { events: readonly DrillmasterEvent[]; state: ProjectState } | undefined
  /** The events after `folded.events`, each last in the fold's order when it came. */
  private tail: DrillmasterEvent[] = []
  private needsFullFold = true
  /** The store's size when this log last knew it to hold exactly `events`. */
  private recordedSize = 0
  private stale = true
  private version = 0
  private pages = new Map<string, { version: number; value: unknown }>()
  private queue: Promise<unknown> = Promise.resolve()
  /** The store's file id when this log last knew it to hold exactly `events` (issue #68). */
  private recordedIdentity = ''
  /** Where each event sits in the repository, or would once pushed: what orders ties (issue #68). */
  private readonly keys = new Map<string, OrderKey>()
  private nextLine = APPENDED
  /** The events read from the repository, by load or import: with the buffer, all of memory. */
  private readonly fromRepository = new Map<string, DrillmasterEvent>()
  private loadState: 'never' | 'loading' | 'cloning' | 'failed' | 'loaded'
  private loading: Promise<void> | undefined
  private problem: string | undefined

  /**
   * `source`: the repository of a project kept in one (issue #68). Its log holds the repository's
   * events and the buffer's, the store; it stores nothing before both are read, and never takes an
   * event out of memory. Without one, the store is the whole log, as before.
   */
  constructor(
    private readonly store: EventStore,
    readonly projectId: string,
    private readonly check = false,
    private readonly source?: LogSource,
  ) {
    this.loadState = source ? 'never' : 'loaded'
  }

  /** Whether the log holds the whole project: always without a source; with one, once a load succeeded. */
  get loaded() {
    return this.loadState === 'loaded'
  }

  /** Why the last load failed, while the log isn't loaded. */
  get loadProblem() {
    return this.loaded ? undefined : this.problem
  }

  private isBefore(a: DrillmasterEvent, b: DrillmasterEvent) {
    if (!this.source) return isBeforeInFile(a, b)
    return compareKeyed(a, this.keyOf(a), b, this.keyOf(b)) < 0
  }

  private keyOf(event: DrillmasterEvent) {
    let key = this.keys.get(event.id)
    if (!key) {
      key = keyOfNew(event, this.source?.writer ?? '', this.nextLine++)
      this.keys.set(event.id, key)
    }
    return key
  }

  private sortedByKey(events: DrillmasterEvent[]) {
    return events.sort((a, b) => compareKeyed(a, this.keyOf(a), b, this.keyOf(b)))
  }

  /** Before the first use, the first load; while a load reads the clone, waits for it, but never for a clone made over the network. */
  private async ready() {
    if (this.loadState === 'never') this.startLoad('first')
    if (this.loadState === 'loading') await this.loading
  }

  /**
   * Reads the repository again, after a failed load: tried once more at once, and with `clone`, that
   * second try clones first. While it clones, the log counts as not loaded. Resolves once it is done.
   */
  retryLoad({ clone }: { clone: boolean }): Promise<void> {
    if (!this.source || this.loaded) return Promise.resolve()
    if (this.loading) return this.loading
    this.startLoad(clone ? 'retry with clone' : 'retry')
    return this.loading ?? Promise.resolve()
  }

  private startLoad(mode: 'first' | 'retry' | 'retry with clone') {
    const run: Promise<void> = this.load(mode).finally(() => {
      if (this.loading === run) this.loading = undefined
    })
    this.loading = run
  }

  /**
   * Reads the repository and the buffer; a failed read is tried once more at once. The first load
   * clones a project that has no clone yet (the hook shim normally has); a retry with clone counts
   * as not loaded while it runs, so no hook waits for the network.
   */
  private async load(mode: 'first' | 'retry' | 'retry with clone') {
    this.loadState = 'loading'
    const clone = mode !== 'retry'
    const attempt = async (withClone: boolean): Promise<{ read?: RepositoryRead; problem?: string }> => {
      try {
        const read = await this.source!.read({ clone: withClone })
        if (read.ownWaitingFor.length) {
          return { read, problem: `this machine's own events in the Drillmaster repository name ${read.ownWaitingFor.join(', ')}, which main doesn't have` }
        }
        return { read }
      } catch (error) {
        return { problem: error instanceof Error ? error.message : String(error) }
      }
    }
    let outcome = await attempt(mode === 'first')
    if (outcome.problem) {
      if (mode === 'retry with clone') this.loadState = 'cloning'
      outcome = await attempt(clone)
    }
    await this.inQueue(async () => {
      if (outcome.read) this.mergeFromRepository(outcome.read.events)
      this.stale = true
      await this.sync()
      this.problem = outcome.problem
      this.loadState = outcome.problem ? 'failed' : 'loaded'
    })
  }

  /** Adds the repository's events memory lacks, ordered by where they sit there. */
  private mergeFromRepository(read: readonly KeyedEvent[]) {
    const added: DrillmasterEvent[] = []
    const heldById = new Map(this.held.map((one) => [one.id, one]))
    for (const { event, key } of read) {
      if (this.fromRepository.has(event.id)) continue
      this.keys.set(event.id, key)
      const held = heldById.get(event.id)
      if (held) {
        this.fromRepository.set(event.id, held)
        continue
      }
      const entered = this.entering(event)
      this.fromRepository.set(event.id, entered)
      this.ids.add(event.id)
      heldById.set(event.id, entered)
      added.push(entered)
    }
    this.rebuild([...this.held, ...added])
  }

  /** Memory as these events, all ordered again and folded in full. */
  private rebuild(events: DrillmasterEvent[]) {
    const ordered = this.sortedByKey(events)
    this.ids = new Set(ordered.map((event) => event.id))
    this.bases = new Set(ordered.flatMap((event) => (isStagingEvent(event) && event.base ? [event.base] : [])))
    this.folded = undefined
    this.tail = []
    this.needsFullFold = true
    this.setEvents(ordered)
  }

  /**
   * Takes events the remote has out of the buffer (issue #68). Memory doesn't change; the buffer's
   * new size and id are taken in at the next look.
   */
  async trim(ids: ReadonlySet<string>) {
    // They are the repository's before they leave the buffer, so no read in between misses them.
    await this.inQueue(async () => {
      for (const event of this.held) if (ids.has(event.id)) this.fromRepository.set(event.id, event)
    })
    await this.store.remove(this.projectId, ids)
    await this.inQueue(() => this.sync())
  }

  /** The events of the buffer: for a check before a trim. */
  bufferEvents() {
    return this.store.read(this.projectId)
  }

  private inQueue<T>(work: () => Promise<T>): Promise<T> {
    const run = this.queue.then(work)
    this.queue = run.catch(() => {})
    return run
  }

  async snapshot(): Promise<LogSnapshot> {
    await this.ready()
    return this.inQueue(async () => {
      await this.sync()
      const snapshot = this.current()
      if (this.check) await this.compareWithStore(snapshot)
      return snapshot
    })
  }

  async events() {
    return (await this.snapshot()).events
  }

  async state() {
    return (await this.snapshot()).state
  }

  /** Stores an event and takes it in. A write that fails leaves the log to be read again. */
  async append(event: DrillmasterEvent): Promise<void> {
    await this.ready()
    return this.inQueue(async () => {
      if (!this.loaded) throw new LogNotLoaded(this.notLoadedMessage())
      // A write by another since the last look shows in the size before this append (appendOne).
      if (this.stale) await this.sync()
      await this.appendOne(event)
    })
  }

  /** Why the log stores nothing now. */
  notLoadedMessage() {
    return `Drillmaster can't read this project's clone of its Drillmaster repository${this.problem ? ` (${this.problem})` : ''}, so it stores nothing until it can. Start a new Claude Code session to try again; if that doesn't help, see the Drillmaster README ("The Drillmaster repository").`
  }

  /**
   * Takes in the events of `imported` the log doesn't have yet; returns them. With a source they
   * go to memory only, never to the buffer (issue #68); without one, they are stored, in time order.
   */
  async importEvents(imported: readonly DrillmasterEvent[] | readonly KeyedEvent[]): Promise<DrillmasterEvent[]> {
    await this.ready()
    const keyed: KeyedEvent[] = imported.map((one) => ('key' in one && 'event' in one ? (one as KeyedEvent) : { event: one as DrillmasterEvent, key: undefined as unknown as OrderKey }))
    if (this.source) {
      return this.inQueue(async () => {
        await this.sync()
        const unseen = [...new Map(keyed.filter(({ event }) => !this.ids.has(event.id)).map((one) => [one.event.id, one])).values()]
        const knownHere = keyed.filter(({ event }) => this.ids.has(event.id) && !this.fromRepository.has(event.id))
        if (knownHere.length) {
          const byId = new Map(this.held.map((one) => [one.id, one]))
          for (const { event } of knownHere) this.fromRepository.set(event.id, byId.get(event.id)!)
        }
        if (unseen.length === 0) return []
        const entered = unseen.map(({ event, key }) => {
          const one = this.entering(event)
          if (key) this.keys.set(one.id, key)
          this.fromRepository.set(one.id, one)
          return one
        })
        for (const event of this.sortedByKey([...entered])) this.take(event)
        return entered
      })
    }
    const events = keyed.map(({ event }) => event)
    return this.inQueue(async () => {
      await this.sync()
      const unseen = [...new Map(events.filter((event) => !this.ids.has(event.id)).map((event) => [event.id, event])).values()]
      unseen.sort((a, b) => (isBeforeInFile(a, b) ? -1 : isBeforeInFile(b, a) ? 1 : 0))
      for (const event of unseen) if (!this.ids.has(event.id)) await this.appendOne(event)
      return unseen
    })
  }

  /** A page made from a snapshot, made again only when the events changed. */
  async page<T>(key: string, make: (snapshot: LogSnapshot) => T): Promise<T> {
    // snapshot() waits for the first load.
    const snapshot = await this.snapshot()
    const cached = this.pages.get(key)
    if (cached && cached.version === snapshot.version) return cached.value as T
    const value = make(snapshot)
    if (snapshot.version === this.version) this.pages.set(key, { version: snapshot.version, value })
    return value
  }

  private async appendOne(event: DrillmasterEvent) {
    try {
      const before = await this.store.size(this.projectId)
      const identity = await this.store.identity(this.projectId)
      await this.store.append(this.projectId, event)
      const after = await this.store.size(this.projectId)
      const identityAfter = await this.store.identity(this.projectId)
      // A first append makes the file: its id is new then.
      const sameFile = identity === this.recordedIdentity || (before === 0 && this.recordedSize === 0)
      if (before === this.recordedSize && sameFile && after - before === this.store.sizeOf(event)) {
        this.recordedSize = after
        this.recordedIdentity = identityAfter
        this.take(this.entering(event))
        return
      }
    } catch (error) {
      this.stale = true
      throw error
    }
    // Another writer appended since this log last looked: read it all again, this event included.
    this.stale = true
    await this.sync()
  }

  private entering(event: DrillmasterEvent) {
    const entered = migrateEvent(jsonForm(event))
    return this.check ? deepFreeze(entered) : entered
  }

  /** Places an event where a read would put it. */
  private take(event: DrillmasterEvent) {
    if (this.source) this.keyOf(event)
    const events = this.held
    const last = events.at(-1)
    let next: DrillmasterEvent[]
    if (!last || !this.isBefore(event, last)) {
      next = [...events, event]
      // Last in time, and nothing waits for it as a base: it is last in the fold's order too.
      if (this.bases.has(event.id)) this.needsFullFold = true
      else this.tail.push(event)
    } else {
      let index = events.length
      while (index > 0 && this.isBefore(event, events[index - 1]!)) index--
      next = [...events.slice(0, index), event, ...events.slice(index)]
      this.needsFullFold = true
    }
    this.ids.add(event.id)
    if (isStagingEvent(event) && event.base) this.bases.add(event.base)
    this.setEvents(next)
  }

  private setEvents(events: DrillmasterEvent[]) {
    this.held = this.check ? Object.freeze(events) : events
    this.version++
    this.pages.clear()
  }

  /**
   * Reads the log again when the store holds what this log didn't write. Without a source the
   * store is the whole log, and memory becomes what it holds. With one, the store is the buffer:
   * what it holds that memory lacks is added, and nothing leaves memory (issue #68).
   */
  private async sync() {
    if (!this.stale && (await this.store.size(this.projectId)) === this.recordedSize && (await this.store.identity(this.projectId)) === this.recordedIdentity) return
    // A size that moves during the read means a writer was at work: read again, a few times at most.
    for (let attempt = 1; ; attempt++) {
      const before = await this.store.size(this.projectId)
      const identity = await this.store.identity(this.projectId)
      const read = await this.store.read(this.projectId)
      const after = await this.store.size(this.projectId)
      if (before !== after && attempt < 3) continue
      readCounter.full++
      const entered = (event: DrillmasterEvent) => {
        const one = migrateEvent(this.store.readsJson ? event : jsonForm(event))
        return this.check ? deepFreeze(one) : one
      }
      this.recordedSize = after
      this.recordedIdentity = identity
      this.stale = before !== after
      if (this.source) {
        const added = read.filter((event) => !this.ids.has(event.id)).map(entered)
        if (added.length) {
          for (const event of added) this.keyOf(event)
          this.rebuild([...this.held, ...added])
        }
        return
      }
      const events = read.map(entered)
      this.ids = new Set(events.map((event) => event.id))
      this.bases = new Set(events.flatMap((event) => (isStagingEvent(event) && event.base ? [event.base] : [])))
      this.folded = undefined
      this.tail = []
      this.needsFullFold = true
      this.setEvents(events)
      return
    }
  }

  /** The snapshot of the current events: their state is applied from the last one, or folded in full. */
  private current(): LogSnapshot {
    const events = this.held
    if (this.folded?.events !== events) {
      let state: ProjectState
      if (this.needsFullFold || !this.folded) state = foldState(events)
      else if (this.tail.every((event) => event.type === 'work_trace')) {
        // Traces only: a new state sharing what they don't change.
        state = this.folded.state
        for (const event of this.tail) if (event.type === 'work_trace') state = withTrace(state, event)
      } else {
        state = structuredClone(this.folded.state)
        for (const event of this.tail) applyEvent(state, event)
      }
      if (this.check) deepFreeze(state)
      registerFold(events, state)
      this.folded = { events, state }
      this.tail = []
      this.needsFullFold = false
    }
    return { events, state: this.folded.state, version: this.version }
  }

  private async compareWithStore(snapshot: LogSnapshot) {
    const buffer = (await this.store.read(this.projectId)).map((event) => migrateEvent(jsonForm(event)))
    // With a source, memory is the repository's events, loaded and imported, plus the buffer's;
    // an event in both is the repository's copy.
    const fresh = this.source ? this.sortedByKey([...new Map([...buffer, ...this.fromRepository.values()].map((event) => [event.id, event])).values()]) : buffer
    const difference = firstDifference(snapshot, fresh)
    if (difference) throw new Error(`Drillmaster's in-memory log of project ${this.projectId} differs from its store: ${difference}`)
  }
}

function firstDifference(snapshot: LogSnapshot, fresh: DrillmasterEvent[]): string | undefined {
  if (snapshot.events.length !== fresh.length) return `${snapshot.events.length} events in memory, ${fresh.length} in the store`
  const index = snapshot.events.findIndex((event, i) => !isDeepStrictEqual(event, fresh[i]))
  if (index >= 0) return `event ${index}: ${JSON.stringify(snapshot.events[index])} in memory, ${JSON.stringify(fresh[index])} in the store`
  return stateDifference(snapshot.state, replay(fresh))
}

/** The first field where two folded states differ, in words; undefined when they are equal. */
export function stateDifference(held: ProjectState, state: ProjectState): string | undefined {
  const snapshot = { state: held }
  if (isDeepStrictEqual(snapshot.state, state)) return undefined
  const field = (Object.keys(state) as (keyof ProjectState)[]).find((key) => !isDeepStrictEqual(snapshot.state[key], state[key]))
  if (field === 'workItems') {
    const item = Object.keys({ ...state.workItems, ...snapshot.state.workItems }).find((id) => !isDeepStrictEqual(snapshot.state.workItems[id], state.workItems[id]))
    return `state.workItems.${item}: ${JSON.stringify(snapshot.state.workItems[item!])} in memory, ${JSON.stringify(state.workItems[item!])} folded afresh`
  }
  return `state.${String(field)}: ${JSON.stringify(field && snapshot.state[field])} in memory, ${JSON.stringify(field && state[field])} folded afresh`
}
