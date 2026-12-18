// Pure viewer-side metrics resolver & formatters for Work Item working time and per-step/stage cost.
// Reads canonical backend fields (`working_seconds`, `cost`, `tokens`) automatically once populated;
// until then, provides a clean frontend preview estimate from timestamps and item token totals.

import type { ProjectTokens, WorkflowPage, WorkItemPage, WorkItemPageStep } from '../../types.js'
import { costInWords } from '../tokenWords.js'

export interface StepMetric {
  workingSeconds: number | null
  cost: number | null
  timeEstimated: boolean
  costEstimated: boolean
}

export interface StageMetric {
  workingSeconds: number | null
  cost: number | null
  timeEstimated: boolean
  costEstimated: boolean
}

export interface ItemMetrics {
  workingSeconds: number | null
  timeEstimated: boolean
  byStage: ReadonlyMap<string, StageMetric>
  byStep: ReadonlyMap<string, StepMetric>
}

/**
 * Single-number duration format:
 * - < 60s -> whole seconds ("18s", "<1s")
 * - 1m .. < 60m -> minutes ("2.3m", "12m")
 * - >= 60m -> hours ("1.1h", "2h")
 */
export function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds)) return '—'
  if (seconds <= 0) return '0s'
  if (seconds < 1) return '<1s'
  if (seconds < 60) return `${Math.round(seconds)}s`
  if (seconds < 3600) {
    const mins = seconds / 60
    const rounded = Math.round(mins * 10) / 10
    return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}m`
  }
  const hrs = seconds / 3600
  const rounded = Math.round(hrs * 10) / 10
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}h`
}

/** Compact step/stage cost: "$0.14", "$1.25", or "$0.0042" when under a cent. */
export function formatCompactCost(cost: number | null | undefined): string | null {
  if (cost == null || !Number.isFinite(cost)) return null
  if (cost >= 0.01) return `$${cost.toFixed(2)}`
  return costInWords(cost)
}

function stepTimestamps(step: WorkItemPageStep): number[] {
  const times: number[] = []
  for (const call of step.calls) {
    const ms = Date.parse(call.at)
    if (Number.isFinite(ms)) times.push(ms)
  }
  for (const verdict of step.happened.verdicts) {
    const ms = Date.parse(verdict.at)
    if (Number.isFinite(ms)) times.push(ms)
  }
  return times
}

/**
 * Resolve item, stage, and step working time + cost:
 * - Uses canonical backend fields whenever present (`working_seconds`, `cost`).
 * - Falls back to a clean timestamp-based estimate for time (and proportional cost estimate when
 *   the item has tracked cost) so the full UI works before backend per-step attribution lands.
 */
