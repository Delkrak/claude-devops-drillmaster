import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { migrateEvent } from '../../src/core/feedback.js'
import { migrateWorkflow, type WorkflowDocument } from '../../src/core/workflow.js'
import { workflowPageView, type WorkflowPage } from '../../src/core/workflowPage.js'

const FIXTURE = new URL('../viewer/fixtures/reviewed-run.json', import.meta.url)
const reviewedRun = () => (JSON.parse(readFileSync(FIXTURE, 'utf8')) as DrillmasterEvent[]).map(migrateEvent)
/** The moment of the accepted mock, docs/design/workflow.html. */
const MOCK_MOMENT = '2026-11-20T19:10:16.785Z'

const seedWorkflow = () => migrateWorkflow((reviewedRun()[0] as Extract<DrillmasterEvent, { type: 'project_initialized' }>).workflow)
const guidOf = (workflow: WorkflowDocument, stage: number, step: number) => workflow.stages.find((s) => s.n === stage)!.steps.find((s) => s.n === step)!.guid

let clock = 0
const event = (fields: Record<string, unknown>) => ({ id: `e${clock}`, at: `2026-11-20T10:${String(clock++).padStart(2, '0')}:00Z`, ...fields }) as DrillmasterEvent

function project(workflow: WorkflowDocument) {
  clock = 0
  return [event({ type: 'project_initialized', dir: '/p', workflow })]
}
const start = (workflow: WorkflowDocument, id: string, kind: string) => [
  event({ type: 'work_item_started', work_item_id: id, issue: `#${id}`, description: '', workflow_version: workflow.version, token_hash: id, stage: 1, step: 1 }),
  event({ type: 'session_bound', session_id: `s-${id}`, work_item_id: id }),
  event({ type: 'input_set', work_item_id: id, stage: null, step: null, name: 'kind', value: kind, by: 'agent' }),
]
const verdict = (workflow: WorkflowDocument, id: string, stage: number, step: number, by: string, accepted: boolean, next: { stage: number | null; step: number | null }) =>
  event({ type: 'gate_verdict', work_item_id: id, stage, step, step_guid: guidOf(workflow, stage, step), accepted, by, why: '', rule: null, next, done: next.stage === null })
const prompt = (id: string, stage: number | null, stepGuid?: string) =>
  event({ type: 'work_trace', session_id: `s-${id}`, work_item_id: id, stage, step: null, ...(stepGuid ? { step_guid: stepGuid } : {}), hook: 'UserPromptSubmit', prompt: 'a correction' })
const judged = (id: string, inputEvent: DrillmasterEvent) => event({ type: 'owner_inputs_judged', work_item_id: id, inputs: [{ event: inputEvent.id, friction: true, why: '' }] })
const POLICY_FRICTION = { name: 'policy friction', short: 'PF', color: 'orange' as const, definition: 'Owner caught what a rule should have caught.', show: true }
const HIDDEN = { name: 'retries', short: 'R', color: 'sky' as const, definition: 'Agent ran the same command again.', show: false }
const postMortem = (id: string, measured: { measure: string; step_guid: string | null }[]) =>
  event({
    type: 'post_mortem_written',
    work_item_id: id,
    author: 'drillmaster',
    keep: [],
    change: [],
    experiment_reflections: [],
    measured: [POLICY_FRICTION, HIDDEN].map((measure) => ({ measure: measure.name, occurrences: measured.filter((mark) => mark.measure === measure.name).map((mark) => ({ step_guid: mark.step_guid, events: [], why: '' })) })),
  })

const stepOf = (page: WorkflowPage, stage: number, step: number) => page.stages.find((s) => s.n === stage)!.steps.find((s) => s.n === step)!

