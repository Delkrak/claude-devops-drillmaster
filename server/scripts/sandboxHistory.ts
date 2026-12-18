// A long history for a seeded sandbox (sandbox.mjs create --seed --history <items>, issue #59).
//
// One work item goes through the sandbox's own seeded workflow (plan, build and deliver) in this
// process, on a copy of the sandbox's events: started, traced, every gate handed in, Owner's gates
// approved in Owner's words and Drillmaster's gates accepted by a scripted reviewer, delivered. Its
// events are then copied once per item, with their own ids, session, key and times, after the
// seed's events and before now. The sandbox's server must be stopped.
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { MemoryArtifactStore } from '../src/adapters/artifacts.js'
import { FolderResolver, folderKey } from '../src/adapters/projects.js'
import { ScriptedReviewer } from '../src/adapters/reviewers.js'
import { inTimeOrder, MemoryStore } from '../src/adapters/stores.js'
import { Drillmaster } from '../src/app.js'
import type { DrillmasterEvent } from '../src/core/events.js'
import { pendingOwnerQuestions, wordsKeyOf } from '../src/core/questions.js'
import { EMPTY_POST_MORTEM, withOwnerWordsJudge } from '../test/helpers.js'

/** A key no copy keeps: each copy's key is #1, #2 and so on. */
const LIFE_KEY = '#900000'
const SESSION = 'history_L0Z'
/** Every id the life makes ends in _L<n>Z, so each copy can rename all of them, and every mention of them, at once. */
const LIFE_ID = /_L(\d+)Z/g
const OUTPUT = Array.from({ length: 30 }, (_, i) => `line ${i}: ${'x'.repeat(60)}`).join('\n')

/** The events of one item's life on the seeded workflow, made after the seed's last event. */
async function oneLife(seed: DrillmasterEvent[], traces: number) {
  const init = seed.find((event) => event.type === 'project_initialized')
  if (!init || init.type !== 'project_initialized') throw new Error('The sandbox has no project_initialized event.')
  const dir = init.dir
  const store = new MemoryStore()
  for (const event of seed) await store.append(folderKey(dir), event)
  let tick = Date.parse(seed.at(-1)!.at)
  let n = 1
  const reviewer = new ScriptedReviewer({})
  const app = new Drillmaster(
    {
      store,
      artifacts: new MemoryArtifactStore(),
      clock: { now: () => new Date(++tick).toISOString() },
      ids: { next: (prefix) => `${prefix}_L${n++}Z`, secret: () => `secret_L${n++}Z` },
      reviewer: withOwnerWordsJudge(reviewer),
      projects: new FolderResolver(),
    },
    { checkLog: false },
  )
  const json = async (name: string, args: Record<string, unknown>) => {
    const result = await app.callTool(dir, name, args)
    if (result.isError) throw new Error(`${name}: ${JSON.stringify(result.content)}`)
    await app.idle()
    return result.structuredContent as Record<string, any>
  }
  let call = 0
  const traceSome = async (count: number) => {
    for (let i = 0; i < count; i++) {
      const payload = { session_id: SESSION, tool_name: 'Bash', tool_use_id: `tu_L${n++}Z`, tool_input: { command: `npm test -- file-${call++}.test.ts`, description: 'Run the tests' } }
      await app.hook(dir, 'PreToolUse', payload)
      await app.hook(dir, 'PostToolUse', { ...payload, tool_response: { stdout: OUTPUT, stderr: '', exit_code: 0 } })
    }
  }
  const ownerApproves = async (id: string, token: string) => {
    const question = pendingOwnerQuestions(await app.state(dir)).find((candidate) => 'work_item_id' in candidate && candidate.work_item_id === id)
    if (!question) throw new Error(`No Owner question waits for ${id}.`)
    await app.hook(dir, 'UserPromptSubmit', { session_id: SESSION, prompt: `decide ${wordsKeyOf(question)}: accepted` })
    // Agent asks for the gate's verdict, which takes Owner's words.
    await json('work_item_status', { token })
  }
  const accepted = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => ({ rule: `${prefix} ${i + 1}`, accepted: true, evidence: 'checked' }))

  await app.hook(dir, 'SessionStart', { session_id: SESSION, source: 'startup' })
  await app.hook(dir, 'UserPromptSubmit', { session_id: SESSION, prompt: `work on ${LIFE_KEY}` })
  // A small feature: no bug, nothing on a screen, not only docs. So it skips the bug and UI steps and runs the tests.
  const started = await json('work_item_start', {
    key: LIFE_KEY,
    title: 'a change from the history',
    description: 'A change from the sandbox history: a small feature, so not a bug; it shows on no screen, and it changes code, not only docs.',
    labels: { bug: false, ui: false, docs: false },
  })
  const id = started.work_item_id as string
  const token = started.agent_token as string
  await app.hook(dir, 'PostToolUse', { session_id: SESSION, tool_name: 'mcp__drillmaster__work_item_start', tool_input: { key: LIFE_KEY }, tool_response: { work_item_id: id } })
  const pairs = Math.max(1, Math.round(traces / 2))
  await traceSome(Math.floor(pairs / 2))
  await json('work_item_gate', { token, step: '1.2', text: 'The issue, restated.' })
  await json('work_item_gate', { token, step: '1.3', text: 'The plan.' })
  await ownerApproves(id, token)
  await traceSome(Math.ceil(pairs / 2))
  await json('work_item_gate', { token, step: '2.1', text: 'The commits.' })
  reviewer.enqueue('gate', { accepted: true, rule: null, why: 'Approved.' })
  await json('work_item_gate', { token, step: '2.2', text: 'All green.', self_check_report: accepted('tests', 5) })
  reviewer.enqueue('gate', { accepted: true, rule: null, why: 'Approved.' })
  await json('work_item_gate', { token, step: '3.1', text: 'The PR.', self_check_report: accepted('review', 4) })
  await json('work_item_gate', { token, step: '3.2', text: 'Please review the PR.' })
  await ownerApproves(id, token)
  await json('work_item_deliver', { token, post_mortem: EMPTY_POST_MORTEM })
  const state = await app.state(dir)
  if (state.workItems[id]?.status !== 'delivered') throw new Error(`The history's work item did not reach delivered: it is ${state.workItems[id]?.status}.`)
  return (await app.events(dir)).slice(seed.length)
}

