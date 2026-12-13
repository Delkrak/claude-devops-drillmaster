import { describe, expect, it } from 'vitest'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { foldState } from '../../src/core/state.js'
import { changedLabels, deliverWorkItem, handInGate, LabelsNeeded, nextPosition, patchOfInputs, recordPostMortem, recordReport, Refused, reportLabels, requestSkip, waitingForLabelsOf } from '../../src/core/work.js'
import { migrateWorkflow, workflowZero } from '../../src/core/workflow.js'
import { OBJECTIVE, WORKFLOW_3 } from '../helpers.js'

const at = '2026-11-09T10:00:00Z'
const w0 = workflowZero(OBJECTIVE as never)
const seed = (workflow = WORKFLOW_3): DrillmasterEvent[] => [
  { id: 'e0', at, type: 'project_initialized', dir: '/p', workflow: w0 },
  ...(workflow.version !== '0.0.0' ? [{ id: 'e1', at, type: 'workflow_changed' as const, workflow, reason: 'r' }] : []),
]
const started = (version: string, stage: number | null, step: number | null): DrillmasterEvent => ({
  id: 's',
  at,
  type: 'work_item_started',
  work_item_id: 'wi_1',
  issue: '#1',
  workflow_version: version,
  token_hash: 'h',
  stage,
  step,
})
const SIZE = {
  name: 'size',
  options: [
    { value: 'small', description: 'one file' },
    { value: 'large', description: 'several files' },
  ],
  guid: 'guid-input',
  set_at: '1.1',
  by: 'agent' as const,
  instruction: 'How big is the change?',
}
const W = WORKFLOW_3
const run = (extra: DrillmasterEvent[] = [], workflow = W) => foldState([...seed(workflow), started(workflow.version, 1, 1), ...extra])
const check = (rule: string, accepted = true) => ({ rule, accepted, evidence: `checked ${rule}` })
const asEvents = (events: unknown[]) => events.map((e, i) => ({ id: `x${i}`, at, ...(e as object) })) as DrillmasterEvent[]

describe('progression', () => {
  it('goes step by step, then stage by stage, then done', () => {
    expect(nextPosition(W, 1, 1)).toEqual({ next: { stage: 1, step: 2 }, done: false })
    expect(nextPosition(W, 1, 2)).toEqual({ next: { stage: 2, step: 1 }, done: false })
    expect(nextPosition(W, 2, 1)).toEqual({ next: { stage: null, step: null }, done: true })
  })
})

