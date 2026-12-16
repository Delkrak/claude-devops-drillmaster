import { describe, expect, it } from 'vitest'
import { judgeExperiment } from '../../src/core/experiments.js'
import { InvalidPipeline, parsePipeline, runPipeline } from '../../src/core/logPipeline.js'
import type { ItemMeasures } from '../../src/core/measures.js'
import { migrateWorkflow } from '../../src/core/workflow.js'
import { EXPERIMENT_1, WORKFLOW_3 } from '../helpers.js'

describe('the LogQL subset, at its edges', () => {
  it('leaves a named group that took no part in the match out of the fields', () => {
    expect(runPipeline(parsePipeline('| regexp `(?:(?P<failed>\\d+) failed, )?(?P<passed>\\d+) passed`'), 'Tests 5 passed')[0]!.fields).toEqual({ passed: '5' })
  })

  it('refuses a pattern that names a capture twice, as an invalid pipeline', () => {
    expect(() => parsePipeline('| pattern "<n> passed <n> failed"')).toThrow(InvalidPipeline)
  })

  it('reads an array element in a json path', () => {
    expect(runPipeline(parsePipeline('| json first="testResults[0].status"'), '{"testResults":[{"status":"failed"}]}')[0]!.fields).toEqual({ first: 'failed' })
  })
})

describe('an experiment whose measure was defined differently when it started', () => {
  const item = (n: number, version: string, friction: number): ItemMeasures => ({
    work_item_id: `wi_${n}`,
    issue: `#${n}`,
    workflow_version: version,
    delivered_at: `2026-11-1${n}T10:00:00Z`,
    inputs: {},
    labels: {},
    passed_step_guids: [],
    rejections_by_rule: {},
    rejections_by_step: {},
    values: { owner_friction_per_item: friction, gate_rejections_per_item: 0, review_rounds_per_item: 0, minutes_per_item: 1, tool_calls_per_item: 1 },
  })

  it('is read with a fresh baseline from the items before it, by the measure as it is now', () => {
    const migrated = migrateWorkflow({ ...WORKFLOW_3, experiments: [{ ...EXPERIMENT_1, measure: 'owner_corrections_per_item', baseline: 3, baseline_sd: 0.5, version: '3.0.0' }] })
    const experiment = migrated.experiments[0]!
    expect(experiment).toMatchObject({ measure: 'owner_friction_per_item', rebaseline: true })
    const items = [item(1, '2.0.0', 1), item(2, '2.0.0', 1), item(3, '3.0.0', 1), item(4, '3.0.0', 1), item(5, '3.0.0', 1)]
    expect(judgeExperiment(experiment, items)).toMatchObject({ baseline: 1, baseline_sd: 0, null_rejected: false, status: 'rethink' })
  })
})
