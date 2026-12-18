import { describe, expect, it } from 'vitest'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { averageMeasure, measureDeliveredItems, TOKEN_MEASURES, TOKENS_LEFT_OUT, tokenMeasuresOf, type ItemMeasures } from '../../src/core/measures.js'
import { scoreboardsOf } from '../../src/core/scoreboards.js'
import type { ItemTokens } from '../../src/core/tokenBooking.js'
import { zeroTokens, type UsageBucket } from '../../src/core/tokens.js'
import { migrateWorkflow, WorkflowDocument } from '../../src/core/workflow.js'

const bucket = (model: string, counts: Partial<UsageBucket>): UsageBucket => ({ model, speed: 'standard', ...zeroTokens(), replies: 1, ...counts })
const tokens = (partial: Partial<ItemTokens>): ItemTokens => ({ agent: [], agentAfterClosing: [], drillmaster: [], drillmasterCalls: 0, drillmasterUnknownAttempts: 0, agentRead: true, atSteps: new Map(), atLastStep: [], atNoStep: [], stepsUnknown: false, ...partial })

describe('the token measures of a work item (issue #69)', () => {
  it("count every kind of Agent's tokens up to the delivery, and Drillmaster's of every call, with what they cost", () => {
    const measured = tokenMeasuresOf(
      tokens({
        agent: [bucket('claude-opus-5-5', { input: 1000, output: 1000, cache_read: 1_000_000 })],
        agentAfterClosing: [bucket('claude-opus-5-5', { output: 999_999 })],
        drillmaster: [bucket('claude-sonnet-5-5', { input: 2, output: 4, cache_read: 26810, cache_write_1h: 12815 })],
        drillmasterCalls: 1,
      }),
      '0.26.0',
    )
    expect(measured.values).toEqual({ agent_tokens_per_item: 1_002_000, agent_cost_per_item: 0.224, drillmaster_tokens_per_item: 39631, drillmaster_cost_per_item: 0.053985 })
    expect(measured.leftOut).toEqual({})
  })

  it('give no reviewer call a true 0, and leave out what they cannot tell, saying why', () => {
    expect(tokenMeasuresOf(tokens({}), '0.26.0').values).toMatchObject({ drillmaster_tokens_per_item: 0, drillmaster_cost_per_item: 0 })
    expect(tokenMeasuresOf(tokens({}), '0.25.0').leftOut).toEqual(Object.fromEntries(TOKEN_MEASURES.map((measure) => [measure, TOKENS_LEFT_OUT.before])))
    expect(tokenMeasuresOf(undefined, '0.26.0').leftOut).toEqual({ agent_tokens_per_item: TOKENS_LEFT_OUT.unread, agent_cost_per_item: TOKENS_LEFT_OUT.unread })
    const unknown = tokenMeasuresOf(tokens({ agent: [bucket('claude-new-9', { output: 5 })], drillmasterUnknownAttempts: 1 }), '0.26.0')
    expect(unknown.values).toEqual({ agent_tokens_per_item: 5 })
    expect(unknown.leftOut).toEqual({
      agent_cost_per_item: TOKENS_LEFT_OUT.unknownModel,
      drillmaster_tokens_per_item: TOKENS_LEFT_OUT.unknownAttempts,
      drillmaster_cost_per_item: TOKENS_LEFT_OUT.unknownAttempts,
    })
  })

  it('average cost to four decimals', () => {
    const items = [0.00011, 0.00012].map((cost) => ({ values: { agent_cost_per_item: cost } }) as unknown as ItemMeasures)
    expect(averageMeasure(items, 'agent_cost_per_item')).toBe(0.0001)
  })

  it('are counted measures, so a workflow cannot define one', () => {
    for (const name of TOKEN_MEASURES) {
      const workflow = { ...migrateWorkflow({ version: '1.0.0', objective: { text: 'x', measures: [] }, stages: [], policies: [], inputs: [], experiments: [] }), measures: [{ name, short: 'TK', color: 'orange', definition: 'tokens', show: true }] }
      expect(JSON.stringify(WorkflowDocument.safeParse(workflow).error?.issues)).toContain(`measure \\"${name}\\" is one Drillmaster counts`)
    }
  })

  it('on the scoreboard, say how many items each reason left out', () => {
    const at = (minute: number) => `2026-12-17T10:${String(minute).padStart(2, '0')}:00.000Z`
    const workflow = migrateWorkflow({ version: '1.0.0', objective: { text: 'x', measures: [] }, stages: [], policies: [], inputs: [], experiments: [] })
    const item = (id: string, minute: number, version: string): DrillmasterEvent[] => [
      { id: `s_${id}`, at: at(minute), type: 'work_item_started', work_item_id: id, issue: id, key: id, title: id, description: '', workflow_version: '1.0.0', token_hash: 'h', drillmaster_version: version } as unknown as DrillmasterEvent,
      { id: `d_${id}`, at: at(minute + 1), type: 'work_item_delivered', work_item_id: id, drillmaster_version: version } as unknown as DrillmasterEvent,
    ]
    const events = [{ id: 'init', at: at(0), type: 'project_initialized', dir: '.', workflow } as unknown as DrillmasterEvent, ...item('wi_1', 1, '0.25.0'), ...item('wi_2', 3, '0.26.0')]
    expect(measureDeliveredItems(events).map((each) => each.values.drillmaster_tokens_per_item)).toEqual([undefined, 0])
    const measure = scoreboardsOf(events)[0]!.measures.find((each) => each.name === 'agent_tokens_per_item')!
    expect(measure).toMatchObject({ average: null, items: 0, left_out: { [TOKENS_LEFT_OUT.before]: 1, [TOKENS_LEFT_OUT.unread]: 1 } })
  })
})
