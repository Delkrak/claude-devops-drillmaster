#!/usr/bin/env node
// A sandbox to test this checkout's plugin build in real Claude Code: a throwaway project with its
// own Drillmaster home and repository, so nothing touches Owner's own projects.
//
//   node server/scripts/sandbox.mjs create <dir> [--worktree] [--plain] [--objective <text>]
//   node server/scripts/sandbox.mjs start  <dir> [--where project|worktree|plain] [--continue] [--reviewer <value>]
//   node server/scripts/sandbox.mjs stop   <dir>
//   node server/scripts/sandbox.mjs remove <dir>
//
// create: <dir>/project, a git repository set up as a Drillmaster project (its .drillmaster
//   committed); --worktree adds <dir>/project-worktree, a git worktree of it; --plain adds
//   <dir>/not-a-project, a plain folder.
// start: Claude in one of those folders, with this checkout as the plugin (--plugin-dir) and the
//   sandbox's home as DRILLMASTER_HOME. The reviewer is off unless --reviewer says otherwise.
// stop: stops the sandbox project's Drillmaster server, only when it answers as that server.
// remove: stops the server and deletes <dir>, only when create made it.
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'

const REPO = path.resolve(import.meta.dirname, '../..')
const CLI = path.join(REPO, 'server', 'bundle', 'cli.js')
const SCRIPT = path.join(REPO, 'server', 'scripts', 'sandbox.mjs')
const MARKER = 'sandbox.json'
const FOLDERS = { project: 'project', worktree: 'project-worktree', plain: 'not-a-project' }

const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=sandbox', '-c', 'user.email=sandbox@example.com', '-c', 'core.autocrlf=false', ...args], { cwd, stdio: 'pipe' })
const homeOf = (dir) => path.join(dir, 'home')

function readSandbox(dir) {
  const marker = path.join(dir, MARKER)
  if (!existsSync(marker)) throw new Error(`${dir} is not a sandbox: it has no ${MARKER}. Make one with: node ${SCRIPT} create ${dir}`)
  return JSON.parse(readFileSync(marker, 'utf8'))
}

function create(dir, { worktree, plain, objective }) {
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
  const server = serverInfo(dir)
  console.log(`Sandbox made in ${dir}, on the plugin build in ${REPO}${server?.version ? ` (Drillmaster ${server.version})` : ''}.`)
  console.log(`Folders: project${worktree ? ', project-worktree' : ''}${plain ? ', not-a-project' : ''}.`)
  console.log(`Start Claude in it: node ${SCRIPT} start ${dir}`)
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

async function stop(dir) {
  readSandbox(dir)
  const info = serverInfo(dir)
  const health = info && (await answers(info.url))
  // Only the process that answers as this sandbox's server: its port may have gone to another.
  if (!health || health.name !== 'drillmaster' || health.project !== info.key || health.pid !== info.pid) {
    console.log("The sandbox's Drillmaster server isn't running.")
    return
  }
  process.kill(info.pid)
  const deadline = Date.now() + 10_000
  while (Date.now() < deadline && (await answers(info.url))) await new Promise((resolve) => setTimeout(resolve, 100))
  console.log(`Stopped the sandbox's Drillmaster server (pid ${info.pid}).`)
}

async function remove(dir) {
  readSandbox(dir)
  await stop(dir)
  rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
  console.log(`Removed the sandbox ${dir}.`)
}

function start(dir, { where = 'project', continue: resume, reviewer }) {
  const { plugin } = readSandbox(dir)
  if (!FOLDERS[where]) throw new Error(`--where is project, worktree or plain, not ${where}.`)
  const folder = path.join(dir, FOLDERS[where])
  if (!existsSync(folder)) throw new Error(`This sandbox has no ${FOLDERS[where]} folder: make the sandbox with create --${where}.`)
  // On Windows claude is a .cmd, run through the shell: quote what has spaces.
  const quote = (arg) => (process.platform === 'win32' && /\s/.test(arg) ? `"${arg}"` : arg)
  const args = ['--plugin-dir', plugin, ...(resume ? ['--continue'] : [])].map(quote)
  console.log(`Starting Claude in ${folder}, on the plugin build in ${plugin}...`)
  const claude = spawn('claude', args, {
    cwd: folder,
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, DRILLMASTER_HOME: homeOf(dir), DRILLMASTER_REVIEWER: reviewer ?? 'none' },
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
