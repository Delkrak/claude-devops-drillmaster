import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema, type CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import { defaultFolderOf } from '../adapters/projects.js'
import { NOT_A_PROJECT, refusalOfOldCall, TOOLS, type ToolDefinition, type ToolResult } from '../app.js'
import { requestJson } from '../client.js'
import { projectToServe } from '../projectLocator.js'
import { findOrStartProjectServer } from '../projectServer.js'
import { upgradeInSession, UPGRADE_TOOL } from '../upgrade.js'
import { VERSION } from '../version.js'
import { openViewer, systemBrowserOf, VIEWER_OPEN_ARGUMENTS, VIEWER_OPEN_TOOL } from '../viewer.js'

const errorResult = (text: string): CallToolResult => ({ content: [{ type: 'text', text }], isError: true })

/** The Drillmaster repository a setup call names, so its project can be served before .drillmaster exists. */
function setupPlaceOf(projectDir: string, toolName: string, toolArgs: Record<string, unknown>) {
  if (toolName !== 'workflow_setup' || typeof toolArgs.drillmaster_repository !== 'string') return undefined
  return { url: toolArgs.drillmaster_repository, folder: typeof toolArgs.folder === 'string' ? toolArgs.folder : defaultFolderOf(projectDir) }
}

/**
 * Claude Code's MCP server for one work folder. It forwards to the server of the folder's project,
 * which runs at the version the project pins; in a folder that isn't a project yet, only setup works.
 */
export async function runShim(env: NodeJS.ProcessEnv = process.env) {
  const projectDir = env.CLAUDE_PROJECT_DIR ?? process.cwd()
  const serverUrlByProject = new Map<string, string>()
  const serverUrlOf = async (project: NonNullable<ReturnType<typeof projectToServe>>) => {
    const known = serverUrlByProject.get(project.key)
    if (known) return known
    const url = await findOrStartProjectServer(project, env)
    serverUrlByProject.set(project.key, url)
    return url
  }

  const mcp = new Server({ name: 'drillmaster', version: VERSION }, { capabilities: { tools: {} } })

  /** Answered here, not by the project's server, so it works whatever version the project pins. */
  const viewerOpen = async (args: Record<string, unknown>): Promise<CallToolResult> => {
    const asked = systemBrowserOf(args)
    if (!asked) return errorResult(VIEWER_OPEN_ARGUMENTS)
    try {
      const { text } = await openViewer(projectDir, env, asked)
      const project = projectToServe(projectDir)
      // The server may have been started again: find it afresh on the next call.
      if (project) serverUrlByProject.delete(project.key)
      return { content: [{ type: 'text', text }] }
    } catch (error) {
      return errorResult(`Drillmaster could not open the viewer: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  /** Answered here too: it moves the pin whatever version runs, and says what stands in the way. */
  const upgrade = async (): Promise<CallToolResult> => {
    const { text, isError } = await upgradeInSession(projectDir, env, serverUrlOf)
    const project = projectToServe(projectDir)
    if (project) serverUrlByProject.delete(project.key)
    return { content: [{ type: 'text', text }], ...(isError ? { isError } : {}) }
  }

  mcp.setRequestHandler(ListToolsRequestSchema, async () => {
    const ownTools = [VIEWER_OPEN_TOOL, UPGRADE_TOOL]
    const project = projectToServe(projectDir)
    if (!project) return { tools: [...TOOLS, ...ownTools] }
    try {
      const { tools } = await requestJson<{ tools: ToolDefinition[] }>(await serverUrlOf(project), 'GET', '/tools')
      return { tools: [...tools, ...ownTools] }
    } catch {
      // No server can serve the project (its pin, say): the tools are still listed, each says why
      // when called, and the upgrade tool can run.
      return { tools: [...TOOLS, ...ownTools] }
    }
  })

  mcp.setRequestHandler(CallToolRequestSchema, async (request): Promise<CallToolResult> => {
    if (request.params.name === VIEWER_OPEN_TOOL.name) return viewerOpen(request.params.arguments ?? {})
    if (request.params.name === UPGRADE_TOOL.name) return upgrade()
    const toolArgs = request.params.arguments ?? {}
    const project = projectToServe(projectDir, setupPlaceOf(projectDir, request.params.name, toolArgs))
    // An old setup call names the new one, also where there is no project yet (issue #39).
    if (!project) return errorResult(refusalOfOldCall(request.params.name, toolArgs) ?? NOT_A_PROJECT)
    try {
      // Claude Code shows the model structuredContent instead of the text when both are there, and
      // the text is the rendering Agent should read.
      const { structuredContent: _structured, ...result } = await requestJson<ToolResult & CallToolResult>(await serverUrlOf(project), 'POST', '/tools/call', {
        project: projectDir,
        name: request.params.name,
        arguments: toolArgs,
        ...toolUseIdOf(request.params._meta),
      })
      return result
    } catch (error) {
      // The server may have stopped, for example after `drillmaster upgrade`: find or start it again on the next call.
      serverUrlByProject.delete(project.key)
      return errorResult(`Drillmaster server error: ${error instanceof Error ? error.message : String(error)}`)
    }
  })

  await mcp.connect(new StdioServerTransport())
}

/**
 * Claude Code's id of the call, which it sends in `_meta` (not documented; checked in Claude Code
 * 2.1.346): the server finds the call's session by it, from the PreToolUse hook's trace (issue #54).
 */
export function toolUseIdOf(meta: Record<string, unknown> | undefined): { tool_use_id?: string } {
  const id = meta?.['claudecode/toolUseId']
  return typeof id === 'string' && id ? { tool_use_id: id } : {}
}
