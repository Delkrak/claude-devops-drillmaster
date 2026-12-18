import { describe, expect, it } from 'vitest'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { foldState, sessionItemAt, type ProjectState, type WorkItemState } from '../../src/core/state.js'
import { partsOfReplies, tokensByItem } from '../../src/core/tokenBooking.js'
import { stepTokensOf } from '../../src/core/tokenViews.js'
import type { UsageBucket } from '../../src/core/tokens.js'
import { zeroTokens } from '../../src/core/tokens.js'
import type { TranscriptReply } from '../../src/core/transcripts.js'
import { WORKFLOW_3 } from '../helpers.js'

const reply = (id: string, at: string, output = 10): TranscriptReply => ({ message_id: id, at, model: 'claude-opus-5-5', speed: 'standard', usage: { ...zeroTokens(), output } })

function stateWith(history: { at: string; work_item_id: string | null }[], closed: Record<string, string | null> = {}): ProjectState {
  const state = foldState([])
  state.sessions.s1 = { session_id: 's1', work_item_id: history.at(-1)?.work_item_id ?? null, left: null, registered_at: '2026-12-17T10:00:00.000Z', history, transcript_path: null }
  for (const [id, closedAt] of Object.entries(closed)) state.workItems[id] = { work_item_id: id, closed_at: closedAt } as WorkItemState
  return state
}

describe('booking Agent replies on work items (issue #69)', () => {
  it('books replies before and after a take-up on the item the session was on, and none outside items', () => {
    const state = stateWith(
      [
        { at: '2026-12-17T10:05:00.000Z', work_item_id: 'wi_1' },
        { at: '2026-12-17T10:10:00.000Z', work_item_id: null },
        { at: '2026-12-17T10:15:00.000Z', work_item_id: 'wi_2' },
      ],
      { wi_1: null, wi_2: null },
    )
    const parts = partsOfReplies(state, 's1', [
      reply('m0', '2026-12-17T10:01:00.000Z'),
      reply('m1', '2026-12-17T10:06:00.000Z'),
      reply('m2', '2026-12-17T10:07:00.000Z', 5),
      reply('m3', '2026-12-17T10:12:00.000Z'),
      reply('m4', '2026-12-17T10:16:00.000Z'),
    ])
    expect(parts.map((part) => [part.work_item_id, part.closed, part.first_at, part.last_at, part.usage[0]!.output, part.usage[0]!.replies])).toEqual([
      ['wi_1', false, '2026-12-17T10:06:00.000Z', '2026-12-17T10:07:00.000Z', 15, 2],
      ['wi_2', false, '2026-12-17T10:16:00.000Z', '2026-12-17T10:16:00.000Z', 10, 1],
    ])
  })

  it('marks replies after the item closed', () => {
    const state = stateWith([{ at: '2026-12-17T10:05:00.000Z', work_item_id: 'wi_1' }], { wi_1: '2026-12-17T10:20:00.000Z' })
    const parts = partsOfReplies(state, 's1', [reply('m1', '2026-12-17T10:19:00.000Z'), reply('m2', '2026-12-17T10:21:00.000Z')])
    expect(parts.map((part) => [part.work_item_id, part.closed])).toEqual([
      ['wi_1', false],
      ['wi_1', true],
    ])
  })

  it('keeps a session history from take-ups, stops and take-overs in the fold', () => {
    const at = (minute: number) => `2026-12-17T10:${String(minute).padStart(2, '0')}:00.000Z`
    const started = (id: string, key: string, minute: number, session: string): DrillmasterEvent =>
      ({ id: `e_${id}`, at: at(minute), type: 'work_item_started', work_item_id: id, issue: key, key, title: key, description: '', workflow_version: '0.0.0', token_hash: 'h', session_id: session }) as unknown as DrillmasterEvent
    const events: DrillmasterEvent[] = [
      { id: 'e0', at: at(0), type: 'project_initialized', dir: '.', workflow: { version: '0.0.0', objective: { text: 'x', measures: [] }, measures: [], stages: [], rules: [], labels: [], experiments: [] } } as unknown as DrillmasterEvent,
      { id: 'e1', at: at(1), type: 'session_registered', session_id: 's1', source: 'startup' },
      started('wi_1', 'A-1', 2, 's1'),
      { id: 'e3', at: at(3), type: 'work_item_stopped', work_item_id: 'wi_1', why: 'later', stage: null, step: null, session_id: 's1' } as unknown as DrillmasterEvent,
      { id: 'e4', at: at(4), type: 'work_item_resumed', work_item_id: 'wi_1', token_hash: 'h2', session_id: 's1' } as unknown as DrillmasterEvent,
      started('wi_2', 'A-2', 5, 's2'),
      { id: 'e6', at: at(6), type: 'work_item_resumed', work_item_id: 'wi_1', token_hash: 'h3', session_id: 's2' } as unknown as DrillmasterEvent,
    ]
    const state = foldState(events)
    expect([1, 2, 3, 4, 6].map((minute) => sessionItemAt(state, 's1', at(minute)))).toEqual([null, 'wi_1', null, 'wi_1', null])
    expect(state.sessions.s1!.registered_at).toBe(at(1))
  })
})

