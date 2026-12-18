import { beforeAll, describe, expect, it } from 'vitest'
import { TOOLS } from '../../src/app.js'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { ANSWER_LIMIT, queryLog, QueryRefused, type LogQuery } from '../../src/core/logQuery.js'
import { measureDeliveredItems } from '../../src/core/measures.js'
import { ownerInputsOf } from '../../src/core/ownerInputs.js'
import { RECORD_KINDS } from '../../src/core/records.js'
import { foldState, type ProjectState } from '../../src/core/state.js'
import { fullLog, type FullLog } from '../fixtures/fullLog.js'

// query_logs' filters, views, pages and refusals (issue #74, round 31 D5, D6, D9).

type Out = { id: string; at: string; kind: string; items: string[]; step?: string; version?: string; session?: string; cut?: Record<string, number>; [field: string]: unknown }
type Answer = { total: number; records: Out[]; next?: string; counts_by_kind?: Record<string, number>; left_out?: Record<string, number>; not_records?: { id: string; why: string }[]; rows?: Record<string, unknown>[]; as_of: string; note?: string }

let log: FullLog
let state: ProjectState
const toolNames = TOOLS.map((tool) => tool.name)
const run = (q: LogQuery, events: readonly DrillmasterEvent[] = log.events, folded: ProjectState = state) => queryLog({ events, state: folded, toolNames }, q) as Answer
const refusal = (q: LogQuery) => {
  try {
    run(q)
  } catch (error) {
    if (error instanceof QueryRefused) return error.message
    throw error
  }
  throw new Error('not refused')
}
const walk = (q: LogQuery, events?: readonly DrillmasterEvent[], between?: () => readonly DrillmasterEvent[]) => {
  const records: Out[] = []
  let next: string | undefined
  let currentEvents = events ?? log.events
  const totals: number[] = []
  do {
    const page = run({ ...q, ...(next ? { next } : {}) }, currentEvents, foldState(currentEvents))
    records.push(...page.records)
    totals.push(page.total)
    next = page.next
    if (between) currentEvents = between()
  } while (next)
  return { records, totals }
}

beforeAll(async () => {
  log = await fullLog()
  state = await log.app.state(log.dir)
}, 60_000)

const [first, second] = ['retro_1', 'retro_2']
const retroAt = (id: string) => log.events.find((event) => event.type === 'retrospective_ran' && event.retro_id === id)!.at

