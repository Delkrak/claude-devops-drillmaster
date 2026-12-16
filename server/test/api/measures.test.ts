import { describe, expect, it } from 'vitest'
import { Drillmaster } from '../../src/app.js'
import { measureDeliveredItems } from '../../src/core/measures.js'
import { workflowZero } from '../../src/core/workflow.js'
import { EMPTY_POST_MORTEM, OBJECTIVE, seedWorkflow, testPorts } from '../helpers.js'

const DIR = '/projects/measures'
const POLICY_FRICTION = { name: 'policy friction', short: 'PF', color: 'orange' as const, definition: 'Owner caught what a rule should have caught.', show: true }
const PROCESS_FRICTION = { name: 'process friction', short: 'PC', color: 'rose' as const, definition: 'Owner overruled an earlier decision, or the delivery was not what Owner wanted.', show: true }

async function workItemWithInputs() {
  const ports = testPorts()
  await seedWorkflow(ports, DIR, workflowZero(OBJECTIVE as never, [POLICY_FRICTION, PROCESS_FRICTION]))
  const app = new Drillmaster(ports)
  const hook = (name: string, payload: Record<string, unknown>) => app.hook(DIR, name, { session_id: 's1', ...payload })
  await hook('UserPromptSubmit', { prompt: 'do issue #1' })
  const started = await app.callTool(DIR, 'work_item_start', { key: '#1', title: 'the work item under test', description: 'CSV export' })
  await hook('PostToolUse', { tool_name: 'mcp__plugin_drillmaster_drillmaster__work_item_start', tool_response: started.content })
  await hook('UserPromptSubmit', { prompt: 'use ; as the separator' })
  await hook('PostToolUse', { tool_name: 'Edit', tool_input: { file_path: 'src/csv.js' }, tool_response: {} })
  const { agent_token: token } = started.structuredContent as { agent_token: string }
  // The workflow has no stages: the built-in step 0.1 is the work's only gate.
  await app.callTool(DIR, 'work_item_gate', { token, step: '0.1', text: 'CSV export' })
  const ownerPrompts = async () => (await app.events(DIR)).filter((event) => event.type === 'work_trace' && event.hook === 'UserPromptSubmit').map((event) => event.id)
  return { app, ports, hook, token, ownerPrompts }
}

const ofMeasures = (measured: unknown) => ({ measured })
const measuresJudged = async (app: Drillmaster) => (await app.events(DIR)).filter((event) => event.type === 'measures_judged')

