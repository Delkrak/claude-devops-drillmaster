import { describe, expect, it } from 'vitest'
import type { DrillmasterEvent, StagedChange } from '../../src/core/events.js'
import { applyStagedChanges, checkEdit, checkRebase, goThroughSteps, handInName, handInVersion, namesVersion } from '../../src/core/stage.js'
import { applyWorkflowOps, WorkflowOp } from '../../src/core/retro.js'
import { foldState } from '../../src/core/state.js'
import { WORKFLOW_3 } from '../helpers.js'

const addStep = (name: string, after: string) => ({ op: 'add_step', stage: '1', after, step: { name, instruction: `Do ${name}.`, gate: 'self', rules: [], report: [name] } })
const change = (added_by: string, ops: unknown[], open_items: StagedChange['open_items'] = 'redo'): StagedChange => ({ change: added_by, purpose: '', ops, open_items, added_by })

describe('applying staged changes', () => {
  it('applies them in order with the same GUIDs every time, and bumps the version by their level', () => {
    const changes = [change('ev_a', [addStep('lint', '1.1')]), change('ev_b', [{ op: 'change_step', step: '1.3', instruction: 'Write it well.' }])]
    const first = applyStagedChanges(WORKFLOW_3, changes)
    const again = applyStagedChanges(WORKFLOW_3, changes)
    expect(first.workflow).toEqual(again.workflow)
    expect(first.workflow.stages[0]!.steps.map((step) => step.name)).toEqual(['run the tests', 'lint', 'say what the pull request changes'])
    expect(first.workflow.version).toBe('4.0.0')
    expect(first.effects[1]!.steps).toEqual([WORKFLOW_3.stages[0]!.steps[1]!.guid])
  })

  it('names the change that does not apply', () => {
    expect(() => applyStagedChanges(WORKFLOW_3, [change('ev_a', [{ op: 'remove_step', step: '4.1' }])])).toThrow(/Change 1 \("ev_a"\) doesn't apply/)
  })
})

describe('checking an edit', () => {
  // Change 2 points at 1.2, the step change 1 adds.
  const before = [change('ev_a', [addStep('lint', '1.1')]), change('ev_b', [{ op: 'change_step', step: '1.2', instruction: 'Lint well.' }])]

  it('refuses an amend that makes a later change hit another step', () => {
    const amended = [change('ev_a', [{ op: 'change_step', step: '1.1', instruction: 'Run all tests.' }]), before[1]!]
    expect(() => checkEdit(WORKFLOW_3, before, amended, 1)).toThrow(/change 2 \("ev_b"\) touch other stages/)
  })

  it('accepts an amend that leaves later changes where they were', () => {
    const amended = [change('ev_a', [{ ...addStep('lint', '1.1'), step: { ...addStep('lint', '1.1').step, report: ['lint output'] } }]), before[1]!]
    expect(() => checkEdit(WORKFLOW_3, before, amended, 1)).not.toThrow()
  })

  it('refuses a remove that moves what a later change points at', () => {
    expect(() => checkEdit(WORKFLOW_3, before, [before[1]!], 0)).toThrow(/change 1 \("ev_b"\)/)
  })
})

describe('go through', () => {
  it('lets open items go through the steps only go-through changes touched', () => {
    const changes = [change('ev_a', [{ op: 'change_step', step: '1.1', instruction: 'Run all tests.' }], 'go_through'), change('ev_b', [{ op: 'change_step', step: '1.2', instruction: 'Say it.' }], 'redo'), change('ev_c', [{ op: 'change_step', step: '1.2', report: ['x'] }], 'go_through')]
    const { effects } = applyStagedChanges(WORKFLOW_3, changes)
    expect(goThroughSteps(changes, effects)).toEqual([WORKFLOW_3.stages[0]!.steps[0]!.guid])
  })
})

describe('folding the staged change', () => {
  const at = (n: number) => `2026-12-11T10:0${n}:00Z`
  const base: DrillmasterEvent[] = [
    { id: 'ev_0', at: at(0), type: 'project_initialized', dir: '/p', workflow: WORKFLOW_3 },
    { id: 'ev_r', at: at(1), type: 'retrospective_ran', retro_id: 'retro_1', work_items: [], findings: { should: '', did: '', why: '', keep: [], improve: [] }, proposals: [] },
    { id: 'ev_1', at: at(2), type: 'change_staged', base: null, edit: 'add', change: 'lint', purpose: 'catch style', ops: [addStep('lint', '1.1')], open_items: 'go_through', on_version: '3.0.0' },
  ]

  it('keeps the changes and the hand-in, and no retrospective, though one ran just before (issue #64)', () => {
    const state = foldState([
      ...base,
      { id: 'ev_2', at: at(3), type: 'stage_handed_in', base: 'ev_1', hand_in: 1, review: 'fine', experiment: { measure: 'm', purpose: 'p' } },
      { id: 'ev_3', at: at(4), type: 'stage_decided', base: 'ev_2', hand_in: 1, approved: true, by: 'owner', via: 'chat', quote: 'yes to hand-in 1' },
    ])
    expect(state.staged).not.toHaveProperty('retro_ids')
    expect(state).not.toHaveProperty('openRetroId')
    expect(state.staged).toMatchObject({ base_version: '3.0.0', changes: [{ change: 'lint', open_items: 'go_through', added_by: 'ev_1' }], hand_in: { n: 1, decided: 'approved' } })
    expect(state.handIns).toBe(1)
  })

  it('withdraws the hand-in on an edit, and ignores an edit made on an older staged change', () => {
    const state = foldState([
      ...base,
      { id: 'ev_2', at: at(3), type: 'stage_handed_in', base: 'ev_1', hand_in: 1, review: 'fine', experiment: { measure: 'm', purpose: 'p' } },
      { id: 'ev_3', at: at(4), type: 'change_staged', base: 'ev_2', edit: 'amend', n: 1, purpose: 'catch more', on_version: '3.0.0' },
      { id: 'ev_4', at: at(5), type: 'change_staged', base: 'ev_2', edit: 'remove', n: 1, on_version: '3.0.0' },
    ])
    expect(state.staged).toMatchObject({ hand_in: null, changes: [{ purpose: 'catch more' }] })
    expect(state.ignoredStaging).toEqual([expect.objectContaining({ event: 'ev_4', type: 'change_staged' })])
  })

  it("folds another machine's edit after the event it was made on, though that machine's clock is behind", () => {
    const state = foldState([
      ...base,
      // Made on ev_1 by a machine whose clock is a minute behind: it carries an earlier time.
      { id: 'ev_b', at: at(1), type: 'change_staged', base: 'ev_1', edit: 'amend', n: 1, purpose: 'catch more', on_version: '3.0.0' },
    ].sort((a, b) => a.at.localeCompare(b.at)) as DrillmasterEvent[])
    expect(state.ignoredStaging).toEqual([])
    expect(state.staged).toMatchObject({ changes: [{ purpose: 'catch more' }] })
  })

  it('is left as it is by a retrospective that runs while it is staged, and is gone once dropped (issue #64)', () => {
    const before = foldState(base)
    const after = foldState([...base, { id: 'ev_r2', at: at(3), type: 'retrospective_ran', retro_id: 'retro_2', work_items: [], findings: { should: '', did: '', why: '', keep: [], improve: [] }, proposals: [] }])
    expect(after.staged).toEqual(before.staged)
    const dropped = foldState([...base, { id: 'ev_2', at: at(3), type: 'stage_dropped', base: 'ev_1', quote: 'drop the staged change' }])
    expect(dropped.staged).toBeNull()
  })

  it('keeps the version a hand-in stored, and computes it for a hand-in from before 0.23 (issue #64)', () => {
    const handedIn = (version?: string): DrillmasterEvent => ({ id: 'ev_2', at: at(3), type: 'stage_handed_in', base: 'ev_1', hand_in: 1, review: 'fine', experiment: { measure: 'm', purpose: 'p' }, ...(version ? { version } : {}) })
    const stored = foldState([...base, handedIn('9.9.9')])
    expect(stored.staged?.hand_in?.version).toBe('9.9.9')
    expect(handInVersion(stored)).toBe('9.9.9')
    expect(handInName(stored)).toBe('workflow 9.9.9 (hand-in 1)')
    const old = foldState([...base, handedIn()])
    expect(old.staged?.hand_in).not.toHaveProperty('version')
    expect(handInVersion(old)).toBe(applyStagedChanges(WORKFLOW_3, old.staged!.changes).workflow.version)
  })

  it('keeps a version\'s go-through steps, and clears the staged change it applied', () => {
    const state = foldState([...base, { id: 'ev_2', at: at(3), type: 'workflow_changed', workflow: { ...WORKFLOW_3, version: '3.1.0' }, reason: 'r', staged: { hand_in: 1, retro_ids: ['retro_1'], changes: [] }, go_through: ['g1'] }])
    expect(state.staged).toBeNull()
    expect(state.goThrough['3.1.0']).toEqual(['g1'])
    expect(state.latestStagingEvent).toBe('ev_2')
  })
})

describe('naming a workflow version (issue #64)', () => {
  it('names the exact version, and no version it is part of', () => {
    expect(namesVersion('approve workflow 1.1.0', '1.1.0')).toBe(true)
    expect(namesVersion('In AskUserQuestion "...", Owner answered "Approve workflow 1.1.0 (hand-in 4)"', '1.1.0')).toBe(true)
    expect(namesVersion('yes, 1.1.0.', '1.1.0')).toBe(true)
    for (const other of ['approve 11.1.0', 'approve 0.1.1.0', 'approve 1.1.01', 'approve 1.1.0.1', 'approve 1.1', 'approve 1x1x0']) expect(namesVersion(other, '1.1.0')).toBe(false)
  })
})

describe('checking a rebase', () => {
  // Another machine put a step first: what was 1.1 ("run the tests") is 1.2 now.
  const moved = { ...applyWorkflowOps(WORKFLOW_3, [WorkflowOp.parse(addStep('plan', '0'))]), version: '4.0.0' }
  const twice = change('ev_a', [{ op: 'change_step', step: '1.1', instruction: 'Run npm test twice.' }])
  const rebase = (ops: unknown[], base = moved) => checkRebase(WORKFLOW_3, [twice], base, [{ ...twice, ops }])

  it('passes when the references are only re-pointed', () => {
    expect(rebase([{ op: 'change_step', step: '1.2', instruction: 'Run npm test twice.' }]).workflow.stages[0]!.steps[1]!.instruction).toBe('Run npm test twice.')
  })

  it('refuses new operations that do something else, on a new version or on the same one', () => {
    expect(() => rebase([{ op: 'change_step', step: '1.2', instruction: 'Run npm test three times.' }])).toThrow(/^Not rebased: on workflow 4\.0\.0, change 1 \("ev_a"\) would do something else than it did on 3\.0\.0/)
    expect(() => rebase([{ op: 'change_step', step: '1.1', instruction: 'Run npm test three times.' }], WORKFLOW_3)).toThrow(/would do something else/)
  })

  it('refuses a rebase without new operations whose numbers now point at another step', () => {
    expect(() => rebase(twice.ops)).toThrow(/would do something else/)
  })

  it('refuses an added step now placed next to another', () => {
    const lint = change('ev_l', [addStep('lint', '1.1')])
    expect(() => checkRebase(WORKFLOW_3, [lint], moved, [{ ...lint, ops: [addStep('lint', '1.1')] }])).toThrow(/would do something else/)
    expect(checkRebase(WORKFLOW_3, [lint], moved, [{ ...lint, ops: [addStep('lint', '1.2')] }]).workflow.stages[0]!.steps.map((step) => step.name)).toEqual(['plan', 'run the tests', 'lint', 'say what the pull request changes'])
  })

  it('passes onto a version that added another item to the same list', () => {
    const report = change('ev_r', [{ op: 'change_step', step: '1.1', report: [...WORKFLOW_3.stages[0]!.steps[0]!.report, 'flaky tests'] }])
    const more = { ...applyWorkflowOps(WORKFLOW_3, [WorkflowOp.parse({ op: 'change_step', step: '1.1', report: [...WORKFLOW_3.stages[0]!.steps[0]!.report, 'duration'] })]), version: '3.1.0' }
    const rebased = checkRebase(WORKFLOW_3, [report], more, [{ ...report, ops: [{ op: 'change_step', step: '1.1', report: [...WORKFLOW_3.stages[0]!.steps[0]!.report, 'duration', 'flaky tests'] }] }])
    expect(rebased.workflow.stages[0]!.steps[0]!.report).toContain('flaky tests')
    expect(() => checkRebase(WORKFLOW_3, [report], more, [{ ...report, ops: [{ op: 'change_step', step: '1.1', report: [...WORKFLOW_3.stages[0]!.steps[0]!.report, 'flaky tests'] }] }])).toThrow(/would do something else/)
  })
})

describe("the project's own key pattern in a staged change (issue #39)", () => {
  const kee = change('ev_k', [{ op: 'set_key_pattern', pattern: 'KEE-\\d+' }])

  it('counts as what the change touched', () => {
    expect(applyStagedChanges(WORKFLOW_3, [kee]).effects[0]).toEqual({ touched: ['key_pattern'], steps: [] })
  })

  it('is compared at a rebase: setting a pattern the new version already has does something else', () => {
    const moved = { ...applyWorkflowOps(WORKFLOW_3, [WorkflowOp.parse(addStep('plan', '0'))]), version: '4.0.0' }
    expect(checkRebase(WORKFLOW_3, [kee], moved, [kee]).workflow.key_pattern).toBe('KEE-\\d+')
    const alreadySet = { ...WORKFLOW_3, key_pattern: 'KEE-\\d+', version: '3.0.1' }
    expect(() => checkRebase(WORKFLOW_3, [kee], alreadySet, [kee])).toThrow(/would do something else/)
  })
})
