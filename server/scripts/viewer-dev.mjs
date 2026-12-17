#!/usr/bin/env node
// Seeded local dev mode for the Drillmaster viewer.
//
//   node scripts/viewer-dev.mjs              Serve the bundled viewer against the rich reviewed-run fixture.
//   node scripts/viewer-dev.mjs --hmr        Also run Vite dev server with HMR proxied to the seeded API.
//   node scripts/viewer-dev.mjs --three-way  Add a 3rd `task` branch (bug / feature / task) in stage 2 refine.
//   node scripts/viewer-dev.mjs --staged     Stage sample workflow edits (new, changed, moved, removed) + hand-in.
//   node scripts/viewer-dev.mjs --waiting    Seed queued (waiting) + in-progress work items across stages.
//
// Everything lives in a throwaway temp DRILLMASTER_HOME and is removed on Ctrl+C.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const SERVER_DIR = path.resolve(import.meta.dirname, '..')
const FIXTURE = path.join(SERVER_DIR, 'test', 'viewer', 'fixtures', 'reviewed-run.json')
const BUNDLE_CLI = path.join(SERVER_DIR, 'bundle', 'cli.js')
const DIST_CLI = path.join(SERVER_DIR, 'dist', 'cli.js')
const MOCK_MOMENT = '2026-11-20T19:10:16.785Z'

const hmr = process.argv.includes('--hmr')
const threeWay = process.argv.includes('--three-way')
const staged = process.argv.includes('--staged')
const waiting = process.argv.includes('--waiting')

function folderKey(projectDir) {
  let normalizedDir = path.resolve(projectDir)
  if (process.platform === 'win32') normalizedDir = normalizedDir.toLowerCase()
  const readable = path.basename(normalizedDir).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40) || 'project'
  const shortHash = createHash('sha256').update(normalizedDir).digest('hex').slice(0, 12)
  return `${readable}-${shortHash}`
}

const hasBundle = existsSync(BUNDLE_CLI)
const hasDist = existsSync(DIST_CLI)
const cli =
  hasDist && hasBundle
    ? statSync(DIST_CLI).mtimeMs >= statSync(BUNDLE_CLI).mtimeMs
      ? DIST_CLI
      : BUNDLE_CLI
    : hasDist
      ? DIST_CLI
      : hasBundle
        ? BUNDLE_CLI
        : null
if (!cli) {
  console.error('No built Drillmaster server found. Run `npm run bundle` (or `npm run build`) inside server/ first.')
  process.exit(1)
}

const events = JSON.parse(readFileSync(FIXTURE, 'utf8'))
if (threeWay) {
  for (const event of events) {
    if (event.type !== 'workflow_changed' || !event.workflow) continue
    const kindInput = event.workflow.inputs?.find((input) => input.name === 'kind')
    if (kindInput && !kindInput.options.some((opt) => opt.value === 'task')) {
      kindInput.options.push({ value: 'task', description: 'maintenance or chore' })
    }
    const refine = event.workflow.stages?.find((stage) => stage.name === 'refine')
    if (refine && !refine.steps.some((step) => step.if === "kind == 'task'")) {
      refine.steps.push({
        guid: '9f4b8c1e-3a72-4c9e-a1b0-7d6e5f4a3b2c',
        n: refine.steps.length + 1,
        name: 'outline the task',
        instruction: 'List the exact files and commands the maintenance task will touch, and confirm no user-facing behaviour changes.',
        gate: 'drillmaster',
        rules: [],
        report: ['checklist of files and expected outcome'],
        if: "kind == 'task'",
      })
    }
  }
}

