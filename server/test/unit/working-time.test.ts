import { describe, expect, it } from 'vitest'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { workingSecondsOf, workingTimeOf } from '../../src/core/workingTime.js'
import { migrateWorkflow, type WorkflowDocument } from '../../src/core/workflow.js'
import { WORKFLOW_3 } from '../helpers.js'

/**
 * Working time per item, stage and step (round 31, D20): the clock runs only while a session holds
 * the item, and its seconds go to the step the item is at.
 */

const BASE = Date.parse('2026-12-01T09:00:00.000Z')
/** The time `minutes` after the base: every event of these tests is placed in whole minutes. */
const at = (minutes: number) => new Date(BASE + minutes * 60_000).toISOString()
const MIN = 60

const [STEP_1_1, STEP_1_2] = WORKFLOW_3.stages[0]!.steps.map((step) => step.guid)
const STEP_2_1 = WORKFLOW_3.stages[1]!.steps[0]!.guid

/** WORKFLOW_3 with a step put in before 1.2, which becomes 1.3 and keeps its GUID. */
const WORKFLOW_3_1: WorkflowDocument = migrateWorkflow({
  ...WORKFLOW_3,
  version: '3.1.0',
  stages: WORKFLOW_3.stages.map((stage) =>
    stage.n !== 1
      ? stage
      : {
          ...stage,
          steps: [
            stage.steps[0]!,
            { guid: 'new-step-guid', n: 2, name: 'lint', instruction: 'Run the linter.', gate: 'self', rules: [], report: [] },
            { ...stage.steps[1]!, n: 3 },
          ],
        },
  ),
})

let ids = 0
const event = (minutes: number, fields: Record<string, unknown>) => ({ id: `ev_${++ids}`, at: at(minutes), ...fields }) as unknown as DrillmasterEvent
const WI = 'wi_1'
const init = () => [event(-10, { type: 'project_initialized', dir: '/p', workflow: WORKFLOW_3 })]
const started = (minutes: number, session?: string, position = { stage: 1, step: 1 }) =>
  event(minutes, { type: 'work_item_started', work_item_id: WI, issue: 'A-1', key: 'A-1', title: 't', workflow_version: '3.0.0', token_hash: 'h', ...position, ...(session ? { session_id: session } : {}) })
const resumed = (minutes: number, session?: string, tookOverFrom?: string) =>
  event(minutes, { type: 'work_item_resumed', work_item_id: WI, token_hash: 'h2', ...(session ? { session_id: session } : {}), ...(tookOverFrom ? { took_over_from: tookOverFrom } : {}) })
const verdict = (minutes: number, from: [number, number], next: [number | null, number | null], fields: Record<string, unknown> = {}) =>
  event(minutes, { type: 'gate_verdict', work_item_id: WI, stage: from[0], step: from[1], accepted: true, by: 'agent', why: '', rule: null, next: { stage: next[0], step: next[1] }, done: next[0] === null, ...fields })
const trace = (minutes: number, session: string, hook = 'PostToolUse', item: string | null = WI) =>
  event(minutes, { type: 'work_trace', session_id: session, work_item_id: item, stage: null, step: null, hook })
const delivered = (minutes: number, session?: string) => event(minutes, { type: 'work_item_delivered', work_item_id: WI, summary: 's', ...(session ? { session_id: session } : {}) })
const stopped = (minutes: number, session?: string, implicit?: 'switched') =>
  event(minutes, { type: 'work_item_stopped', work_item_id: WI, why: 'later', stage: 1, step: 1, ...(session ? { session_id: session } : {}), ...(implicit ? { implicit } : {}) })

