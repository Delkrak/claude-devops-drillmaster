#!/usr/bin/env node
// A sandbox to test this checkout's plugin build in real Claude Code: a throwaway project with its
// own Drillmaster home and repository, so nothing touches Owner's own projects.
//
//   node server/scripts/sandbox.mjs create <dir> [--worktree] [--plain] [--objective <text>] [--seed [--history <items>]] [--reviewer <value>]
//   node server/scripts/sandbox.mjs start  <dir> [--where project|worktree|plain] [--continue] [--reviewer <value>] [--plugin <dir>]
//   node server/scripts/sandbox.mjs stop   <dir>
//   node server/scripts/sandbox.mjs remove <dir>
//
// create: <dir>/project, a git repository set up as a Drillmaster project (its .drillmaster
//   committed); --worktree adds <dir>/project-worktree, a git worktree of it; --plain adds
//   <dir>/not-a-project, a plain folder. --seed gives the project workflow 1.0.0 from
//   sandbox-seed.json (plan, build and deliver), staged, handed in, approved by its number and
//   applied through the plugin's own tools and hooks; it asks the real reviewer (claude) unless
//   --reviewer says otherwise, and takes a minute or two. --history <items> then adds that many
//   delivered work items, each through the whole seeded workflow with about 100 work traces (1 KB
//   each), as a long-lived project has (issue #59): 900 items make a log of about 100 MB.
// start: Claude in one of those folders, with this checkout as the plugin (--plugin-dir) and the
//   sandbox's home as DRILLMASTER_HOME. It asks the real reviewer (claude), as Owner's own
//   sessions do, unless --reviewer says otherwise (--reviewer none turns it off: then nothing
//   can be staged, since only the reviewer reads Owner's words). --plugin <dir> starts it on the
//   plugin build in <dir> instead of the one that made the sandbox (a sandbox made with an older
//   build, started on this one).
// stop: stops the sandbox project's Drillmaster server, only when it answers as that server.
// remove: stops the server and deletes <dir>, only when create made it.
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

const REPO = path.resolve(import.meta.dirname, '../..')
const CLI = path.join(REPO, 'server', 'bundle', 'cli.js')
const SCRIPT = path.join(REPO, 'server', 'scripts', 'sandbox.mjs')
const SEED = path.join(REPO, 'server', 'scripts', 'sandbox-seed.json')
const HOOK = path.join(REPO, 'scripts', 'hook.mjs')
const MARKER = 'sandbox.json'
const FOLDERS = { project: 'project', worktree: 'project-worktree', plain: 'not-a-project' }

const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=sandbox', '-c', 'user.email=sandbox@example.com', '-c', 'core.autocrlf=false', ...args], { cwd, stdio: 'pipe' })
const homeOf = (dir) => path.join(dir, 'home')

function readSandbox(dir) {
  const marker = path.join(dir, MARKER)
  if (!existsSync(marker)) throw new Error(`${dir} is not a sandbox: it has no ${MARKER}. Make one with: node ${SCRIPT} create ${dir}`)
  return JSON.parse(readFileSync(marker, 'utf8'))
}

async function create(dir, { worktree, plain, objective, seed, reviewer, history }) {
  const items = history === undefined ? 0 : Number(history)
  if (history !== undefined && !(Number.isInteger(items) && items > 0)) throw new Error(`--history takes a number of work items, not ${history}.`)
  if (items && !seed) throw new Error('--history adds work items that went through the seed workflow: use it with --seed.')
  if (existsSync(dir) && readdirSync(dir).length) throw new Error(`${dir} exists and isn't empty: pick another folder, or remove that sandbox first.`)
  const project = path.join(dir, FOLDERS.project)
  const repository = path.join(dir, 'drillmaster.git')
  mkdirSync(homeOf(dir), { recursive: true })
  mkdirSync(project, { recursive: true })
  writeFileSync(path.join(dir, MARKER), JSON.stringify({ plugin: REPO, created: new Date().toISOString() }, null, 2) + '\n')
  git(dir, 'init', '--quiet', '--bare', '--initial-branch=main', repository)
  git(project, 'init', '--quiet', '--initial-branch=main')
  writeFileSync(path.join(project, 'README.md'), '# Drillmaster sandbox project\n')
  git(project, 'add', '.')
  git(project, 'commit', '--quiet', '-m', 'initial')
  execFileSync(
    process.execPath,
    [CLI, 'init', '--objective', objective ?? 'Ship small, reviewed changes', '--measure', 'gate_rejections_per_item', '--repository', repository, '--folder', 'project', '--project', project],
    { env: { ...process.env, DRILLMASTER_HOME: homeOf(dir), DRILLMASTER_REVIEWER: 'none' }, stdio: 'pipe' },
  )
  git(project, 'add', '.drillmaster')
  git(project, 'commit', '--quiet', '-m', 'Drillmaster set up')
  if (worktree) git(project, 'worktree', 'add', '--quiet', path.join(dir, FOLDERS.worktree), '-b', 'sandbox-worktree')
  if (plain) mkdirSync(path.join(dir, FOLDERS.plain))
  if (seed) await seedWorkflow(dir, reviewer ?? 'claude')
  if (items) await writeHistory(dir, items)
  const server = serverInfo(dir)
  console.log(`Sandbox made in ${dir}, on the plugin build in ${REPO}${server?.version ? ` (Drillmaster ${server.version})` : ''}.`)
  console.log(`Folders: project${worktree ? ', project-worktree' : ''}${plain ? ', not-a-project' : ''}.`)
  console.log(`Start Claude in it: node ${SCRIPT} start ${dir}`)
}

