import { timingSafeEqual } from 'node:crypto'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { UserError, type Drillmaster } from '../app.js'
import { VERSION } from '../version.js'
import { serveViewer } from './static.js'

const MAX_BODY_BYTES = 5 * 1024 * 1024
const MAX_STOP_BODY_BYTES = 1024
const HOOK_ROUTE = /^POST \/hooks\/([A-Za-z]+)$/
const VIEWER_API_ROUTE = /^GET \/api\/projects\/([\w-]+)(?:\/items\/([\w-]+))?$/
const HISTORY_ROUTE = /^GET \/api\/projects\/([\w-]+)\/history\/([\w-]+)$/
const WORKFLOW_PAGE_ROUTE = /^GET \/api\/projects\/([\w-]+)\/workflow$/
const DRILLMASTER_PAGE_ROUTE = /^GET \/api\/projects\/([\w-]+)\/drillmaster$/
const CHANGES_ROUTE = /^GET \/api\/projects\/([\w-]+)\/changes$/
const STREAM_ROUTE = /^GET \/api\/projects\/([\w-]+)\/stream$/
/** A comment line now and then keeps a quiet stream open through proxies and idle timeouts. */
const STREAM_HEARTBEAT_MS = 25_000
/** At most one `stored` push per this long: each push reloads every open page (issue #59). */
const STORED_PUSH_EVERY_MS = 500
const WORK_ITEMS_ROUTE = /^GET \/api\/projects\/([\w-]+)\/work-items(?:\/([\w-]+))?$/
const ARTIFACT_ROUTE = /^GET \/api\/projects\/([\w-]+)\/items\/([\w-]+)\/artifacts\/([\w.-]+)$/

async function readJsonBody(request: http.IncomingMessage, maxBytes = MAX_BODY_BYTES): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = []
  let bodyBytes = 0
  for await (const chunk of request) {
    bodyBytes += (chunk as Buffer).length
    if (bodyBytes > maxBytes) throw new UserError('Request body too large', 413)
    chunks.push(chunk as Buffer)
  }
  const bodyText = Buffer.concat(chunks).toString('utf8')
  if (bodyText.trim() === '') return {}
  try {
    const body = JSON.parse(bodyText) as unknown
    if (typeof body !== 'object' || body === null || Array.isArray(body)) throw new Error()
    return body as Record<string, unknown>
  } catch {
    throw new UserError('The body must be a JSON object')
  }
}

function sendJson(response: http.ServerResponse, status: number, body: unknown) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8' })
  response.end(JSON.stringify(body))
}

function requireProjectDir(value: unknown) {
  if (typeof value !== 'string' || value.trim() === '') throw new UserError('`project` (the project directory) is required')
  return value
}

function isoTimeOfAtParameter(at: string | null) {
  if (at === null) return undefined
  const time = Date.parse(at)
  if (Number.isNaN(time)) throw new UserError(`\`at\` must be a date and time, like 2026-11-20T19:10:16.785Z; "${at}" isn't one.`)
  return new Date(time).toISOString()
}

const isViewerPath = (pathname: string) => pathname === '/' || pathname.startsWith('/assets/') || pathname.startsWith('/ui')

/** `servedProject`: the key of the one project this server serves, whose viewer it shows; any, in tests. */
/**
 * Server-sent events for the viewer: a `stored` event when an event of the project is stored here or
 * imported from another machine, so its pages reload at once instead of on their timer. At most one
 * per STORED_PUSH_EVERY_MS: the first at once, one more at its end for what came meanwhile.
 */
function openStream(app: Drillmaster, projectId: string, request: http.IncomingMessage, response: http.ServerResponse, streams: Set<http.ServerResponse>) {
  response.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' })
  response.write(': stream open\n\n')
  streams.add(response)
  // Stopping the server ends the stream before it closes: nothing is written once it has ended.
  const write = (text: string) => {
    if (!response.writableEnded && !response.destroyed) response.write(text)
  }
  // The first stored event is pushed at once; any more within STORED_PUSH_EVERY_MS make one push at its end.
  let window: NodeJS.Timeout | undefined
  let storedSince = false
  const push = () => {
    storedSince = false
    write('event: stored\ndata: {}\n\n')
    window = setTimeout(() => {
      window = undefined
      if (storedSince) push()
    }, STORED_PUSH_EVERY_MS)
    window.unref()
  }
  const stopListening = app.onStored((storedProject) => {
    if (storedProject !== projectId) return
    if (window) storedSince = true
    else push()
  })
  const heartbeat = setInterval(() => write(': still here\n\n'), STREAM_HEARTBEAT_MS)
  heartbeat.unref()
  const close = () => {
    clearInterval(heartbeat)
    clearTimeout(window)
    stopListening()
    streams.delete(response)
  }
  request.on('close', close)
  response.on('close', close)
  response.on('finish', close)
  response.on('error', close)
}