const bucket = (output: number): UsageBucket => ({ model: 'claude-opus-5-5', speed: 'standard', ...zeroTokens(), output, replies: 1 })

describe('tokens by item (issue #69)', () => {
  it('reads tokens_used by its parts and shares a reviewer call over its items', () => {
    const events = [
      { id: 'e1', at: 't1', type: 'tokens_used', session_id: 's1', transcript: 'session', read: { from: 0, offset: 10 }, parts: [
        { work_item_id: 'wi_1', closed: false, first_at: 't', last_at: 't', usage: [bucket(10)] },
        { work_item_id: 'wi_2', closed: false, first_at: 't', last_at: 't', usage: [bucket(20)] },
        { work_item_id: 'wi_1', closed: true, first_at: 't', last_at: 't', usage: [bucket(7)] },
      ] },
      { id: 'e2', at: 't2', type: 'reviewer_used', kind: 'owner_words', work_item_ids: ['wi_1', 'wi_2'], usage: [bucket(30)], unknown_attempts: 0, failed: false },
      { id: 'e3', at: 't3', type: 'reviewer_used', kind: 'stage', work_item_ids: [], usage: [bucket(99)], unknown_attempts: 0, failed: false },
      { id: 'e4', at: 't4', type: 'reviewer_used', kind: 'gate', work_item_ids: ['wi_2'], usage: [], unknown_attempts: 1, failed: true },
    ] as unknown as DrillmasterEvent[]
    const byItem = tokensByItem(events)
    expect(byItem.get('wi_1')).toMatchObject({ agent: [{ output: 10 }], agentAfterClosing: [{ output: 7 }], drillmaster: [{ output: 15 }], drillmasterCalls: 1, agentRead: true })
    expect(byItem.get('wi_2')).toMatchObject({ agent: [{ output: 20 }], drillmaster: [{ output: 15 }], drillmasterCalls: 2, drillmasterUnknownAttempts: 1 })
    expect([...byItem.keys()].sort()).toEqual(['wi_1', 'wi_2'])
  })

  it("books a start's labels call on the item that start made, and a start given up nowhere", () => {
    const start = (id: string, key: string, n: string) => ({ id: n, at: n, type: 'work_item_started', work_item_id: id, issue: key, key, title: key })
    const call = (n: string, key: string, output: number) => ({ id: n, at: n, type: 'reviewer_used', kind: 'labels', work_item_ids: [], key, usage: [bucket(output)], unknown_attempts: 0, failed: false })
    const events = [call('e1', 'A-1', 1), call('e2', 'A-1', 2), start('wi_1', 'A-1', 'e3'), call('e4', 'A-1', 4), start('wi_2', 'A-1', 'e5'), call('e6', 'B-1', 8)] as unknown as DrillmasterEvent[]
    const byItem = tokensByItem(events)
    expect(byItem.get('wi_1')?.drillmaster[0]?.output).toBe(3)
    expect(byItem.get('wi_2')?.drillmaster[0]?.output).toBe(4)
    expect(byItem.size).toBe(2)
  })
})

