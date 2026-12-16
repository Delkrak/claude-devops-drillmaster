import { beforeAll, describe, expect, it } from 'vitest'
import { folderKey } from '../../src/adapters/projects.js'
import { UnavailableReviewer } from '../../src/adapters/reviewers.js'
import { Drillmaster } from '../../src/app.js'
import { stagedEditKey, stagedEditOf } from '../../src/core/questions.js'
import { applyWorkflowOps, WorkflowOp } from '../../src/core/retro.js'
import { FINDINGS, OWNER_ASKS_TO_STAGE, OWNER_REFUSES_TO_STAGE, ownerAsksToStage, ownerDecides, reviewOf, seedWorkflow, stageAndApply, testPorts, WORKFLOW_3 } from '../helpers.js'

const PROJECT = '/projects/stage'
let app: Drillmaster
let ports: ReturnType<typeof testPorts>

const stage = async (args: Record<string, unknown>) => {
  if (['add', 'patch', 'remove'].includes(args.action as string) && !ownerIsSilent) await ownerAsksToStage(app, PROJECT)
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
  it('stages with no retrospective, and names none (issue #64)', async () => {
    expect(await stage({ action: 'show' })).toMatchObject({ staged: null })
    const first = await stage({ action: 'add', ...TWICE })
    expect(first).toMatchObject({ changes: [{ n: 1, change: 'run the tests twice', level: 'minor', open_items: 'go_through' }], staged_on: '3.0.0', after_version: '3.1.0', hand_in: null })
    expect(first).not.toHaveProperty('retrospectives')
    expect(first.note).toContain('/drillmaster:commit-workflow-changes hands it in')
  })

  it('is left as it is by a retrospective that runs while it is staged (issue #64)', async () => {
    const before = await stage({ action: 'show' })
    ports.reviewer.enqueue('retrospective', FINDINGS)
    await app.callTool(PROJECT, 'workflow_retrospective', {})
    expect(await stage({ action: 'show' })).toEqual(before)
  })

  it('stages each change on the ones before it, and refuses an edit that makes a later one point elsewhere', async () => {
    await stage({ action: 'add', ...LINT })
    expect(await stage({ action: 'add', ...DESCRIBE })).toMatchObject({ after_version: '4.0.0', level: 'major' })
    expect(await stage({ action: 'remove', n: 2 })).toMatch(/Change 2 \("describe the PR better"\) doesn't apply: There is no step 1\.3/)
    const lintLast = [{ op: 'add_step', stage: '1', step: { name: 'lint', instruction: 'Run the linter.', gate: 'self', rules: [], report: [] } }]
    expect(await stage({ action: 'patch', n: 2, patch: { ops: lintLast } })).toMatch(/This edit makes change 3 \("describe the PR better"\) touch other stages, steps or rules than before/)
    expect(await stage({ action: 'patch', n: 1, patch: { change: 'run the tests twice, always' } })).toMatchObject({ changes: [{ change: 'run the tests twice, always' }, { change: 'lint before the PR' }, { change: 'describe the PR better' }] })
    expect(await stage({ action: 'patch', n: 9, patch: { change: 'x' } })).toMatch(/There is no change 9: the staged change has 3/)
  })

  it('withdraws a hand-in on any edit, and numbers the next one on', async () => {
    ports.reviewer.enqueue('stage_review', reviewOf())
    expect(await stage({ action: 'hand_in' })).toMatchObject({ hand_in: { n: 1, decided: null } })
    expect(await stage({ action: 'patch', n: 3, patch: { purpose: 'Owner asked what the PR does' } })).toMatchObject({ hand_in: null, note: expect.stringContaining('Hand-in 1 is withdrawn') })
    expect((await app.state(PROJECT)).ownerWordsUndecided).toEqual({})
    ports.reviewer.enqueue('stage_review', reviewOf())
    expect(await stage({ action: 'hand_in' })).toMatchObject({ hand_in: { n: 2 } })
  })

  it('stores a patch as an amend was stored, its fields at the top level, and refuses the old amend with the new call (issue #39)', async () => {
    const patched = (await events()).findLast((event) => event.type === 'change_staged' && event.n === 3)!
    expect(patched).toMatchObject({ edit: 'amend', n: 3, purpose: 'Owner asked what the PR does' })
    expect(patched).not.toHaveProperty('patch')
    const before = (await events()).length
    expect(await stage({ action: 'amend', n: 3, purpose: 'x' })).toBe(
      'workflow_stage has no amend action now: call workflow_stage({action: "patch", n, patch: {change?, purpose?, ops?, open_items?}}), giving only what changes.',
    )
    expect(await stage({ action: 'patch', n: 3, purpose: 'x' })).toMatch(/patch takes what changes in `patch`: workflow_stage\(\{action: "patch", n, patch: \{change\?, purpose\?, ops\?, open_items\?\}\}\)/)
    expect(await stage({ action: 'patch', n: 3, patch: {} })).toMatch(/A patch changes at least one of change, purpose, ops and open_items/)
    expect((await events()).slice(before).filter((event) => event.type !== 'work_trace')).toEqual([])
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
    expect(await ownerDecides(app, PROJECT, (question) => (question.startsWith('Hand-in ') ? 'Approve' : undefined))).toMatch(/Owner approved workflow 4\.0\.0 \(hand-in 2\) in chat/)
    // An approved hand-in is applied, not handed in again: that would throw Owner's approval away (issue #64).
    expect(await stage({ action: 'hand_in' })).toMatch(/^Owner approved workflow 4\.0\.0 \(hand-in 2\): apply it \(workflow_stage apply\), as \/drillmaster:commit-workflow-changes does/)
    expect((await stage({ action: 'show' })).hand_in).toMatchObject({ n: 2, version: '4.0.0', decided: 'approved' })
    // Another machine applied a version that takes step 1.1 out: change 1 now points at the wrong step.
    const moved = applyWorkflowOps(WORKFLOW_3, [WorkflowOp.parse({ op: 'remove_step', step: '1.1' })])
    await imported({ type: 'workflow_changed', workflow: moved, reason: 'from another machine' })
    expect(await stage({ action: 'apply' })).toMatch(/The workflow changed under the staged change \(3\.0\.0 to 4\.0\.0\)/)
    expect(await stage({ action: 'show' })).toMatchObject({ workflow_moved: { from: '3.0.0', to: '4.0.0' } })
    expect(await stage({ action: 'hand_in' })).toMatch(/rebase first/)

    // Re-pointing change 1 at the step that is now 1.1 would change what it does: refused.
    expect(
      await stage({
        action: 'rebase',
        changes: [
          { n: 1, ops: [{ op: 'change_step', step: '1.1', instruction: 'Write the PR description, twice.' }] },
          { n: 2, ops: [{ op: 'add_step', stage: '1', after: '0', step: { name: 'lint', instruction: 'Run the linter.', gate: 'self', rules: [], report: [] } }] },
          { n: 3, ops: [{ op: 'change_step', step: '1.2', instruction: 'Say what the PR changes and why.' }] },
        ],
      }),
    ).toMatch(/^Not rebased: on workflow 4\.0\.0, change 1 \("run the tests twice, always"\), change 2 \("lint before the PR"\) would do something else than it did on 3\.0\.0\. A rebase only moves references\./)
    expect((await stage({ action: 'show' })).staged_on).toBe('3.0.0')
    // The way out: take them out (the last first, so none points elsewhere) and add them again on
    // the new workflow, each with Owner's yes.
    await stage({ action: 'remove', n: 3 })
    await stage({ action: 'remove', n: 2 })
    expect(await stage({ action: 'remove', n: 1 })).toMatchObject({ staged: null })
    await stage({ action: 'add', ...DESCRIBE, ops: [{ op: 'change_step', step: '1.1', instruction: 'Say what the PR changes and why.' }] })
    const lintFirst = { ...LINT, ops: [{ op: 'add_step', stage: '1', after: '0', step: { name: 'lint', instruction: 'Run the linter.', gate: 'self', rules: [], report: [] } }] }
    const rebased = await stage({ action: 'add', ...lintFirst })
    expect(rebased).toMatchObject({ staged_on: '4.0.0', hand_in: null, changes: [{ change: 'describe the PR better' }, { change: 'lint before the PR' }] })
    expect(rebased).not.toHaveProperty('workflow_moved')
    ports.reviewer.enqueue('stage_review', reviewOf())
    expect(await stage({ action: 'hand_in' })).toMatchObject({ hand_in: { n: 3 } })
    await ownerDecides(app, PROJECT, (question) => (question.startsWith('Hand-in ') ? 'Approve' : undefined))
    expect(await stage({ action: 'apply' })).toMatchObject({ hand_in: 3, workflow_version: '5.0.0', level: 'major' })
    // Kept for older machines that import it, which read it (issue #64).
    expect((await app.events(PROJECT)).findLast((event) => event.type === 'workflow_changed')).toMatchObject({ reason: '2 changes', staged: { hand_in: 3, retro_ids: [] } })
    expect((await app.state(PROJECT)).staged).toBeNull()
  })
})

