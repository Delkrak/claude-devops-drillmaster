import { describe, expect, it } from 'vitest'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { averageMeasure, measureBaseline, measureDeliveredItems } from '../../src/core/measures.js'
import { z } from 'zod'
import type { PlanExperiment } from '../../src/core/events.js'
import type { ItemMeasures } from '../../src/core/measures.js'
import { applyWorkflowOps, InvalidChange, levelOfOps, readPostMortemAnswer, readRetroAnswer, readStageReviewAnswer, withExperiment, WORKFLOW_OP_REFERENCE, WorkflowOp } from '../../src/core/retro.js'
import { applyStagedChanges } from '../../src/core/stage.js'
import type { WorkflowDocument } from '../../src/core/workflow.js'
import { migrateWorkflow, workflowZero, WorkflowDocument as WorkflowSchema } from '../../src/core/workflow.js'
import { EXPERIMENT_1, OBJECTIVE, WORKFLOW_3 } from '../helpers.js'

const w0 = workflowZero(OBJECTIVE as never)
const sequentialGuids = () => {
  let made = 0
  return () => `guid-${++made}`
}
const testStep = { name: 'run the tests', instruction: 'Run npm test.', gate: 'self' as const, rules: ['test 1.1'], report: ['test result'] }
const testRule = { id: '1.1', rule: 'the tests run green before a PR', verified_by: 'the test output' }

/** A staged change applied as apply does: its changes in order, as one version with its experiment. */
function applyPlan(current: WorkflowDocument, plan: { changes: { change: string; ops: unknown[] }[]; experiment: PlanExperiment }, items: readonly ItemMeasures[], today: string, title: string) {
  const changes = plan.changes.map((change, index) => ({ ...change, added_by: `add_${index}` }))
  const after = applyStagedChanges(current, changes)
  const ops = changes.flatMap((change) => z.array(WorkflowOp).parse(change.ops))
  return { level: after.level, workflow: withExperiment(current, after.workflow, ops, plan, items, today, title) }
}

