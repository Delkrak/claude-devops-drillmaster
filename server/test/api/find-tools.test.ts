import { describe, expect, it } from 'vitest'
import { folderKey } from '../../src/adapters/projects.js'
import { Drillmaster, TOOLS } from '../../src/app.js'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { pendingOwnerQuestions, wordsKeyOf } from '../../src/core/questions.js'
import { lastMoveOf } from '../../src/core/work.js'
import { migrateWorkflow, type WorkflowDocument } from '../../src/core/workflow.js'
import { KEEPER_EVENTS } from '../fixtures/keeperShaped.js'
import { EMPTY_POST_MORTEM, OBJECTIVE, seedWorkflow, testPorts } from '../helpers.js'

// Issue #46: agents find work items and the parts of the workflow, and read any work item's status.

const textOf = (result: { content: { text?: string }[] }) => result.content[0]!.text ?? ''
type Row = { work_item_id: string; key: string | null; state: string; waiting?: string }

/** Stage 1 build (1.1 write it, a self gate), stage 2 review (2.1 Owner approves). */
const WORKFLOW: WorkflowDocument = migrateWorkflow({
  version: '1.0.0',
  objective: { text: OBJECTIVE.text, measures: ['owner_friction_per_item'] },
  stages: [
    { n: 1, name: 'build', purpose: 'it works', steps: [{ n: 1, name: 'write it', instruction: 'Write it.', gate: 'self', rules: ['test 1.1'], report: ['what you did'] }] },
    { n: 2, name: 'review', purpose: 'Owner accepts it', steps: [{ n: 1, name: 'Owner approves', instruction: 'Ask Owner.', gate: 'owner', rules: [], report: ['the PR'] }] },
  ],
  policies: [{ name: 'test', rules: [{ id: '1.1', rule: 'the tests pass', verified_by: 'running npm test' }] }],
  labels: [{ name: 'bug', description: 'it fixes a bug' }],
  tool_captures: [],
  experiments: [],
})

async function project(dir: string) {
  const ports = testPorts()
  await seedWorkflow(ports, dir, WORKFLOW)
  const app = new Drillmaster(ports)
  const tool = (name: string, args: Record<string, unknown>) => app.callTool(dir, name, args)
  const json = async (name: string, args: Record<string, unknown>) => {
    const result = await tool(name, args)
    if (result.isError) throw new Error(textOf(result))
    return result.structuredContent as Record<string, any>
  }
  const start = async (key: string, title: string, session = `s_${key}`) => {
    const started = await json('work_item_start', { key, title, description: `${title}. More.` })
    await app.hook(dir, 'PostToolUse', { session_id: session, tool_name: 'mcp__drillmaster__work_item_start', tool_input: { key }, tool_response: { work_item_id: started.work_item_id } })
    return { token: started.agent_token as string, id: started.work_item_id as string }
  }
  /** Hands in 1.1 and the Owner gate at 2.1, which then waits for Owner. */
  const toOwnerGate = async (token: string) => {
    await json('work_item_gate', { token, step: '1.1', text: 'done', self_check_report: [{ rule: 'test 1.1', accepted: true, evidence: 'green' }] })
    await json('work_item_gate', { token, step: '2.1', text: 'please look' })
  }
  const deliver = async (token: string) => json('work_item_deliver', { token, post_mortem: EMPTY_POST_MORTEM })
  /** Owner approves the work item's pending Owner gate, in the session given. */
  const ownerApproves = async (id: string, session: string) => {
    const question = pendingOwnerQuestions(await app.state(dir)).find((candidate) => 'work_item_id' in candidate && candidate.work_item_id === id)!
    await app.hook(dir, 'UserPromptSubmit', { session_id: session, prompt: `decide ${wordsKeyOf(question)}: accepted` })
  }
  /** Owner says to abandon the work item, in the session given, and Agent abandons it. */
  const abandon = async (id: string, session: string) => {
    await app.hook(dir, 'UserPromptSubmit', { session_id: session, prompt: `decide item_abandon ${id} ${lastMoveOf(await app.events(dir), id)}: accepted` })
    return json('work_item_abandon', { work_item_id: id, why: 'Owner went another way', post_mortem: EMPTY_POST_MORTEM })
  }
  return { app, ports, tool, json, start, toOwnerGate, deliver, ownerApproves, abandon }
}