/**
 * The project's whole log: what its clone of the Drillmaster repository holds, and what the local
 * events.jsonl buffers that is not pushed yet (issue #68), each event once, in time order.
 */
async function wholeLog(file: string) {
  const parse = (text: string) => text.split('\n').filter(Boolean).map((line) => JSON.parse(line) as DrillmasterEvent)
  const buffered = parse(await readFile(file, 'utf8').catch(() => ''))
  const clone = path.join(path.dirname(file), 'repository.git')
  const git = (...args: string[]) => execFileSync('git', ['--git-dir', clone, ...args], { encoding: 'utf8', maxBuffer: 1 << 30 })
  const pushed = existsSync(clone)
    ? git('ls-tree', '-r', '--name-only', 'refs/remotes/origin/main')
        .split('\n')
        .filter((name) => name.endsWith('.jsonl'))
        // A workflow event names its version's file, under the project's folder: the event holds the workflow again.
        .flatMap((name) =>
          parse(git('show', `refs/remotes/origin/main:${name}`)).map((event) => {
            const { workflow_file: workflowFile, ...rest } = event as DrillmasterEvent & { workflow_file?: string }
            if (!workflowFile) return event
            const folder = name.slice(0, name.indexOf('/'))
            return { ...rest, workflow: JSON.parse(git('show', `refs/remotes/origin/main:${folder}/${workflowFile}`)) } as DrillmasterEvent
          }),
        )
    : []
  const byId = new Map<string, DrillmasterEvent>()
  for (const event of [...pushed, ...buffered]) byId.set(event.id, event)
  return { buffered, seed: inTimeOrder([...byId.values()]) }
}

/** Writes `items` delivered work items after the seed's events, into the sandbox's events.jsonl: unpushed, as a session's are. */
export async function writeHistory(file: string, items: number, traces = 100) {
  const { buffered, seed } = await wholeLog(file)
  if (seed.some((event) => event.type === 'work_item_started')) throw new Error('The sandbox already has work items: --history writes only after a fresh seed.')
  const life = JSON.stringify(await oneLife(seed, traces))
  const copies: DrillmasterEvent[] = []
  for (let item = 0; item < items; item++) {
    const copy = JSON.parse(life.replace(LIFE_ID, `_h${item}n$1`).replaceAll(LIFE_KEY, `#${item + 1}`)) as DrillmasterEvent[]
    for (const event of copy) if (event.type === 'work_item_started') event.token_hash = `history_token_${item}`
    copies.push(...copy)
  }
  // After the seed and before now, in this order: a session that starts next comes after them all.
  const start = Date.parse(seed.at(-1)!.at) + 1
  // The seed ends moments ago, so the history runs forward at least a millisecond an event, even past now.
  const end = Math.max(Date.now() - 1000, start + copies.length)
  copies.forEach((event, i) => (event.at = new Date(Math.floor(start + ((end - start) * i) / copies.length)).toISOString()))
  await writeFile(file, [...buffered, ...copies].map((event) => JSON.stringify(event)).join('\n') + '\n')
  return { items, events: seed.length + copies.length }
}
