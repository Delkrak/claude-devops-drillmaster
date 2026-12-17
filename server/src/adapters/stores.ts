import { appendFile, mkdir, open, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { DrillmasterEvent } from '../core/events.js'
import type { EventStore } from '../ports.js'

/** Events from other writers arrive later than they happened: every read is in time order. */
export const inTimeOrder = (events: DrillmasterEvent[]) => events.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))

export class MemoryStore implements EventStore {
  private readonly eventsByProject = new Map<string, DrillmasterEvent[]>()
  private readonly generationByProject = new Map<string, number>()
  readonly readsJson = false

  async append(projectId: string, event: DrillmasterEvent) {
    const events = this.eventsByProject.get(projectId) ?? []
    events.push(structuredClone(event))
    this.eventsByProject.set(projectId, events)
  }

  async read(projectId: string) {
    return inTimeOrder(structuredClone(this.eventsByProject.get(projectId) ?? []))
  }

  async projectIds() {
    return [...this.eventsByProject.keys()]
  }

  async size(projectId: string) {
    return this.eventsByProject.get(projectId)?.length ?? 0
  }

  sizeOf() {
    return 1
  }

  async identity(projectId: string) {
    return String(this.generationByProject.get(projectId) ?? 0)
  }

  async remove(projectId: string, ids: ReadonlySet<string>) {
    const events = this.eventsByProject.get(projectId) ?? []
    const kept = events.filter((event) => !ids.has(event.id))
    if (kept.length === events.length) return
    this.eventsByProject.set(projectId, kept)
    this.generationByProject.set(projectId, (this.generationByProject.get(projectId) ?? 0) + 1)
  }
}

const RENAME_ATTEMPTS = 5
const RENAME_PAUSE_MS = 50

/** The id at the start of a line as Drillmaster writes it, without parsing the whole line. */
const idOfLine = (line: string) => {
  const fast = /^\{"id":"([^"\\]+)"/.exec(line)
  if (fast) return fast[1]
  try {
    const id = (JSON.parse(line) as { id?: unknown }).id
    return typeof id === 'string' ? id : undefined
  } catch {
    return undefined
  }
}

export class JsonlStore implements EventStore {
  private readonly appendQueueByProject = new Map<string, Promise<void>>()
  readonly readsJson = true
  /** For tests: awaited before each write, to hold an append in flight. */
  beforeWrite: (() => Promise<void>) | undefined
  /** For tests: the rename that replaces the log, to make it fail. */
  renameFile: (from: string, to: string) => Promise<void> = rename
  /** For tests: runs once the temp file is written, before the last look for appends. */
  beforeRename: () => Promise<void> = async () => {}

  constructor(private readonly projectsRoot: string) {}

  private eventsFile(projectId: string) {
    return path.join(this.projectsRoot, projectId, 'events.jsonl')
  }

  /** Runs `work` after every append asked for before it, and before every one asked for after. */
  private inQueue(projectId: string, work: () => Promise<void>) {
    const previous = this.appendQueueByProject.get(projectId) ?? Promise.resolve()
    const run = previous.then(work)
    this.appendQueueByProject.set(projectId, run.catch(() => {}))
    return run
  }

  append(projectId: string, event: DrillmasterEvent) {
    return this.inQueue(projectId, async () => {
      await mkdir(path.dirname(this.eventsFile(projectId)), { recursive: true })
      await this.beforeWrite?.()
      await appendFile(this.eventsFile(projectId), JSON.stringify(event) + '\n', 'utf8')
    })
  }

  async read(projectId: string) {
    await this.appendQueueByProject.get(projectId)
    let jsonl: string
    try {
      jsonl = await readFile(this.eventsFile(projectId), 'utf8')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
      throw error
    }
    return inTimeOrder(
      jsonl
        .split('\n')
        .filter((line) => line.trim() !== '')
        .map((line) => JSON.parse(line) as DrillmasterEvent),
    )
  }

  async projectIds() {
    try {
      return await readdir(this.projectsRoot)
    } catch {
      return []
    }
  }

  async size(projectId: string) {
    return (await this.statOf(projectId))?.size ?? 0
  }

  sizeOf(event: DrillmasterEvent) {
    return Buffer.byteLength(JSON.stringify(event) + '\n', 'utf8')
  }

  async identity(projectId: string) {
    return (await this.statOf(projectId))?.id ?? ''
  }

  private async statOf(projectId: string) {
    try {
      // NTFS file ids can pass 2^53: read them as bigints.
      const stats = await stat(this.eventsFile(projectId), { bigint: true })
      return { size: Number(stats.size), id: `${stats.dev}:${stats.ino}` }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
      throw error
    }
  }

  private async bytesOf(file: string, from: number, to: number) {
    const handle = await open(file, 'r')
    try {
      const bytes = Buffer.alloc(to - from)
      let done = 0
      while (done < bytes.length) {
        const { bytesRead } = await handle.read(bytes, done, bytes.length - done, from + done)
        if (bytesRead === 0) break
        done += bytesRead
      }
      return bytes.subarray(0, done)
    } finally {
      await handle.close()
    }
  }

  /**
   * Takes the events out in two steps, so a long log never holds appends up (issue #68): the kept
   * lines are worked out from the file as it is, outside the append queue; in the queue, the lines
   * appended since are added to them, and the file is replaced by a rename. A file another process
   * rewrote meanwhile (another id, or shorter) stops the removal.
   */
  async remove(projectId: string, ids: ReadonlySet<string>) {
    if (ids.size === 0) return
    const file = this.eventsFile(projectId)
    const before = await this.statOf(projectId)
    if (!before) return
    const head = await this.bytesOf(file, 0, before.size)
    // Only whole lines: a line still being appended belongs to the tail.
    const cut = head.lastIndexOf(0x0a) + 1
    const lines = head.subarray(0, cut).toString('utf8').split('\n').filter((line) => line.trim() !== '')
    const kept = lines.filter((line) => !ids.has(idOfLine(line) ?? ''))
    if (kept.length === lines.length) return
    await this.inQueue(projectId, async () => {
      const now = await this.statOf(projectId)
      if (!now || now.id !== before.id || now.size < before.size) return
      const aside = `${file}.tmp`
      await writeFile(aside, Buffer.concat([Buffer.from(kept.map((line) => line + '\n').join(''), 'utf8'), await this.bytesOf(file, cut, now.size)]))
      // Another server may append meanwhile, past this store's queue: what it added goes along,
      // checked again right before the rename.
      let copied = now.size
      await this.beforeRename()
      for (;;) {
        const latest = await this.statOf(projectId)
        if (!latest || latest.id !== before.id || latest.size < copied) {
          await rm(aside, { force: true })
          return
        }
        if (latest.size === copied) break
        await appendFile(aside, await this.bytesOf(file, copied, latest.size))
        copied = latest.size
      }
      for (let attempt = 1; ; attempt++) {
        try {
          await this.renameFile(aside, file)
          return
        } catch (error) {
          const code = (error as NodeJS.ErrnoException).code
          if (attempt >= RENAME_ATTEMPTS || (code !== 'EPERM' && code !== 'EBUSY' && code !== 'EACCES')) {
            await rm(aside, { force: true })
            throw error
          }
          await new Promise((resolve) => setTimeout(resolve, RENAME_PAUSE_MS * attempt))
        }
      }
    })
  }
}
