import { beforeEach, describe, expect, it } from 'vitest'
import { FolderResolver, folderKey } from '../../src/adapters/projects.js'
import { Drillmaster } from '../../src/app.js'
import { takeUpsOf } from '../../src/core/ownerInputs.js'
import { pendingOwnerQuestions, wordsKeyOf } from '../../src/core/questions.js'
import { lastMoveOf } from '../../src/core/work.js'
import { foldState } from '../../src/core/state.js'
import type { WorkflowDocument } from '../../src/core/workflow.js'
import { EMPTY_POST_MORTEM, OBJECTIVE, seedWorkflow, testPorts, TEST_REPOSITORY, WORKFLOW_3 } from '../helpers.js'

// Issue #54: one session works on one work item at a time. A Drillmaster call finds its session by
// Claude Code's tool use id, from the PreToolUse trace its hook stored.
const WORKFLOW: WorkflowDocument = {
  ...WORKFLOW_3,
  stages: WORKFLOW_3.stages.map((stage) => ({ ...stage, steps: stage.steps.map((step) => ({ ...step, rules: [] })) })),
}
const TOOL = (name: string) => `mcp__plugin_drillmaster_drillmaster__${name}`

let ports: ReturnType<typeof testPorts>
let app: Drillmaster
let project = ''
let projectCount = 0
let callCount = 0

beforeEach(async () => {
  ports = testPorts()
  app = new Drillmaster(ports)
  project = `/projects/one-item-${++projectCount}`
  await seedWorkflow(ports, project, WORKFLOW)
})

const events = async () => (await ports.store.read(folderKey(project))) as any[]
const state = async () => foldState(await events())
const hook = (session: string, event: string, payload: Record<string, unknown> = {}) => app.hook(project, event, { session_id: session, ...payload })

/**
 * A Drillmaster call as Claude Code makes it: the PreToolUse hook, the MCP call with the same tool
 * use id, and the PostToolUse hook with the answer. `agent` makes it a subagent's call, whose hooks
 * carry the parent's session id. `postToolUse` false leaves the PostToolUse hook out, as when it is late.
 */
async function call(session: string | null, name: string, args: Record<string, unknown>, options: { agent?: string; postToolUse?: boolean } = {}) {
  const toolUseId = `toolu_${++callCount}`
  const ids = { tool_use_id: toolUseId, ...(options.agent ? { agent_id: options.agent, agent_type: 'general-purpose' } : {}) }
  if (session) await hook(session, 'PreToolUse', { tool_name: TOOL(name), tool_input: args, ...ids })
  const result = await app.callTool(project, name, args, toolUseId)
  const text = result.content[0]!.text as string
  const value = result.isError ? undefined : (result.structuredContent as any)
  if (session && options.postToolUse !== false) await hook(session, 'PostToolUse', { tool_name: TOOL(name), tool_input: args, tool_response: [{ type: 'text', text }], ...ids })
  return { error: result.isError === true, text, value }
}
const start = (session: string | null, key: string, options: { agent?: string; postToolUse?: boolean } = {}) =>
  call(session, 'work_item_start', { key, title: `work on ${key}`, description: `work on ${key}` }, options)
const resume = (session: string | null, key: string, options: { postToolUse?: boolean } = {}) => call(session, 'work_item_resume', { key }, options)

