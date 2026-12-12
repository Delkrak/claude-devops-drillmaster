import { beforeAll, describe, expect, it } from 'vitest'
import { folderKey } from '../../src/adapters/projects.js'
import { Drillmaster } from '../../src/app.js'
import { stagedEditKey, type StagedEdit } from '../../src/core/questions.js'
import { applyWorkflowOps, WorkflowOp } from '../../src/core/retro.js'
import { FINDINGS, OWNER_ASKS_TO_STAGE, OWNER_REFUSES_TO_STAGE, ownerAsksToStage, ownerDecides, reviewOf, seedWorkflow, testPorts, WORKFLOW_3 } from '../helpers.js'

const PROJECT = '/projects/stage'
let app: Drillmaster
let ports: ReturnType<typeof testPorts>

const stage = async (args: Record<string, unknown>) => {
  if (['add', 'amend', 'remove'].includes(args.action as string) && !ownerIsSilent) await ownerAsksToStage(app, PROJECT)
  const result = await app.callTool(PROJECT, 'workflow_stage', args)
  return result.isError ? (result.content[0] as { text: string }).text : (result.structuredContent as any)
}
/** Set while a test has Owner say nothing, or something else, before an edit. */
let ownerIsSilent = false
const events = async () => (await ports.store.read(folderKey(PROJECT))) as any[]
/** An event another machine wrote, imported just after the latest one here. */
const imported = async (event: Record<string, unknown>) => {
  const at = new Date(Date.parse((await events()).at(-1).at) + 500).toISOString()
  await ports.store.append(folderKey(PROJECT), { id: `other_${(await events()).length}`, at, ...event } as any)
}

const TWICE = { change: 'run the tests twice', purpose: 'flaky tests slip through', ops: [{ op: 'change_step', step: '1.1', instruction: 'Run npm test twice.' }], open_items: 'go_through' }
const LINT = { change: 'lint before the PR', purpose: 'Owner fixed lint', ops: [{ op: 'add_step', stage: '1', after: '1.1', step: { name: 'lint', instruction: 'Run the linter.', gate: 'self', rules: [], report: [] } }], open_items: 'redo' }
const DESCRIBE = { change: 'describe the PR better', purpose: 'Owner asked what it does', ops: [{ op: 'change_step', step: '1.3', instruction: 'Say what the PR changes and why.' }], open_items: 'go_through' }

beforeAll(async () => {
  ports = testPorts()
  await seedWorkflow(ports, PROJECT, WORKFLOW_3)
  app = new Drillmaster(ports)
})

