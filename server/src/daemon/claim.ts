import path from 'node:path'
import type { DaemonInfo } from '../projectLocator.js'

/**
 * Claiming a project's daemon.json: only one server announces itself per project. Every filesystem
 * call, the checks on other servers, the clock and the waits go through ClaimPorts, so a test can
 * run two or three claims step by step in every order.
 */

/** What tells two files apart: a new file never has all three of an earlier one. */
export interface FileIdentity {
  ino: bigint
  size: bigint
  mtimeNs: bigint
}

export interface FileRead {
  identity: FileIdentity
  content: string
}

export interface ClaimPorts {
  /** Creates the file empty, failing with EEXIST when it exists; the handle writes to that file. */
  openExclusive(file: string): Promise<ClaimHandle>
  writeHandle(handle: ClaimHandle, content: string): Promise<void>
  closeHandle(handle: ClaimHandle): Promise<void>
  writeFile(file: string, content: string): Promise<void>
  link(existing: string, newPath: string): Promise<void>
  rename(from: string, to: string): Promise<void>
  unlink(file: string): Promise<void>
  /** The file's content and identity, read through one handle; undefined when there is none. */
  read(file: string): Promise<FileRead | undefined>
  /** The names in a folder. */
  list(dir: string): Promise<string[]>
  /** Whether the server a daemon.json names answers as this project's server, with that pid. */
  answers(info: DaemonInfo): Promise<boolean>
  /** Whether a process with this pid runs. */
  isProcess(pid: number): Promise<boolean>
  now(): number
  sleep(ms: number): Promise<void>
}

export type ClaimHandle = unknown

export type ClaimOutcome = 'won' | 'lost' | { failed: string }

export interface ClaimOptions {
  /** How long an empty or unparseable daemon.json is waited on: an earlier build may be writing it. */
  emptyWaitMs: number
  emptyPollMs: number
  /** How long a server whose process runs but doesn't answer is asked again before it counts as dead. */
  busyWaitMs: number
  busyPollMs: number
  /** Rounds of link, read and decide before a claim gives up. */
  maxRounds: number
  /** Tries of a rename, link or unlink that Windows refuses for a moment (EBUSY, EACCES, EPERM). */
  transientTries: number
  transientDelayMs: number
  /** How old a leftover .tmp, .stale or .probe of a process that is gone must be to be removed. */
  leftoverAgeMs: number
  /** What happened, for tests. */
  note?: (event: string) => void
}

export const CLAIM_OPTIONS: ClaimOptions = {
  emptyWaitMs: 2_000,
  emptyPollMs: 50,
  busyWaitMs: 5_000,
  busyPollMs: 500,
  maxRounds: 10,
  transientTries: 5,
  transientDelayMs: 50,
  leftoverAgeMs: 60_000,
}

const parseInfo = (content: string): DaemonInfo | undefined => {
  try {
    const info = JSON.parse(content) as DaemonInfo
    return typeof info?.pid === 'number' ? info : undefined
  } catch {
    return undefined
  }
}

const codeOf = (error: unknown) => (error as NodeJS.ErrnoException | undefined)?.code
/** What Windows answers for a moment while another program (an antivirus, the indexer) holds a file. */
const TRANSIENT = new Set(['EBUSY', 'EACCES', 'EPERM'])

const sameFile = (a: FileRead, b: FileRead) =>
  a.content === b.content && a.identity.ino === b.identity.ino && a.identity.size === b.identity.size && a.identity.mtimeNs === b.identity.mtimeNs

/** A file of this process's own beside daemon.json: daemon.json.<pid>.tmp, .stale, .probe or .probe-link. */
const ownFile = (infoFile: string, pid: number, kind: 'tmp' | 'stale' | 'probe' | 'probe-link') => `${infoFile}.${pid}.${kind}`

class Claim {
  private readonly note: (event: string) => void

  constructor(
    private readonly infoFile: string,
    private readonly pid: number,
    private readonly ports: ClaimPorts,
    private readonly options: ClaimOptions,
  ) {
    this.note = options.note ?? (() => {})
  }

