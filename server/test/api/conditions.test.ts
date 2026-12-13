import { describe, expect, it } from 'vitest'
import { Drillmaster } from '../../src/app.js'
import { UnavailableReviewer } from '../../src/adapters/reviewers.js'
import type { ReviewRequest } from '../../src/ports.js'
import { pendingOwnerQuestions, wordsKeyOf } from '../../src/core/questions.js'
import { buildPostMortemPrompt } from '../../src/core/retro.js'
import { recordsOfNoItem } from '../../src/core/review.js'
import { workItemPageView } from '../../src/core/workItemPage.js'
import { migrateWorkflow, type WorkflowDocument } from '../../src/core/workflow.js'
import { folderKey } from '../../src/adapters/projects.js'
import { FINDINGS, OBJECTIVE, ownerDecides, seedWorkflow, stageAndApply, testPorts } from '../helpers.js'

const textOf = (result: { content: { text: string }[] }) => result.content[0]!.text
const option = (value: string) => ({ value, description: `a ${value}` })
const step = (n: number, name: string, extra: Record<string, unknown> = {}) => ({ n, name, instruction: `Do: ${name}.`, gate: 'self', rules: [], report: [], ...extra })

/**
 * Capture, refine only for features, and build with a step only for bugs and one for features or
 * what users see. Written with inputs, as before labels: kind becomes labels bug and feature,
 * user_visible a label of its own.
 */
const OLD_PIPELINE = {
  version: '1.0.0',
  objective: { text: OBJECTIVE.text, measures: ['owner_friction_per_item'] },
  stages: [
    { n: 1, name: 'capture', purpose: 'everyone knows what is wrong or wanted', steps: [step(1, 'write down what is wrong or wanted')] },
    { n: 2, name: 'refine', purpose: 'a feature has a spec', if: "kind == 'feature'", steps: [step(1, 'write the spec')] },
    {
      n: 3,
      name: 'build',
      purpose: 'the change works',
      steps: [step(1, 'reproduce the bug with a failing test', { if: "kind == 'bug'" }), step(2, 'write the code'), step(3, 'document it', { if: "kind == 'feature' || user_visible == 'yes'", update: 'major' })],
    },
  ],
  policies: [],
  inputs: [
    { name: 'kind', options: [option('bug'), option('feature')], set_at: 'start', by: 'agent', instruction: 'Is it a bug or a feature?' },
    { name: 'user_visible', options: [option('yes'), option('no')], set_at: '1.1', by: 'agent', instruction: 'Do users see the change?' },
  ],
  experiments: [],
}
const PIPELINE: WorkflowDocument = migrateWorkflow(OLD_PIPELINE)

/** The labels reported for a work item, by name. */
const labelsOf = (item: { labels: Record<string, { name: string; value: boolean }> }) => Object.fromEntries(Object.values(item.labels).map((label) => [label.name, label.value]))

/**
 * A project on `workflow`; `beforeCheck`, when set, runs once inside Drillmaster's next label check,
 * and `beforeVerdict` inside its next gate review, before it answers.
 */
async function project(dir: string, workflow = PIPELINE, options: { reviewerOff?: boolean } = {}) {
  const ports = testPorts()
  await seedWorkflow(ports, dir, workflow)
  const hooks: { beforeCheck?: () => Promise<unknown>; beforeVerdict?: () => Promise<unknown> } = {}
  const reviewer = options.reviewerOff
    ? new UnavailableReviewer()
    : {
        review: async (request: ReviewRequest) => {
          const hook = request.kind === 'labels' ? 'beforeCheck' : request.kind === 'gate' ? 'beforeVerdict' : undefined
          const before = hook && hooks[hook]
          if (before) {
            hooks[hook] = undefined
            await before()
          }
          return ports.reviewer.review(request)
        },
      }
  const app = new Drillmaster({ ...ports, reviewer })
  const tool = (name: string, args: Record<string, unknown>) => app.callTool(dir, name, args)
  const start = async (labels?: Record<string, boolean>, key = '#1') => {
    const started = await tool('work_item_start', { key, title: 'the work item under test', description: 'the work item', ...(labels ? { labels } : {}) })
    const { agent_token: token, work_item_id: workItemId } = (started.structuredContent ?? {}) as { agent_token: string; work_item_id: string }
    return { started, token, item: async () => (await app.state(dir)).workItems[workItemId]! }
  }
  const gate = (token: string, at: string, labels?: Record<string, boolean>) => tool('work_item_gate', { token, step: at, self_check_report: [], text: 'done', ...(labels ? { labels } : {}) })
  const events = async (type: string) => (await app.events(dir)).filter((event) => event.type === type)
  return { app, ports, hooks, tool, start, gate, events }
}