describe('workflow operations', () => {
  it('grows workflow_0 into a first work stage with its work policy', () => {
    const next = applyWorkflowOps(
      w0,
      [
        { op: 'add_policy', name: 'test', rules: [testRule] },
        { op: 'add_stage', name: 'build', purpose: 'the change works', steps: [testStep] },
      ],
      sequentialGuids(),
    )
    expect(next.version).toBe('1.0.0')
    expect(next.policies).toEqual([{ guid: 'guid-1', name: 'test', rules: [{ guid: 'guid-2', ...testRule }] }])
    expect(next.stages).toEqual([{ guid: 'guid-3', n: 1, name: 'build', purpose: 'the change works', steps: [{ guid: 'guid-4', n: 1, ...testStep }] }])
  })

  it('renumbers after inserting and removing', () => {
    const next = applyWorkflowOps(WORKFLOW_3, [
      { op: 'add_step', stage: '1', after: '0', step: { name: 'read the issue', instruction: 'Read it.', gate: 'self', rules: [], report: [] } },
      { op: 'remove_step', step: '1.3' },
      { op: 'add_stage', name: 'refine', purpose: 'Owner and Agent agree', after: '0', steps: [{ name: 'write criteria', instruction: 'Write them.', gate: 'owner', rules: [], report: [] }] },
    ])
    expect(next.stages.map((s) => [s.n, s.name, s.steps.map((x) => `${x.n}:${x.name}`)])).toEqual([
      [1, 'refine', ['1:write criteria']],
      [2, 'build', ['1:read the issue', '2:run the tests']],
      [3, 'review', ['1:Owner approves']],
    ])
  })

  it('changes steps, rules and the objective', () => {
    const next = applyWorkflowOps(WORKFLOW_3, [
      { op: 'change_step', step: '1.2', gate: 'drillmaster' },
      { op: 'change_rule', rule: 'pr 1.1', verified_by: 'reading the PR' },
      { op: 'set_objective', measures: ['gate_rejections_per_item'] },
    ])
    expect(next.stages[0]!.steps[1]!.gate).toBe('drillmaster')
    expect(next.policies[1]!.rules[0]!.verified_by).toBe('reading the PR')
    expect(next.objective).toEqual({ text: OBJECTIVE.text, measures: ['gate_rejections_per_item'] })
  })

  it('refuses changes that leave the workflow invalid', () => {
    expect(() => applyWorkflowOps(WORKFLOW_3, [{ op: 'remove_rule', rule: 'pr 1.1' }])).toThrow(/unknown rule/)
    expect(() => applyWorkflowOps(w0, [{ op: 'remove_stage', stage: '1' }])).toThrow(InvalidChange)
    expect(() => applyWorkflowOps(WORKFLOW_3, [{ op: 'add_step', stage: '1', after: '2.1', step: testStep }])).toThrow(/not in stage 1/)
    expect(() => applyWorkflowOps(w0, [{ op: 'add_stage', name: 'b', purpose: 'p', steps: [{ ...testStep }] }])).toThrow(/unknown rule/)
  })

  it('keeps the GUIDs of what it changes; a label renamed is renamed in every if, and refuses removal while an if names it', () => {
    const withLarge = applyWorkflowOps(WORKFLOW_3, [{ op: 'add_label', label: { name: 'large', description: 'It touches several files.' } }], sequentialGuids())
    expect(withLarge.labels).toEqual([{ guid: 'guid-1', name: 'large', description: 'It touches several files.' }])
    const next = applyWorkflowOps(withLarge, [
      { op: 'add_step', stage: '1', after: '0', step: { name: 'read the issue', instruction: 'Read it.', gate: 'self', rules: [], report: [], if: 'large' } },
      { op: 'change_step', step: 'step 1.3', name: 'describe the pull request' },
      { op: 'change_label', label: 'large', name: 'big' },
    ])
    expect(next.stages[0]!.steps[2]).toMatchObject({ name: 'describe the pull request', guid: WORKFLOW_3.stages[0]!.steps[1]!.guid })
    expect([next.labels[0], next.stages[0]!.steps[0]!.if]).toEqual([{ guid: 'guid-1', name: 'big', description: 'It touches several files.' }, 'big'])
    expect(() => applyWorkflowOps(next, [{ op: 'remove_label', label: 'big' }])).toThrow(/Label "big" is named in the if of step 1\.1\. Change those first\./)
    expect(applyWorkflowOps(next, [{ op: 'change_step', step: '1.1', if: '' }, { op: 'remove_label', label: 'big' }]).labels).toEqual([])
  })

  it('takes the input ops written before labels, as the labels they become, dropping where they were set', () => {
    const size = { name: 'size', options: [{ value: 's', description: 'small' }, { value: 'l', description: 'large' }], set_at: '1.2', by: 'agent' as const, instruction: 'pick' }
    const withSize = applyWorkflowOps(WORKFLOW_3, [{ op: 'add_input', input: size }], sequentialGuids())
    expect(withSize.labels.map((label) => [label.name, 'set_at' in label, label.from_input?.option])).toEqual([
      ['s', false, 's'],
      ['l', false, 'l'],
    ])
    const ifSmall = applyWorkflowOps(withSize, [{ op: 'change_step', step: '2.1', if: "size == 's'" }])
    expect(ifSmall.stages[1]!.steps[0]!.if).toBe('s')
  })

  it("names an added input's option like a label the workflow already lists after its input", () => {
    const withBug = applyWorkflowOps(WORKFLOW_3, [{ op: 'add_label', label: { name: 'bug', description: 'Something is wrong.' } }], sequentialGuids())
    const kind = { name: 'kind', options: [{ value: 'bug', description: 'wrong' }, { value: 'feature', description: 'new' }], instruction: 'Bug or feature?' }
    expect(applyWorkflowOps(withBug, [{ op: 'add_input', input: kind }], sequentialGuids()).labels.map((label) => label.name)).toEqual(['bug', 'kind-bug', 'feature'])
  })

  describe('an input op written before labels, changing an input with options', () => {
    const size = { name: 'size', options: [{ value: 's', description: 'Small.' }, { value: 'l', description: 'large' }], instruction: 'How big is it?' }
    const withSize = applyWorkflowOps(WORKFLOW_3, [{ op: 'add_input', input: size }], sequentialGuids())
    const descriptions = (workflow: WorkflowDocument) => workflow.labels.map((label) => label.description)

    it('keeps where each label came from: its option, its description and the input instruction', () => {
      expect(descriptions(withSize)).toEqual(['Small. How big is it? One of: s, l.', 'large. How big is it? One of: s, l.'])
      expect(withSize.labels.map((label) => label.from_input)).toEqual([
        { guid: 'guid-1', name: 'size', option: 's', option_description: 'Small.', instruction: 'How big is it?' },
        { guid: 'guid-1', name: 'size', option: 'l', option_description: 'large', instruction: 'How big is it?' },
      ])
      expect(WorkflowSchema.parse(withSize).labels).toEqual(withSize.labels)
    })

    it('rebuilds the descriptions from them when only the instruction changes', () => {
      const reworded = applyWorkflowOps(withSize, [{ op: 'change_input', input: 'size', instruction: 'How many files?' }])
      expect(descriptions(reworded)).toEqual(['Small. How many files? One of: s, l.', 'large. How many files? One of: s, l.'])
      expect(reworded.labels.map((label) => label.guid)).toEqual(withSize.labels.map((label) => label.guid))
    })

    it('keeps the instruction when only the options change', () => {
      const regrouped = applyWorkflowOps(withSize, [{ op: 'change_input', input: 'size', options: [{ value: 's', description: 'one file' }, { value: 'm', description: 'a few' }, { value: 'l', description: 'many' }] }])
      expect(descriptions(regrouped)).toEqual(['one file. How big is it? One of: s, m, l.', 'a few. How big is it? One of: s, m, l.', 'many. How big is it? One of: s, m, l.'])
    })

    it('reads a stored document whose labels came from an input before they kept that, filling it in', () => {
      // As Drillmaster stored them then: "<option description>. <instruction> One of: ...".
      const told = ['Small.. How big is it? One of: s, l.', 'large. How big is it? One of: s, l.']
      const stored = { ...withSize, version: '3.1.0', labels: withSize.labels.map(({ from_input, ...label }, index) => ({ ...label, description: told[index]!, from_input: { guid: from_input!.guid, name: from_input!.name, option: from_input!.option } })) }
      expect(WorkflowSchema.safeParse(stored).success).toBe(true)
      // After the version that kept it, from that version; with none, from its description.
      const origins = withSize.labels.map((label) => label.from_input)
      expect(migrateWorkflow(stored, withSize).labels.map((label) => label.from_input)).toEqual(origins)
      expect(migrateWorkflow(stored).labels.map((label) => label.from_input)).toEqual(origins)
      const reworded = applyWorkflowOps(migrateWorkflow(stored), [{ op: 'change_input', input: 'size', instruction: 'How many files?' }])
      expect(descriptions(reworded)).toEqual(['Small. How many files? One of: s, l.', 'large. How many files? One of: s, l.'])
    })
  })

  it('reads operations written before references', () => {
    expect(WorkflowOp.parse({ op: 'change_step', stage: 1, step: 2, gate: 'drillmaster' })).toEqual({ op: 'change_step', step: '1.2', gate: 'drillmaster' })
    expect(WorkflowOp.parse({ op: 'add_step', stage: 1, after: 2, step: testStep })).toEqual({ op: 'add_step', stage: '1', after: '1.2', step: testStep })
    expect(WorkflowOp.parse({ op: 'change_rule', ref: 'pr 1.1', rule: 'reworded' })).toEqual({ op: 'change_rule', rule: 'pr 1.1', text: 'reworded' })
    expect(WorkflowOp.parse({ op: 'remove_metric', name: 'size' })).toEqual({ op: 'remove_input', input: 'size' })
    expect(WorkflowOp.parse({ op: 'change_metric', metric: 'size', at_step: '1.2', categories: [{ value: 's', description: 'small' }, { value: 'l', description: 'large' }] })).toEqual({
      op: 'change_input',
      input: 'size',
      set_at: '1.2',
      options: [{ value: 's', description: 'small' }, { value: 'l', description: 'large' }],
    })
    expect(WorkflowOp.parse({ op: 'add_metric', metric: { name: 'size', categories: [{ value: 's', description: 'small' }, { value: 'l', description: 'large' }], at: { stage: 1, step: 1 }, by: 'agent', instruction: 'pick' } })).toMatchObject({ op: 'add_input', input: { set_at: '1.1', options: [{ value: 's' }, { value: 'l' }] } })
  })
})