  async retrying<T>(call: () => Promise<T>): Promise<T> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await call()
      } catch (error) {
        if (!TRANSIENT.has(codeOf(error) ?? '') || attempt >= this.options.transientTries) throw error
        await this.ports.sleep(this.options.transientDelayMs)
      }
    }
  }

  async remove(file: string) {
    try {
      await this.retrying(() => this.ports.unlink(file))
    } catch (error) {
      if (codeOf(error) !== 'ENOENT') throw error
    }
  }

  /** Creates the file with this content, failing with EEXIST when it exists: by a link, or where links don't work, by create-then-write. */
  async place(from: string | undefined, content: string) {
    if (from !== undefined) return this.retrying(() => this.ports.link(from, this.infoFile))
    const handle = await this.retrying(() => this.ports.openExclusive(this.infoFile))
    try {
      await this.ports.writeHandle(handle, content)
    } finally {
      await this.ports.closeHandle(handle)
    }
  }

  /**
   * Whether hard links work in this folder (not on FAT, exFAT, some network or synced folders). Their
   * errors there can't be told from a moment's refusal on Windows, so a probe decides, not the claim.
   */
  async linksWork() {
    const probe = ownFile(this.infoFile, this.pid, 'probe')
    const probeLink = ownFile(this.infoFile, this.pid, 'probe-link')
    await this.ports.writeFile(probe, '')
    try {
      await this.retrying(() => this.ports.link(probe, probeLink))
      return true
    } catch (error) {
      // A leftover of a process that had this pid: links work.
      return codeOf(error) === 'EEXIST'
    } finally {
      await this.remove(probeLink)
      await this.remove(probe)
    }
  }

  /** Removes what processes that are gone left beside daemon.json, once it is a minute old. */
  async removeLeftovers() {
    const dir = path.dirname(this.infoFile)
    const pattern = new RegExp(`^${path.basename(this.infoFile).replace(/[.]/g, '\\.')}\\.(\\d+)\\.(tmp|stale|probe|probe-link)$`)
    for (const name of await this.ports.list(dir)) {
      const pid = Number(pattern.exec(name)?.[1])
      if (!pid || pid === this.pid) continue
      const file = path.join(dir, name)
      const read = await this.ports.read(file)
      if (!read || this.ports.now() - Number(read.identity.mtimeNs / 1_000_000n) < this.options.leftoverAgeMs) continue
      if (await this.ports.isProcess(pid)) continue
      await this.remove(file).catch(() => {})
    }
  }

  /** Removes the files of a claim of `pid` beside daemon.json, once that process is gone (never daemon.json). */
  async removeOwnFilesOf(pid: number) {
    if (await this.ports.isProcess(pid)) return
    const dir = path.dirname(this.infoFile)
    const kinds = ['tmp', 'stale', 'probe', 'probe-link'] as const
    const names = new Set(await this.ports.list(dir))
    for (const kind of kinds) {
      const file = ownFile(this.infoFile, pid, kind)
      if (names.has(path.basename(file))) await this.remove(file).catch(() => {})
    }
  }

  /** What the daemon.json there now is: gone, a server that answers, or dead (with what was read, to take it over). */
  async judge(): Promise<{ kind: 'gone' } | { kind: 'alive' } | { kind: 'dead'; file: FileRead }> {
    let judged: FileRead | undefined
    let since = 0
    for (;;) {
      const file = await this.retrying(() => this.ports.read(this.infoFile))
      if (!file) return { kind: 'gone' }
      // Waits count from when this server first saw this file, by its own clock: a network home may
      // skew mtime, and FAT keeps it only to 2 s.
      if (!judged || !sameFile(judged, file)) {
        judged = file
        since = this.ports.now()
      }
      const waited = this.ports.now() - since
      const info = parseInfo(file.content)
      if (!info) {
        // An earlier build creates daemon.json empty, then writes it.
        if (waited >= this.options.emptyWaitMs) return { kind: 'dead', file }
        await this.ports.sleep(this.options.emptyPollMs)
        continue
      }
      // A file naming this pid that this claim didn't place: a process long gone had this pid.
      if (info.pid === this.pid) return { kind: 'dead', file }
      if (await this.ports.answers(info)) return { kind: 'alive' }
      if (!(await this.ports.isProcess(info.pid))) return { kind: 'dead', file }
      // The process runs: the server may be too busy to answer, or the pid another program's by now.
      if (waited >= this.options.busyWaitMs) return { kind: 'dead', file }
      await this.ports.sleep(this.options.busyPollMs)
    }
  }

  /**
   * Moves daemon.json to this process's .stale name and removes it, when it is still `expected`. Only
   * one rename gets each file; one that got another file (a claim made meanwhile) puts it back.
   */
  async removeIfStill(expected: FileRead) {
    const stale = ownFile(this.infoFile, this.pid, 'stale')
    try {
      await this.retrying(() => this.ports.rename(this.infoFile, stale))
    } catch (error) {
      if (codeOf(error) === 'ENOENT') return false
      throw error
    }
    const moved = await this.retrying(() => this.ports.read(stale))
    const removed = moved !== undefined && sameFile(moved, expected)
    if (moved && !removed) {
      this.note('moved another')
      await this.putBack(stale, moved)
    }
    await this.remove(stale)
    return removed
  }

  /** Puts back a file moved by mistake, by a link (the same file), or where links don't work, as a copy. */
  private async putBack(stale: string, moved: FileRead) {
    try {
      try {
        await this.place(stale, moved.content)
      } catch (error) {
        if (codeOf(error) === 'EEXIST') throw error
        await this.place(undefined, moved.content)
      }
    } catch (error) {
      if (codeOf(error) !== 'EEXIST') throw error
      // Another server claimed the free name first: the moved one is no longer named and stops at its next check.
      this.note('put-back lost')
    }
  }

  async claim(ownInfo: DaemonInfo): Promise<ClaimOutcome> {
    const links = await this.linksWork()
    if (!links) this.note('no links')
    await this.removeLeftovers()
    const content = JSON.stringify(ownInfo)
    const tmp = ownFile(this.infoFile, this.pid, 'tmp')
    if (links) {
      // A leftover of a process that had this pid may still be linked as daemon.json: never write into it.
      await this.remove(tmp)
      await this.ports.writeFile(tmp, content)
    }
    try {
      for (let round = 0; round < this.options.maxRounds; round++) {
        try {
          await this.place(links ? tmp : undefined, content)
          return 'won'
        } catch (error) {
          if (codeOf(error) !== 'EEXIST') throw error
        }
        const judged = await this.judge()
        if (judged.kind === 'alive') return 'lost'
        if (judged.kind === 'dead' && (await this.removeIfStill(judged.file))) this.note('took over')
      }
      return { failed: `${this.infoFile} was still taken after ${this.options.maxRounds} tries` }
    } finally {
      if (links) await this.remove(tmp)
    }
  }
}

