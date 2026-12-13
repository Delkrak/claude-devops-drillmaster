import path from 'node:path'
import type { ClaimHandle, ClaimPorts, FileRead } from '../src/daemon/claim.js'
import type { DaemonInfo } from '../src/projectLocator.js'

/**
 * A filesystem in memory and a scheduler for claims of daemon.json: every ClaimPorts call of a
 * claimer waits until the scheduler lets that claimer go, so a test runs the claims in an order it
 * chooses. The filesystem keeps files apart from their names, as link and rename do: a handle
 * writes to its file wherever its name went, and a freed file number may be given to the next file.
 */

const fsError = (code: string, call: string, file: string) => Object.assign(new Error(`${code}: ${call} ${file}`), { code })

interface Inode {
  ino: number
  content: string
  mtimeMs: number
  handles: number
}

export interface FakeFsOptions {
  /** A filesystem without hard links (FAT): link fails with EPERM. */
  noLinks?: boolean
  /** How many times the next calls of a kind fail with EPERM first, as Windows may for a moment. */
  transientEperm?: Partial<Record<'rename' | 'link' | 'unlink', number>>
}

export class FakeFs {
  readonly names = new Map<string, Inode>()
  private nextIno = 1
  private readonly freed: number[] = []
  clockMs = 1_000_000

  constructor(readonly options: FakeFsOptions = {}) {}

  private newInode(content: string): Inode {
    // Linux gives a deleted file's number to the next file.
    return { ino: this.freed.pop() ?? this.nextIno++, content, mtimeMs: this.clockMs, handles: 0 }
  }

  private release(inode: Inode) {
    if (inode.handles === 0 && ![...this.names.values()].includes(inode)) this.freed.push(inode.ino)
  }

  private transient(kind: 'rename' | 'link' | 'unlink', file: string) {
    const left = this.options.transientEperm?.[kind] ?? 0
    if (left > 0) {
      this.options.transientEperm![kind] = left - 1
      throw fsError('EPERM', kind, file)
    }
  }

  put(file: string, content: string, ageMs = 0) {
    const inode = this.newInode(content)
    inode.mtimeMs = this.clockMs - ageMs
    this.names.set(file, inode)
  }

  content(file: string) {
    return this.names.get(file)?.content
  }

  openExclusive(file: string): Inode {
    if (this.names.has(file)) throw fsError('EEXIST', 'open', file)
    const inode = this.newInode('')
    inode.handles++
    this.names.set(file, inode)
    return inode
  }

  writeHandle(inode: Inode, content: string) {
    inode.content = content
    inode.mtimeMs = this.clockMs
  }

  closeHandle(inode: Inode) {
    inode.handles--
    this.release(inode)
  }

  truncateOrCreate(file: string) {
    const existing = this.names.get(file)
    if (existing) {
      existing.content = ''
      existing.mtimeMs = this.clockMs
      return existing
    }
    const inode = this.newInode('')
    this.names.set(file, inode)
    return inode
  }

  link(existing: string, newPath: string) {
    this.transient('link', newPath)
    if (this.options.noLinks) throw fsError('EPERM', 'link', newPath)
    const inode = this.names.get(existing)
    if (!inode) throw fsError('ENOENT', 'link', existing)
    if (this.names.has(newPath)) throw fsError('EEXIST', 'link', newPath)
    this.names.set(newPath, inode)
  }

  rename(from: string, to: string) {
    this.transient('rename', from)
    const inode = this.names.get(from)
    if (!inode) throw fsError('ENOENT', 'rename', from)
    const replaced = this.names.get(to)
    this.names.delete(from)
    this.names.set(to, inode)
    if (replaced && replaced !== inode) this.release(replaced)
  }

  unlink(file: string) {
    this.transient('unlink', file)
    const inode = this.names.get(file)
    if (!inode) throw fsError('ENOENT', 'unlink', file)
    this.names.delete(file)
    this.release(inode)
  }

  read(file: string): FileRead | undefined {
    const inode = this.names.get(file)
    if (!inode) return undefined
    return {
      identity: { ino: BigInt(inode.ino), size: BigInt(Buffer.byteLength(inode.content)), mtimeNs: BigInt(inode.mtimeMs) * 1_000_000n },
      content: inode.content,
    }
  }

  list(dir: string) {
    return [...this.names.keys()].filter((name) => path.dirname(name) === dir).map((name) => path.basename(name))
  }
}

/** Lets one claimer at a time take its next step; free running when no schedule is set. */
export class Scheduler {
  private readonly waiting = new Map<number, () => void>()
  free = false

  step(claimer: number): Promise<void> {
    if (this.free) return Promise.resolve()
    return new Promise((resolve) => this.waiting.set(claimer, resolve))
  }

  runnable() {
    return [...this.waiting.keys()].sort((a, b) => a - b)
  }

