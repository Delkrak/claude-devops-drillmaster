import { describe, expect, it } from 'vitest'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { ownerInputsOf, isFriction } from '../../src/core/ownerInputs.js'
import { toolUseIdOf } from '../../src/mcp/shim.js'
import { foldState, heldItemOf } from '../../src/core/state.js'
import { workflowZero } from '../../src/core/workflow.js'
import { OBJECTIVE, WORKFLOW_3 } from '../helpers.js'

// Issue #54: one session works on one work item at a time; work_item_stop releases it.
const at = (minute: number) => `2026-12-14T10:${String(minute).padStart(2, '0')}:00Z`
const w0 = workflowZero(OBJECTIVE as never)
let n = 0
const event = (fields: Record<string, unknown>, minute = 1) => ({ id: `x${n++}`, at: at(minute), ...fields }) as DrillmasterEvent
const seed = (): DrillmasterEvent[] => [
  { id: 'e0', at: at(0), type: 'project_initialized', dir: '/p', workflow: w0 },
  { id: 'e1', at: at(0), type: 'workflow_changed', workflow: WORKFLOW_3, reason: 'r' },
]
/** A start; with `session`, made by a call whose session was found (round 24). */
const started = (id: string, session?: string, key = id.toUpperCase()) =>
  event({ type: 'work_item_started', work_item_id: id, issue: `${key}: t`, key, title: 't', workflow_version: WORKFLOW_3.version, token_hash: `h_${id}`, stage: 1, step: 1, ...(session ? { session_id: session } : {}) })
const resumed = (id: string, session?: string, extra: Record<string, unknown> = {}) =>
  event({ type: 'work_item_resumed', work_item_id: id, token_hash: `h2_${id}`, ...(session ? { session_id: session } : {}), ...extra })
const bound = (session: string, id: string) => event({ type: 'session_bound', session_id: session, work_item_id: id })
const stopped = (id: string, fields: Record<string, unknown> = {}, minute = 3) => event({ type: 'work_item_stopped', work_item_id: id, why: 'parked', stage: 1, step: 1, ...fields }, minute)
const trace = (session: string, workItemId: string | null, fields: Record<string, unknown>) =>
  event({ type: 'work_trace', session_id: session, work_item_id: workItemId, stage: workItemId ? 1 : null, step: workItemId ? 1 : null, ...fields })
const prompt = (session: string, workItemId: string | null, words: string) => trace(session, workItemId, { hook: 'UserPromptSubmit', prompt: words })
const call = (session: string, workItemId: string | null, tool: string, hook: 'PreToolUse' | 'PostToolUse' = 'PreToolUse') =>
  trace(session, workItemId, { hook, tool: `mcp__plugin_drillmaster_drillmaster__${tool}` })

