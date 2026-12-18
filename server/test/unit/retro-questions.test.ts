import { beforeAll, describe, expect, it } from 'vitest'
import { TOOLS } from '../../src/app.js'
import { queryLog, type LogQuery } from '../../src/core/logQuery.js'
import { fullLog, type FullLog } from '../fixtures/fullLog.js'

// Issue #74's "done when": after the fixture's second retrospective, each of the retrospective's
// questions R1 to R17 (round 31) is answered by the queries of the plan's table alone.

type Out = { id: string; at: string; kind: string; items: string[]; step?: string; session?: string; [field: string]: unknown }
type Answer = { total: number; records: Out[]; rows?: Record<string, any>[]; next?: string }

let log: FullLog
let ask: (q: LogQuery) => Answer
let retro: string
const ids = (answer: Answer) => answer.records.map((record) => record.id)

beforeAll(async () => {
  log = await fullLog()
  const state = await log.app.state(log.dir)
  ask = (q) => queryLog({ events: log.events, state, toolNames: TOOLS.map((tool) => tool.name) }, { limit: 200, ...q }) as Answer
  retro = log.retros[1]
}, 60_000)

describe("the retrospective's questions, answered with query_logs", () => {
  it('R1: what came in, got done, abandoned, stopped, and on which versions', () => {
    const answer = ask({ retro, kinds: ['item'] })
    const kinds = new Set(answer.records.map((record) => record.kind))
    for (const kind of ['item_started', 'item_delivered', 'item_abandoned', 'item_stopped']) expect(kinds, kind).toContain(kind)
    expect(answer.records.every((record) => typeof record.version === 'string')).toBe(true)
  })

  it('R2: each version applied since, and its items’ measures', () => {
    const version = ask({ retro, kinds: ['workflow_version'], full: true }).records.at(-1)!
    expect(version.version).toBe('2.0.0')
    expect((version.edits as unknown[]).length).toBeGreaterThan(0)
    const rows = ask({ view: 'measures', versions: ['2.0.0'] }).rows!
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.every((row) => row.version === '2.0.0')).toBe(true)
  })

  it('R3: where gates are rejected, by which rule, and why', () => {
    const first = log.retros[0]
    const counts = ask({ retro_items: first, kinds: ['gate_verdict'], accepted: false, view: 'counts', count_by: 'rule' })
    expect(counts.rows!.length).toBeGreaterThan(0)
    const records = ask({ retro_items: first, kinds: ['gate_verdict'], accepted: false })
    expect(records.records.every((record) => typeof record.why === 'string' && record.step)).toBe(true)
    expect(ids(records)).toContain(log.marks.twoRuleVerdict)
  })

  it('R4: what Agent handed in before a rejection: the self check and evidence', () => {
    const handIns = ask({ kinds: ['gate_submitted'], items: [log.items.gated.key], steps: ['1.1'] }).records
    expect(handIns.some((record) => (record.self_check as { evidence: string }[]).some((check) => check.evidence === '2 tests red'))).toBe(true)
  })

  it('R5: which steps are skipped or asked to be skipped, why, and which were declined', () => {
    const records = ask({ retro: log.retros[0], kinds: ['skip'] }).records
    expect(ids({ records } as Answer)).toEqual(expect.arrayContaining([log.marks.skipRequested, log.marks.skipDeclined, log.marks.conditionSkip]))
    expect(records.find((record) => record.id === log.marks.skipDeclined)!.accepted).toBe(false)
  })

  it("R6: where Owner stepped in, answered Agent's questions, and Drillmaster's questions", () => {
    const first = log.retros[0]
    expect(ask({ retro: first, kinds: ['owner_words'], roles: ['input'], after_delivery: false, view: 'counts', count_by: 'item' }).rows!.length).toBeGreaterThan(0)
    expect(ask({ retro: first, kinds: ['owner_words'], roles: ['answer'] }).records.some((record) => record.id.startsWith(`${log.marks.askOwnerPost}#`))).toBe(true)
    expect(ask({ retro: first, kinds: ['owner_words'], after_delivery: true }).total).toBeGreaterThanOrEqual(0)
    expect(ask({ kinds: ['owner_question'] }).records.some((record) => record.id === log.marks.ownerAsked)).toBe(true)
  })

  it('R7: what the judged measures counted, where, and on which events', () => {
    const judged = ask({ retro_items: log.retros[0], kinds: ['measures_judged'] }).records
    const occurrence = judged.flatMap((record) => (record.measures as { occurrences: { events: string[]; step: string | null; why: string }[] }[]).flatMap((measure) => measure.occurrences))[0]!
    expect(occurrence.why).toBeTruthy()
    expect(ask({ ids: occurrence.events }).records.length).toBeGreaterThan(0)
  })

  it('R8: impediments, better ways, assumptions and decisions Agent reported', () => {
    const reports = ask({ retro: log.retros[0], kinds: ['report'], report_kinds: ['impediment', 'better_way'] }).records
    expect(ids({ records: reports } as Answer)).toEqual(expect.arrayContaining([log.marks.reportImpediment, log.marks.reportBetterWay]))
  })

  it("R9: Agent's post mortems, in full", () => {
    const postMortems = ask({ retro: log.retros[0], kinds: ['post_mortem'], full: true }).records
    expect(postMortems.some((record) => (record.change as { text: string }[]).some((entry) => /work_item_gate/.test(entry.text)))).toBe(true)
  })

  it('R10: what the work cost, which items cost most, what the reviewer cost and failed', () => {
    const rows = ask({ view: 'measures', retro_items: log.retros[0], sort_by: 'drillmaster_cost_per_item' }).rows!
    expect(rows.length).toBe(2)
    const byKind = ask({ retro: log.retros[0], kinds: ['reviewer_call'], view: 'counts', count_by: 'review_kind', sum: 'cost' }).rows!
    expect(byKind.every((row) => typeof row.cost === 'number')).toBe(true)
    expect(ids(ask({ kinds: ['reviewer_call'], failed: true }))).toContain(log.marks.reviewerFailed)
  })

  it('R11: which tools fail or get refused, and how often', () => {
    const failing = ask({ retro: log.retros[0], kinds: ['tool_call'], failed: true, view: 'counts', count_by: 'tool' }).rows!
    expect(failing.map((row) => row.tool)).toEqual(expect.arrayContaining(['Bash']))
    const refusals = ask({ kinds: ['complaint', 'take_up_refused', 'labels_needed'] }).records
    expect(new Set(refusals.map((record) => record.kind))).toEqual(new Set(['complaint', 'take_up_refused', 'labels_needed']))
  })

  it('R12: where the time went: minutes per item, then one item’s records in time order', () => {
    const rows = ask({ view: 'measures', retro_items: retro }).rows!
    expect(rows.every((row) => typeof row.values.minutes_per_item === 'number')).toBe(true)
    const timeline = ask({ items: [log.items.moved.id], kinds: ['item', 'gate_verdict', 'tool_call'] }).records
    expect(timeline.map((record) => record.at)).toEqual([...timeline.map((record) => record.at)].sort())
  })

  it("R13: what changed in the workflow, Drillmaster's review, and what Owner sent back", () => {
    const records = ask({ retro, kinds: ['workflow_version', 'staging'] }).records
    expect(records.some((record) => record.kind === 'stage_handed_in' && typeof record.review === 'string')).toBe(true)
    expect(records.some((record) => record.kind === 'stage_decided' && record.approved === false)).toBe(true)
    expect(records.some((record) => record.kind === 'workflow_version' && record.version === '2.0.0')).toBe(true)
  })

  it('R14: what the last retrospectives concluded and proposed', () => {
    const [latest, before] = ask({ kinds: ['retrospective'], newest_first: true, limit: 2 }).records
    expect(latest!.retro_id).toBe(log.retros[1])
    expect(before!.retro_id).toBe(log.retros[0])
    expect(latest!.analysis).toBeTruthy()
  })

  it('R15: label reports Drillmaster disagreed with, and calls waiting for labels', () => {
    const refused = ask({ kinds: ['labels'], accepted: false }).records
    expect(ids({ records: refused } as Answer)).toContain(log.marks.startLabelsRefused)
    expect(ask({ kinds: ['labels_needed'] }).total).toBe(2)
  })

  it('R16: how sessions handed work on: stops, take-overs, switches, refused take-ups', () => {
    const holding = ask({ kinds: ['holding'] }).records
    expect(ids({ records: holding } as Answer)).toEqual(expect.arrayContaining([log.marks.stopped, log.marks.takeOver, log.marks.takeUpRefused, log.marks.switchStop]))
    expect(holding.find((record) => record.id === log.marks.takeOver)!.took_over_from).toBeTruthy()
  })

  it('R17: what Owner and Agent said around a moment, in one session', () => {
    const talk = ask({ sessions: ['owner'], kinds: ['owner_words', 'agent_message'] }).records
    expect(new Set(talk.map((record) => record.kind))).toEqual(new Set(['owner_words', 'agent_message']))
    expect(talk.every((record) => record.session === 'owner')).toBe(true)
  })
})