/** The server's own stop: `POST /stop` with this token runs `request`, once it has answered. */
export interface StopRoute {
  token: string
  request: () => void
}

/** Whether `given` is the token, in a time that says nothing of how much of it matched. */
const isToken = (given: unknown, token: string) => {
  if (typeof given !== 'string') return false
  const a = Buffer.from(given)
  const b = Buffer.from(token)
  return a.length === b.length && timingSafeEqual(a, b)
}

export function createRequestHandler(app: Drillmaster, servedProject?: string, streams = new Set<http.ServerResponse>(), stop?: StopRoute) {
  const refuseOtherProject = (projectId: string) => {
    if (servedProject && projectId !== servedProject) throw new UserError(`This server serves project ${servedProject}, not ${projectId}.`, 404)
  }
  /** A work folder of another project; one that isn't a project yet may be set up here. */
  const requireServedProjectDir = (value: unknown) => {
    const projectDir = requireProjectDir(value)
    const projectKey = app.projectKeyOf(projectDir)
    if (servedProject && projectKey && projectKey !== servedProject) throw new UserError(`This server serves project ${servedProject}, not ${projectKey}.`, 409)
    return projectDir
  }
  return async (request: http.IncomingMessage, response: http.ServerResponse) => {
    try {
      const url = new URL(request.url ?? '/', 'http://127.0.0.1')
      const route = `${request.method} ${url.pathname}`
      const hookMatch = HOOK_ROUTE.exec(route)
      if (hookMatch) {
        const body = await readJsonBody(request)
        return sendJson(response, 200, await app.hook(requireServedProjectDir(body.project), hookMatch[1]!, body.payload))
      }
      const artifactMatch = ARTIFACT_ROUTE.exec(route)
      if (artifactMatch) {
        refuseOtherProject(artifactMatch[1]!)
        const artifact = await app.artifact(artifactMatch[1]!, artifactMatch[2]!, artifactMatch[3]!)
        response.writeHead(200, { 'content-type': artifact.mediaType, 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'", 'x-content-type-options': 'nosniff' })
        return response.end(artifact.bytes)
      }
      const historyMatch = HISTORY_ROUTE.exec(route)
      if (historyMatch) {
        refuseOtherProject(historyMatch[1]!)
        return sendJson(response, 200, await app.componentHistory(historyMatch[1]!, historyMatch[2]!))
      }
      const workflowPageMatch = WORKFLOW_PAGE_ROUTE.exec(route)
      if (workflowPageMatch) {
        refuseOtherProject(workflowPageMatch[1]!)
        return sendJson(response, 200, await app.workflowPage(workflowPageMatch[1]!, isoTimeOfAtParameter(url.searchParams.get('at'))))
      }
      const drillmasterPageMatch = DRILLMASTER_PAGE_ROUTE.exec(route)
      if (drillmasterPageMatch) {
        refuseOtherProject(drillmasterPageMatch[1]!)
        return sendJson(response, 200, await app.drillmasterPage(drillmasterPageMatch[1]!, isoTimeOfAtParameter(url.searchParams.get('at'))))
      }
      const streamMatch = STREAM_ROUTE.exec(route)
      if (streamMatch) {
        refuseOtherProject(streamMatch[1]!)
        return openStream(app, streamMatch[1]!, request, response, streams)
      }
      const changesMatch = CHANGES_ROUTE.exec(route)
      if (changesMatch) {
        refuseOtherProject(changesMatch[1]!)
        return sendJson(response, 200, await app.changesPage(changesMatch[1]!, isoTimeOfAtParameter(url.searchParams.get('at'))))
      }
      const workItemsMatch = WORK_ITEMS_ROUTE.exec(route)
      if (workItemsMatch) {
        const [, projectId, workItemId] = workItemsMatch
        refuseOtherProject(projectId!)
        const at = isoTimeOfAtParameter(url.searchParams.get('at'))
        return sendJson(response, 200, workItemId ? await app.workItemPage(projectId!, workItemId, at) : await app.workItemsList(projectId!, at))
      }
      const viewerApiMatch = VIEWER_API_ROUTE.exec(route)
      if (viewerApiMatch) {
        const [, projectId, workItemId] = viewerApiMatch
        refuseOtherProject(projectId!)
        return sendJson(response, 200, workItemId ? await app.workItemView(projectId!, workItemId) : await app.projectView(projectId!))
      }
      if (url.pathname === '/stop' && stop) {
        if (request.method !== 'POST') return sendJson(response, 405, { error: 'Only POST /stop stops the server.' })
        const body = await readJsonBody(request, MAX_STOP_BODY_BYTES)
        if (!isToken(body.token, stop.token)) return sendJson(response, 403, { error: "A stop needs the token of the server's daemon.json." })
        response.on('finish', () => stop.request())
        return sendJson(response, 202, { stopping: true })
      }
      if (request.method === 'GET' && isViewerPath(url.pathname)) {
        return serveViewer(response, url.pathname.startsWith('/assets/') ? url.pathname : '/index.html')
      }
      switch (route) {
        case 'GET /health':
          return sendJson(response, 200, { ok: true, name: 'drillmaster', version: VERSION, pid: process.pid, project: servedProject ?? null })
        case 'GET /api/served':
          return sendJson(response, 200, { project: servedProject ?? null })
        case 'GET /state': {
          const projectDir = requireServedProjectDir(url.searchParams.get('project'))
          if (url.searchParams.get('idle') === '1') await app.idle()
          const events = await app.events(projectDir)
          return sendJson(response, 200, { project: projectDir, events, state: await app.state(projectDir) })
        }
        case 'POST /projects/init': {
          const body = await readJsonBody(request)
          if (typeof body.drillmaster_repository !== 'string' || !body.drillmaster_repository) throw new UserError('`drillmaster_repository` (the git repository that keeps the project) is required')
          const { workflow, project } = await app.init(requireServedProjectDir(body.project), body.objective, {
            url: body.drillmaster_repository,
            ...(typeof body.folder === 'string' ? { folder: body.folder } : {}),
          }, body.define_measures ?? [])
          return sendJson(response, 201, { workflow, project: project.key })
        }
        case 'POST /projects/pin': {
          const body = await readJsonBody(request)
          return sendJson(response, 200, await app.movePin(requireServedProjectDir(body.project)))
        }
        case 'GET /tools':
          return sendJson(response, 200, { tools: app.tools() })
        case 'POST /tools/call': {
          const body = await readJsonBody(request)
          if (typeof body.name !== 'string') throw new UserError('`name` (the tool name) is required')
          return sendJson(response, 200, await app.callTool(requireServedProjectDir(body.project), body.name, body.arguments, typeof body.tool_use_id === 'string' ? body.tool_use_id : undefined))
        }
        default:
          return sendJson(response, 404, { error: `No route for ${route}` })
      }
    } catch (error) {
      if (error instanceof UserError) return sendJson(response, error.status, { error: error.message })
      console.error(error)
      return sendJson(response, 500, { error: error instanceof Error ? error.message : String(error) })
    }
  }
}

export interface RunningServer {
  port: number
  url: string
  close(): Promise<void>
}

export async function listen(app: Drillmaster, port = 0, servedProject?: string, stop?: StopRoute): Promise<RunningServer> {
  const streams = new Set<http.ServerResponse>()
  const server = http.createServer(createRequestHandler(app, servedProject, streams, stop))
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => resolve())
  })
  const boundPort = (server.address() as AddressInfo).port
  return {
    port: boundPort,
    url: `http://127.0.0.1:${boundPort}`,
    close: () =>
      new Promise((resolve) => {
        // Open streams would keep the server from closing: stopping the server ends them.
        for (const stream of streams) stream.end()
        server.close(() => resolve())
      }),
  }
}
