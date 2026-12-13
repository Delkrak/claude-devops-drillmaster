import { describe, expect, it } from 'vitest'
import { renderDelivered, renderGateOutcome, renderStarted, renderStep } from '../../src/core/render.js'
import { withBuiltInStep } from '../../src/core/work.js'
import { migrateWorkflow, workflowZero } from '../../src/core/workflow.js'
import { OBJECTIVE, WORKFLOW_2, WORKFLOW_3 } from '../helpers.js'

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

describe('rendering the next work step', () => {
  it('gives the step in full: purpose, instruction, gate, rules, report, experiments and the gate call, and no labels: none is due at a step', () => {
    const step = renderStep(migrateWorkflow({ ...WORKFLOW_2, labels: undefined, inputs: [SIZE] }), 1, 1)
    expect(step).toMatchInlineSnapshot(`
      "## Work step 1.1: run the tests

      Stage 1 "build": the change works and is described

      **Do this:**
      > Run npm test.

      **Gate:** self (you judge it yourself).

      **Rules the gate checks:**
      - none

      **Report with the gate:** test result.

      **Running experiments:**
      - #1 add pr 1.1: A PR rule stops the corrections

      When the work is done, hand in the gate with \`work_item_gate\`, one self check per rule (add \`labels\` to report labels, \`artifacts\` for files that show the result):
      \`\`\`json
      {
        "token": "<your agent_token>",
        "step": "1.1",
        "self_check_report": [],
        "text": "<test result>"
      }
      \`\`\`"
    `)
  })

  it('names each rule with how it is verified, and says who judges the gate', () => {
    const step = renderStep(WORKFLOW_3, 2, 1)
    expect(step).toContain("**Gate:** owner (Owner judges it, in Owner's own words, on your report and the assumptions you reported; no self check).")
    expect(step).toContain('- `pr 1.1`: the PR says what it changes. Verified by: reading the PR description.')
    expect(step).not.toContain('"self_check"')
    expect(renderStep(WORKFLOW_3, 1, 2)).toContain('"rule": "pr 1.1"')
  })

  it('says when a step has no instruction yet', () => {
    const withoutInstruction = structuredClone(WORKFLOW_3)
    withoutInstruction.stages[0]!.steps[0]!.instruction = ''
    expect(renderStep(withoutInstruction, 1, 1)).toContain('No instruction yet')
  })
})

describe('rendering results', () => {
  it('starts with the id, the token and the first step', () => {
    const started = renderStarted({ workItemId: 'wi_1', agentToken: 'tok', name: '#7: CSV export', key: '#7', workflow: WORKFLOW_3, move: { next: { stage: 1, step: 1 }, done: false }, inSession: () => true })
    expect(started).toContain('# Work item wi_1 started: #7: CSV export')
    expect(started).toContain('work_item_id: wi_1')
    expect(started).toContain('agent_token: tok')
    expect(started).toContain('## Work step 1.1: run the tests')
  })

  it('starts at the built-in step on a workflow with no stages', () => {
    const started = renderStarted({ workItemId: 'wi_1', agentToken: 'tok', name: '#7: CSV export', key: '#7', workflow: withBuiltInStep(workflowZero(OBJECTIVE as never)), move: { next: { stage: 0, step: 1 }, done: false }, inSession: () => true })
    expect(started).toContain('## Work step 0.1: do the work')
  })

  it('says where a later session goes on: by key, or by the work item id', () => {
    const stopped = renderStarted({ workItemId: 'wi_1', agentToken: 'tok', name: '#7: CSV export', key: '#7', workflow: WORKFLOW_3, move: { next: { stage: 2, step: 1 }, done: false, session_done: true }, inSession: (stage) => stage.n === 1 })
    expect(stopped).toContain('A later session takes it up with `work_item_resume`, by key #7, or by the work item id wi_1.')
  })

  it('follows an accepted gate with the next step, and a rejection with what to do', () => {
    expect(renderGateOutcome(WORKFLOW_3, { verdict: 'accepted', by: 'agent', stage: 1, step: 1, next: { stage: 1, step: 2 }, done: false })).toContain(
      '## Work step 1.2: say what the pull request changes',
    )
    expect(renderGateOutcome(WORKFLOW_3, { verdict: 'accepted', by: 'owner', stage: 2, step: 1, next: { stage: null, step: null }, done: true })).toContain('Deliver the work item with your post mortem: work_item_deliver(')
    const rejected = renderGateOutcome(WORKFLOW_3, { verdict: 'rejected', by: 'drillmaster', rule: 'pr 1.1', why: 'no What', stage: 1, step: 2, next: { stage: 1, step: 1 } })
    expect(rejected).toContain('citing `pr 1.1`: no What')
    expect(rejected).toContain('## Work step 1.1')
  })

  it('says a delivery closes the work item, with its summary', () => {
    const delivered = renderDelivered({ delivered: 'wi_1', key: '#40', summary: 'adds the export' })
    expect(delivered).toContain('**Delivered** wi_1 (#40), with your workflow post mortem: the work item is closed.')
    expect(delivered).toContain('adds the export')
    expect(renderDelivered({ delivered: 'wi_1', note: 'The work item was delivered before.' })).toBe('**Post mortem recorded** for wi_1. The work item was delivered before.')
  })
})
