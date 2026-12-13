import { describe, expect, it } from 'vitest'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { foldState } from '../../src/core/state.js'
import { BUILT_IN_STEP, changedLabels, deliverWorkItem, handInGate, LabelsNeeded, nextPosition, patchOfLabels, recordReport, Refused, requestSkip, summaryOf, waitingForLabelsOf, withBuiltInStep } from '../../src/core/work.js'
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
    const patch = patchOfLabels([withSize], { small: true, large: false })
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
  it('reads labels by name, in the item version first, else the latest, refusing a name neither lists', () => {
    const withSize = migrateWorkflow({ ...W, labels: undefined, inputs: [SIZE] })
    expect(patchOfLabels([LABELLED], { ui: true })).toEqual([label('ui', true)])
    expect(patchOfLabels([W, withSize], { large: true, small: false }).map((entry) => [entry.name, entry.value])).toEqual([
      ['large', true],
      ['small', false],
    ])
    expect(() => patchOfLabels([LABELLED], { mood: true })).toThrow(/lists no label "mood"; its labels are ui, feature\./)
    // An input's name is not a label's: labels are reported by their own names.
    expect(() => patchOfLabels([withSize], { size: true })).toThrow(/lists no label "size"; its labels are small, large\./)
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
    expect(refused).toThrow('The drillmaster gate of work step 1.3 is pending. Send labels that make the step not apply with work_item_gate (`labels`) when you hand it in again.')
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

  it('names only a call that would be accepted: the gate or the skip it refuses, both when neither has started', () => {
    const state = onLabelled(passed(1, 1, { stage: 1, step: 2 }))
    const refusalOf = (call: () => unknown) => {
      try {
        call()
      } catch (error) {
        return (error as Error).message
      }
      throw new Error('not refused')
    }
    const atGate = refusalOf(() => handInGate(state, state.workItems.wi_1!, handIn(1, 2)))
    expect(atGate).toContain('Send them with this call (work_item_gate)')
    expect(atGate).toContain('send them with work_item_skip (the step need not be skippable for that)')
    expect(refusalOf(() => requestSkip(state, state.workItems.wi_1!, { stage: 1, step: 2, why: 'w' }))).toContain('Send them with this call (work_item_skip)')
    // At a move the call can't tell, the call itself is accepted once it sends them.
    const atThree = onLabelled([...passed(1, 1, { stage: 1, step: 3 }), ...reported(1, 1, label('ui', false))])
    expect(refusalOf(() => handInGate(atThree, atThree.workItems.wi_1!, handIn(1, 3)))).toContain('Send them with this call (work_item_gate)')
  })

  it('names only the gate while a gate is pending after review_failed, as a skip is refused then', () => {
    const pending = asEvents([
      { type: 'gate_submitted', work_item_id: 'wi_1', stage: 1, step: 2, gate: 'drillmaster', self_check: [], text: 'reviewed' },
      { type: 'review_failed', work_item_id: 'wi_1', stage: 1, step: 2, error: 'timeout' },
    ])
    const state = onLabelled([...passed(1, 1, { stage: 1, step: 2 }), ...pending])
    expect(() => handInGate(state, state.workItems.wi_1!, handIn(1, 2))).toThrow(LabelsNeeded)
    try {
      handInGate(state, state.workItems.wi_1!, handIn(1, 2))
    } catch (error) {
      expect((error as Error).message).toContain('Send them with work_item_gate (`labels`) as you hand the gate in again')
      expect((error as Error).message).not.toContain('work_item_skip')
    }
  })
})

const POST_MORTEM = { keep: [{ refs: [], text: 'k' }], change: [{ refs: [], text: 'c' }], experiment_reflections: [] }
const DELIVERY = { summary: 'adds the export', postMortem: POST_MORTEM }

