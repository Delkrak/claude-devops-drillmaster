import { describe, expect, it } from 'vitest'
import { Drillmaster } from '../../src/app.js'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { migrateWorkflow, workflowZero, type WorkflowDocument } from '../../src/core/workflow.js'
import { workItemPageView } from '../../src/core/workItemPage.js'
import { EMPTY_POST_MORTEM, OBJECTIVE, seedWorkflow, testPorts, WORKFLOW_3 } from '../helpers.js'

// The review findings of round 17's phase 4 (issue #39), through the tools.

const textOf = (result: { content: { text?: string }[] }) => result.content[0]!.text!

async function project(dir: string, workflow: WorkflowDocument) {
  const ports = testPorts()
  await seedWorkflow(ports, dir, workflow)
  const app = new Drillmaster(ports)
  const tool = (name: string, args: Record<string, unknown>) => app.callTool(dir, name, args)
  const { folderKey } = await import('../../src/adapters/projects.js')
  const append = async (...events: Record<string, unknown>[]) => {
    for (const event of events) await ports.store.append(folderKey(dir), event as unknown as DrillmasterEvent)
  }
  return { app, tool, append }
}

describe('the item page of a work item on a workflow with no stages: the built-in step 0.1', () => {
  it('shows what happened at step 0.1: its report, its hand-in, its verdict and its calls, and that it passed', async () => {
    const dir = '/projects/page-built-in'
    const { app, tool } = await project(dir, workflowZero(OBJECTIVE as never))
    const started = await tool('work_item_start', { key: 'KEE-1', title: 'CSV export', description: 'd' })
    const { agent_token: token, work_item_id: workItemId } = started.structuredContent as { agent_token: string; work_item_id: string }
    await app.hook(dir, 'PostToolUse', { session_id: 's1', tool_name: 'mcp__drillmaster__work_item_start', tool_input: { key: 'KEE-1', title: 'CSV export' }, tool_response: started.content })
    await app.hook(dir, 'PostToolUse', { session_id: 's1', tool_name: 'Bash', tool_input: { command: 'npm test' }, tool_response: { stdout: 'ok', exit_code: 0 } })
    expect((await tool('work_item_report', { token, kind: 'decision', text: 'CSV with a header line, chosen by Agent', why: 'spreadsheets read it' })).isError).toBeUndefined()
    const before = workItemPageView(await app.events(dir), workItemId)!
    expect(before.stages[0]!.steps[0]).toMatchObject({ n: 1, name: 'do the work', status: 'here' })
    expect(before.stages[0]!.steps[0]!.happened.reports).toEqual([{ kind: 'decision', text: 'CSV with a header line, chosen by Agent', artifacts: [] }])
    expect(before.stages[0]!.steps[0]!.calls.map((call) => `${call.tool}: ${call.did}`)).toEqual(['work_item_start: KEE-1: CSV export', 'Bash: npm test'])

    expect((await tool('work_item_gate', { token, step: '0.1', text: 'CSV export, with a header line' })).isError).toBeUndefined()
    await app.hook(dir, 'PostToolUse', { session_id: 's1', tool_name: 'mcp__drillmaster__work_item_gate', tool_input: { step: '0.1', text: 'done' }, tool_response: { content: [] } })
    expect((await tool('work_item_deliver', { token, post_mortem: EMPTY_POST_MORTEM })).isError).toBeUndefined()

    const page = workItemPageView(await app.events(dir), workItemId)!
    expect(page.status).toBe('delivered')
    const step = page.stages[0]!.steps[0]!
    expect(step.status).toBe('passed')
    expect(step.happened.verdicts).toMatchObject([{ by: 'agent', accepted: true }])
    expect(step.happened.reports).toHaveLength(1)
    expect(step.happened.submitted).toBe('CSV export, with a header line')
    expect(step.happened.submitted_artifacts).toEqual([])
    expect(step.calls.map((call) => call.tool)).toEqual(['work_item_start', 'Bash', 'work_item_gate'])
  })

  it("shows a measure Drillmaster's post mortem placed at step 0.1 there only, not again as covered by no step", async () => {
    const dir = '/projects/page-built-in-mark'
    const measure = { name: 'missed docs', short: 'MD', color: 'orange', definition: 'The docs were not updated.', show: true }
    const { tool, append, app } = await project(dir, workflowZero({ text: 'o', measures: ['missed docs'] } as never, [measure] as never))
    const started = await tool('work_item_start', { key: 'KEE-1', title: 'CSV export', description: 'd' })
    const { agent_token: token, work_item_id: workItemId } = started.structuredContent as { agent_token: string; work_item_id: string }
    await tool('work_item_gate', { token, step: '0.1', text: 'done' })
    await tool('work_item_deliver', { token, post_mortem: EMPTY_POST_MORTEM })
    // The built-in step's guid is '', which is what Drillmaster's post mortem stores for "0.1".
    await append({ id: 'pm', at: new Date().toISOString(), type: 'post_mortem_written', work_item_id: workItemId, author: 'drillmaster', keep: [], change: [], experiment_reflections: [], measured: [{ measure: 'missed docs', occurrences: [{ step_guid: '', events: [], why: 'the README still says CSV is coming' }] }] })
    const page = workItemPageView(await app.events(dir), workItemId)!
    expect(page.stages[0]!.steps[0]!.marks.map((mark) => mark.why)).toEqual(['the README still says CSV is coming'])
    expect(page.marks_no_step).toEqual([])
  })
})