/**
 * Gives the sandbox project the seed workflow the way Owner and Agent would: the change staged with
 * workflow_stage once Owner asked for it in Owner's words, handed in for the reviewer's review, approved in Owner's words naming the hand-in
 * (through the UserPromptSubmit hook, marked as the seed's), and applied. Then the server stops, so
 * the first session starts it with its own settings.
 */
async function seedWorkflow(dir, reviewer) {
  const { Client } = await import('@modelcontextprotocol/sdk/client/index.js')
  const { StdioClientTransport } = await import('@modelcontextprotocol/sdk/client/stdio.js')
  const project = path.join(dir, FOLDERS.project)
  const env = { ...process.env, DRILLMASTER_HOME: homeOf(dir), CLAUDE_PROJECT_DIR: project, DRILLMASTER_REVIEWER: reviewer, DRILLMASTER_BROWSER: 'none' }
  const ownerSays = (prompt) => execFileSync(process.execPath, [HOOK, 'UserPromptSubmit'], { input: JSON.stringify({ session_id: 'sandbox-seed', cwd: project, prompt }), env, stdio: ['pipe', 'pipe', 'pipe'] })
  // init left the server running with the reviewer off: the seed's session starts its own.
  await stop(dir, { quiet: true })
  const client = new Client({ name: 'sandbox-seed', version: '0' })
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [CLI, 'mcp'], cwd: project, env, stderr: 'ignore' }))
  try {
    const stage = async (args) => {
      const result = await client.callTool({ name: 'workflow_stage', arguments: args }, undefined, { timeout: 600_000 })
      const text = result.content?.[0]?.text ?? ''
      if (result.isError) throw new Error(`Seeding the workflow failed at ${args.action}: ${text}`)
      return JSON.parse(text)
    }
    const { change } = JSON.parse(readFileSync(SEED, 'utf8'))
    console.log('Seeding workflow 1.0.0: staging it, and asking the reviewer to review the hand-in...')
    // The first tool call starts the session's server; Owner's words reach it only once it runs.
    await stage({ action: 'show' })
    ownerSays('Sandbox seed: yes, change the workflow to a starting workflow of plan, build and deliver.')
    await stage({ action: 'add', ...change })
    const { hand_in } = await stage({ action: 'hand_in' })
    ownerSays(`Sandbox seed: yes to hand-in ${hand_in.n}.`)
    const applied = await stage({ action: 'apply' })
    console.log(`Seeded workflow ${applied.workflow_version} (hand-in ${applied.hand_in}).`)
  } finally {
    await client.close()
  }
  await stop(dir, { quiet: true })
}

/** Adds `items` delivered work items to the seeded sandbox's log, its server stopped (see sandboxHistory.ts). */
async function writeHistory(dir, items) {
  const { register } = await import('tsx/esm/api')
  register()
  const { writeHistory } = await import(pathToFileURL(path.join(REPO, 'server', 'scripts', 'sandboxHistory.ts')).href)
  const projects = path.join(homeOf(dir), 'projects')
  const [key] = readdirSync(projects)
  console.log(`Writing a history of ${items} delivered work items...`)
  const written = await writeHistory(path.join(projects, key, 'events.jsonl'), items)
  console.log(`The project's log holds ${written.events} events.`)
}

/** The sandbox project's daemon.json, once its server has run. */
function serverInfo(dir) {
  const projects = path.join(homeOf(dir), 'projects')
  if (!existsSync(projects)) return undefined
  for (const key of readdirSync(projects)) {
    const file = path.join(projects, key, 'daemon.json')
    if (existsSync(file)) return { key, ...JSON.parse(readFileSync(file, 'utf8')) }
  }
  return undefined
}

const answers = (url) => fetch(`${url}/health`, { signal: AbortSignal.timeout(2000) }).then((response) => response.json(), () => undefined)