describe('working time (round 31, D20)', () => {
  it('runs from the start to the delivery with no stop, step by step, and the last step takes the time past the route', () => {
    // Each gate call is traced in the session that made it: its activity (D40).
    const events = [...init(), started(0, 's1'), trace(10, 's1'), verdict(10, [1, 1], [1, 2]), trace(20, 's1'), verdict(20, [1, 2], [2, 1]), trace(30, 's1'), verdict(30, [2, 1], [null, null]), delivered(40, 's1')]
    const time = workingTimeOf(events, WI)
    expect(time.seconds).toBe(40 * MIN)
    expect(Object.fromEntries(time.bySteps)).toEqual({ [STEP_1_1!]: 10 * MIN, [STEP_1_2!]: 10 * MIN, [STEP_2_1]: 20 * MIN })
    expect(time.lastStep).toBe(STEP_2_1)
    expect(workingSecondsOf(events, WI)).toBe(40 * MIN)
  })

  it('leaves out the gap between a stop and a resume, and pauses at a switch to another item', () => {
    expect(workingTimeOf([...init(), started(0, 's1'), stopped(10, 's1'), resumed(100, 's1'), delivered(110, 's1')], WI).seconds).toBe(20 * MIN)
    const switched = workingTimeOf([...init(), started(0, 's1'), stopped(15, 's1', 'switched'), resumed(300, 's2'), delivered(305, 's2')], WI)
    expect(switched.seconds).toBe(20 * MIN)
    expect(switched.holdings).toEqual([
      { from: at(0), to: at(15), session: 's1' },
      { from: at(300), to: at(305), session: 's2' },
    ])
  })

  it("closes a holding at the holding session's SessionEnd", () => {
    const events = [...init(), started(0, 's1'), trace(5, 's1'), trace(15, 's1', 'SessionEnd'), trace(400, 's2', 'UserPromptSubmit', null), resumed(500, 's2'), delivered(510, 's2')]
    expect(workingTimeOf(events, WI).holdings).toEqual([
      { from: at(0), to: at(15), session: 's1' },
      { from: at(500), to: at(510), session: 's2' },
    ])
  })

  it("after a crash and a take-over the next day, ends the holding at the holder's last own event, which background records never stretch", () => {
    const events = [
      ...init(),
      started(0, 's1'),
      trace(12, 's1'),
      event(20, { type: 'tokens_used', session_id: 's1', transcript: 'session', read: { from: 0, offset: 1 }, parts: [], work_item_id: WI }),
      event(25, { type: 'measures_judged', session_id: 's1', work_item_id: WI, error: 'x' }),
      event(26, { type: 'reviewer_used', session_id: 's1', kind: 'gate', work_item_ids: [WI], usage: [], unknown_attempts: 0, failed: false, step_guid: STEP_1_1 }),
      resumed(24 * 60, 's2', 's1'),
      trace(24 * 60 + 10, 's2'),
      delivered(24 * 60 + 20, 's2'),
    ]
    const time = workingTimeOf(events, WI)
    expect(time.holdings).toEqual([
      { from: at(0), to: at(12), session: 's1' },
      { from: at(24 * 60), to: at(24 * 60 + 20), session: 's2' },
    ])
    expect(time.seconds).toBe(32 * MIN)
  })

  it('drops an Owner gate waiting overnight, like any gap over 30 minutes (D40, superseding Q8)', () => {
    const events = [
      ...init(),
      started(0, 's1'),
      event(10, { type: 'gate_submitted', work_item_id: WI, stage: 1, step: 1, step_guid: STEP_1_1, gate: 'owner', self_check: [], text: 'x', session_id: 's1' }),
      trace(11, 's1', 'Stop'),
      trace(700, 's1', 'UserPromptSubmit'),
      // Owner's words decided it in the background: no session's own event.
      verdict(701, [1, 1], [1, 2], { by: 'owner', via: 'chat', owner_words: 'ev_x', step_guid: STEP_1_1 }),
      trace(710, 's1'),
    ]
    const time = workingTimeOf(events, WI)
    // Held up to the holder's last own event, but the 689 minutes from 11 to 700 count zero.
    expect(time.seconds).toBe(21 * MIN)
    expect(Object.fromEntries(time.bySteps)).toEqual({ [STEP_1_1!]: 12 * MIN, [STEP_1_2!]: 9 * MIN })
  })

  it('opens no second holding at a resume by the session that holds the item', () => {
    const time = workingTimeOf([...init(), started(0, 's1'), resumed(10, 's1'), delivered(20, 's1')], WI)
    expect(time.holdings).toEqual([{ from: at(0), to: at(20), session: 's1' }])
  })

  it("takes the holder from the hook's session_bound when the take-up found no session, and else runs to the item's next own event", () => {
    const bound = [...init(), started(0), event(0, { type: 'session_bound', session_id: 's1', work_item_id: WI }), trace(8, 's1'), trace(9, 's9'), resumed(50, 's2', 's1'), delivered(55, 's2')]
    expect(workingTimeOf(bound, WI).holdings[0]).toEqual({ from: at(0), to: at(8), session: 's1' })
    const none = [...init(), started(0), trace(8, 's1'), event(9, { type: 'work_reported', work_item_id: WI, stage: 1, step: 1, kind: 'decision', text: 'x' }), resumed(50, 's2'), delivered(55, 's2')]
    expect(workingTimeOf(none, WI).holdings[0]).toEqual({ from: at(0), to: at(9), session: null })
  })

  it("maps numbers-only positions to GUIDs in the item's version, before and after an update, so a renumbered step keeps its time", () => {
    const events = [
      ...init(),
      event(-5, { type: 'workflow_changed', workflow: WORKFLOW_3_1, reason: 'lint' }),
      started(0, 's1'),
      trace(10, 's1'),
      verdict(10, [1, 1], [1, 2]),
      event(20, { type: 'work_item_updated', work_item_id: WI, from_version: '3.0.0', to_version: '3.1.0', kept: [STEP_1_1], resumes_at: { stage: 1, step: 3 }, done: false }),
      trace(30, 's1'),
      verdict(30, [1, 3], [2, 1]),
      verdict(35, [2, 1], [null, null]),
      delivered(40, 's1'),
    ]
    expect(Object.fromEntries(workingTimeOf(events, WI).bySteps)).toEqual({ [STEP_1_1!]: 10 * MIN, [STEP_1_2!]: 20 * MIN, [STEP_2_1]: 10 * MIN })
  })

  it('sums a revisited step: after a rejection and after an input that goes back', () => {
    const events = [
      ...init(),
      started(0, 's1'),
      verdict(5, [1, 1], [1, 1], { accepted: false }),
      verdict(10, [1, 1], [1, 2]),
      event(20, { type: 'input_set', work_item_id: WI, stage: 1, step: 2, name: 'kind', value: 'bug', by: 'agent', goes_back: { to: { stage: 1, step: 1, step_guid: STEP_1_1 }, kept: [] } }),
      verdict(25, [1, 1], [1, 2]),
      delivered(30, 's1'),
    ]
    expect(Object.fromEntries(workingTimeOf(events, WI).bySteps)).toEqual({ [STEP_1_1!]: 15 * MIN, [STEP_1_2!]: 15 * MIN })
    // A rejection that sends the work back moves the item back.
    const sentBack = [...init(), started(0, 's1'), verdict(10, [1, 1], [1, 2]), verdict(15, [1, 2], [1, 1], { accepted: false, by: 'drillmaster' }), verdict(18, [1, 1], [1, 2]), delivered(20, 's1')]
    expect(Object.fromEntries(workingTimeOf(sentBack, WI).bySteps)).toEqual({ [STEP_1_1!]: 13 * MIN, [STEP_1_2!]: 7 * MIN })
  })

  it('gives an abandoned item\'s time to the step it stopped at, or past the route to its last passed or skipped step', () => {
    const abandoned = (minutes: number, position: [number | null, number | null]) =>
      event(minutes, { type: 'work_item_abandoned', work_item_id: WI, why: 'w', quote: 'q', owner_words: 'ev_w', stage: position[0], step: position[1] })
    const atStep = workingTimeOf([...init(), started(0, 's1'), verdict(10, [1, 1], [1, 2]), abandoned(30, [1, 2])], WI)
    expect(Object.fromEntries(atStep.bySteps)).toEqual({ [STEP_1_1!]: 10 * MIN, [STEP_1_2!]: 20 * MIN })
    expect(atStep.lastStep).toBe(STEP_1_2)
    const pastRoute = workingTimeOf(
      [
        ...init(),
        started(0, 's1'),
        trace(10, 's1'),
        verdict(10, [1, 1], [1, 2]),
        trace(20, 's1'),
        verdict(20, [1, 2], [2, 1]),
        event(30, { type: 'step_skip_decided', work_item_id: WI, stage: 2, step: 1, step_guid: STEP_2_1, accepted: true, by: 'owner', why: 'w', next: { stage: null, step: null }, done: true }),
        abandoned(50, [null, null]),
      ],
      WI,
    )
    expect(Object.fromEntries(pastRoute.bySteps)).toEqual({ [STEP_1_1!]: 10 * MIN, [STEP_1_2!]: 10 * MIN, [STEP_2_1]: 30 * MIN })
  })

  it('counts a step without a GUID (the built-in 0.1) under its numbers, and the item total equals the held intervals', () => {
    const empty = { ...WORKFLOW_3, version: '0.0.0', stages: [] }
    const events = [
      event(-10, { type: 'project_initialized', dir: '/p', workflow: empty }),
      event(0, { type: 'work_item_started', work_item_id: WI, issue: 'A-1', key: 'A-1', title: 't', workflow_version: '0.0.0', token_hash: 'h', stage: 0, step: 1, session_id: 's1' }),
      stopped(7, 's1'),
      resumed(20, 's2'),
      verdict(23, [0, 1], [null, null]),
      delivered(25, 's2'),
    ]
    const time = workingTimeOf(events, WI)
    expect(Object.fromEntries(time.bySteps)).toEqual({ '0.1': 12 * MIN })
    expect(time.seconds).toBe(time.holdings.reduce((sum, holding) => sum + (Date.parse(holding.to) - Date.parse(holding.from)) / 1000, 0))
  })
})

