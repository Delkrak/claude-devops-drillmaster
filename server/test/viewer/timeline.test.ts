import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { workItemView } from '../../src/core/views.js'
import { workItemsListView } from '../../src/core/workItemPage.js'
import type { ItemLabelRecord, WorkItemTimelineEvent } from '../../viewer/src/types.js'
import {
  buildTimeline,
  estimateTokensFromChars,
  formatExactTokens,
  formatTokens,
  measureEventPayload,
} from '../../viewer/src/views/item/timeline.js'

const fixture = JSON.parse(readFileSync(path.join(import.meta.dirname, 'fixtures', 'reviewed-run.json'), 'utf8')) as DrillmasterEvent[]
const idOf = (issue: string) => workItemsListView(fixture).items.find((item) => item.issue === issue)!.work_item_id

describe('work item timeline & approximate token usage', () => {
  it('approximates tokens at ~4 characters per token and formats them cleanly', () => {
    expect(estimateTokensFromChars(0)).toBe(0)
    expect(estimateTokensFromChars(1)).toBe(1)
    expect(estimateTokensFromChars(4)).toBe(1)
    expect(estimateTokensFromChars(5)).toBe(2)
    expect(estimateTokensFromChars(400)).toBe(100)

    expect(formatTokens(0)).toBe('0 tok')
    expect(formatTokens(42)).toBe('~42 tok')
    expect(formatTokens(1250)).toBe('~1.3k tok')
    expect(formatTokens(125_000)).toBe('~125k tok')
    expect(formatExactTokens(1250)).toBe('~1,250 tok')
  })

  it('excludes envelope metadata when measuring gathered payload tokens', () => {
    const bare = measureEventPayload({
      id: 'ev_1234567890abcdef',
      at: '2026-11-20T18:51:07.806Z',
      workflow_version: '1.0.0',
      drillmaster_version: '0.20.0',
      writer: 'w_25cba89c',
      work_item_id: 'wi_11bd3cdd',
      session_id: '09217f0c-6e31-47b4-bb19-d895646fd484',
      step_guid: '83a37ea2-b24c-57fa-bc7a-e89319d08ab6',
      tool_use_id: 'toolu_01Aos4pHbTf2wczxQjRwDsiJ',
      type: 'session_bound',
    })
    expect(bare.tokens).toBeLessThan(10)

    const rich = measureEventPayload({
      id: 'ev_2',
      at: '2026-11-20T18:51:08.000Z',
      type: 'work_reported',
      kind: 'assumption',
      text: 'x'.repeat(400),
    })
    expect(rich.tokens).toBeGreaterThanOrEqual(100)
  })

  it('builds a chronological timeline from recorded events with consistent token totals and categories', () => {
    const view = workItemView(fixture, idOf('#1'))!
    const summary = buildTimeline(view.timeline as unknown as WorkItemTimelineEvent[])

    expect(summary.entries.length).toBe(view.timeline.length)
    expect(summary.totalTokens).toBeGreaterThan(0)
    expect(summary.maxTokens).toBeGreaterThan(0)

    // Sorted chronologically and cumulative tokens strictly accumulate to totalTokens
    let prevAt = ''
    let running = 0
    for (const entry of summary.entries) {
      expect(entry.at >= prevAt).toBe(true)
      prevAt = entry.at
      running += entry.tokens
      expect(entry.cumulativeTokens).toBe(running)
      expect(entry.tokens).toBeGreaterThan(0)
      expect(entry.blocks.length).toBeGreaterThan(0)
    }
    expect(running).toBe(summary.totalTokens)

    // Category sums equal overall totals
    const catCount = Object.values(summary.byCategory).reduce((sum, c) => sum + c.count, 0)
    const catTokens = Object.values(summary.byCategory).reduce((sum, c) => sum + c.tokens, 0)
    expect(catCount).toBe(summary.entries.length)
    expect(catTokens).toBe(summary.totalTokens)

    // Producer sums equal overall totals, with hooks kept separate from Agent
    const prodCount = Object.values(summary.byProducer).reduce((sum, p) => sum + p.count, 0)
    const prodTokens = Object.values(summary.byProducer).reduce((sum, p) => sum + p.tokens, 0)
    expect(prodCount).toBe(summary.entries.length)
    expect(prodTokens).toBe(summary.totalTokens)
    expect(summary.byProducer.drillmaster.count).toBeGreaterThan(0)
    expect(summary.byProducer.agent.count).toBeGreaterThan(0)
    expect(summary.byProducer.owner.count).toBeGreaterThan(0)
    expect(summary.byProducer.hooks.count).toBeGreaterThan(0)

    // Classifies owner prompts under conversation and tool traces under traces
    expect(summary.byCategory.conversation.count).toBeGreaterThan(0)
    expect(summary.byCategory.traces.count).toBeGreaterThan(0)
    expect(summary.byCategory.reports.count).toBeGreaterThan(0)
    expect(summary.byCategory.lifecycle.count).toBeGreaterThan(0)
    expect(summary.byCategory.reviews.count).toBeGreaterThan(0)
  })

  it('respects the `at` cutoff and merges at-start label records chronologically without duplicating', () => {
    const events: WorkItemTimelineEvent[] = [
      { id: 'ev_1', at: '2026-12-01T10:00:05.000Z', type: 'work_item_started', issue: '#9', description: 'Fix bug' },
      { id: 'ev_2', at: '2026-12-01T10:01:00.000Z', type: 'work_reported', stage: 1, step: 1, kind: 'assumption', text: 'Assumed UTF-8' },
      { id: 'ev_3', at: '2026-12-01T10:05:00.000Z', type: 'work_item_delivered', summary: 'Done' },
    ]
    const startLabelRecords: ItemLabelRecord[] = [
      {
        type: 'labels_checked',
        at: '2026-12-01T10:00:01.000Z',
        at_start: true,
        step: null,
        labels: [{ name: 'bug', value: true }],
        accepted: true,
        why: '',
        error: null,
      },
      {
        type: 'labels_needed',
        at: '2026-12-01T10:02:00.000Z',
        at_start: false,
        step: '1.1',
        labels: [{ name: 'ui' }],
        needed_by: { kind: 'step', name: 'check UI' },
      },
    ]

    const full = buildTimeline(events, {
      stepNames: new Map([['1.1', 'capture']]),
      startLabelRecords,
    })
    expect(full.entries.map((e) => e.type)).toEqual(['labels_checked', 'work_item_started', 'work_reported', 'work_item_delivered'])
    expect(full.entries[2]!.stepRef).toBe('1.1')
    expect(full.entries[2]!.stepName).toBe('capture')

    const cut = buildTimeline(events, { at: '2026-12-01T10:01:00.000Z', startLabelRecords })
    expect(cut.entries.map((e) => e.type)).toEqual(['labels_checked', 'work_item_started', 'work_reported'])
  })

  it('handles unknown event types gracefully with a fallback block', () => {
    const timeline = buildTimeline([{ id: 'ev_x', at: '2026-12-01T12:00:00.000Z', type: 'future_event', payload: 'hello world' }])
    expect(timeline.entries).toHaveLength(1)
    expect(timeline.entries[0]!.badge).toBe('future event')
    expect(timeline.entries[0]!.tokens).toBeGreaterThan(0)
    expect(timeline.entries[0]!.blocks[0]!.kind).toBe('code')
  })

  it('classifies Drillmaster, Agent, Owner, and hooks events accurately without folding hooks into Agent', () => {
    const events: WorkItemTimelineEvent[] = [
      { id: 'e1', at: '2026-12-01T10:00:00.000Z', type: 'work_item_started', issue: '#1', description: 'Start' },
      { id: 'e2', at: '2026-12-01T10:00:01.000Z', type: 'work_trace', hook: 'PostToolUse', tool: 'Bash', input: '{"command":"npm test"}' },
      { id: 'e3', at: '2026-12-01T10:00:02.000Z', type: 'gate_submitted', stage: 1, step: 1, gate: 'drillmaster', text: 'Done', self_check: [] },
      { id: 'e4', at: '2026-12-01T10:00:03.000Z', type: 'gate_verdict', stage: 1, step: 1, accepted: true, by: 'drillmaster', why: 'Looks good', rule: null, next: { stage: 2, step: 1 }, done: false },
      { id: 'e5', at: '2026-12-01T10:00:04.000Z', type: 'work_trace', hook: 'UserPromptSubmit', prompt: 'Please check edge cases' },
      { id: 'e6', at: '2026-12-01T10:00:05.000Z', type: 'post_mortem_written', author: 'drillmaster', keep: [], change: [], experiment_reflections: [] },
      { id: 'e7', at: '2026-12-01T10:00:06.000Z', type: 'post_mortem_written', author: 'agent', keep: [], change: [], experiment_reflections: [] },
      { id: 'e8', at: '2026-12-01T10:00:07.000Z', type: 'work_item_stopped', stage: 2, step: 1, why: 'Paused' },
      { id: 'e9', at: '2026-12-01T10:00:08.000Z', type: 'work_item_stopped', stage: 2, step: 1, why: 'Switched', implicit: 'switched' },
    ]
    const timeline = buildTimeline(events)
    expect(timeline.entries.map((e) => [e.id, e.producer])).toEqual([
      ['e1', 'agent'],
      ['e2', 'hooks'],
      ['e3', 'agent'],
      ['e4', 'drillmaster'],
      ['e5', 'owner'],
      ['e6', 'drillmaster'],
      ['e7', 'agent'],
      ['e8', 'agent'],
      ['e9', 'drillmaster'],
    ])
  })
})
