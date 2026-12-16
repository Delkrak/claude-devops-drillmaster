// The body of scripts/bench.mjs: see there.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { performance } from 'node:perf_hooks'
import { parseArgs } from 'node:util'
import { Drillmaster } from '../src/app.js'
import { JsonlStore } from '../src/adapters/stores.js'
import { migrateEvent } from '../src/core/feedback.js'
import * as state from '../src/core/state.js'
import { SYNTHETIC_DIR, writeSyntheticLog } from '../test/fixtures/syntheticLog.js'
import { tempDir, testPorts, workToolCall } from '../test/helpers.js'

const { values } = parseArgs({ options: { items: { type: 'string', default: '300' }, traces: { type: 'string', default: '100' } } })
const items = Number(values.items)
// A full fold that no cached state answers; before issue #59 there was only foldState.
const replay = 'replay' in state ? state.replay : state.foldState
const traces = Number(values.traces)

const root = await tempDir('bench')
try {
  const projectsRoot = path.join(root.dir, 'projects')
  const { key, file } = await writeSyntheticLog(projectsRoot, items, traces)
  const text = await readFile(file, 'utf8')
  const lines = text.split('\n').filter(Boolean).length
  console.log(`Synthetic log: ${items} work items, ${lines} events, ${(text.length / 1e6).toFixed(1)} MB (in ${root.dir}, removed after)`)

  const store = new JsonlStore(projectsRoot)
  const app = new Drillmaster({ ...testPorts(), store }, { checkLog: false })
  const row = (label: string, ms: number) => console.log(`${label.padEnd(52)} ${ms.toFixed(1).padStart(8)} ms`)
  const median = async (times: number, run: () => Promise<unknown>) => {
    await run()
    const spent: number[] = []
    for (let i = 0; i < times; i++) {
      const start = performance.now()
      await run()
      spent.push(performance.now() - start)
    }
    return spent.sort((a, b) => a - b)[Math.floor(times / 2)]!
  }
  let n = 0
  const hookPayload = () => ({ session_id: 'bench', tool_name: 'Bash', tool_use_id: `tu_bench_${n++}`, tool_input: { command: 'ls' } })
  const hook = (event = 'PreToolUse') => app.hook(SYNTHETIC_DIR, event, event === 'PostToolUse' ? { ...hookPayload(), tool_response: { stdout: 'a\nb', exit_code: 0 } } : hookPayload())
  const tool = async (name: string, args: Record<string, unknown>) => {
    const call = workToolCall(name, args)
    const result = await app.callTool(SYNTHETIC_DIR, call.name, call.arguments)
    if (result.isError) throw new Error(`${name}: ${JSON.stringify(result.content)}`)
  }
  // A new event before each page, so no cached page answers: what the viewer sees after each hook.
  const afterAnEvent = (make: () => Promise<unknown>) => async () => {
    await hook()
    const start = performance.now()
    await make()
    return performance.now() - start
  }
  const pageAfterAnEvent = async (make: () => Promise<unknown>) => {
    const spent: number[] = []
    for (let i = 0; i < 7; i++) spent.push((await afterAnEvent(make)()) as number)
    return spent.sort((a, b) => a - b)[3]!
  }

  console.log('\nMedian of 7 (hooks: 25):')
  row('read the file', await median(7, () => readFile(file, 'utf8')))
  row('store.read (read, parse, sort)', await median(7, () => store.read(key)))
  row('read, migrate and fold the whole log', await median(7, async () => replay((await store.read(key)).map(migrateEvent))))
  row('first call: the log read into memory', await (async () => {
    const start = performance.now()
    await app.events(SYNTHETIC_DIR)
    return performance.now() - start
  })())
  row('hook PreToolUse', await median(25, () => hook('PreToolUse')))
  row('hook PostToolUse', await median(25, () => hook('PostToolUse')))
  row('hook SessionStart', await median(7, () => app.hook(SYNTHETIC_DIR, 'SessionStart', { session_id: `sb${n++}`, source: 'startup' })))
  row('tool workflow_get', await median(7, () => tool('workflow_get', { stage: 1 })))
  row('tool work_item_find', await median(7, () => tool('work_item_find', {})))
  row('page: work items list, after a new event', await pageAfterAnEvent(() => app.workItemsList(key)))
  row('page: workflow, after a new event', await pageAfterAnEvent(() => app.workflowPage(key)))
  row('page: one work item, after a new event', await pageAfterAnEvent(() => app.workItemPage(key, 'wi_1')))
  row('page: drillmaster, after a new event', await pageAfterAnEvent(() => app.drillmasterPage(key)))
  row('page: changes, after a new event', await pageAfterAnEvent(() => app.changesPage(key)))
  row('API project view, after a new event', await pageAfterAnEvent(() => app.projectView(key)))
  row('page: work items list, unchanged log (cached)', await median(7, () => app.workItemsList(key)))
  const start = performance.now()
  const ends: number[] = []
  await Promise.all(Array.from({ length: 8 }, (_, i) => app.hook(SYNTHETIC_DIR, i % 2 ? 'PostToolUse' : 'PreToolUse', { ...hookPayload(), session_id: `sc${i >> 1}`, tool_response: { stdout: 'ok' } }).then(() => ends.push(performance.now() - start))))
  row('8 hooks at once (4 sessions): the last answered after', Math.max(...ends))
  globalThis.gc?.()
  console.log(`\nHeap in use: ${(process.memoryUsage().heapUsed / 1e6).toFixed(0)} MB (with --expose-gc, after a collection)`)
  await app.idle()
} finally {
  await root.remove()
}
