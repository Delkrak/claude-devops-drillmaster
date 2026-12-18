import { randomBytes } from 'node:crypto'
import { appendFileSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { Drillmaster } from '../app.js'
import { portsFromEnv, repositoryOptionsFromEnv } from '../env.js'
import { projectServerInfoFile, runningProjectServer, type DaemonInfo } from '../projectLocator.js'
import { claimInfoFile, removeInfoFileOf, watchClaim } from './claim.js'
import { nodeClaimPorts, nodeWatchPorts } from './claimPorts.js'
import { VERSION } from '../version.js'
import { listen } from './http.js'

const REPOSITORY_SYNC_INTERVAL_MS = 5 * 60_000

/** Runs the server of one project, announced in that project's daemon.json. */
export async function runDaemon(projectKeyOfServer: string, env: NodeJS.ProcessEnv = process.env) {
  const infoFile = projectServerInfoFile(projectKeyOfServer, env)
  await mkdir(path.dirname(infoFile), { recursive: true })

  const running = await runningProjectServer(projectKeyOfServer, env)
  if (running) {
    console.error(`Drillmaster already serves project ${projectKeyOfServer} at ${running}.`)
    return
  }

  // Pushed events leave this machine only while this server holds the project (issue #68): a
  // stopping server, or one another has replaced, never rewrites the buffer the new one writes.
  let holdsClaim = false
  const app = new Drillmaster(portsFromEnv(env), { recordRawHookPayloads: env.DRILLMASTER_RECORD === '1', repositories: repositoryOptionsFromEnv(env), mayTrim: () => holdsClaim })
  // A stop request must carry this token, which only daemon.json shows (owner-only): no web page or
  // other user's process can stop the server. One that comes before the stop is set up (the claim not
  // won yet) is kept, and runs once it is.
  const stopToken = randomBytes(32).toString('hex')
  let stopServer: ((ownFileToRemove: boolean) => Promise<void>) | undefined
  let stopAsked = false
  const requestStop = () => {
    if (stopServer) void stopServer(true)
    else stopAsked = true
  }
  const server = await listen(app, Number(env.DRILLMASTER_PORT ?? 0), projectKeyOfServer, { token: stopToken, request: requestStop })
  const ownInfo: DaemonInfo = { port: server.port, pid: process.pid, url: server.url, version: VERSION, stopToken }
  const ports = nodeClaimPorts(projectKeyOfServer)

  const outcome = await claimInfoFile(infoFile, ownInfo, ports).catch((error: unknown) => ({ failed: error instanceof Error ? error.message : String(error) }))
  if (outcome !== 'won') {
    console.error(outcome === 'lost' ? 'Another Drillmaster server for this project started at the same time; this one stops.' : `Drillmaster could not announce itself as this project's server (${outcome.failed}); this one stops.`)
    await server.close()
    return
  }
  holdsClaim = true
  // Test-only: holds the server between its claim and its stop being set up, where a stop is kept.
  if (env.DRILLMASTER_TEST_HOLD_AFTER_CLAIM_MS) await new Promise((resolve) => setTimeout(resolve, Number(env.DRILLMASTER_TEST_HOLD_AFTER_CLAIM_MS)))
  // Only the server that won syncs the project's clone. The interval is shorter in tests only, and
  // only tests have the server write down each sync tick and its stop, in the order they ran.
  const syncLog = env.DRILLMASTER_TEST_SYNC_LOG
  const noteForTest = (what: string) => syncLog && appendFileSync(syncLog, `${what}\n`)
  const stopSyncing = app.syncRepositoriesEvery(Number(env.DRILLMASTER_SYNC_INTERVAL_MS) || REPOSITORY_SYNC_INTERVAL_MS, syncLog ? () => noteForTest('tick') : undefined)
  console.error(`Drillmaster ${VERSION} serves project ${projectKeyOfServer} at ${server.url}.`)

  // One stop, however it comes: a request, a signal, or daemon.json naming another server. No sync
  // starts once it began; requests in flight finish and schedule their work; idle() then waits for
  // all background work, including what running work schedules itself (a publish of an event it
  // appended), and git commands end inside it: the server exits only after that.
  let stopping = false
  let stopWatching = () => {}
  stopServer = async (ownFileToRemove: boolean) => {
    if (stopping) return
    stopping = true
    holdsClaim = false
    noteForTest('stop')
    stopSyncing()
    stopWatching()
    await server.close()
    await app.idle()
    if (ownFileToRemove) await removeInfoFileOf(infoFile, process.pid, ports, process.pid).catch(() => {})
    process.exit(0)
  }
  stopWatching = watchClaim(infoFile, process.pid, ports, nodeWatchPorts, () => {
    console.error(`${infoFile} names another Drillmaster server for this project; this one stops.`)
    void stopServer(false)
  })
  process.on('SIGINT', () => void stopServer?.(true))
  process.on('SIGTERM', () => void stopServer?.(true))
  if (stopAsked) void stopServer(true)
}
