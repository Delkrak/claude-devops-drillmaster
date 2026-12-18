// The body of scripts/bench-query.mjs: see there.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { performance } from 'node:perf_hooks'
import { parseArgs } from 'node:util'
import { Drillmaster } from '../src/app.js'
import { JsonlStore } from '../src/adapters/stores.js'
import { SYNTHETIC_DIR, writeSyntheticLog } from '../test/fixtures/syntheticLog.js'
import { tempDir, testPorts } from '../test/helpers.js'

const { values } = parseArgs({ options: { items: { type: 'string', default: '1000' }, traces: { type: 'string', default: '100' } } })
const items = Number(values.items)
const traces = Number(values.traces)

let peak = 0
const sampler = setInterval(() => (peak = Math.max(peak, process.memoryUsage().heapUsed)), 5)
const heapNow = () => {
  globalThis.gc?.()
  return process.memoryUsage().heapUsed
}
const mb = (bytes: number) => `${(bytes / 1e6).toFixed(0)} MB`
const row = (label: string, value: string) => console.log(`${label.padEnd(60)} ${value.padStart(10)}`)

const root = await tempDir('bench-query')
try {
  const projectsRoot = path.join(root.dir, 'projects')
  const { file } = await writeSyntheticLog(projectsRoot, items, traces)
  const text = await readFile(file, 'utf8')
  console.log(`Synthetic log: ${items} work items, ${text.split('\n').filter(Boolean).length} events, ${(text.length / 1e6).toFixed(1)} MB (in ${root.dir}, removed after)`)

  const app = new Drillmaster({ ...testPorts(), store: new JsonlStore(projectsRoot) }, { checkLog: false })
  await app.events(SYNTHETIC_DIR)
  const retro = (await app.callTool(SYNTHETIC_DIR, 'workflow_retrospective', {})).structuredContent as { retro_id: string }
  let n = 0
  const appendTrace = () => app.hook(SYNTHETIC_DIR, 'PreToolUse', { session_id: 'bench', tool_name: 'Bash', tool_use_id: `tu_bench_${n++}`, tool_input: { command: 'ls' } })
  const query = async (args: Record<string, unknown>) => {
    const result = await app.callTool(SYNTHETIC_DIR, 'query_logs', args)
    if (result.isError) throw new Error(result.content[0]?.text)
    return result.structuredContent as { total: number }
  }
  /** The median of 7 queries, each right after one appended trace, and the most the heap grew over the loaded log. */
  const afterATrace = async (args: Record<string, unknown>) => {
    const base = heapNow()
    peak = base
    const spent: number[] = []
    let total = 0
    for (let i = 0; i < 7; i++) {
      await appendTrace()
      const start = performance.now()
      total = (await query(args)).total
      spent.push(performance.now() - start)
    }
    return { median: spent.sort((a, b) => a - b)[3]!, first: spent[0]!, growth: peak - base, total }
  }

  console.log('\nEach query right after one appended trace (median of 7):')
  // The first query after loading projects every event once; the ones after it project one.
  const start = performance.now()
  await query({ retro: retro.retro_id, kinds: ['gate_verdict'] })
  row('first query after the load (projects every event)', `${(performance.now() - start).toFixed(0)} ms`)
  for (const [label, args, target] of [
    ['{retro, kinds: ["gate_verdict"]}', { retro: retro.retro_id, kinds: ['gate_verdict'] }, 500],
    ['{retro, kinds: ["owner_words"]}', { retro: retro.retro_id, kinds: ['owner_words'] }, 2000],
    ['{retro, kinds: ["tool_call"], view: "counts", count_by: "tool"}', { retro: retro.retro_id, kinds: ['tool_call'], view: 'counts', count_by: 'tool' }, undefined],
    ['{view: "measures", retro_items}', { view: 'measures', retro_items: retro.retro_id }, undefined],
    ['{view: "measures", retro_items, sort_by: "working_seconds"}', { view: 'measures', retro_items: retro.retro_id, sort_by: 'working_seconds' }, undefined],
  ] as const) {
    const result = await afterATrace(args)
    row(label, `${result.median.toFixed(0)} ms`)
    row('  heap growth over the loaded log', mb(result.growth))
    row('  records matched', String(result.total))
    if (target !== undefined && result.median > target) console.log(`  MISSED the ${target} ms target`)
  }
} finally {
  clearInterval(sampler)
  await root.remove()
}
