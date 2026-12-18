import { describe, expect, it, onTestFinished } from 'vitest'
import { Drillmaster } from '../../src/app.js'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { WORK_ITEM_ID_PATTERN } from '../../src/core/issueKey.js'
import { workflowZero } from '../../src/core/workflow.js'
import { KEEPER_EVENTS, KEEPER_WORKFLOW } from '../fixtures/keeperShaped.js'
import { EMPTY_POST_MORTEM, OBJECTIVE, seedWorkflow, tempDir, testPorts, WORKFLOW_3 } from '../helpers.js'

// The work tools of issue #39: work_item_*, a work item started by its ticket's key.

const textOf = (result: { content: { text?: string }[] }) => result.content[0]!.text ?? ''

async function project(dir: string, workflow = WORKFLOW_3) {
  const ports = testPorts()
  await seedWorkflow(ports, dir, workflow)
  const app = new Drillmaster(ports)
  const tool = (name: string, args: Record<string, unknown>) => app.callTool(dir, name, args)
  const start = async (args: Record<string, unknown>) => {
    const started = await tool('work_item_start', { description: 'the work under test', ...args })
    const { agent_token: token, work_item_id: workItemId } = (started.structuredContent ?? {}) as { agent_token: string; work_item_id: string }
    return { started, token, workItemId }
  }
  return { app, ports, tool, start }
}

