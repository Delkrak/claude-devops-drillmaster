import { beforeAll, describe, expect, it } from 'vitest'
import { TOOLS } from '../../src/app.js'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { queryLog, QueryRefused, type LogQuery } from '../../src/core/logQuery.js'
import { FILTER_KINDS, RECORD_KINDS, recordsOfEvent, STEP_KINDS } from '../../src/core/records.js'
import { foldState, type ProjectState } from '../../src/core/state.js'
import { whatCallDid } from '../../src/core/toolCalls.js'
import { fullLog, type FullLog } from '../fixtures/fullLog.js'

// Agent's pressure test of query_logs in the sandbox, as tests (issue #74, round 31 D25 to D29).

type Out = { id: string; at: string; kind: string; items: string[]; step?: string; cut?: Record<string, number>; [field: string]: unknown }
type Answer = { total: number; records: Out[]; rows?: Record<string, unknown>[]; left_out?: Record<string, number>; sum_over?: string[] }

let log: FullLog
let state: ProjectState
const toolNames = TOOLS.map((tool) => tool.name)
const run = (q: LogQuery, events: readonly DrillmasterEvent[] = log.events, folded: ProjectState = state) => queryLog({ events, state: folded, toolNames }, { limit: 200, ...q }) as Answer
const refusal = (q: LogQuery, events?: readonly DrillmasterEvent[]) => {
  try {
    run(q, events, events ? foldState(events) : state)
  } catch (error) {
    if (error instanceof QueryRefused) return error.message
    throw error
  }
  throw new Error(`not refused: ${JSON.stringify(q)}`)
}

beforeAll(async () => {
  log = await fullLog()
  state = await log.app.state(log.dir)
}, 60_000)

/** The fixture with events added after its last one, each a second apart. */
const withEvents = (...made: ((at: string) => DrillmasterEvent)[]) => {
  const last = Date.parse(log.events.at(-1)!.at)
  return [...log.events, ...made.map((make, index) => make(new Date(last + (index + 1) * 1000).toISOString()))]
}
const trace = (id: string, more: Record<string, unknown>) => (at: string) =>
  ({ id, at, type: 'work_trace', session_id: 'sX', work_item_id: null, stage: null, step: null, hook: 'PostToolUse', tool: 'Bash', ...more }) as unknown as DrillmasterEvent

describe("D25: Owner's questions name their work item", () => {
  it('a reading of one Owner gate is found by its item and by its step, by number and by name', () => {
    const byItem = run({ kinds: ['owner_question'], items: [log.items.skipped.key] }).records
    expect(byItem.map((record) => record.id)).toContain('ev_139')
    const reading = byItem.find((record) => record.id === 'ev_139')!
    expect(reading.items).toEqual([`${log.items.skipped.key} (${log.items.skipped.id})`])
    expect(reading.step).toBe('2.1 Owner approves')
    expect(run({ kinds: ['owner_question'], items: [log.items.skipped.key], steps: ['2.1'] }).records.map((record) => record.id)).toContain('ev_139')
    expect(run({ kinds: ['owner_question'], items: [log.items.skipped.key], steps: ['Owner approves'] }).records.map((record) => record.id)).toContain('ev_139')
  })

  it('an abandon reading names the abandoned item; a reading over two items names both and no step', () => {
    const abandon = run({ kinds: ['owner_question'], items: [log.items.abandoned.key] }).records
    expect(abandon.map((record) => record.id)).toContain('ev_267')
    const two = run({ kinds: ['owner_question'], ids: ['ev_104'] }).records[0]!
    expect(two.items.sort()).toEqual([`${log.items.gated.key} (${log.items.gated.id})`, `${log.items.skipped.key} (${log.items.skipped.id})`].sort())
    expect(two.step).toBeUndefined()
  })

  it('a staging key, a key of an unknown item and a legacy owner_asked name no item; item_less no longer lists item readings', () => {
    const [staging] = run({ kinds: ['owner_question'], ids: ['ev_196'] }).records
    expect(staging!.items).toEqual([])
    const unknown = withEvents((at) => ({ id: 'judged_unknown', at, type: 'owner_words_judged', judged: [{ question: 'owner_gate wi_404 1.1', last_words: null }] }) as unknown as DrillmasterEvent)
    expect(run({ kinds: ['owner_question'], ids: ['judged_unknown'] }, unknown, foldState(unknown)).records[0]!.items).toEqual([])
    expect(run({ kinds: ['owner_question'], ids: [log.marks.ownerAsked!] }).records[0]!.items).toEqual([])
    const itemLess = run({ kinds: ['owner_question'], item_less: true }).records.map((record) => record.id)
    expect(itemLess).toContain('ev_196')
    expect(itemLess).not.toContain('ev_139')
  })

  it('a reading made before an update renumbered its item is named in the numbering it was read in', () => {
    const update = log.events.findIndex((event) => event.id === log.marks.renumberingUpdate)
    const before = log.events[update - 1]!
    const reading = { id: 'judged_before_move', at: before.at, type: 'owner_words_judged', workflow_version: '2.0.0', judged: [{ question: `owner_gate ${log.items.moved.id} 1.2`, last_words: null }] } as unknown as DrillmasterEvent
    const events = [...log.events.slice(0, update), reading, ...log.events.slice(update)]
    const [record] = run({ kinds: ['owner_question'], ids: ['judged_before_move'] }, events, foldState(events)).records
    // In 1.0.0, step 1.2 is "run the tests"; in 2.0.0 it is "reproduce the bug".
    expect(record!.step).toBe('1.2 run the tests')
  })
})