describe('a call finds its session by its tool use id (issue #54)', () => {
  it('stamps the session on every event the call writes, and the start holds the item before any PostToolUse', async () => {
    const started = await start('s1', 'KEE-1', { postToolUse: false })
    expect(started.error).toBe(false)
    const written = (await events()).filter((event) => event.type !== 'work_trace' && event.type !== 'session_registered' && !String(event.id).startsWith('seed_'))
    expect(written.length).toBeGreaterThan(0)
    expect(written.every((event) => event.session_id === 's1')).toBe(true)
    const now = await state()
    expect(now.workItems[started.value.work_item_id]!.held_by).toBe('s1')
    expect(now.sessions.s1!.work_item_id).toBe(started.value.work_item_id)
  })

  it("puts a subagent's trace that lands before the take-up's PostToolUse on the item taken up", async () => {
    const toolUseId = 'toolu_sub'
    await hook('s1', 'PreToolUse', { tool_name: TOOL('work_item_start'), tool_input: {}, tool_use_id: toolUseId })
    const started = await app.callTool(project, 'work_item_start', { key: 'KEE-1', title: 't', description: 'd' }, toolUseId)
    await hook('s1', 'PreToolUse', { tool_name: 'Bash', tool_input: { command: 'ls' }, agent_id: 'a1', agent_type: 'general-purpose' })
    await hook('s1', 'PostToolUse', { tool_name: TOOL('work_item_start'), tool_input: {}, tool_response: [{ type: 'text', text: started.content[0]!.text }], tool_use_id: toolUseId })
    const id = (started.structuredContent as any).work_item_id
    const traces = (await events()).filter((event) => event.type === 'work_trace')
    expect(traces.map((trace) => [trace.tool, trace.work_item_id])).toEqual([
      [TOOL('work_item_start'), null],
      ['Bash', id],
      [TOOL('work_item_start'), id],
    ])
    expect(takeUpsOf(await events(), id)).toHaveLength(1)
  })

  it('a session resuming the item it holds still counts as a take-up', async () => {
    const started = await start('s1', 'KEE-1')
    await resume('s1', 'KEE-1')
    expect(takeUpsOf(await events(), started.value.work_item_id)).toHaveLength(2)
  })

  it('a call whose id has no trace goes ahead without a session, and the PostToolUse hook binds it as before', async () => {
    const started = await start(null, 'KEE-1')
    expect(started.error).toBe(false)
    expect((await events()).find((event) => event.type === 'work_item_started').session_id).toBeUndefined()
    await hook('s1', 'PostToolUse', { tool_name: TOOL('work_item_start'), tool_input: {}, tool_response: [{ type: 'text', text: started.text }] })
    expect((await state()).workItems[started.value.work_item_id]!.held_by).toBe('s1')
  })

  it('workflow_setup with a tool use id in a folder that is no project yet still sets up', async () => {
    const made = new Set<string>()
    class NewFolders extends FolderResolver {
      override resolve(projectDir: string) {
        return made.has(projectDir) ? super.resolve(projectDir) : (undefined as never)
      }
      override async link(projectDir: string, repository: Parameters<FolderResolver['link']>[1]) {
        made.add(projectDir)
        return super.link(projectDir, repository)
      }
    }
    const fresh = new Drillmaster({ ...testPorts(), projects: new NewFolders() })
    const result = await fresh.callTool('/projects/new-folder', 'workflow_setup', { objective: OBJECTIVE.text, measures: OBJECTIVE.measures, drillmaster_repository: TEST_REPOSITORY }, 'toolu_setup')
    expect(result.isError ?? false).toBe(false)
  })
})