describe("the measures, judged in Drillmaster's one call on a delivered work item (issue #66)", () => {
  it('judges each measure the workflow defines once the work item is delivered, counts its occurrences, and writes no post mortem of its own', async () => {
    const { app, ports, token, ownerPrompts } = await workItemWithInputs()
    const [, separatorInput] = await ownerPrompts()
    ports.reviewer.enqueue('measures', ofMeasures([{ measure: 'policy friction', occurrences: [{ step: null, events: [separatorInput], why: 'A rule on the CSV format should have caught it.' }] }]))
    await app.callTool(DIR, 'work_item_deliver', { token, post_mortem: EMPTY_POST_MORTEM })
    await app.idle()
    const prompt = ports.reviewer.requests.find((request) => request.kind === 'measures')!.prompt
    expect(prompt).toContain('- "policy friction": Owner caught what a rule should have caught.')
    expect(prompt).toContain(`- ${separatorInput} UserPromptSubmit Owner: "use ; as the separator"`)
    const events = await app.events(DIR)
    expect(events.find((event) => event.type === 'measures_judged')).toMatchObject({
      measured: [
        { measure: 'policy friction', occurrences: [{ step_guid: null, events: [separatorInput], why: 'A rule on the CSV format should have caught it.' }] },
        { measure: 'process friction', occurrences: [] },
      ],
    })
    expect(events.some((event) => event.type === 'post_mortem_written' && event.author === 'drillmaster')).toBe(false)
    expect(measureDeliveredItems(events)[0]!.values).toMatchObject({ 'policy friction': 1, 'process friction': 0 })
    expect(ports.reviewer.requests.map((request) => request.kind)).not.toContain('post_mortem')
  })

  it("quotes Owner's words right before the start, where Owner may have supplied the key, and keeps an occurrence it cites", async () => {
    const { app, ports, token, ownerPrompts } = await workItemWithInputs()
    const [beforeStart] = await ownerPrompts()
    ports.reviewer.enqueue('measures', ofMeasures([{ measure: 'process friction', occurrences: [{ step: null, events: [beforeStart], why: 'Agent asked Owner for the key.' }] }]))
    await app.callTool(DIR, 'work_item_deliver', { token, post_mortem: EMPTY_POST_MORTEM })
    await app.idle()
    const prompt = ports.reviewer.requests.find((request) => request.kind === 'measures')!.prompt
    expect(prompt).toContain(`- ${beforeStart}, right before the work item's start: Owner said in chat: "do issue #1". No message of Agent before it was traced.`)
    expect((await measuresJudged(app))[0]).toMatchObject({ measured: expect.arrayContaining([{ measure: 'process friction', occurrences: [{ step_guid: null, events: [beforeStart], why: 'Agent asked Owner for the key.' }] }]) })
  })

  it('records a failed call, tries again when the next work item starts, and leaves the measures unjudged after the second failure', async () => {
    const { app, ports, token } = await workItemWithInputs()
    ports.reviewer.enqueue('measures', 'no JSON at all')
    await app.callTool(DIR, 'work_item_deliver', { token, post_mortem: EMPTY_POST_MORTEM })
    await app.idle()
    expect(await measuresJudged(app)).toMatchObject([{ error: expect.stringContaining('unreadable') }])
    ports.reviewer.enqueue('measures', 'still no JSON')
    await app.callTool(DIR, 'work_item_start', { key: '#2', title: 'the next work item', description: 'd' })
    await app.idle()
    expect(await measuresJudged(app)).toHaveLength(2)
    await app.callTool(DIR, 'work_item_start', { key: '#3', title: 'one more', description: 'd' })
    await app.idle()
    expect(await measuresJudged(app)).toHaveLength(2)
    expect(ports.reviewer.requests.filter((request) => request.kind === 'measures')).toHaveLength(2)
    expect(measureDeliveredItems(await app.events(DIR))[0]!.values).not.toHaveProperty('policy friction')
  })

  it('judges a work item once, however many triggers come while its call runs', async () => {
    const { app, ports, token } = await workItemWithInputs()
    await app.callTool(DIR, 'work_item_deliver', { token, post_mortem: EMPTY_POST_MORTEM })
    await app.callTool(DIR, 'work_item_start', { key: '#2', title: 'the next work item', description: 'd' })
    await app.callTool(DIR, 'work_item_start', { key: '#3', title: 'one more', description: 'd' })
    await app.idle()
    expect(await measuresJudged(app)).toHaveLength(1)
    expect(ports.reviewer.requests.filter((request) => request.kind === 'measures')).toHaveLength(1)
  })

  it('records an empty judgement with no call when the workflow defines no measures', async () => {
    const ports = testPorts()
    await seedWorkflow(ports, DIR, workflowZero(OBJECTIVE as never, []))
    const app = new Drillmaster(ports)
    const started = await app.callTool(DIR, 'work_item_start', { key: '#1', title: 't', description: 'd' })
    const { agent_token: token } = started.structuredContent as { agent_token: string }
    await app.callTool(DIR, 'work_item_gate', { token, step: '0.1', text: 'done' })
    await app.callTool(DIR, 'work_item_deliver', { token, post_mortem: EMPTY_POST_MORTEM })
    await app.idle()
    expect(await measuresJudged(app)).toMatchObject([{ measured: [] }])
    expect(ports.reviewer.requests.some((request) => request.kind === 'measures')).toBe(false)
  })
})
