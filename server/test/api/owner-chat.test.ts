import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { ScriptedReviewer } from '../../src/adapters/reviewers.js'
import { Drillmaster } from '../../src/app.js'
import { listen, type RunningServer } from '../../src/daemon/http.js'
import { folderKey } from '../../src/adapters/projects.js'
import { OWNER_WORDS_REVIEW_KIND } from '../../src/core/review.js'
import type { WorkflowDocument } from '../../src/core/workflow.js'
import type { ReviewRequest } from '../../src/ports.js'
import { seedWorkflow, testPorts, WORKFLOW_3, workToolCall } from '../helpers.js'

/** Refine (options, then Owner approves the spec), then build (docs Owner may skip, then Owner ships). */
const WORKFLOW: WorkflowDocument = {
  ...WORKFLOW_3,
  version: '1.0.0',
  stages: [
    {
      n: 1,
      guid: 'g-refine',
      name: 'refine',
      purpose: 'Owner knows what is built',
      steps: [
        { n: 1, guid: 'g-11', name: 'lay out options', instruction: 'Show Owner the options.', gate: 'self', rules: [], report: [] },
        { n: 2, guid: 'g-12', name: 'spec approved', instruction: 'Owner approves the spec.', gate: 'owner', rules: [], report: ['the spec'] },
      ],
    },
    {
      n: 2,
      guid: 'g-build',
      name: 'build',
      purpose: 'the change works',
      steps: [
        { n: 1, guid: 'g-21', name: 'write docs', instruction: 'Document it.', gate: 'self', rules: [], report: [], skippable: 'owner' },
        { n: 2, guid: 'g-22', name: 'ship', instruction: 'Owner ships it.', gate: 'owner', rules: [], report: ['the PR'] },
      ],
    },
  ],
  labels: [],
} as WorkflowDocument

/**
 * Drillmaster's reading of Owner's words, as a judge would: a question is decided by the first rule
 * whose key matches it and whose phrase is in one of Owner's words (accepted, unless the rule
 * rejects, or leaves it undecided with a reason). `fail` makes the reading fail.
 */
