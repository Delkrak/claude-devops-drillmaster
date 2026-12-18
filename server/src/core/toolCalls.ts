import { currentToolName, GATE_TOOL, tracedToolPattern } from './toolNames.js'

/**
 * Tool calls as the work item page and query_logs show them (issue #74): the tool by its name now,
 * and what the call did, in a few words.
 */

const MAX_CALL_TEXT_LENGTH = 110
export const shortened = (text: string, max = MAX_CALL_TEXT_LENGTH) => (text.length > max ? `${text.slice(0, max - 1)}…` : text)
/** A traced tool's name as the page shows it: without its MCP prefix, and by its name now (an old name maps to its new one). */
export const shownToolName = (tool: string) => currentToolName(tool.replace(/^mcp__.*?__/, ''))
/** The gate tool, by its name now or before 0.15. */
export const GATE_TOOL_NAME = tracedToolPattern([GATE_TOOL])
export const FINISHED_CALL_HOOKS = new Set(['PostToolUse', 'PostToolUseFailure'])

/** What a traced call did, in a few words: its command, file, report, step or work item; paths relative to the project. */
export function whatCallDid(input: string | undefined, projectDir: string, max = MAX_CALL_TEXT_LENGTH) {
  if (!input) return ''
  let callArguments: Record<string, unknown>
  try {
    callArguments = JSON.parse(input) as Record<string, unknown>
  } catch {
    return shortened(input, max)
  }
  const relativeToProject = (text: string) =>
    [projectDir, projectDir.replace(/\\/g, '/')].reduce((result, dir) => (dir ? result.split(`"${dir}"`).join('.').split(dir).join('.') : result), text).replace(/\.[\\/]/g, '')
  if (typeof callArguments.command === 'string') return shortened(relativeToProject(callArguments.command).replace(/^cd \. && /, ''), max)
  if (typeof callArguments.file_path === 'string') return relativeToProject(callArguments.file_path).replace(/\\/g, '/')
  if (typeof callArguments.kind === 'string' && typeof callArguments.text === 'string') return shortened(`${callArguments.kind}: ${callArguments.text}`, max)
  if (typeof callArguments.step === 'string') return `step ${callArguments.step.replace(/^step\s+/, '')}`
  // A take-up by its key and title, or by its id; before 0.15, by its issue.
  if (typeof callArguments.key === 'string') return typeof callArguments.title === 'string' ? `${callArguments.key}: ${callArguments.title}` : callArguments.key
  if (typeof callArguments.title === 'string') return callArguments.title
  if (typeof callArguments.work_item_id === 'string') return callArguments.work_item_id
  if (typeof callArguments.issue === 'string') return callArguments.issue
  return shortened(input, max)
}