describe('the staged change, edit by edit', () => {
  it('stages outside a retrospective, and says so', async () => {
    expect(await stage({ action: 'show' })).toMatchObject({ staged: null })
    const first = await stage({ action: 'add', ...TWICE })
    expect(first).toMatchObject({ changes: [{ n: 1, change: 'run the tests twice', level: 'minor', open_items: 'go_through' }], staged_on: '3.0.0', after_version: '3.1.0', retrospectives: 'staged outside a retrospective', hand_in: null })
  })

  it('records every retrospective that runs while it is staged', async () => {
    ports.reviewer.enqueue('retrospective', FINDINGS)
    await app.callTool(PROJECT, 'workflow_retrospective', { action: 'run' })
    expect((await stage({ action: 'show' })).retrospectives).toEqual([expect.any(String)])
  })

  it('stages each change on the ones before it, and refuses an edit that makes a later one point elsewhere', async () => {
    await stage({ action: 'add', ...LINT })
    expect(await stage({ action: 'add', ...DESCRIBE })).toMatchObject({ after_version: '4.0.0', level: 'major' })
    expect(await stage({ action: 'remove', n: 2 })).toMatch(/Change 2 \("describe the PR better"\) doesn't apply: There is no step 1\.3/)
    const lintLast = [{ op: 'add_step', stage: '1', step: { name: 'lint', instruction: 'Run the linter.', gate: 'self', rules: [], report: [] } }]
    expect(await stage({ action: 'amend', n: 2, ops: lintLast })).toMatch(/This edit makes change 3 \("describe the PR better"\) touch other stages, steps or rules than before/)
    expect(await stage({ action: 'amend', n: 1, change: 'run the tests twice, always' })).toMatchObject({ changes: [{ change: 'run the tests twice, always' }, { change: 'lint before the PR' }, { change: 'describe the PR better' }] })
    expect(await stage({ action: 'amend', n: 9, change: 'x' })).toMatch(/There is no change 9: the staged change has 3/)
  })

  it('withdraws a hand-in on any edit, and numbers the next one on', async () => {
    ports.reviewer.enqueue('stage_review', reviewOf())
    expect(await stage({ action: 'hand_in' })).toMatchObject({ hand_in: { n: 1, decided: null } })
    expect(await stage({ action: 'amend', n: 3, purpose: 'Owner asked what the PR does' })).toMatchObject({ hand_in: null, note: expect.stringContaining('Hand-in 1 is withdrawn') })
    expect((await app.state(PROJECT)).ownerWordsUndecided).toEqual({})
    ports.reviewer.enqueue('stage_review', reviewOf())
    expect(await stage({ action: 'hand_in' })).toMatchObject({ hand_in: { n: 2 } })
  })

  it('ignores an edit another machine made on a staged change that had moved on', async () => {
    const stale = (await events()).find((event) => event.type === 'change_staged')!.id
    await imported({ type: 'change_staged', base: stale, edit: 'remove', n: 1, on_version: '3.0.0' })
    const shown = await stage({ action: 'show' })
    expect(shown.changes).toHaveLength(3)
    expect(shown.hand_in).toMatchObject({ n: 2 })
    expect(shown.ignored_from_other_machines).toEqual([expect.objectContaining({ type: 'change_staged', why: expect.stringContaining(`made on ${stale}`) })])
  })

  it('refuses to apply on a workflow another machine changed, until it is rebased and handed in again', async () => {
    expect(await ownerDecides(app, PROJECT, (question) => (question.startsWith('Hand-in ') ? 'Approve' : undefined))).toMatch(/Owner approved hand-in 2 in chat/)
    // Another machine applied a version that takes step 1.1 out: change 1 now points at the wrong step.
    const moved = applyWorkflowOps(WORKFLOW_3, [WorkflowOp.parse({ op: 'remove_step', step: '1.1' })])
    await imported({ type: 'workflow_changed', workflow: moved, reason: 'from another machine' })
    expect(await stage({ action: 'apply' })).toMatch(/The workflow changed under the staged change \(3\.0\.0 to 4\.0\.0\)/)
    expect(await stage({ action: 'show' })).toMatchObject({ workflow_moved: { from: '3.0.0', to: '4.0.0' } })
    expect(await stage({ action: 'hand_in' })).toMatch(/rebase first/)

    const rebased = await stage({
      action: 'rebase',
      changes: [
        { n: 1, ops: [{ op: 'change_step', step: '1.1', instruction: 'Write the PR description, twice.' }] },
        { n: 2, ops: [{ op: 'add_step', stage: '1', after: '0', step: { name: 'lint', instruction: 'Run the linter.', gate: 'self', rules: [], report: [] } }] },
        { n: 3, ops: [{ op: 'change_step', step: '1.2', instruction: 'Say what the PR changes and why.' }] },
      ],
    })
    expect(rebased).toMatchObject({ staged_on: '4.0.0', hand_in: null })
    expect(rebased).not.toHaveProperty('workflow_moved')
    ports.reviewer.enqueue('stage_review', reviewOf())
    expect(await stage({ action: 'hand_in' })).toMatchObject({ hand_in: { n: 3 } })
    await ownerDecides(app, PROJECT, (question) => (question.startsWith('Hand-in ') ? 'Approve' : undefined))
    expect(await stage({ action: 'apply' })).toMatchObject({ hand_in: 3, workflow_version: '5.0.0', level: 'major' })
    expect((await app.state(PROJECT)).staged).toBeNull()
  })
})

describe("staging only on Owner's own words", () => {
  const says = (prompt: string) => app.hook(PROJECT, 'UserPromptSubmit', { session_id: 's1', prompt })
  const staged = async () => (await app.state(PROJECT)).staged

  it('stages nothing Owner did not ask for, and gives Agent the question to ask', async () => {
    ownerIsSilent = true
    // Owner's yes to the changes applied above is from before the workflow changed: it counts no more.
    expect(await stage({ action: 'add', ...TWICE })).toMatch(/^Not staged: Drillmaster did not find Owner asking for this change to the workflow.*Ask Owner: "Do you want to change the workflow: run the tests twice\?"/)
    expect(await staged()).toBeNull()
  })

  it('stages nothing on words about files and commits, and tells the reader they are about git', async () => {
    await says('stage my changes and commit them')
    expect(await stage({ action: 'add', ...TWICE })).toMatch(/^Not staged/)
    expect(await staged()).toBeNull()
    const reading = ports.reviewer.requests.findLast((request) => request.kind === 'owner_words')!
    expect(reading.prompt).toContain('"stage my changes and commit them"')
    expect(reading.prompt).toMatch(/Words about staging, adding or committing files or code \(git\) are not about the workflow/)
  })

  it("does not count Agent's own line as Owner's yes", async () => {
    await app.hook(PROJECT, 'Stop', { session_id: 's1', last_assistant_message: OWNER_ASKS_TO_STAGE })
    expect(await stage({ action: 'add', ...TWICE })).toMatch(/^Not staged/)
    expect(await staged()).toBeNull()
  })

  it("says Owner's no back, and stages nothing", async () => {
    await says(OWNER_REFUSES_TO_STAGE)
    expect(await stage({ action: 'add', ...TWICE })).toMatch(/^Owner said no to it in chat: "do not change the workflow so"\. It is not staged\./)
    expect(await staged()).toBeNull()
  })

  it("stages it on Owner's yes, and records Owner's words with it", async () => {
    await says(OWNER_ASKS_TO_STAGE)
    expect(await stage({ action: 'add', ...TWICE })).toMatchObject({ changes: [{ n: 1, change: 'run the tests twice' }], decided_in_chat: [expect.stringMatching(/^Owner agreed to change the workflow: run the tests twice in chat/)] })
    expect((await events()).findLast((event) => event.type === 'change_staged')).toMatchObject({ edit: 'add', change: 'run the tests twice', quote: OWNER_ASKS_TO_STAGE, owner_words: expect.any(String) })
  })

  it("judges a further edit by Owner's latest words on it", async () => {
    await says(OWNER_REFUSES_TO_STAGE)
    expect(await stage({ action: 'remove', n: 1 })).toMatch(/^Owner said no to it in chat/)
    expect((await staged())!.changes).toHaveLength(1)
    ownerIsSilent = false
  })
})

describe('one yes, one change, unless Owner names each', () => {
  const DIR = '/projects/one-yes'
  let one: Drillmaster
  let onePorts: ReturnType<typeof testPorts>
  const says = async (prompt: string) => {
    await one.hook(DIR, 'UserPromptSubmit', { session_id: 's1', prompt })
    return ((await onePorts.store.read(folderKey(DIR))) as any[]).findLast((event) => event.type === 'work_trace')!.id as string
  }
  const call = async (args: Record<string, unknown>) => {
    const result = await one.callTool(DIR, 'workflow_stage', args)
    return result.isError ? (result.content[0] as { text: string }).text : (result.structuredContent as any)
  }
  const staged = async () => ((await one.state(DIR)).staged?.changes ?? []).map((change) => change.change)
  /** The reader's answer, scripted: it accepts the edit on these words of that line. */
  const readerSays = (edit: Record<string, unknown>, event: string, quote: string) =>
    onePorts.reviewer.enqueue('owner_words', { decided: [{ question: `staged_edit ${stagedEditKey(edit as StagedEdit)}`, decision: 'accepted', event, quote }] })
  const add = (change: Record<string, unknown>) => ({ action: 'add', ...change })

  beforeAll(async () => {
    onePorts = testPorts()
    await seedWorkflow(onePorts, DIR, WORKFLOW_3)
    one = new Drillmaster(onePorts)
  })

  it('stages one change on a yes, and asks again for the next', async () => {
    await says(OWNER_ASKS_TO_STAGE)
    expect(await call(add(TWICE))).toMatchObject({ changes: [{ change: 'run the tests twice' }] })
    // The test's reader accepts the same words again: the code refuses them for a second change.
    expect(await call(add(LINT))).toMatch(/Not staged.*Owner's words "change the workflow so" already staged "run the tests twice"; they count for no other change/)
    expect(await staged()).toEqual(['run the tests twice'])
    await says(OWNER_ASKS_TO_STAGE)
    expect(await call(add(LINT))).toMatchObject({ changes: [{ change: 'run the tests twice' }, { change: 'lint before the PR' }] })
  })

  it('stages each change a line names, and no change on words an earlier one used', async () => {
    const lastEdit = (await one.state(DIR)).staged!.last_edit.event
    const dropIt = await says('drop the staged change')
    onePorts.reviewer.enqueue('owner_words', { decided: [{ question: `staged_drop ${lastEdit}`, decision: 'accepted', event: dropIt, quote: 'drop the staged change' }] })
    expect(await call({ action: 'drop' })).toMatchObject({ dropped: true })
    const line = await says('lint before the PR, and describe the PR better.')
    readerSays(add(LINT), line, 'lint before the PR')
    expect(await call(add(LINT))).toMatchObject({ changes: [{ change: 'lint before the PR' }] })
    readerSays(add(DESCRIBE), line, 'describe the PR better')
    expect(await call(add(DESCRIBE))).toMatchObject({ changes: [{ change: 'lint before the PR' }, { change: 'describe the PR better' }] })
    readerSays(add(TWICE), line, 'lint before the PR')
    expect(await call(add(TWICE))).toMatch(/Not staged.*already staged "lint before the PR"/)
    // The same edit on the same words is read once: another edit is read anew.
    const twiceAgain = { ...TWICE, purpose: 'flaky tests slip through, still' }
    readerSays(add(twiceAgain), line, 'lint before the PR, and')
    expect(await call(add(twiceAgain))).toMatch(/Not staged.*"lint before the PR, and" already staged/)
    expect(await staged()).toEqual(['lint before the PR', 'describe the PR better'])
  })

  it('stages nothing more on a bare yes a reader wrongly accepts twice, or on words not in the line', async () => {
    await says('yes, sounds good')
    const yes = ((await onePorts.store.read(folderKey(DIR))) as any[]).findLast((event) => event.type === 'work_trace')!.id
    readerSays(add(TWICE), yes, 'yes, sounds good')
    expect(await call(add(TWICE))).toMatchObject({ changes: [{}, {}, { change: 'run the tests twice' }] })
    const purpose = { action: 'amend', n: 3, purpose: 'Owner saw flaky tests' }
    readerSays(purpose, yes, 'sounds good')
    expect(await call(purpose)).toMatch(/Not staged.*a yes stages one change/)
    const purposeAgain = { ...purpose, purpose: 'Owner saw flaky tests again' }
    readerSays(purposeAgain, yes, 'make the purpose flaky tests')
    expect(await call(purposeAgain)).toMatch(/Not staged.*not in it word for word/)
    expect(await staged()).toEqual(['lint before the PR', 'describe the PR better', 'run the tests twice'])
  })
})