describe('the Workflow page', () => {
  it("gives Agent's question to stage a change, with what it would do, also when nothing is staged", () => {
    const workflow = seedWorkflow()
    const init = event({ type: 'project_initialized', dir: '/p', workflow })
    const asked = event({ type: 'stage_asked', staging: { action: 'add', change: 'lint first', purpose: 'Owner fixed lint', ops: [{ op: 'add_step', stage: '1', after: '0', step: { name: 'lint', instruction: 'Run the linter.', gate: 'self', rules: [], report: [] } }], open_items: 'redo' }, key: 'add-1', ask: 'Do you want to change the Drillmaster workflow: lint first?', on_version: workflow.version })
    const page = workflowPageView([init, asked])!
    expect(page.staged).toBeNull()
    expect(page.asked).toMatchObject({ ask: 'Do you want to change the Drillmaster workflow: lint first?', edit: 'add', change: 'lint first', purpose: 'Owner fixed lint', does_not_apply: null })
    expect(page.asked!.does[0]).toBe('new step 1.1 "lint"')
    expect(workflowPageView([init])!.asked).toBeNull()
  })

  it('marks steps that run on one value of one input as alternatives, and no others', () => {
    const page = workflowPageView(project(seedWorkflow()))!
    expect(stepOf(page, 2, 1).alternative).toEqual({ input: 'kind', value: 'bug' })
    expect(stepOf(page, 2, 2).alternative).toEqual({ input: 'kind', value: 'feature' })
    expect(stepOf(page, 3, 3).alternative).toBeNull()
    expect(stepOf(page, 1, 1).alternative).toBeNull()
  })

  it('says each condition in plain words', () => {
    const page = workflowPageView(project(seedWorkflow()))!
    expect(stepOf(page, 2, 1).when).toBe('bug')
    expect(stepOf(page, 3, 3).when).toBe('feature or user visible')
    expect(stepOf(page, 1, 1).when).toBeNull()
  })

  it("shows an item at the next step it takes, before the skip of a step it doesn't meet is recorded", () => {
    const workflow = seedWorkflow()
    const page = workflowPageView([...project(workflow), ...start(workflow, 'wi_1', 'feature'), verdict(workflow, 'wi_1', 1, 1, 'agent', true, { stage: 2, step: 1 })])!
    expect(stepOf(page, 2, 1).here_now).toEqual([])
    expect(stepOf(page, 2, 2).here_now.map((item) => item.issue)).toEqual(['#wi_1'])
    expect(page.stages[1]!.here_now.map((item) => item.issue)).toEqual(['#wi_1'])
  })

  it('marks items with no reports or gate activity in their current stage as waiting_here', () => {
    const workflow = seedWorkflow()
    const events: DrillmasterEvent[] = [
      ...project(workflow),
      // wi_1 finished stage 1 and arrived at stage 2 (2.2 write the spec) with no work in stage 2 yet -> waiting
      ...start(workflow, 'wi_1', 'feature'),
      verdict(workflow, 'wi_1', 1, 1, 'agent', true, { stage: 2, step: 1 }),
      // wi_2 finished stage 1 and reported an assumption in stage 2 -> in progress (not waiting)
      ...start(workflow, 'wi_2', 'feature'),
      verdict(workflow, 'wi_2', 1, 1, 'agent', true, { stage: 2, step: 1 }),
      event({ type: 'work_reported', work_item_id: 'wi_2', stage: 2, step: 2, step_guid: guidOf(workflow, 2, 2), kind: 'assumption', text: 'column order' }),
      // wi_3 finished stage 1 and submitted the gate in stage 2 -> in progress (not waiting)
      ...start(workflow, 'wi_3', 'feature'),
      verdict(workflow, 'wi_3', 1, 1, 'agent', true, { stage: 2, step: 1 }),
      event({ type: 'gate_submitted', work_item_id: 'wi_3', stage: 2, step: 2, step_guid: guidOf(workflow, 2, 2), gate: 'owner', self_check: [], text: 'spec ready' }),
    ]
    const page = workflowPageView(events)!
    expect(page.stages[1]!.here_now.map((item) => item.issue)).toEqual(['#wi_1', '#wi_2', '#wi_3'])
    expect(page.stages[1]!.waiting_here.map((item) => item.issue)).toEqual(['#wi_1'])
    expect(stepOf(page, 2, 2).here_now.map((item) => item.issue)).toEqual(['#wi_1', '#wi_2', '#wi_3'])
    expect(stepOf(page, 2, 2).waiting_here.map((item) => item.issue)).toEqual(['#wi_1'])
  })

  it('counts an item at the built-in step 0.1 of a workflow with no stages yet as open, not as ready to deliver', () => {
    const empty = migrateWorkflow({ ...seedWorkflow(), stages: [] } as never)
    const events = [...project(empty), event({ type: 'work_item_started', work_item_id: 'wi_1', key: 'KEE-1', title: 'export', description: '', workflow_version: empty.version, token_hash: 'h', stage: 0, step: 1 })]
    const page = workflowPageView(events)!
    expect(page.at_built_in_step.map((item) => item.work_item_id)).toEqual(['wi_1'])
    expect(page.waiting_to_deliver).toEqual([])
  })

  it('places an item on an older version at the same step in the current one', () => {
    const workflow = seedWorkflow()
    const newer: WorkflowDocument = {
      ...workflow,
      version: '9.0.0',
      stages: workflow.stages.map((stage) => (stage.n === 1 ? { ...stage, steps: [{ ...stage.steps[0]!, guid: 'new-step', name: 'a new first step' }, { ...stage.steps[0]!, n: 2 }] } : stage)),
    }
    const page = workflowPageView([...project(workflow), ...start(workflow, 'wi_1', 'bug'), event({ type: 'workflow_changed', workflow: newer })])!
    expect(page.workflow_version).toBe('9.0.0')
    expect(stepOf(page, 1, 2).here_now.map((item) => item.issue)).toEqual(['#wi_1'])
    expect(stepOf(page, 1, 1).here_now).toEqual([])
  })

  it("counts Drillmaster's reviews passed and sent back at their step", () => {
    const workflow = seedWorkflow()
    const page = workflowPageView([
      ...project(workflow),
      ...start(workflow, 'wi_1', 'bug'),
      verdict(workflow, 'wi_1', 4, 4, 'drillmaster', false, { stage: 4, step: 4 }),
      verdict(workflow, 'wi_1', 4, 4, 'drillmaster', true, { stage: null, step: null }),
    ])!
    expect(stepOf(page, 4, 4).reviews).toEqual({ passed: 1, sent_back: 1 })
    expect(page.waiting_to_deliver.map((item) => item.issue)).toEqual(['#wi_1'])
  })

  it('places each occurrence of a shown measure in the stage of the step that should have caught it, or where no step covers it', () => {
    const workflow = { ...seedWorkflow(), objective: { text: 'x', measures: ['gate_rejections_per_item'] }, measures: [POLICY_FRICTION, HIDDEN] }
    const events = [...project(workflow), ...start(workflow, 'wi_1', 'feature')]
    events.push(event({ type: 'work_item_delivered', work_item_id: 'wi_1', pr: 'local', summary: '', artifacts: [], drillmaster_version: '0.4.0' }))
    events.push(
      postMortem('wi_1', [
        { measure: 'policy friction', step_guid: guidOf(workflow, 3, 2) },
        { measure: 'policy friction', step_guid: guidOf(workflow, 3, 1) },
        { measure: 'policy friction', step_guid: null },
        { measure: 'retries', step_guid: guidOf(workflow, 3, 1) },
      ]),
    )
    const page = workflowPageView(events)!
    const item = { work_item_id: 'wi_1', issue: '#wi_1' }
    expect(page.measures).toEqual([{ name: 'policy friction', short: 'PF', color: 'orange' as const, definition: POLICY_FRICTION.definition }])
    expect(page.stages.map((stage) => stage.marks)).toEqual([[], [], [{ measure: 'policy friction', count: 2, items: [item] }], []])
    expect(stepOf(page, 3, 1).marks).toEqual([{ measure: 'policy friction', count: 1, items: [item] }])
    expect(stepOf(page, 3, 2).marks).toEqual([{ measure: 'policy friction', count: 1, items: [item] }])
    expect(page.no_step).toEqual([{ measure: 'policy friction', count: 1, items: [item] }])
    expect(page.delivered).toBe(1)
  })

  it('shows no friction Drillmaster 0.3 judged: no Owner gate sent back, no step-in it placed (issue #66)', () => {
    const workflow = seedWorkflow()
    const events = [...project(workflow), ...start(workflow, 'wi_1', 'feature')]
    const placedInput = prompt('wi_1', 3, guidOf(workflow, 3, 2))
    const unplacedInput = prompt('wi_1', null)
    events.push(placedInput, judged('wi_1', placedInput), unplacedInput, judged('wi_1', unplacedInput))
    events.push(event({ type: 'friction_placed', work_item_id: 'wi_1', inputs: [{ event: placedInput.id, step_guid: guidOf(workflow, 3, 3), why: '' }] }))
    events.push(verdict(workflow, 'wi_1', 2, 2, 'owner', false, { stage: 2, step: 2 }))
    const page = workflowPageView(events)!
    expect(page.measures.map((measure) => measure.name)).toEqual(['policy friction', 'process friction'])
    expect(page.stages.map((stage) => stage.marks)).toEqual([[], [], [], []])
    expect(page.no_step).toEqual([])
  })

  it("shows the accepted mock's moment from the recorded run", () => {
    const page = workflowPageView(reviewedRun(), MOCK_MOMENT)!
    expect(page.workflow_version).toBe('2.1.0')
    expect(stepOf(page, 4, 4).here_now.map((item) => item.issue)).toEqual(['#5'])
    expect(stepOf(page, 4, 4).reviews).toEqual({ passed: 4, sent_back: 0 })
    expect(page.delivered).toBe(4)
    expect(page.stages[2]!.marks).toMatchObject([
      { measure: 'policy friction', count: 2 },
      { measure: 'process friction', count: 1 },
    ])
    expect(page.no_step).toMatchObject([{ measure: 'process friction', count: 1 }])
  })

  it('shows the end of the recorded run when no moment is given', () => {
    const page = workflowPageView(reviewedRun())!
    expect(page.workflow_version).toBe('3.0.0')
    expect(page.stages).toHaveLength(5)
    expect(page.delivered).toBe(8)
  })
})

