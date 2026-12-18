import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { RepositoryConflict, RepositoryPublisher } from './adapters/repositoryPublisher.js'
import { removeInfoFileOf, removeOwnFilesOf } from './daemon/claim.js'
import { nodeClaimPorts } from './daemon/claimPorts.js'
import { compareVersions, SEMVER } from './core/workflow.js'
import { repositoryOptionsFromEnv } from './env.js'
import type { DrillmasterRepositoryPlace } from './ports.js'
import { drillmasterHome, projectServerInfoFile, projectToServe, readProjectServerInfo, runningProjectServerOf, type DaemonInfo, type ProjectToServe } from './projectLocator.js'
import { pinStanding, UPGRADE_SKILL } from './pins.js'
import { VERSION } from './version.js'

export class CannotServeProject extends Error {}

const START_POLL_MS = 150
const START_TIMEOUT_MS = 15_000
/** How long a start waits for a server of its own it ended to exit, before removing what its claim left. */
const OWN_SERVER_EXIT_WAIT_MS = 5_000
const STOP_TIMEOUT_MS = 10_000
/** How long the stop request may take: a server busy under load may not answer at once. */
const STOP_REQUEST_MS = 2_000
/** How long `drillmaster upgrade` waits for the project's server to finish its work and exit (Q1 of round 30). */
const UPGRADE_EXIT_WAIT_MS = 60_000
/** How long another start may take to announce itself after the server started here exited. */
const AFTER_EXIT_GRACE_MS = 3_000
/** The first Drillmaster that runs one server per project, which every pin must be at least. */
export const FIRST_PROJECT_SERVER_VERSION = '0.3.0'
export { pinStanding, refusesPinMove, UPGRADE_SKILL } from './pins.js'

const majorOf = (version: string) => version.split('.')[0]

/** This plugin's build serves every pin of its own major version that is not newer than it: 0.11.0 serves 0.4.0. */
export const ownBuildServes = (pinnedVersion: string) => SEMVER.test(pinnedVersion) && majorOf(pinnedVersion) === majorOf(VERSION) && compareVersions(pinnedVersion, VERSION) <= 0

/** This build's own CLI, as a command Owner or Agent can run: no `drillmaster` is on PATH for a plugin install. */
export function ownCliCommand() {
  const thisModule = fileURLToPath(import.meta.url)
  return path.join(path.dirname(thisModule), `cli${path.extname(thisModule)}`)
}

/** Why this plugin can't serve a project pinned to `version`, and what to do; undefined when it can. */
export function cannotServeReason(version: string) {
  if (!SEMVER.test(version)) return `The pinned Drillmaster version "${version}" is not a version (major.minor.patch).`
  if (compareVersions(version, FIRST_PROJECT_SERVER_VERSION) < 0) {
    return `Drillmaster ${version} is pinned, but it can't run as the server of one project; ${FIRST_PROJECT_SERVER_VERSION} is the first that can. Move the pin to this plugin's ${VERSION}: node "${ownCliCommand()}" upgrade --project <work folder>.`
  }
  const standing = pinStanding(version)
  if (standing === 'newer') {
    return `This project is pinned to Drillmaster ${version}, newer than this plugin's ${VERSION}: a session on a newer plugin moved it. Update the plugin as the Drillmaster README says ("Upgrading"), then start a new session.`
  }
  if (standing === 'other major') {
    return `This project is pinned to Drillmaster ${version}, another major version than this plugin's ${VERSION}, which can't serve it; ${UPGRADE_SKILL} can't move it either, as no server here runs to read Owner's words. Move it from a terminal: node "${ownCliCommand()}" upgrade --project <work folder>.`
  }
  return undefined
}

/** The command that runs this build as the server of one project pinned to `version`. */
export function serverCommandFor(version: string, projectKeyOfServer: string) {
  const reason = cannotServeReason(version)
  if (reason) throw new CannotServeProject(reason)
  return { command: process.execPath, args: [...process.execArgv, ownCliCommand(), 'daemon', '--key', projectKeyOfServer] }
}

/**
 * The Drillmaster version pinned on main of the project's Drillmaster repository; this one's when there
 * is no pin. Read without taking a lock (round 30, D5h): the hook and the MCP shim read it in
 * processes Claude Code may end at once. Offline, the pin as last fetched; `strict`, a failed fetch
 * throws instead (for a pin move, which must never go by an old view).
 */