describe('work gates', () => {
  it('accepts a passing self gate and moves on', () => {
    const state = run()
    const decision = handInGate(state, state.workItems.wi_1!, { stage: 1, step: 1, self_check: [check('test 1.1')], text: 'green' })
    expect(decision.events.map((e) => e.type)).toEqual(['gate_submitted', 'gate_verdict'])
    expect(decision.answer).toMatchObject({ verdict: 'accepted', by: 'agent', next: { stage: 1, step: 2 } })
  })

  it('rejects a failed self check and keeps the work at the same step', () => {
    const state = run()
    const decision = handInGate(state, state.workItems.wi_1!, { stage: 1, step: 1, self_check: [check('test 1.1', false)], text: 'red' })
    expect(decision.answer).toMatchObject({ verdict: 'rejected', rule: 'test 1.1', next: { stage: 1, step: 1 } })
    const after = foldState([...seed(W), started(W.version, 1, 1), ...asEvents(decision.events)])
    expect(after.workItems.wi_1).toMatchObject({ stage: 1, step: 1, rejections: 1 })
  })

  it('needs exactly one self check per referenced rule', () => {
    const state = run()
    const item = state.workItems.wi_1!
    expect(() => handInGate(state, item, { stage: 1, step: 1, self_check: [], text: 't' })).toThrow(/Missing: test 1.1/)
    expect(() => handInGate(state, item, { stage: 1, step: 1, self_check: [check('test 1.1'), check('pr 1.1')], text: 't' })).toThrow(/Not referenced: pr 1.1/)
    expect(() => handInGate(state, item, { stage: 1, step: 1, self_check: [check('test 1.1'), check('test 1.1')], text: 't' })).toThrow(Refused)
  })

  it('keeps work steps in order', () => {
    const state = run()
    expect(() => handInGate(state, state.workItems.wi_1!, { stage: 1, step: 2, self_check: [check('pr 1.1')], text: 't' })).toThrow(/at work step 1.1/)
  })

  it('leaves an Owner gate pending, and blocks the next gate and delivery', () => {
    const toReview = asEvents([{ type: 'gate_verdict', work_item_id: 'wi_1', stage: 1, step: 2, accepted: true, by: 'agent', why: 'ok', rule: null, next: { stage: 2, step: 1 }, done: false }])
    const state = run(toReview)
    expect(() => handInGate(state, state.workItems.wi_1!, { stage: 2, step: 1, self_check: [check('pr 1.1')], text: 'PR #40' })).toThrow(/Owner gate: Owner judges it, against pr 1.1\. Hand it in with no self_check/)
    const decision = handInGate(state, state.workItems.wi_1!, { stage: 2, step: 1, self_check: [], text: 'PR #40' })
    expect(decision.answer).toMatchObject({ verdict: 'pending', gate: 'owner' })
    const pending = run([...toReview, ...asEvents(decision.events)])
    expect(pending.workItems.wi_1!.pending_gate).toEqual({ stage: 2, step: 1, gate: 'owner', text: 'PR #40' })
    expect(() => handInGate(pending, pending.workItems.wi_1!, { stage: 2, step: 1, self_check: [], text: 'again' })).toThrow(/pending/)
    expect(() => deliverWorkItem(pending.workItems.wi_1!, DELIVERY)).toThrow(/pending/)
  })

  it('reports the labels a gate gives, which count whatever its verdict', () => {
    const withSize = migrateWorkflow({ ...W, labels: undefined, inputs: [SIZE] })
    const state = run([], withSize)
    const item = state.workItems.wi_1!
    const gate = { stage: 1, step: 1, self_check: [check('test 1.1', false)], text: 'red' }
    const patch = patchOfInputs([withSize], [{ name: 'size', value: 'small' }])
    const decision = handInGate(state, item, gate, [], patch)
    expect(decision.events.map((e) => e.type)).toEqual(['labels_reported', 'gate_submitted', 'gate_verdict'])
    expect(decision.events[0]).toMatchObject({ stage: 1, step: 1, labels: [{ name: 'small', value: true }, { name: 'large', value: false }] })
    const after = run(asEvents(decision.events), withSize)
    expect(after.workItems.wi_1!).toMatchObject({ rejections: 1, labels: { [patch[0]!.guid]: { name: 'small', value: true }, [patch[1]!.guid]: { name: 'large', value: false } } })
  })
})

/** Build, with a screenshot step only for what users see, and a stage of docs only for features. */
const LABELLED = migrateWorkflow({
  version: '1.0.0',
  objective: W.objective,
  stages: [
    {
      n: 1,
      name: 'build',
      purpose: 'it works',
      steps: [
        { n: 1, name: 'write the code', instruction: 'Write it.', gate: 'self', rules: ['test 1.1'], report: [] },
        { n: 2, name: 'take screenshots', instruction: 'Screenshot it.', gate: 'self', rules: [], report: [], if: 'ui' },
        { n: 3, name: 'review it', instruction: 'Ask Drillmaster.', gate: 'drillmaster', rules: [], report: [], if: 'not ui' },
      ],
    },
    { n: 2, name: 'docs', purpose: 'it is documented', if: 'feature', steps: [{ n: 1, name: 'write the docs', instruction: 'Document it.', gate: 'self', rules: [], report: [] }] },
  ],
  policies: W.policies,
  labels: [
    { name: 'ui', description: 'It changes what users see.' },
    { name: 'feature', description: 'It adds something new.' },
  ],
  experiments: [],
})
const label = (name: string, value: boolean) => ({ guid: LABELLED.labels.find((candidate) => candidate.name === name)!.guid, name, value })
const reported = (stage: number | null, step: number | null, ...labels: ReturnType<typeof label>[]) => asEvents([{ type: 'labels_reported', work_item_id: 'wi_1', stage, step, labels }])
const passed = (stage: number, step: number, next: { stage: number; step: number }) =>
  asEvents([{ type: 'gate_verdict', work_item_id: 'wi_1', stage, step, accepted: true, by: 'agent', why: 'ok', rule: null, next, done: false }])