const accepting: { key: RegExp; phrase: string; value?: string; decision?: 'rejected'; undecided?: string }[] = []
let fail = false
function judgeOwnerWords(prompt: string) {
  if (fail) throw new Error('the judge is down')
  const sections = prompt.split(/^## Question /m).slice(1)
  const undecided: { question: string; why: string }[] = []
  const decided = sections.flatMap((section) => {
    const key = section.split('\n')[0]!
    const lines = [...section.matchAll(/^- (\S+) \S+ Owner: (.*)$/gm)]
    for (const rule of accepting.filter((candidate) => candidate.key.test(key))) {
      const words = lines.find((line) => (JSON.parse(line[2]!) as string).includes(rule.phrase))
      if (words && rule.undecided) {
        undecided.push({ question: key, why: rule.undecided })
        return []
      }
      if (words) return [{ question: key, decision: rule.decision ?? 'accepted', event: words[1], quote: rule.phrase, ...(rule.value ? { value: rule.value } : {}), why: 'Owner said so.' }]
    }
    return []
  })
  return { decided, undecided }
}

let app: Drillmaster
let server: RunningServer
let scripted: ScriptedReviewer
const PROJECT = '/projects/owner-chat'
const SESSION = 'chat-session'

const post = async (route: string, body: unknown) => {
  const res = await fetch(`${server.url}${route}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  return (await res.json()) as any
}
const tool = async (name: string, args: Record<string, unknown>) => {
  const body = await post('/tools/call', { project: PROJECT, ...workToolCall(name, args) })
  return { value: body.isError ? body.content[0].text : body.structuredContent, text: body.content[0].text as string }
}
const hook = (event: string, payload: Record<string, unknown>) => post(`/hooks/${event}`, { project: PROJECT, payload: { session_id: SESSION, ...payload } })
const ownerSays = (prompt: string) => hook('UserPromptSubmit', { prompt })
const ownerWordsReadings = () => scripted.requests.filter((request) => request.kind === OWNER_WORDS_REVIEW_KIND)
const events = async () => (await ports.store.read(folderKey(PROJECT))) as any[]

let ports: ReturnType<typeof testPorts>
beforeAll(async () => {
  ports = testPorts()
  scripted = ports.reviewer
  const review = scripted.review.bind(scripted)
  scripted.review = async (request: ReviewRequest) => {
    if (request.kind !== OWNER_WORDS_REVIEW_KIND) return review(request)
    scripted.requests.push(request)
    return { answer: judgeOwnerWords(request.prompt) }
  }
  await seedWorkflow(ports, PROJECT, WORKFLOW)
  app = new Drillmaster(ports)
  server = await listen(app)
})
afterAll(() => server.close())

describe("Owner's acceptance in Owner's own words", () => {
  let token: string
  const gate = (step: string, text = 'done') => tool('work_item_gate', { token, step, text, ...(step === '1.1' || step === '2.1' ? { self_check_report: [] } : {}) })

  it('asks Owner for no input: what Owner says at a step decides nothing on its own', async () => {
    await hook('SessionStart', { source: 'startup' })
    const started = await tool('work_item_report', { action: 'start', key: '#9', title: 'the work item under test' })
    token = started.value.agent_token
    await hook('PostToolUse', { tool_name: 'mcp__x__work_item_start', tool_input: { issue: '#9' }, tool_response: { work_item_id: started.value.work_item_id } })
    await ownerSays('worth a lot: a customer is waiting')

    const passed = await gate('1.1')
    expect(passed.value).toMatchObject({ verdict: 'accepted' })
    expect(passed.value).not.toHaveProperty('decided_in_chat')
    expect(passed.value.waiting_for_owner).toBeUndefined()
    expect((await events()).filter((event) => event.type === 'input_set' || event.type === 'labels_reported')).toEqual([])
  })

  it("passes the Owner gate when Owner chose the option at the gate's step, with no question to Owner", async () => {
    const ownQuestion = { question: 'Which spec?', header: 'Spec', options: [{ label: 'A', description: 'CSV' }, { label: 'B', description: 'JSON' }], multiSelect: false }
    await hook('PreToolUse', { tool_name: 'AskUserQuestion', tool_use_id: 'own_1', tool_input: { questions: [ownQuestion] } })
    await hook('PostToolUse', { tool_name: 'AskUserQuestion', tool_use_id: 'own_1', tool_input: { questions: [ownQuestion] }, tool_response: { answers: { 'Which spec?': 'A' }, annotations: {} } })
    accepting.push({ key: /^owner_gate \S+ 1\.2$/, phrase: 'Owner answered "A"' })

    const handedIn = await gate('1.2', 'spec A: CSV export')
    expect(handedIn.value).toMatchObject({
      verdict: 'accepted',
      by: 'owner',
      via: 'chat',
      next: { stage: 2, step: 1 },
      decided_in_chat: [expect.stringMatching(/^Owner approved the Owner gate of step 1\.2 in chat .*Next: step 2\.1/)],
    })
    expect(handedIn.value.waiting_for_owner).toBeUndefined()
    expect(handedIn.text).not.toContain('pending')
    const reading = ownerWordsReadings().at(-1)!.prompt
    expect(reading).toContain('spec A: CSV export')
    expect(reading).not.toContain('a customer is waiting')
    // The reading is a reviewer call on the work item whose gate it read Owner's words for (issue #69).
    expect((await events()).findLast((event) => event.type === 'reviewer_used' && event.kind === 'owner_words')).toMatchObject({ work_item_ids: ['wi_1'], failed: false })
    expect((await events()).find((event) => event.type === 'gate_verdict' && event.stage === 1 && event.step === 2)).toMatchObject({
      accepted: true,
      by: 'owner',
      via: 'chat',
      owner_words: expect.any(String),
      why: expect.stringMatching(/^Owner accepted in chat: "Owner answered "A""$/),
    })
    expect((await tool('work_item_status', { token })).value).toMatchObject({ stage: 2, step: 1, pending_gate: null })
  })

  it("keeps the skip waiting while Owner's words decide nothing, and reads them again only once Owner said something new", async () => {
    const asked = await tool('work_item_skip', { token, step: '2.1', why: 'nothing user-facing changed' })
    expect(asked.value.waiting_for_owner).toEqual([expect.objectContaining({ header: 'Skip step', decides_on: expect.stringContaining('nothing user-facing changed') })])
    expect(asked.text).toContain("**Waiting for Owner's decision.**")
    const readings = ownerWordsReadings().length
    expect(readings).toBeGreaterThan(0)

    await ownerSays('no, write the docs')
    expect((await tool('work_item_status', { token })).value).toMatchObject({ pending_skip: { stage: 2, step: 1 }, waiting_for_owner: expect.anything() })
    expect(ownerWordsReadings()).toHaveLength(readings + 1)
    await tool('work_item_status', { token })
    expect(ownerWordsReadings()).toHaveLength(readings + 1)

    await ownerSays('ok, fine, skip the docs')
    accepting.push({ key: /^step_skip /, phrase: 'skip the docs' })
    const status = (await tool('work_item_status', { token })).value
    expect(status.decided_in_chat).toEqual([expect.stringMatching(/^Owner approved skipping step 2\.1 in chat \("skip the docs"\)\./)])
    expect(status).toMatchObject({ stage: 2, step: 2, pending_skip: null })
  })

  it("reads Owner's words with what Agent said; asks Owner when the reading fails, and decides once it reads again", async () => {
    await hook('Stop', { last_assistant_message: 'The export is done. Shall I ship it?' })
    await ownerSays('ship it')
    fail = true
    const handedIn = await gate('2.2', 'PR #41')
    fail = false
    expect(ownerWordsReadings().at(-1)!.prompt).toMatch(/Agent: "The export is done\. Shall I ship it\?"\n- \S+ \S+ Owner: "ship it"/)
    expect(handedIn.value.waiting_for_owner).toEqual([expect.objectContaining({ header: 'Owner gate' })])
    expect((await events()).filter((event) => event.type === 'owner_words_judged').at(-1)).toMatchObject({ error: 'the judge is down' })
    const readings = ownerWordsReadings().length
    await tool('work_item_status', { token })
    expect(ownerWordsReadings()).toHaveLength(readings + 1)

    await ownerSays('ship it, and tag the release too')
    accepting.unshift({ key: /^owner_gate .* 2\.2$/, phrase: 'ship it, and tag the release too' })
    const status = (await tool('work_item_status', { token })).value
    expect(status.decided_in_chat).toEqual([expect.stringMatching(/^Owner approved the Owner gate of step 2\.2 in chat \("ship it, and tag the release too"\)\./)])
  })
})

describe("Owner's rejection in Owner's own words", () => {
  it('sends the Owner gate back when Owner said no in chat, and the revised hand-in passes on yes', async () => {
    const started = await tool('work_item_report', { action: 'start', key: '#10', title: 'the work item under test' })
    const token = started.value.agent_token
    await hook('PostToolUse', { tool_name: 'mcp__x__work_item_start', tool_input: { issue: '#10' }, tool_response: { work_item_id: started.value.work_item_id } })
    await ownerSays('low value, nice to have')
    accepting.unshift({ key: /^owner_input /, phrase: 'nice to have', value: 'low' })
    expect((await tool('work_item_gate', { token, step: '1.1', text: 'options laid out', self_check_report: [] })).value).toMatchObject({ verdict: 'accepted' })

    expect((await tool('work_item_gate', { token, step: '1.2', text: 'spec: the path, then the count' })).value).toMatchObject({ verdict: 'pending' })
    await hook('Stop', { last_assistant_message: 'Do you approve the spec: the path, then the count?' })
    await ownerSays('no, also print the file path on the count line')
    accepting.unshift({ key: /^owner_gate .* 1\.2$/, phrase: 'also print the file path', decision: 'rejected' })
    const rejected = (await tool('work_item_status', { token })).value
    expect(rejected.decided_in_chat).toEqual([expect.stringMatching(/^Owner rejected the Owner gate of step 1\.2 in chat: "also print the file path"\. Do what Owner asks, and hand the gate in again\.$/)])
    expect(rejected).toMatchObject({ stage: 1, step: 2, pending_gate: null })
    expect((await events()).findLast((event) => event.type === 'gate_verdict')).toMatchObject({ accepted: false, by: 'owner', via: 'chat', why: 'Owner rejected in chat: "also print the file path"' })

    expect((await tool('work_item_gate', { token, step: '1.2', text: 'spec: one line, the count and the path' })).value).toMatchObject({ verdict: 'pending' })
    await hook('Stop', { last_assistant_message: 'Revised: one line with the count and the path. Approve?' })
    await ownerSays('yes, approved')
    accepting.unshift({ key: /^owner_gate .* 1\.2$/, phrase: 'yes, approved' })
    expect((await tool('work_item_status', { token })).value).toMatchObject({ stage: 2, step: 1, pending_gate: null })
  })

  it('takes a no Owner said before the hand-in as about an earlier version, so the revised hand-in waits for Owner', async () => {
    const started = await tool('work_item_report', { action: 'start', key: '#11', title: 'the work item under test' })
    const token = started.value.agent_token
    await hook('PostToolUse', { tool_name: 'mcp__x__work_item_start', tool_input: { issue: '#11' }, tool_response: { work_item_id: started.value.work_item_id } })
    await ownerSays('low value, nice to have')
    accepting.unshift({ key: /^owner_input /, phrase: 'nice to have', value: 'low' })
    expect((await tool('work_item_gate', { token, step: '1.1', text: 'options laid out', self_check_report: [] })).value).toMatchObject({ verdict: 'accepted' })

    await hook('Stop', { last_assistant_message: 'Draft spec: the path, then the count. Good?' })
    await ownerSays('no, put them on one line')
    accepting.unshift({ key: /^owner_gate .* 1\.2$/, phrase: 'put them on one line', decision: 'rejected' })
    const handedIn = (await tool('work_item_gate', { token, step: '1.2', text: 'spec: one line, the path and the count' })).value
    expect(handedIn).toMatchObject({ verdict: 'pending' })
    expect(handedIn.waiting_for_owner).toEqual([expect.objectContaining({ header: 'Owner gate' })])
    expect((await events()).filter((event) => event.type === 'gate_verdict' && event.by === 'owner' && event.work_item_id === started.value.work_item_id)).toEqual([])
  })

  it("says why a question still waits when it read Owner's words and did not decide, until it decides", async () => {
    const started = await tool('work_item_report', { action: 'start', key: '#12', title: 'the work item under test' })
    const token = started.value.agent_token
    await hook('PostToolUse', { tool_name: 'mcp__x__work_item_start', tool_input: { issue: '#12' }, tool_response: { work_item_id: started.value.work_item_id } })
    await ownerSays('low value, nice to have')
    accepting.unshift({ key: /^owner_input /, phrase: 'nice to have', value: 'low' })
    expect((await tool('work_item_gate', { token, step: '1.1', text: 'options laid out', self_check_report: [] })).value).toMatchObject({ verdict: 'accepted' })
    expect((await tool('work_item_gate', { token, step: '1.2', text: 'spec: one line' })).value).toMatchObject({ verdict: 'pending' })

    const why = 'The report says one line, but what Agent showed Owner says two.'
    await ownerSays('yes then')
    accepting.unshift({ key: /^owner_gate .* 1\.2$/, phrase: 'yes then', undecided: why })
    const waiting = await tool('work_item_status', { token })
    expect(waiting.value.waiting_for_owner).toEqual([expect.objectContaining({ header: 'Owner gate', still_waiting_because: why })])
    const reported = await tool('work_item_report', { token, kind: 'assumption', step: '1.2', text: 'the spec stays one line' })
    expect(reported.text).toContain(`Drillmaster read Owner's latest words and did not decide it: ${why}`)
    expect((await events()).findLast((event) => event.type === 'owner_words_judged')).toMatchObject({ judged: [expect.objectContaining({ undecided_why: why })] })

    await ownerSays('yes, I approve the one-line spec')
    accepting.unshift({ key: /^owner_gate .* 1\.2$/, phrase: 'I approve the one-line spec' })
    expect((await tool('work_item_status', { token })).value).toMatchObject({ stage: 2, step: 1, pending_gate: null })
    expect((await app.state(PROJECT)).ownerWordsUndecided).toEqual({})
  })
})

