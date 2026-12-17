import type { DrillmasterEvent, PostMortemWritten, WorkReported } from './events.js'
import { marksOf } from './marks.js'
import { foldState } from './state.js'
import { currentToolName, namesOfTool, OLD_TOOL_NAMES } from './toolNames.js'

export interface Complaint {
  id: string
  at: string
  /** Where it came from: Agent's post mortem, Agent's report of an impediment, or a measure the viewer shows. */
  source: 'agent post mortem' | 'agent impediment' | 'a measure'
  work_item_id: string
  issue: string
  text: string
}

/** A tool's complaints, newest first (issue #66: no longer grouped). */
export interface ToolComplaints {
  tool: string
  heard: number
  complaints: Complaint[]
}

export interface DrillmasterPage {
  tools: ToolComplaints[]
  uncovered: Complaint[]
}

const TOOL_REF = /^tool (\S+)$/
const newestFirst = (a: { at: string }, b: { at: string }) => b.at.localeCompare(a.at)

export function complaintsByTool(events: readonly DrillmasterEvent[], toolNames: readonly string[]) {
  const state = foldState(events)
  const issueOf = (workItemId: string) => state.workItems[workItemId]?.issue ?? workItemId
  const complaintsOfTool = new Map<string, Complaint[]>()
  const addComplaint = (tool: string, complaint: Complaint) => complaintsOfTool.set(tool, [...(complaintsOfTool.get(tool) ?? []), complaint])
  for (const event of events) {
    if (event.type === 'post_mortem_written' && event.author === 'agent') {
      const postMortem = event as PostMortemWritten
      const source = 'agent post mortem'
      postMortem.change.forEach((feedback, index) => {
        // A tool named by its name before 0.15 is grouped under its name now.
        const toolsMentioned = new Set(feedback.refs.flatMap((mention) => TOOL_REF.exec(mention.ref)?.[1] ?? []).map(currentToolName))
        for (const tool of toolsMentioned) addComplaint(tool, { id: `${event.id}#${index}`, at: event.at, source, work_item_id: event.work_item_id, issue: issueOf(event.work_item_id), text: feedback.text })
      })
    }
    if (event.type === 'work_reported' && (event as WorkReported).kind === 'impediment') {
      const report = event as WorkReported
      // A tool is named on its own or with its MCP prefix, "work_item_gate" or "mcp__drillmaster__work_item_gate", or by its name before 0.15;
      // a tool gone in 0.15 that keeps its name (work_input) is counted under it, as its post mortem complaints are.
      for (const tool of [...new Set([...toolNames, ...Object.values(OLD_TOOL_NAMES)])].filter((name) => namesOfTool(name).some((named) => new RegExp(`(?<![A-Za-z0-9])${named}(?![A-Za-z0-9_])`).test(report.text)))) {
        addComplaint(tool, { id: event.id, at: event.at, source: 'agent impediment', work_item_id: report.work_item_id, issue: issueOf(report.work_item_id), text: report.text })
      }
    }
  }
  return complaintsOfTool
}

export function drillmasterPageView(events: readonly DrillmasterEvent[], toolNames: readonly string[], at?: string): DrillmasterPage {
  const eventsUntilAt = at ? events.filter((event) => event.at <= at) : events
  const state = foldState(eventsUntilAt)
  const issueOf = (workItemId: string) => state.workItems[workItemId]?.issue ?? workItemId
  const tools = [...complaintsByTool(eventsUntilAt, toolNames)].map(([tool, complaints]): ToolComplaints => ({ tool, heard: complaints.length, complaints: [...complaints].sort(newestFirst) }))
  tools.sort((a, b) => b.heard - a.heard || newestFirst(a.complaints[0]!, b.complaints[0]!))

  const uncovered = (state.workflow ? marksOf(eventsUntilAt, state.workflow).marks : [])
    .filter((mark) => mark.step_guid === null)
    .map((mark, index): Complaint => {
      const said = mark.prompts.map((prompt) => `"${prompt}" `).join('')
      return { id: `uncovered#${index}`, at: mark.at, source: 'a measure', work_item_id: mark.work_item_id, issue: issueOf(mark.work_item_id), text: `${mark.measure}: ${said}${mark.why}` }
    })
  return { tools, uncovered: uncovered.sort(newestFirst) }
}