const onLabelled = (extra: DrillmasterEvent[]) => run(extra, LABELLED)
const handIn = (stage: number, step: number) => ({ stage, step, self_check: [], text: 'done' })

describe('labels, read by the conditions (issue #39)', () => {
  it('reads an input of the tools before labels as its labels, in the item version first, else the latest', () => {
    const withSize = migrateWorkflow({ ...W, labels: undefined, inputs: [SIZE] })
    expect(patchOfInputs([LABELLED], [{ name: 'ui', value: 'yes' }])).toEqual([label('ui', true)])
    expect(patchOfInputs([W, withSize], [{ name: 'size', value: 'large' }]).map((entry) => [entry.name, entry.value])).toEqual([
      ['small', false],
      ['large', true],
    ])
    expect(patchOfInputs([withSize], [{ name: 'small', value: 'no' }]).map((entry) => [entry.name, entry.value])).toEqual([['small', false]])
    expect(() => patchOfInputs([LABELLED], [{ name: 'ui', value: 'maybe' }])).toThrow(/pick one of yes, no/)
    expect(() => patchOfInputs([LABELLED], [{ name: 'mood', value: 'yes' }])).toThrow(/lists no label or input "mood"; its labels are ui, feature\./)
    expect(() => patchOfInputs([withSize], [{ name: 'mood', value: 'yes' }])).toThrow(/lists no label or input "mood"; its labels are small, large; its inputs are size\./)
  })

  it('drops the entries a patch leaves unchanged', () => {
    const item = onLabelled(reported(1, 1, label('ui', true))).workItems.wi_1!
    expect(changedLabels(item.labels, [label('ui', true), label('feature', false)])).toEqual([label('feature', false)])
  })

  it("refuses a gate of a step it can't tell, logging the labels it needs", () => {
    const state = onLabelled(passed(1, 1, { stage: 1, step: 2 }))
    const refusal = (() => {
      try {
        handInGate(state, state.workItems.wi_1!, handIn(1, 2))
      } catch (error) {
        return error
      }
    })() as LabelsNeeded
    expect(refusal).toBeInstanceOf(LabelsNeeded)
    expect(refusal.message).toMatch(/Whether step 1\.2 applies depends on label `ui` \(It changes what users see\.\), which step 1\.2 "take screenshots" needs to tell whether it applies, and they are not reported\. Nothing is stored\./)
    expect(refusal.event).toEqual({
      type: 'labels_needed',
      work_item_id: 'wi_1',
      stage: 1,
      step: 2,
      step_guid: LABELLED.stages[0]!.steps[1]!.guid,
      labels: [{ guid: label('ui', true).guid, name: 'ui' }],
      needed_by: { kind: 'step', guid: LABELLED.stages[0]!.steps[1]!.guid, name: 'take screenshots' },
    })
  })

  it('skips the step a gate turns false by its own labels, keeping the labels and not the hand-in', () => {
    const state = onLabelled([...passed(1, 1, { stage: 1, step: 2 }), ...reported(1, 1, label('feature', true))])
    const decision = handInGate(state, state.workItems.wi_1!, handIn(1, 2), [], [label('ui', false)])
    expect(decision.events.map((event) => [event.type, 'by' in event ? event.by : undefined])).toEqual([
      ['labels_reported', undefined],
      ['step_skip_decided', 'condition'],
    ])
    expect(decision.answer).toMatchObject({ no_longer_applies: expect.stringMatching(/^Step 1\.2 "take screenshots" applies only when ui, and ui is reported false\./), next: { stage: 1, step: 3 } })
    expect(String(decision.answer.note)).toContain('the hand-in was not kept; the labels are.')
    const after = onLabelled([...passed(1, 1, { stage: 1, step: 2 }), ...reported(1, 1, label('feature', true)), ...asEvents(decision.events)]).workItems.wi_1!
    expect(after).toMatchObject({ stage: 1, step: 3, reports: 0, condition_skipped_step_guids: [LABELLED.stages[0]!.steps[1]!.guid] })
  })

  it('closes a gate still pending after review_failed when its labels turn its step false', () => {
    const atReview = [...passed(1, 1, { stage: 1, step: 3 }), ...reported(1, 1, label('ui', false), label('feature', false))]
    const pending = asEvents([
      { type: 'gate_submitted', work_item_id: 'wi_1', stage: 1, step: 3, gate: 'drillmaster', self_check: [], text: 'reviewed' },
      { type: 'review_failed', work_item_id: 'wi_1', stage: 1, step: 3, error: 'timeout' },
    ])
    const state = onLabelled([...atReview, ...pending])
    expect(state.workItems.wi_1!.pending_gate).toMatchObject({ review_failed: 'timeout' })
    const decision = handInGate(state, state.workItems.wi_1!, handIn(1, 3), [], [label('ui', true)])
    expect(decision.events.map((event) => event.type)).toEqual(['labels_reported', 'step_skip_decided', 'step_skip_decided'])
    expect(decision.answer).toMatchObject({ done: true })
    const after = onLabelled([...atReview, ...pending, ...asEvents(decision.events)]).workItems.wi_1!
    expect(after).toMatchObject({ pending_gate: null, stage: null, gates_done: true })
  })

  it('refuses a skip while a gate is pending after review_failed, naming only the gate to send the labels with', () => {
    const state = onLabelled([
      ...passed(1, 1, { stage: 1, step: 3 }),
      ...reported(1, 1, label('ui', false), label('feature', false)),
      ...asEvents([
        { type: 'gate_submitted', work_item_id: 'wi_1', stage: 1, step: 3, gate: 'drillmaster', self_check: [], text: 'reviewed' },
        { type: 'review_failed', work_item_id: 'wi_1', stage: 1, step: 3, error: 'timeout' },
      ]),
    ])
    const refused = () => requestSkip(state, state.workItems.wi_1!, { stage: 1, step: 3, why: 'w' })
    expect(refused).toThrow('The drillmaster gate of work step 1.3 is pending. Send labels that make the step not apply with work_gate (`inputs`) when you hand it in again.')
  })

  it("refuses a false step whose walk stops at a step it can't tell, storing nothing", () => {
    // At 1.3, "not ui": ui turns it false, and the walk past it reaches stage 2, which needs feature.
    const state = onLabelled(passed(1, 1, { stage: 1, step: 3 }))
    expect(handInGate(state, state.workItems.wi_1!, handIn(1, 3), [], [label('ui', true), label('feature', false)]).answer).toMatchObject({ no_longer_applies: expect.any(String), done: true })
    const refused = () => handInGate(state, state.workItems.wi_1!, handIn(1, 3), [], [label('ui', true)])
    expect(refused).toThrow(LabelsNeeded)
    expect(refused).toThrow(/can't move past work step 1\.3: it needs label `feature` \(It adds something new\.\), which stage 2 "docs" needs/)
  })

  it('skips a step an earlier call left false, at its next gate', () => {
    // Old data, or a server that stored the labels without the move: the item rests at a step that no longer applies.
    const state = onLabelled([...passed(1, 1, { stage: 1, step: 2 }), ...reported(1, 2, label('ui', false), label('feature', true))])
    expect(state.workItems.wi_1).toMatchObject({ stage: 1, step: 2 })
    const decision = handInGate(state, state.workItems.wi_1!, handIn(1, 2))
    expect(decision.events.map((event) => event.type)).toEqual(['step_skip_decided'])
    expect(decision.answer).toMatchObject({ next: { stage: 1, step: 3 } })
    // It carries no labels, so it keeps none.
    expect(String(decision.answer.note)).toContain('the hand-in was not kept. Next')
    const skipped = requestSkip(state, state.workItems.wi_1!, { stage: 1, step: 2, why: 'no screenshots' })
    expect(skipped.events.map((event) => event.type)).toEqual(['step_skip_decided'])
    expect(String(skipped.answer.note)).toContain('your why was not kept (an argument goes in a decision report). Next')
  })

  it('refuses a gate whose move reaches a stage that needs a label not reported, for every gate kind', () => {
    const state = onLabelled([...passed(1, 1, { stage: 1, step: 3 }), ...reported(1, 1, label('ui', false))])
    const refused = () => handInGate(state, state.workItems.wi_1!, handIn(1, 3))
    expect(refused).toThrow(/stage 2 "docs" needs/)
    expect(handInGate(state, state.workItems.wi_1!, handIn(1, 3), [], [label('feature', true)]).answer).toMatchObject({ verdict: 'pending', gate: 'drillmaster' })
  })

  it("doesn't test the move of a self gate whose self check failed", () => {
    const state = onLabelled([])
    const failed = handInGate(state, state.workItems.wi_1!, { stage: 1, step: 1, self_check: [check('test 1.1', false)], text: 'red' })
    expect(failed.answer).toMatchObject({ verdict: 'rejected', next: { stage: 1, step: 1 } })
    expect(() => handInGate(state, state.workItems.wi_1!, { stage: 1, step: 1, self_check: [check('test 1.1')], text: 'green' })).toThrow(/step 1\.2 "take screenshots" needs/)
  })

  it('lists what a work item waits for: its own step first, else the move past it', () => {
    const atTwo = onLabelled(passed(1, 1, { stage: 1, step: 2 }))
    expect(waitingForLabelsOf(atTwo, atTwo.workItems.wi_1!).map((wait) => [wait.name, wait.needed_by.ref])).toEqual([['ui', 'step 1.2 "take screenshots"']])
    const told = onLabelled([...passed(1, 1, { stage: 1, step: 2 }), ...reported(1, 1, label('ui', true))])
    expect(waitingForLabelsOf(told, told.workItems.wi_1!).map((wait) => [wait.name, wait.needed_by.ref])).toEqual([['feature', 'stage 2 "docs"']])
    const all = onLabelled([...passed(1, 1, { stage: 1, step: 2 }), ...reported(1, 1, label('ui', true), label('feature', false))])
    expect(waitingForLabelsOf(all, all.workItems.wi_1!)).toEqual([])
  })

  it('reports labels on their own, moving the item only when its step turns false', () => {
    const state = onLabelled(passed(1, 1, { stage: 1, step: 2 }))
    expect(reportLabels(state, state.workItems.wi_1!, [label('feature', true)]).events.map((event) => event.type)).toEqual(['labels_reported'])
    const turned = reportLabels(state, state.workItems.wi_1!, [label('ui', false)])
    expect(turned.events.map((event) => event.type)).toEqual(['labels_reported', 'step_skip_decided'])
    expect(turned.answer).toMatchObject({ next: { stage: 1, step: 3 } })
  })
})

const DELIVERY = { pr: '#40', summary: 'adds the export', artifacts: [] }

describe('reports, delivery and the post mortem', () => {
  it('says the step a report is about, not where the work item is', () => {
    const item = run().workItems.wi_1!
    const decision = recordReport(W, item, { kind: 'impediment', text: 'the spec step lacked a field', stage: 1, step: 2 })
    expect(decision.events[0]).toMatchObject({ stage: 1, step: 2 })
    expect(decision.answer).toMatchObject({ stage: 1, step: 2 })
  })

  it('requires the extra fields of decisions and questions', () => {
    const item = run().workItems.wi_1!
    expect(() => recordReport(W, item, { kind: 'decision', text: 't' })).toThrow(/chosen/)
    expect(() => recordReport(W, item, { kind: 'question', text: 't' })).toThrow(/asked/)
    expect(recordReport(W, item, { kind: 'decision', text: 't', chosen: 'a', by: 'Agent', why: 'b' }).events[0]).toMatchObject({ kind: 'decision', chosen: 'a', stage: 1, step: 1 })
  })

  it('delivers right away on workflow_0, and only after every gate otherwise', () => {
    const zero = foldState([...seed(w0), started('0.0.0', null, null)])
    expect(zero.workItems.wi_1!.gates_done).toBe(true)
    expect(deliverWorkItem(zero.workItems.wi_1!, { ...DELIVERY, pr: '#2' }).events[0]).toMatchObject({ type: 'work_item_delivered', pr: '#2', summary: 'adds the export' })
    expect(() => handInGate(zero, zero.workItems.wi_1!, { stage: 1, step: 1, self_check: [], text: 't' })).toThrow(/no work stages/)
    expect(() => deliverWorkItem(run().workItems.wi_1!, DELIVERY)).toThrow(/Every work gate must pass/)
  })

  it('takes added steps only after delivery, with the correction that asked for them', () => {
    const active = foldState([...seed(w0), started('0.0.0', null, null)])
    expect(() => recordReport(w0, active.workItems.wi_1!, { kind: 'added_step', text: 'added CHANGES.md', why: 'Owner: add CHANGES.md' })).toThrow(/fix to delivered work/)
    const delivered = foldState([...seed(w0), started('0.0.0', null, null), ...asEvents([{ type: 'work_item_delivered', work_item_id: 'wi_1', pr: '#2' }])])
    expect(() => recordReport(w0, delivered.workItems.wi_1!, { kind: 'added_step', text: 'added CHANGES.md' })).toThrow(/needs `why`/)
    expect(recordReport(w0, delivered.workItems.wi_1!, { kind: 'added_step', text: 'added CHANGES.md', why: 'Owner: add CHANGES.md' }).events[0]).toMatchObject({
      type: 'work_reported',
      kind: 'added_step',
      why: 'Owner: add CHANGES.md',
    })
  })

  it('takes one post mortem from Agent, after delivery only', () => {
    const pm = { keep: [{ refs: [], text: 'k' }], change: [{ refs: [], text: 'c' }], experiment_reflections: [] }
    const active = foldState([...seed(w0), started('0.0.0', null, null)])
    expect(() => recordPostMortem(active.workItems.wi_1!, pm)).toThrow(/once the work item is delivered/)
    const delivered = foldState([...seed(w0), started('0.0.0', null, null), ...asEvents([{ type: 'work_item_delivered', work_item_id: 'wi_1', pr: '#2' }])])
    expect(() => recordReport(w0, delivered.workItems.wi_1!, { kind: 'impediment', text: 'late' })).toThrow(/delivered/)
    const written = recordPostMortem(delivered.workItems.wi_1!, pm)
    const after = foldState([...seed(w0), started('0.0.0', null, null), ...asEvents([{ type: 'work_item_delivered', work_item_id: 'wi_1', pr: '#2' }, ...written.events])])
    expect(() => recordPostMortem(after.workItems.wi_1!, pm)).toThrow(/already/)
  })
})