describe('D26: a filter no asked kind carries is refused', () => {
  it("refuses Agent's examples, naming the kinds each filter carries", () => {
    expect(refusal({ kinds: ['gate_submitted'], failed: true })).toMatch(/`failed`.*tool_call, reviewer_call/)
    expect(refusal({ kinds: ['session'], accepted: true })).toMatch(/`accepted`.*gate_verdict, skip_decided, labels_checked/)
    expect(refusal({ kinds: ['workflow_version'], steps: ['1.1'] })).toMatch(/`steps`/)
    expect(refusal({ kinds: ['item_delivered'], steps: ['1.1'] })).toMatch(/`steps`/)
    expect(refusal({ kinds: ['tool_call'], view: 'counts', count_by: 'rule' })).toMatch(/`count_by: "rule"`.*gate_submitted, gate_verdict/)
    expect(refusal({ kinds: ['gate_verdict', 'tool_call'], accepted: false, failed: true })).toMatch(/`accepted`.*`failed`/)
    expect(refusal({ kinds: ['gate_verdict', 'tool_call'], failed: true, view: 'counts', count_by: 'rule' })).toMatch(/`count_by: "rule"`/)
    expect(refusal({ roles: ['input'], tools: ['Bash'] })).toMatch(/`roles`.*`tools`/)
  })

  it('refuses items with item_less, retro_items with item_less, and from not before to, in measures too', () => {
    expect(refusal({ items: ['#1'], item_less: true })).toMatch(/item_less/)
    expect(refusal({ retro_items: 'retro_1', item_less: true })).toMatch(/item_less/)
    const at = log.events[50]!.at
    expect(refusal({ from: at, to: log.events[10]!.at })).toMatch(/`from`.*before.*`to`/)
    expect(refusal({ from: at, to: at })).toMatch(/`from`.*before.*`to`/)
    expect(refusal({ view: 'measures', from: at, to: at })).toMatch(/`from`.*before.*`to`/)
    // item_less: false is no filter.
    expect(run({ kinds: ['owner_question'], item_less: false }).total).toBe(run({ kinds: ['owner_question'] }).total)
  })

  it('a group with one kind that carries the filter narrows to it', () => {
    const skips = run({ kinds: ['skip'], accepted: true }).records
    expect(skips.length).toBeGreaterThan(0)
    expect(skips.every((record) => record.kind === 'skip_decided')).toBe(true)
  })

  it('without kinds, the facet filters and sum widen to the kinds that carry them, the bulky ones too', () => {
    const bash = run({ tools: ['Bash'] })
    expect(bash.records.some((record) => record.kind === 'tool_call')).toBe(true)
    expect(bash.left_out).toBeUndefined()
    const failed = run({ failed: true })
    expect(new Set(failed.records.map((record) => record.kind))).toEqual(new Set(['tool_call', 'reviewer_call']))
    expect(failed.left_out).toBeUndefined()
    const summed = run({ view: 'counts', count_by: 'kind', sum: 'tokens' })
    expect(new Set(summed.rows!.map((row) => row.kind))).toEqual(new Set(['tokens', 'reviewer_call']))
    expect(summed.left_out).toBeUndefined()
  })

  it('without kinds, steps and count_by narrow among the default kinds and keep the bulky ones out', () => {
    const atStep = run({ items: [log.items.gated.key], steps: ['1.1'] })
    expect(atStep.records.some((record) => record.kind === 'tool_call')).toBe(false)
    expect(atStep.left_out).toBeDefined()
  })

  it('FILTER_KINDS and STEP_KINDS agree with the records the fixture gives', () => {
    const records = log.events.flatMap((event) => recordsOfEvent(event))
    for (const [filter, kinds] of Object.entries(FILTER_KINDS)) {
      const facet = { accepted: 'accepted', failed: 'failed', rules: 'rules', report_kinds: 'report_kind', roles: 'role', after_delivery: 'after_delivery', tools: 'tool' }[filter]
      if (!facet) continue
      for (const record of records) if ((record.facets as Record<string, unknown>)[facet] !== undefined) expect(kinds, `${filter} on ${record.kind}`).toContain(record.kind)
    }
    for (const record of records) if (record.step) expect(STEP_KINDS, record.kind).toContain(record.kind)
    expect(RECORD_KINDS.filter((kind) => !STEP_KINDS.includes(kind)).sort()).toEqual(
      ['item_resumed', 'item_edited', 'item_delivered', 'take_up_refused', 'post_mortem', 'measures_judged', 'workflow_version', 'change_staged', 'stage_rebased', 'stage_handed_in', 'stage_decided', 'stage_dropped', 'stage_noted', 'stage_asked', 'stage_ask_answered', 'session', 'retrospective', 'complaint'].sort(),
    )
  })
})

