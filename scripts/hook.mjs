#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const POST_TIMEOUT_MS = 4000
// A session start waits up to 5 s for the project's pin to be read (a fetch, queued behind any publish
// running), and then still builds its brief. Later hooks keep 4 s: they must stay fast.
const SESSION_START_POST_TIMEOUT_MS = 10_000
// The plugin's committed bundle: a marketplace install has no build of its own.
const SERVER_BUILD = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'server', 'bundle')
const buildModule = (name) => import(pathToFileURL(path.join(SERVER_BUILD, name)).href)

const readHookPayload = () => {
  try {
    return JSON.parse(readFileSync(0, 'utf8') || '{}')
  } catch {
    return {}
  }
}

const postHookEvent = async (serverUrl, hookEvent, body) => {
  const response = await fetch(`${serverUrl}/hooks/${hookEvent}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(hookEvent === 'SessionStart' ? SESSION_START_POST_TIMEOUT_MS : POST_TIMEOUT_MS),
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json()
}

const forwardHook = async () => {
  const hookEvent = process.argv[2]
  if (!hookEvent) return
  const payload = readHookPayload()
  const projectDir = process.env.CLAUDE_PROJECT_DIR ?? payload.cwd ?? process.cwd()
  const { projectToServe, readProjectServerInfo, VERSION, oldPluginRuns } = await buildModule('projectLocator.js')
  // A folder without .drillmaster isn't traced.
  const project = projectToServe(projectDir)
  if (!project) return
  const body = { project: projectDir, payload }
  // Session start warns while the plugin of before the rename runs here too. Checked here, in the
  // session's own environment, not in the shared project server's. It never throws; a throw here
  // would still lose the whole session-start output, so it is caught as well.
  let oldPluginWarning
  if (hookEvent === 'SessionStart') {
    try {
      oldPluginWarning = oldPluginRuns(projectDir, process.env)
    } catch {
      oldPluginWarning = undefined
    }
  }

  let serverAnswer
  // A session start whose server can't start says why (a pin behind this version, the server says itself).
  let pinNotice
  try {
    // The fast path: the server named in daemon.json, which refuses a folder of another project.
    const announced = await readProjectServerInfo(project.key)
    if (!announced) throw new Error('no server')
    // A server of another version, left by an earlier plugin, is checked at the session's start.
    if (hookEvent === 'SessionStart' && announced.version !== VERSION) throw new Error('another version')
    serverAnswer = await postHookEvent(announced.url, hookEvent, body)
  } catch {
    // Only the session's first hook starts the project's server; later hooks must stay fast.
    if (hookEvent !== 'SessionStart') return
    const { findOrStartProjectServer } = await buildModule('projectServer.js')
    try {
      serverAnswer = await postHookEvent(await findOrStartProjectServer(project), hookEvent, body)
    } catch (error) {
      // Not silent: a server that can't start says why, and what to do.
      pinNotice = `Drillmaster can't serve this project: ${error instanceof Error ? error.message : String(error)}`
    }
  }
  const output = withNotices(serverAnswer?.output, [pinNotice, oldPluginWarning])
  if (output) process.stdout.write(JSON.stringify(output))
}

/**
 * The notices are shown to Owner after the server's own (a pin behind, say), each its own
 * paragraph, and added to what Agent is told at session start.
 */
const withNotices = (output, notices) => {
  const shown = notices.filter(Boolean)
  if (!shown.length) return output
  const context = output?.hookSpecificOutput?.additionalContext
  return {
    ...output,
    systemMessage: [output?.systemMessage, ...shown].filter(Boolean).join('\n\n'),
    hookSpecificOutput: { ...output?.hookSpecificOutput, hookEventName: 'SessionStart', additionalContext: [context, ...shown].filter(Boolean).join('\n') },
  }
}

forwardHook().catch(() => {
  // A hook only records: failing silently loses one trace, never the session.
})