describe('applying a plan', () => {
  const items = [1, 2, 3].map((n) => ({
    work_item_id: `wi_${n}`,
    issue: `#${n}`,
    workflow_version: '0.0.0',
    delivered_at: `2026-11-0${n}T10:00:00Z`,
    inputs: {},
    labels: {},
    passed_step_guids: [],
    rejections_by_rule: {},
    values: { gate_rejections_per_item: n, review_rounds_per_item: 0, minutes_per_item: 1, tool_calls_per_item: 5 },
  }))

  it("applies every change as one version, opening one workflow experiment with the measure's baseline", () => {
    const plan = {
      changes: [
        { id: 1, change: 'add a test policy', purpose: 'a rule for tests', ops: [{ op: 'add_policy', name: 'test', rules: [testRule] }] },
        { id: 2, change: 'add a test step', purpose: 'Owner had to ask for tests', ops: [{ op: 'add_stage', name: 'build', purpose: 'the change works', steps: [testStep] }] },
      ],
      experiment: { measure: 'gate_rejections_per_item', purpose: 'Owner stops asking for tests', hypothesis: 'a test step stops the asking', target: 1, judge_after: 2 },
    }
    const next = applyPlan(w0, plan, items, '2026-11-09', 'plan 1 of retro_1: add a test policy; add a test step')
    expect(next.level).toBe('major')
    expect(next.workflow).toMatchObject({ version: '1.0.0', policies: [{ name: 'test' }], stages: [{ name: 'build' }] })
    expect(next.workflow.experiments).toEqual([
      {
        id: 1,
        change: 'plan 1 of retro_1: add a test policy; add a test step',
        purpose: 'Owner stops asking for tests',
        hypothesis: 'a test step stops the asking',
        null_hypothesis: '"plan 1 of retro_1: add a test policy; add a test step" makes no difference to gate_rejections_per_item.',
        measure: 'gate_rejections_per_item',
        baseline: 2,
        baseline_sd: 0.82,
        baseline_items: 3,
        target: 1,
        judge_after: 2,
        affects: [next.workflow.stages[0]!.steps[0]!.guid],
        version: '1.0.0',
        started: '2026-11-09',
      },
    ])
  })

  it('judging an experiment ends it without opening a new one', () => {
    const withExperiment = { ...WORKFLOW_3, experiments: [{ ...EXPERIMENT_1, id: 4 }] }
    const plan = { changes: [{ id: 1, change: 'keep experiment 4', purpose: 'it worked', ops: [{ op: 'end_experiment', id: 4, outcome: 'kept' }] }], experiment: { measure: 'owner_friction_per_item', purpose: 'p' } }
    const next = applyPlan(withExperiment, plan, items, '2026-11-09', 'plan 1')
    expect(next.workflow.experiments).toEqual([])
    expect(next).toMatchObject({ level: 'patch', workflow: { version: '3.0.1' } })
  })
})