describe('reports, delivery and the post mortem', () => {
  it('says the step a report is about, not where the work item is', () => {
    const item = run().workItems.wi_1!
    const decision = recordReport(W, item, { kind: 'impediment', text: 'the spec step lacked a field', stage: 1, step: 2 })
    expect(decision.events[0]).toMatchObject({ stage: 1, step: 2 })
    expect(decision.answer).toMatchObject({ stage: 1, step: 2 })
  })

  it('needs the why of a decision; a question says what was asked and answered in its text', () => {
    const item = run().workItems.wi_1!
    expect(() => recordReport(W, item, { kind: 'decision', text: 'Agent chose a' })).toThrow(/A decision report needs `why`/)
    expect(recordReport(W, item, { kind: 'question', text: 'asked a, Owner said b' }).events[0]).toMatchObject({ kind: 'question', text: 'asked a, Owner said b' })
    expect(recordReport(W, item, { kind: 'decision', text: 'Agent chose a', why: 'b' }).events[0]).toMatchObject({ kind: 'decision', why: 'b', stage: 1, step: 1 })
  })

  it('delivers with the post mortem in one go, and only after every gate', () => {
    const zero = foldState([...seed(w0), started('0.0.0', null, null)])
    expect(zero.workItems.wi_1!.gates_done).toBe(true)
    const delivered = deliverWorkItem(zero.workItems.wi_1!, DELIVERY)
    expect(delivered.events).toEqual([
      { type: 'work_item_delivered', work_item_id: 'wi_1', summary: 'adds the export' },
      { type: 'post_mortem_written', work_item_id: 'wi_1', author: 'agent', ...POST_MORTEM },
    ])
    expect(delivered.answer).toEqual({ delivered: 'wi_1', key: '#1', post_mortem: 'recorded', summary: 'adds the export' })
    expect(() => handInGate(zero, zero.workItems.wi_1!, { stage: 1, step: 1, self_check: [], text: 't' })).toThrow(/Deliver the work item with your post mortem/)
    expect(() => deliverWorkItem(run().workItems.wi_1!, DELIVERY)).toThrow(/Every work gate must pass/)
  })

  it('refuses to deliver a work item without a key, pointing to work_item_update', () => {
    const keyless = foldState([...seed(w0), { ...started('0.0.0', null, null), issue: 'CSV export' } as DrillmasterEvent])
    expect(keyless.workItems.wi_1!.key).toBeNull()
    expect(() => deliverWorkItem(keyless.workItems.wi_1!, DELIVERY)).toThrow(/has no key, so it can't be delivered\. Set its key first: work_item_update/)
  })

  it('writes only the post mortem of an old work item delivered without one, and refuses a second', () => {
    const old = [...seed(w0), started('0.0.0', null, null), ...asEvents([{ type: 'work_item_delivered', work_item_id: 'wi_1', pr: '#2', summary: 's' }])]
    const written = deliverWorkItem(foldState(old).workItems.wi_1!, DELIVERY)
    expect(written.events.map((event) => event.type)).toEqual(['post_mortem_written'])
    expect(written.answer).toMatchObject({ post_mortem: 'recorded', note: expect.stringContaining('delivered before') })
    expect(() => deliverWorkItem(foldState([...old, ...asEvents(written.events)]).workItems.wi_1!, DELIVERY)).toThrow(/is delivered, with your post mortem: it is closed/)
  })

  it("sums the work up as the last accepted hand-in, or as nothing done when every step was skipped", () => {
    const events = asEvents([
      { type: 'gate_submitted', work_item_id: 'wi_1', stage: 1, step: 1, gate: 'self', self_check: [], text: 'first try' },
      { type: 'gate_verdict', work_item_id: 'wi_1', stage: 1, step: 1, accepted: false, by: 'agent', why: 'red', rule: null, next: { stage: 1, step: 1 }, done: false },
      { type: 'gate_submitted', work_item_id: 'wi_1', stage: 1, step: 1, gate: 'self', self_check: [], text: 'green now' },
      { type: 'gate_verdict', work_item_id: 'wi_1', stage: 1, step: 1, accepted: true, by: 'agent', why: 'ok', rule: null, next: { stage: 1, step: 2 }, done: false },
      { type: 'gate_submitted', work_item_id: 'wi_1', stage: 1, step: 2, gate: 'drillmaster', self_check: [], text: 'rejected later' },
      { type: 'gate_verdict', work_item_id: 'wi_1', stage: 1, step: 2, accepted: false, by: 'drillmaster', why: 'no', rule: null, next: { stage: 1, step: 2 }, done: false },
      { type: 'gate_submitted', work_item_id: 'wi_2', stage: 1, step: 1, gate: 'self', self_check: [], text: 'another item' },
    ])
    expect(summaryOf(events, 'wi_1')).toBe('green now')
    const skipped = asEvents([
      { type: 'step_skip_decided', work_item_id: 'wi_1', stage: 1, step: 1, accepted: true, by: 'agent', why: 'no code changed', next: { stage: 1, step: 2 }, done: false },
      { type: 'step_skip_decided', work_item_id: 'wi_1', stage: 1, step: 2, accepted: true, by: 'condition', why: 'ui is false', next: { stage: null, step: null }, done: true },
    ])
    expect(summaryOf(skipped, 'wi_1')).toBe('Nothing was done: every step was skipped, as Drillmaster recorded.\n\n- step 1.1: no code changed\n- step 1.2: ui is false')
    expect(summaryOf([], 'wi_1')).toBeUndefined()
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

  it('takes no report but an added step after delivery', () => {
    const delivered = foldState([...seed(w0), started('0.0.0', null, null), ...asEvents([{ type: 'work_item_delivered', work_item_id: 'wi_1', pr: '#2' }])])
    expect(() => recordReport(w0, delivered.workItems.wi_1!, { kind: 'impediment', text: 'late' })).toThrow(/delivered/)
  })
})

describe('the built-in step of a workflow with no stages (issue #39)', () => {
  it('is step 0.1 "do the work", a self gate with no rules, and leaves a workflow with stages as it is', () => {
    const builtIn = withBuiltInStep(w0)
    expect(BUILT_IN_STEP).toEqual({ stage: 0, step: 1, name: 'do the work' })
    expect(builtIn.stages).toEqual([{ guid: '', n: 0, name: expect.any(String), purpose: expect.any(String), steps: [expect.objectContaining({ guid: '', n: 1, name: 'do the work', gate: 'self', rules: [] })] }])
    expect(withBuiltInStep(W)).toBe(W)
  })

  it('takes a gate with no self checks, whose events carry stage 0 and step 1 and no step_guid, and then delivers', () => {
    const state = foldState([...seed(w0), started('0.0.0', 0, 1)])
    const decision = handInGate(state, state.workItems.wi_1!, { stage: 0, step: 1, self_check: [], text: 'did it' })
    expect(decision.events.map((event) => event.type)).toEqual(['gate_submitted', 'gate_verdict'])
    for (const event of decision.events) {
      expect(event).toMatchObject({ stage: 0, step: 1 })
      expect(event).not.toHaveProperty('step_guid')
    }
    expect(decision.answer).toMatchObject({ verdict: 'accepted', done: true, note: expect.stringContaining('work_item_deliver') })
    const after = foldState([...seed(w0), started('0.0.0', 0, 1), ...asEvents(decision.events)])
    expect(after.workItems.wi_1).toMatchObject({ gates_done: true, stage: null })
    expect(deliverWorkItem(after.workItems.wi_1!, { summary: summaryOf(asEvents(decision.events), 'wi_1'), postMortem: POST_MORTEM }).answer).toMatchObject({ summary: 'did it' })
  })
})