  go(claimer: number) {
    const resume = this.waiting.get(claimer)!
    this.waiting.delete(claimer)
    resume()
  }
}

/** Waits until every claimer either waits for its next step or is done: nothing else runs here. */
const settle = async () => {
  for (let i = 0; i < 3; i++) await new Promise((resolve) => setImmediate(resolve))
}

export interface World {
  fs: FakeFs
  scheduler: Scheduler
  /** The pids that run: claimers until they exit, and any other process a test names. */
  alive: Set<number>
  /** Pids that run but don't answer as the project's server, for a number of asks. */
  silentFor: Map<number, number>
  portsOf(claimer: number, pid: number): ClaimPorts
}

export function makeWorld(fsOptions: FakeFsOptions = {}): World {
  const fs = new FakeFs(fsOptions)
  const scheduler = new Scheduler()
  const alive = new Set<number>()
  const silentFor = new Map<number, number>()
  const portsOf = (claimer: number, _pid: number): ClaimPorts => {
    const step = async <T>(call: () => T) => {
      await scheduler.step(claimer)
      return call()
    }
    return {
      openExclusive: (file) => step(() => fs.openExclusive(file) as ClaimHandle),
      writeHandle: (handle, content) => step(() => fs.writeHandle(handle as Inode, content)),
      closeHandle: (handle) => step(() => fs.closeHandle(handle as Inode)),
      // Opening with O_TRUNC and writing are two calls: between them the file is empty.
      writeFile: async (file, content) => {
        const inode = await step(() => fs.truncateOrCreate(file))
        await step(() => fs.writeHandle(inode, content))
      },
      link: (existing, newPath) => step(() => fs.link(existing, newPath)),
      rename: (from, to) => step(() => fs.rename(from, to)),
      unlink: (file) => step(() => fs.unlink(file)),
      read: (file) => step(() => fs.read(file)),
      list: (dir) => step(() => fs.list(dir)),
      answers: (info: DaemonInfo) =>
        step(() => {
          const silent = silentFor.get(info.pid) ?? 0
          if (silent > 0) {
            silentFor.set(info.pid, silent - 1)
            return false
          }
          return alive.has(info.pid)
        }),
      isProcess: (pid) => step(() => alive.has(pid)),
      now: () => fs.clockMs,
      sleep: (ms) =>
        step(() => {
          fs.clockMs += ms
        }),
    }
  }
  return { fs, scheduler, alive, silentFor, portsOf }
}

/**
 * Runs the programs (one per claimer) in the order the choices give, then by default: the claimer
 * that ran last goes on while it can. Returns each decision taken, to explore the others.
 */
async function runSchedule(world: World, programs: Array<() => Promise<void>>, prefix: number[]) {
  const decisions: Array<{ options: number[]; chosen: number; previous: number | undefined }> = []
  const done = programs.map((program) => program())
  let failure: unknown
  void Promise.all(done).catch((error) => (failure = error))
  let previous: number | undefined
  for (;;) {
    await settle()
    if (failure) throw failure
    const options = world.scheduler.runnable()
    if (options.length === 0) break
    const index = decisions.length
    const chosen = index < prefix.length ? prefix[index]! : previous !== undefined && options.includes(previous) ? previous : options[0]!
    if (!options.includes(chosen)) throw new Error(`schedule ${prefix.join(',')} chose ${chosen} at ${index}, which can't run`)
    decisions.push({ options, chosen, previous })
    previous = chosen
    world.scheduler.go(chosen)
  }
  await Promise.all(done)
  return decisions
}

const switchCost = (option: number, options: number[], previous: number | undefined) => (previous !== undefined && option !== previous && options.includes(previous) ? 1 : 0)

/**
 * Every schedule with at most `maxSwitches` switches away from a claimer that could go on (bounded
 * preemption). `setup` makes a fresh world and its programs; `check` judges the end of each run.
 * Returns how many schedules ran.
 */
export async function everySchedule(maxSwitches: number, setup: () => { world: World; programs: Array<() => Promise<void>> }, check: (world: World, schedule: number[]) => void | Promise<void>, limit = 200_000) {
  const toRun: number[][] = [[]]
  let runs = 0
  while (toRun.length > 0) {
    const prefix = toRun.pop()!
    const { world, programs } = setup()
    const decisions = await runSchedule(world, programs, prefix)
    const schedule = decisions.map((decision) => decision.chosen)
    await check(world, schedule)
    if (++runs > limit) throw new Error(`more than ${limit} schedules`)
    let switches = 0
    for (let i = 0; i < decisions.length; i++) {
      const { options, chosen, previous } = decisions[i]!
      if (i >= prefix.length) {
        for (const option of options) {
          if (option !== chosen && switches + switchCost(option, options, previous) <= maxSwitches) toRun.push([...schedule.slice(0, i), option])
        }
      }
      switches += switchCost(chosen, options, previous)
    }
  }
  return runs
}