describe('D27: sum only where there is something to sum', () => {
  it('refuses a sum on kinds that hold neither tokens nor reviewer calls', () => {
    expect(refusal({ kinds: ['gate_verdict'], view: 'counts', count_by: 'item', sum: 'cost' })).toMatch(/`sum`.*tokens, reviewer_call/)
  })

  it('with other kinds mixed in, sums only those, says which, and shows null where there is none', () => {
    const answer = run({ kinds: ['gate_verdict', 'reviewer_call'], view: 'counts', count_by: 'kind', sum: 'cost' })
    expect(answer.sum_over).toEqual(['reviewer_call'])
    expect(answer.rows!.find((row) => row.kind === 'gate_verdict')!.cost).toBeNull()
    expect(typeof answer.rows!.find((row) => row.kind === 'reviewer_call')!.cost).toBe('number')
    expect(run({ kinds: ['reviewer_call'], view: 'counts', count_by: 'kind', sum: 'tokens' }).sum_over).toEqual(['reviewer_call'])
  })
})

describe('D28: what was cut when it was recorded says so', () => {
  const lines = (n: number) => Array.from({ length: n }, (_, i) => `line ${i}`).join('\n')
  const events = () =>
    withEvents(
      trace('t_tail', { input: '{"command":"npm test"}', output: lines(20), capture_found_nothing: ['test_failures'] }),
      trace('t_short', { input: '{"command":"ls"}', output: lines(3) }),
      trace('t_marked', { input: '{"command":"cat big"}', output: `...${'x'.repeat(1997)}`, output_may_be_shortened: true }),
      trace('t_input', { input: `${'y'.repeat(2000)}...` }),
      trace('t_did', { input: JSON.stringify({ command: `echo ${'z'.repeat(595)}` }) }),
      trace('t_did_mid', { input: JSON.stringify({ command: `echo ${'w'.repeat(295)}` }) }),
      (at) => ({ id: 't_message', at, type: 'work_trace', session_id: 'sX', work_item_id: null, stage: null, step: null, hook: 'Stop', agent_message: `${'m'.repeat(4000)}...` }) as unknown as DrillmasterEvent,
    )
  const byId = (q: LogQuery) => {
    const made = events()
    return new Map(run(q, made, foldState(made)).records.map((record) => [record.id, record]))
  }

  it('shows the hook flags on every page, without full', () => {
    const records = byId({ kinds: ['tool_call', 'agent_message'], ids: ['t_tail', 't_short', 't_marked', 't_input', 't_message'] })
    expect(records.get('t_tail')).toMatchObject({ output_tail: true, capture_found_nothing: ['test_failures'] })
    expect(records.get('t_tail')).not.toHaveProperty('output_may_be_shortened')
    expect(records.get('t_short')).not.toHaveProperty('output_tail')
    expect(records.get('t_marked')).toMatchObject({ output_tail: true, output_may_be_shortened: true })
    expect(records.get('t_input')).toMatchObject({ input_cut: true })
    expect(records.get('t_short')).not.toHaveProperty('input_cut')
    expect(records.get('t_message')).toMatchObject({ message_cut: true })
  })

  it('did is cut like any text, at 500 without full and whole with it; the viewer keeps 110', () => {
    const plain = byId({ kinds: ['tool_call'], ids: ['t_did', 't_did_mid'] })
    expect((plain.get('t_did_mid')!.did as string).length).toBe(300)
    expect(plain.get('t_did_mid')!.cut).toBeUndefined()
    expect(plain.get('t_did')!.cut).toMatchObject({ did: 600 })
    expect((byId({ kinds: ['tool_call'], ids: ['t_did'], full: true }).get('t_did')!.did as string).length).toBe(600)
    expect(whatCallDid(JSON.stringify({ command: `echo ${'z'.repeat(595)}` }), '').length).toBe(110)
  })

  it('captures keep their fields, with full', () => {
    const made = withEvents(trace('t_capture', { input: '{"command":"npm test"}', captures: [{ name: 'test_failures', lines: ['FAIL a'], fields: [{ file: 'a' }] }] }))
    const [record] = run({ kinds: ['tool_call'], ids: ['t_capture'], full: true }, made, foldState(made)).records
    expect(record!.captures).toEqual([{ name: 'test_failures', lines: ['FAIL a'], fields: [{ file: 'a' }] }])
  })
})