/** PIPELINE with refine first: whether a work item starts there can't be told without kind. */
const REFINE_FIRST = migrateWorkflow({ ...PIPELINE, stages: [PIPELINE.stages[1]!, PIPELINE.stages[2]!].map((stage, index) => ({ ...stage, n: index + 1 })) })

describe('steps and stages that apply by the work item labels', () => {
  it('turns the conditions on inputs into conditions on labels', () => {
    expect(PIPELINE.stages[1]!.if).toBe('feature')
    expect(PIPELINE.stages[2]!.steps.map((candidate) => candidate.if)).toEqual(['bug', undefined, 'feature or user_visible'])
    expect(PIPELINE.labels.map((label) => [label.name, label.description])).toEqual([
      ['bug', 'a bug. Is it a bug or a feature? One of: bug, feature.'],
      ['feature', 'a feature. Is it a bug or a feature? One of: bug, feature.'],
      ['user_visible', 'Do users see the change?'],
    ])
  })

  it("refuses a start whose first step can't be told, logging the labels it needs by the start's key", async () => {
    const { start, events } = await project('/projects/if-start', REFINE_FIRST)
    const refused = (await start()).started
    expect(refused.isError).toBe(true)
    expect(textOf(refused)).toMatch(/The work item can't start: it needs label `feature` \(a feature\. Is it a bug or a feature\? One of: bug, feature\.\), which stage 1 "refine" needs to tell whether it applies, and they are not reported\..*Nothing is stored\./)
    expect(await events('labels_needed')).toEqual([
      expect.objectContaining({ key: '#1', stage: 1, step: 1, labels: [{ guid: expect.any(String), name: 'feature' }], needed_by: { kind: 'stage', guid: REFINE_FIRST.stages[0]!.guid, name: 'refine' } }),
    ])
    expect((await events('labels_needed'))[0]).not.toHaveProperty('work_item_id')
    expect(textOf((await start({ chore: true })).started)).toMatch(/lists no label "chore"; its labels are bug, feature, user_visible\. Nothing is stored\./)
    // An input's name, as the tools before labels took it, is no label.
    expect(textOf((await start({ kind: true })).started)).toMatch(/lists no label "kind"/)
    expect((await start({ bug: true, feature: false })).started.structuredContent).toMatchObject({ stage: 2, step: 1, skipped_by_condition: [{ step: '1.1' }] })
  })

  it('takes a feature through refine, past the bug step, to its documentation: an or is true once one side is', async () => {
    const { start, gate } = await project('/projects/if-feature')
    const { started, token, item } = await start({ bug: false, feature: true })
    expect(textOf(started)).toContain('## Work step 1.1: write down what is wrong or wanted')
    expect((await gate(token, '1.1')).structuredContent).toMatchObject({ next: { stage: 2, step: 1 } })
    const refined = await gate(token, '2.1')
    expect(refined.structuredContent).toMatchObject({
      next: { stage: 3, step: 2 },
      skipped_by_condition: [{ step: '3.1', why: expect.stringContaining('step 3.1 "reproduce the bug with a failing test" applies only when bug') }],
    })
    expect(textOf(refined)).toContain('## Work step 3.2: write the code')
    expect((await gate(token, '3.2')).structuredContent).toMatchObject({ next: { stage: 3, step: 3 } })
    expect((await gate(token, '3.3')).structuredContent).toMatchObject({ done: true })
    expect(labelsOf(await item())).toEqual({ bug: false, feature: true })
    expect(await item()).toMatchObject({ condition_skipped_step_guids: [PIPELINE.stages[2]!.steps[0]!.guid] })
  })

  it("refuses a gate whose move needs a label not reported, even one only a later stage needs, storing nothing but the log", async () => {
    const { start, gate, events } = await project('/projects/if-gate-needs')
    const { started, token, item } = await start()
    expect(started.structuredContent).toMatchObject({ waiting_for_labels: [{ label: 'feature', description: 'a feature. Is it a bug or a feature? One of: bug, feature.', needed_by: 'stage 2 "refine"' }] })
    const refused = await gate(token, '1.1')
    expect(refused.isError).toBe(true)
    expect(textOf(refused)).toMatch(/The work item can't move past work step 1\.1: it needs label `feature` \(a feature\. Is it a bug or a feature\? One of: bug, feature\.\), which stage 2 "refine" needs to tell whether it applies, and they are not reported\./)
    expect(await item()).toMatchObject({ stage: 1, step: 1, gates_done: false })
    expect(await events('gate_submitted')).toEqual([])
    expect(await events('labels_needed')).toEqual([expect.objectContaining({ work_item_id: (await item()).work_item_id, stage: 1, step: 1, needed_by: expect.objectContaining({ kind: 'stage', name: 'refine' }) })])
    expect((await gate(token, '1.1', { bug: true, feature: false })).structuredContent).toMatchObject({ next: { stage: 3, step: 1 }, skipped_by_condition: [{ step: '2.1' }] })
  })

  it("refuses a skip whose move needs a label not reported, after the step's own refusals", async () => {
    // Step 1.1 can't be skipped: that refusal comes first, though the move past it can't be told either.
    const notSkippable = await project('/projects/if-skip-not-skippable')
    const atCapture = await notSkippable.start()
    expect(textOf(await notSkippable.tool('work_item_skip', { token: atCapture.token, step: '1.1', why: 'nothing to write' }))).toMatch(/^Step 1\.1 "write down what is wrong or wanted" is not skippable/)
    expect(await notSkippable.events('labels_needed')).toEqual([])
    const skippable: WorkflowDocument = { ...PIPELINE, stages: PIPELINE.stages.map((stage) => (stage.n === 1 ? { ...stage, steps: stage.steps.map((candidate) => ({ ...candidate, skippable: 'self' as const })) } : stage)) }
    const { start, tool, events } = await project('/projects/if-skip-needs', skippable)
    const { token, item } = await start()
    expect(textOf(await tool('work_item_skip', { token, step: '3.2', why: 'w' }))).toMatch(/at work step 1\.1/)
    expect(textOf(await tool('work_item_skip', { token, step: '1.1', why: 'nothing to write' }))).toMatch(/can't move past work step 1\.1: it needs label `feature`/)
    expect(await item()).toMatchObject({ stage: 1, step: 1, skipped_step_guids: [] })
    expect(await events('labels_needed')).toHaveLength(1)
  })

  it('takes a bug past the whole refine stage, and waits for user_visible where an or still needs it', async () => {
    const { start, gate, tool } = await project('/projects/if-bug')
    const { token, item } = await start({ bug: true, feature: false })
    const captured = await gate(token, '1.1')
    expect(captured.structuredContent).toMatchObject({ next: { stage: 3, step: 1 }, skipped_by_condition: [{ step: '2.1', why: expect.stringContaining('stage 2 "refine" applies only when feature') }] })
    expect(textOf(await tool('work_item_skip', { token, step: '2.1', why: 'not needed' }))).toMatch(/at work step 3\.1/)
    await gate(token, '3.1')
    expect(textOf(await gate(token, '3.2'))).toMatch(/needs label `user_visible` \(Do users see the change\?\), which step 3\.3 "document it" needs/)
    expect((await gate(token, '3.2', { user_visible: false })).structuredContent).toMatchObject({ done: true, skipped_by_condition: [{ step: '3.3' }] })
    expect((await item()).skipped_step_guids).toHaveLength(2)
  })

  it("skips the step a gate's labels turn false, not keeping the hand-in, and goes on from there", async () => {
    const { start, gate, events } = await project('/projects/if-gate-false')
    const { token, item } = await start({ bug: false, feature: true })
    await gate(token, '1.1')
    const turned = await gate(token, '2.1', { bug: true, feature: false })
    expect(turned.structuredContent).toMatchObject({ no_longer_applies: expect.stringMatching(/^Stage 2 "refine" applies only when feature/), next: { stage: 3, step: 1 } })
    expect(textOf(turned)).toMatch(/^\*\*Step no longer applies\.\*\*/)
    expect(textOf(turned)).toContain('the hand-in was not kept')
    expect(textOf(turned)).toContain('## Work step 3.1: reproduce the bug with a failing test')
    expect((await events('gate_submitted')).map((event) => event.type === 'gate_submitted' && event.step)).toEqual([1])
    expect(await item()).toMatchObject({ stage: 3, step: 1, condition_skipped_step_guids: [PIPELINE.stages[1]!.steps[0]!.guid] })
    expect(labelsOf(await item())).toEqual({ bug: true, feature: false })
  })

  it('takes labels with a skip: a step they turn false is skipped by its condition, skippable or not, and passed steps stay passed', async () => {
    const { start, gate, tool, events } = await project('/projects/if-change')
    const { token, item } = await start({ bug: false, feature: true })
    await gate(token, '1.1')
    expect(textOf(await tool('work_item_skip', { token, step: '2.1', why: 'w', labels: { size: true } }))).toMatch(/lists no label "size"; its labels are bug, feature, user_visible\./)
    // Labels that change nothing leave a step that is not skippable as it is.
    expect(textOf(await tool('work_item_skip', { token, step: '2.1', why: 'w', labels: { feature: true } }))).toMatch(/^Step 2\.1 "write the spec" is not skippable/)
    const changed = await tool('work_item_skip', { token, step: '2.1', why: 'the tests show existing behaviour is wrong', labels: { bug: true, feature: false } })
    expect(changed.structuredContent).toMatchObject({ no_longer_applies: expect.stringMatching(/^Stage 2 "refine" applies only when feature/), next: { stage: 3, step: 1 } })
    expect(textOf(changed)).toContain('your why was not kept')
    const capture = PIPELINE.stages[0]!.steps[0]!.guid
    expect(await item()).toMatchObject({ stage: 3, step: 1, passed_step_guids: [capture] })
    expect((await events('labels_reported')).map((event) => event.type === 'labels_reported' && [event.stage, event.step])).toEqual([
      [1, 1],
      [2, 1],
    ])
    await gate(token, '3.1')
    expect(textOf(await gate(token, '3.2'))).toMatch(/needs label `user_visible`/)
  })

  it("makes an input that was Owner's Agent's to report, as every label is", async () => {
    const withRisk = migrateWorkflow({
      ...OLD_PIPELINE,
      stages: [{ ...OLD_PIPELINE.stages[0]!, steps: [OLD_PIPELINE.stages[0]!.steps[0]!, step(2, 'review the risk', { if: "risk == 'high'" }), step(3, 'say what changed')] }],
      inputs: [{ guid: 'guid-risk', name: 'risk', options: [option('low'), option('high')], set_at: 'start', by: 'owner', instruction: 'How risky is it?' }],
    })
    const { start, gate, events } = await project('/projects/if-owner', withRisk)
    const { started, token, item } = await start()
    expect(started.structuredContent).not.toHaveProperty('waiting_for_owner')
    expect(textOf(await gate(token, '1.1'))).toMatch(/needs label `high` \(a high\. How risky is it\? One of: low, high\.\), which step 1\.2 "review the risk" needs/)
    expect((await gate(token, '1.1', { low: true, high: false })).structuredContent).toMatchObject({ next: { stage: 1, step: 3 }, skipped_by_condition: [{ step: '1.2' }] })
    expect(labelsOf(await item())).toEqual({ low: true, high: false })
    expect(await events('labels_checked')).toMatchObject([
      { accepted: true, work_item_id: (await item()).work_item_id, stage: 1, step: 1, labels: [{ name: 'low', value: true }, { name: 'high', value: false }] },
    ])
  })

  it('updates over a changed if, going back to the step that now applies', async () => {
    const { app, ports, start, gate } = await project('/projects/if-update')
    const { token, item } = await start({ bug: false, feature: true })
    await gate(token, '1.1')
    await gate(token, '2.1')
    ports.reviewer.enqueue('retrospective', FINDINGS)
    await app.callTool('/projects/if-update', 'workflow_retrospective', {})
    const applied = await stageAndApply(app, ports.reviewer, '/projects/if-update', [{ change: 'features too', ops: [{ op: 'change_step', step: '3.1', if: '' }] }])
    expect(applied.structuredContent).toMatchObject({ workflow_version: '2.0.0' })
    const built = await gate(token, '3.2')
    expect(built.structuredContent).toMatchObject({ next: { stage: 3, step: 1 }, update: { from_version: '1.0.0', to_version: '2.0.0', kept: ['1.1', '2.1'] } })
    expect(await item()).toMatchObject({ workflow_version: '2.0.0', stage: 3, step: 1 })
  })

  it('keeps the steps a work item passed over a label renamed in their if, and shows the new name', async () => {
    // Documentation takes minor updates here, so a rename reaches the work item there.
    const minorAtDocs = { ...PIPELINE, stages: PIPELINE.stages.map((stage) => (stage.n === 3 ? { ...stage, steps: stage.steps.map((candidate) => (candidate.n === 3 ? { ...candidate, update: 'minor' as const } : candidate)) } : stage)) }
    const { app, ports, start, gate, tool } = await project('/projects/if-rename', minorAtDocs)
    const { token, item } = await start({ bug: true, feature: false })
    await gate(token, '1.1')
    // Step 3.1 applies only when bug: the item passes it, then bug is renamed in its if.
    await gate(token, '3.1')
    ports.reviewer.enqueue('retrospective', FINDINGS)
    await app.callTool('/projects/if-rename', 'workflow_retrospective', {})
    await stageAndApply(app, ports.reviewer, '/projects/if-rename', [{ change: 'say defect', ops: [{ op: 'change_label', label: 'bug', name: 'defect' }] }])
    expect((await tool('work_item_status', { token })).structuredContent).toMatchObject({ workflow_version: '1.0.0', labels: { bug: true, feature: false } })
    const built = await gate(token, '3.2', { user_visible: true })
    expect(built.structuredContent).toMatchObject({ next: { stage: 3, step: 3 }, update: { from_version: '1.0.0', to_version: '1.1.0', kept: ['1.1', '2.1', '3.1', '3.2'] } })
    expect(await item()).toMatchObject({ workflow_version: '1.1.0', labels: { [PIPELINE.labels[0]!.guid]: { name: 'bug', value: true } } })
    // Read by GUID in the version the item is on now.
    expect((await tool('work_item_status', { token })).structuredContent).toMatchObject({ labels: { defect: true, feature: false, user_visible: true } })
    expect((await tool('work_item_status', { token })).structuredContent).not.toHaveProperty('labels.bug')
  })
})

describe('labels a later step needs, and where a work item starts', () => {
  const withSeverity = migrateWorkflow({
    ...OLD_PIPELINE,
    stages: [
      { ...OLD_PIPELINE.stages[0]!, steps: [OLD_PIPELINE.stages[0]!.steps[0]!, step(2, 'rate the bug', { if: "kind == 'bug'" }), step(3, 'escalate', { if: "severity == 'high'" })] },
      OLD_PIPELINE.stages[1]!,
    ],
    inputs: [...OLD_PIPELINE.inputs, { name: 'severity', options: [option('low'), option('high')], set_at: '1.2', by: 'agent', instruction: 'How bad is it?' }],
  })

  it('lets Agent report a label a step it will skip was to decide, so a later step can tell whether it applies', async () => {
    const { start, gate, tool } = await project('/projects/if-skipped-input', withSeverity)
    const { token, item } = await start({ bug: false, feature: true })
    const refused = await gate(token, '1.1')
    expect(textOf(refused)).toMatch(/needs label `high` \(a high\. How bad is it\? One of: low, high\.\), which step 1\.3 "escalate" needs/)
    expect(await tool('work_item_status', { token })).toMatchObject({ structuredContent: { waiting_for_labels: [{ label: 'high' }] } })
    expect((await gate(token, '1.1', { low: true, high: false })).structuredContent).toMatchObject({ next: { stage: 2, step: 1 }, skipped_by_condition: [{ step: '1.2' }, { step: '1.3' }] })
    expect(labelsOf(await item())).toMatchObject({ low: true, high: false })
  })

  it('takes the labels handed in with an Owner gate at once, whatever Owner decides', async () => {
    const ownerGated = migrateWorkflow({
      ...OLD_PIPELINE,
      stages: [{ ...OLD_PIPELINE.stages[0]!, steps: [step(1, 'approve', { gate: 'owner' }), step(2, 'go on', { if: "risk == 'high'" }), step(3, 'finish')] }],
      inputs: [...OLD_PIPELINE.inputs, { name: 'risk', options: [option('low'), option('high')], set_at: '1.1', by: 'drillmaster', instruction: 'How risky?' }],
    })
    const { app, start, gate } = await project('/projects/if-owner-gate-input', ownerGated)
    const { token, item } = await start({ bug: true, feature: false })
    expect(textOf(await gate(token, '1.1'))).toMatch(/needs label `high`/)
    await gate(token, '1.1', { low: true, high: false })
    expect(await item()).toMatchObject({ pending_gate: expect.objectContaining({ gate: 'owner' }) })
    expect(labelsOf(await item())).toMatchObject({ low: true, high: false })
    await ownerDecides(app, '/projects/if-owner-gate-input', () => 'Approve')
    expect(await item()).toMatchObject({ stage: 1, step: 3 })
    expect(await item()).not.toHaveProperty('submitted_labels')
  })

  describe('a verdict that moves the work item, after a workflow update, to a step it can\'t tell', () => {
    /** Approve, then document: an update makes documenting apply only when user_visible, once the work item is at the gate. */
    const approveThenDocument = (gate: 'drillmaster' | 'owner') =>
      migrateWorkflow({ ...OLD_PIPELINE, stages: [{ n: 1, name: 'work', purpose: 'it is done', steps: [step(1, 'approve', { gate }), step(2, 'document it', { update: 'major' })] }] })
    const documentOnlyWhenVisible = async (app: Drillmaster, ports: ReturnType<typeof testPorts>, dir: string) => {
      ports.reviewer.enqueue('retrospective', FINDINGS)
      await app.callTool(dir, 'workflow_retrospective', {})
      await stageAndApply(app, ports.reviewer, dir, [{ change: 'document only what users see', ops: [{ op: 'change_step', step: '1.2', if: "user_visible == 'yes'" }] }])
    }
    const waitsAtDocs = { label: 'user_visible', description: 'Do users see the change?', needed_by: 'step 1.2 "document it"' }

    it("carries the labels in a Drillmaster gate's verdict", async () => {
      const dir = '/projects/verdict-drillmaster'
      const { app, ports, hooks, start, gate } = await project(dir, approveThenDocument('drillmaster'))
      const { token, item } = await start({ bug: true, feature: false })
      hooks.beforeVerdict = () => documentOnlyWhenVisible(app, ports, dir)
      ports.reviewer.enqueue('gate', { accepted: true, rule: null, why: 'Approved.' })
      const judged = await gate(token, '1.1')
      expect(judged.structuredContent).toMatchObject({ verdict: 'accepted', by: 'drillmaster', next: { stage: 1, step: 2 }, update: { to_version: '2.0.0' }, waiting_for_labels: [waitsAtDocs] })
      expect(textOf(judged)).toContain('`user_visible`')
      expect(await item()).toMatchObject({ workflow_version: '2.0.0', stage: 1, step: 2 })
    })

    it('carries the labels in an Owner gate decided in chat', async () => {
      const dir = '/projects/verdict-owner'
      const { app, ports, start, gate, tool } = await project(dir, approveThenDocument('owner'))
      const { token, item } = await start({ bug: true, feature: false })
      expect((await gate(token, '1.1')).structuredContent).toMatchObject({ verdict: 'pending', gate: 'owner' })
      await documentOnlyWhenVisible(app, ports, dir)
      const question = pendingOwnerQuestions(await app.state(dir)).find((candidate) => candidate.kind === 'owner_gate')!
      await app.hook(dir, 'PostToolUse', { session_id: 's1', tool_name: 'mcp__drillmaster__work_item_resume', tool_input: {}, tool_response: { work_item_id: (await item()).work_item_id } })
      await app.hook(dir, 'UserPromptSubmit', { session_id: 's1', prompt: `decide ${wordsKeyOf(question)}: accepted` })
      const status = (await tool('work_item_status', { token })).structuredContent
      expect(status).toMatchObject({ decided_in_chat: [expect.stringMatching(/^Owner approved the Owner gate of step 1\.1 in chat.*Next: step 1\.2, which can't be told without label user_visible/)], waiting_for_labels: [waitsAtDocs] })
      expect(await item()).toMatchObject({ workflow_version: '2.0.0', stage: 1, step: 2, pending_gate: null })
    })
  })

  it('checks the target stage against where the work item starts, past the stages that do not apply to it', async () => {
    const { tool } = await project('/projects/if-start-stage', REFINE_FIRST)
    const started = await tool('work_item_start', { key: '#1', title: 'the work item under test', description: 'a bug', labels: { bug: true, feature: false }, target_stage: '2' })
    expect(started.structuredContent).toMatchObject({ stage: 2, step: 1 })
    expect((await tool('work_item_start', { key: '#2', title: 'the work item under test', description: 'a feature', labels: { bug: false, feature: true }, target_stage: '2' })).isError).toBeUndefined()
    expect(textOf(await tool('work_item_start', { key: '#3', title: 'the work item under test', description: 'a bug', labels: { bug: true, feature: false }, target_stage: 'refine' }))).toBe(
      'This work item starts at step 2.1, in stage 2 "build", past stage 1 "refine", the last this session works on (target_stage). Name a later target_stage, or leave it out. To go on with an open work item, use work_item_resume.',
    )
  })
})

describe("Drillmaster's check of Agent's labels", () => {
  it("refuses a start's labels it disagrees with, storing nothing, and joins the start's records to the item", async () => {
    const { app, ports, start, gate, events } = await project('/projects/labels-disagree')
    ports.reviewer.enqueue('labels', { accepted: false, why: 'This is a feature, not a bug: the issue asks for a new export.' })
    const refused = await start({ bug: true, feature: false })
    expect(textOf(refused.started)).toMatch(/Drillmaster disagrees with your labels, so nothing is stored\. This is a feature, not a bug: the issue asks for a new export\./)
    expect((await app.state('/projects/labels-disagree')).workItems).toEqual({})
    const { token } = await start({ bug: false, feature: true })
    expect(token).toBeDefined()
    const prompts = () => ports.reviewer.requests.filter((request) => request.kind === 'labels').map((request) => request.prompt)
    expect(prompts().at(-1)).toContain('This is a feature, not a bug')
    expect(prompts().at(-1)).toContain('## Label feature\nAgent reports: true.\nWhat it means: a feature. Is it a bug or a feature?')
    await gate(token, '1.1', { user_visible: false })
    const checks = await events('labels_checked')
    expect(checks).toMatchObject([
      { accepted: false, key: '#1', stage: 1, step: 1 },
      { accepted: true, key: '#1' },
      { accepted: true, work_item_id: 'wi_1', stage: 1, step: 1, labels: [{ name: 'user_visible', value: false }] },
    ])
    expect(checks[0]).not.toHaveProperty('work_item_id')
    expect(prompts().at(-1)).toContain('## Label user_visible')
    expect(prompts().at(-1)).toContain('This is a feature, not a bug')
  })

  it("joins a start's records to the item it starts, wherever they are read, and shows a start no item joins as refused", async () => {
    const dir = '/projects/labels-start-records'
    const { app, ports, start, gate, tool } = await project(dir, REFINE_FIRST)
    expect((await start()).started.isError).toBe(true)
    ports.reviewer.enqueue('labels', { accepted: false, why: 'It asks for a new export: a feature.' })
    expect((await start({ bug: true, feature: false })).started.isError).toBe(true)
    ports.reviewer.enqueue('labels', { accepted: false, why: 'Nothing in it is broken.' })
    expect((await tool('work_item_start', { key: '#2', title: 'the work item under test', description: 'given up', labels: { bug: true, feature: false } })).isError).toBe(true)
    const { token, item } = await start({ bug: false, feature: true })
    await gate(token, '1.1', { user_visible: true })
    const workItemId = (await item()).work_item_id
    const events = await app.events(dir)

    expect(recordsOfNoItem(events)).toMatchObject([{ type: 'labels_checked', key: '#2', accepted: false, why: 'Nothing in it is broken.' }])

    ports.reviewer.enqueue('retrospective', FINDINGS)
    await app.callTool(dir, 'workflow_retrospective', {})
    const retro = ports.reviewer.requests.filter((request) => request.kind === 'retrospective').at(-1)!.prompt
    const joined = retro.split('\n').filter((line) => line.includes(`"joins":"${workItemId}"`))
    expect(joined.map((line) => JSON.parse(line.slice(2)))).toMatchObject([
      { type: 'labels_needed', key: '#1', needed_by: { kind: 'stage', name: 'refine' } },
      { type: 'labels_checked', key: '#1', accepted: false, why: 'It asks for a new export: a feature.' },
      { type: 'labels_checked', key: '#1', accepted: true },
    ])
    expect(retro).toMatch(/^- start refused, no work item: .*"key":"#2".*Nothing in it is broken\./m)
    expect(retro).toContain(`"type":"labels_checked","work_item_id":"${workItemId}"`)

    const postMortem = buildPostMortemPrompt(await item(), REFINE_FIRST, events)
    expect(postMortem).toContain('"type":"labels_needed","key":"#1"')
    expect(postMortem).toContain('It asks for a new export: a feature.')
    expect(postMortem).not.toContain('Nothing in it is broken.')

    expect(workItemPageView(events, workItemId)!.label_records).toEqual([
      { type: 'labels_needed', at: expect.any(String), at_start: true, step: '1.1', labels: [{ name: 'feature' }], needed_by: { kind: 'stage', name: 'refine' } },
      // A bug would have started at 2.1, past refine.
      { type: 'labels_checked', at: expect.any(String), at_start: true, step: '2.1', labels: [{ name: 'bug', value: true }, { name: 'feature', value: false }], accepted: false, why: 'It asks for a new export: a feature.', error: null },
      { type: 'labels_checked', at: expect.any(String), at_start: true, step: '1.1', labels: [{ name: 'bug', value: false }, { name: 'feature', value: true }], accepted: true, why: '', error: null },
      { type: 'labels_checked', at: expect.any(String), at_start: false, step: '1.1', labels: [{ name: 'user_visible', value: true }], accepted: true, why: '', error: null },
    ])
  })

  it('takes an agreement that gives no why', async () => {
    const { ports, start } = await project('/projects/labels-agree-no-why')
    ports.reviewer.enqueue('labels', { accepted: true })
    const { started, item } = await start({ bug: false, feature: true })
    expect(started.isError).toBeFalsy()
    expect(labelsOf(await item())).toEqual({ bug: false, feature: true })
  })

  it('refuses a gate whose labels it disagrees with, without counting a rejection', async () => {
    const { app, ports, start, gate, tool } = await project('/projects/labels-gate')
    const { token, item } = await start({ bug: false, feature: true })
    ports.reviewer.enqueue('labels', { accepted: false, why: 'user_visible applies: the export adds a button. Users see it.' })
    expect(textOf(await gate(token, '1.1', { user_visible: false }))).toMatch(/Drillmaster disagrees with your labels/)
    expect(await item()).toMatchObject({ stage: 1, step: 1, pending_gate: null, rejections: 0 })
    expect(labelsOf(await item())).toEqual({ bug: false, feature: true })
    await tool('work_item_report', { token, kind: 'decision', text: 'Agent chose user_visible no', why: 'the button is behind a flag users cannot turn on', step: '1.1' })
    await gate(token, '1.1', { user_visible: false })
    expect(await item()).toMatchObject({ stage: 2, step: 1 })
    const prompt = ports.reviewer.requests.filter((request) => request.kind === 'labels').at(-1)!.prompt
    expect(prompt).toContain('the button is behind a flag')
    expect(prompt).toContain('Users see it.')
    expect(prompt).toContain('The gate hand-in the labels come with:\ndone')
    expect((await app.events('/projects/labels-gate')).filter((event) => event.type === 'gate_submitted')).toHaveLength(1)
  })

  it('checks only the labels a call adds or flips, and nothing when it reports none new', async () => {
    const { ports, start, gate } = await project('/projects/labels-only-new')
    const { token } = await start({ bug: false, feature: true })
    const checks = () => ports.reviewer.requests.filter((request) => request.kind === 'labels').length
    expect(checks()).toBe(1)
    await gate(token, '1.1', { bug: false, feature: true })
    expect(checks()).toBe(1)
    await gate(token, '2.1', { bug: false, feature: true, user_visible: true })
    expect(ports.reviewer.requests.filter((request) => request.kind === 'labels').at(-1)!.prompt).not.toContain('## Label feature')
  })

  it("refuses the call's own wrongs first, then a label still missing, and only then asks Drillmaster", async () => {
    const { ports, start, gate, events } = await project('/projects/labels-order')
    const { token } = await start()
    const checks = () => ports.reviewer.requests.filter((request) => request.kind === 'labels').length
    expect(textOf(await gate(token, '3.2', { bug: false, feature: true }))).toMatch(/at work step 1\.1/)
    expect(textOf(await gate(token, '1.1', { user_visible: true }))).toMatch(/needs label `feature`/)
    expect(checks()).toBe(0)
    expect(await events('labels_checked')).toEqual([])
    await gate(token, '1.1', { bug: false, feature: true })
    expect(checks()).toBe(1)
  })

  it('names, on resume, the labels the work item waits for', async () => {
    const { start, tool } = await project('/projects/labels-resume')
    await start()
    const resumed = await tool('work_item_resume', { key: '#1' })
    expect(resumed.structuredContent).toMatchObject({ waiting_for_labels: [{ label: 'feature', needed_by: 'stage 2 "refine"' }] })
    expect(textOf(resumed)).toContain('`feature`')
  })

  it('refuses the call when the check fails, recording why', async () => {
    const { ports, start, events } = await project('/projects/labels-failed')
    ports.reviewer.enqueue('labels', 'not json')
    const refused = await start({ bug: false, feature: true })
    expect(textOf(refused.started)).toMatch(/Drillmaster could not check your labels \(.*\), so nothing is stored\. Call again; if it keeps failing, tell Owner\./)
    expect(await events('labels_checked')).toMatchObject([{ accepted: false, error: expect.any(String), key: '#1' }])
    expect(await events('work_item_started')).toEqual([])
  })

  it('says so when no reviewer is on to check', async () => {
    const { start } = await project('/projects/labels-off', PIPELINE, { reviewerOff: true })
    expect(textOf((await start()).started)).toContain('## Work step 1.1')
    expect(textOf((await start({ bug: false, feature: true }, '#2')).started)).toMatch(/so nothing is stored: no reviewer is on\. Tell Owner\./)
  })

  it('refuses a call whose work item changed while Drillmaster checked', async () => {
    const dir = '/projects/labels-changed'
    const { ports, hooks, start, gate } = await project(dir)
    const { token, item } = await start({ bug: false, feature: true })
    const workItemId = (await item()).work_item_id
    // Another writer reports a label meanwhile.
    hooks.beforeCheck = () =>
      ports.store.append(folderKey(dir), { id: 'ev_other', at: '2026-12-13T00:00:00Z', type: 'labels_reported', work_item_id: workItemId, stage: 1, step: 1, labels: [{ guid: PIPELINE.labels[2]!.guid, name: 'user_visible', value: true }] })
    const refused = await gate(token, '1.1', { user_visible: false })
    expect(textOf(refused)).toBe('The work item changed while Drillmaster checked the labels, so nothing is stored. Call again.')
    expect(await item()).toMatchObject({ stage: 1, step: 1, gates_done: false })
    expect(labelsOf(await item())).toMatchObject({ user_visible: true })
  })

  it('refuses a start when the project changed while Drillmaster checked, saying so of a start', async () => {
    const dir = '/projects/labels-start-changed'
    const { ports, hooks, start } = await project(dir)
    hooks.beforeCheck = () => ports.store.append(folderKey(dir), { id: 'ev_wf', at: '2026-12-13T00:00:00Z', type: 'workflow_changed', workflow: { ...PIPELINE, version: '1.0.1' }, reason: 'r' })
    expect(textOf((await start({ bug: false, feature: true })).started)).toBe('The project changed while Drillmaster checked the labels of the start, so nothing is stored. Start again.')
  })
})
