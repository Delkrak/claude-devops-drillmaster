import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { UnavailableReviewer, type ScriptedReviewer } from '../../src/adapters/reviewers.js'
import { Drillmaster } from '../../src/app.js'
import { listen, type RunningServer } from '../../src/daemon/http.js'
import { folderKey } from '../../src/adapters/projects.js'
import { foldState } from '../../src/core/state.js'
import { POST_MORTEM_REVIEW_KIND } from '../../src/core/retro.js'
import { OWNER_WORDS_REVIEW_KIND } from '../../src/core/review.js'
import type { WorkflowDocument } from '../../src/core/workflow.js'
import type { ReviewRequest } from '../../src/ports.js'
import { EMPTY_POST_MORTEM, seedWorkflow, testPorts, WORKFLOW_3, workToolCall } from '../helpers.js'

/** Build (two self gates), then an Owner gate; one judged measure, so a post mortem could judge it. */
const WORKFLOW: WorkflowDocument = {
  ...WORKFLOW_3,
  // Rule-free steps: a self gate passes without a review.
  stages: WORKFLOW_3.stages.map((stage) => ({ ...stage, steps: stage.steps.map((step) => ({ ...step, rules: [] })) })),
  measures: [{ name: 'owner corrections', short: 'OC', color: 'rose', definition: 'Owner corrects the work', show: true }],
}

/**
 * Drillmaster's reading of Owner's words: an `item_abandon` question is accepted on the first of
 * Owner's lines that holds the phrase, unless the rule rejects it or leaves it undecided.
 */
