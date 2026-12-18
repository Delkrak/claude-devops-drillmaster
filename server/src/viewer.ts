import { spawn } from 'node:child_process'
import os from 'node:os'
import type { ToolDefinition } from './app.js'
import { projectToServe, runningProjectServerOf } from './projectLocator.js'
import { findOrStartProjectServer, type StartCommand } from './projectServer.js'

/**
 * Opening a project's read-only viewer, for `drillmaster open-viewer` and the `viewer_open` tool. The
 * plugin's own MCP shim answers that tool, so it works whatever Drillmaster version a project pins.
 */
export const VIEWER_OPEN_TOOL: ToolDefinition = {
  name: 'viewer_open',
  description:
    "Opens this project's read-only Drillmaster viewer in Owner's default browser, unless system_browser is false, and gives its address. Starts the project's server first when it isn't running. Pass system_browser: false when you open the address in a browser inside Claude yourself. Show Owner the address as a link.",
  inputSchema: {
    type: 'object',
    properties: {
      system_browser: {
        type: 'boolean',
        description: "Whether to open the viewer in Owner's default browser (default true). False when you open the address in Claude's own browser pane, so it doesn't open twice.",
      },
    },
  },
}

/** What viewer_open says to arguments it doesn't take: it takes only `system_browser`. */
export const VIEWER_OPEN_ARGUMENTS = 'viewer_open takes one optional argument, system_browser (true or false): nothing was opened. Call viewer_open({}) or viewer_open({system_browser: false}).'

/** The `system_browser` of a viewer_open call, or undefined when its arguments are not ones the tool takes. */
export function systemBrowserOf(args: Record<string, unknown>): { systemBrowser: boolean } | undefined {
  const keys = Object.keys(args)
  if (keys.some((name) => name !== 'system_browser')) return undefined
  if (args.system_browser === undefined) return { systemBrowser: true }
  return typeof args.system_browser === 'boolean' ? { systemBrowser: args.system_browser } : undefined
}

export interface OpenViewerOptions {
  /** Open the viewer in the system's default browser (default true). */
  systemBrowser?: boolean
  /** The system browser's opener; tests give their own. */
  open?: (url: string) => void
  /** How the project's server is started; tests run it from the sources. */
  startCommand?: StartCommand
}

export const NOT_A_PROJECT_TO_VIEW =
  'This folder is not a Drillmaster project: it has no .drillmaster file, so there is no viewer to open. Owner sets it up with /drillmaster:setup.'

export interface OpenedViewer {
  /** The viewer's address, when the folder is a project. */
  url?: string
  /** What Agent tells Owner. */
  text: string
}

export async function openViewer(projectDir: string, env: NodeJS.ProcessEnv = process.env, options: OpenViewerOptions = {}): Promise<OpenedViewer> {
  const { systemBrowser = true, open = openInBrowser, startCommand } = options
  const project = projectToServe(projectDir)
  if (!project) return { text: NOT_A_PROJECT_TO_VIEW }
  const before = await runningProjectServerOf(project.key, env)
  const serverUrl = await findOrStartProjectServer(project, env, startCommand)
  const url = `${serverUrl}/`
  const opens = systemBrowser && env.DRILLMASTER_BROWSER !== 'none'
  if (opens) open(url)
  const lines = [
    `Drillmaster viewer of this project: ${url}`,
    ...serverChange(before, serverUrl),
    opens
      ? 'Asked the default browser to open it.'
      : !systemBrowser
        ? "Not opened in the system browser (system_browser: false): open the address in Claude's browser pane."
        : 'Not opened in a browser (DRILLMASTER_BROWSER=none): open the address.',
  ]
  return { url, text: lines.join('\n') }
}

/** What happened to the project's server: nothing, started, or restarted at the version the project pins. */
function serverChange(before: { url: string; version?: string } | undefined, serverUrl: string) {
  if (!before) return ["The project's server wasn't running, so Drillmaster started it."]
  if (before.url !== serverUrl) return [`The project's server ran Drillmaster ${before.version ?? 'of another version'}, so Drillmaster restarted it at the version this project pins.`]
  return []
}

export function openInBrowser(url: string) {
  const [opener, openerArgs] =
    process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]]
  // In a neutral folder: one left suspended (Windows, see findOrStartProjectServer) holds no folder of Owner's.
  const browser = spawn(opener, openerArgs, { cwd: os.tmpdir(), detached: true, stdio: 'ignore', windowsHide: true })
  // No browser opener here (a remote machine): the address is still given.
  browser.on('error', () => {})
  browser.unref()
}