describe('work_item_find, as a tool', () => {
  it('finds the work items of a Keeper-shaped project: old keys, old titles, a delivered item without a post mortem', async () => {
    const ports = testPorts()
    const dir = '/projects/keeper-find'
    for (const event of KEEPER_EVENTS) await ports.store.append(folderKey(dir), event)
    const app = new Drillmaster(ports)
    const find = async (args: Record<string, unknown>) => (await app.callTool(dir, 'work_item_find', args)).structuredContent as { items: Row[]; not_shown: Record<string, number> }
    expect((await find({ keys: ['#118'] })).items.map((row) => row.work_item_id)).toEqual(['wi_gh118'])
    expect((await find({ keys: ['kee-12'] })).items.map((row) => row.work_item_id)).toEqual(['wi_kee12'])
    expect((await find({ text: 'ctrl+a' })).items.map((row) => row.work_item_id)).toEqual(['wi_new'])
    expect((await find({ text: 'dark mode' })).items.map((row) => row.work_item_id).sort()).toEqual(['wi_dark1', 'wi_dark2'])
    expect((await find({ keys: ['KEE-40'] })).items).toEqual([expect.objectContaining({ work_item_id: 'wi_nopm', state: 'delivered', waiting: 'post_mortem' })])
    const open = await find({})
    expect(open.items.map((row) => row.work_item_id)).not.toContain('wi_done')
    expect(open.not_shown.delivered).toBeGreaterThanOrEqual(1)
  })

  it('lists an abandoned work item that holds its key, found by key with no states', async () => {
    const { json, start, abandon } = await project('/projects/find-abandoned')
    const { id } = await start('KEE-1', 'Login page')
    await abandon(id, 's_KEE-1')
    const rows = (await json('work_item_find', { keys: ['KEE-1'] })).items as Row[]
    expect(rows.map((row) => row.work_item_id)).toEqual([id])
  })

  it('refuses an unknown at entry and label name, and values the schema does not list', async () => {
    const { tool } = await project('/projects/find-refusals')
    expect(textOf(await tool('work_item_find', { at: ['9'] }))).toMatch(/There is no stage or step "9"[^]*1 build \(1\.1 write it\); 2 review \(2\.1 Owner approves\)/)
    expect(textOf(await tool('work_item_find', { labels: { nonsense: true } }))).toMatch(/no label "nonsense"[^]*bug/)
    expect((await tool('work_item_find', { states: ['open'] })).isError).toBe(true)
    expect((await tool('work_item_find', { waiting: ['someone'] })).isError).toBe(true)
    expect((await tool('work_item_find', { limit: 201 })).isError).toBe(true)
    expect((await tool('work_item_find', { query: 'x' })).isError).toBe(true)
  })

  it('a stale Owner wait says so; work_item_status reads what Owner said', async () => {
    const { json, start, toOwnerGate } = await project('/projects/find-owner')
    const { token } = await start('KEE-2', 'Release notes')
    await toOwnerGate(token)
    const found = await json('work_item_find', { waiting: ['owner'] })
    expect(found.items.map((row: Row) => row.key)).toEqual(['KEE-2'])
    expect(found.note).toMatch(/Owner may have answered in chat since; work_item_status reads it/)
  })

  it('a refusal that lists work items points to work_item_find', async () => {
    const { tool, start } = await project('/projects/find-pointer')
    await start('KEE-3', 'Export')
    expect(textOf(await tool('work_item_resume', { key: 'KEE-99' }))).toMatch(/work_item_find finds work items by words, in any state\.$/)
    expect(textOf(await tool('work_item_resume', { work_item_id: 'wi_nothing' }))).toMatch(/work_item_find finds work items by words, in any state\.$/)
    expect(textOf(await tool('work_item_start', { key: 'KEE-3', title: 'again', description: 'd' }))).toMatch(/work_item_find finds work items by words, in any state\.$/)
  })
})

describe('workflow_find, as a tool', () => {
  it('returns a rule with the steps that check it, and refuses a call with neither refs nor text', async () => {
    const { json, tool } = await project('/projects/workflow-find')
    expect(await json('workflow_find', { refs: ['rule test 1.1'] })).toEqual({
      version: '1.0.0',
      parts: [{ kind: 'rule', ref: 'rule test 1.1', policy: 'policy test', rule: 'the tests pass', verified_by: 'running npm test', checked_by: [{ ref: 'step 1.1', name: 'write it', gate: 'self' }] }],
    })
    expect((await json('workflow_find', { text: 'owner' })).parts.map((part: { ref: string }) => part.ref)).toEqual(['stage 2', 'step 2.1'])
    expect(textOf(await tool('workflow_find', {}))).toMatch(/workflow_get describes the whole workflow/)
    expect(textOf(await tool('workflow_find', { refs: ['tool work_item_gate'] }))).toMatch(/names a Drillmaster tool/)
    expect(textOf(await tool('workflow_find', { refs: ['rule test 9.9'] }))).toMatch(/There is no rule "test 9\.9" in workflow 1\.0\.0/)
    expect((await json('workflow_find', { refs: ['stage 1'], version: 1 })).version).toBe('1.0.0')
  })
})