describe("every step's process and rules, and the workflow after the staged change", () => {
  const WORKFLOW = migrateWorkflow({
    version: '1.0.0',
    objective: { text: 'o', measures: ['owner_friction_per_item'] },
    stages: [
      {
        n: 1,
        name: 'build',
        purpose: 'it works',
        steps: [
          { n: 1, name: 'run the tests', instruction: 'Run npm test.', gate: 'self', rules: ['test 1.1'], report: ['test result'], update: 'minor' },
          { n: 2, name: 'describe the PR', instruction: 'Write the PR description.', gate: 'owner', rules: [], report: ['PR link'], skippable: 'owner', if: "kind == 'feature'" },
          { n: 3, name: 'old step', instruction: 'Do the old thing.', gate: 'self', rules: [], report: [] },
        ],
      },
    ],
    policies: [{ name: 'test', rules: [{ id: '1.1', rule: 'the tests run green', verified_by: 'the test output' }] }],
    inputs: [{ name: 'kind', set_at: '1.1', by: 'agent', instruction: 'What kind of work is it?', options: [{ value: 'bug', description: 'a fault' }, { value: 'feature', description: 'new' }] }],
    tool_captures: [{ name: 'failures', command: 'npm test', keep: '|= "FAIL"' }],
    experiments: [],
  } as never)
  const init = { id: 'i', at: '2026-11-20T09:00:00Z', type: 'project_initialized', dir: '/p', workflow: WORKFLOW } as DrillmasterEvent
  const staged = (id: string, base: string | null, change: string, ops: unknown[], openItems = 'redo') =>
    ({ id, at: `2026-11-20T09:0${id.slice(-1)}:00Z`, type: 'change_staged', base, edit: 'add', change, purpose: `why ${change}`, ops, open_items: openItems, on_version: '1.0.0' }) as DrillmasterEvent

  it('opens each step to its process and its rules in full, and lists the tool captures', () => {
    const page = workflowPageView([init])!
    expect(page.stages[0]).toMatchObject({ purpose: 'it works' })
    expect(page.stages[0]!.steps[0]!.process).toEqual({
      instruction: 'Run npm test.',
      gate: 'self',
      report: ['test result'],
      skippable: null,
      update: 'minor',
      when: null,
      labels: [],
      rules: [{ ref: 'test 1.1', policy: 'test', id: '1.1', rule: 'the tests run green', verified_by: 'the test output' }],
    })
    // A step's labels are those its if (or its stage's) reads.
    expect(page.stages[0]!.steps[1]!.process).toMatchObject({ when: 'feature', labels: [{ name: 'feature', description: 'new. What kind of work is it? One of: bug, feature.' }] })
    expect(page.tool_captures).toEqual([{ name: 'failures', command: 'npm test', keep: '|= "FAIL"' }])
    expect(page.policies).toEqual([
      {
        guid: WORKFLOW.policies[0]!.guid,
        name: 'test',
        rules: [
          {
            guid: WORKFLOW.policies[0]!.rules[0]!.guid,
            id: '1.1',
            ref: 'test 1.1',
            rule: 'the tests run green',
            verified_by: 'the test output',
            steps: [{ ref: '1.1', step_guid: WORKFLOW.stages[0]!.steps[0]!.guid, stage_n: 1, step_n: 1, stage_name: 'build', step_name: 'run the tests' }],
          },
        ],
      },
    ])
    expect(page).toMatchObject({ staged: null, after: null })
  })

  it('draws the workflow after the staged change, marking what is new, changed, moved and removed, with a band naming it', () => {
    const events = [
      init,
      staged('s1', null, 'lint first', [{ op: 'add_step', stage: '1', after: '0', step: { name: 'lint', instruction: 'Run the linter.', gate: 'self', rules: [], report: [] } }]),
      staged('s2', 's1', 'test twice', [{ op: 'change_step', step: '1.2', instruction: 'Run npm test twice.' }], 'go_through'),
      staged('s3', 's2', 'no old step', [{ op: 'remove_step', step: '1.4' }]),
    ]
    const page = workflowPageView(events)!
    expect(page.staged).toMatchObject({
      base_version: '1.0.0',
      after_version: '2.0.0',
      level: 'major',
      does_not_apply: null,
      workflow_moved: null,
      changes: [
        { n: 1, change: 'lint first', purpose: 'why lint first', open_items: 'redo', level: 'major' },
        { n: 2, change: 'test twice', open_items: 'go_through', level: 'minor' },
        { n: 3, change: 'no old step', level: 'major' },
      ],
      hand_in: null,
    })
    const [stage] = page.after!.stages
    expect(stage!.steps.map((step) => [step.n, step.name, step.mark, step.was_at])).toEqual([
      [1, 'lint', 'new', null],
      [2, 'run the tests', 'changed', '1.1'],
      [3, 'describe the PR', 'moved', '1.2'],
    ])
    expect(stage!.steps[1]!.was).toMatchObject({ name: 'run the tests', instruction: 'Run npm test.' })
    expect(stage!.steps[1]!.process.instruction).toBe('Run npm test twice.')
    expect(stage!.removed).toEqual([{ ref: '1.3', name: 'old step' }])
    // The now view is unchanged, and the after view's GUIDs are the same on every read.
    expect(page.stages[0]!.steps.map((step) => step.name)).toEqual(['run the tests', 'describe the PR', 'old step'])
    expect(workflowPageView(events)!.after!.stages[0]!.steps[0]!.guid).toBe(stage!.steps[0]!.guid)
  })

  it('lists a stage the staged change takes out, with its steps', () => {
    const page = workflowPageView([init, staged('s1', null, 'no build stage', [{ op: 'remove_input', input: 'kind' }, { op: 'remove_stage', stage: '1' }])])!
    expect(page.staged).toMatchObject({ does_not_apply: null })
    expect(page.after!.stages).toEqual([])
    expect(page.after!.removed_stages).toEqual([
      { n: 1, name: 'build', steps: [{ ref: '1.1', name: 'run the tests' }, { ref: '1.2', name: 'describe the PR' }, { ref: '1.3', name: 'old step' }] },
    ])
  })

  it("shows the project's own key pattern, now and after the staged change (issue #39)", () => {
    expect(workflowPageView([init])!.key_pattern).toBeNull()
    const page = workflowPageView([init, staged('s1', null, 'keys are Linear keys', [{ op: 'set_key_pattern', pattern: 'KEE-\\d+' }])])!
    expect(page).toMatchObject({ key_pattern: null, staged: { level: 'patch', after_version: '1.0.1' }, after: { key_pattern: 'KEE-\\d+' } })
    const withPattern = { ...init, workflow: { ...WORKFLOW, key_pattern: 'KEE-\\d+' } } as DrillmasterEvent
    const removed = workflowPageView([withPattern, staged('s1', null, 'any key', [{ op: 'set_key_pattern', pattern: '' }])])!
    expect(removed).toMatchObject({ key_pattern: 'KEE-\\d+', after: { key_pattern: null } })
  })

  it("lists the workflow's measures, shown and hidden, and marks those a staged change adds, changes or takes out", () => {
    const retries = { name: 'retries', short: 'R', color: 'sky', definition: 'Agent ran the same command again.', show: false }
    const friction = { name: 'policy friction', short: 'PF', color: 'orange', definition: 'Owner caught what a rule should have caught.', show: true }
    const withMeasures = { ...init, workflow: migrateWorkflow({ ...WORKFLOW, measures: [retries, friction] } as never) } as DrillmasterEvent
    const now = workflowPageView([withMeasures])!.workflow_measures
    expect(now.slice(0, 2)).toEqual([retries, friction])
    const page = workflowPageView([
      withMeasures,
      staged('s1', null, 'measure lint', [
        { op: 'add_measure', measure: { name: 'lint misses', short: 'LM', color: 'sky', definition: 'Owner caught a lint error.', show: true } },
        { op: 'change_measure', measure: 'retries', show: true },
        { op: 'remove_measure', measure: 'policy friction' },
      ]),
    ])!
    expect(page.workflow_measures).toEqual(now)
    const after = (name: string) => page.after!.workflow_measures.find((measure) => measure.name === name)
    expect(after('retries')).toEqual({ ...retries, show: true, mark: 'changed', was: retries })
    expect(after('lint misses')).toEqual({ name: 'lint misses', short: 'LM', color: 'sky', definition: 'Owner caught a lint error.', show: true, mark: 'new', was: null })
    expect(after('policy friction')).toBeUndefined()
    // A measure the change leaves alone carries no mark.
    expect(page.after!.workflow_measures.filter((measure) => measure.mark === null).map((measure) => measure.name)).toEqual(now.slice(2).map((measure) => measure.name))
    expect(page.after!.removed_measures).toEqual([friction])
  })

  it('gives a changed stage its fields as they are now, and no others', () => {
    const page = workflowPageView([init, staged('s1', null, 'rename build', [{ op: 'change_stage', stage: '1', name: 'make', purpose: 'it is made' }])])!
    expect(page.after!.stages[0]).toMatchObject({ name: 'make', purpose: 'it is made', mark: 'changed', was: { name: 'build', purpose: 'it works', when: null } })
    const untouched = workflowPageView([init, staged('s1', null, 'test twice', [{ op: 'change_step', step: '1.1', instruction: 'Run npm test twice.' }])])!
    expect(untouched.after!.stages[0]).toMatchObject({ mark: null, was: null })
  })

  it("names a waiting edit of one change as the patch it is (issue #39)", () => {
    const first = staged('s1', null, 'lint first', [{ op: 'change_step', step: '1.1', instruction: 'Run npm test twice.' }])
    const asked = { id: 'a1', at: '2026-11-20T09:05:00Z', type: 'stage_asked', staging: { action: 'amend', n: 1, purpose: 'Owner fixed lint' }, key: 'amend-1-x', ask: 'Do you want to change the staged change "lint first": its purpose?', on_version: '1.0.0' } as DrillmasterEvent
    expect(workflowPageView([init, first, asked])!.asked).toMatchObject({ edit: 'patch', change: 'lint first', purpose: 'Owner fixed lint' })
  })
})
