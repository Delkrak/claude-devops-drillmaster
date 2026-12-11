import { beforeAll, describe, expect, it } from 'vitest'
import { folderKey } from '../../src/adapters/projects.js'
import { Drillmaster } from '../../src/app.js'
import { applyWorkflowOps, WorkflowOp } from '../../src/core/retro.js'
import { FINDINGS, ownerDecides, reviewOf, seedWorkflow, testPorts, WORKFLOW_3 } from '../helpers.js'

const PROJECT = '/projects/stage'
let app: Drillmaster
let ports: ReturnType<typeof testPorts>

const stage = async (args: Record<string, unknown>) => {
  const result = await app.callTool(PROJECT, 'workflow_stage', args)
  return result.isError ? (result.content[0] as { text: string }).text : (result.structuredContent as any)
}
const events = async () => (await ports.store.read(folderKey(PROJECT))) as any[]
/** An event another machine wrote, imported just after the latest one here. */
const imported = async (event: Record<string, unknown>) => {
  const at = new Date(Date.parse((await events()).at(-1).at) + 500).toISOString()
  await ports.store.append(folderKey(PROJECT), { id: `other_${(await events()).length}`, at, ...event } as any)
}

const TWICE = { change: 'run the tests twice', purpose: 'flaky tests slip through', ops: [{ op: 'change_step', step: '1.1', instruction: 'Run npm test twice.' }], open_items: 'go_through' }
const LINT = { change: 'lint before the PR', purpose: 'Owner fixed lint', ops: [{ op: 'add_step', stage: '1', after: '1.1', step: { name: 'lint', instruction: 'Run the linter.', gate: 'self', rules: [], report: [] } }], open_items: 'redo' }
const DESCRIBE = { change: 'describe the PR better', purpose: 'Owner asked what it does', ops: [{ op: 'change_step', step: '1.3', instruction: 'Say what the PR changes and why.' }], open_items: 'go_through' }

beforeAll(async () => {
  ports = testPorts()
  await seedWorkflow(ports, PROJECT, WORKFLOW_3)
  app = new Drillmaster(ports)
})

describe('the staged change, edit by edit', () => {
  it('stages outside a retrospective, and says so', async () => {
    expect(await stage({ action: 'show' })).toMatchObject({ staged: null })
    const first = await stage({ action: 'add', ...TWICE })
    expect(first).toMatchObject({ changes: [{ n: 1, change: 'run the tests twice', level: 'minor', open_items: 'go_through' }], staged_on: '3.0.0', after_version: '3.1.0', retrospectives: 'staged outside a retrospective', hand_in: null })
  })

  it('records every retrospective that runs while it is staged', async () => {
    ports.reviewer.enqueue('retrospective', FINDINGS)
    await app.callTool(PROJECT, 'workflow_retrospective', { action: 'run' })
    expect((await stage({ action: 'show' })).retrospectives).toEqual([expect.any(String)])
  })

  it('stages each change on the ones before it, and refuses an edit that makes a later one point elsewhere', async () => {
    await stage({ action: 'add', ...LINT })
    expect(await stage({ action: 'add', ...DESCRIBE })).toMatchObject({ after_version: '4.0.0', level: 'major' })
    expect(await stage({ action: 'remove', n: 2 })).toMatch(/Change 2 \("describe the PR better"\) doesn't apply: There is no step 1\.3/)
    const lintLast = [{ op: 'add_step', stage: '1', step: { name: 'lint', instruction: 'Run the linter.', gate: 'self', rules: [], report: [] } }]
    expect(await stage({ action: 'amend', n: 2, ops: lintLast })).toMatch(/This edit makes change 3 \("describe the PR better"\) touch other stages, steps or rules than before/)
    expect(await stage({ action: 'amend', n: 1, change: 'run the tests twice, always' })).toMatchObject({ changes: [{ change: 'run the tests twice, always' }, { change: 'lint before the PR' }, { change: 'describe the PR better' }] })
    expect(await stage({ action: 'amend', n: 9, change: 'x' })).toMatch(/There is no change 9: the staged change has 3/)
  })

  it('withdraws a hand-in on any edit, and numbers the next one on', async () => {
    ports.reviewer.enqueue('stage_review', reviewOf())
    expect(await stage({ action: 'hand_in' })).toMatchObject({ hand_in: { n: 1, decided: null } })
    expect(await stage({ action: 'amend', n: 3, purpose: 'Owner asked what the PR does' })).toMatchObject({ hand_in: null, note: expect.stringContaining('Hand-in 1 is withdrawn') })
    expect((await app.state(PROJECT)).ownerWordsUndecided).toEqual({})
    ports.reviewer.enqueue('stage_review', reviewOf())
    expect(await stage({ action: 'hand_in' })).toMatchObject({ hand_in: { n: 2 } })
  })

  it('ignores an edit another machine made on a staged change that had moved on', async () => {
    const stale = (await events()).find((event) => event.type === 'change_staged')!.id
    await imported({ type: 'change_staged', base: stale, edit: 'remove', n: 1, on_version: '3.0.0' })
    const shown = await stage({ action: 'show' })
    expect(shown.changes).toHaveLength(3)
    expect(shown.hand_in).toMatchObject({ n: 2 })
    expect(shown.ignored_from_other_machines).toEqual([expect.objectContaining({ type: 'change_staged', why: expect.stringContaining(`made on ${stale}`) })])
  })

  it('refuses to apply on a workflow another machine changed, until it is rebased and handed in again', async () => {
    expect(await ownerDecides(app, PROJECT, (question) => (question.startsWith('Hand-in ') ? 'Approve' : undefined))).toMatch(/Owner approved hand-in 2 in chat/)
    // Another machine applied a version that takes step 1.1 out: change 1 now points at the wrong step.
    const moved = applyWorkflowOps(WORKFLOW_3, [WorkflowOp.parse({ op: 'remove_step', step: '1.1' })])
    await imported({ type: 'workflow_changed', workflow: moved, reason: 'from another machine' })
    expect(await stage({ action: 'apply' })).toMatch(/The workflow changed under the staged change \(3\.0\.0 to 4\.0\.0\)/)
    expect(await stage({ action: 'show' })).toMatchObject({ workflow_moved: { from: '3.0.0', to: '4.0.0' } })
    expect(await stage({ action: 'hand_in' })).toMatch(/rebase first/)

    const rebased = await stage({
      action: 'rebase',
      changes: [
        { n: 1, ops: [{ op: 'change_step', step: '1.1', instruction: 'Write the PR description, twice.' }] },
        { n: 2, ops: [{ op: 'add_step', stage: '1', after: '0', step: { name: 'lint', instruction: 'Run the linter.', gate: 'self', rules: [], report: [] } }] },
        { n: 3, ops: [{ op: 'change_step', step: '1.2', instruction: 'Say what the PR changes and why.' }] },
      ],
    })
    expect(rebased).toMatchObject({ staged_on: '4.0.0', hand_in: null })
    expect(rebased).not.toHaveProperty('workflow_moved')
    ports.reviewer.enqueue('stage_review', reviewOf())
    expect(await stage({ action: 'hand_in' })).toMatchObject({ hand_in: { n: 3 } })
    await ownerDecides(app, PROJECT, (question) => (question.startsWith('Hand-in ') ? 'Approve' : undefined))
    expect(await stage({ action: 'apply' })).toMatchObject({ hand_in: 3, workflow_version: '5.0.0', level: 'major' })
    expect((await app.state(PROJECT)).staged).toBeNull()
  })
})