describe('filters', () => {
  it('kinds, alone and with items', () => {
    const verdicts = run({ kinds: ['gate_verdict'], limit: 200 }).records
    expect(verdicts.length).toBeGreaterThan(0)
    expect(verdicts.every((record) => record.kind === 'gate_verdict')).toBe(true)
    const ofOne = run({ kinds: ['gate_verdict'], items: ['#1'], limit: 200 }).records
    expect(ofOne.length).toBeGreaterThan(0)
    expect(ofOne.every((record) => record.items.includes(`#1 (${log.items.gated.id})`))).toBe(true)
    expect(ofOne.length).toBeLessThan(verdicts.length)
  })

  it('a group stands for its kinds', () => {
    const kinds = new Set(run({ kinds: ['skip'], limit: 200 }).records.map((record) => record.kind))
    expect([...kinds].sort()).toEqual(['skip_decided', 'skip_requested'])
  })

  it('retro: X gives exactly the window (previous.at, X.at], for the latest and the earlier one', () => {
    for (const [id, before] of [[first, ''], [second, retroAt(first)]] as const) {
      const { records } = walk({ retro: id, limit: 200 })
      expect(records.length).toBeGreaterThan(0)
      expect(records.every((record) => record.at > before && record.at <= retroAt(id))).toBe(true)
      const all = walk({ kinds: RECORD_KINDS.filter((kind) => kind !== 'tool_call' && kind !== 'tokens'), limit: 200 }).records
      expect(records.length).toBe(all.filter((record) => record.at > before && record.at <= retroAt(id)).length)
    }
  })

  it("retro_items gives every record of X's items, whatever their time; with retro, both apply", () => {
    const items = (log.events.find((event) => event.type === 'retrospective_ran' && event.retro_id === first) as { work_items: string[] }).work_items
    expect(items.length).toBeGreaterThan(0)
    // A report on one of first's items, made after first: outside its window, still one of its items' records.
    const late: DrillmasterEvent = { id: 'late_report', at: '2026-11-09T11:00:00.000Z', type: 'work_reported', work_item_id: items[0]!, stage: null, step: null, kind: 'decision', text: 'after the retrospective' }
    const events = [...log.events, late]
    const folded = foldState(events)
    const records = walk({ retro_items: first, limit: 200 }, events).records
    expect(records.every((record) => record.items.some((label) => items.some((id) => label.includes(id))))).toBe(true)
    expect(records.map((record) => record.id)).toContain('late_report')
    expect(run({ retro: first, retro_items: first, limit: 200 }, events, folded).records.map((record) => record.id)).not.toContain('late_report')
    expect(records.some((record) => record.at < retroAt(first))).toBe(true)
  })

  it('retro with from or to is refused', () => {
    expect(refusal({ retro: first, from: '2026-01-01T00:00:00Z' })).toMatch(/leave out `from` and `to`/)
  })

  it('unknown kind, key, step, rule, version, session and retrospective are refused, naming what is known', () => {
    expect(refusal({ kinds: ['verdicts'] })).toMatch(/no record kind "verdicts".*gate_verdict/)
    expect(refusal({ items: ['#99'] })).toMatch(/no work item "#99".*#1 \(wi_1\)/)
    expect(refusal({ steps: ['9.9'] })).toMatch(/No workflow version has a step "9.9".*run the tests/)
    expect(refusal({ rules: ['nope 1.1'] })).toMatch(/no rule "nope 1.1".*pr 1.1/)
    expect(refusal({ versions: ['9.0.0'] })).toMatch(/no workflow version 9.0.0.*1.0.0/)
    expect(refusal({ sessions: ['nobody'] })).toMatch(/No event of session nobody.*sessions:/)
    expect(refusal({ retro: 'retro_9' })).toMatch(/no retrospective retro_9.*retro_1/)
  })

  it('a retrospective from before 0.24 is refused, and still bounds the next window', () => {
    const old: DrillmasterEvent = { id: 'old_retro', at: '2026-11-09T10:00:30.000Z', type: 'retrospective_ran', retro_id: 'retro_old', work_items: [], findings: { should: '', did: '', why: '', keep: [], improve: [] } }
    const events = [...log.events, old].sort((a, b) => a.at.localeCompare(b.at))
    expect(() => run({ retro: 'retro_old' }, events, foldState(events))).toThrow(/no retrospective retro_old/)
    const window = run({ retro: first, limit: 200 }, events, foldState(events)).records
    expect(window.every((record) => record.at > old.at)).toBe(true)
  })

  it('ids with no kinds finds a tool_call, and lists a PreToolUse trace and an unknown id in not_records', () => {
    const answer = run({ ids: [log.marks.bashFailed!, log.marks.preToolUse!, 'ev_nope'] })
    expect(answer.records.map((record) => record.kind)).toEqual(['tool_call'])
    expect(answer.not_records).toEqual([
      { id: log.marks.preToolUse, why: expect.stringMatching(/PreToolUse trace/) },
      { id: 'ev_nope', why: 'no such event' },
    ])
  })

  it('items: [k] finds the prompt that started k, and a reviewer call booked to k and another item', () => {
    const records = walk({ items: [log.items.gated.id], limit: 200 }).records
    expect(records.some((record) => record.kind === 'owner_words' && record.role === 'start')).toBe(true)
    const twoItems = records.find((record) => record.id === log.marks.reviewerTwoItems)!
    expect(twoItems.items).toEqual([`#1 (${log.items.gated.id})`, `#2 (${log.items.skipped.id})`])
  })

  it('steps by number and by name, against each record’s own version', () => {
    const byNumber = run({ kinds: ['gate_verdict'], steps: ['1.3'], limit: 200 }).records
    expect(byNumber.length).toBeGreaterThan(0)
    expect(byNumber.every((record) => record.step!.startsWith('1.3 '))).toBe(true)
    const byName = run({ kinds: ['gate_verdict'], steps: ['run the tests'], limit: 200 }).records
    expect(new Set(byName.map((record) => record.step))).toEqual(new Set(['1.2 run the tests', '1.3 run the tests']))
  })

  it('rules, accepted, failed, report kinds, tools, sessions and versions narrow', () => {
    const citing = run({ kinds: ['gate_verdict'], rules: ['pr 1.1'], limit: 200 }).records
    expect(citing.length).toBeGreaterThan(0)
    expect(citing.every((record) => (record.rules as string[]).includes('pr 1.1'))).toBe(true)
    expect(run({ kinds: ['gate_verdict'], accepted: false, limit: 200 }).records.every((record) => record.accepted === false)).toBe(true)
    expect(run({ kinds: ['tool_call'], failed: true, limit: 200 }).records.every((record) => record.failed === true)).toBe(true)
    expect(run({ kinds: ['report'], report_kinds: ['impediment'] }).records.map((record) => record.report_kind)).toEqual(['impediment'])
    expect(run({ kinds: ['tool_call'], tools: ['Bash'], limit: 200 }).records.every((record) => record.tool === 'Bash')).toBe(true)
    expect(run({ sessions: ['sB'], limit: 200 }).records.every((record) => record.session === 'sB')).toBe(true)
    expect(run({ kinds: ['gate_verdict'], versions: ['2.0.0'], limit: 200 }).records.every((record) => record.version === '2.0.0')).toBe(true)
  })

  it('an unknown name in tools is refused, naming the tools called', () => {
    expect(refusal({ kinds: ['tool_call'], tools: ['Hammer'] })).toMatch(/No call of "Hammer" is recorded\. The tools that were called: .*Bash/)
  })

  it('item_less reads only records of no work item, Owner words outside items among them', () => {
    const records = walk({ item_less: true, kinds: ['owner_words'], limit: 200 }).records
    expect(records.length).toBeGreaterThan(0)
    expect(records.every((record) => record.items.length === 0)).toBe(true)
    expect(records.some((record) => record.id === log.marks.ownerPromptOutside)).toBe(true)
  })

  it('from is exclusive and to inclusive', () => {
    const at = retroAt(first)
    expect(run({ kinds: ['retrospective'], from: at }).records.some((record) => record.at === at)).toBe(false)
    expect(run({ kinds: ['retrospective'], to: at }).records.some((record) => record.at === at)).toBe(true)
  })

  it('text finds words past the 500 character cut', () => {
    const tail = 'zanzibarquokka'
    const long: DrillmasterEvent = { id: 'long_report', at: '2026-11-09T10:05:30.000Z', type: 'work_reported', work_item_id: log.items.gated.id, stage: null, step: null, kind: 'decision', text: `${'x '.repeat(400)}${tail}` }
    const events = [...log.events, long]
    const found = run({ kinds: ['report'], text: tail.toUpperCase() }, events, foldState(events)).records
    expect(found.map((record) => record.id)).toEqual(['long_report'])
    expect(found[0]!.cut).toEqual({ text: long.text.length })
  })

  it("Owner's words by role and after delivery count per item as the summary's do", () => {
    const window = { retro: first }
    const inputs = run({ ...window, kinds: ['owner_words'], roles: ['input'], after_delivery: false, view: 'counts', count_by: 'item' }).rows!
    const answers = run({ ...window, kinds: ['owner_words'], roles: ['answer'], view: 'counts', count_by: 'item' }).rows!
    const summary = (log.events.find((event) => event.type === 'retrospective_ran' && event.retro_id === first) as { summary: string }).summary
    for (const [label, count] of [...inputs, ...answers].map((row) => [row.item as string, row.count as number] as const)) {
      if (label === 'no work item') continue
      expect(summary).toContain(label.replace(/^(\S+) \((wi_\d+)\)$/, '$2'))
      expect(count).toBeGreaterThan(0)
    }
    const expected = ownerInputsOf(log.events).filter((input) => input.role === 'input' && input.work_item_id && !input.after_delivery && input.at <= retroAt(first)).length
    expect(inputs.filter((row) => row.item !== 'no work item').reduce((sum, row) => sum + (row.count as number), 0)).toBe(expected)
  })

  it('default kinds leave out tool_call and tokens, and count them in left_out', () => {
    const answer = run({})
    expect(answer.counts_by_kind!.tool_call).toBeUndefined()
    expect(answer.counts_by_kind!.tokens).toBeUndefined()
    expect(answer.left_out!.tool_call).toBe(run({ kinds: ['tool_call'] }).total)
    expect(answer.left_out!.tokens).toBe(run({ kinds: ['tokens'] }).total)
  })
})

describe('views', () => {
  it('counts by rule counts a two-rule hand-in under both', () => {
    // Only a hand-in names two rules: an Owner verdict names its step's as step_rules (D34).
    const twoRules = run({ kinds: ['gate_submitted'], rules: ['pr 1.1'], limit: 200 }).records.find((record) => (record.self_check as unknown[]).length === 2)!
    const answer = run({ ids: [twoRules.id], view: 'counts', count_by: 'rule' })
    expect(answer.total).toBe(1)
    expect(answer.rows!.map((row) => row.rule).sort()).toEqual(['pr 1.1', 'test 1.1'])
    expect(answer.note).toMatch(/counts once under each/)
  })

  it('sum cost equals the sum of the records’ costs', () => {
    const records = run({ kinds: ['reviewer_call'], limit: 200 }).records
    const counts = run({ kinds: ['reviewer_call'], view: 'counts', count_by: 'kind', sum: 'cost' })
    const known = records.reduce((sum, record) => sum + ((record.cost as number | null) ?? 0), 0)
    expect(counts.rows![0]!.cost as number).toBeCloseTo(known, 6)
  })

  it('measures rows equal measureDeliveredItems, with no row for a delivery after an abandon, sorted and paged by their own cursor', () => {
    const abandonedThenDelivered: DrillmasterEvent = { id: 'late_delivery', at: '2026-11-09T10:05:40.000Z', type: 'work_item_delivered', work_item_id: log.items.abandoned.id, summary: 'too late' }
    const events = [...log.events, abandonedThenDelivered]
    const folded = foldState(events)
    const all = run({ view: 'measures' }, events, folded)
    expect(all.rows!.map((row) => row.work_item)).toEqual(measureDeliveredItems(events).map((item) => `${folded.workItems[item.work_item_id]!.key} (${item.work_item_id})`))
    expect(all.rows!.some((row) => (row.work_item as string).includes(log.items.abandoned.id))).toBe(false)
    const sorted = run({ view: 'measures', sort_by: 'tool_calls_per_item' }, events, folded).rows!.map((row) => (row.values as Record<string, number>).tool_calls_per_item)
    expect(sorted).toEqual([...sorted].sort((a, b) => b! - a!))
    const paged: unknown[] = []
    let next: string | undefined
    do {
      const page = run({ view: 'measures', sort_by: 'tool_calls_per_item', limit: 1, ...(next ? { next } : {}) }, events, folded)
      paged.push(...page.rows!)
      next = page.next
    } while (next)
    expect(paged).toEqual(run({ view: 'measures', sort_by: 'tool_calls_per_item' }, events, folded).rows)
  })
})

describe('pages', () => {
  it('a walk reads every record once, with no repeat and no gap', () => {
    const whole = run({ limit: 200, kinds: ['owner_words', 'gate_verdict', 'reviewer_call', 'session'] }).records
    const { records } = walk({ limit: 7, kinds: ['owner_words', 'gate_verdict', 'reviewer_call', 'session'] })
    expect(records.map((record) => record.id)).toEqual(whole.map((record) => record.id))
  })

  it('events appended between pages stay out, one at the same millisecond as the bound too, and total stays', () => {
    const newest = log.events.reduce((latest, event) => (event.at > latest ? event.at : latest), '')
    let added = 0
    const grow = () => {
      added++
      const sameMs: DrillmasterEvent = { id: `late_${added}`, at: newest, type: 'session_registered', session_id: `late${added}`, source: 'startup' }
      const later: DrillmasterEvent = { id: `later_${added}`, at: '2027-01-01T00:00:00.000Z', type: 'session_registered', session_id: `later${added}`, source: 'startup' }
      events = [...events, sameMs, later]
      return events
    }
    let events: DrillmasterEvent[] = [...log.events]
    const before = run({ kinds: ['session'], limit: 200 }).records
    const { records, totals } = walk({ kinds: ['session'], limit: 3 }, events, grow)
    expect(records.map((record) => record.id)).toEqual(before.map((record) => record.id))
    expect(new Set(totals).size).toBe(1)
  })

  it('a cursor with other filters is refused', () => {
    const page = run({ kinds: ['session'], limit: 2 })
    expect(refusal({ kinds: ['gate_verdict'], limit: 2, next: page.next! })).toMatch(/other filters/)
  })

  it('the 40,000 character bound holds for 200 long records', () => {
    const events: DrillmasterEvent[] = [
      ...log.events,
      ...Array.from({ length: 200 }, (_, i): DrillmasterEvent => ({ id: `long_${String(i).padStart(3, '0')}`, at: `2026-11-09T11:00:00.${String(i).padStart(3, '0')}Z`, type: 'work_reported', work_item_id: log.items.gated.id, stage: null, step: null, kind: 'decision', text: 'y'.repeat(2000) })),
    ]
    const answer = run({ kinds: ['report'], limit: 200, full: true }, events, foldState(events))
    expect(JSON.stringify(answer, null, 2).length).toBeLessThanOrEqual(ANSWER_LIMIT)
    expect(answer.next).toBeDefined()
    expect(answer.note).toMatch(/stopped at/)
  })

  it('one record of five 8,000-character fields with full comes back alone, cut further, cut saying so', () => {
    const big = 'z'.repeat(8000)
    const event: DrillmasterEvent = { id: 'huge', at: '2026-11-09T11:00:00.000Z', type: 'work_reported', work_item_id: log.items.gated.id, stage: null, step: null, kind: 'decision', text: big, why: big, chosen: big, asked: big, answer: big }
    const events = [...log.events, event]
    const answer = run({ ids: ['huge'], full: true }, events, foldState(events))
    expect(answer.records.length).toBe(1)
    expect(JSON.stringify(answer, null, 2).length).toBeLessThanOrEqual(ANSWER_LIMIT)
    expect(answer.records[0]!.cut).toMatchObject({ text: 8000, why: 8000 })
  })
})
