import { spawn } from 'node:child_process'
import type { ToolDefinition } from './app.js'
import { projectToServe, runningProjectServer } from './projectLocator.js'
import { findOrStartProjectServer } from './projectServer.js'

/**
 * Opening a project's read-only viewer, for `drillmaster open` and the `viewer_open` tool. The
 * plugin's own MCP shim answers that tool, so it works whatever Drillmaster version a project pins.
 */
export const VIEWER_OPEN_TOOL: ToolDefinition = {
  name: 'viewer_open',
  description:
    "Opens this project's read-only Drillmaster viewer in Owner's default browser, and gives its address. Starts the project's server first when it isn't running. Show Owner the address as a link.",
  inputSchema: { type: 'object', properties: {} },
}

export const NOT_A_PROJECT_TO_VIEW =
  'This folder is not a Drillmaster project: it has no .drillmaster file, so there is no viewer to open. Owner sets it up with /devops-drillmaster:setup.'

export interface OpenedViewer {
  /** The viewer's address, when the folder is a project. */
  url?: string
  /** What Agent tells Owner. */
  text: string
}

export async function openViewer(projectDir: string, env: NodeJS.ProcessEnv = process.env): Promise<OpenedViewer> {
  const project = projectToServe(projectDir)
  if (!project) return { text: NOT_A_PROJECT_TO_VIEW }
  const wasRunning = await runningProjectServer(project.key, env)
  const serverUrl = await findOrStartProjectServer(project, env)
  const url = `${serverUrl}/`
  const opens = env.DRILLMASTER_BROWSER !== 'none'
  if (opens) openInBrowser(url)
  const lines = [
    `Drillmaster viewer of this project: ${url}`,
    ...(wasRunning === serverUrl ? [] : ["The project's server wasn't running, so Drillmaster started it."]),
    opens ? 'Asked the default browser to open it.' : 'Not opened in a browser (DRILLMASTER_BROWSER=none): open the address.',
  ]
  return { url, text: lines.join('\n') }
}

export function openInBrowser(url: string) {
  const [opener, openerArgs] =
    process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]]
  const browser = spawn(opener, openerArgs, { detached: true, stdio: 'ignore', windowsHide: true })
  // No browser opener here (a remote machine): the address is still given.
  browser.on('error', () => {})
  browser.unref()
}