describe("D29: a version's edits as a count unless full", () => {
  it('shows edit_count without full and the edits with it', () => {
    const version = run({ kinds: ['workflow_version'], versions: ['2.0.0'] }).records[0]!
    expect(version).not.toHaveProperty('edits')
    expect(version.edit_count).toBeGreaterThan(0)
    const full = run({ kinds: ['workflow_version'], versions: ['2.0.0'], full: true }).records[0]!
    expect((full.edits as unknown[]).length).toBe(version.edit_count)
    expect(full).not.toHaveProperty('edit_count')
  })
})

// Agent's second pressure test (round 31, D31 to D33).

describe('D31: count_by alone counts the kinds that carry it', () => {
  it('count_by "tool" alone counts every call and complaint, with no "no tool" row and nothing left out', () => {
    const answer = run({ view: 'counts', count_by: 'tool' }) as Answer & { more_rows?: number }
    expect(answer.rows!.some((row) => row.tool === 'no tool')).toBe(false)
    expect(answer.left_out).toBeUndefined()
    expect(answer.total).toBe(run({ kinds: ['tool_call', 'complaint'], view: 'counts', count_by: 'kind' }).total)
  })

  it('count_by "rule" alone counts only hand-ins and verdicts', () => {
    const answer = run({ view: 'counts', count_by: 'rule' })
    expect(answer.total).toBe(run({ kinds: ['gate_submitted', 'gate_verdict'], view: 'counts', count_by: 'kind' }).total)
    expect(answer.left_out).toBeUndefined()
  })

  it('with a facet filter, sum, kinds or steps, it checks as before, or steps narrows', () => {
    const failed = run({ failed: true, view: 'counts', count_by: 'tool' })
    expect(failed.rows!.find((row) => row.tool === 'no tool')?.count).toBeGreaterThan(0)
    const asked = run({ kinds: ['gate_verdict', 'tool_call'], view: 'counts', count_by: 'rule' })
    expect(asked.rows!.find((row) => row.rule === 'no rule')?.count).toBeGreaterThan(0)
    expect(run({ view: 'counts', count_by: 'step' }).left_out).toBeDefined()
    expect(refusal({ roles: ['input'], view: 'counts', count_by: 'tool' })).toMatch(/`count_by: "tool"`/)
    const atStep = run({ steps: ['1.1'], view: 'counts', count_by: 'tool' })
    expect(atStep.total).toBe(run({ kinds: ['tool_call'], steps: ['1.1'], view: 'counts', count_by: 'kind' }).total)
  })
})

