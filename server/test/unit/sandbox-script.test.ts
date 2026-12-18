import { execFile, execFileSync, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { applyStagedChanges } from '../../src/core/stage.js'
import { migrateWorkflow } from '../../src/core/workflow.js'
import { folderKey } from '../../src/adapters/projects.js'
import { JsonlStore } from '../../src/adapters/stores.js'
import { Drillmaster } from '../../src/app.js'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { writeHistory } from '../../scripts/sandboxHistory.js'
import { seedWorkflow, tempDir, testPorts } from '../helpers.js'

// The sandbox script Owner tests a PR with: made from this checkout's bundle, stopped and removed.

const SCRIPT = path.resolve(import.meta.dirname, '../../scripts/sandbox.mjs')
let root: Awaited<ReturnType<typeof tempDir>>
let sandbox: string

const run = (...args: string[]) => runWith({}, ...args)
/** For a test that stops a real server through the script: its stop waits up to 30 s for the server's work. */
const REAL_STOP_TEST_MS = 60_000
const runWith = (env: NodeJS.ProcessEnv, ...args: string[]) => {
  try {
    return { out: execFileSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', stdio: 'pipe', env: { ...process.env, ...env } }), failed: false }
  } catch (error) {
    const failure = error as { stdout: string; stderr: string }
    return { out: `${failure.stdout}${failure.stderr}`, failed: true }
  }
}
/**
 * As runWith, without blocking this process: the stand-in servers are its children, and on Linux and
 * macOS a child that exited stays a zombie, one `kill(pid, 0)` still finds, until its parent reaps it,
 * which a parent blocked in execFileSync cannot.
 */
const runWithAsync = (env: NodeJS.ProcessEnv, ...args: string[]) =>
  new Promise<{ out: string; failed: boolean }>((resolve) =>
    execFile(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', env: { ...process.env, ...env } }, (error, stdout, stderr) => resolve({ out: `${stdout}${stderr}`, failed: error !== null })),
  )
const daemon = () => {
  const projects = path.join(sandbox, 'home', 'projects')
  const [key] = readdirSync(projects)
  return JSON.parse(readFileSync(path.join(projects, key!, 'daemon.json'), 'utf8')) as { url: string; pid: number }
}
const answers = (url: string) => fetch(`${url}/health`).then(() => true, () => false)
const isAlive = (pid: number) => {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}
/** Done stopping: its daemon.json no longer names it (its last act on a SIGTERM), or it is gone (Windows ends it at once). */
const doneStopping = (pid: number) => daemonFileOrNone()?.pid !== pid || !isAlive(pid)
const daemonFileOrNone = () => {
  try {
    return daemon()
  } catch {
    return undefined
  }
}

beforeAll(async () => {
  root = await tempDir('sandbox-script')
  sandbox = path.join(root.dir, 'sandbox')
})

afterAll(async () => {
  if (existsSync(sandbox)) run('remove', sandbox)
  await root.remove()
})

describe("the sandbox's seed workflow", () => {
  it('applies to a new project as workflow 1.0.0: plan, build and deliver', () => {
    const { change } = JSON.parse(readFileSync(path.resolve(import.meta.dirname, '../../scripts/sandbox-seed.json'), 'utf8'))
    const empty = migrateWorkflow({ version: '0.0.0', objective: { text: 'o', measures: ['gate_rejections_per_item'] }, stages: [], policies: [], inputs: [], tool_captures: [], experiments: [] } as never)
    const { workflow } = applyStagedChanges(empty, [{ ...change, added_by: 'seed' }])
    expect(workflow.version).toBe('1.0.0')
    expect(workflow.labels.map((label) => label.name)).toEqual(['bug', 'ui', 'docs'])
    expect(workflow.stages.map((stage) => [stage.name, stage.steps.length])).toEqual([['plan', 3], ['build', 3], ['deliver', 2]])
  })
})

describe('the history --history writes on a seeded sandbox (issue #59)', () => {
  it('adds delivered work items, each through the whole seed workflow, after the seed and before now', async () => {
    const { change } = JSON.parse(readFileSync(path.resolve(import.meta.dirname, '../../scripts/sandbox-seed.json'), 'utf8'))
    const empty = migrateWorkflow({ version: '0.0.0', objective: { text: 'o', measures: ['gate_rejections_per_item'] }, stages: [], policies: [], inputs: [], tool_captures: [], experiments: [] } as never)
    const { workflow } = applyStagedChanges(empty, [{ ...change, added_by: 'seed' }])
    const dir = path.join(root.dir, 'history-project')
    const seeded = testPorts()
    await seedWorkflow(seeded, dir, workflow)
    const projectsRoot = path.join(root.dir, 'history-home')
    const file = path.join(projectsRoot, folderKey(dir), 'events.jsonl')
    await mkdir(path.dirname(file), { recursive: true })
    const seed = await seeded.store.read(folderKey(dir))
    await writeFile(file, seed.map((event) => JSON.stringify(event)).join('\n') + '\n')

    const before = Date.now()
    expect(await writeHistory(file, 3, 10)).toMatchObject({ items: 3 })
    const lines = readFileSync(file, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line) as DrillmasterEvent)
    expect(lines.slice(0, seed.length)).toEqual(seed)
    const times = lines.map((event) => Date.parse(event.at))
    expect(times).toEqual([...times].sort((a, b) => a - b))
    expect(times.at(-1)).toBeLessThan(before)

    // A server reading it, in the checking mode: the seed's workflow, and three items delivered through it.
    const app = new Drillmaster({ ...testPorts(), store: new JsonlStore(projectsRoot) }, { checkLog: true })
    const state = await app.state(dir)
    expect(state.workflow?.version).toBe('1.0.0')
    const items = Object.values(state.workItems)
    expect(items.map((item) => [item.key, item.status])).toEqual([['#1', 'delivered'], ['#2', 'delivered'], ['#3', 'delivered']])
    expect(new Set(items.map((item) => item.work_item_id)).size).toBe(3)
    expect(items.every((item) => item.traces >= 10)).toBe(true)
    const passed = (stage: number) => workflow.stages[stage - 1]!.steps.filter((step) => !step.if).map((step) => step.guid)
    for (const item of items) expect(item.passed_step_guids).toEqual(expect.arrayContaining([...passed(1), ...passed(3)]))
  }, 60_000)
})

describe('server/scripts/sandbox.mjs', () => {
  it('makes a sandbox: a project with .drillmaster committed, a worktree of it, a plain folder, its own home', async () => {
    const made = run('create', sandbox, '--worktree', '--plain')
    expect(made.failed).toBe(false)
    expect(made.out).toContain(`Sandbox made in ${sandbox}`)
    const drillmaster = JSON.parse(readFileSync(path.join(sandbox, 'project', '.drillmaster'), 'utf8'))
    expect(drillmaster).toEqual({ drillmaster_repository: path.join(sandbox, 'drillmaster.git'), folder: 'project' })
    expect(execFileSync('git', ['ls-files', '.drillmaster'], { cwd: path.join(sandbox, 'project'), encoding: 'utf8' }).trim()).toBe('.drillmaster')
    expect(existsSync(path.join(sandbox, 'project-worktree', '.drillmaster'))).toBe(true)
    expect(readdirSync(path.join(sandbox, 'not-a-project'))).toEqual([])
    expect(await answers(daemon().url)).toBe(true)
  })

  /** Runs start with a stand-in for claude on the PATH, which says which reviewer and which arguments it was given. */
  const startWithStandIn = async (...args: string[]) => {
    const bin = path.join(root.dir, 'bin')
    await mkdir(bin, { recursive: true })
    await writeFile(path.join(bin, 'claude.cmd'), '@echo reviewer=%DRILLMASTER_REVIEWER% args=%*\r\n')
    await writeFile(path.join(bin, 'claude'), '#!/bin/sh\necho "reviewer=$DRILLMASTER_REVIEWER args=$*"\n', { mode: 0o755 })
    try {
      return { out: execFileSync(process.execPath, [SCRIPT, 'start', sandbox, ...args], { encoding: 'utf8', stdio: 'pipe', env: { ...process.env, PATH: `${bin}${path.delimiter}${process.env.PATH}`, DRILLMASTER_REVIEWER: '' } }), failed: false }
    } catch (error) {
      const failure = error as { stdout: string; stderr: string }
      return { out: `${failure.stdout}${failure.stderr}`, failed: true }
    }
  }

  it('starts Claude with the real reviewer unless --reviewer says otherwise', async () => {
    expect((await startWithStandIn()).out).toContain('reviewer=claude')
    expect((await startWithStandIn('--reviewer', 'none')).out).toContain('reviewer=none')
  })

  it('starts Claude on the plugin build that made the sandbox, or on the one --plugin names, as an absolute folder', async () => {
    const repository = path.resolve(import.meta.dirname, '../../..')
    const unquoted = (out: string) => out.replaceAll('"', '')
    expect(unquoted((await startWithStandIn()).out)).toContain(`--plugin-dir ${repository}`)
    const other = path.join(root.dir, 'other build')
    await mkdir(path.join(other, '.claude-plugin'), { recursive: true })
    await writeFile(path.join(other, '.claude-plugin', 'plugin.json'), '{"name":"drillmaster"}')
    const started = await startWithStandIn('--plugin', path.relative(process.cwd(), other))
    expect(started.failed).toBe(false)
    expect(unquoted(started.out)).toContain(`--plugin-dir ${other}`)
    expect(started.out).toContain(`on the plugin build in ${other}`)
  })

  it('refuses a --plugin folder that holds no plugin', async () => {
    const empty = path.join(root.dir, 'no-plugin')
    await mkdir(empty, { recursive: true })
    const refused = await startWithStandIn('--plugin', empty)
    expect(refused.failed).toBe(true)
    expect(refused.out).toContain(`${empty} holds no plugin: it has no .claude-plugin/plugin.json.`)
    expect(refused.out).not.toContain('args=')
  })

  it('takes --history only as a number of work items, and only with --seed', () => {
    for (const [args, refusal] of [
      [['--history', '5'], /use it with --seed/],
      [['--seed', '--history', 'many'], /takes a number of work items, not many/],
    ] as const) {
      const other = path.join(root.dir, 'refused')
      const made = run('create', other, ...args)
      expect(made.failed).toBe(true)
      expect(made.out).toMatch(refusal)
      expect(existsSync(other)).toBe(false)
    }
  })

  it("won't make a sandbox in a folder that holds something", () => {
    const again = run('create', sandbox)
    expect(again.failed).toBe(true)
    expect(again.out).toMatch(/exists and isn't empty/)
  })

  it("stops the sandbox's server, and says so when it isn't running", async () => {
    const { url, pid } = daemon()
    expect(run('stop', sandbox).out).toMatch(/Stopped the sandbox's Drillmaster server \(pid \d+\)/)
    // Stopped means done, not only no longer answering: it deletes its daemon.json on the way out.
    expect(doneStopping(pid)).toBe(true)
    expect(await answers(url)).toBe(false)
    expect(run('stop', sandbox).out).toContain("The sandbox's Drillmaster server isn't running.")
  }, REAL_STOP_TEST_MS)

  describe('with a server still finishing its work', () => {
    let other: string
    beforeAll(() => {
      other = path.join(root.dir, 'busy-sandbox')
      expect(run('create', other).failed).toBe(false)
      // create sets the project up through its own server: stopped, so only the stand-in answers.
      expect(run('stop', other).failed).toBe(false)
    })
    afterAll(() => {
      run('remove', other)
    })

    /**
     * A stand-in of the sandbox's server, answering /health as its project's: a stop request with
     * its token makes it stop answering, then exit after `workMs`, or (with `runsOn`) run on.
     */
    async function busyServer({ workMs = 0, runsOn = false }: { workMs?: number; runsOn?: boolean }) {
      const key = 'standin-key'
      const token = randomBytes(32).toString('hex')
      const done = path.join(root.dir, `done-${Date.now()}`)
      const script = `
        const fs = require('fs')
        setInterval(() => {}, 1000)
        const server = require('http').createServer((q, s) => {
          if (q.method === 'POST' && q.url === '/stop') {
            s.writeHead(202)
            return s.end('{}', () => {
              server.close()
              server.closeAllConnections()
              if (!process.env.RUNS_ON) setTimeout(() => { fs.writeFileSync(process.env.DONE, ''); process.exit(0) }, Number(process.env.WORK_MS))
            })
          }
          s.end(JSON.stringify({ name: 'drillmaster', version: '0.0.0', pid: process.pid, project: process.env.KEY }))
        }).listen(0, '127.0.0.1', function () { console.log(this.address().port) })
      `
      const child = spawn(process.execPath, ['-e', script], { stdio: ['ignore', 'pipe', 'ignore'], env: { ...process.env, KEY: key, WORK_MS: String(workMs), RUNS_ON: runsOn ? '1' : '', DONE: done } })
      const exit = new Promise((resolve) => child.on('exit', resolve))
      const port = await new Promise<string>((resolve) => child.stdout!.once('data', (data) => resolve(String(data).trim())))
      await mkdir(path.join(other, 'home', 'projects', key), { recursive: true })
      await writeFile(path.join(other, 'home', 'projects', key, 'daemon.json'), JSON.stringify({ port: Number(port), pid: child.pid, url: `http://127.0.0.1:${port}`, version: '0.0.0', stopToken: token }))
      return { child, exit, done: () => existsSync(done) }
    }

    it('stop waits for the server to finish its work and exit', async () => {
      const server = await busyServer({ workMs: 3_000 })
      const stopped = await runWithAsync({}, 'stop', other)
      expect(stopped.failed, stopped.out).toBe(false)
      expect(stopped.out).toMatch(/Stopped the sandbox's Drillmaster server \(pid \d+\)/)
      // It returned only once the work was done and the process gone.
      expect(server.done()).toBe(true)
      await server.exit
    }, 60_000)

    it('stop and remove refuse past their bound, killing nothing and deleting nothing, a second time too', async () => {
      const server = await busyServer({ runsOn: true })
      try {
        for (const command of ['stop', 'remove', 'remove']) {
          const refused = await runWithAsync({ DRILLMASTER_SANDBOX_STOP_MS: '1000' }, command, other)
          expect(refused.failed, refused.out).toBe(true)
          expect(refused.out).toMatch(/still finishing its work after 1s: nothing was killed or removed/)
          expect(existsSync(path.join(other, 'project'))).toBe(true)
          expect(isAlive(server.child.pid!)).toBe(true)
        }
      } finally {
        server.child.kill()
        await server.exit
      }
    }, 60_000)
  })

  it('refuses to remove a folder it did not make', async () => {
    const other = path.join(root.dir, 'not-a-sandbox')
    await mkdir(other)
    await writeFile(path.join(other, 'keep.txt'), 'keep')
    const refused = run('remove', other)
    expect(refused.failed).toBe(true)
    expect(refused.out).toMatch(/is not a sandbox/)
    expect(existsSync(path.join(other, 'keep.txt'))).toBe(true)
  })

  it('removes the sandbox, stopping its server first', async () => {
    execFileSync(process.execPath, [path.resolve(import.meta.dirname, '../../bundle/cli.js'), 'inspect', '--project', path.join(sandbox, 'project')], {
      env: { ...process.env, DRILLMASTER_HOME: path.join(sandbox, 'home'), DRILLMASTER_REVIEWER: 'none' },
      stdio: 'pipe',
    })
    const { url } = daemon()
    expect(await answers(url)).toBe(true)
    const removed = run('remove', sandbox)
    expect(removed.failed, removed.out).toBe(false)
    expect(removed.out).toContain('Stopped the sandbox')
    expect(removed.out).toContain(`Removed the sandbox ${sandbox}.`)
    expect(existsSync(sandbox)).toBe(false)
    expect(await answers(url)).toBe(false)
  }, REAL_STOP_TEST_MS)
})
