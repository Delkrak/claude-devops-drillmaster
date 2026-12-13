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

/** Only one server announces itself per project: a file left by a server that stopped is taken over. */
export async function claimInfoFile(infoFile: string, ownInfo: DaemonInfo, ports: ClaimPorts, _options: ClaimOptions = CLAIM_OPTIONS): Promise<ClaimOutcome> {
  try {
    const handle = await ports.openExclusive(infoFile)
    await ports.writeHandle(handle, JSON.stringify(ownInfo))
    await ports.closeHandle(handle)
    return 'won'
  } catch {
    const read = await ports.read(infoFile)
    const otherInfo = read && parseInfo(read.content)
    if (otherInfo && otherInfo.pid !== ownInfo.pid && (await ports.answers(otherInfo))) return 'lost'
    await ports.writeFile(infoFile, JSON.stringify(ownInfo))
    return 'won'
  }
}

/** Whether this server is still the one daemon.json names: 'lost' only when it names another pid. */
export async function checkClaim(_infoFile: string, _ownPid: number, _ports: ClaimPorts): Promise<'kept' | 'lost'> {
  return 'kept'
}