if (waiting) {
  const latestWorkflow = [...events].reverse().find((event) => event.type === 'workflow_changed')?.workflow
  const baseVersion = latestWorkflow?.version ?? '3.0.0'
  const guidAt = (stageN, stepN) => latestWorkflow?.stages?.find((s) => s.n === stageN)?.steps?.find((s) => s.n === stepN)?.guid
  let seq = 1
  const nowBase = Date.now()
  const mk = (fields) => ({ id: `demo_wait_${seq}`, at: new Date(nowBase + seq++ * 1000).toISOString(), ...fields })
  const addQueuedOrActive = (issueNum, kind, stageN, stepN, activeInStage) => {
    const id = `wi_demo_${issueNum}`
    events.push(
      mk({ type: 'work_item_started', work_item_id: id, issue: `#${issueNum}`, description: `Demo item #${issueNum} (${kind})`, workflow_version: baseVersion, token_hash: id, stage: 1, step: 1 }),
      mk({ type: 'input_set', work_item_id: id, stage: null, step: null, name: 'kind', value: kind, by: 'agent' }),
    )
    if (stageN > 1) {
      const prevStage = stageN - 1
      events.push(mk({ type: 'gate_verdict', work_item_id: id, stage: prevStage, step: 1, step_guid: guidAt(prevStage, 1), accepted: true, by: 'agent', why: 'ok', rule: null, next: { stage: stageN, step: 1 }, done: false }))
    }
    if (activeInStage) {
      if (stepN > 1) {
        events.push(mk({ type: 'gate_verdict', work_item_id: id, stage: stageN, step: 1, step_guid: guidAt(stageN, 1), accepted: true, by: 'agent', why: 'ok', rule: null, next: { stage: stageN, step: stepN }, done: false }))
      } else {
        events.push(mk({ type: 'work_reported', work_item_id: id, stage: stageN, step: 1, step_guid: guidAt(stageN, 1), kind: 'assumption', text: 'Work started in this stage.' }))
      }
    }
  }
  let n = 9
  // Stage 2 (refine): 4 waiting + 2 in progress
  for (let i = 0; i < 4; i++) addQueuedOrActive(n++, i % 2 === 0 ? 'bug' : 'feature', 2, 1, false)
  addQueuedOrActive(n++, 'bug', 2, 1, true)
  addQueuedOrActive(n++, 'feature', 2, 2, true)
  // Stage 3 (build): 6 waiting + 3 in progress
  for (let i = 0; i < 6; i++) addQueuedOrActive(n++, i % 2 === 0 ? 'bug' : 'feature', 3, 1, false)
  addQueuedOrActive(n++, 'bug', 3, 1, true)
  addQueuedOrActive(n++, 'feature', 3, 2, true)
  addQueuedOrActive(n++, 'feature', 3, 3, true)
  // Stage 5 (hand over): 2 waiting + 0 in progress (hollow hub)
  addQueuedOrActive(n++, 'feature', 5, 1, false)
  addQueuedOrActive(n++, 'bug', 5, 1, false)
}

if (staged) {
  const latestWorkflow = [...events].reverse().find((event) => event.type === 'workflow_changed')?.workflow
  const baseVersion = latestWorkflow?.version ?? '3.0.0'
  const at = new Date().toISOString()
  events.push(
    {
      id: 'demo_stage_1',
      at,
      type: 'change_staged',
      base: null,
      edit: 'add',
      on_version: baseVersion,
      change: 'run lint and typecheck before tests',
      purpose: 'Catch syntax and type errors in `src/` before running the full test suite.',
      open_items: 'go_through',
      ops: [
        {
          op: 'add_step',
          stage: '3',
          after: '0',
          step: {
            name: 'lint and typecheck',
            instruction: 'Run `npm run typecheck` and fix every warning before editing tests.\n\n- Report any type error you found.\n- Do not suppress errors with `any`.',
            gate: 'self',
            rules: [],
            report: ['typecheck output'],
          },
        },
      ],
    },
    {
      id: 'demo_stage_2',
      at,
      type: 'change_staged',
      base: 'demo_stage_1',
      edit: 'add',
      on_version: baseVersion,
      change: 'check edge inputs when reproducing bugs',
      purpose: 'Non-number inputs like `null` or `"2.5"` slipped past step 3.1.',
      open_items: 'redo',
      ops: [
        {
          op: 'change_step',
          step: '3.2',
          instruction:
            'Write a failing test that reproduces the bug **and** probes at least one edge input (`null`, `0`, or negative values).\n\n1. Run `npm test` and confirm it fails for the reported cause.\n2. Keep the failing output in your gate report.',
        },
      ],
    },
    {
      id: 'demo_stage_3',
      at,
      type: 'change_staged',
      base: 'demo_stage_2',
      edit: 'add',
      on_version: baseVersion,
      change: 'drop redundant manual docs step',
      purpose: 'Documentation checks are now covered during review.',
      open_items: 'go_through',
      ops: [{ op: 'remove_step', step: '3.4' }],
    },
    {
      id: 'demo_stage_4',
      at,
      type: 'change_staged',
      base: 'demo_stage_3',
      edit: 'add',
      on_version: baseVersion,
      change: 'verify edge-case coverage during review and track rework',
      purpose: 'Review should explicitly check edge-case tests, and we should measure rework separately.',
      open_items: 'go_through',
      ops: [
        {
          op: 'change_rule',
          rule: 'review 1.1',
          text: 'The change does what the issue asks, covers at least one edge input in its tests, and changes nothing unrelated.',
          verified_by: 'reading the diff and test assertions against the issue',
        },
        {
          op: 'change_measure',
          measure: 'policy friction',
          definition: 'The agent had to redo work because a written policy rule was missed or ambiguous.',
        },
        {
          op: 'add_measure',
          measure: {
            name: 'rework',
            short: 'RW',
            color: 'sky',
            definition: 'A completed step had to be reopened after review or testing uncovered a missed edge case.',
            show: true,
          },
        },
      ],
    },
    {
      id: 'demo_hand_in_1',
      at,
      type: 'stage_handed_in',
      base: 'demo_stage_4',
      hand_in: 1,
      review:
        'Checked all four staged edits against workflow `3.0.0`.\n\n- **Low risk**: `lint and typecheck` runs fast and catches broken imports before test runs.\n- **Stronger bug reproduction**: probing edge inputs directly addresses the `#8` `formatMoney` finding.\n- **Watch out**: removing `document it for users` shifts README checks onto `4.4 have the change reviewed`.\n- **Measures**: clarifying `policy friction` and adding `rework` makes post-review bouncebacks visible.',
    },
  )
}
const initEvent = events.find((event) => event.type === 'project_initialized')
if (!initEvent?.dir) {
  console.error(`Fixture ${FIXTURE} has no project_initialized event.`)
  process.exit(1)
}