describe('the resume of a work item started before keys and already delivered', () => {
  it('asks for no key, as its delivery writes only the post mortem', async () => {
    const dir = '/projects/resume-delivered-keyless'
    const { tool, append } = await project(dir, workflowZero(OBJECTIVE as never))
    await append(
      { id: 'ev_old', at: '2026-11-02T00:00:00Z', type: 'work_item_started', work_item_id: 'wi_old', issue: 'export thing', workflow_version: '0.0.0', token_hash: 'h', stage: null, step: null },
      { id: 'ev_old_done', at: '2026-11-02T01:00:00Z', type: 'work_item_delivered', work_item_id: 'wi_old', pr: 'local' },
    )
    const resumed = await tool('work_item_resume', { work_item_id: 'wi_old' })
    expect(resumed.isError).toBeUndefined()
    expect(textOf(resumed)).not.toContain('Set its key')
    const { agent_token: token } = resumed.structuredContent as { agent_token: string }
    expect((await tool('work_item_deliver', { token, post_mortem: EMPTY_POST_MORTEM })).isError).toBeUndefined()
  })
})

describe('a key several open work items hold', () => {
  it('says to resume one of them by its work item id, listing them, and not by the key, which is refused', async () => {
    const dir = '/projects/several-holders'
    const { tool, append } = await project(dir, WORKFLOW_3)
    const oldStart = (id: string) => ({ id: `ev_${id}`, at: '2026-11-03T00:00:00Z', type: 'work_item_started', work_item_id: id, issue: 'KEE-5', workflow_version: '3.0.0', token_hash: `h_${id}`, stage: 1, step: 1 })
    await append(oldStart('wi_five1'), oldStart('wi_five2'))
    const refused = await tool('work_item_start', { key: 'KEE-5', title: 'CSV export', description: 'd' })
    expect(refused.isError).toBe(true)
    const text = textOf(refused)
    expect(text).toContain('- wi_five1 KEE-5')
    expect(text).toContain('- wi_five2 KEE-5')
    expect(text).not.toContain('work_item_resume({key')
    expect(text).toMatch(/Resume one of them by its work item id: work_item_resume\(\{work_item_id\}\)/)
    expect((await tool('work_item_resume', { key: 'KEE-5' })).isError).toBe(true)
  })

  it('still says to resume it by its key when one open work item holds it', async () => {
    const dir = '/projects/one-holder'
    const { tool } = await project(dir, WORKFLOW_3)
    await tool('work_item_start', { key: 'KEE-6', title: 'CSV export', description: 'd' })
    expect(textOf(await tool('work_item_start', { key: 'KEE-6', title: 'again', description: 'd' }))).toMatch(/Resume it with work_item_resume\(\{key: "KEE-6"\}\) instead\.\nwork_item_find finds work items by words, in any state\.$/)
  })
})