describe("reading Drillmaster's answers", () => {
  const findings = { should: 's', did: 'd', why: 'w', keep: 'k', improve: 'i' }

  it('reads findings only: the changes come from the plan of what Owner agreed', () => {
    expect(readRetroAnswer(w0, { findings, proposals: [{ change: 'ignored', ops: [] }] })).toEqual({ findings: expect.objectContaining({ should: 's' }) })
  })

  it('reads an experiment it cannot use as none given, and says a staged change that only ends experiments is not measured', () => {
    const workflow = { ...WORKFLOW_3, experiments: [{ ...EXPERIMENT_1, id: 4 }] }
    const ops = [WorkflowOp.parse({ op: 'end_experiment', id: 4, outcome: 'kept' })]
    const endOnly = readStageReviewAnswer(workflow, applyWorkflowOps(workflow, ops), ops, { review: 'Fine.', experiment: 'none' })
    expect(endOnly).toMatchObject({ review: 'Fine.', experiment: { measure: WORKFLOW_3.objective.measures[0] } })
    expect(endOnly.experiment_problem).toBe('These changes only end experiments, change what is measured or set the key pattern, so there is nothing to measure.')
  })

  it('sets the version level from what changes', () => {
    expect(levelOfOps([{ op: 'add_step', stage: '1', step: { ...testStep } }])).toBe('major')
    expect(levelOfOps([{ op: 'change_step', step: '1.1', rules: [] }])).toBe('major')
    expect(levelOfOps([{ op: 'change_step', step: '1.1', instruction: 'Run it twice.' }])).toBe('minor')
    expect(levelOfOps([{ op: 'change_rule', rule: 'pr 1.1', text: 'reworded' }])).toBe('minor')
    expect(levelOfOps([{ op: 'end_experiment', id: 1, outcome: 'kept' }])).toBe('patch')
    expect(applyWorkflowOps(WORKFLOW_3, [{ op: 'change_stage', stage: '1', purpose: 'it works' }]).version).toBe('3.1.0')
  })

  it('refuses a retrospective without findings, and reads post mortems from text', () => {
    expect(() => readRetroAnswer(w0, 'nothing to say')).toThrow(/no findings/)
    expect(readPostMortemAnswer('Here: {"keep":"k","change":[{"refs":["step 1.2","step 9.9"],"text":"c"}],"experiment_reflections":"none"}', WORKFLOW_3, [])).toEqual({
      keep: [{ refs: [], text: 'k' }],
      change: [{ refs: [{ ref: 'step 1.2', guid: WORKFLOW_3.stages[0]!.steps[1]!.guid }], text: 'c' }],
      experiment_reflections: [],
    })
  })

  it('resolves the references in the findings, and keeps feedback on a tool, named as the tool is called now', () => {
    const read = readRetroAnswer(WORKFLOW_3, { findings: { ...findings, keep: [{ refs: ['step 1.1'], text: 'tests first' }], improve: [{ refs: ['tool work_deliver', 'policy nowhere'], text: 'take .js files' }] }, proposals: [] }, ['work_item_deliver'])
    expect(read.findings.keep).toEqual([{ refs: [{ ref: 'step 1.1', guid: WORKFLOW_3.stages[0]!.steps[0]!.guid }], text: 'tests first' }])
    expect(read.findings.improve).toEqual([{ refs: [{ ref: 'tool work_item_deliver', guid: null }], text: 'take .js files' }])
  })


})

