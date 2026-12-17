import { appendFile, mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { Drillmaster } from '../../src/app.js'
import type { DrillmasterEvent, TokensUsed } from '../../src/core/events.js'
import { eventFolder } from '../../src/core/repositoryLayout.js'
import { buildMeasuresPrompt } from '../../src/core/retro.js'
import { workItemPageView, workItemsListView } from '../../src/core/workItemPage.js'
import { workflowZero } from '../../src/core/workflow.js'
import { EMPTY_POST_MORTEM, OBJECTIVE, seedWorkflow, tempDir, testPorts } from '../helpers.js'

const DIR = '/projects/tokens'
const SESSION = '4e9f8906-aaaa-bbbb-cccc-000000000001'
const START = 'mcp__plugin_drillmaster_drillmaster__work_item_start'

/** A reply as Claude Code writes it: one line per content block, each with the reply's usage. */
const replyLines = (id: string, at: string, output: number, extra: Record<string, unknown> = {}) =>
  [0, 1]
    .map((block) =>
      JSON.stringify({
        type: 'assistant',
        isSidechain: false,
        timestamp: new Date(Date.parse(at) + block).toISOString(),
        message: { id, model: 'claude-opus-5-5', role: 'assistant', content: [{ type: 'text', text: 'x' }], usage: { input_tokens: 3, output_tokens: output, cache_read_input_tokens: 100, cache_creation_input_tokens: 0, speed: 'standard' } },
        ...extra,
      }),
    )
    .map((line) => `${line}\n`)
    .join('')

const later = (at: string, ms = 200) => new Date(Date.parse(at) + ms).toISOString()

let cleanup: (() => Promise<void>) | undefined
afterEach(async () => {
  await cleanup?.()
  cleanup = undefined
})

async function project() {
  const temp = await tempDir('tokens')
  cleanup = temp.remove
  const transcript = path.join(temp.dir, `${SESSION}.jsonl`)
  await writeFile(transcript, `${JSON.stringify({ type: 'user', message: { content: 'do issue #1' } })}\n`)
  const ports = testPorts()
  await seedWorkflow(ports, DIR, workflowZero(OBJECTIVE as never, []))
  const app = new Drillmaster(ports)
  const hook = async (name: string, payload: Record<string, unknown> = {}) => {
    await app.hook(DIR, name, { session_id: SESSION, transcript_path: transcript, ...payload })
    await app.idle()
  }
  const lastAt = async () => (await app.events(DIR)).at(-1)!.at
  const tokensUsed = async () => (await app.events(DIR)).filter((event): event is TokensUsed => event.type === 'tokens_used')
  return { app, ports, hook, transcript, dir: temp.dir, lastAt, tokensUsed }
}

describe("Agent's tokens, read from the session's transcripts (issue #69)", () => {
  it('records where the transcript is, and books only the replies on the work item, once each, with its subagents', async () => {
    const { app, hook, transcript, dir, lastAt, tokensUsed } = await project()
    await hook('SessionStart', { source: 'startup' })
    const registered = (await app.events(DIR)).find((event) => event.type === 'session_transcript')!
    expect(registered).toMatchObject({ session_id: SESSION, path: transcript })
    expect(eventFolder(registered as DrillmasterEvent)).toBe('sessions')

    await appendFile(transcript, replyLines('msg_before', later(await lastAt()), 50))
    await hook('UserPromptSubmit', { prompt: 'do issue #1' })
    const started = await app.callTool(DIR, 'work_item_start', { key: '#1', title: 'the work item under test', description: 'CSV export' })
    await hook('PostToolUse', { tool_name: START, tool_response: started.content })
    await appendFile(transcript, replyLines('msg_on', later(await lastAt()), 7))
    const subagents = path.join(dir, SESSION, 'subagents')
    await mkdir(subagents, { recursive: true })
    await writeFile(path.join(subagents, 'agent-a1.jsonl'), replyLines('msg_sub', later(await lastAt()), 11, { isSidechain: true }))
    await hook('Stop')

    const reads = await tokensUsed()
    expect(reads.map((read) => [read.transcript, read.work_item_id, read.parts.map((part) => [part.work_item_id, part.closed, part.usage.map((bucket) => [bucket.model, bucket.output, bucket.replies])])])).toEqual([
      ['session', 'wi_1', [['wi_1', false, [['claude-opus-5-5', 7, 1]]]]],
      ['agent-a1', 'wi_1', [['wi_1', false, [['claude-opus-5-5', 11, 1]]]]],
    ])
    expect(eventFolder(reads[0]!)).toBe('items/wi_1/events')

    // Nothing new: nothing recorded. More lines: only those.
    await hook('Stop')
    expect(await tokensUsed()).toHaveLength(2)
    await appendFile(transcript, replyLines('msg_more', later(await lastAt()), 5))
    await hook('Stop')
    const more = (await tokensUsed()).slice(2)
    expect(more.map((read) => [read.transcript, read.read.from === reads[0]!.read.offset, read.parts[0]!.usage[0]!.output])).toEqual([['session', true, 5]])
  })

  it('marks the replies after the delivery, and reads to the end when the session ends', async () => {
    const { app, hook, transcript, lastAt, tokensUsed } = await project()
    await hook('SessionStart', { source: 'startup' })
    const started = await app.callTool(DIR, 'work_item_start', { key: '#1', title: 'the work item under test', description: 'CSV export' })
    await hook('PostToolUse', { tool_name: START, tool_response: started.content })
    const { agent_token: token } = started.structuredContent as { agent_token: string }
    await app.callTool(DIR, 'work_item_gate', { token, step: '0.1', text: 'CSV export' })
    await appendFile(transcript, replyLines('msg_work', later(await lastAt()), 9))
    await app.callTool(DIR, 'work_item_deliver', { token, post_mortem: EMPTY_POST_MORTEM })
    await app.idle()
    await appendFile(transcript, replyLines('msg_after', later(await lastAt()), 4))
    await hook('SessionEnd', { reason: 'exit' })
    const parts = (await tokensUsed()).flatMap((read) => read.parts.map((part) => [part.work_item_id, part.closed, part.usage[0]!.output]))
    expect(parts).toEqual([
      ['wi_1', false, 9],
      ['wi_1', true, 4],
    ])
    expect((await app.events(DIR)).some((event) => event.type === 'work_trace' && event.hook === 'SessionEnd')).toBe(true)

    // The item's page shows them, the part after the delivery apart; the project's total has both.
    const events = await app.events(DIR)
    const page = workItemPageView(events, 'wi_1')!
    expect(page.tokens.agent).toMatchObject({ tokens: 9 + 3 + 100, lines: [{ model: 'claude-opus-5-5', replies: 1, kinds: { input: 3, output: 9, cache_read: 100 } }] })
    expect(page.tokens.agent_after_delivery).toMatchObject({ tokens: 4 + 3 + 100 })
    expect(page.tokens.agent!.cost).toBeCloseTo((3 * 4 + 9 * 20 + 100 * 0.2) / 1_000_000, 12)
    expect(page.tokens.partial).toEqual([])
    expect(workItemsListView(events).tokens).toMatchObject({ items: 1, agent: { tokens: 112 + 107 } })
    expect((await app.callTool(DIR, 'workflow_get', {})).structuredContent).toMatchObject({ tokens: { items: 1, agent: { tokens: 219 } } })
    // The measures call reads the item's work, not its token records.
    const state = await app.state(DIR)
    expect(buildMeasuresPrompt(state.workItems.wi_1!, state.workflow!, events)).not.toContain('tokens_used')
  })

  it('reads at the next session start what a session left unread, and never a path of another shape', async () => {
    const { app, hook, transcript, lastAt, tokensUsed } = await project()
    await hook('SessionStart', { source: 'startup' })
    const started = await app.callTool(DIR, 'work_item_start', { key: '#1', title: 'the work item under test', description: 'CSV export' })
    await hook('PostToolUse', { tool_name: START, tool_response: started.content })
    await appendFile(transcript, replyLines('msg_crash', later(await lastAt()), 3))
    // The server stopped before the Stop hook: the next session's start reads it.
    await app.hook(DIR, 'SessionStart', { session_id: 'other-session', source: 'startup' })
    await app.idle()
    expect((await tokensUsed()).map((read) => read.parts[0]!.usage[0]!.output)).toEqual([3])

    await app.hook(DIR, 'Stop', { session_id: 'bad-session', transcript_path: transcript })
    await app.idle()
    expect((await app.events(DIR)).filter((event) => event.type === 'tokens_used' && event.session_id === 'bad-session')).toEqual([])
  })
})