describe('target_stage on a resume that moves the work item to a newer workflow version', () => {
  /** WORKFLOW_3, its review step taking a major update. */
  const v3 = (() => {
    const workflow = structuredClone(WORKFLOW_3)
    workflow.stages[1]!.steps[0]!.update = 'major'
    return migrateWorkflow(workflow)
  })()
  /** v3 with a stage "check" inserted before review, which becomes stage 3. */
  const v4 = (): WorkflowDocument => {
    const workflow = structuredClone(v3)
    const check = { guid: 'stage_check', n: 2, name: 'check', purpose: 'the change is checked', steps: [{ guid: 'step_check', n: 1, name: 'check it', instruction: 'Check it.', gate: 'self' as const, rules: [], report: [] }] }
    return { ...workflow, version: '4.0.0', stages: [workflow.stages[0]!, check, { ...workflow.stages[1]!, n: 3 }] }
  }

  async function atReviewThenV4(dir: string) {
    const { app, tool, append } = await project(dir, v3)
    const started = await tool('work_item_start', { key: '#1', title: 'CSV export', description: 'd' })
    const { agent_token: token, work_item_id: workItemId } = started.structuredContent as { agent_token: string; work_item_id: string }
    await tool('work_item_gate', { token, step: '1.1', text: 'done', self_check_report: [{ rule: 'test 1.1', accepted: true, evidence: 'green' }] })
    await tool('work_item_gate', { token, step: '1.2', text: 'done', self_check_report: [{ rule: 'pr 1.1', accepted: true, evidence: 'said' }] })
    expect((await app.state(dir)).workItems[workItemId]).toMatchObject({ stage: 2, step: 1, workflow_version: '3.0.0' })
    await append({ id: 'ev_v4', at: '2026-11-04T00:00:00Z', type: 'workflow_changed', workflow: v4(), reason: 'a check before review' })
    return { app, tool, workItemId }
  }

  it('names the target stage in the version the work item moves to, as workflow_get lists it', async () => {
    const dir = '/projects/resume-target-v4'
    const { app, tool, workItemId } = await atReviewThenV4(dir)
    const resumed = await tool('work_item_resume', { key: '#1', target_stage: '3' })
    expect(resumed.isError).toBeUndefined()
    expect(resumed.structuredContent).toMatchObject({ workflow_version: '4.0.0', stage: 2, step: 1, session_done: false })
    const event = (await app.events(dir)).findLast((candidate) => candidate.type === 'work_item_resumed')
    const review = v4().stages[2]!
    expect(event).toMatchObject({ target_stage_guid: review.guid, stage_guids: v4().stages.map((stage) => stage.guid) })
    expect((await app.state(dir)).workItems[workItemId]).toMatchObject({ workflow_version: '4.0.0', target_stage_guid: review.guid })
  })

  it('refuses a target stage before where the work item stands in that version', async () => {
    const dir = '/projects/resume-target-v4-past'
    const { tool } = await atReviewThenV4(dir)
    expect(textOf(await tool('work_item_resume', { key: '#1', target_stage: '1' }))).toBe('The work item is already at stage 2, past stage 1 "build": name stage 2 or a later one as target_stage, or leave it out.')
    expect((await tool('work_item_resume', { key: '#1', target_stage: 'check' })).isError).toBeUndefined()
  })

  it('says in the tool that stages are named as workflow_get lists them', async () => {
    const { app } = await project('/projects/resume-description', WORKFLOW_3)
    const resume = app.tools().find((candidate) => candidate.name === 'work_item_resume')!
    expect(resume.description).toMatch(/target_stage: .*as workflow_get lists them/)
  })
})