/**
 * Only one server announces itself per project. It writes its info in full to a file of its own and
 * links that into place, which fails when daemon.json exists; a daemon.json whose server is gone is
 * moved away, removed only while it is the one judged dead, and the link is tried again.
 */
export function claimInfoFile(infoFile: string, ownInfo: DaemonInfo, ports: ClaimPorts, options: ClaimOptions = CLAIM_OPTIONS): Promise<ClaimOutcome> {
  return new Claim(infoFile, ownInfo.pid, ports, options).claim(ownInfo)
}

/**
 * Removes daemon.json while it names `pid`: read first, so a file that isn't that server's is never
 * moved; then moved away and removed only while it is the same file. `removerPid` names the move.
 */
/**
 * Removes what a claim of `pid`, ended from outside, left beside daemon.json (its .tmp, .stale and
 * probes), once the process is gone: what its claim would have removed itself.
 */
export function removeOwnFilesOf(infoFile: string, pid: number, ports: ClaimPorts, options: ClaimOptions = CLAIM_OPTIONS) {
  return new Claim(infoFile, process.pid, ports, options).removeOwnFilesOf(pid)
}

export async function removeInfoFileOf(infoFile: string, pid: number, ports: ClaimPorts, removerPid: number, options: ClaimOptions = CLAIM_OPTIONS) {
  const claim = new Claim(infoFile, removerPid, ports, options)
  const file = await claim.retrying(() => ports.read(infoFile))
  if (!file || parseInfo(file.content)?.pid !== pid) return false
  return claim.removeIfStill(file)
}

/** Whether this server is still the one daemon.json names: 'lost' only when it names another pid. */
export async function checkClaim(infoFile: string, ownPid: number, ports: ClaimPorts): Promise<'kept' | 'lost'> {
  try {
    const read = await ports.read(infoFile)
    const info = read && parseInfo(read.content)
    return info && info.pid !== ownPid ? 'lost' : 'kept'
  } catch {
    // A read Windows refuses for a moment, or a file gone: nothing to go by.
    return 'kept'
  }
}

export interface WatchPorts {
  /** Calls `onEvent` on any change in the folder, and `onError` if the watch fails; may throw where it can't watch. */
  watch(dir: string, onEvent: () => void, onError: (error: unknown) => void): { close(): void }
  every(ms: number, fire: () => void): { clear(): void }
}

/** How often a server reads daemon.json besides its watch: on network or synced folders no change may send an event. */
export const CLAIM_READ_EVERY_MS = 30_000

/**
 * Watches the server's claim: on any change in the folder of daemon.json, and every 30 s, reads it,
 * and calls `onLost` once when it names another pid. The folder is watched, not the file: on Linux a
 * watch on a file follows the file, so after a takeover it would watch the file moved away. Reads run
 * one at a time; changes during a read make one more read after it. Returns a stop.
 */
export function watchClaim(infoFile: string, ownPid: number, ports: ClaimPorts, watchPorts: WatchPorts, onLost: () => void) {
  let stopped = false
  let reading = false
  let again = false
  let watcher: { close(): void } | undefined
  const stop = () => {
    stopped = true
    watcher?.close()
    watcher = undefined
    timer.clear()
  }
  const check = async () => {
    if (stopped) return
    if (reading) {
      again = true
      return
    }
    reading = true
    try {
      do {
        again = false
        if ((await checkClaim(infoFile, ownPid, ports)) === 'lost' && !stopped) {
          stop()
          onLost()
          return
        }
      } while (again && !stopped)
    } finally {
      reading = false
    }
  }
  const timer = watchPorts.every(CLAIM_READ_EVERY_MS, () => void check())
  try {
    watcher = watchPorts.watch(
      path.dirname(infoFile),
      () => void check(),
      () => {
        // The 30 s read goes on.
        watcher?.close()
        watcher = undefined
      },
    )
  } catch {
    // No watch here: the 30 s read alone.
  }
  return stop
}