describe('D32: a text search says where it matched', () => {
  it('names a hidden field, a shown one, and both', () => {
    const [hidden] = run({ kinds: ['change_staged'], text: 'Write' }).records
    expect(hidden!.matched_in).toContain('ops')
    expect(hidden).not.toHaveProperty('ops')
    const [shown] = run({ kinds: ['change_staged'], text: 'redo' }).records
    expect(shown!.matched_in).toEqual(['open_items'])
    const [both] = run({ kinds: ['change_staged'], text: 'redo Write' }).records
    expect(both!.matched_in).toEqual(expect.arrayContaining(['open_items', 'ops']))
  })

  it('names a field by the name the record shows, and is absent without text', () => {
    const retros = run({ kinds: ['retrospective'], text: log.items.moved.id }).records
    expect(retros.length).toBeGreaterThan(0)
    expect(retros.every((record) => (record.matched_in as string[]).includes('work_items'))).toBe(true)
    expect(run({ kinds: ['change_staged'] }).records[0]).not.toHaveProperty('matched_in')
  })
})

describe('D33: who decided', () => {
  it('by: condition gives only skips by condition; by: owner gives verdicts, skips and inputs', () => {
    const condition = run({ by: ['condition'] }).records
    expect(condition.length).toBeGreaterThan(0)
    expect(condition.every((record) => record.kind === 'skip_decided' && record.by === 'condition')).toBe(true)
    const owner = run({ by: ['owner'] }).records
    expect(new Set(owner.map((record) => record.kind))).toEqual(new Set(['gate_verdict', 'skip_decided', 'input_set']))
    expect(owner.every((record) => record.by === 'owner')).toBe(true)
  })

  it('is refused where no kind carries it, for an unknown value, in measures, and for another cursor', () => {
    expect(refusal({ kinds: ['gate_submitted'], by: ['owner'] })).toMatch(/`by`/)
    expect(refusal({ by: ['nobody'] })).toMatch(/agent, drillmaster, owner, condition/)
    expect(refusal({ view: 'measures', by: ['owner'] })).toMatch(/by/)
    const first = run({ kinds: ['gate_verdict', 'skip_decided'], by: ['owner'], limit: 1 }) as Answer & { next?: string }
    expect(first.next).toBeDefined()
    expect(refusal({ kinds: ['gate_verdict', 'skip_decided'], by: ['condition'], limit: 1, next: first.next })).toMatch(/cursor|next/i)
  })

  it('count_by "by" alone counts verdicts, skip decisions and inputs; asked skips count requests under "no by"', () => {
    const answer = run({ view: 'counts', count_by: 'by' })
    expect(answer.total).toBe(run({ kinds: ['gate_verdict', 'skip_decided', 'input_set'], view: 'counts', count_by: 'kind' }).total)
    expect(run({ kinds: ['skip'], view: 'counts', count_by: 'by' }).rows!.find((row) => row.by === 'no by')?.count).toBeGreaterThan(0)
  })
})

// Agent's test on a copy of Keeper's history (round 31, D34 to D42).

describe("D34: an Owner verdict names its step's rules", () => {
  it('shows step_rules and no rules, and the rules filter never finds it', () => {
    const owner = run({ kinds: ['gate_verdict'], items: [log.items.gated.key], by: ['owner'] }).records
    expect(owner.length).toBeGreaterThan(0)
    for (const record of owner) {
      expect(record).not.toHaveProperty('rules')
      expect(record.step_rules).toEqual(['test 1.1', 'pr 1.1'])
    }
    expect(run({ kinds: ['gate_verdict'], rules: ['test 1.1'] }).records.some((record) => record.by === 'owner')).toBe(false)
  })

  it("leaves Owner's rejections out of the measures' rejections by rule, not by step", () => {
    const [row] = (run({ view: 'measures', items: [log.items.gated.key] }) as unknown as { rows: { rejections_by_rule: Record<string, number>; rejections_by_step: Record<string, number> }[] }).rows
    const cited: Record<string, number> = {}
    for (const event of log.events) {
      if (event.type !== 'gate_verdict' || event.work_item_id !== log.items.gated.id || event.accepted || event.by === 'owner' || !event.rule) continue
      for (const rule of event.rule.split(', ')) cited[rule] = (cited[rule] ?? 0) + 1
    }
    expect(log.events.some((event) => event.type === 'gate_verdict' && event.work_item_id === log.items.gated.id && !event.accepted && event.by === 'owner')).toBe(true)
    expect(row!.rejections_by_rule).toEqual(cited)
    expect(row!.rejections_by_step['2.1 Owner approves']).toBeGreaterThan(0)
  })

  it("a rule's history no longer says an Owner verdict cited it", async () => {
    const { componentHistory } = await import('../../src/core/history.js')
    const rule = state.workflow!.policies.find((policy) => policy.name === 'pr')!.rules[0]!
    const lines = (componentHistory(log.events, rule.guid) as unknown as { text: string }[]) ?? []
    expect(JSON.stringify(lines)).not.toMatch(/by owner, citing it/)
  })
})