export function itemMetricsOf(page: WorkItemPage): ItemMetrics {
  const byStep = new Map<string, StepMetric>()
  const byStage = new Map<string, StageMetric>()

  const hasBackendTime = page.working_seconds !== undefined
  const hasBackendStepCost = page.stages.some((stage) => stage.cost !== undefined || stage.steps.some((step) => step.cost !== undefined))

  // Compute preview time estimates from step calls/verdicts when backend working_seconds isn't present yet.
  const estStepSeconds = new Map<string, number>()
  if (!hasBackendTime) {
    const orderedActiveSteps: { guid: string; times: number[]; lastMs: number; firstMs: number }[] = []
    for (const stage of page.stages) {
      for (const step of stage.steps) {
        if (step.status === 'skipped' || step.status === 'ahead') continue
        const times = stepTimestamps(step).sort((a, b) => a - b)
        if (times.length === 0) continue
        orderedActiveSteps.push({ guid: step.guid, times, firstMs: times[0]!, lastMs: times[times.length - 1]! })
      }
    }
    const closedMs = page.delivered ? Date.parse(page.delivered.at) : page.abandoned ? Date.parse(page.abandoned.at) : null
    for (let i = 0; i < orderedActiveSteps.length; i++) {
      const curr = orderedActiveSteps[i]!
      const prev = i > 0 ? orderedActiveSteps[i - 1]! : null
      const startMs = prev ? prev.lastMs : curr.firstMs
      const endMs =
        i === orderedActiveSteps.length - 1 && closedMs !== null && Number.isFinite(closedMs) && closedMs >= curr.lastMs
          ? closedMs
          : curr.lastMs
      // Cap unlogged idle gaps between separate sessions if needed; keep clean positive seconds.
      const secs = Math.max(0, (endMs - startMs) / 1000)
      estStepSeconds.set(curr.guid, Math.round(secs))
    }
  }

  // Known item cost for preview proportioning (only when backend per-step cost isn't wired yet).
  const itemKnownCost =
    page.tokens.agent && page.tokens.agent.cost !== null && page.tokens.drillmaster.cost !== null
      ? page.tokens.agent.cost + page.tokens.drillmaster.cost
      : !page.tokens.agent && page.tokens.drillmaster.tokens > 0 && page.tokens.drillmaster.cost !== null
        ? page.tokens.drillmaster.cost
        : null

  // Total seconds across steps (for proportional preview cost split).
  let totalStepSecs = 0
  let activeStepCount = 0
  for (const stage of page.stages) {
    for (const step of stage.steps) {
      if (step.status === 'skipped' || step.status === 'ahead') continue
      activeStepCount++
      const s = hasBackendTime ? (step.working_seconds ?? 0) : (estStepSeconds.get(step.guid) ?? 0)
      totalStepSecs += s
    }
  }

  let itemTotalSeconds = 0
  let anyTime = false

  for (const stage of page.stages) {
    let stageSeconds = 0
    let stageHasTime = false
    let stageCostSum = 0
    let stageHasCost = false

    for (const step of stage.steps) {
      const skippedOrAhead = step.status === 'skipped' || step.status === 'ahead'
      const stepTime = hasBackendTime
        ? step.working_seconds ?? null
        : skippedOrAhead
          ? null
          : estStepSeconds.has(step.guid)
            ? estStepSeconds.get(step.guid)!
            : null

      if (stepTime !== null && stepTime > 0) {
        stageSeconds += stepTime
        stageHasTime = true
      }

      let stepCost: number | null = null
      let costEstimated = false
      if (hasBackendStepCost) {
        stepCost = step.cost != null && step.cost > 0 ? step.cost : null
      } else if (!skippedOrAhead && itemKnownCost !== null && itemKnownCost > 0) {
        costEstimated = true
        if (totalStepSecs > 0 && stepTime !== null && stepTime > 0) {
          stepCost = itemKnownCost * (stepTime / totalStepSecs)
        } else if (totalStepSecs === 0 && activeStepCount > 0) {
          stepCost = itemKnownCost / activeStepCount
        }
      }

      if (stepCost !== null) {
        stageCostSum += stepCost
        stageHasCost = true
      }

      byStep.set(step.guid, {
        workingSeconds: stepTime !== null && stepTime > 0 ? stepTime : null,
        cost: stepCost,
        timeEstimated: !hasBackendTime,
        costEstimated,
      })
    }

    const resolvedStageSeconds = hasBackendTime ? (stage.working_seconds ?? (stageHasTime ? stageSeconds : null)) : stageHasTime ? stageSeconds : null
    if (resolvedStageSeconds !== null && resolvedStageSeconds > 0) {
      itemTotalSeconds += resolvedStageSeconds
      anyTime = true
    }

    const resolvedStageCost = hasBackendStepCost ? (stage.cost != null && stage.cost > 0 ? stage.cost : null) : stageHasCost ? stageCostSum : null
    byStage.set(stage.guid, {
      workingSeconds: resolvedStageSeconds !== null && resolvedStageSeconds > 0 ? resolvedStageSeconds : null,
      cost: resolvedStageCost,
      timeEstimated: !hasBackendTime,
      costEstimated: !hasBackendStepCost && resolvedStageCost !== null,
    })
  }

  return {
    workingSeconds: hasBackendTime ? page.working_seconds! : anyTime ? itemTotalSeconds : null,
    timeEstimated: !hasBackendTime,
    byStage,
    byStep,
  }
}