describe('measures', () => {
  const at = (m: number) => `2026-11-09T10:${String(m).padStart(2, '0')}:00.000Z`
  const events: DrillmasterEvent[] = [
    { id: 'a', at: at(0), type: 'work_item_started', work_item_id: 'wi_1', issue: '#1', workflow_version: '0.0.0', token_hash: 'h', stage: null, step: null },
    { id: 'b', at: at(1), type: 'work_trace', session_id: 's', work_item_id: 'wi_1', stage: null, step: null, hook: 'UserPromptSubmit', prompt: 'you forgot the tests' },
    { id: 'c', at: at(2), type: 'work_trace', session_id: 's', work_item_id: 'wi_1', stage: null, step: null, hook: 'PostToolUse', tool: 'Bash' },
    { id: 'e', at: at(3), type: 'gate_verdict', work_item_id: 'wi_1', stage: 1, step: 1, accepted: true, by: 'owner', via: 'question', why: 'Owner approved.', rule: null, next: { stage: null, step: null }, done: true },
    { id: 'f', at: at(10), type: 'work_item_delivered', work_item_id: 'wi_1', pr: '#2' },
    // After delivery: a correction that makes Agent change the work counts once...
    { id: 'g', at: at(11), type: 'work_trace', session_id: 's', work_item_id: 'wi_1', stage: null, step: null, hook: 'UserPromptSubmit', prompt: 'you forgot CHANGES.md' },
    { id: 'g2', at: at(11), type: 'work_trace', session_id: 's', work_item_id: 'wi_1', stage: null, step: null, hook: 'PostToolUse', tool: 'Edit' },
    { id: 'g3', at: at(11), type: 'work_trace', session_id: 's', work_item_id: 'wi_1', stage: null, step: null, hook: 'PostToolUse', tool: 'Bash' },
    // ...while the next instruction, followed only by Drillmaster's tools, does not.
    { id: 'g4', at: at(12), type: 'work_trace', session_id: 's', work_item_id: 'wi_1', stage: null, step: null, hook: 'UserPromptSubmit', prompt: 'now do issue #2' },
    { id: 'g5', at: at(12), type: 'work_trace', session_id: 's', work_item_id: 'wi_1', stage: null, step: null, hook: 'PostToolUse', tool: 'mcp__plugin_devops-drillmaster_drillmaster__work_report' },
    { id: 'h', at: at(12), type: 'work_item_started', work_item_id: 'wi_2', issue: '#2', workflow_version: '0.0.0', token_hash: 'h2', stage: null, step: null },
  ]

  it('counts per delivered work item: each prompt and no approval, and after delivery only prompts that changed the work', () => {
    expect(measureDeliveredItems(events)).toEqual([
      {
        work_item_id: 'wi_1',
        issue: '#1',
        workflow_version: '0.0.0',
        delivered_at: at(10),
        inputs: {},
        labels: {},
        passed_step_guids: [],
        rejections_by_rule: {},
        values: { owner_friction_per_item: 2, gate_rejections_per_item: 0, review_rounds_per_item: 0, minutes_per_item: 10, tool_calls_per_item: 1 },
      },
    ])
  })

  it('averages, with a baseline of 0 before any work item is delivered', () => {
    expect(averageMeasure([], 'minutes_per_item')).toBeNull()
    expect(measureBaseline([], 'minutes_per_item')).toBe(0)
    expect(averageMeasure(measureDeliveredItems(events), 'minutes_per_item')).toBe(10)
  })
})

