import { beforeAll, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { TOOLS } from '../../src/app.js'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { queryLog, type LogQuery } from '../../src/core/logQuery.js'
import { RECORD_KINDS } from '../../src/core/records.js'
import { foldState } from '../../src/core/state.js'
import { fullLog, type FullLog } from '../fixtures/fullLog.js'

// Records (issue #74, round 31 D3, D4, D10): what query_logs makes of each event.

let log: FullLog
let query: (q: LogQuery) => ReturnType<typeof queryLog>
type Out = { id: string; kind: string; items: string[]; step?: string; version?: string; [field: string]: unknown }
const recordsOf = (q: LogQuery) => (query({ limit: 200, full: true, ...q }) as { records: Out[] }).records
const all = () => {
  const records: Out[] = []
  let next: string | undefined
  do {
    const page = query({ kinds: [...RECORD_KINDS], limit: 200, full: true, ...(next ? { next } : {}) }) as { records: Out[]; next?: string }
    records.push(...page.records)
    next = page.next
  } while (next)
  return records
}

beforeAll(async () => {
  log = await fullLog()
  const state = await log.app.state(log.dir)
  query = (q) => queryLog({ events: log.events, state, toolNames: TOOLS.map((tool) => tool.name) }, q)
}, 60_000)

describe('records of the full log', () => {
  it('every record kind of D4 is made from the fixture, each with its head', () => {
    const records = all()
    for (const kind of RECORD_KINDS.filter((kind) => kind !== 'stage_rebased' && kind !== 'stage_dropped' && kind !== 'stage_asked' && kind !== 'stage_ask_answered')) {
      expect(records.some((record) => record.kind === kind), kind).toBe(true)
    }
    for (const record of records) {
      expect(typeof record.id).toBe('string')
      expect(typeof record.at).toBe('string')
      expect(Array.isArray(record.items)).toBe(true)
    }
  })

  it('ids are unique over the whole list', () => {
    const ids = all().map((record) => record.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it("an item's records name it by key and id", () => {
    const records = recordsOf({ items: ['#1'], kinds: ['item_started'] })
    expect(records.map((record) => record.items)).toEqual([[`#1 (${log.items.gated.id})`]])
  })

  it("steps are named in the record's own version, by GUID, after the renumbering too", () => {
    const moved = recordsOf({ items: [log.items.moved.id], kinds: ['gate_verdict'] })
    const onOne = moved.filter((record) => record.version === '1.0.0').map((record) => record.step)
    const onTwo = moved.filter((record) => record.version === '2.0.0').map((record) => record.step)
    expect(onOne).toContain('1.2 run the tests')
    expect(onTwo).toContain('1.3 run the tests')
  })

  it('an event with numbers alone is named by its numbers', () => {
    const [started] = recordsOf({ items: [log.items.gated.id], kinds: ['item_started'] })
    expect(started!.step).toBe('1.1')
  })

  it("a gate call's tool_call is placed at the step its input names, not where the item moved after it", () => {
    const [call] = recordsOf({ ids: [log.marks.gateCallTrace!] })
    expect(call!.kind).toBe('tool_call')
    const input = JSON.parse(call!.input as string) as { step: string }
    expect(call!.step!.startsWith(`${input.step} `)).toBe(true)
  })

  it("a start's label check is under the item that start made", () => {
    const records = recordsOf({ ids: [log.marks.startLabelsRefused!, log.marks.startLabelsNeeded!] })
    expect(records.length).toBe(2)
    for (const record of records) expect(record.items).toEqual([`#1 (${log.items.gated.id})`])
  })

  it('a reviewer call booked to two items is under both', () => {
    const [call] = recordsOf({ ids: [log.marks.reviewerTwoItems!] })
    expect(call!.kind).toBe('reviewer_call')
    expect(call!.items.length).toBe(2)
  })

  it('no record carries a token hash, a raw payload, a writer, a transcript path, a workflow document or an experiment', () => {
    const text = JSON.stringify(all())
    for (const field of ['token_hash', '"raw"', '"writer"', 'transcript_path', '"stages"', 'experiment', 'drillmaster_version']) expect(text).not.toContain(field)
    const transcript = log.events.find((event) => event.type === 'session_transcript')
    if (transcript?.type === 'session_transcript') expect(text).not.toContain(transcript.path.replace(/\\/g, '\\\\'))
  })

  it("legacy events give no record, but a Drillmaster post mortem's measured does", () => {
    const legacy = JSON.parse(readFileSync(path.join(import.meta.dirname, '..', 'viewer', 'fixtures', 'reviewed-run.json'), 'utf8')) as DrillmasterEvent[]
    const run = (q: LogQuery) => queryLog({ events: legacy, state: foldState(legacy), toolNames: [] }, q) as { records: Out[]; not_records?: { id: string; why: string }[] }
    const legacyIds = legacy.filter((event) => /retrospective_planned|plan_decided|owner_decided|complaints_grouped|friction_placed/.test(event.type)).map((event) => event.id)
    expect(legacyIds.length).toBeGreaterThan(0)
    const asked = run({ ids: legacyIds, limit: 200 })
    expect(asked.records).toEqual([])
    expect(asked.not_records!.every((entry) => /legacy/.test(entry.why))).toBe(true)
    const judged = legacy.filter((event) => event.type === 'post_mortem_written' && event.author === 'drillmaster' && event.measured)
    expect(judged.length).toBeGreaterThan(0)
    const result = run({ ids: judged.map((event) => event.id), limit: 200 })
    for (const event of judged) expect(result.records.some((record) => record.id === event.id && record.kind === 'measures_judged')).toBe(true)
    for (const record of run({ kinds: ['post_mortem'], limit: 200 }).records) {
      const event = legacy.find((candidate) => candidate.id === record.id)
      expect(event?.type === 'post_mortem_written' && event.author).toBe('agent')
    }
  })

  it('the ignored staging event says why', () => {
    const [record] = recordsOf({ ids: [log.marks.ignoredStaging!] })
    expect(record!.ignored).toMatch(/made on .* but the staged change had moved on/)
  })

  it("an Owner answer to Drillmaster's own question has role drillmaster_answer; one to Agent's, answer", () => {
    const answers = recordsOf({ kinds: ['owner_words'], roles: ['drillmaster_answer', 'answer'] })
    expect(answers.find((record) => record.id.startsWith(`${log.marks.drillmasterAnswer!}#`))?.role).toBe('drillmaster_answer')
    expect(answers.find((record) => record.id.startsWith(`${log.marks.askOwnerPost!}#`))?.role).toBe('answer')
  })

  it("Agent's own answers come from the PreToolUse trace, once", () => {
    const [question] = recordsOf({ ids: [log.marks.askAgentPre!] })
    expect(question!.kind).toBe('agent_question')
    expect((question!.agent_answers as unknown[]).length).toBe(1)
  })

  it('old tool names are shown by their names now', () => {
    const events: DrillmasterEvent[] = [
      { id: 'e1', at: '2026-01-01T00:00:00Z', type: 'work_trace', session_id: 's', work_item_id: null, stage: null, step: null, hook: 'PostToolUse', tool: 'mcp__plugin_drillmaster_drillmaster__work_gate', input: '{"step":"1.1"}' } as DrillmasterEvent,
    ]
    const result = queryLog({ events, state: foldState(events), toolNames: [] }, { kinds: ['tool_call'] }) as { records: Out[] }
    expect(result.records[0]!.tool).toBe('work_item_gate')
  })

  it('a report naming a tool gives a complaint with an id of its own', () => {
    const records = recordsOf({ ids: [log.marks.reportImpediment!] })
    expect(records.map((record) => record.kind).sort()).toEqual(['complaint', 'report'])
    expect(records.find((record) => record.kind === 'report')!.id).toBe(log.marks.reportImpediment)
    expect(records.find((record) => record.kind === 'complaint')!.id).toBe(`${log.marks.reportImpediment}#complaint:1`)
  })
})