describe('one session works on one work item at a time (issue #54)', () => {
  it('refuses a start while the session holds another item, naming it by key and title, and records the refusal', async () => {
    const first = await start('s1', 'KEE-1')
    const second = await start('s1', 'KEE-2')
    expect(second.error).toBe(true)
    expect(second.text).toContain('KEE-1')
    expect(second.text).toContain('work on KEE-1')
    expect(second.text).toContain('One session works on one work item at a time.')
    expect(second.text).toContain('work_item_stop')
    expect(second.text).not.toMatch(/wi_\w+/)
    const refused = (await events()).filter((event) => event.type === 'take_up_refused')
    expect(refused).toEqual([expect.objectContaining({ session_id: 's1', tool: 'work_item_start', key: 'KEE-2', held: { work_item_id: first.value.work_item_id, key: 'KEE-1' } })])
    expect((await events()).some((event) => event.type === 'labels_needed')).toBe(false)
    expect(Object.values((await state()).workItems).map((item) => item.key)).toEqual(['KEE-1'])
  })

  it("refuses a subagent's start: it shares its parent's session", async () => {
    await start('s1', 'KEE-1')
    const bySubagent = await start('s1', 'KEE-2', { agent: 'a1' })
    expect(bySubagent.error).toBe(true)
    expect(bySubagent.text).toContain('One session works on one work item at a time.')
  })

  it('refuses a resume of another item, before an unknown key is refused, and records the item it named', async () => {
    await start('s1', 'KEE-1')
    const other = await start('s2', 'KEE-2')
    const refused = await resume('s1', 'KEE-2')
    expect(refused.error).toBe(true)
    expect(refused.text).toContain('KEE-1')
    expect((await events()).filter((event) => event.type === 'take_up_refused')).toEqual([
      expect.objectContaining({ tool: 'work_item_resume', key: 'KEE-2', work_item_id: other.value.work_item_id }),
    ])
    const unknown = await resume('s1', 'KEE-99')
    expect(unknown.text).toContain('One session works on one work item at a time.')
  })

  it('lets the session resume the item it holds, and its answer says the session holds it', async () => {
    await start('s1', 'KEE-1')
    const again = await resume('s1', 'KEE-1')
    expect(again.error).toBe(false)
    expect(again.text).toContain('This session now holds KEE-1')
    expect(again.text).not.toContain('was held by another session')
  })

  it('lets another session take an item over, says so, and moves the old holder off it', async () => {
    const first = await start('s1', 'KEE-1')
    await hook('s1', 'Stop')
    const taken = await resume('s2', 'KEE-1')
    expect(taken.error).toBe(false)
    expect(taken.text).toMatch(/KEE-1 was held by another session, last active .*; its token is now void/)
    expect((await events()).find((event) => event.type === 'work_item_resumed')).toMatchObject({ session_id: 's2', took_over_from: 's1' })
    const now = await state()
    expect(now.workItems[first.value.work_item_id]!.held_by).toBe('s2')
    expect(now.sessions.s1!.left).toMatchObject({ how: 'taken_over' })
    // The old holder is free to take up other work.
    expect((await start('s1', 'KEE-2')).error).toBe(false)
  })

  it('says the held item waits on Owner, when it does', async () => {
    const first = await start('s1', 'KEE-1')
    // Build's two self gates pass; review's Owner gate then waits on Owner.
    const token = first.value.agent_token
    await call('s1', 'work_item_gate', { token, step: '1.1', text: 'green', self_check_report: [] })
    await call('s1', 'work_item_gate', { token, step: '1.2', text: 'PR text', self_check_report: [] })
    const gated = await call('s1', 'work_item_gate', { token, step: '2.1', text: 'PR 12' })
    expect(gated.error).toBe(false)
    const refused = await start('s1', 'KEE-2')
    expect(refused.text).toContain("KEE-1 waits for Owner's gate; Owner can decide it here now, or stop KEE-1 first to work on something else and decide it after KEE-1 is resumed.")
  })

  it('safety net: a session the hook binds to another item while it holds one leaves the first, stopped implicitly', async () => {
    const first = await start(null, 'KEE-1')
    await hook('s1', 'PostToolUse', { tool_name: TOOL('work_item_start'), tool_input: {}, tool_response: [{ type: 'text', text: first.text }] })
    const second = await start(null, 'KEE-2')
    await hook('s1', 'PostToolUse', { tool_name: TOOL('work_item_start'), tool_input: {}, tool_response: [{ type: 'text', text: second.text }] })
    const all = await events()
    const stopIndex = all.findIndex((event) => event.type === 'work_item_stopped')
    expect(all[stopIndex]).toMatchObject({ work_item_id: first.value.work_item_id, implicit: 'switched', session_id: 's1', why: 'This session took up KEE-2 without stopping it' })
    expect(all[stopIndex + 1]).toMatchObject({ type: 'session_bound', work_item_id: second.value.work_item_id })
    expect(all[stopIndex + 2]).toMatchObject({ type: 'work_trace', hook: 'PostToolUse' })
    const now = await state()
    expect(now.workItems[first.value.work_item_id]!.held_by).toBeNull()
    expect(now.workItems[second.value.work_item_id]!.held_by).toBe('s1')
  })
})

describe('the session brief (issue #54)', () => {
  const brief = async (session: string, source = 'resume') => {
    const outcome = (await hook(session, 'SessionStart', { source })) as any
    return outcome.output.hookSpecificOutput.additionalContext as string
  }

  it('tells a session that holds an item, one that was taken over, and a new one', async () => {
    await start('s1', 'KEE-1')
    expect(await brief('s1')).toContain('This session holds it: one session works on one work item at a time.')
    await resume('s2', 'KEE-1')
    expect(await brief('s1')).toContain('KEE-1 was taken up in another session; this session holds no work item.')
    expect(await brief('s3', 'startup')).toContain('One session works on one work item at a time.')
  })
})

