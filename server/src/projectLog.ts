import { isDeepStrictEqual } from 'node:util'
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
const isBefore = (a: DrillmasterEvent, b: DrillmasterEvent) => a.at < b.at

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

  constructor(
    private readonly store: EventStore,
    readonly projectId: string,
    private readonly check = false,
  ) {}

  private inQueue<T>(work: () => Promise<T>): Promise<T> {
    const run = this.queue.then(work)
    this.queue = run.catch(() => {})
    return run
  }

  snapshot(): Promise<LogSnapshot> {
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
  append(event: DrillmasterEvent): Promise<void> {
    return this.inQueue(async () => {
      // A write by another since the last look shows in the size before this append (appendOne).
      if (this.stale) await this.sync()
      await this.appendOne(event)
    })
  }

  /** Stores the events of `imported` the log doesn't have yet, in time order; returns them. */
  importEvents(imported: readonly DrillmasterEvent[]): Promise<DrillmasterEvent[]> {
    return this.inQueue(async () => {
      await this.sync()
      const unseen = [...new Map(imported.filter((event) => !this.ids.has(event.id)).map((event) => [event.id, event])).values()]
      unseen.sort((a, b) => (isBefore(a, b) ? -1 : isBefore(b, a) ? 1 : 0))
      for (const event of unseen) if (!this.ids.has(event.id)) await this.appendOne(event)
      return unseen
    })
  }

  /** A page made from a snapshot, made again only when the events changed. */
  async page<T>(key: string, make: (snapshot: LogSnapshot) => T): Promise<T> {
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
      await this.store.append(this.projectId, event)
      const after = await this.store.size(this.projectId)
      if (before === this.recordedSize && after - before === this.store.sizeOf(event)) {
        this.recordedSize = after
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
    const events = this.held
    const last = events.at(-1)
    let next: DrillmasterEvent[]
    if (!last || !isBefore(event, last)) {
      next = [...events, event]
      // Last in time, and nothing waits for it as a base: it is last in the fold's order too.
      if (this.bases.has(event.id)) this.needsFullFold = true
      else this.tail.push(event)
    } else {
      let index = events.length
      while (index > 0 && isBefore(event, events[index - 1]!)) index--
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

  /** Reads the log again when the store holds what this log didn't write. */
  private async sync() {
    if (!this.stale && (await this.store.size(this.projectId)) === this.recordedSize) return
    // A size that moves during the read means a writer was at work: read again, a few times at most.
    for (let attempt = 1; ; attempt++) {
      const before = await this.store.size(this.projectId)
      const read = await this.store.read(this.projectId)
      const after = await this.store.size(this.projectId)
      if (before !== after && attempt < 3) continue
      readCounter.full++
      const events = read.map((event) => {
        const entered = migrateEvent(this.store.readsJson ? event : jsonForm(event))
        return this.check ? deepFreeze(entered) : entered
      })
      this.ids = new Set(events.map((event) => event.id))
      this.bases = new Set(events.flatMap((event) => (isStagingEvent(event) && event.base ? [event.base] : [])))
      this.folded = undefined
      this.tail = []
      this.needsFullFold = true
      this.recordedSize = after
      this.stale = before !== after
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
    const fresh = (await this.store.read(this.projectId)).map((event) => migrateEvent(jsonForm(event)))
    const difference = firstDifference(snapshot, fresh)
    if (difference) throw new Error(`Drillmaster's in-memory log of project ${this.projectId} differs from its store: ${difference}`)
  }
}

function firstDifference(snapshot: LogSnapshot, fresh: DrillmasterEvent[]): string | undefined {
  if (snapshot.events.length !== fresh.length) return `${snapshot.events.length} events in memory, ${fresh.length} in the store`
  const index = snapshot.events.findIndex((event, i) => !isDeepStrictEqual(event, fresh[i]))
  if (index >= 0) return `event ${index}: ${JSON.stringify(snapshot.events[index])} in memory, ${JSON.stringify(fresh[index])} in the store`
  const state = replay(fresh)
  if (isDeepStrictEqual(snapshot.state, state)) return undefined
  const field = (Object.keys(state) as (keyof ProjectState)[]).find((key) => !isDeepStrictEqual(snapshot.state[key], state[key]))
  if (field === 'workItems') {
    const item = Object.keys({ ...state.workItems, ...snapshot.state.workItems }).find((id) => !isDeepStrictEqual(snapshot.state.workItems[id], state.workItems[id]))
    return `state.workItems.${item}: ${JSON.stringify(snapshot.state.workItems[item!])} in memory, ${JSON.stringify(state.workItems[item!])} folded afresh`
  }
  return `state.${String(field)}: ${JSON.stringify(field && snapshot.state[field])} in memory, ${JSON.stringify(field && state[field])} folded afresh`
}
