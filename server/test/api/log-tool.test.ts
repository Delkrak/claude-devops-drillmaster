import { beforeAll, describe, expect, it } from 'vitest'
import { Drillmaster, TOOLS } from '../../src/app.js'
import { FolderResolver } from '../../src/adapters/projects.js'
import { fullLog, type FullLog } from '../fixtures/fullLog.js'
import { testPorts } from '../helpers.js'

// query_logs through the tool call path (issue #74, round 31 D1, D2, D7, D13).

let log: FullLog
const textOf = (result: { content: { text?: string }[] }) => result.content[0]!.text ?? ''

beforeAll(async () => {
  log = await fullLog()
}, 60_000)

const call = async (args: Record<string, unknown>) => {
  const result = await log.app.callTool(log.dir, 'query_logs', args)
  if (result.isError) throw new Error(textOf(result))
  return result.structuredContent as Record<string, any>
}

describe('query_logs, the tool', () => {
  it('refuses an unknown `by` with the four values, through the tool (D33)', async () => {
    const result = await log.app.callTool(log.dir, 'query_logs', { by: ['nobody'] })
    expect(result.isError).toBe(true)
    expect(textOf(result)).toMatch(/agent, drillmaster, owner, condition/)
  })

  it('is listed, takes no token, and names every argument in its description', () => {
    const tool = TOOLS.find((candidate) => candidate.name === 'query_logs')!
    expect(tool).toBeDefined()
    expect(Object.keys(tool.inputSchema.properties)).not.toContain('token')
    for (const argument of Object.keys(tool.inputSchema.properties).filter((name) => !['ids', 'items', 'versions', 'sessions', 'roles', 'after_delivery', 'accepted', 'failed', 'report_kinds', 'tools', 'view', 'count_by', 'sum', 'sort_by', 'newest_first', 'limit', 'item_less', 'by'].includes(name))) {
      expect(tool.description, argument).toContain(`\`${argument}`)
    }
  })

  it('works in a session on no work item, and the answer is JSON text and structured content alike', async () => {
    const result = await log.app.callTool(log.dir, 'query_logs', { kinds: ['retrospective'] })
    expect(result.isError).toBeUndefined()
    expect(JSON.parse(textOf(result))).toEqual(result.structuredContent)
  })

  it('refuses a folder that is no project as work_item_find does', async () => {
    const app = new Drillmaster({ ...testPorts(), projects: { resolve: () => undefined, linkProblem: () => undefined, link: new FolderResolver().link } as never })
    const find = await app.callTool('/nowhere', 'work_item_find', {})
    const query = await app.callTool('/nowhere', 'query_logs', {})
    expect(query.isError).toBe(true)
    expect(textOf(query)).toBe(textOf(find))
  })

  it('refuses unknown arguments', async () => {
    const result = await log.app.callTool(log.dir, 'query_logs', { kind: ['gate_verdict'] })
    expect(result.isError).toBe(true)
  })

  it("finds the summary's numbers again: rejections per rule, and the delivered items", async () => {
    const [, second] = log.retros
    const summary = (log.events.find((event) => event.type === 'retrospective_ran' && event.retro_id === second) as { summary: string; work_items: string[] }).summary
    const counted = await call({ retro_items: second, kinds: ['gate_verdict'], accepted: false, view: 'counts', count_by: 'rule' })
    const ruleLines = [...summary.matchAll(/^- rule (.+): (\d+)$/gm)].map((match) => ({ rule: match[1], count: Number(match[2]) }))
    expect(counted.rows.map((row: { rule: string; count: number }) => ({ rule: row.rule, count: row.count })).sort((a: { rule: string }, b: { rule: string }) => a.rule.localeCompare(b.rule))).toEqual(ruleLines.sort((a, b) => a.rule!.localeCompare(b.rule!)))
    const rows = (await call({ view: 'measures', retro_items: second })).rows as { work_item: string }[]
    const delivered = [...summary.matchAll(/^- .+ \((wi_\d+)\), on workflow/gm)].map((match) => match[1])
    expect(rows.map((row) => /\((wi_\d+)\)/.exec(row.work_item)![1]).sort()).toEqual(delivered.sort())
  })

  it('measures rows carry working_seconds, and sort by it (D23)', async () => {
    const rows = (await call({ view: 'measures', sort_by: 'working_seconds' })).rows as { work_item: string; working_seconds: number }[]
    expect(rows.length).toBeGreaterThan(1)
    expect(rows.every((row) => Number.isInteger(row.working_seconds))).toBe(true)
    expect(rows.map((row) => row.working_seconds)).toEqual([...rows.map((row) => row.working_seconds)].sort((a, b) => b - a))
    const status = (await log.app.callTool(log.dir, 'work_item_status', { work_item_id: log.items.gated.id })).structuredContent as { working_seconds: number }
    expect(rows.find((row) => row.work_item.endsWith(`(${log.items.gated.id})`))!.working_seconds).toBe(status.working_seconds)
  })

  it("steps filters tokens records by the step they were booked to; a part from before 0.27 has none (D23)", async () => {
    const all = (await call({ kinds: ['tokens'], items: [log.items.gated.id] })).records as { id: string; step?: string }[]
    const booked = all.find((record) => record.step)!
    expect(all.some((record) => !record.step)).toBe(true)
    const atStep = (await call({ kinds: ['tokens'], steps: [booked.step!.split(' ')[0]!] })).records as { id: string }[]
    expect(atStep.map((record) => record.id)).toEqual([booked.id])
  })
})