export async function pinnedVersion(key: string, place: DrillmasterRepositoryPlace, env: NodeJS.ProcessEnv, { strict = false }: { strict?: boolean } = {}) {
  const { writer, projectsRoot } = repositoryOptionsFromEnv(env)
  return (await RepositoryPublisher.forProject(projectsRoot, key, place, writer).readPinWithoutLock({ strict })) ?? VERSION
}

const isPathLike = (value: string) => value.startsWith('.') || path.isAbsolute(value)
const URL_FLAGS = new Set(['--import', '--loader', '--experimental-loader'])
const PATH_FLAGS = new Set(['--require', '-r', '--env-file'])

/**
 * Node's options among `args`, up to the script, resolved against `from`, the folder they were
 * meant for, so they work in a process started in another folder. A loader (`--import`, `--loader`)
 * becomes a file URL: a relative path against `from`, a bare specifier as Node resolves it from this
 * module's place (where, run from the sources, the folder it ran in finds the same packages). A
 * `--require` or `--env-file` becomes a plain absolute path. The rest is left as it is.
 */
export function nodeArgsFrom(args: readonly string[], from: string): string[] {
  const asUrl = (value: string) => (isPathLike(value) ? pathToFileURL(path.resolve(from, value)).href : /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : import.meta.resolve(value))
  const asPath = (flag: string, value: string) => (flag === '--env-file' || isPathLike(value) ? path.resolve(from, value) : createRequire(path.join(from, 'noop.js')).resolve(value))
  const resolved: string[] = []
  for (let index = 0; index < args.length; index++) {
    const arg = args[index]!
    if (!arg.startsWith('-')) return [...resolved, ...args.slice(index)]
    const [flag, inline] = arg.includes('=') ? [arg.slice(0, arg.indexOf('=')), arg.slice(arg.indexOf('=') + 1)] : [arg, undefined]
    const resolve = URL_FLAGS.has(flag) ? asUrl : PATH_FLAGS.has(flag) ? (value: string) => asPath(flag, value) : undefined
    if (!resolve) resolved.push(arg)
    else if (inline !== undefined) resolved.push(`${flag}=${resolve(inline)}`)
    else if (index + 1 < args.length) resolved.push(flag, resolve(args[++index]!))
    else resolved.push(arg)
  }
  return resolved
}

export type StartCommand = (version: string, projectKeyOfServer: string) => { command: string; args: string[] }

/**
 * The URL of the project's server. A server of this build is used as it is. Any other, such as one
 * an earlier plugin left, is replaced by this build when this build serves the project's pin; a pin
 * it can't serve (newer, or another major) is refused at once, and no older server is used for it.
 */
export async function findOrStartProjectServer(project: ProjectToServe, env: NodeJS.ProcessEnv = process.env, startCommand: StartCommand = serverCommandFor): Promise<string> {
  const running = await runningProjectServerOf(project.key, env)
  if (running?.version === VERSION) return running.url
  const version = await pinnedVersion(project.key, project.place, env)
  const { command, args } = startCommand(version, project.key)
  // Only the server seen here: another start (the session's hook beside its MCP server) may have
  // replaced it already. The stop waits up to 10 s for it to exit; past that the start goes on, and
  // the new server takes daemon.json over once the old one has not answered for the claim's 5 s.
  if (running) await stopProjectServer(project.key, env, running.pid)
  // In a neutral folder: on Windows a detached process is created suspended and resumed a moment
  // later, and one left suspended (this start ended in between) holds its folder for good, which
  // would otherwise be Owner's work folder (round 30, D5g). So Node's options and the home are made
  // absolute first, against the folder they were meant for.
  const server = spawn(command, command === process.execPath ? nodeArgsFrom(args, process.cwd()) : args, {
    cwd: os.tmpdir(),
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
    env: { ...env, DRILLMASTER_HOME: drillmasterHome(env) },
  })
  let ended: string | undefined
  server.on('error', (error) => (ended = error.message))
  server.on('exit', (code, signal) => (ended = `it exited (${signal ?? `code ${code}`})`))
  server.unref()
  const exit = new Promise<void>((resolve) => server.once('exit', () => resolve()))
  // A server this start launched that isn't the one serving: left running, it would announce itself
  // once the one serving stops, as a server nobody started (a slow loser of a race between two starts).
  // It has not claimed the project, so has not written to the clone; it may be inside its claim,
  // though, with its .tmp written: once it has exited, what its claim left is removed.
  const stopOwnServer = async () => {
    const pid = server.pid
    if (pid === undefined || server.exitCode !== null || server.signalCode !== null) return
    try {
      process.kill(pid)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw error
    }
    const exited = await Promise.race([exit.then(() => true), new Promise<boolean>((resolve) => setTimeout(() => resolve(false), OWN_SERVER_EXIT_WAIT_MS).unref())])
    if (exited) await removeOwnFilesOf(projectServerInfoFile(project.key, env), pid, nodeClaimPorts(project.key)).catch(() => {})
  }
  let deadline = Date.now() + START_TIMEOUT_MS
  let endedAt: number | undefined
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, START_POLL_MS))
    const started = await runningProjectServerOf(project.key, env)
    if (started) {
      if (started.pid !== server.pid) await stopOwnServer()
      return started.url
    }
    // One that lost the race to another start exits; the winner may announce itself a moment later.
    if (ended && endedAt === undefined) {
      endedAt = Date.now()
      deadline = Math.min(deadline, endedAt + AFTER_EXIT_GRACE_MS)
    }
  }
  if (ended) throw new CannotServeProject(`Drillmaster ${VERSION} could not start as the server of this project (${[command, ...args].join(' ')}): ${ended}.`)
  await stopOwnServer()
  throw new CannotServeProject(`Drillmaster ${VERSION} did not start as the server of this project within ${START_TIMEOUT_MS / 1000}s (${[command, ...args].join(' ')}).`)
}

