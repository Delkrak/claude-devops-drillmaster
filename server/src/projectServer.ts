import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { RepositoryPublisher } from './adapters/repositoryPublisher.js'
import { removeInfoFileOf } from './daemon/claim.js'
import { nodeClaimPorts } from './daemon/claimPorts.js'
import { compareVersions, SEMVER } from './core/workflow.js'
import { repositoryOptionsFromEnv } from './env.js'
import type { DrillmasterRepositoryPlace } from './ports.js'
import { projectServerInfoFile, projectToServe, readProjectServerInfo, runningProjectServer, runningProjectServerOf, type ProjectToServe } from './projectLocator.js'
import { pinStanding, UPGRADE_SKILL } from './pins.js'
import { VERSION } from './version.js'

export class CannotServeProject extends Error {}

const START_POLL_MS = 150
const START_TIMEOUT_MS = 15_000
const STOP_TIMEOUT_MS = 10_000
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

/** The Drillmaster version pinned on main of the project's Drillmaster repository; this one's when there is no pin. */
export async function pinnedVersion(key: string, place: DrillmasterRepositoryPlace, env: NodeJS.ProcessEnv) {
  const { writer, projectsRoot } = repositoryOptionsFromEnv(env)
  return (await RepositoryPublisher.forProject(projectsRoot, key, place, writer).readPin()) ?? VERSION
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
  const server = spawn(command, args, { detached: true, stdio: 'ignore', windowsHide: true, env })
  let ended: string | undefined
  server.on('error', (error) => (ended = error.message))
  server.on('exit', (code, signal) => (ended = `it exited (${signal ?? `code ${code}`})`))
  server.unref()
  // A server this start launched that isn't the one serving: left running, it would announce itself
  // once the one serving stops, as a server nobody started (a slow loser of a race between two starts).
  const stopOwnServer = () => {
    if (server.pid === undefined || server.exitCode !== null || server.signalCode !== null) return
    try {
      process.kill(server.pid)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw error
    }
  }
  let deadline = Date.now() + START_TIMEOUT_MS
  let endedAt: number | undefined
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, START_POLL_MS))
    const started = await runningProjectServerOf(project.key, env)
    if (started) {
      if (started.pid !== server.pid) stopOwnServer()
      return started.url
    }
    // One that lost the race to another start exits; the winner may announce itself a moment later.
    if (ended && endedAt === undefined) {
      endedAt = Date.now()
      deadline = Math.min(deadline, endedAt + AFTER_EXIT_GRACE_MS)
    }
  }
  if (ended) throw new CannotServeProject(`Drillmaster ${VERSION} could not start as the server of this project (${[command, ...args].join(' ')}): ${ended}.`)
  stopOwnServer()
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
   * finishes its work. Not on Windows, where a stop ends a server at once: a silent pid there is
   * never a server still finishing, and could be another program's.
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
}

/**
 * Stops the project's running server and waits, up to `exitWithinMs`, until its process has exited:
 * on SIGTERM (not on Windows) a server stops answering at once, then finishes its work (a publish, an
 * import, measures being judged) and removes its daemon.json, and only then exits. It is never killed
 * outright: its git and reviewer processes would run on and could still write. Only a process that
 * answers as that project's server is stopped, and with `onlyPid`, only that one. One that no longer
 * answers but still runs is waited for when the caller saw it answer (`onlyPid`: a second stop at
 * once), or asks for it (`waitForSilent`). daemon.json is removed once no process has its pid.
 */
export async function stopProjectServer(projectKeyOfServer: string, env: NodeJS.ProcessEnv = process.env, onlyPid?: number, { exitWithinMs = STOP_TIMEOUT_MS, waitForSilent = false }: StopOptions = {}): Promise<StopOutcome> {
  const deadline = Date.now() + exitWithinMs
  const info = await readProjectServerInfo(projectKeyOfServer, env)
  if (!info || (onlyPid !== undefined && info.pid !== onlyPid)) return { stopped: false, exited: true }
  const answers = (await runningProjectServer(projectKeyOfServer, env)) !== undefined
  const stillStopping = !answers && processRuns(info.pid) && (onlyPid === info.pid || (waitForSilent && process.platform !== 'win32'))
  if (answers) {
    try {
      process.kill(info.pid)
    } catch (error) {
      // Another stop (the session's hook beside its MCP server) got there first: on Windows the
      // process is gone at once, so the second kill finds none. That is the stop asked for.
      if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw error
    }
  }
  const stopped = answers || stillStopping
  if (stopped) while (Date.now() < deadline && processRuns(info.pid)) await new Promise((resolve) => setTimeout(resolve, START_POLL_MS))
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
  const from = await publisher.readPin()
  await publisher.checkPin(VERSION).catch((error: unknown) => {
    throw new CannotServeProject(`${error instanceof Error ? error.message : String(error)} This plugin is ${VERSION}: update it as the Drillmaster README says ("Upgrading").`)
  })
  const { stopped, exited, pid } = await stopProjectServer(project.key, env, undefined, { exitWithinMs, waitForSilent: true })
  if (stopped && !exited) {
    throw new CannotServeProject(
      `The project's server (pid ${pid}, named in ${projectServerInfoFile(project.key, env)}) has not exited; it may still be finishing its work (a publish, or measures being judged). Nothing moved. Run drillmaster upgrade again in a few minutes, with no Claude Code session open in this project: a session would start another server beside it. If pid ${pid} is not a Drillmaster server (one that crashed leaves its daemon.json, and another program may get its pid), remove that daemon.json and run it again.`,
    )
  }
  await publisher.pushPin(VERSION)
  return { project, from: from ?? null, version: VERSION, stopped }
}