/** Takes KEE-1 in `session` to its Owner gate, review's step 2.1. */
async function toOwnerGate(session: string) {
  const item = await start(session, 'KEE-1')
  const token = item.value.agent_token as string
  await call(session, 'work_item_gate', { token, step: '1.1', text: 'green', self_check_report: [] })
  await call(session, 'work_item_gate', { token, step: '1.2', text: 'PR text', self_check_report: [] })
  await call(session, 'work_item_gate', { token, step: '2.1', text: 'PR 12' })
  return { id: item.value.work_item_id as string, token }
}
const ownerSays = (session: string, prompt: string) => hook(session, 'UserPromptSubmit', { prompt })
const gateQuestion = async () => wordsKeyOf(pendingOwnerQuestions(await state()).find((question) => question.kind === 'owner_gate')!)
const stop = (session: string, token: string, why = 'waiting on the API team') => call(session, 'work_item_stop', { token, why })

describe('work_item_stop (issue #54)', () => {
  it('stops work on the item, which stays open, and another session resumes it', async () => {
    const item = await start('s1', 'KEE-1')
    const stopped = await stop('s1', item.value.agent_token)
    expect(stopped.error).toBe(false)
    expect(stopped.text).toContain('Work item KEE-1 is stopped at step 1.1. This session holds no work item now: start or resume one.')
    expect(stopped.text).toContain('KEE-1 stays open; any session resumes it with work_item_resume({key: "KEE-1"}).')
    expect(stopped.text).not.toContain("Owner's words on it count only")
    const now = await state()
    expect(now.workItems[item.value.work_item_id]).toMatchObject({ status: 'active', held_by: null, stopped: expect.objectContaining({ why: 'waiting on the API team' }) })
    expect((await events()).find((event) => event.type === 'work_item_stopped')).toMatchObject({ session_id: 's1', stage: 1, step: 1 })
    // s1 is free; s2 resumes KEE-1, which is no take-over.
    expect((await start('s1', 'KEE-2')).error).toBe(false)
    const resumed = await resume('s2', 'KEE-1')
    expect(resumed.error).toBe(false)
    expect(resumed.text).not.toContain('was held by another session')
    expect((await state()).workItems[item.value.work_item_id]).toMatchObject({ held_by: 's2', stopped: null })
  })

  it('work_item_status says a held item is held, and a stopped one stopped', async () => {
    const item = await start('s1', 'KEE-1')
    const held = await call('s2', 'work_item_status', { key: 'KEE-1' })
    expect(held.value.held).toMatch(/^held by a session, last active /)
    expect(held.value.stopped).toBeUndefined()
    await stop('s1', item.value.agent_token)
    const stopped = await call('s2', 'work_item_status', { key: 'KEE-1' })
    expect(stopped.value.stopped).toMatch(/^stopped .*: waiting on the API team$/)
    expect(stopped.value.held).toBeUndefined()
  })

  it('refuses the token calls that do work on a stopped item, but not status and update', async () => {
    const item = await start('s1', 'KEE-1')
    const token = item.value.agent_token
    await stop('s1', token)
    const refused = 'You stopped work item KEE-1 (waiting on the API team). Resume it (work_item_resume) to go on.'
    expect((await call('s1', 'work_item_report', { token, kind: 'assumption', text: 'x' })).text).toBe(refused)
    expect((await call('s1', 'work_item_gate', { token, step: '1.1', text: 'green', self_check_report: [] })).text).toBe(refused)
    expect((await call('s1', 'work_item_skip', { token, step: '1.1', why: 'w' })).text).toBe(refused)
    expect((await call('s1', 'work_item_deliver', { token, post_mortem: EMPTY_POST_MORTEM })).text).toBe(refused)
    expect((await call('s1', 'work_item_status', { token })).error).toBe(false)
    expect((await call('s1', 'work_item_update', { token, patch: { title: 'new title' } })).error).toBe(false)
  })

  it('refuses an empty why, an unknown token, a closed item and one already stopped', async () => {
    const item = await start('s1', 'KEE-1')
    const token = item.value.agent_token
    expect((await stop('s1', token, '  ')).error).toBe(true)
    expect((await stop('s1', 'secret_nope')).error).toBe(true)
    await stop('s1', token)
    const again = await stop('s1', token)
    expect(again.error).toBe(true)
    expect(again.text).toMatch(/^Work on KEE-1 is already stopped, at .*: waiting on the API team/)
    const abandoned = await start('s3', 'KEE-3')
    await ownerSays('s3', 'abandon KEE-3')
    // An abandon needs Owner's words; a refused one leaves nothing closed to test, so seed the close.
    await ports.store.append(folderKey(project), { id: 'ab', at: '2026-11-09T12:00:00Z', type: 'work_item_abandoned', work_item_id: abandoned.value.work_item_id, why: 'w', quote: 'q', owner_words: 'x', stage: 1, step: 1 } as never)
    const closed = await stop('s3', abandoned.value.agent_token)
    expect(closed.error).toBe(true)
    expect(closed.text).toContain('abandoned')
  })

  it("an Owner gate waits through a stop: Owner's yes in the stopped session decides nothing, and decides it after a resume", async () => {
    const item = await toOwnerGate('s1')
    const stopped = await stop('s1', item.token)
    expect(stopped.text).toContain("Owner's words on it count only in a session on KEE-1: Owner decides it after KEE-1 is resumed.")
    await ownerSays('s1', `decide ${await gateQuestion()}: accepted`)
    expect((await call('s1', 'work_item_status', { work_item_id: item.id })).value.decided_in_chat).toBeUndefined()
    expect((await state()).workItems[item.id]!.pending_gate).not.toBeNull()
    const resumed = await resume('s2', 'KEE-1')
    await ownerSays('s2', `decide ${await gateQuestion()}: accepted`)
    const status = await call('s2', 'work_item_status', { token: resumed.value.agent_token })
    expect(status.value.decided_in_chat).toHaveLength(1)
    expect((await state()).workItems[item.id]!.pending_gate).toBeNull()
    // The verdict names where Owner said it, and the call that read it.
    expect((await events()).find((event) => event.type === 'gate_verdict' && event.by === 'owner')).toMatchObject({ owner_session_id: 's2', session_id: 's2' })
  })

  it("Owner's words before the stop decide the gate in the stop's own reading, and the answer says so", async () => {
    const item = await toOwnerGate('s1')
    await ownerSays('s1', `decide ${await gateQuestion()}: accepted`)
    const stopped = await stop('s1', item.token)
    expect(stopped.error).toBe(false)
    expect(stopped.value.decided_in_chat).toHaveLength(1)
    expect(stopped.text).not.toContain("Owner's words on it count only")
    expect((await state()).workItems[item.id]!.pending_gate).toBeNull()
  })

  it('a stopped item is abandoned on Owner words from before the stop, from another session', async () => {
    const item = await start('s1', 'KEE-1')
    await ownerSays('s1', `decide item_abandon ${item.value.work_item_id} ${lastMoveOf(await events(), item.value.work_item_id)}: accepted`)
    await stop('s1', item.value.agent_token)
    const abandoned = await call('s2', 'work_item_abandon', { key: 'KEE-1', why: 'Owner dropped it', post_mortem: EMPTY_POST_MORTEM })
    expect(abandoned.error).toBe(false)
    expect((await state()).workItems[item.value.work_item_id]).toMatchObject({ status: 'abandoned', held_by: null })
  })

  it("Drillmaster's post mortem, written in the background after a delivery, names no session", async () => {
    const item = await toOwnerGate('s1')
    await ownerSays('s1', `decide ${await gateQuestion()}: accepted`)
    await call('s1', 'work_item_status', { token: item.token })
    const delivered = await call('s1', 'work_item_deliver', { token: item.token, post_mortem: EMPTY_POST_MORTEM })
    expect(delivered.error).toBe(false)
    await app.idle()
    const all = await events()
    expect(all.find((event) => event.type === 'work_item_delivered').session_id).toBe('s1')
    const byDrillmaster = all.filter((event) => event.type === 'post_mortem_written' && event.author === 'drillmaster')
    for (const event of byDrillmaster) expect(event.session_id).toBeUndefined()
  })
})
