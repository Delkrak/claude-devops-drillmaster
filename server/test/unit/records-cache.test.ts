import { beforeAll, describe, expect, it } from 'vitest'
import { TOOLS } from '../../src/app.js'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { derivedBuildCount, queryLog, type LogQuery } from '../../src/core/logQuery.js'
import { projectionCount } from '../../src/core/records.js'
import { foldState } from '../../src/core/state.js'
import { fullLog, type FullLog } from '../fixtures/fullLog.js'

// Records are made once per event; derived lists only when a query needs them, from its own snapshot (issue #74, D8).

let log: FullLog
const toolNames = TOOLS.map((tool) => tool.name)
const run = (events: readonly DrillmasterEvent[], q: LogQuery) => queryLog({ events, state: foldState(events), toolNames }, q) as { records: { id: string; items: string[] }[]; total: number }

beforeAll(async () => {
  log = await fullLog()
}, 60_000)

const trace = (n: number): DrillmasterEvent => ({ id: `appended_${n}`, at: `2026-11-09T12:00:0${n}.000Z`, type: 'work_trace', session_id: 'sA', work_item_id: null, stage: null, step: null, hook: 'PostToolUse', tool: 'Bash', input: '{"command":"ls"}' })

describe('the records cache', () => {
  it('a second query after one appended trace projects no event again but the new one', () => {
    const events = [...log.events]
    run(events, { kinds: ['gate_verdict', 'tool_call'], limit: 200 })
    const before = projectionCount()
    run([...events, trace(1)], { kinds: ['gate_verdict', 'tool_call'], limit: 200 })
    expect(projectionCount() - before).toBe(1)
  })

  it("a query for gate_verdict makes no derived list (no ownerInputsOf), one for owner_words does", () => {
    const before = derivedBuildCount()
    run(log.events, { kinds: ['gate_verdict'] })
    expect(derivedBuildCount()).toBe(before)
    run(log.events, { kinds: ['owner_words'] })
    expect(derivedBuildCount()).toBe(before + 1)
  })

  it('after a work_item_edited changes a key, the next query names the item by its new key', () => {
    const rekeyed: DrillmasterEvent = { id: 'rekey', at: '2026-11-09T12:00:00.000Z', type: 'work_item_edited', work_item_id: log.items.gated.id, changes: { key: { from: '#1', to: '#100' } } }
    const [started] = run([...log.events, rekeyed], { kinds: ['item_started'], items: [log.items.gated.id] }).records
    expect(started!.items).toEqual([`#100 (${log.items.gated.id})`])
  })

  it("a query's derived and plain records come from one snapshot, when an event is appended between them", () => {
    const events = [...log.events]
    const first = run(events, { kinds: ['owner_words', 'session'], limit: 1 }) as { total: number; next?: string }
    const prompt: DrillmasterEvent = { id: 'later_prompt', at: '2026-11-09T12:00:00.000Z', type: 'work_trace', session_id: 'owner', work_item_id: null, stage: null, step: null, hook: 'UserPromptSubmit', prompt: 'one more thing' }
    const registered: DrillmasterEvent = { id: 'later_session', at: '2026-11-09T12:00:00.000Z', type: 'session_registered', session_id: 'later', source: 'startup' }
    const grown = [...events, prompt, registered]
    const second = queryLog({ events: grown, state: foldState(grown), toolNames }, { kinds: ['owner_words', 'session'], limit: 1, next: first.next }) as { total: number }
    expect(second.total).toBe(first.total)
  })
})