const processRuns = (pid: number) => {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    // EPERM: it runs, as another user's.
    return (error as NodeJS.ErrnoException).code === 'EPERM'
  }
}

export interface StopOptions {
  /** How long to wait for the server's process to exit, counted from the stop. */
  exitWithinMs?: number
  /**
   * Wait also for a server that no longer answers but still runs, as one does after a stop while it
   * finishes its work. On Windows only for a server whose daemon.json has a stop token: one of an
   * older build is ended at once by a stop there, so its silent pid could be another program's.
   */
  waitForSilent?: boolean
}

export interface StopOutcome {
  /** Whether a stop was sent, or found under way and waited for. */
  stopped: boolean
  /** Whether no process has the server's pid at the end; true also when there was nothing to stop. */
  exited: boolean
  /** The pid daemon.json named, when it named one this stop looked at. */
  pid?: number
  /** The server's answer, when it refused the stop request: no stop, and nothing waited for. */
  refused?: string
}

/**
 * Asks the server to stop, with the token of its daemon.json: 'taken' when it said so; 'unreached'
 * when it could not be asked in time (it stopped answering meanwhile, or is too busy to answer), a
 * stop that may be under way; otherwise the server's answer, which is no stop.
 */
async function requestStop(info: DaemonInfo & { stopToken: string }): Promise<'taken' | 'unreached' | string> {
  let response: Response
  try {
    response = await fetch(`${info.url}/stop`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: info.stopToken }), signal: AbortSignal.timeout(STOP_REQUEST_MS) })
  } catch {
    return 'unreached'
  }
  const text = await response.text().catch(() => '')
  return response.status === 202 ? 'taken' : `${response.status} ${text}`.trim()
}

/**
 * Stops the project's running server and waits, up to `exitWithinMs`, until its process has exited.
 * A server of this build is asked to stop (`POST /stop` with its daemon.json's token): it stops
 * answering at once, then finishes its work (a publish, an import, measures being judged) and its git
 * commands, removes its daemon.json, and only then exits. One of an older build, with no token, gets
 * a signal as before, which on Windows ends it at once. It is never killed outright: its git and
 * reviewer processes would run on and could still write. Only a process that answers as that
 * project's server is stopped, and with `onlyPid`, only that one. One that no longer answers but
 * still runs is waited for when the caller saw it answer (`onlyPid`: a second stop at once), or asks
 * for it (`waitForSilent`). daemon.json is removed once no process has its pid.
 */