const key = folderKey(initEvent.dir)
const home = mkdtempSync(path.join(os.tmpdir(), 'dm-viewer-dev-'))
const projectDir = path.join(home, 'projects', key)
mkdirSync(projectDir, { recursive: true })
writeFileSync(path.join(projectDir, 'events.jsonl'), events.map((event) => JSON.stringify(event)).join('\n') + '\n')

const children = []
let cleaned = false
function cleanup(code = 0) {
  if (cleaned) return
  cleaned = true
  for (const child of children) {
    if (!child.killed) child.kill()
  }
  try {
    rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  } catch {
    // Best-effort cleanup of temp home on Windows.
  }
  process.exitCode = code
}

process.on('SIGINT', () => cleanup(0))
process.on('SIGTERM', () => cleanup(0))

const daemon = spawn(process.execPath, [cli, 'daemon', '--key', key], {
  cwd: SERVER_DIR,
  env: { ...process.env, DRILLMASTER_HOME: home, DRILLMASTER_REVIEWER: 'none' },
  stdio: ['ignore', 'pipe', 'pipe'],
})
children.push(daemon)

daemon.on('exit', (code) => {
  if (!cleaned) cleanup(code ?? 0)
})

let announced = false
let buffer = ''
function onDaemonOutput(chunk) {
  buffer += chunk
  const match = buffer.match(/at (http:\/\/127\.0\.0\.1:\d+)/)
  if (!match || announced) return
  announced = true
  const apiUrl = match[1]

  if (hmr) {
    const viteBin = path.join(SERVER_DIR, 'node_modules', 'vite', 'bin', 'vite.js')
    const vite = spawn(process.execPath, [viteBin, '--config', 'viewer/vite.config.ts'], {
      cwd: SERVER_DIR,
      env: { ...process.env, DRILLMASTER_URL: apiUrl },
      stdio: 'inherit',
    })
    children.push(vite)
    vite.on('exit', (code) => cleanup(code ?? 0))
    console.log(`\nSeeded Drillmaster API: ${apiUrl}`)
    console.log(`Seeded project key:     ${key}`)
    console.log(`Mid-run moment (?at):   ?at=${MOCK_MOMENT}  (#5 in flight, 4 delivered)`)
    console.log(`Starting Vite HMR dev server...\n`)
  } else {
    console.log(`\nSeeded Drillmaster viewer running (4 stages, branching, 8 work items, measures, changes, complaints):\n`)
    console.log(`  Live (all 8 delivered): ${apiUrl}/#/p/${key}/workflow`)
    console.log(`  Mid-run (#5 in flight): ${apiUrl}/#/p/${key}/workflow?at=${MOCK_MOMENT}`)
    console.log(`  Process (branching):    ${apiUrl}/#/p/${key}/process`)
    console.log(`  Work items:             ${apiUrl}/#/p/${key}/items`)
    console.log(`  Changes:                ${apiUrl}/#/p/${key}/changes`)
    console.log(`  Complaints:             ${apiUrl}/#/p/${key}/complaints`)
    console.log(`\nPress Ctrl+C to stop and remove the temporary demo home.\n`)
  }
}

daemon.stdout.setEncoding('utf8')
daemon.stderr.setEncoding('utf8')
daemon.stdout.on('data', onDaemonOutput)
daemon.stderr.on('data', (chunk) => {
  onDaemonOutput(chunk)
  if (!/serves project .* at http:\/\/127\.0\.0\.1:\d+/.test(chunk)) process.stderr.write(chunk)
})