describe('a call of before 0.15, refused with the call to make now', () => {
  it('refuses each old tool name, saying what it is now; no old name stays as an alias', async () => {
    const { tool } = await project('/projects/old-tools')
    expect(textOf(await tool('work_start', { issue: '#1', description: 'd' }))).toBe('work_start is now work_item_start: the work tools are work_item_* (issue #39). Call work_item_start({key, title, description, labels?, target_stage?}).')
    expect(textOf(await tool('work_deliver', { token: 't', pr: '#1', summary: 's' }))).toBe(
      'work_deliver is now work_item_deliver: the work tools are work_item_* (issue #39). Delivery and your post mortem are one call now. Call work_item_deliver({token, post_mortem: {keep, change}}).',
    )
    expect(textOf(await tool('work_post_mortem', { token: 't' }))).toMatch(/^work_post_mortem is now work_item_deliver: .*Delivery and your post mortem are one call now\./)
    expect(textOf(await tool('work_input', { token: 't', name: 'kind', value: 'bug', why: 'w' }))).toMatch(/^work_input is gone: labels come with the call that moves the work item, as `labels: \{"<name>": true\}` or false on work_item_start/)
    for (const old of ['work_resume', 'work_skip', 'work_report', 'work_gate', 'work_status']) {
      const refused = await tool(old, {})
      expect(refused.isError).toBe(true)
      expect(textOf(refused)).toMatch(new RegExp(`^${old} is now work_item_${old.slice('work_'.length)}: `))
    }
    // Issue #46: a status call names the work item by token, key or id.
    expect(textOf(await tool('work_status', {}))).toContain('Call work_item_status({token} or {key} or {work_item_id}, with stage? or step? beside it).')
  })

  it('refuses each old field, saying where it went', async () => {
    const { tool, start } = await project('/projects/old-fields')
    expect(textOf(await tool('work_item_start', { issue: '#1', description: 'd' }))).toBe(
      "work_item_start takes no issue now: the work item's key goes in `key` (its ticket's, such as KEE-12 or #12) and what it is in `title`. Call work_item_start({key, title, description, labels?, target_stage?}).",
    )
    expect(textOf(await tool('work_item_start', { key: '#1', title: 't', description: 'd', stages: ['1'], inputs: [] }))).toMatch(/^work_item_start takes no stages, inputs now: `target_stage` names the last stage .*; labels are `labels: \{"<name>": true\}` or false\./)
    expect(textOf(await tool('work_item_resume', { issue: '#1' }))).toMatch(/^work_item_resume takes no issue now: a work item resumes by its `key`, or by its `work_item_id`\./)
    const { token } = await start({ key: '#1', title: 'CSV export' })
    expect(textOf(await tool('work_item_report', { token, kind: 'decision', text: 't', chosen: 'a', by: 'Agent', why: 'w' }))).toMatch(/^work_item_report takes no chosen, by now: the report's `text` says it/)
    expect(textOf(await tool('work_item_gate', { token, step: '1.1', text: 't', self_check: [] }))).toMatch(/^work_item_gate takes no self_check now: the self checks are `self_check_report`\./)
    expect(textOf(await tool('work_item_deliver', { token, keep: [], change: [], experiment_reflections: [] }))).toMatch(/^work_item_deliver takes no keep, change, experiment_reflections now: the post mortem goes in `post_mortem`/)
    expect(textOf(await tool('work_item_status', { token, last: 3 }))).toMatch(/^work_item_status takes no last now/)
  })
})

describe('a work item started by its ticket key and a title (issue #39)', () => {
  it('needs a key, checks its format and the title, and names the work item "KEY: title"', async () => {
    const { start, app } = await project('/projects/keys')
    expect(textOf((await start({ title: 'CSV export' })).started)).toMatch(/Invalid input/)
    expect((await start({ key: 'csv export', title: 'CSV export' })).started.isError).toBe(true)
    expect(textOf((await start({ key: 'KEE-12', title: 'KEE-12' })).started)).toBe('"KEE-12" is a key: it goes in `key`, and the title says what the work item is.')
    expect(textOf((await start({ key: 'KEE-12', title: 'KEE-12: CSV export' })).started)).toBe('The title starts with the key KEE-12: a title says what the work item is, without its key.')
    const { started, workItemId } = await start({ key: ' KEE-12 ', title: ' CSV export ' })
    expect(started.structuredContent).toMatchObject({ key: 'KEE-12', title: 'CSV export' })
    expect(textOf(started)).toContain(`# Work item ${workItemId} started: KEE-12: CSV export`)
    const event = (await app.events('/projects/keys')).find((candidate) => candidate.type === 'work_item_started')
    expect(event).toMatchObject({ key: 'KEE-12', title: 'CSV export', issue: 'KEE-12: CSV export' })
    expect(event).not.toHaveProperty('target_stage_guid')
  })

  it('refuses a key an open work item holds, compared without case, naming it and saying to resume it, and takes it again once that one is closed', async () => {
    const { start, tool } = await project('/projects/unique-keys', workflowZero(OBJECTIVE as never))
    const first = await start({ key: 'KEE-7', title: 'CSV export' })
    const again = await start({ key: 'kee-7', title: 'CSV export again' })
    expect(again.started).toMatchObject({ isError: true })
    expect(textOf(again.started)).toBe(
      [
        'An open work item already has key KEE-7: a key is unique among open work items.',
        `- ${first.workItemId} KEE-7 "CSV export", at step 0.1`,
        'Resume it with work_item_resume({key: "KEE-7"}) instead.',
        'work_item_find finds work items by words, in any state.',
      ].join('\n'),
    )
    await tool('work_item_gate', { token: first.token, step: '0.1', text: 'done' })
    await tool('work_item_deliver', { token: first.token, post_mortem: EMPTY_POST_MORTEM })
    expect((await start({ key: 'KEE-7', title: 'CSV export, the follow-up' })).started.isError).toBeUndefined()
    expect(textOf(await tool('work_item_resume', { work_item_id: first.workItemId }))).toMatch(/is closed: it was delivered, with your post mortem/)
  })
})

describe('work_item_update: the key, title or description of a work item (issue #39)', () => {
  it('changes what the patch gives, checked as at start, and records each change with its why', async () => {
    const { start, tool, app } = await project('/projects/update')
    const { token, workItemId } = await start({ key: '#4', title: 'CSV export' })
    await start({ key: 'KEE-9', title: 'another' })
    expect(textOf(await tool('work_item_update', { token, patch: {} }))).toBe('A patch changes at least one of key, title and description.')
    expect(textOf(await tool('work_item_update', { token, patch: { title: 'CSV export' } }))).toBe('Nothing changes: the work item already has what the patch gives.')
    expect((await tool('work_item_update', { token, patch: { key: 'not a key' } })).isError).toBe(true)
    expect(textOf(await tool('work_item_update', { token, patch: { key: 'kee-9' } }))).toMatch(/^An open work item already has key KEE-9/)
    expect(textOf(await tool('work_item_update', { token, patch: { key: 'KEE-4', title: 'KEE-4 export' } }))).toBe('The title starts with the key KEE-4: a title says what the work item is, without its key.')
    const updated = await tool('work_item_update', { token, patch: { key: 'KEE-4', description: 'CSV, with a header' }, why: 'Owner moved the issue to Linear' })
    expect(textOf(updated)).toBe(`**Updated** ${workItemId}: key "KEE-4" (was "#4"), the description. It is KEE-4: CSV export now.`)
    expect(updated.structuredContent).toEqual({ work_item_id: workItemId, key: 'KEE-4', title: 'CSV export', changed: ['key', 'description'] })
    const edited = (await app.events('/projects/update')).filter((event) => event.type === 'work_item_edited')
    expect(edited).toEqual([
      expect.objectContaining({ work_item_id: workItemId, changes: { key: { from: '#4', to: 'KEE-4' }, description: { from: 'the work under test', to: 'CSV, with a header' } }, why: 'Owner moved the issue to Linear' }),
    ])
    expect((await tool('work_item_status', { token })).structuredContent).toMatchObject({ key: 'KEE-4', title: 'CSV export' })
    expect((await tool('work_item_resume', { key: '#4' })).isError).toBe(true)
    expect((await tool('work_item_resume', { key: 'KEE-4' })).isError).toBeUndefined()
  })

  it('checks a title it keeps against a new key, and gives a work item started before keys its key, so it can be delivered', async () => {
    const dir = '/projects/update-old'
    const { ports, tool } = await project(dir, workflowZero(OBJECTIVE as never))
    const { folderKey } = await import('../../src/adapters/projects.js')
    // Started before keys, on no stages: its issue holds no key, and it is past its last step.
    await ports.store.append(folderKey(dir), { id: 'ev_old', at: '2026-11-02T00:00:00Z', type: 'work_item_started', work_item_id: 'wi_old', issue: 'KEE-5 export', workflow_version: '0.0.0', token_hash: 'h', stage: null, step: null })
    const resumed = await tool('work_item_resume', { work_item_id: 'wi_old' })
    expect(textOf(resumed)).toContain('The work item has no key: it was started before keys. Set its key before you deliver: work_item_update({token, patch: {key}})')
    const { agent_token: token } = resumed.structuredContent as { agent_token: string }
    expect(textOf(await tool('work_item_deliver', { token, post_mortem: EMPTY_POST_MORTEM }))).toMatch(/has no key, so it can't be delivered\. Set its key first: work_item_update/)
    expect(textOf(await tool('work_item_update', { token, patch: { key: 'KEE-5' } }))).toBe('The title starts with the new key KEE-5: give it without the key, in `patch.title`.')
    expect((await tool('work_item_update', { token, patch: { key: 'KEE-5', title: 'export' } })).isError).toBeUndefined()
    expect((await tool('work_item_deliver', { token, post_mortem: EMPTY_POST_MORTEM })).structuredContent).toMatchObject({ delivered: 'wi_old', key: 'KEE-5', post_mortem: 'recorded' })
  })
})

describe('a workflow with no stages: the built-in step 0.1 (issue #39)', () => {
  it('starts, resumes and gates the work at step 0.1, then delivers with the hand-in as the summary', async () => {
    const { start, tool } = await project('/projects/built-in', workflowZero(OBJECTIVE as never))
    const { started, token } = await start({ key: '#1', title: 'CSV export' })
    expect(started.structuredContent).toMatchObject({ stage: 0, step: 1, done: false })
    expect(textOf(started)).toContain('## Work step 0.1: do the work')
    expect(textOf(await tool('work_item_deliver', { token, post_mortem: EMPTY_POST_MORTEM }))).toMatch(/Every work gate must pass/)
    const resumed = await tool('work_item_resume', { key: '#1' })
    expect(resumed.structuredContent).toMatchObject({ stage: 0, step: 1 })
    const { agent_token: now } = resumed.structuredContent as { agent_token: string }
    expect((await tool('work_item_status', { token: now })).structuredContent).toMatchObject({ stage: 0, step: 1, gates_done: false })
    const gated = await tool('work_item_gate', { token: now, step: '0.1', text: 'CSV export, with a header line' })
    expect(gated.structuredContent).toMatchObject({ verdict: 'accepted', done: true })
    expect(textOf(gated)).toContain('Deliver the work item with your post mortem: work_item_deliver(')
    expect((await tool('work_item_deliver', { token: now, post_mortem: EMPTY_POST_MORTEM })).structuredContent).toMatchObject({ summary: 'CSV export, with a header line' })
  })
})

describe("the hook's work item pattern, against every refusal (issue #39)", () => {
  // The hook binds a session to the work item a take-up result names (`work_item_id: wi_...`). A
  // refusal it can't see is an error must never look like one, not even where it quotes Agent.
  it('matches no refusal, even one that quotes what Agent gave', async () => {
    const { dir, remove } = await tempDir('refusals-name-no-item')
    onTestFinished(remove)
    const ports = testPorts()
    const { folderKey } = await import('../../src/adapters/projects.js')
    const oldStart = (id: string) => ({ id: `ev_${id}`, at: '2026-11-03T00:00:00Z', type: 'work_item_started', work_item_id: id, issue: '#5', workflow_version: KEEPER_WORKFLOW.version, token_hash: `h_${id}`, stage: 1, step: 1 }) as DrillmasterEvent
    for (const event of [...KEEPER_EVENTS, oldStart('wi_five1'), oldStart('wi_five2')]) await ports.store.append(folderKey(dir), event)
    const app = new Drillmaster(ports)
    const tool = (name: string, args: Record<string, unknown>) => app.callTool(dir, name, args)
    const named = 'work_item_id: wi_kee12'
    const started = await tool('work_item_start', { key: 'KEE-70', title: 'CSV export', description: 'd' })
    const { agent_token: token } = started.structuredContent as { agent_token: string }
    const calls: [string, Record<string, unknown>][] = [
      ['work_start', { issue: named }],
      ['work_item_start', { issue: named, description: 'd' }],
      ['work_item_start', { key: named, title: 'CSV export', description: 'd' }],
      ['work_item_start', { key: 'KEE-71', title: named, description: 'd' }],
      ['work_item_start', { key: 'KEE-12', title: 'Login fails again', description: 'd' }],
      ['work_item_start', { key: 'KEE-72', title: 'CSV export', description: 'd', target_stage: named }],
      ['work_item_start', { key: 'KEE-73', title: 'CSV export', description: 'd', labels: { [named]: true } }],
      ['work_item_resume', { key: named }],
      ['work_item_resume', { key: '#5' }],
      ['work_item_resume', { work_item_id: named }],
      ['work_item_resume', { work_item_id: 'wi_done' }],
      ['work_item_resume', {}],
      ['work_item_update', { token, patch: { key: named } }],
      ['work_item_update', { token, patch: { title: named } }],
      ['work_item_update', { token, patch: { key: 'KEE-12' } }],
      ['work_item_gate', { token, step: '1.1', text: 'done' }],
      ['work_item_gate', { token, step: named, text: 'done' }],
      ['work_item_gate', { token: named, step: '1.1', text: 'done' }],
      ['work_item_skip', { token, step: '1.1', why: named }],
      ['work_item_report', { token, kind: 'decision', text: named, chosen: named }],
      ['work_item_report', { token, kind: 'impediment', text: 't', step: named }],
      ['work_item_report', { token, kind: 'impediment', text: 't', artifacts: [named] }],
      ['work_item_status', { token: named }],
      ['work_item_deliver', { token, post_mortem: EMPTY_POST_MORTEM }],
    ]
    const results: { call: string; result: Awaited<ReturnType<typeof tool>> }[] = []
    for (const [name, args] of calls) results.push({ call: `${name} ${JSON.stringify(args)}`, result: await tool(name, args) })
    expect(results.filter(({ result }) => !result.isError).map(({ call }) => call)).toEqual([])
    expect(results.filter(({ result }) => WORK_ITEM_ID_PATTERN.test(JSON.stringify(result.content))).map(({ call, result }) => `${call}: ${result.content[0]!.text}`)).toEqual([])
  })
})

describe('work_item_status says more about one item (issue #74)', () => {
  it('has tokens, measures and post_mortem for a delivered item, and no measures for an open one', async () => {
    const dir = '/projects/status-history'
    const { tool, start } = await project(dir, { ...WORKFLOW_3, stages: WORKFLOW_3.stages.filter((stage) => stage.n === 1) })
    const { token, workItemId } = await start({ key: '#1', title: 'one' })
    const open = (await tool('work_item_status', { work_item_id: workItemId })).structuredContent as Record<string, any>
    expect(open.tokens).toMatchObject({ drillmaster_calls: expect.any(Number) })
    expect(open).not.toHaveProperty('measures')
    expect(open).not.toHaveProperty('post_mortem')
    await tool('work_item_gate', { token, step: '1.1', text: 'green', self_check_report: [{ rule: 'test 1.1', accepted: true, evidence: 'all green' }] })
    await tool('work_item_gate', { token, step: '1.2', text: 'pr text', self_check_report: [{ rule: 'pr 1.1', accepted: true, evidence: 'it says what' }] })
    const postMortem = { keep: [{ refs: ['step 1.1'], text: 'the tests caught it' }], change: [{ refs: [], text: 'say the PR text sooner' }] }
    expect((await tool('work_item_deliver', { token, post_mortem: postMortem })).isError).toBeUndefined()
    const delivered = (await tool('work_item_status', { work_item_id: workItemId })).structuredContent as Record<string, any>
    expect(delivered.measures).toMatchObject({ version: WORKFLOW_3.version, values: expect.objectContaining({ gate_rejections_per_item: 0 }), occurrences: expect.any(Object) })
    expect(delivered.post_mortem).toEqual({ keep: [{ refs: ['step 1.1'], text: 'the tests caught it' }], change: [{ refs: [], text: 'say the PR text sooner' }] })
    expect(delivered.tokens).toHaveProperty('drillmaster')
  })
})