describe('tokens per step (round 31, D21)', () => {
  const BASE = Date.parse('2026-12-01T09:00:00.000Z')
  const at = (minutes: number) => new Date(BASE + minutes * 60_000).toISOString()
  const [STEP_1_1, STEP_1_2] = WORKFLOW_3.stages[0]!.steps.map((step) => step.guid) as [string, string]
  const STEP_2_1 = WORKFLOW_3.stages[1]!.steps[0]!.guid
  let ids = 0
  const event = (minutes: number, fields: Record<string, unknown>) => ({ id: `ev_${++ids}`, at: at(minutes), ...fields }) as unknown as DrillmasterEvent
  const verdict = (minutes: number, from: [number, number], next: [number | null, number | null]) =>
    event(minutes, { type: 'gate_verdict', work_item_id: 'wi_1', stage: from[0], step: from[1], accepted: true, by: 'agent', why: '', rule: null, next: { stage: next[0], step: next[1] }, done: next[0] === null })
  /** A route through WORKFLOW_3: 1.1 until minute 10, 1.2 until 20, 2.1 until 30, past the route until the delivery at 40. */
  const route = () => [
    event(-10, { type: 'project_initialized', dir: '/p', workflow: WORKFLOW_3 }),
    event(-1, { type: 'reviewer_used', kind: 'labels', work_item_ids: [], key: 'A-1', usage: [bucket(1)], unknown_attempts: 0, failed: false, step_guid: null }),
    event(0, { type: 'work_item_started', work_item_id: 'wi_1', issue: 'A-1', key: 'A-1', title: 't', workflow_version: '3.0.0', token_hash: 'h', stage: 1, step: 1, session_id: 's1' }),
    verdict(10, [1, 1], [1, 2]),
    verdict(20, [1, 2], [2, 1]),
    verdict(30, [2, 1], [null, null]),
    event(40, { type: 'work_item_delivered', work_item_id: 'wi_1', summary: 's', session_id: 's1' }),
  ]
  const atMinute = (id: string, minutes: number, output = 10) => reply(id, at(minutes), output)

  it('splits replies before, at and after a gate verdict into parts of the steps the item was at; past the route and after delivery on no step', () => {
    const state = foldState(route())
    const parts = partsOfReplies(state, 's1', [atMinute('m1', 5), atMinute('m2', 12), atMinute('m3', 15, 5), atMinute('m4', 25), atMinute('m5', 35), atMinute('m6', 45)])
    expect(parts.map((part) => [part.closed, part.step_guid, part.usage[0]!.output])).toEqual([
      [false, STEP_1_1, 10],
      [false, STEP_1_2, 15],
      [false, STEP_2_1, 10],
      [false, null, 10],
      [true, null, 10],
    ])
  })

  it("splits a subagent's replies by step too: they are booked by the parent session", () => {
    // A subagent's transcript is read for its parent session (sessionItemAt of the parent), so the same split holds.
    const state = foldState(route())
    expect(partsOfReplies(state, 's1', [atMinute('sub1', 9), atMinute('sub2', 11)]).map((part) => part.step_guid)).toEqual([STEP_1_1, STEP_1_2])
  })

  const part = (step: string | null, output: number, closed = false) => ({ work_item_id: 'wi_1', closed, first_at: 't', last_at: 't', step_guid: step, usage: [bucket(output)] })
  const reviewed = (minutes: number, kind: string, step: string | null | undefined, output: number, items = ['wi_1']) =>
    event(minutes, { type: 'reviewer_used', kind, work_item_ids: items, usage: [bucket(output)], unknown_attempts: 0, failed: false, ...(step !== undefined ? { step_guid: step } : {}) })
  const tokenEvents = () => [
    event(41, { type: 'tokens_used', session_id: 's1', transcript: 'session', read: { from: 0, offset: 1 }, parts: [part(STEP_1_1, 100), part(STEP_1_2, 200), part(null, 300), part(null, 400, true)], work_item_id: 'wi_1' }),
    reviewed(9, 'gate', STEP_1_1, 10),
    reviewed(9, 'labels', STEP_1_1, 20),
    reviewed(19, 'skip', STEP_1_2, 30),
    reviewed(25, 'owner_words', null, 40, ['wi_1', 'wi_2']),
    reviewed(42, 'measures', null, 50),
  ]

  it("rolls a step's tokens up: Agent's replies at it and Drillmaster's reviews of it; the last step takes what came past the route, after delivery and the measures judgement", () => {
    const events = [...route(), ...tokenEvents()]
    const tokens = stepTokensOf(events, 'wi_1', STEP_2_1)
    const outputOf = (step: string) => tokens.steps!.get(step)!.tokens
    expect(outputOf(STEP_1_1)).toBe(100 + 10 + 20)
    expect(outputOf(STEP_1_2)).toBe(200 + 30)
    expect(outputOf(STEP_2_1)).toBe(300 + 400 + 50)
    // A start's labels check and an Owner-words review (shared with another item) stay on no step.
    expect(tokens.no_step.tokens).toBe(1 + 20)
    expect(tokens.total.tokens).toBe([...tokens.steps!.values()].reduce((sum, step) => sum + step.tokens!, 0) + tokens.no_step.tokens)
    expect(tokens.steps!.get(STEP_1_1)!.cost).toBeCloseTo((130 * 20) / 1_000_000, 12)
  })

  it('gives no tokens or cost per step for an item with any token event written before 0.27.0, and keeps its item total', () => {
    // A reviewer call of a second machine still on 0.26: no step_guid.
    const events = [...route(), ...tokenEvents(), reviewed(15, 'gate', undefined, 60)]
    const tokens = stepTokensOf(events, 'wi_1', STEP_2_1)
    expect(tokens.steps).toBeNull()
    expect(tokens.total.tokens).toBe(100 + 200 + 300 + 400 + 10 + 20 + 30 + 20 + 50 + 1 + 60)
    const oldPart = { work_item_id: 'wi_1', closed: false, first_at: 't', last_at: 't', usage: [bucket(5)] }
    expect(stepTokensOf([...route(), event(41, { type: 'tokens_used', session_id: 's1', transcript: 'session', read: { from: 0, offset: 1 }, parts: [oldPart] })], 'wi_1', STEP_2_1).steps).toBeNull()
  })
})