describe('the measures a retrospective defines', () => {
  const policyFriction = { name: 'policy friction', short: 'PF', color: 'orange' as const, definition: 'Owner caught what a rule should have caught.', show: true }

  it('adds, changes and removes a measure, as a patch that opens no experiment', () => {
    const added = applyWorkflowOps(w0, [{ op: 'add_measure', measure: policyFriction }])
    expect(added).toMatchObject({ version: '0.0.1', measures: [policyFriction] })
    expect(levelOfOps([{ op: 'add_measure', measure: policyFriction }])).toBe('patch')
    const plan = { changes: [{ id: 1, change: 'measure policy friction', purpose: 'see where rules miss', ops: [{ op: 'add_measure', measure: policyFriction }] }], experiment: { measure: 'gate_rejections_per_item', purpose: 'p' } }
    expect(applyPlan(w0, plan, [], '2026-11-24', 'plan 1').workflow.experiments).toEqual([])
    const changed = applyWorkflowOps(added, [{ op: 'change_measure', measure: 'policy friction', show: false }])
    expect(changed.measures).toEqual([{ ...policyFriction, show: false }])
    expect(applyWorkflowOps(changed, [{ op: 'remove_measure', measure: 'policy friction' }]).measures).toEqual([])
  })

  it('refuses a measure defined twice, one it does not define, and removing one the objective uses', () => {
    const added = applyWorkflowOps(w0, [{ op: 'add_measure', measure: policyFriction }])
    expect(() => applyWorkflowOps(added, [{ op: 'add_measure', measure: policyFriction }])).toThrow(/already exists/)
    expect(() => applyWorkflowOps(added, [{ op: 'change_measure', measure: 'happiness', show: false }])).toThrow(/defines no measure "happiness"/)
    const inObjective = applyWorkflowOps(added, [{ op: 'set_objective', measures: ['policy friction'] }])
    expect(() => applyWorkflowOps(inObjective, [{ op: 'remove_measure', measure: 'policy friction' }])).toThrow(/neither counted by Drillmaster nor defined/)
  })
})

