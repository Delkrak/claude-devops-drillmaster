import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { readArtifactFromWorkFolder } from '../../src/adapters/artifacts.js'
import type { StepSkipRequested } from '../../src/core/events.js'
import { judgeExperiment } from '../../src/core/experiments.js'
import type { ItemMeasures } from '../../src/core/measures.js'
import { renderSessionOutline } from '../../src/core/render.js'
import { buildSkipPrompt } from '../../src/core/review.js'
import { EXPERIMENT_1, WORKFLOW_3 } from '../helpers.js'

const [testsStep, prStep] = WORKFLOW_3.stages[0]!.steps
const item = (n: number, friction: number, passed: string[], rejections: Record<string, number> = {}): ItemMeasures => ({
  work_item_id: `wi_${n}`,
  issue: `#${n}`,
  workflow_version: '2.0.0',
  delivered_at: `2026-11-1${n}T10:00:00Z`,
  inputs: {},
  labels: {},
  passed_step_guids: passed,
  rejections_by_rule: rejections,
  rejections_by_step: {},
  values: { owner_friction_per_item: friction, gate_rejections_per_item: Object.values(rejections).reduce((sum, count) => sum + count, 0), review_rounds_per_item: 0, minutes_per_item: 1, tool_calls_per_item: 1 },
})

describe('an experiment counts only the work items that went through what its change touched', () => {
  const experiment = { ...EXPERIMENT_1, judge_after: 2, affects: [prStep!.guid] }

  it('leaves out work items that did not go through the changed step, and counts rejections citing its rules', () => {
    const items = [item(1, 0, [testsStep!.guid]), item(2, 0, [testsStep!.guid, prStep!.guid], { 'pr 1.1': 1 }), item(3, 0, [prStep!.guid])]
    const verdict = judgeExperiment(experiment, items, [], WORKFLOW_3)
    expect(verdict).toMatchObject({ counted: 2, through_steps: ['1.2'], rule_rejections: { 'pr 1.1': 1 }, status: 'keep' })
    expect(judgeExperiment({ ...experiment, affects: undefined }, items, [], WORKFLOW_3).counted).toBe(3)
  })
})

describe("the session's work stages, in outline", () => {
  it('lists every step of the stages the session works on, with its gate, if and who skips it', () => {
    const workflow = structuredClone(WORKFLOW_3)
    workflow.stages[1]!.steps[0]!.skippable = 'owner'
    workflow.stages[0]!.steps[1]!.if = "kind == 'feature'"
    expect(renderSessionOutline(workflow, () => true, { stage: 1, step: 2 })).toBe(
      [
        "**This session's work stages** (each step's instruction comes when you reach it):",
        '- Stage 1 "build"',
        '  - 1.1 run the tests (self gate)',
        "  - 1.2 say what the pull request changes (self gate, only when kind == 'feature') <- you are here",
        '- Stage 2 "review"',
        '  - 2.1 Owner approves (Owner gate, skippable (Owner decides))',
      ].join('\n'),
    )
    expect(renderSessionOutline(workflow, (stage) => stage.n === 2, { stage: 2, step: 1 })).not.toContain('Stage 1')
  })
})

describe('a skip Drillmaster judges', () => {
  it('is checked claim by claim against the traces, with no approval on a condition', () => {
    const request = { id: 'r', at: 'x', type: 'step_skip_requested', work_item_id: 'wi_1', stage: 1, step: 1, decided_by: 'drillmaster', why: 'CHANGES.md is updated' } as StepSkipRequested
    const prompt = buildSkipPrompt(WORKFLOW_3, { work_item_id: 'wi_1', issue: '#1', description: 'd' } as never, request, [])
    expect(prompt).toContain('Reject a skip whose claim has nothing behind it in the traces, and say which claim.')
    expect(prompt).toContain('There is no approval with a condition')
  })
})

describe('artifacts', () => {
  it('include source, test and diff files', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'drillmaster-source-artifacts-'))
    try {
      execFileSync('git', ['init', '-q'], { cwd: dir })
      await writeFile(path.join(dir, 'csv.js'), 'export const toCsv = () => ""')
      await writeFile(path.join(dir, 'change.diff'), '+ one line')
      expect(await readArtifactFromWorkFolder(dir, 'csv.js')).toMatchObject({ mediaType: 'text/plain' })
      expect(await readArtifactFromWorkFolder(dir, 'change.diff')).toMatchObject({ mediaType: 'text/x-diff' })
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