describe('a skip Owner asked for before its step, naming it in full (issue #15)', () => {
  /** A work item at step 2.1 "write docs", the step Owner decides to skip; `atOneOne` is what happens at step 1.1. */
  async function atWriteDocs(issue: string, atOneOne: () => Promise<unknown>) {
    accepting.push({ key: /^owner_input /, phrase: 'nice to have', value: 'low' }, { key: /^owner_gate .* 1\.2$/, phrase: 'yes, approved' })
    const started = await tool('work_item_report', { action: 'start', key: issue })
    const token = started.value.agent_token as string
    await hook('PostToolUse', { tool_name: 'mcp__x__work_item_start', tool_input: { key: issue }, tool_response: { work_item_id: started.value.work_item_id } })
    await ownerSays('low value, nice to have')
    await atOneOne()
    expect((await tool('work_item_gate', { token, step: '1.1', text: 'options laid out', self_check_report: [] })).value).toMatchObject({ verdict: 'accepted' })
    expect((await tool('work_item_gate', { token, step: '1.2', text: 'spec: one line' })).value).toMatchObject({ verdict: 'pending' })
    await ownerSays('yes, approved')
    expect((await tool('work_item_status', { token })).value).toMatchObject({ stage: 2, step: 1, pending_gate: null })
    return token
  }
  const skipDocs = (token: string) => tool('work_item_skip', { token, step: '2.1', why: 'nothing user-facing changed' })

  it('passes the skip as Owner\'s decision in chat when Owner said at 1.1 to skip step 2.1 "write docs", without asking Owner', async () => {
    accepting.unshift({ key: /^step_skip /, phrase: 'skip step 2.1 write docs' })
    const token = await atWriteDocs('#20', () => ownerSays('and skip step 2.1 write docs, nobody reads them'))
    const skipped = await skipDocs(token)
    expect(skipped.value).toMatchObject({ skip: 'accepted', by: 'owner', via: 'chat', decided_in_chat: [expect.stringMatching(/^Owner approved skipping step 2\.1 in chat \("skip step 2\.1 write docs"\)\./)] })
    expect(skipped.value.waiting_for_owner).toBeUndefined()
    expect(ownerWordsReadings().at(-1)!.prompt).toContain('(said in advance, at step 1.1, before the work item reached this step)')
    expect((await tool('work_item_status', { token })).value).toMatchObject({ stage: 2, step: 2, pending_skip: null })
  })

  it('also counts it without the word "step": "skip 2.1 write docs"', async () => {
    accepting.unshift({ key: /^step_skip /, phrase: 'skip 2.1 write docs' })
    const token = await atWriteDocs('#21', () => ownerSays('skip 2.1 write docs'))
    expect((await skipDocs(token)).value).toMatchObject({ skip: 'accepted', by: 'owner', via: 'chat' })
  })

  for (const [issue, words] of [
    ['#22', 'skip 2.1 later'],
    ['#23', 'skip the write docs step later'],
  ] as const) {
    it(`asks Owner, saying why, when Owner said "${words}" before the step, and decides on Owner's words at the step`, async () => {
      accepting.unshift({ key: /^step_skip /, phrase: words })
      const token = await atWriteDocs(issue, () => ownerSays(words))
      const asked = await skipDocs(token)
      expect(asked.value).toMatchObject({ skip: 'pending', waiting_for_owner: [expect.objectContaining({ header: 'Skip step', still_waiting_because: expect.stringMatching(/before step 2\.1 began .* don't name step 2\.1 "write docs" in full/) })] })

      accepting.unshift({ key: /^step_skip /, phrase: 'go ahead, skip it' })
      await ownerSays('go ahead, skip it')
      expect((await tool('work_item_status', { token })).value).toMatchObject({ stage: 2, step: 2, pending_skip: null })
    })
  }

  it("doesn't count Owner's yes to Agent's question that named the step: only Owner's own words name it", async () => {
    const question = { question: 'Skip step 2.1 write docs later?', header: 'Docs', options: [{ label: 'Yes', description: 'skip it' }, { label: 'No', description: 'write them' }], multiSelect: false }
    accepting.unshift({ key: /^step_skip /, phrase: 'Skip step 2.1 write docs later?' })
    const token = await atWriteDocs('#24', async () => {
      await hook('PreToolUse', { tool_name: 'AskUserQuestion', tool_use_id: 'adv_1', tool_input: { questions: [question] } })
      await hook('PostToolUse', { tool_name: 'AskUserQuestion', tool_use_id: 'adv_1', tool_input: { questions: [question] }, tool_response: { answers: { [question.question]: 'Yes' }, annotations: {} } })
    })
    expect((await skipDocs(token)).value).toMatchObject({ skip: 'pending', waiting_for_owner: [expect.objectContaining({ still_waiting_because: expect.stringMatching(/don't name step 2\.1 "write docs" in full/) })] })
  })

  it('never refuses a skip on words from before its step: Owner is asked at the step', async () => {
    accepting.unshift({ key: /^step_skip /, phrase: "don't skip step 2.1 write docs", decision: 'rejected' })
    const token = await atWriteDocs('#25', () => ownerSays("don't skip step 2.1 write docs"))
    expect((await skipDocs(token)).value).toMatchObject({ skip: 'pending', waiting_for_owner: [expect.objectContaining({ still_waiting_because: expect.stringMatching(/only count to skip it/) })] })
    expect((await tool('work_item_status', { token })).value).toMatchObject({ stage: 2, step: 1, pending_skip: { stage: 2, step: 1 } })
  })

  it("doesn't count a skip said before Owner refused that skip", async () => {
    // The first reading leaves the skip undecided; then Owner refuses it at the step.
    const unclear = { key: /^step_skip /, phrase: 'skip step 2.1 write docs', undecided: 'Owner said it long ago.' }
    accepting.unshift(unclear)
    const token = await atWriteDocs('#26', () => ownerSays('skip step 2.1 write docs'))
    expect((await skipDocs(token)).value).toMatchObject({ skip: 'pending' })
    accepting.splice(accepting.indexOf(unclear), 1)
    const refusal = { key: /^step_skip /, phrase: 'no, write the docs after all', decision: 'rejected' as const }
    accepting.unshift(refusal)
    await ownerSays('no, write the docs after all')
    expect((await tool('work_item_status', { token })).value.decided_in_chat).toEqual([expect.stringMatching(/^Owner rejected skipping step 2\.1 in chat/)])
    accepting.splice(accepting.indexOf(refusal), 1)

    // Asked again, the skip reads only words since Owner refused it: the earlier "skip step 2.1 write docs" no longer counts.
    accepting.unshift({ key: /^step_skip /, phrase: 'skip step 2.1 write docs' })
    const again = await skipDocs(token)
    expect(again.value).toMatchObject({ skip: 'pending', waiting_for_owner: [expect.objectContaining({ header: 'Skip step' })] })
  })

  it("doesn't pass an Owner gate on words from before its step", async () => {
    accepting.unshift({ key: /^owner_gate .* 2\.2$/, phrase: 'ship it when you get there' })
    const token = await atWriteDocs('#27', () => ownerSays('ship it when you get there'))
    await tool('work_item_gate', { token, step: '2.1', text: 'docs written', self_check_report: [] })
    expect((await tool('work_item_gate', { token, step: '2.2', text: 'PR #50' })).value).toMatchObject({ verdict: 'pending', waiting_for_owner: [expect.objectContaining({ header: 'Owner gate' })] })
  })
})

describe("Owner's approval of a hand-in of the staged change", () => {
  const LINT = { op: 'add_policy', name: 'lint', rules: [{ id: '1.1', rule: 'lint is clean', verified_by: 'the lint output' }] }

  it("applies a hand-in only once Owner's yes names it, in any session", async () => {
    accepting.unshift({ key: /^staged_edit /, phrase: 'add a lint policy to the workflow' })
    await ownerSays('add a lint policy to the workflow')
    await tool('workflow_stage', { action: 'add', change: 'add a lint policy', purpose: 'Owner fixed lint', ops: [LINT], open_items: 'go_through' })
    scripted.enqueue('stage_review', { review: 'Nothing to add.', experiment: { measure: 'gate_rejections_per_item', purpose: 'fewer fixes' } })
    expect((await tool('workflow_stage', { action: 'hand_in' })).value).toMatchObject({ hand_in: { n: 1 } })

    accepting.unshift({ key: /^staged_change /, phrase: 'yes, apply it' })
    await ownerSays('yes, apply it')
    const unnamed = await tool('workflow_stage', { action: 'apply' })
    expect(unnamed.value).toMatch(/has not approved workflow 1\.1\.0 \(hand-in 1\).*did not name workflow 1\.1\.0 \(or hand-in 1\)/)

    accepting.unshift({ key: /^staged_change /, phrase: 'yes to hand-in 1.' })
    await post('/hooks/UserPromptSubmit', { project: PROJECT, payload: { session_id: 'another-session', prompt: 'yes to hand-in 1.' } })
    const applied = (await tool('workflow_stage', { action: 'apply' })).value
    // Naming the hand-in's number still counts, next to its workflow version (issue #64).
    expect(applied).toMatchObject({ decided_in_chat: [expect.stringMatching(/^Owner approved workflow 1\.1\.0 \(hand-in 1\) in chat \("yes to hand-in 1\."\)/)], hand_in: 1, workflow_version: '1.1.0' })
    expect((await events()).find((event) => event.type === 'stage_decided')).toMatchObject({ approved: true, via: 'chat', quote: 'yes to hand-in 1.', owner_words: expect.any(String) })
    expect((await events()).findLast((event) => event.type === 'workflow_changed')).toMatchObject({ staged: { hand_in: 1 } })
  })

  it("applies a hand-in Owner approved in Agent's own question by its workflow version, and keeps an approval it hasn't applied yet (issue #64)", async () => {
    const STYLE = { op: 'add_policy', name: 'style', rules: [{ id: '1.1', rule: 'names follow the style guide', verified_by: 'the review' }] }
    const ask = async (id: string, question: string, answer: string) => {
      const questions = [{ question, header: 'Workflow', options: [{ label: answer, description: '' }, { label: 'Send it back', description: '' }], multiSelect: false }]
      await hook('PreToolUse', { tool_name: 'AskUserQuestion', tool_use_id: id, tool_input: { questions } })
      await hook('PostToolUse', { tool_name: 'AskUserQuestion', tool_use_id: id, tool_input: { questions }, tool_response: { answers: { [question]: answer }, annotations: {} } })
    }
    accepting.unshift({ key: /^staged_edit /, phrase: 'add a style policy to the workflow' })
    await ownerSays('add a style policy to the workflow')
    await tool('workflow_stage', { action: 'add', change: 'add a style policy', purpose: 'Owner fixed names', ops: [STYLE], open_items: 'go_through' })
    scripted.enqueue('stage_review', { review: 'Nothing to add.', experiment: { measure: 'gate_rejections_per_item', purpose: 'fewer fixes' } })
    const handedIn = (await tool('workflow_stage', { action: 'hand_in' })).value
    const version: string = handedIn.hand_in.version
    expect(version).toMatch(/^\d+\.\d+\.\d+$/)

    // "Send it back" in Agent's question declines the hand-in, at the next show.
    accepting.unshift({ key: /^staged_change /, phrase: 'Send it back', decision: 'rejected' })
    await ask('ask_back', `Approve workflow ${version} (hand-in ${handedIn.hand_in.n})?`, 'Send it back')
    expect((await tool('workflow_stage', { action: 'show' })).value.hand_in).toMatchObject({ decided: 'declined' })

    // Handed in again, Owner picks the option that names the workflow version only.
    scripted.enqueue('stage_review', { review: 'Nothing to add.', experiment: { measure: 'gate_rejections_per_item', purpose: 'fewer fixes' } })
    const again = (await tool('workflow_stage', { action: 'hand_in' })).value.hand_in
    accepting.unshift({ key: /^staged_change /, phrase: `Approve workflow ${version}` })
    await ask('ask_yes', `Hand-in ${again.n}: which do you choose?`, `Approve workflow ${version}`)
    expect((await tool('workflow_stage', { action: 'show' })).value.hand_in).toMatchObject({ n: again.n, version, decided: 'approved' })
    // Not applied yet (a session ended): it is applied, not handed in again, and nothing asks Owner twice.
    expect((await tool('workflow_stage', { action: 'hand_in' })).value).toMatch(new RegExp(`^Owner approved workflow ${version.replace(/\./g, '\\.')} \\(hand-in ${again.n}\\): apply it`))
    expect((await tool('workflow_stage', { action: 'apply' })).value).toMatchObject({ hand_in: again.n, workflow_version: version })
  })

  it("drops the staged change only when Owner said so since its last edit", async () => {
    await ownerSays('drop the staged change')
    accepting.unshift({ key: /^staged_edit /, phrase: 'the workflow needs a format rule' })
    await ownerSays('the workflow needs a format rule')
    await tool('workflow_stage', { action: 'add', change: 'a format rule', purpose: 'p', ops: [{ op: 'add_policy', name: 'format', rules: [] }], open_items: 'redo' })
    accepting.unshift({ key: /^staged_drop /, phrase: 'drop the staged change' })
    expect((await tool('workflow_stage', { action: 'drop' })).value).toMatch(/did not find Owner saying to drop the staged change since its last edit/)
    await ownerSays('ok, drop the staged change after all')
    expect((await tool('workflow_stage', { action: 'drop' })).value).toMatchObject({ dropped: true })
    expect((await app.state(PROJECT)).staged).toBeNull()
  })
})