describe("staging only on Owner's own words", () => {
  const says = (prompt: string) => app.hook(PROJECT, 'UserPromptSubmit', { session_id: 's1', prompt })
  const staged = async () => (await app.state(PROJECT)).staged

  it('stages nothing Owner did not ask for, and gives Agent the question to ask', async () => {
    ownerIsSilent = true
    // Owner's yes to the changes applied above is from before the workflow changed: it counts no more.
    expect(await stage({ action: 'add', ...TWICE })).toMatch(/^Not staged: Drillmaster did not find Owner asking for this change to the Drillmaster workflow.*Ask Owner: "Do you want to change the Drillmaster workflow: run the tests twice\?"/)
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
    expect(await stage({ action: 'add', ...TWICE })).toMatchObject({ changes: [{ n: 1, change: 'run the tests twice' }], decided_in_chat: [expect.stringMatching(/^Owner agreed to change the Drillmaster workflow: run the tests twice in chat/)] })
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
    onePorts.reviewer.enqueue('owner_words', { decided: [{ question: `staged_edit ${stagedEditKey(stagedEditOf(edit))}`, decision: 'accepted', event, quote }] })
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
    expect(await call(add(LINT))).toMatch(/Not staged.*Owner's "change the workflow so" was already used to stage "run the tests twice"; a yes stages one change, so Owner must name this one/)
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
    const purpose = { action: 'patch', n: 3, patch: { purpose: 'Owner saw flaky tests' } }
    readerSays(purpose, yes, 'sounds good')
    expect(await call(purpose)).toMatch(/Not staged.*a yes stages one change/)
    const purposeAgain = { ...purpose, patch: { purpose: 'Owner saw flaky tests again' } }
    readerSays(purposeAgain, yes, 'make the purpose flaky tests')
    expect(await call(purposeAgain)).toMatch(/Not staged.*not in it word for word/)
    expect(await staged()).toEqual(['lint before the PR', 'describe the PR better', 'run the tests twice'])
  })
})

describe("Agent's question waits for Owner", () => {
  const DIR = '/projects/asks'
  let asks: Drillmaster
  let asksPorts: ReturnType<typeof testPorts>
  const lastTrace = async () => ((await asksPorts.store.read(folderKey(DIR))) as any[]).findLast((event) => event.type === 'work_trace')!.id as string
  const says = async (prompt: string) => {
    await asks.hook(DIR, 'UserPromptSubmit', { session_id: 's1', prompt })
    return lastTrace()
  }
  const call = async (args: Record<string, unknown>) => {
    const result = await asks.callTool(DIR, 'workflow_stage', args)
    return result.isError ? (result.content[0] as { text: string }).text : (result.structuredContent as any)
  }
  const staged = async () => ((await asks.state(DIR)).staged?.changes ?? []).map((change) => change.change)
  const keyOf = (edit: Record<string, unknown>) => `staged_edit ${stagedEditKey(stagedEditOf(edit))}`
  const add = (change: Record<string, unknown>) => ({ action: 'add', ...change })
  /** The reader finds nothing about this edit in Owner's words (the test's reader would take Owner's last no for it). */
  const readerFindsNothing = () => asksPorts.reviewer.enqueue('owner_words', { decided: [] })

  beforeAll(async () => {
    asksPorts = testPorts()
    await seedWorkflow(asksPorts, DIR, WORKFLOW_3)
    asks = new Drillmaster(asksPorts)
  })

  it('keeps a refused edit as the question, and show gives it with what it would do', async () => {
    expect(await call(add(LINT))).toMatch(/^Not staged: Drillmaster did not find Owner asking.*It waits as your question: workflow_stage show and the viewer's process page show it/)
    expect(await call({ action: 'show' })).toMatchObject({
      staged: null,
      waiting_question: { ask: 'Do you want to change the Drillmaster workflow: lint before the PR?', edit: 'add', change: 'lint before the PR', does: ['new step 1.2 "lint"', 'moved step 1.3 "say what the pull request changes" (was step 1.2)'] },
    })
  })

  it("stages it on Owner's yes at the next workflow_stage call, and it waits no more", async () => {
    await says(OWNER_ASKS_TO_STAGE)
    expect(await call({ action: 'show' })).toMatchObject({ changes: [{ change: 'lint before the PR' }], decided_in_chat: [expect.stringMatching(/^Owner agreed to change the Drillmaster workflow: lint before the PR in chat/)] })
    expect((await call({ action: 'show' })).waiting_question).toBeUndefined()
  })

  it("ends it on Owner's no, said back", async () => {
    expect(await call(add(TWICE))).toMatch(/^Not staged/)
    await says(OWNER_REFUSES_TO_STAGE)
    expect(await call({ action: 'show' })).toMatchObject({ decided_in_chat: [expect.stringMatching(/^Owner said no to it in chat/)] })
    expect((await call({ action: 'show' })).waiting_question).toBeUndefined()
    expect(await staged()).toEqual(['lint before the PR'])
  })

  it('keeps it waiting through a hand-in; staging it then withdraws the hand-in, and says so', async () => {
    const twice = { ...TWICE, purpose: 'flaky tests slip through, Owner said' }
    readerFindsNothing()
    expect(await call(add(twice))).toMatch(/^Not staged/)
    asksPorts.reviewer.enqueue('stage_review', reviewOf())
    expect(await call({ action: 'hand_in' })).toMatchObject({ hand_in: { n: 1 }, waiting_question: { change: 'run the tests twice' } })
    await says(OWNER_ASKS_TO_STAGE)
    expect(await call({ action: 'show' })).toMatchObject({ hand_in: null, decided_in_chat: [expect.stringMatching(/It is staged\. Hand-in 1 is withdrawn/)] })
    expect(await staged()).toEqual(['lint before the PR', 'run the tests twice'])
  })

  it("reports the waiting edit Owner's yes staged, not the one Agent stages, and asks for that one", async () => {
    readerFindsNothing()
    expect(await call(add(DESCRIBE))).toMatch(/^Not staged/)
    await says(OWNER_ASKS_TO_STAGE)
    const other = { change: 'name the PR after the issue', purpose: 'p', ops: [{ op: 'change_step', step: '1.1', name: 'test it' }], open_items: 'redo' }
    expect(await call(add(other))).toMatch(/^Owner agreed to change the Drillmaster workflow: describe the PR better in chat.*It is staged\. Not staged: .*already used to stage "describe the PR better"; a yes stages one change/)
    expect(await staged()).toEqual(['lint before the PR', 'run the tests twice', 'describe the PR better'])
    expect((await call({ action: 'show' })).waiting_question).toMatchObject({ change: 'name the PR after the issue' })
  })

  it('stages the waiting edit and the one Agent stages in one call, when Owner named both', async () => {
    const other = { change: 'name the PR after the issue', purpose: 'p', ops: [{ op: 'change_step', step: '1.1', name: 'test it' }], open_items: 'redo' }
    const ask = (await asks.state(DIR)).stageAsk!
    const third = { change: 'number the PR', purpose: 'p', ops: [{ op: 'change_step', step: '1.2', name: 'lint it' }], open_items: 'redo' }
    const line = await says('name the PR after the issue, and number the PR')
    asksPorts.reviewer.enqueue('owner_words', {
      decided: [
        { question: `staged_edit ${ask.key}`, decision: 'accepted', event: line, quote: 'name the PR after the issue' },
        { question: keyOf(add(third)), decision: 'accepted', event: line, quote: 'number the PR' },
      ],
    })
    asksPorts.reviewer.enqueue('owner_words', { decided: [{ question: keyOf(add(third)), decision: 'accepted', event: line, quote: 'number the PR' }] })
    const both = await call(add(third))
    expect(both.decided_in_chat).toEqual([expect.stringMatching(/name the PR after the issue in chat/), expect.stringMatching(/number the PR in chat/)])
    expect(await staged()).toEqual(['lint before the PR', 'run the tests twice', 'describe the PR better', other.change, 'number the PR'])
  })

  it("names what a patch changes, shows its operations whole, and refuses operations too long to show", async () => {
    const ops = [{ op: 'change_step', step: '1.1', instruction: `Run npm test twice. ${'x'.repeat(9_000)}` }]
    expect(await call({ action: 'patch', n: 2, patch: { ops } })).toMatch(/Ask Owner: "Do you want to change the staged change "run the tests twice": its workflow operations, to the ones below\?"/)
    expect((await asks.state(DIR)).stageAsk!.staging.ops).toEqual(ops)
    const tooLong = [{ op: 'change_step', step: '1.1', instruction: 'x'.repeat(10_001) }]
    expect(await call({ action: 'patch', n: 2, patch: { ops: tooLong } })).toMatch(/longer than 10000 characters.*Split it/)
    await says('yes, those operations')
    // The waiting question names the call as Agent makes it now.
    expect(await call({ action: 'show' })).toMatchObject({ waiting_question: { edit: 'patch', n: 2, patch: { ops } } })
    const shown = asksPorts.reviewer.requests.findLast((request) => request.kind === 'owner_words')!.prompt
    expect(shown).toContain('## Its workflow operations, whole')
    expect(shown).toContain('x'.repeat(9_000))
  })
})

describe('staging with the reviewer off', () => {
  it('refuses, saying the reviewer is off and how to turn it on, and keeps the question', async () => {
    const DIR = '/projects/no-reviewer'
    const off = testPorts()
    await seedWorkflow(off, DIR, WORKFLOW_3)
    const app = new Drillmaster({ ...off, reviewer: new UnavailableReviewer() })
    await app.hook(DIR, 'UserPromptSubmit', { session_id: 's1', prompt: OWNER_ASKS_TO_STAGE })
    const refused = await app.callTool(DIR, 'workflow_stage', { action: 'add', ...LINT })
    expect((refused.content[0] as { text: string }).text).toMatch(
      /^Not staged: Drillmaster could not read Owner's words: No reviewer is configured.*Drillmaster's reviewer is off \(DRILLMASTER_REVIEWER\); turn it on with DRILLMASTER_REVIEWER=claude, or in a sandbox start it with --reviewer claude\. This is not Owner's answer\./,
    )
    expect((await app.state(DIR)).stageAsk).toMatchObject({ staging: { change: 'lint before the PR' } })
    expect((await app.state(DIR)).ownerWordsJudged).toEqual({})
  })
})

describe('every action with an edit Owner did not ask for waiting', () => {
  it('stages nothing, at any action, on the yes an earlier edit used, or on words about git', async () => {
    const DIR = '/projects/every-action'
    const ports = testPorts()
    await seedWorkflow(ports, DIR, WORKFLOW_3)
    const app = new Drillmaster(ports)
    const call = async (args: Record<string, unknown>) => app.callTool(DIR, 'workflow_stage', args)
    const changeStaged = async () => ((await ports.store.read(folderKey(DIR))) as any[]).filter((event) => event.type === 'change_staged').length
    await app.hook(DIR, 'UserPromptSubmit', { session_id: 's1', prompt: OWNER_ASKS_TO_STAGE })
    expect((await call({ action: 'add', ...LINT })).isError).toBeFalsy()
    await app.hook(DIR, 'UserPromptSubmit', { session_id: 's1', prompt: 'stage my changes and commit them' })
    expect(((await call({ action: 'add', ...TWICE })).content[0] as { text: string }).text).toMatch(/^Not staged/)
    const before = await changeStaged()
    for (const args of [{ action: 'show' }, { action: 'add', ...DESCRIBE }, { action: 'patch', n: 1, patch: { purpose: 'changed' } }, { action: 'remove', n: 1 }, { action: 'rebase' }, { action: 'hand_in' }, { action: 'apply' }, { action: 'drop' }]) {
      await call(args)
      expect([args.action, await changeStaged()]).toEqual([args.action, before])
      expect((await app.state(DIR)).staged!.changes.map((change) => change.change)).toEqual(['lint before the PR'])
      expect((await app.state(DIR)).stageAsk).not.toBeNull()
    }
  })
})

describe('staging with the reviewer failing', () => {
  it('refuses with its error, says it is not Owner\'s answer, and leaves the words unread', async () => {
    const DIR = '/projects/failing-reviewer'
    const ports = testPorts()
    await seedWorkflow(ports, DIR, WORKFLOW_3)
    const app = new Drillmaster({ ...ports, reviewer: { review: async () => { throw new Error('the reviewer timed out') } } })
    await app.hook(DIR, 'UserPromptSubmit', { session_id: 's1', prompt: OWNER_ASKS_TO_STAGE })
    const refused = await app.callTool(DIR, 'workflow_stage', { action: 'add', ...LINT })
    expect((refused.content[0] as { text: string }).text).toMatch(/^Not staged: Drillmaster could not read Owner's words: the reviewer timed out\. This is not Owner's answer\./)
    expect((await app.state(DIR)).staged).toBeNull()
    expect((await app.state(DIR)).ownerWordsJudged).toEqual({})
  })
})

describe("a project's own key pattern, staged and applied (issue #39)", () => {
  it('is a patch with no experiment, shown by workflow_get from then on', async () => {
    const DIR = '/projects/key-pattern'
    const ports = testPorts()
    await seedWorkflow(ports, DIR, WORKFLOW_3)
    const app = new Drillmaster(ports)
    const applied = await stageAndApply(app, ports.reviewer, DIR, [{ change: 'keys are Linear keys', ops: [{ op: 'set_key_pattern', pattern: 'KEE-\\d+' }] }])
    expect(applied.structuredContent).toMatchObject({ workflow_version: '3.0.1', level: 'patch', experiment: null })
    expect((await app.callTool(DIR, 'workflow_get', {})).structuredContent).toMatchObject({ kind: 'overview', version: '3.0.1', key_pattern: 'KEE-\\d+' })
  })
})