describe('work_item_status by token, key or work item id', () => {
  it('reads an open work item by key and by id as by token', async () => {
    const { json, start } = await project('/projects/status-open')
    const { token, id } = await start('KEE-4', 'Speed up CI')
    const byToken = await json('work_item_status', { token })
    expect(await json('work_item_status', { key: 'kee-4' })).toEqual(byToken)
    expect(await json('work_item_status', { work_item_id: id })).toEqual(byToken)
    expect(byToken).toMatchObject({ work_item_id: id, key: 'KEE-4', status: 'active', stage: 1, step: 1 })
  })

  it('with step or stage, also what was captured there', async () => {
    const { json, start } = await project('/projects/status-step')
    const { token } = await start('KEE-5', 'Export')
    await json('work_item_report', { token, kind: 'decision', text: 'halfway', why: 'it is' })
    expect((await json('work_item_status', { key: 'KEE-5', step: '1.1' })).captured.reports).toEqual([expect.objectContaining({ text: 'halfway' })])
    expect((await json('work_item_status', { key: 'KEE-5', stage: '1' })).captured.reports).toHaveLength(1)
  })

  it('by key: the open item, else the abandoned one that keeps the key, else the delivered one', async () => {
    const { json, start, toOwnerGate, deliver, ownerApproves, tool, abandon } = await project('/projects/status-ranks')
    // Two delivered items with KEE-6, then an abandoned one.
    for (const title of ['first try', 'second try']) {
      const { token, id } = await start('KEE-6', title)
      await toOwnerGate(token)
      await ownerApproves(id, `s_KEE-6`)
      await json('work_item_status', { token })
      await deliver(token)
    }
    expect(textOf(await tool('work_item_status', { key: 'KEE-6' }))).toMatch(/^Several work items have key KEE-6[^]*first try[^]*second try[^]*Name one by its work_item_id instead\.$/)
    const open = await start('KEE-6', 'third try')
    expect(await json('work_item_status', { key: 'KEE-6' })).toMatchObject({ work_item_id: open.id, status: 'active' })
    await abandon(open.id, 's_KEE-6')
    expect(await json('work_item_status', { key: 'KEE-6' })).toMatchObject({ work_item_id: open.id, status: 'abandoned', abandoned: expect.objectContaining({ why: 'Owner went another way' }) })
    expect(await json('work_item_status', { work_item_id: open.id })).toMatchObject({ status: 'abandoned' })
  })

  it('by key: only delivered items with it, one of them answers; no item with it is refused', async () => {
    const { json, start, toOwnerGate, deliver, ownerApproves, tool } = await project('/projects/status-delivered')
    const { token, id } = await start('KEE-7', 'done before')
    await toOwnerGate(token)
    await ownerApproves(id, 's_KEE-7')
    await json('work_item_status', { token })
    await deliver(token)
    expect(await json('work_item_status', { key: 'KEE-7' })).toMatchObject({ work_item_id: id, status: 'delivered' })
    expect(await json('work_item_status', { work_item_id: id })).toMatchObject({ status: 'delivered' })
    expect(textOf(await tool('work_item_status', { key: 'KEE-8' }))).toBe('No work item has key KEE-8. work_item_find finds work items by words, in any state.')
    expect(textOf(await tool('work_item_status', { work_item_id: 'wi_nothing' }))).toBe('There is no work item wi_nothing. work_item_find finds work items by words, in any state.')
  })

  it('refuses neither, or two, of token, key and work_item_id; and a voided token', async () => {
    const { tool, start, app } = await project('/projects/status-args')
    const { token, id } = await start('KEE-9', 'Args')
    expect(textOf(await tool('work_item_status', {}))).toMatch(/^Name the work item by exactly one of `token`, `key` and `work_item_id`/)
    expect(textOf(await tool('work_item_status', { token, key: 'KEE-9' }))).toMatch(/, not token and key\.$/)
    await tool('work_item_resume', { work_item_id: id })
    const voided = await tool('work_item_status', { token })
    expect(voided.isError).toBe(true)
    expect(textOf(voided)).toMatch(/^Unknown token/)
    expect((await app.state('/projects/status-args')).workItems[id]!.status).toBe('active')
  })

  it("Owner's approval said in chat is decided alike by token, by key and by id", async () => {
    for (const by of ['token', 'key', 'work_item_id'] as const) {
      const dir = `/projects/status-decides-${by}`
      const { json, start, toOwnerGate, ownerApproves } = await project(dir)
      const { token, id } = await start('KEE-10', 'Approve me')
      await toOwnerGate(token)
      await ownerApproves(id, 's_KEE-10')
      const status = await json('work_item_status', by === 'token' ? { token } : by === 'key' ? { key: 'KEE-10' } : { work_item_id: id })
      expect(status.decided_in_chat).toEqual([expect.stringMatching(/^Owner approved the Owner gate of step 2\.1 in chat/)])
      expect(status).toMatchObject({ pending_gate: null, gates_done: true })
      // The session working on it sees the gate passed, with the same token.
      const own = await json('work_item_status', { token })
      expect(own).not.toHaveProperty('decided_in_chat')
      expect(own).toMatchObject({ pending_gate: null, gates_done: true, last_verdict: expect.objectContaining({ accepted: true, by: 'owner' }) })
    }
  })

  it('a status call by key from a session on another work item takes nothing up', async () => {
    const { app, json, start, tool } = await project('/projects/status-other')
    const a = await start('KEE-11', 'Item A', 's_a')
    const b = await start('KEE-12', 'Item B', 's_b')
    const beforeState = await app.state('/projects/status-other')
    const before = beforeState.workItems[b.id]!
    const tracesOfA = beforeState.workItems[a.id]!.traces
    const status = await tool('work_item_status', { key: 'KEE-12' })
    await app.hook('/projects/status-other', 'PostToolUse', { session_id: 's_a', tool_name: 'mcp__drillmaster__work_item_status', tool_input: { key: 'KEE-12' }, tool_response: status.structuredContent })
    const after = await app.state('/projects/status-other')
    expect(after.workItems[b.id]!.sessions).toEqual(before.sessions)
    expect(after.workItems[b.id]!.traces).toBe(before.traces)
    // The call is traced on the caller's own work item.
    expect(after.workItems[a.id]!.traces).toBe(tracesOfA + 1)
    expect(await json('work_item_status', { token: b.token })).toMatchObject({ work_item_id: b.id })
  })
})

