import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { readArtifactFromWorkFolder } from '../../src/adapters/artifacts.js'
import type { StepSkipRequested } from '../../src/core/events.js'
import { renderSessionOutline } from '../../src/core/render.js'
import { buildSkipPrompt } from '../../src/core/review.js'
import { WORKFLOW_3 } from '../helpers.js'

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
