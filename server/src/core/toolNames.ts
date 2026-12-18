/**
 * The names Drillmaster's work tools had before 0.15, and the tool each one is now (issue #39).
 * Traces and feedback written before then keep the old names, as events are never rewritten: their
 * readers match old and new names, built from this map, and show the new one. work_input keeps its
 * name, as no tool took it over.
 */
export const OLD_TOOL_NAMES: Readonly<Record<string, string>> = {
  work_start: 'work_item_start',
  work_resume: 'work_item_resume',
  work_skip: 'work_item_skip',
  work_report: 'work_item_report',
  work_gate: 'work_item_gate',
  work_deliver: 'work_item_deliver',
  work_post_mortem: 'work_item_deliver',
  work_status: 'work_item_status',
  work_input: 'work_input',
}

/** Whether a tool name is one the tools had before 0.15. */
export const isOldToolName = (name: string) => Object.hasOwn(OLD_TOOL_NAMES, name)

/** A tool's name as it is now: an old name becomes its new one, and an MCP prefix stays as it is. */
export function currentToolName(name: string) {
  const cut = name.lastIndexOf('__')
  const prefix = cut < 0 ? '' : name.slice(0, cut + 2)
  const bare = name.slice(prefix.length)
  return `${prefix}${isOldToolName(bare) ? OLD_TOOL_NAMES[bare] : bare}`
}

/** Every name a tool went by: its own, and the old ones that map to it. */
export const namesOfTool = (tool: string) => [...new Set([tool, ...Object.entries(OLD_TOOL_NAMES).flatMap(([old, now]) => (now === tool ? [old] : []))])]

/** A traced tool name, with or without its MCP prefix, that is one of `tools` under any name it went by. */
export const tracedToolPattern = (tools: readonly string[]) => new RegExp(`(?:^|__)(${[...new Set(tools.flatMap(namesOfTool))].join('|')})$`)

/** The calls that take up a work item, which bind the session to it. */
export const TAKE_UP_TOOLS = ['work_item_start', 'work_item_resume'] as const
/** The Drillmaster calls that only read: they lead to nothing. */
export const READ_ONLY_TOOLS = ['workflow_get', 'workflow_find', 'work_item_status', 'work_item_find', 'query_logs'] as const
/** The tool that hands in a work gate. */
export const GATE_TOOL = 'work_item_gate'