let rules: { key: RegExp; phrase: string; decision?: 'rejected'; undecided?: string }[] = []
let judgeDown = false
function judge(prompt: string) {
  if (judgeDown) throw new Error('the judge is down')
  const undecided: { question: string; why: string }[] = []
  const decided = prompt
    .split(/^## Question /m)
    .slice(1)
    .flatMap((section) => {
      const key = section.split('\n')[0]!
      const lines = [...section.matchAll(/^- (\S+) \S+ Owner: (.*)$/gm)]
      for (const rule of rules.filter((candidate) => candidate.key.test(key))) {
        const line = lines.find((candidate) => (JSON.parse(candidate[2]!) as string).includes(rule.phrase))
        if (!line) continue
        if (rule.undecided) {
          undecided.push({ question: key, why: rule.undecided })
          return []
        }
        return [{ question: key, decision: rule.decision ?? 'accepted', event: line[1], quote: rule.phrase, why: 'Owner said so.' }]
      }
      return []
    })
  return { decided, undecided }
}

let app: Drillmaster
let server: RunningServer
let scripted: ScriptedReviewer
let ports: ReturnType<typeof testPorts>
let project = ''
let projectCount = 0

const post = async (route: string, body: unknown) => {
  const res = await fetch(`${server.url}${route}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  return (await res.json()) as any
}
const tool = async (name: string, args: Record<string, unknown>) => {
  const body = await post('/tools/call', { project, ...workToolCall(name, args) })
  return { error: Boolean(body.isError), value: body.isError ? undefined : body.structuredContent, text: body.content[0].text as string }
}
const hook = (session: string, event: string, payload: Record<string, unknown>) => post(`/hooks/${event}`, { project, payload: { session_id: session, ...payload } })
const ownerSays = (session: string, prompt: string) => hook(session, 'UserPromptSubmit', { prompt })
const events = async () => (await ports.store.read(folderKey(project))) as any[]
const state = async () => foldState(await events())
const abandon = (args: Record<string, unknown>) => tool('work_item_abandon', { why: 'Owner went another way', post_mortem: EMPTY_POST_MORTEM, ...args })

/** Starts a work item in a session bound to it, as Agent does. */
async function start(session: string, key: string) {
  await hook(session, 'SessionStart', { source: 'startup' })
  const started = await tool('work_item_report', { action: 'start', key, title: `work on ${key}` })
  await hook(session, 'PostToolUse', { tool_name: 'mcp__x__work_item_start', tool_input: { key }, tool_response: { work_item_id: started.value.work_item_id } })
  return { id: started.value.work_item_id as string, token: started.value.agent_token as string }
}

beforeAll(async () => {
  ports = testPorts()
  scripted = ports.reviewer
  const review = scripted.review.bind(scripted)
  scripted.review = async (request: ReviewRequest) => {
    if (request.kind !== OWNER_WORDS_REVIEW_KIND) return review(request)
    scripted.requests.push(request)
    return { answer: judge(request.prompt) }
  }
  app = new Drillmaster(ports)
  server = await listen(app)
})
afterAll(() => server.close())
beforeEach(async () => {
  rules = []
  judgeDown = false
  project = `/projects/abandon-${++projectCount}`
  await seedWorkflow(ports, project, WORKFLOW)
})

describe('work_item_abandon: Owner has a work item abandoned (issue #44)', () => {
  it('closes the work item when Owner said to drop it in its session, and Drillmaster writes its post mortem without judging measures', async () => {
    const item = await start('s1', 'KEE-1')
    await ownerSays('s1', "drop it, we're not doing this")
    rules.push({ key: /^item_abandon /, phrase: 'drop it' })
    scripted.enqueue(POST_MORTEM_REVIEW_KIND, {
      keep: [],
      change: [{ refs: ['step 1.1'], text: 'the work was not wanted' }],
      experiment_reflections: [],
      measured: [{ measure: 'owner corrections', occurrences: [] }],
    })

    const abandoned = await abandon({ key: 'KEE-1', why: 'Owner chose another approach' })
    expect(abandoned.error).toBe(false)
    expect(abandoned.value).toMatchObject({ abandoned: item.id, key: 'KEE-1', why: 'Owner chose another approach', at: '1.1', post_mortem: 'recorded' })
    expect(abandoned.text).toContain('**Abandoned**')
    await app.idle()

    const now = (await state()).workItems[item.id]!
    expect(now.status).toBe('abandoned')
    expect(now.abandoned).toMatchObject({ why: 'Owner chose another approach', quote: 'drop it', stage: 1, step: 1 })
    expect(now.post_mortems).toEqual(expect.arrayContaining(['agent', 'drillmaster']))
    const drillmasterPostMortem = (await events()).find((event) => event.type === 'post_mortem_written' && event.author === 'drillmaster')
    expect(drillmasterPostMortem).not.toHaveProperty('measured')
    expect(drillmasterPostMortem).not.toHaveProperty('judged_through')
    const prompt = scripted.requests.find((request) => request.kind === POST_MORTEM_REVIEW_KIND)!.prompt
    expect(prompt).toContain('was abandoned at step 1.1')
    expect(prompt).toContain('Owner chose another approach')
    expect(prompt).not.toContain('"owner corrections": Owner corrects the work')

    // Owner speaking on it afterwards triggers no late judging of measures.
    await ownerSays('s1', 'that was the right call')
    await tool('workflow_retrospective', {}).catch(() => undefined)
    expect(scripted.requests.filter((request) => request.kind === 'late_measures')).toEqual([])
  })

  it('refuses when Owner did not say it, and the work item stays open', async () => {
    const item = await start('s1', 'KEE-2')
    await ownerSays('s1', 'looks fine, keep going')
    rules.push({ key: /^item_abandon /, phrase: 'drop it' })

    const refused = await abandon({ key: 'KEE-2' })
    expect(refused.error).toBe(true)
    expect(refused.text).toMatch(/stays open/)
    expect((await state()).workItems[item.id]!.status).toBe('active')
  })

  it("refuses when Owner said no, and when Owner's words can't be read", async () => {
    const item = await start('s1', 'KEE-3')
    await ownerSays('s1', "no, don't drop it")
    rules.push({ key: /^item_abandon /, phrase: "don't drop it", decision: 'rejected' })
    const rejected = await abandon({ work_item_id: item.id })
    expect(rejected.error).toBe(true)
    expect(rejected.text).toContain('not to abandon')

    rules = []
    await tool('work_item_gate', { token: item.token, step: '1.1', text: 'green', self_check_report: [] }).catch(() => undefined)
    await ownerSays('s1', 'drop it after all')
    judgeDown = true
    const unread = await abandon({ work_item_id: item.id })
    expect(unread.error).toBe(true)
    expect(unread.text).toContain('could not read')
    expect((await state()).workItems[item.id]!.status).toBe('active')
  })

  it('ends a pending Owner gate with the work item', async () => {
    const item = await start('s1', 'KEE-4')
    await tool('work_item_gate', { token: item.token, step: '1.1', text: 'green', self_check_report: [] })
    await tool('work_item_gate', { token: item.token, step: '1.2', text: 'PR text', self_check_report: [] })
    await tool('work_item_gate', { token: item.token, step: '2.1', text: 'PR 12' })
    expect((await state()).workItems[item.id]!.pending_gate).not.toBeNull()
    await ownerSays('s1', 'abandon it, the customer left')
    rules.push({ key: /^item_abandon /, phrase: 'abandon it' })
    scripted.enqueue(POST_MORTEM_REVIEW_KIND, EMPTY_POST_MORTEM)

    expect((await abandon({ key: 'KEE-4' })).error).toBe(false)
    await app.idle()
    const now = (await state()).workItems[item.id]!
    expect(now.status).toBe('abandoned')
    expect(now.pending_gate).toBeNull()
  })

  it("counts a line from another session only when it shows which work item it means, and the server holds to that", async () => {
    const item = await start('s1', 'KEE-5')
    await hook('dispatcher', 'SessionStart', { source: 'startup' })
    await ownerSays('dispatcher', 'drop it')
    // A judge that accepts the unnamed line anyway: the server leaves it undecided.
    rules.push({ key: /^item_abandon /, phrase: 'drop it' })
    const unnamed = await abandon({ key: 'KEE-5' })
    expect(unnamed.error).toBe(true)
    expect((await state()).workItems[item.id]!.status).toBe('active')
    const prompt = scripted.requests.filter((request) => request.kind === OWNER_WORDS_REVIEW_KIND).at(-1)!.prompt
    expect(prompt).toContain('said in another session')

    await ownerSays('dispatcher', 'drop KEE-5, it is done elsewhere')
    rules = [{ key: /^item_abandon /, phrase: 'drop KEE-5' }]
    scripted.enqueue(POST_MORTEM_REVIEW_KIND, EMPTY_POST_MORTEM)
    expect((await abandon({ key: 'KEE-5', why: 'done elsewhere' })).error).toBe(false)
    await app.idle()
    expect((await state()).workItems[item.id]!.status).toBe('abandoned')
  })

  it("reads only Owner's words since the work item's last move", async () => {
    const item = await start('s1', 'KEE-6')
    await ownerSays('s1', 'drop it')
    await tool('work_item_gate', { token: item.token, step: '1.1', text: 'green', self_check_report: [] })
    rules.push({ key: /^item_abandon /, phrase: 'drop it' })
    const stale = await abandon({ key: 'KEE-6' })
    expect(stale.error).toBe(true)
    expect((await state()).workItems[item.id]!.status).toBe('active')
  })

  it('refuses a bad feedback ref before reading, so a corrected call still reads the same words', async () => {
    const item = await start('s1', 'KEE-7')
    await ownerSays('s1', 'drop it')
    rules.push({ key: /^item_abandon /, phrase: 'drop it' })
    const readingsBefore = scripted.requests.filter((request) => request.kind === OWNER_WORDS_REVIEW_KIND).length
    const bad = await abandon({ key: 'KEE-7', post_mortem: { keep: [{ refs: ['step 9.9'], text: 'x' }], change: [], experiment_reflections: [] } })
    expect(bad.error).toBe(true)
    expect(scripted.requests.filter((request) => request.kind === OWNER_WORDS_REVIEW_KIND).length).toBe(readingsBefore)
    expect((await abandon({ key: 'KEE-7', why: '' })).error).toBe(true)

    scripted.enqueue(POST_MORTEM_REVIEW_KIND, EMPTY_POST_MORTEM)
    expect((await abandon({ key: 'KEE-7' })).error).toBe(false)
    await app.idle()
    expect((await state()).workItems[item.id]!.status).toBe('abandoned')
  })

  it('names the work item by exactly one of key and id', async () => {
    const item = await start('s1', 'KEE-8')
    expect((await abandon({})).text).toContain('exactly one of')
    expect((await abandon({ key: 'KEE-8', work_item_id: item.id })).text).toContain('exactly one of')
  })

  it('keeps the key with the abandoned work item: no resume, and no new start with it', async () => {
    const item = await start('s1', 'KEE-9')
    await ownerSays('s1', 'drop it')
    rules.push({ key: /^item_abandon /, phrase: 'drop it' })
    scripted.enqueue(POST_MORTEM_REVIEW_KIND, EMPTY_POST_MORTEM)
    expect((await abandon({ key: 'KEE-9' })).error).toBe(false)
    await app.idle()

    const resumed = await tool('work_item_resume', { key: 'KEE-9' })
    expect(resumed.error).toBe(true)
    expect(resumed.text).toContain('abandoned')
    const byId = await tool('work_item_resume', { work_item_id: item.id })
    expect(byId.error).toBe(true)
    expect(byId.text).toContain('abandoned')
    const again = await tool('work_item_report', { action: 'start', key: 'KEE-9', title: 'again' })
    expect(again.error).toBe(true)
    expect(again.text).toContain('held by an abandoned work item')
    const twice = await abandon({ work_item_id: item.id })
    expect(twice.error).toBe(true)
    // An abandoned item's token calls are refused.
    const gate = await tool('work_item_gate', { token: item.token, step: '1.1', text: 'green', self_check_report: [] })
    expect(gate.error).toBe(true)
    expect(gate.text).toContain('abandoned')
  })

  it('counts in no measure: a delivery afterwards is the only delivered item', async () => {
    const dropped = await start('s1', 'KEE-10')
    await ownerSays('s1', 'drop it')
    rules.push({ key: /^item_abandon /, phrase: 'drop it' })
    scripted.enqueue(POST_MORTEM_REVIEW_KIND, EMPTY_POST_MORTEM)
    expect((await abandon({ key: 'KEE-10' })).error).toBe(false)
    await app.idle()
    const s = await state()
    expect(Object.values(s.workItems).filter((item) => item.status === 'delivered')).toEqual([])
    expect(s.workItems[dropped.id]!.status).toBe('abandoned')
  })

  it("refuses with the reviewer off, saying so, and stores nothing", async () => {
    await start("s1", "KEE-11")
    await ownerSays("s1", "drop it")
    const offline = new Drillmaster({ ...ports, reviewer: new UnavailableReviewer() })
    const result = await offline.callTool(project, "work_item_abandon", { key: "KEE-11", why: "x", post_mortem: EMPTY_POST_MORTEM })
    expect(result.isError).toBe(true)
    expect(result.content[0]!.text).toContain("reviewer is off")
    expect((await events()).some((event) => event.type === "work_item_abandoned" || event.type === "post_mortem_written")).toBe(false)
  })
})
