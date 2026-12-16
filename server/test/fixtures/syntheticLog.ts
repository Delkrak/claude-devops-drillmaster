import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { Drillmaster } from '../../src/app.js'
import { folderKey } from '../../src/adapters/projects.js'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { seedWorkflow, testPorts, workToolCall, WORKFLOW_3 } from '../helpers.js'

/** The project folder every synthetic log belongs to. */
export const SYNTHETIC_DIR = '/projects/synthetic'

/** When the synthetic history ends: the tests' stepping clocks start after it, so every new event is the latest. */
export const SYNTHETIC_LOG_ENDS_BEFORE = '2026-06-01T00:00:00Z'

const OUTPUT = Array.from({ length: 30 }, (_, i) => `line ${i}: ${'x'.repeat(60)}`).join('\n')

/**
 * One work item's life, run through the real app: a session, a start, Bash calls with a 30-line
 * output, a report, two self gates, a delivery and its post mortem. Each event is as the server
 * stores it.
 */
async function oneLife() {
  const workflow = { ...WORKFLOW_3, version: '1.0.0', stages: WORKFLOW_3.stages.filter((stage) => stage.n === 1) }
  const ports = testPorts()
  await seedWorkflow(ports, SYNTHETIC_DIR, workflow)
  const app = new Drillmaster(ports, { checkLog: false })
  const call = async (name: string, args: Record<string, unknown>) => {
    const { name: toolName, arguments: toolArgs } = workToolCall(name, args)
    const result = await app.callTool(SYNTHETIC_DIR, toolName, toolArgs)
    if (result.isError) throw new Error(`${name}: ${JSON.stringify(result.content)}`)
    return result.structuredContent as Record<string, any>
  }
  let n = 0
  const bash = () => ({ session_id: 's1', tool_name: 'Bash', tool_use_id: `tu_${n++}`, tool_input: { command: `npm test -- file-${n}.test.ts`, description: 'Run the tests' } })
  const traceSome = async (count: number) => {
    for (let i = 0; i < count; i++) {
      const payload = bash()
      await app.hook(SYNTHETIC_DIR, 'PreToolUse', payload)
      await app.hook(SYNTHETIC_DIR, 'PostToolUse', { ...payload, tool_response: { stdout: OUTPUT, stderr: '', exit_code: 0 } })
    }
  }
  const seeded = (await app.events(SYNTHETIC_DIR)).length
  await app.hook(SYNTHETIC_DIR, 'SessionStart', { session_id: 's1', source: 'startup' })
  await app.hook(SYNTHETIC_DIR, 'UserPromptSubmit', { session_id: 's1', prompt: 'work on #7' })
  const token = (await call('work_item_report', { action: 'start', key: '#7', title: 'the work item under test' })).agent_token
  await traceSome(5)
  await call('work_item_report', { token, action: 'report', kind: 'assumption', text: 'CSV uses ; as separator' })
  await call('work_item_report', { token, action: 'gate', step: '1.1', self_check_report: [{ rule: 'test 1.1', accepted: true, evidence: 'all green' }], text: 'green' })
  await traceSome(3)
  await call('work_item_report', { token, action: 'gate', step: '1.2', self_check_report: [{ rule: 'pr 1.1', accepted: true, evidence: 'PR body has What' }], text: 'adds CSV export' })
  await call('work_item_report', { token, action: 'deliver', post_mortem: { keep: [], change: [], experiment_reflections: [] } })
  await app.idle()
  const all = await app.events(SYNTHETIC_DIR)
  return { seed: all.slice(0, seeded), life: all.slice(seeded) }
}

/**
 * A long-lived project's events: `items` work items, each copied from one real life with its own
 * ids, session and key, and padded to `tracesPerItem` traces at its first step. Traces are about
 * 1 KB each, as real ones with an output tail are. Every event is before SYNTHETIC_LOG_ENDS_BEFORE.
 */
export async function syntheticEvents(items: number, tracesPerItem: number): Promise<DrillmasterEvent[]> {
  const { seed, life } = await oneLife()
  const started = life.find((event) => event.type === 'work_item_started')!
  const lifeId = started.type === 'work_item_started' ? started.work_item_id : ''
  const startIndex = life.indexOf(started)
  const toolTraces = life.filter((event) => event.type === 'work_trace' && event.tool)
  const extra = Math.max(0, tracesPerItem - life.filter((event) => event.type === 'work_trace').length)
  const firstGate = life.findIndex((event) => event.type === 'gate_submitted')
  const padded = [...life.slice(0, firstGate), ...Array.from({ length: extra }, (_, i) => toolTraces[i % toolTraces.length]!), ...life.slice(firstGate)]

  const events: DrillmasterEvent[] = seed.map((event) => ({ ...event, at: '2026-01-01T00:00:00.000Z' }))
  let at = Date.parse('2026-01-01T00:00:01Z')
  let id = 0
  for (let item = 0; item < items; item++) {
    const remap = (text: string) => text.replaceAll(lifeId, `wi_${item}`).replaceAll('"s1"', `"s${item}"`).replaceAll('#7', `#${item + 1}`)
    padded.forEach((event, index) => {
      const copy = JSON.parse(remap(JSON.stringify(event))) as DrillmasterEvent
      copy.id = `ev_syn${id++}`
      copy.at = new Date((at += 100)).toISOString()
      // The work item's own traces: after its start, at its first step.
      if (copy.type === 'work_trace' && index > startIndex) Object.assign(copy, { work_item_id: `wi_${item}`, stage: 1, step: 1 })
      events.push(copy)
      if (copy.type === 'work_item_started') copy.token_hash = `synthetic_token_${item}`
      if (copy.type === 'work_item_started') events.push({ id: `ev_syn${id++}`, at: copy.at, type: 'session_bound', session_id: `s${item}`, work_item_id: `wi_${item}` } as DrillmasterEvent)
    })
  }
  if (events.at(-1)!.at >= SYNTHETIC_LOG_ENDS_BEFORE) throw new Error('The synthetic log runs past SYNTHETIC_LOG_ENDS_BEFORE: make it shorter.')
  return events
}

/** Writes a synthetic log as `events.jsonl` under `projectsRoot`, as JsonlStore keeps it; returns its project key. */
export async function writeSyntheticLog(projectsRoot: string, items: number, tracesPerItem: number) {
  const key = folderKey(SYNTHETIC_DIR)
  const file = path.join(projectsRoot, key, 'events.jsonl')
  await mkdir(path.dirname(file), { recursive: true })
  const events = await syntheticEvents(items, tracesPerItem)
  await writeFile(file, events.map((event) => JSON.stringify(event)).join('\n') + '\n')
  return { key, file, events: events.length }
}
