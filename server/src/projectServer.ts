import { spawn } from 'node:child_process'
import { rm } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { RepositoryPublisher } from './adapters/repositoryPublisher.js'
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
/** The first Drillmaster that runs one server per project, which every pin must be at least. */
export const FIRST_PROJECT_SERVER_VERSION = '0.3.0'
export { pinStanding, UPGRADE_SKILL } from './pins.js'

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
  if (running) await stopProjectServer(project.key, env)
  const server = spawn(command, args, { detached: true, stdio: 'ignore', windowsHide: true, env })
  let ended: string | undefined
  server.on('error', (error) => (ended = error.message))
  server.on('exit', (code, signal) => (ended = `it exited (${signal ?? `code ${code}`})`))
  server.unref()
  const deadline = Date.now() + START_TIMEOUT_MS
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, START_POLL_MS))
    const started = await runningProjectServer(project.key, env)
    if (started) return started
    // One that lost the race to another start exits after the winner announced itself, so this looks once more first.
    if (ended) {
      const announced = await runningProjectServer(project.key, env)
      if (announced) return announced
      throw new CannotServeProject(`Drillmaster ${VERSION} could not start as the server of this project (${[command, ...args].join(' ')}): ${ended}.`)
    }
  }
  throw new CannotServeProject(`Drillmaster ${VERSION} did not start as the server of this project within ${START_TIMEOUT_MS / 1000}s (${[command, ...args].join(' ')}).`)
}

/**
 * Stops the project's running server. Only a process that answers as that project's server is
 * stopped; a file left by one that stopped is removed.
 */
export async function stopProjectServer(projectKeyOfServer: string, env: NodeJS.ProcessEnv = process.env) {
  const info = await readProjectServerInfo(projectKeyOfServer, env)
  if (!info) return false
  const running = await runningProjectServer(projectKeyOfServer, env)
  if (running) {
    process.kill(info.pid)
    const deadline = Date.now() + STOP_TIMEOUT_MS
    while (Date.now() < deadline && (await runningProjectServer(projectKeyOfServer, env))) await new Promise((resolve) => setTimeout(resolve, START_POLL_MS))
  }
  await rm(projectServerInfoFile(projectKeyOfServer, env), { force: true })
  return running !== undefined
}

/**
 * What Owner and Agent are told at session start about the project's pin, when it isn't this
 * build's version: behind (served, writes held until Owner moves it), or one this build can't serve.
 */
export async function pinNotice(project: ProjectToServe, env: NodeJS.ProcessEnv = process.env) {
  let pin: string
  try {
    pin = await pinnedVersion(project.key, project.place, env)
  } catch {
    return undefined
  }
  if (pinStanding(pin) !== 'behind') return cannotServeReason(pin)
  return [
    `Drillmaster ${VERSION} serves this project, which is pinned to Drillmaster ${pin}. Until the pin moves, Drillmaster keeps its events on this machine and writes nothing to the Drillmaster repository, and workflow changes wait.`,
    `To move it: first update the plugin in every worktree and on every machine that works on this project, and close sessions still on an older plugin (Drillmaster README, "Upgrading"). Then Owner types ${UPGRADE_SKILL}.`,
  ].join(' ')
}

/** A pin moves only forwards: never to a version older than the one pinned. */
export function refusesPinMove(from: string | undefined, to: string) {
  if (from && SEMVER.test(from) && compareVersions(to, from) < 0) return `The project is pinned to Drillmaster ${from}; a pin never moves back, so not to ${to}.`
  return undefined
}

/**
 * Pins this build's version for the project, from the CLI. The running server stops first, so
 * nothing else writes to the project's clone; the next session or tool call starts this build.
 */
export async function upgradeProject(projectDir: string, env: NodeJS.ProcessEnv = process.env) {
  const project = projectToServe(projectDir)
  if (!project) throw new CannotServeProject(`${projectDir} is not a Drillmaster project: it has no .drillmaster file.`)
  const { writer, projectsRoot } = repositoryOptionsFromEnv(env)
  const publisher = RepositoryPublisher.forProject(projectsRoot, project.key, project.place, writer)
  const from = await publisher.readPin()
  const backwards = refusesPinMove(from, VERSION)
  if (backwards) throw new CannotServeProject(`${backwards} This plugin is ${VERSION}: update it as the Drillmaster README says ("Upgrading").`)
  const stopped = await stopProjectServer(project.key, env)
  await publisher.pushPin(VERSION)
  return { project, from: from ?? null, version: VERSION, stopped }
}