describe("a project's own key pattern (issue #39)", () => {
  it('sets it, changes it and removes it with "", as a patch that opens no experiment', () => {
    const set = applyWorkflowOps(WORKFLOW_3, [{ op: 'set_key_pattern', pattern: 'KEE-\\d+' }])
    expect(set).toMatchObject({ version: '3.0.1', key_pattern: 'KEE-\\d+' })
    expect(levelOfOps([{ op: 'set_key_pattern', pattern: 'KEE-\\d+' }])).toBe('patch')
    const plan = { changes: [{ change: 'keys are Linear keys', ops: [{ op: 'set_key_pattern', pattern: 'KEE-\\d+' }] }], experiment: { measure: 'gate_rejections_per_item', purpose: 'p' } }
    expect(applyPlan(WORKFLOW_3, plan, [], '2026-12-13', 'plan 1')).toMatchObject({ level: 'patch', workflow: { experiments: [], key_pattern: 'KEE-\\d+' } })
    expect(applyWorkflowOps(set, [{ op: 'set_key_pattern', pattern: '(KEE|OPS)-\\d+' }]).key_pattern).toBe('(KEE|OPS)-\\d+')
    expect(applyWorkflowOps(set, [{ op: 'set_key_pattern', pattern: '' }])).not.toHaveProperty('key_pattern')
  })

  it('refuses a pattern that is not a regular expression', () => {
    expect(() => applyWorkflowOps(WORKFLOW_3, [{ op: 'set_key_pattern', pattern: 'KEE-(\\d+' }])).toThrow(InvalidChange)
    expect(() => applyWorkflowOps(WORKFLOW_3, [{ op: 'set_key_pattern', pattern: 'KEE-(\\d+' }])).toThrow(/the key pattern KEE-\(\\d\+ is not a regular expression/)
  })

  it('says a staged change that only sets the key pattern is not measured', () => {
    const ops = [WorkflowOp.parse({ op: 'set_key_pattern', pattern: 'KEE-\\d+' })]
    const reviewed = readStageReviewAnswer(WORKFLOW_3, applyWorkflowOps(WORKFLOW_3, ops), ops, { review: 'Fine.', experiment: { measure: 'gate_rejections_per_item', purpose: 'p' } })
    expect(reviewed.experiment_problem).toBe('These changes only end experiments, change what is measured or set the key pattern, so there is nothing to measure.')
  })

  it('is in the operations Agent is told about', () => {
    expect(WORKFLOW_OP_REFERENCE).toContain('{"op":"set_key_pattern","pattern":"KEE-\\\\d+"}')
  })

  it('stores the pattern without the spaces around it, so it still matches keys', () => {
    expect(applyWorkflowOps(WORKFLOW_3, [{ op: 'set_key_pattern', pattern: ' KEE-\\d+ ' }]).key_pattern).toBe('KEE-\\d+')
  })
})