describe('the find tools only read', () => {
  it('a find result full of work item ids binds no session', async () => {
    const { app, json, start } = await project('/projects/find-binds-nothing')
    const { id } = await start('KEE-13', 'Bound elsewhere', 's_one')
    const found = await json('work_item_find', {})
    await app.hook('/projects/find-binds-nothing', 'PostToolUse', { session_id: 's_two', tool_name: 'mcp__drillmaster__work_item_find', tool_input: {}, tool_response: found })
    const events: readonly DrillmasterEvent[] = await app.events('/projects/find-binds-nothing')
    expect(events.filter((event) => event.type === 'session_bound' && event.session_id === 's_two')).toEqual([])
    expect((await app.state('/projects/find-binds-nothing')).workItems[id]!.sessions).toEqual(['s_one'])
  })

  it("a query_logs call in a session on a work item is no activity on it (issue #74)", async () => {
    const { app, json, start } = await project('/projects/find-query-logs')
    const dir = '/projects/find-query-logs'
    const item = await start('#1', 'the work', 's1')
    const lastActivity = async () => ((await json('work_item_find', { keys: ['#1'] })).items as { last_activity: string }[])[0]!.last_activity
    const before = await lastActivity()
    for (const hook of ['PreToolUse', 'PostToolUse']) await app.hook(dir, hook, { session_id: 's1', tool_name: 'mcp__plugin_drillmaster_drillmaster__query_logs', tool_use_id: 'tu_q', tool_input: { kinds: ['gate_verdict'] }, tool_response: {} })
    expect(await lastActivity()).toBe(before)
    // Work on the item is activity, so the check above can fail.
    await app.hook(dir, 'PostToolUse', { session_id: 's1', tool_name: 'Bash', tool_use_id: 'tu_b', tool_input: { command: 'ls' }, tool_response: { stdout: '' } })
    expect(await lastActivity()).not.toBe(before)
    expect(item.id).toBeTruthy()
  })

  it('each find tool description names every argument', () => {
    for (const name of ['work_item_find', 'workflow_find', 'work_item_status']) {
      const tool = TOOLS.find((candidate) => candidate.name === name)!
      for (const argument of Object.keys(tool.inputSchema.properties)) expect(tool.description, `${name} names ${argument}`).toContain(`\`${argument}\``)
    }
  })
})