describe('which session holds a work item (issue #54)', () => {
  it('a take-up by the hook binds and holds, as before this round', () => {
    const state = foldState([...seed(), started('wi_a'), bound('s1', 'wi_a')])
    expect(state.workItems.wi_a!.held_by).toBe('s1')
    expect(state.sessions.s1!.work_item_id).toBe('wi_a')
    expect(heldItemOf(state, 's1')?.work_item_id).toBe('wi_a')
  })

  it('a take-up by a call that knew its session holds the item and moves the session onto it, before any hook', () => {
    const state = foldState([...seed(), started('wi_a', 's1')])
    expect(state.workItems.wi_a!.held_by).toBe('s1')
    expect(state.sessions.s1!.work_item_id).toBe('wi_a')
    expect(state.workItems.wi_a!.sessions).toEqual(['s1'])
  })

  it('a session that switched before this round holds only its latest item', () => {
    const state = foldState([...seed(), started('wi_a'), bound('s1', 'wi_a'), started('wi_b'), bound('s1', 'wi_b')])
    expect(state.workItems.wi_a!.held_by).toBeNull()
    expect(state.workItems.wi_b!.held_by).toBe('s1')
  })

  it('a stop releases the holding session and records why; the next resume clears it', () => {
    const atStop = foldState([...seed(), started('wi_a', 's1'), bound('s1', 'wi_a'), stopped('wi_a', { session_id: 's1' })])
    const item = atStop.workItems.wi_a!
    expect(item.held_by).toBeNull()
    expect(item.status).toBe('active')
    expect(item.stopped).toEqual({ at: at(3), why: 'parked', stage: 1, step: 1, implicit: null })
    expect(atStop.sessions.s1!.work_item_id).toBeNull()
    expect(atStop.sessions.s1!.left).toEqual({ work_item_id: 'wi_a', how: 'stopped', at: at(3) })
    expect(heldItemOf(atStop, 's1')).toBeUndefined()

    const again = foldState([...seed(), started('wi_a', 's1'), stopped('wi_a', { session_id: 's1' }), resumed('wi_a', 's2')])
    expect(again.workItems.wi_a!.stopped).toBeNull()
    expect(again.workItems.wi_a!.held_by).toBe('s2')
  })

  it('a stop from a session that does not hold the item still releases the one that does', () => {
    const state = foldState([...seed(), started('wi_a', 's1'), stopped('wi_a', { session_id: 's9' })])
    expect(state.workItems.wi_a!.held_by).toBeNull()
    expect(state.sessions.s1!.work_item_id).toBeNull()
    expect(state.sessions.s1!.left?.how).toBe('stopped')
  })

  it('a take-over moves the old holder off the item, only while it is still on it', () => {
    const state = foldState([...seed(), started('wi_a', 's1'), resumed('wi_a', 's2', { took_over_from: 's1' })])
    expect(state.workItems.wi_a!.held_by).toBe('s2')
    expect(state.sessions.s1!.work_item_id).toBeNull()
    expect(state.sessions.s1!.left).toEqual({ work_item_id: 'wi_a', how: 'taken_over', at: at(1) })

    // s1 moved on to a delivered item meanwhile (a lost hook): it stays there.
    const elsewhere = foldState([...seed(), started('wi_a', 's1'), started('wi_d'), event({ type: 'work_item_delivered', work_item_id: 'wi_d', summary: 's' }), bound('s1', 'wi_d'), resumed('wi_a', 's2')])
    expect(elsewhere.sessions.s1!.work_item_id).toBe('wi_d')
    expect(elsewhere.sessions.s1!.left).toBeNull()
  })

  it('a late session_bound after a take-over by a call that knew its session changes nothing', () => {
    const state = foldState([...seed(), started('wi_a'), resumed('wi_a', 's1'), resumed('wi_a', 's2'), bound('s1', 'wi_a')])
    expect(state.workItems.wi_a!.held_by).toBe('s2')
    expect(state.sessions.s1!.work_item_id).toBeNull()
    expect(state.sessions.s2!.work_item_id).toBe('wi_a')
  })

  it('a session taking up another item releases the one it held, unless it was taken over meanwhile', () => {
    const state = foldState([...seed(), started('wi_a', 's1'), resumed('wi_a', 's2'), started('wi_b', 's1')])
    expect(state.workItems.wi_a!.held_by).toBe('s2')
    expect(state.workItems.wi_b!.held_by).toBe('s1')
  })

  it('delivering or abandoning releases the session, which stays on the closed item', () => {
    const delivered = foldState([...seed(), started('wi_a', 's1'), event({ type: 'work_item_delivered', work_item_id: 'wi_a', summary: 's' })])
    expect(delivered.workItems.wi_a!.held_by).toBeNull()
    expect(delivered.sessions.s1!.work_item_id).toBe('wi_a')
    expect(heldItemOf(delivered, 's1')).toBeUndefined()
    const abandoned = foldState([
      ...seed(),
      started('wi_a', 's1'),
      stopped('wi_a', { session_id: 's1' }),
      event({ type: 'work_item_abandoned', work_item_id: 'wi_a', why: 'w', quote: 'q', owner_words: 'ow', stage: 1, step: 1 }),
    ])
    expect(abandoned.workItems.wi_a!.held_by).toBeNull()
    expect(abandoned.workItems.wi_a!.stopped?.why).toBe('parked')
  })

  it('the take-up of the item the session already holds changes nothing', () => {
    const state = foldState([...seed(), started('wi_a', 's1'), resumed('wi_a', 's1'), bound('s1', 'wi_a')])
    expect(state.workItems.wi_a!.held_by).toBe('s1')
    expect(state.sessions.s1!.left).toBeNull()
  })
})