/** Whether a process with this pid still runs (signal 0 only checks). */
function isAlive(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return error.code === 'EPERM'
  }
}

async function stop(dir, { quiet = false } = {}) {
  readSandbox(dir)
  const info = serverInfo(dir)
  const health = info && (await answers(info.url))
  // Only the process that answers as this sandbox's server: its port may have gone to another.
  if (!health || health.name !== 'drillmaster' || health.project !== info.key || health.pid !== info.pid) {
    if (!quiet) console.log("The sandbox's Drillmaster server isn't running.")
    return
  }
  process.kill(info.pid)
  // Until it is done, not only until it stops answering: after closing its port it still finishes
  // its work and deletes its daemon.json, and a file vanishing under remove's rmSync makes Node 24's
  // rmSync return early, leaving the sandbox in place. Done: its daemon.json no longer names it and
  // the .stale it moved the file to on its way out is gone too (its last acts on a SIGTERM), or it is
  // gone (Windows ends it at once, leaving the file).
  const staleOf = path.join(homeOf(dir), 'projects', info.key, `daemon.json.${info.pid}.stale`)
  const done = () => (serverInfo(dir)?.pid !== info.pid && !existsSync(staleOf)) || !isAlive(info.pid)
  const deadline = Date.now() + 10_000
  while (Date.now() < deadline && !done()) await new Promise((resolve) => setTimeout(resolve, 100))
  if (!done()) throw new Error(`The sandbox's Drillmaster server (pid ${info.pid}) did not stop within 10s.`)
  if (!quiet) console.log(`Stopped the sandbox's Drillmaster server (pid ${info.pid}).`)
}

async function remove(dir) {
  readSandbox(dir)
  await stop(dir)
  // rmSync can return without an error and leave the folder, when something in it vanishes meanwhile.
  for (let attempt = 0; attempt < 3 && existsSync(dir); attempt++) rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
  if (existsSync(dir)) throw new Error(`Could not remove the sandbox ${dir}: something in it is still in use.`)
  console.log(`Removed the sandbox ${dir}.`)
}

/** The plugin build in a folder named on the command line: absolute, and holding a plugin. */
function pluginBuildIn(folder) {
  const plugin = path.resolve(folder)
  if (!existsSync(path.join(plugin, '.claude-plugin', 'plugin.json'))) throw new Error(`${plugin} holds no plugin: it has no .claude-plugin/plugin.json.`)
  return plugin
}

function start(dir, { where = 'project', continue: resume, reviewer, plugin: pluginOption }) {
  const made = readSandbox(dir)
  const plugin = pluginOption ? pluginBuildIn(pluginOption) : made.plugin
  if (!FOLDERS[where]) throw new Error(`--where is project, worktree or plain, not ${where}.`)
  const folder = path.join(dir, FOLDERS[where])
  if (!existsSync(folder)) throw new Error(`This sandbox has no ${FOLDERS[where]} folder: make the sandbox with create --${where}.`)
  // On Windows claude is a .cmd, run through the shell: quote what has spaces.
  const quote = (arg) => (process.platform === 'win32' && /\s/.test(arg) ? `"${arg}"` : arg)
  const args = ['--plugin-dir', plugin, ...(resume ? ['--continue'] : [])].map(quote)
  console.log(`Starting Claude in ${folder}, on the plugin build in ${plugin}, with the reviewer ${reviewer ?? 'claude'}...`)
  const claude = spawn('claude', args, {
    cwd: folder,
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, DRILLMASTER_HOME: homeOf(dir), DRILLMASTER_REVIEWER: reviewer ?? 'claude' },
  })
  claude.on('exit', (code) => (process.exitCode = code ?? 0))
}

async function main(argv) {
  const [command, ...rest] = argv
  const { values, positionals } = parseArgs({
    args: rest,
    allowPositionals: true,
    options: {
      worktree: { type: 'boolean' },
      plain: { type: 'boolean' },
      objective: { type: 'string' },
      where: { type: 'string' },
      continue: { type: 'boolean' },
      reviewer: { type: 'string' },
      seed: { type: 'boolean' },
      plugin: { type: 'string' },
      history: { type: 'string' },
    },
  })
  if (!positionals[0]) throw new Error(`Usage: node ${SCRIPT} create|start|stop|remove <dir> [options]`)
  const dir = path.resolve(positionals[0])
  switch (command) {
    case 'create':
      return create(dir, values)
    case 'start':
      return start(dir, values)
    case 'stop':
      return stop(dir)
    case 'remove':
      return remove(dir)
    default:
      throw new Error(`Unknown command: ${command}. Use create, start, stop or remove.`)
  }
}

main(process.argv.slice(2)).catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
