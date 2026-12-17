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
  const server = await listen(app, Number(env.DRILLMASTER_PORT ?? 0), projectKeyOfServer)
  const ownInfo: DaemonInfo = { port: server.port, pid: process.pid, url: server.url, version: VERSION }
  const ports = nodeClaimPorts(projectKeyOfServer)

  const outcome = await claimInfoFile(infoFile, ownInfo, ports).catch((error: unknown) => ({ failed: error instanceof Error ? error.message : String(error) }))
  if (outcome !== 'won') {
    console.error(outcome === 'lost' ? 'Another Drillmaster server for this project started at the same time; this one stops.' : `Drillmaster could not announce itself as this project's server (${outcome.failed}); this one stops.`)
    await server.close()
    return
  }
  holdsClaim = true
  // Only the server that won syncs the project's clone.
  app.syncRepositoriesEvery(REPOSITORY_SYNC_INTERVAL_MS)
  console.error(`Drillmaster ${VERSION} serves project ${projectKeyOfServer} at ${server.url}.`)

  // One stop, however it comes: a signal, or daemon.json naming another server.
  let stopping = false
  let stopWatching = () => {}
  const stopServer = async (ownFileToRemove: boolean) => {
    if (stopping) return
    stopping = true
    holdsClaim = false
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
  process.on('SIGINT', () => void stopServer(true))
  process.on('SIGTERM', () => void stopServer(true))
}