describe("Owner's inputs around a stop (issue #54)", () => {
  const judged = new Map()
  const startOf = (session: string, id: string) => [call(session, 'wi_a', 'work_item_start'), started(id, session), bound(session, id), call(session, id, 'work_item_start', 'PostToolUse')]

  it('prompt -> stop -> start: the prompt is the start of the new item, not friction on the stopped one', () => {
    const inputs = ownerInputsOf([
      ...seed(),
      started('wi_a', 's1'),
      prompt('s1', 'wi_a', 'park that and do KEE-2'),
      call('s1', 'wi_a', 'work_item_stop'),
      stopped('wi_a', { session_id: 's1' }),
      call('s1', null, 'work_item_stop', 'PostToolUse'),
      ...startOf('s1', 'wi_b'),
    ])
    expect(inputs).toHaveLength(1)
    expect(inputs[0]).toMatchObject({ role: 'start', work_item_id: 'wi_b' })
    expect(isFriction(inputs[0]!, judged)).toBe(false)
  })

  it('prompt -> stop -> nothing: the prompt ends as a stop, on no item, not friction', () => {
    const inputs = ownerInputsOf([
      ...seed(),
      started('wi_a', 's1'),
      prompt('s1', 'wi_a', 'park this'),
      call('s1', 'wi_a', 'work_item_stop'),
      stopped('wi_a', { session_id: 's1' }),
      call('s1', null, 'work_item_stop', 'PostToolUse'),
    ])
    expect(inputs[0]).toMatchObject({ role: 'stop', work_item_id: null })
    expect(isFriction(inputs[0]!, judged)).toBe(false)
  })

  it('a refused stop marks nothing: the prompt stays input on the held item', () => {
    const inputs = ownerInputsOf([
      ...seed(),
      started('wi_a', 's1'),
      prompt('s1', 'wi_a', 'fix the test'),
      call('s1', 'wi_a', 'work_item_stop'),
      call('s1', 'wi_a', 'work_item_stop', 'PostToolUse'),
      call('s1', 'wi_a', 'work_item_report'),
    ])
    expect(inputs[0]).toMatchObject({ role: 'input', work_item_id: 'wi_a' })
  })

  it('prompt -> refused start -> stop -> start: the prompt is the start of the new item', () => {
    const inputs = ownerInputsOf([
      ...seed(),
      started('wi_a', 's1'),
      prompt('s1', 'wi_a', 'do KEE-2'),
      call('s1', 'wi_a', 'work_item_start'),
      event({ type: 'take_up_refused', session_id: 's1', tool: 'work_item_start', key: 'KEE-2', held: { work_item_id: 'wi_a', key: 'WI_A' } }),
      call('s1', 'wi_a', 'work_item_start', 'PostToolUse'),
      call('s1', 'wi_a', 'work_item_stop'),
      stopped('wi_a', { session_id: 's1' }),
      call('s1', null, 'work_item_stop', 'PostToolUse'),
      ...startOf('s1', 'wi_b'),
    ])
    expect(inputs[0]).toMatchObject({ role: 'start', work_item_id: 'wi_b' })
  })

  it('prompt -> refused start -> report: the prompt is input on the held item', () => {
    const inputs = ownerInputsOf([
      ...seed(),
      started('wi_a', 's1'),
      prompt('s1', 'wi_a', 'do KEE-2'),
      call('s1', 'wi_a', 'work_item_start'),
      call('s1', 'wi_a', 'work_item_start', 'PostToolUse'),
      call('s1', 'wi_a', 'work_item_report'),
    ])
    expect(inputs[0]).toMatchObject({ role: 'input', work_item_id: 'wi_a' })
    expect(isFriction(inputs[0]!, judged)).toBe(true)
  })

  it('a stop whose call had no session found marks the input of the session that held the item', () => {
    const inputs = ownerInputsOf([
      ...seed(),
      started('wi_a'),
      bound('s1', 'wi_a'),
      prompt('s1', 'wi_a', 'park this'),
      call('s1', 'wi_a', 'work_item_stop'),
      stopped('wi_a'),
      call('s1', null, 'work_item_stop', 'PostToolUse'),
    ])
    expect(inputs[0]).toMatchObject({ role: 'stop', work_item_id: null })
  })
})

describe("the shim forwards Claude Code's tool use id (issue #54)", () => {
  it('takes it from _meta, and nothing when it is missing', () => {
    expect(toolUseIdOf({ 'claudecode/toolUseId': 'toolu_1' })).toEqual({ tool_use_id: 'toolu_1' })
    expect(toolUseIdOf({ progressToken: 3 })).toEqual({})
    expect(toolUseIdOf(undefined)).toEqual({})
  })
})