export async function stopProjectServer(projectKeyOfServer: string, env: NodeJS.ProcessEnv = process.env, onlyPid?: number, { exitWithinMs = STOP_TIMEOUT_MS, waitForSilent = false }: StopOptions = {}): Promise<StopOutcome> {
  const deadline = Date.now() + exitWithinMs
  const info = await readProjectServerInfo(projectKeyOfServer, env)
  if (!info || (onlyPid !== undefined && info.pid !== onlyPid)) return { stopped: false, exited: true }
  const answersNow = async () => (await runningProjectServerOf(projectKeyOfServer, env))?.pid === info.pid
  const answers = await answersNow()
  const token = typeof info.stopToken === 'string' ? info.stopToken : undefined
  const stillStopping = !answers && processRuns(info.pid) && (onlyPid === info.pid || (waitForSilent && (process.platform !== 'win32' || token !== undefined)))
  let unreached = false
  if (answers && token !== undefined) {
    const answer = await requestStop({ ...info, stopToken: token })
    if (answer !== 'taken' && answer !== 'unreached') return { stopped: false, exited: false, pid: info.pid, refused: answer }
    unreached = answer === 'unreached'
  } else if (answers) {
    try {
      process.kill(info.pid)
    } catch (error) {
      // Another stop (the session's hook beside its MCP server) got there first: on Windows the
      // process is gone at once, so the second kill finds none. That is the stop asked for.
      if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw error
    }
  }
  const stopped = answers || stillStopping
  while (stopped && Date.now() < deadline && processRuns(info.pid)) {
    await new Promise((resolve) => setTimeout(resolve, START_POLL_MS))
    // A request that timed out may not have reached a server busy under load: one that still
    // answers is asked again. A second request is harmless: the stop runs once.
    if (unreached && token !== undefined && (await answersNow())) unreached = (await requestStop({ ...info, stopToken: token })) !== 'taken'
  }
  const exited = !processRuns(info.pid)
  // Only once its process is gone, and while it still names it: another start may have claimed it
  // since. A server still finishing its work removes daemon.json itself when it exits.
  if (exited) await removeInfoFileOf(projectServerInfoFile(projectKeyOfServer, env), info.pid, nodeClaimPorts(projectKeyOfServer), process.pid)
  return { stopped, exited, pid: info.pid }
}

/**
 * Pins this build's version for the project, from the CLI. The pin is checked first, reading only
 * (never back, never below the repository's layout), so a refused pin leaves the server running.
 * Then the running server stops, and the pin is pushed only once its process has exited, so nothing
 * else writes to the project's clone; the next session or tool call starts this build. A server that
 * has not exited within `exitWithinMs` (it may be judging measures) is waited for again on the next
 * run, and nothing moves meanwhile.
 */
export async function upgradeProject(projectDir: string, env: NodeJS.ProcessEnv = process.env, { exitWithinMs = UPGRADE_EXIT_WAIT_MS }: { exitWithinMs?: number } = {}) {
  const project = projectToServe(projectDir)
  if (!project) throw new CannotServeProject(`${projectDir} is not a Drillmaster project: it has no .drillmaster file.`)
  const { writer, projectsRoot } = repositoryOptionsFromEnv(env)
  const publisher = RepositoryPublisher.forProject(projectsRoot, project.key, project.place, writer)
  // From the pin a fetch that worked shows, never from the clone as last fetched.
  const from = await publisher.checkPin(VERSION).catch((error: unknown) => {
    if (error instanceof RepositoryConflict) throw new CannotServeProject(`${error.message} This plugin is ${VERSION}: update it as the Drillmaster README says ("Upgrading").`)
    throw new CannotServeProject(`${error instanceof Error ? error.message : String(error)} Nothing moved.`)
  })
  const infoFile = projectServerInfoFile(project.key, env)
  const { stopped, exited, pid, refused } = await stopProjectServer(project.key, env, undefined, { exitWithinMs, waitForSilent: true })
  if (refused !== undefined) throw new CannotServeProject(`The project's server (pid ${pid}, named in ${infoFile}) refused to stop: ${refused}. Nothing moved.`)
  const notExited = (serverPid: number | undefined) =>
    new CannotServeProject(
      `The project's server (pid ${serverPid}, named in ${infoFile}) has not exited; it may still be finishing its work (a publish, or measures being judged). Nothing moved. Run drillmaster upgrade again in a few minutes, with no Claude Code session open in this project: a session would start another server beside it. If pid ${serverPid} is not a Drillmaster server (one that crashed leaves its daemon.json, and another program may get its pid), remove that daemon.json and run it again.`,
    )
  if (stopped && !exited) throw notExited(pid)
  // A session's hook may have started another server while this one was waited for.
  const now = await readProjectServerInfo(project.key, env)
  if (now && now.pid !== pid && processRuns(now.pid)) throw notExited(now.pid)
  await publisher.pushPin(VERSION)
  return { project, from: from ?? null, version: VERSION, stopped }
}
