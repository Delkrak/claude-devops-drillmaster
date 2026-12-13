import { execFileSync } from 'node:child_process'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Drillmaster } from '../../src/app.js'
import { folderKey as projectId } from '../../src/adapters/projects.js'
import { migrateWorkflow, type WorkflowDocument } from '../../src/core/workflow.js'
import { EMPTY_POST_MORTEM, ownerDecides, seedWorkflow, tempDir, testPorts, WORKFLOW_3 } from '../helpers.js'

const option = (value: string) => ({ value, description: `a ${value} one` })
/** WORKFLOW_3 with Agent's size input at 1.1 and Drillmaster's risk input at 1.2, written before labels. */
const WORKFLOW_INPUTS: WorkflowDocument = migrateWorkflow({
  ...WORKFLOW_3,
  labels: undefined,
  inputs: [
    { name: 'size', options: [option('small'), option('large')], guid: 'guid-size', set_at: '1.1', by: 'agent', instruction: 'How big is it?' },
    { name: 'risk', options: [option('low'), option('high')], guid: 'guid-risk', set_at: '1.2', by: 'drillmaster', instruction: 'How risky is it?' },
  ],
})

let work: Awaited<ReturnType<typeof tempDir>>
let app: Drillmaster
let ports: ReturnType<typeof testPorts>
const check = (rule: string) => [{ rule, accepted: true, evidence: 'checked' }]

beforeAll(async () => {
  work = await tempDir('deliver')
  execFileSync('git', ['init', '-q'], { cwd: work.dir })
  await writeFile(path.join(work.dir, 'after.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47]))
  await writeFile(path.join(work.dir, '.gitignore'), 'private.txt\n')
  await writeFile(path.join(work.dir, 'private.txt'), 'TOKEN=x')
  ports = testPorts()
  await seedWorkflow(ports, work.dir, WORKFLOW_INPUTS)
  app = new Drillmaster(ports)
})
afterAll(() => work.remove())

describe('work item labels, artifacts and delivery', () => {
  let token: string

  it("takes Agent's labels with each gate by their names, those of an input Drillmaster set before labels too", async () => {
    const started = await app.callTool(work.dir, 'work_item_start', { key: '#5', title: 'the work item under test', description: 'Add a PNG export.' })
    token = (started.structuredContent as { agent_token: string; work_item_id: string }).agent_token
    await app.hook(work.dir, 'PostToolUse', { session_id: 's1', tool_name: 'work_item_start', tool_response: started.content })
    // No if names them, so nothing waits for them: a gate without them goes on.
    expect(await app.callTool(work.dir, 'work_item_gate', { token, step: '1.1', self_check_report: check('test 1.1'), text: 'green', labels: { small: true, large: false } })).not.toHaveProperty('isError')
    await app.callTool(work.dir, 'work_item_gate', { token, step: '1.2', self_check_report: check('pr 1.1'), text: 'adds PNG export', labels: { low: false, high: true } })
    const item = Object.values((await app.state(work.dir)).workItems)[0]!
    expect(Object.fromEntries(Object.values(item.labels).map((label) => [label.name, label.value]))).toEqual({ small: true, large: false, low: false, high: true })
    const checked = (await app.events(work.dir)).filter((event) => event.type === 'labels_checked')
    expect(checked.map((event) => event.type === 'labels_checked' && [event.step, event.accepted, event.labels.map((label) => label.name)])).toEqual([
      [1, true, ['small', 'large']],
      [2, true, ['low', 'high']],
    ])
    expect(item.description).toBe('Add a PNG export.')
  })

  it('refuses a git-ignored artifact on a report or a gate, storing nothing', async () => {
    const before = (await app.events(work.dir)).length
    const onReport = await app.callTool(work.dir, 'work_item_report', { token, kind: 'better_way', text: 's', artifacts: ['private.txt'] })
    expect(onReport).toMatchObject({ isError: true, content: [{ text: expect.stringMatching(/ignored by git/) }] })
    const onGate = await app.callTool(work.dir, 'work_item_gate', { token, step: '2.1', text: 'PR #41', artifacts: ['private.txt'] })
    expect(onGate).toMatchObject({ isError: true, content: [{ text: expect.stringMatching(/ignored by git/) }] })
    expect((await app.events(work.dir)).length).toBe(before)
  })

  it('stores the artifacts of a report and of a gate hand-in, each under its event', async () => {
    const reported = await app.callTool(work.dir, 'work_item_report', { token, kind: 'better_way', text: 'a screenshot says more', artifacts: ['after.png'] })
    expect(reported.content[0]!.text).toMatch(/Recorded your better_way report at work step 2\.1, with ev_\w+-after\.png\. Carry on\./)
    await app.callTool(work.dir, 'work_item_gate', { token, step: '2.1', text: 'PR #41: PNG export, checked by eye', artifacts: ['after.png'] })
    const events = await app.events(work.dir)
    const report = events.find((event) => event.type === 'work_reported' && event.artifacts)!
    const handIn = events.find((event) => event.type === 'gate_submitted' && event.artifacts)!
    expect(report.type === 'work_reported' && report.artifacts).toEqual([{ name: `${report.id}-after.png`, path: 'after.png', media_type: 'image/png', bytes: 4 }])
    expect(handIn.type === 'gate_submitted' && handIn.artifacts).toEqual([{ name: `${handIn.id}-after.png`, path: 'after.png', media_type: 'image/png', bytes: 4 }])
    const item = Object.values((await app.state(work.dir)).workItems)[0]!
    expect(item.artifacts.map((artifact) => artifact.name)).toEqual([`${report.id}-after.png`, `${handIn.id}-after.png`])
    expect(await ports.artifacts.read(projectId(work.dir), item.work_item_id, `${handIn.id}-after.png`)).toHaveLength(4)
  })

  it('delivers with the post mortem, its summary the last accepted hand-in', async () => {
    expect(await app.callTool(work.dir, 'work_item_deliver', { token, pr: '#41', summary: 's' })).toMatchObject({ isError: true, content: [{ text: expect.stringMatching(/work_item_deliver takes no pr, summary now/) }] })
    await ownerDecides(app, work.dir, () => 'Approve')
    const delivered = await app.callTool(work.dir, 'work_item_deliver', { token, post_mortem: EMPTY_POST_MORTEM })
    expect(delivered.isError).toBeUndefined()
    expect(delivered.structuredContent).toMatchObject({ key: '#5', post_mortem: 'recorded', summary: 'PR #41: PNG export, checked by eye' })
    const after = Object.values((await app.state(work.dir)).workItems)[0]!
    expect(after).toMatchObject({ status: 'delivered', summary: 'PR #41: PNG export, checked by eye', post_mortems: expect.arrayContaining(['agent']) })
    expect(await app.callTool(work.dir, 'work_item_deliver', { token, post_mortem: EMPTY_POST_MORTEM })).toMatchObject({ isError: true, content: [{ text: expect.stringMatching(/is delivered, with your post mortem: it is closed/) }] })
  })
})
