import { describe, expect, it } from 'vitest'
import type { WorkItemPage, WorkItemPageStep } from '../../viewer/src/types.js'
import { formatCompactCost, formatDuration, itemMetricsOf } from '../../viewer/src/views/item/stepMetrics.js'

// The working time and cost a work item's Measures card and route show, per stage and step.

describe('a duration in one number', () => {
  it('says seconds, minutes or hours, whichever reads best', () => {
    expect(formatDuration(null)).toBe('—')
    expect(formatDuration(0)).toBe('0s')
    expect(formatDuration(0.4)).toBe('<1s')
    expect(formatDuration(18)).toBe('18s')
    expect(formatDuration(120)).toBe('2m')
    expect(formatDuration(138)).toBe('2.3m')
    expect(formatDuration(3600)).toBe('1h')
    expect(formatDuration(3960)).toBe('1.1h')
  })
})

describe('a step or stage cost', () => {
  it('says cents, or four places under a cent, and nothing when unknown', () => {
    expect(formatCompactCost(null)).toBeNull()
    expect(formatCompactCost(1.254)).toBe('$1.25')
    expect(formatCompactCost(0.14)).toBe('$0.14')
    expect(formatCompactCost(0.0042)).toBe('$0.0042')
  })
})

const step = (guid: string, fields: Partial<WorkItemPageStep> = {}) =>
  ({ guid, n: 1, name: guid, status: 'passed', calls: [], happened: { verdicts: [] }, marks: [], ...fields }) as unknown as WorkItemPageStep

const tokens = (agentCost: number | null, drillmasterCost: number | null) => ({
  agent: { tokens: 1000, cost: agentCost },
  agent_after_delivery: null,
  drillmaster: { tokens: 10, cost: drillmasterCost },
  drillmaster_calls: 1,
  partial: [],
})

const page = (fields: Partial<WorkItemPage>) => ({ delivered: null, abandoned: null, tokens: tokens(null, null), ...fields }) as unknown as WorkItemPage

describe("a work item's time and cost", () => {
  it("uses the server's working time and cost for each step, stage and the item", () => {
    const metrics = itemMetricsOf(
      page({
        working_seconds: 300,
        stages: [
          {
            n: 1,
            guid: 'st1',
            name: 'build',
            working_seconds: 300,
            cost: 0.5,
            tokens: 900,
            steps: [step('a', { working_seconds: 200, cost: 0.4, tokens: 800 }), step('b', { working_seconds: 100, cost: 0.1, tokens: 100 }), step('c', { status: 'skipped', working_seconds: 0, cost: 0, tokens: 0 } as never)],
          },
        ],
      }),
    )
    expect(metrics).toMatchObject({ workingSeconds: 300, timeEstimated: false })
    expect(metrics.byStage.get('st1')).toEqual({ workingSeconds: 300, cost: 0.5, timeEstimated: false, costEstimated: false })
    expect(metrics.byStep.get('a')).toEqual({ workingSeconds: 200, cost: 0.4, timeEstimated: false, costEstimated: false })
    // A step with no time or cost shows none, not zero.
    expect(metrics.byStep.get('c')).toEqual({ workingSeconds: null, cost: null, timeEstimated: false, costEstimated: false })
  })

  it("estimates from the step's calls and the item's cost when the server gives no per-step numbers", () => {
    const at = (minute: number) => `2026-12-01T10:${String(minute).padStart(2, '0')}:00.000Z`
    const call = (minute: number) => ({ at: at(minute), tool: 'Bash', did: 'npm test', failed: false })
    const metrics = itemMetricsOf(
      page({
        tokens: tokens(0.3, 0.1) as never,
        delivered: { at: at(10) } as never,
        stages: [{ n: 1, guid: 'st1', name: 'build', steps: [step('a', { calls: [call(0), call(2)] }), step('b', { calls: [call(5)] }), step('c', { status: 'skipped' } as never)] }],
      }),
    )
    expect(metrics.timeEstimated).toBe(true)
    // a: its first to last call; b: from a's last call to the delivery.
    expect(metrics.byStep.get('a')).toMatchObject({ workingSeconds: 120, timeEstimated: true, costEstimated: true })
    expect(metrics.byStep.get('b')).toMatchObject({ workingSeconds: 480 })
    expect(metrics.byStep.get('a')!.cost).toBeCloseTo(0.4 * (120 / 600))
    expect(metrics.byStep.get('b')!.cost).toBeCloseTo(0.4 * (480 / 600))
    expect(metrics.byStep.get('c')).toMatchObject({ workingSeconds: null, cost: null })
    expect(metrics.workingSeconds).toBe(600)
    expect(metrics.byStage.get('st1')).toMatchObject({ workingSeconds: 600, costEstimated: true })
    expect(metrics.byStage.get('st1')!.cost).toBeCloseTo(0.4)
  })
})