export interface OverviewMetrics {
  avgCostPerItem: number | null
  totalCost: number | null
  itemCount: number
  avgTimePerItem: number | null
  timeEstimated: boolean
  costEstimated: boolean
  byStage: ReadonlyMap<string, StageMetric>
  byStep: ReadonlyMap<string, StepMetric>
}

/**
 * Resolve Overview stage/step average time & cost per item:
 * - Uses canonical backend fields (`stage.working_seconds`, `stage.cost`, `step.working_seconds`, `step.cost`) whenever present.
 * - Until backend populates them, proportions the real project token cost (`ProjectTokens`) cleanly across stages/steps.
 */
export function overviewMetricsOf(page: WorkflowPage, tokens: ProjectTokens | null): OverviewMetrics {
  const byStep = new Map<string, StepMetric>()
  const byStage = new Map<string, StageMetric>()

  const agentCost = tokens?.agent.cost ?? null
  const dmCost = tokens?.drillmaster.cost ?? null
  const totalCost = agentCost != null || dmCost != null ? (agentCost ?? 0) + (dmCost ?? 0) : null
  const itemCount = tokens?.items ?? 0
  const avgCostPerItem = totalCost != null && itemCount > 0 ? totalCost / itemCount : null

  const hasCanonicalStepCost = page.stages.some((st) => st.steps.some((s) => s.cost != null))
  const hasCanonicalStageCost = page.stages.some((st) => st.cost != null)
  const hasCanonicalTime = page.stages.some((st) => st.working_seconds != null || st.steps.some((s) => s.working_seconds != null))

  const stepWeights = new Map<string, number>()
  let totalWeight = 0
  for (const stage of page.stages) {
    for (const step of stage.steps) {
      const base = step.gate === 'drillmaster' ? 1.5 : step.gate === 'owner' ? 1.2 : 1.0
      const conditionalScale = step.when || step.alternative ? 0.55 : 1.0
      const w = base * conditionalScale
      stepWeights.set(step.guid, w)
      totalWeight += w
    }
  }

  let canonicalTimeSum = 0
  for (const stage of page.stages) {
    let stageCostSum = 0
    let stageHasCost = false
    let stageCostEst = false
    let stageTimeSum = 0
    let stageHasTime = false

    for (const step of stage.steps) {
      const canonicalCost = step.cost ?? null
      const estCost =
        !hasCanonicalStepCost && !hasCanonicalStageCost && avgCostPerItem != null && totalWeight > 0
          ? (avgCostPerItem * (stepWeights.get(step.guid) ?? 1)) / totalWeight
          : null
      const cost = canonicalCost ?? estCost
      const costEstimated = canonicalCost == null && estCost != null
      const workingSeconds = step.working_seconds ?? null

      byStep.set(step.guid, {
        workingSeconds,
        cost,
        timeEstimated: false,
        costEstimated,
      })

      if (cost != null) {
        stageCostSum += cost
        stageHasCost = true
        if (costEstimated) stageCostEst = true
      }
      if (workingSeconds != null) {
        stageTimeSum += workingSeconds
        stageHasTime = true
      }
    }

    const stageCost = stage.cost ?? (stageHasCost ? stageCostSum : null)
    const stageTime = stage.working_seconds ?? (stageHasTime ? stageTimeSum : null)
    if (stageTime != null) canonicalTimeSum += stageTime

    byStage.set(stage.guid, {
      workingSeconds: stageTime,
      cost: stageCost,
      timeEstimated: false,
      costEstimated: stage.cost == null && stageCostEst,
    })
  }

  return {
    avgCostPerItem,
    totalCost,
    itemCount,
    avgTimePerItem: hasCanonicalTime ? canonicalTimeSum : null,
    timeEstimated: false,
    costEstimated: !hasCanonicalStepCost && !hasCanonicalStageCost && avgCostPerItem != null,
    byStage,
    byStep,
  }
}