describe('working time drops gaps over 30 minutes, but not a running call (round 31, D40)', () => {
  const call = (minutes: number, hook: 'PreToolUse' | 'PostToolUse', id: string, tool = 'Bash', session = 's1') =>
    event(minutes, { type: 'work_trace', session_id: session, work_item_id: WI, stage: null, step: null, hook, tool, tool_use_id: id })
  const sumOfSteps = (time: ReturnType<typeof workingTimeOf>) => [...time.bySteps.values()].reduce((a, b) => a + b, 0)

  it('counts gaps of 10 and 20 minutes, drops one of 50, and the steps add up', () => {
    const time = workingTimeOf([...init(), started(0, 's1'), trace(10, 's1'), verdict(30, [1, 1], [1, 2], { session_id: 's1' }), trace(80, 's1'), delivered(80, 's1')], WI)
    expect(time.seconds).toBe(30 * MIN)
    expect(sumOfSteps(time)).toBe(time.seconds)
  })

  it('counts a gap of exactly 30 minutes', () => {
    expect(workingTimeOf([...init(), started(0, 's1'), delivered(30, 's1')], WI).seconds).toBe(30 * MIN)
  })

  it('counts a 40-minute call whole, but not a 40-minute AskUserQuestion or ExitPlanMode', () => {
    expect(workingTimeOf([...init(), started(0, 's1'), call(5, 'PreToolUse', 't1'), call(45, 'PostToolUse', 't1'), delivered(50, 's1')], WI).seconds).toBe(50 * MIN)
    for (const tool of ['AskUserQuestion', 'ExitPlanMode']) {
      expect(workingTimeOf([...init(), started(0, 's1'), call(5, 'PreToolUse', 't1', tool), call(45, 'PostToolUse', 't1', tool), delivered(50, 's1')], WI).seconds, tool).toBe(10 * MIN)
    }
  })

  it("counts a call that started before the holding only from the holding's start", () => {
    expect(workingTimeOf([...init(), call(-5, 'PreToolUse', 't1'), started(0, 's1'), call(40, 'PostToolUse', 't1'), delivered(45, 's1')], WI).seconds).toBe(45 * MIN)
  })
})