describe('D36 to D38: small faults', () => {
  const daysApart = (n: number) => {
    const last = Date.parse(log.events.at(-1)!.at)
    return [...log.events, ...Array.from({ length: n }, (_, i) => trace(`t_day_${i}`, { input: '{"command":"ls"}', at: new Date(last + (i + 1) * 86_400_000).toISOString() })(new Date(last + (i + 1) * 86_400_000).toISOString()))]
  }

  it('D36: days come in date order, newest first with newest_first, and past the cap the oldest go', () => {
    const three = daysApart(3)
    const q: LogQuery = { kinds: ['tool_call'], ids: ['t_day_0', 't_day_1', 't_day_2'], view: 'counts', count_by: 'day' }
    const days = run(q, three, foldState(three)).rows!.map((row) => row.day as string)
    expect(days).toEqual([...days].sort())
    expect(run({ ...q, newest_first: true }, three, foldState(three)).rows!.map((row) => row.day)).toEqual([...days].reverse())
    const many = daysApart(201)
    const ids = Array.from({ length: 201 }, (_, i) => `t_day_${i}`)
    const capped = run({ kinds: ['tool_call'], ids, view: 'counts', count_by: 'day' }, many, foldState(many)) as Answer & { more_rows?: number }
    expect(capped.more_rows).toBe(1)
    expect(capped.rows![0]!.day).toBe(many.find((event) => event.id === 't_day_1')!.at.slice(0, 10))
  })

  it('D37: an empty list filter and a blank text are refused, in every view', () => {
    expect(refusal({ kinds: [] })).toMatch(/`kinds`/)
    expect(refusal({ items: [] })).toMatch(/`items`/)
    expect(refusal({ text: '  ' })).toMatch(/`text`/)
    expect(refusal({ view: 'measures', items: [] })).toMatch(/`items`/)
  })

  it('D38: a sum with nothing to sum says why', () => {
    const none = run({ kinds: ['tokens', 'reviewer_call'], view: 'counts', count_by: 'kind', sum: 'tokens', to: log.events[0]!.at }) as Answer & { note?: string }
    expect(none.rows).toEqual([])
    expect(none.note).toMatch(/0\.26\.0/)
    const nulls = run({ kinds: ['gate_verdict', 'reviewer_call'], ids: [log.marks.oneRuleVerdict!], view: 'counts', count_by: 'kind', sum: 'tokens' }) as Answer & { note?: string }
    expect(nulls.rows![0]!.tokens).toBeNull()
    expect(nulls.note).toMatch(/0\.26\.0/)
  })
})

describe('D42: changed_work_after counts file edits only', () => {
  it('is false after Bash or PowerShell, true after Write, Edit, MultiEdit or NotebookEdit', () => {
    const prompt = (id: string) => (at: string) => ({ id, at, type: 'work_trace', session_id: 'sW', work_item_id: null, stage: null, step: null, hook: 'UserPromptSubmit', prompt: `words ${id}` }) as unknown as DrillmasterEvent
    const call = (id: string, tool: string) => (at: string) => ({ id, at, type: 'work_trace', session_id: 'sW', work_item_id: null, stage: null, step: null, hook: 'PostToolUse', tool, input: '{}' }) as unknown as DrillmasterEvent
    const shell = ['Bash', 'PowerShell']
    const edits = ['Write', 'Edit', 'MultiEdit', 'NotebookEdit']
    const made = withEvents(...[...shell, ...edits].flatMap((tool) => [prompt(`p_${tool}`), call(`c_${tool}`, tool)]))
    const words = new Map(run({ kinds: ['owner_words'], sessions: ['sW'] }, made, foldState(made)).records.map((record) => [record.words, record.changed_work_after]))
    for (const tool of shell) expect(words.get(`words p_${tool}`), tool).toBe(false)
    for (const tool of edits) expect(words.get(`words p_${tool}`), tool).toBe(true)
  })
})
