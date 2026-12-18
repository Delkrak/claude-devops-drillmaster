import { execFileSync, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { projectKey } from '../../src/adapters/projects.js'
import { GitRepository } from '../../src/adapters/gitRepository.js'
import { RepositoryPublisher } from '../../src/adapters/repositoryPublisher.js'
import { workflowZero } from '../../src/core/workflow.js'
import { projectServerInfoFile, runningProjectServerOf } from '../../src/projectLocator.js'
import { CannotServeProject, findOrStartProjectServer, nodeArgsFrom, ownBuildServes, pinnedVersion, pinStanding, serverCommandFor, stopProjectServer, upgradeProject, type StartCommand } from '../../src/projectServer.js'
import { VERSION } from '../../src/version.js'
import { Drillmaster } from '../../src/app.js'
import { fromSources, OBJECTIVE, pinByHand, tempDir, testPorts } from '../helpers.js'

const SERVER_DIR = path.resolve(import.meta.dirname, '../..')
/** How late the losing start of a race starts its server (issue: a late loser announced itself after the winner stopped). */
const LATE_START_MS = 2_500
let root: Awaited<ReturnType<typeof tempDir>>
let env: NodeJS.ProcessEnv
let work: string
let place: { url: string; folder: string }
let key: string
const git = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
const [MAJOR, MINOR, PATCH] = VERSION.split('.').map(Number) as [number, number, number]


/** A stand-in for a project's server of another version: it answers /health as that project's server. */
async function standInServer(version: string) {
  const standIn = spawn(process.execPath, ['-e', `require('http').createServer((q, s) => s.end(JSON.stringify({ name: 'drillmaster', version: '${version}', pid: process.pid, project: '${key}' }))).listen(0, '127.0.0.1', function () { console.log(this.address().port) })`], { stdio: ['ignore', 'pipe', 'ignore'] })
  const port = await new Promise<string>((resolve) => standIn.stdout!.once('data', (data) => resolve(String(data).trim())))
  await mkdir(path.dirname(projectServerInfoFile(key, env)), { recursive: true })
  await writeFile(projectServerInfoFile(key, env), JSON.stringify({ port: Number(port), pid: standIn.pid, url: `http://127.0.0.1:${port}`, version }))
  const exited = new Promise((resolve) => standIn.on('exit', resolve))
  return { standIn, url: `http://127.0.0.1:${port}`, exited }
}


/**
 * A stand-in server that stops as a real one does on a stop request (`POST /stop` with the token its
 * daemon.json holds), or on SIGTERM: it stops answering, finishes its work for `workMs`, then exits
 * with code 0; with `runsOn`, it stops answering and runs on. Each stop adds a line to its marker
 * file ("stop requested", or "SIGTERM"); with `pinOf`, the pin on main of that repository is added
 * just before it exits.
 */
async function stoppingStandIn({ workMs = 1_500, runsOn = false, pinOf }: { workMs?: number; runsOn?: boolean; pinOf?: string } = {}) {
  const stopToken = randomBytes(32).toString('hex')
  const marker = path.join(root.dir, `stand-in-${Date.now()}-${Math.random().toString(36).slice(2)}.log`)
  const script = `
    const fs = require('fs')
    let terms = 0
    const stop = (how) => {
      fs.appendFileSync(process.env.MARKER, how + '\\n')
      if (++terms > 1) return
      server.close()
      server.closeAllConnections()
      if (process.env.RUNS_ON) return
      setTimeout(() => {
        if (process.env.PIN_OF) fs.appendFileSync(process.env.MARKER, 'pin ' + JSON.parse(require('child_process').execFileSync('git', ['show', 'main:shop/drillmaster.json'], { cwd: process.env.PIN_OF, encoding: 'utf8' })).drillmaster_version + '\\n')
        fs.appendFileSync(process.env.MARKER, 'done\\n')
        process.exit(0)
      }, Number(process.env.WORK_MS))
    }
    // Set before the port is printed: a stop may come as soon as the test reads it.
    process.on('SIGTERM', () => stop('SIGTERM'))
    setInterval(() => {}, 1000)
    const server = require('http').createServer((q, s) => {
      if (q.method === 'POST' && q.url === '/stop') {
        let body = ''
        q.on('data', (chunk) => (body += chunk))
        q.on('end', () => {
          let token
          try { token = JSON.parse(body).token } catch {}
          if (token !== process.env.STOP_TOKEN) { s.writeHead(403); return s.end('{}') }
          s.writeHead(202)
          s.end('{}', () => stop('stop requested'))
        })
        return
      }
      s.end(JSON.stringify({ name: 'drillmaster', version: process.env.VERSION, pid: process.pid, project: process.env.KEY }))
    }).listen(0, '127.0.0.1', function () { console.log(this.address().port) })
  `
  const standIn = spawn(process.execPath, ['-e', script], {
    stdio: ['ignore', 'pipe', 'ignore'],
    env: { ...process.env, MARKER: marker, WORK_MS: String(workMs), RUNS_ON: runsOn ? '1' : '', PIN_OF: pinOf ?? '', VERSION, KEY: key, STOP_TOKEN: stopToken },
  })
  const exit = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve) => standIn.on('exit', (code, signal) => resolve({ code, signal })))
  const port = await new Promise<string>((resolve) => standIn.stdout!.once('data', (data) => resolve(String(data).trim())))
  await mkdir(path.dirname(projectServerInfoFile(key, env)), { recursive: true })
  await writeFile(projectServerInfoFile(key, env), JSON.stringify({ port: Number(port), pid: standIn.pid, url: `http://127.0.0.1:${port}`, version: VERSION, stopToken }))
  const markerLines = async () => (existsSync(marker) ? (await readFile(marker, 'utf8')).split('\n').filter(Boolean) : [])
  return { standIn, pid: standIn.pid!, url: `http://127.0.0.1:${port}`, exit, markerLines }
}

const processRuns = (pid: number) => {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM'
  }
}

/**
 * Whether the child the test started has exited, by its own handle, within a moment: after the stop
 * saw its pid gone, Windows may give that pid to a new process (a git the pin push starts) at once.
 */
const exitedBy = (exit: Promise<unknown>) => Promise.race([exit.then(() => true), new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 2_000))])

/** Waits until no process has this pid, for at most `ms`; whether it is gone. */
async function processGone(pid: number, ms = 15_000) {
  const deadline = Date.now() + ms
  while (processRuns(pid) && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 50))
  return !processRuns(pid)
}

const until = async (done: () => boolean | Promise<boolean>, ms: number) => {
  const deadline = Date.now() + ms
  while (Date.now() < deadline) {
    if (await done()) return true
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  return done()
}

const infoDir = () => path.dirname(projectServerInfoFile(key, env))
/** Every file beside the project's daemon.json, daemon.json included; none while its folder doesn't exist yet. */
const infoFilesNow = async () => (existsSync(infoDir()) ? await readdir(infoDir()) : []).filter((name) => name.startsWith('daemon.json'))
/** The files a claim of this pid keeps beside daemon.json: daemon.json.<pid>.tmp, .stale, .probe, .probe-link. */
const ownFilesOf = async (pid: number) => (await infoFilesNow()).filter((name) => name.startsWith(`daemon.json.${pid}.`))

/**
 * Removes what a server killed outright here left beside daemon.json, once its process is gone: a
 * start that failed, or one killed mid-claim when a wait failed. A kill ends a server at once on
 * Windows (and anywhere before its claim won), so its claim never removes its own .tmp; the claims of
 * later servers remove such files only once they are a minute old. Never used after a graceful stop.
 */
async function removeLeftoversOf(pid: number) {
  expect(await processGone(pid)).toBe(true)
  for (const name of await ownFilesOf(pid)) await rm(path.join(infoDir(), name), { force: true })
}

/**
 * Stops the project's server, if one of this build answers, and fails when the stop leaves anything
 * beside daemon.json. A server answers once it has linked daemon.json, a moment before its claim
 * removes its .tmp, and on Linux SIGTERM ends it at once until its stop handler is set, right after
 * the claim: so the stop waits for the claim to end, and is then graceful. The stop returns once the
 * process has exited, and a graceful stop removes all it wrote: on every OS the server is asked to
 * stop and removes daemon.json itself.
 */
async function stopRealServer() {
  const running = await runningProjectServerOf(key, env)
  const ofThisBuild = running?.version === VERSION
  if (ofThisBuild) expect(await until(async () => !(await ownFilesOf(running.pid)).some((name) => name.endsWith('.tmp')), 5_000)).toBe(true)
  const outcome = await stopProjectServer(key, env)
  if (!ofThisBuild) return
  expect(outcome).toMatchObject({ exited: true })
  expect(processRuns(running.pid)).toBe(false)
  expect(await infoFilesNow()).toEqual([])
}

const pin = (version: string) => pinByHand(place.url, 'shop', version, root.dir)

beforeAll(async () => {
  root = await tempDir('project-server')
  env = { ...process.env, DRILLMASTER_HOME: path.join(root.dir, 'home'), DRILLMASTER_REVIEWER: 'none' }
  place = { url: path.join(root.dir, 'drillmaster.git'), folder: 'shop' }
  key = projectKey(place)
  execFileSync('git', ['init', '--bare', '--quiet', '--initial-branch=main', place.url])
  work = path.join(root.dir, 'work')
  await mkdir(work)
  await writeFile(path.join(work, '.drillmaster'), JSON.stringify({ drillmaster_repository: place.url, folder: place.folder }))
  await RepositoryPublisher.forProject(path.join(root.dir, 'setup-clones'), key, place, 'w_setup').setUp(workflowZero(OBJECTIVE as never), VERSION)
})
afterAll(async () => {
  await stopRealServer()
  await root.remove()
})

describe("which pins this plugin's build serves", () => {
  it('serves its own version and every earlier one of its major, itself', () => {
    expect(ownBuildServes(VERSION)).toBe(true)
    expect(ownBuildServes(`${MAJOR}.${MINOR}.0`)).toBe(true)
    expect(ownBuildServes('0.4.0')).toBe(MAJOR === 0)
    expect(serverCommandFor('0.4.0', 'shop-1')).toMatchObject({ command: process.execPath, args: expect.arrayContaining(['daemon', '--key', 'shop-1']) })
    expect(pinStanding(VERSION)).toBe('current')
    expect(pinStanding('0.4.0')).toBe('behind')
  })

  it("refuses a newer pin, another major, or one it can't run, saying what to do, with no npx", () => {
    expect(() => serverCommandFor(`${MAJOR}.${MINOR}.${PATCH + 1}`, 'shop-1')).toThrow(/newer than this plugin's .*Update the plugin as the Drillmaster README says/)
    expect(() => serverCommandFor(`${MAJOR + 1}.0.0`, 'shop-1')).toThrow(/newer than this plugin's/)
    if (MAJOR > 0) expect(() => serverCommandFor(`${MAJOR - 1}.9.0`, 'shop-1')).toThrow(/another major version .*node ".*cli\.[jt]s" upgrade/)
    expect(() => serverCommandFor('latest', 'shop-1')).toThrow(/"latest" is not a version/)
    expect(() => serverCommandFor('0.2.0', 'shop-1')).toThrow(/Drillmaster 0.2.0 is pinned, but it can't run as the server of one project; 0.3.0 is the first that can/)
  })
})

describe("the server of a project, at the project's pinned version", () => {
  // A test that fails mid-way leaves no server behind for the next one to find.
  afterEach(stopRealServer)

  it("replaces a running server of an earlier version with this build's, when the pin is behind", async () => {
    await pin('0.3.0')
    const old = await standInServer('0.3.0')
    const url = await findOrStartProjectServer({ key, place }, env, fromSources)
    await old.exited
    expect(url).not.toBe(old.url)
    expect(await runningProjectServerOf(key, env)).toMatchObject({ url, version: VERSION })
    await stopRealServer()
  }, 60_000)

  it("gives the session's hook and MCP server, starting at once, one new server, neither stopping the other's", async () => {
    await pin('0.3.0')
    const old = await standInServer('0.3.0')
    // Both settle before anything is asserted, so a failing one leaves no start running on.
    const [first, second] = (await Promise.allSettled([findOrStartProjectServer({ key, place }, env, fromSources), findOrStartProjectServer({ key, place }, env, fromSources)])).map((outcome) => {
      if (outcome.status === 'rejected') throw outcome.reason
      return outcome.value
    })
    await old.exited
    expect(first).toBe(second)
    expect(await runningProjectServerOf(key, env)).toMatchObject({ url: first, version: VERSION })
    await stopRealServer()
  }, 60_000)

  it('leaves no late server behind: a start whose server lost the race stops it, so it never announces itself after the winner stopped', async () => {
    await pin(VERSION)
    // This build's server, started 2.5s late: it is still starting when the other start's server has answered.
    const lateStart: StartCommand = (version, projectKeyOfServer) => {
      const { args } = serverCommandFor(version, projectKeyOfServer)
      const daemonArgs = JSON.stringify(args.slice(args.indexOf('daemon')))
      const cli = pathToFileURL(path.join(SERVER_DIR, 'src', 'cli.ts')).href
      return { command: process.execPath, args: ['--import', 'tsx', '-e', `setTimeout(() => { process.argv = [process.argv[0], 'cli', ...${daemonArgs}]; import(${JSON.stringify(cli)}) }, ${LATE_START_MS})`] }
    }
    const [first, second] = (await Promise.allSettled([findOrStartProjectServer({ key, place }, env, fromSources), findOrStartProjectServer({ key, place }, env, lateStart)])).map((outcome) => {
      if (outcome.status === 'rejected') throw outcome.reason
      return outcome.value
    })
    expect(first).toBe(second)
    await stopRealServer()
    // Long enough for the late server to start and announce itself, had it been left running.
    const deadline = Date.now() + LATE_START_MS + 7_500
    while (Date.now() < deadline) {
      expect(await runningProjectServerOf(key, env)).toBeUndefined()
      await new Promise((resolve) => setTimeout(resolve, 250))
    }
  }, 60_000)

  it('removes what its own server, ended mid-claim when another answered, left beside daemon.json', async () => {
    await pin(VERSION)
    // The server that answers: announced only once this start's own server has begun its claim.
    const other = await standInServer(VERSION)
    const otherInfo = await readFile(projectServerInfoFile(key, env), 'utf8')
    await rm(projectServerInfoFile(key, env))
    let ownPid: number | undefined
    // This start's own server: writes its claim's .tmp, as a claim does first, then the other is announced.
    const midClaim: StartCommand = () => ({
      command: process.execPath,
      args: ['-e', `const fs = require('fs'); fs.writeFileSync(${JSON.stringify(projectServerInfoFile(key, env))} + '.' + process.pid + '.tmp', '{}'); fs.writeFileSync(${JSON.stringify(projectServerInfoFile(key, env))}, ${JSON.stringify(otherInfo)}); setInterval(() => {}, 1000)`],
    })
    try {
      expect(await findOrStartProjectServer({ key, place }, env, midClaim)).toBe(other.url)
      ownPid = (await infoFilesNow()).map((name) => Number(/^daemon\.json\.(\d+)\.tmp$/.exec(name)?.[1])).find(Boolean)
      expect(await infoFilesNow()).toEqual(['daemon.json'])
    } finally {
      other.standIn.kill()
      await other.exited
      await rm(projectServerInfoFile(key, env), { force: true })
      if (ownPid) await removeLeftoversOf(ownPid)
    }
  }, 60_000)

  it("starts this build's server over the daemon.json of a server that died, and takes the file over", async () => {
    await pin(VERSION)
    await writeFile(projectServerInfoFile(key, env), JSON.stringify({ port: 1, pid: 999_999, url: 'http://127.0.0.1:1', version: '0.4.0' }))
    const url = await findOrStartProjectServer({ key, place }, env, fromSources)
    expect(JSON.parse(await readFile(projectServerInfoFile(key, env), 'utf8'))).toMatchObject({ url, version: VERSION })
    await stopRealServer()
  }, 60_000)

  it('fails within seconds when the started server exits, instead of waiting out the start', async () => {
    const started = Date.now()
    await expect(findOrStartProjectServer({ key, place }, env, () => ({ command: process.execPath, args: ['-e', 'process.exit(3)'] }))).rejects.toThrow(/could not start .*code 3/)
    expect(Date.now() - started).toBeLessThan(8_000)
  })

  it('refuses a newer pin at once and leaves a running server of it alone', async () => {
    const newer = `${MAJOR}.${MINOR + 1}.0`
    await pin(newer)
    const running = await standInServer(newer)
    try {
      await expect(findOrStartProjectServer({ key, place }, env, fromSources)).rejects.toBeInstanceOf(CannotServeProject)
      expect(running.standIn.exitCode).toBeNull()
    } finally {
      running.standIn.kill()
    }
  })

  it("stops no process that does not answer as the project's server", async () => {
    const unrelated = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' })
    await writeFile(projectServerInfoFile(key, env), JSON.stringify({ port: 1, pid: unrelated.pid, url: 'http://127.0.0.1:1' }))
    // Neither signalled nor waited for: it does not answer, and the stop was not told it is stopping.
    const started = Date.now()
    expect(await stopProjectServer(key, env)).toMatchObject({ stopped: false })
    expect(Date.now() - started).toBeLessThan(5_000)
    expect(unrelated.exitCode).toBeNull()
    unrelated.kill()
  })

  it('stops the same server twice at once without failing, as the session\'s hook and MCP server may', async () => {
    const old = await standInServer('0.3.0')
    const outcomes = await Promise.all([stopProjectServer(key, env, old.standIn.pid), stopProjectServer(key, env, old.standIn.pid)])
    expect(outcomes.map((outcome) => outcome.exited)).toEqual([true, true])
    expect(outcomes.some((outcome) => outcome.stopped)).toBe(true)
    await old.exited
  })

  it('stops only the server it was asked to, not one that replaced it since', async () => {
    const replaced = await standInServer(VERSION)
    try {
      expect(await stopProjectServer(key, env, (replaced.standIn.pid ?? 0) + 1)).toMatchObject({ stopped: false })
      expect(replaced.standIn.exitCode).toBeNull()
    } finally {
      replaced.standIn.kill()
    }
  })
})

describe("the claim of a project's daemon.json, by real servers", () => {
  const filesBeside = async () => (await readdir(infoDir())).filter((name) => name.startsWith('daemon.json'))
  // A start that fails kills its own server, maybe mid-claim: what it left must not fail the next test.
  afterEach(async () => {
    const pids = new Set((existsSync(infoDir()) ? await readdir(infoDir()) : []).map((name) => Number(/^daemon\.json\.(\d+)\./.exec(name)?.[1])).filter(Boolean))
    for (const pid of pids) await removeLeftoversOf(pid)
  })
  const deadInfo = (pid: number) => JSON.stringify({ port: 1, pid, url: 'http://127.0.0.1:1', version: VERSION })
  const writeInfo = async (content: string) => {
    await mkdir(path.dirname(projectServerInfoFile(key, env)), { recursive: true })
    await writeFile(projectServerInfoFile(key, env), content)
  }

  it('four servers started at once over a dead daemon.json end with one announced, the others exited', async () => {
    await pin(VERSION)
    await writeInfo(deadInfo(999_999))
    const servers = [1, 2, 3, 4].map(() => {
      const { command, args } = fromSources(VERSION, key)
      const child = spawn(command, args, { stdio: 'ignore', env, windowsHide: true })
      const server = { child, exited: false, killed: false, exit: new Promise((resolve) => child.on('exit', resolve)) }
      void server.exit.then(() => (server.exited = true))
      return server
    })
    try {
      // Four servers started from sources each load tsx and compile the server: under load that takes
      // most of 20 s, so the wait is sized well past it. The winner answers once it has linked
      // daemon.json, a moment before its claim ends by removing its own .tmp: wait for that too.
      const claimDone = async () => JSON.stringify(await filesBeside()) === JSON.stringify(['daemon.json'])
      expect(await until(async () => (await runningProjectServerOf(key, env)) !== undefined && servers.filter((server) => server.exited).length === 3 && (await claimDone()), 60_000)).toBe(true)
      const running = await runningProjectServerOf(key, env)
      expect(servers.filter((server) => !server.exited).map((server) => server.child.pid)).toEqual([running!.pid])
      expect(await filesBeside()).toEqual(['daemon.json'])
    } finally {
      await stopRealServer().catch(() => {})
      // A server killed here may be mid-claim, when the wait above failed.
      for (const server of servers) {
        if (server.exited) continue
        server.killed = true
        server.child.kill()
      }
      await Promise.all(servers.map((server) => server.exit))
      for (const server of servers) if (server.killed) await removeLeftoversOf(server.child.pid!)
    }
  }, 120_000)

  it('takes over an empty daemon.json a server left, after waiting for it to be written', async () => {
    await pin(VERSION)
    await writeInfo('')
    const url = await findOrStartProjectServer({ key, place }, env, fromSources)
    expect(JSON.parse(await readFile(projectServerInfoFile(key, env), 'utf8'))).toMatchObject({ url, version: VERSION })
    await stopRealServer()
    expect(await filesBeside()).toEqual([])
  }, 60_000)

  it("takes over a daemon.json whose pid is now another program's, within the start's 15 s", async () => {
    await pin(VERSION)
    const other = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1e9)'], { stdio: 'ignore', windowsHide: true })
    try {
      await writeInfo(deadInfo(other.pid!))
      const url = await findOrStartProjectServer({ key, place }, env, fromSources)
      expect(JSON.parse(await readFile(projectServerInfoFile(key, env), 'utf8'))).toMatchObject({ url })
      expect(processRuns(other.pid!)).toBe(true)
    } finally {
      other.kill()
      await stopRealServer()
    }
  }, 60_000)

  it('stops a server once its daemon.json names another, leaving that file as it is', async () => {
    await pin(VERSION)
    await findOrStartProjectServer({ key, place }, env, fromSources)
    const { pid } = (await runningProjectServerOf(key, env))!
    // Another server's claim, written in full, then moved in. Written outside the folder the server
    // watches: a write there makes the server read daemon.json, and Windows refuses (EPERM) to rename
    // over a file another process has open.
    const another = path.join(root.dir, 'another-daemon.json')
    await writeFile(another, deadInfo(999_998))
    await (await import('node:fs/promises')).rename(another, projectServerInfoFile(key, env))
    // The watch sees it at once; Windows CI may be slow to tell.
    expect(await until(() => !processRuns(pid), 5_000)).toBe(true)
    expect(JSON.parse(await readFile(projectServerInfoFile(key, env), 'utf8'))).toMatchObject({ pid: 999_998 })
    await stopRealServer()
    expect(await filesBeside()).toEqual([])
  }, 60_000)
})

describe('a stop of the project\'s server waits until its process has exited', () => {
  it('waits for a server that finishes its work after the stop, and removes nothing until it exited', async () => {
    const server = await stoppingStandIn()
    expect(await stopProjectServer(key, env)).toEqual({ stopped: true, exited: true, pid: server.pid })
    expect(await exitedBy(server.exit)).toBe(true)
    // Asked, on every OS, and its own stop ran to the end: not ended by a signal, nor killed past a bound.
    expect(await server.markerLines()).toEqual(['stop requested', 'done'])
    expect(await server.exit).toEqual({ code: 0, signal: null })
    expect(existsSync(projectServerInfoFile(key, env))).toBe(false)
  })

  it('a second stop of a server already stopping waits for it too, sending nothing more', async () => {
    const server = await stoppingStandIn()
    const first = stopProjectServer(key, env, server.pid)
    // The second starts once the server no longer answers, as the session's hook or MCP server may.
    expect(await until(async () => (await runningProjectServerOf(key, env)) === undefined, 5_000)).toBe(true)
    const second = await stopProjectServer(key, env, server.pid)
    expect(await first).toMatchObject({ stopped: true, exited: true })
    expect(second).toMatchObject({ stopped: true, exited: true })
    expect(await server.markerLines()).toEqual(['stop requested', 'done'])
  })

  it('gives up waiting past its bound, without killing, and keeps daemon.json', async () => {
    const server = await stoppingStandIn({ runsOn: true })
    try {
      const outcome = await stopProjectServer(key, env, undefined, { exitWithinMs: 1_000 })
      expect(outcome).toEqual({ stopped: true, exited: false, pid: server.pid })
      expect(processRuns(server.pid)).toBe(true)
      expect(JSON.parse(await readFile(projectServerInfoFile(key, env), 'utf8'))).toMatchObject({ pid: server.pid })
    } finally {
      server.standIn.kill('SIGKILL')
      await server.exit
      // A daemon.json whose pid no process has is removed, as always.
      expect(await stopProjectServer(key, env)).toMatchObject({ stopped: false, exited: true })
      expect(existsSync(projectServerInfoFile(key, env))).toBe(false)
    }
  })
})

describe('a stop is a request to the server, and a signal only for an older build', () => {
  it('stops a server of an older build, which has no stop token, with a signal, as before', async () => {
    const old = await standInServer('0.3.0')
    // It answers every request with its /health: a stop posted to it would not be a stop.
    expect(await stopProjectServer(key, env)).toEqual({ stopped: true, exited: true, pid: old.standIn.pid })
    await old.exited
    expect(existsSync(projectServerInfoFile(key, env))).toBe(false)
  })

  it('takes a refused stop request as no stop: it says why, waits for nothing and keeps daemon.json', async () => {
    const server = await stoppingStandIn()
    try {
      const info = JSON.parse(await readFile(projectServerInfoFile(key, env), 'utf8'))
      await writeFile(projectServerInfoFile(key, env), JSON.stringify({ ...info, stopToken: 'f'.repeat(64) }))
      const outcome = await stopProjectServer(key, env)
      expect(outcome).toMatchObject({ stopped: false, exited: false, pid: server.pid, refused: expect.stringMatching(/403/) })
      expect(processRuns(server.pid)).toBe(true)
      expect(await server.markerLines()).toEqual([])
      expect(existsSync(projectServerInfoFile(key, env))).toBe(true)
    } finally {
      server.standIn.kill('SIGKILL')
      await server.exit
      await stopProjectServer(key, env)
    }
  })
})

describe('drillmaster upgrade', () => {
  it("pins this build's version once the project's server stopped", async () => {
    await pin('0.3.0')
    const old = await standInServer('0.3.0')
    expect(await upgradeProject(work, env)).toMatchObject({ from: '0.3.0', version: VERSION, stopped: true })
    expect(JSON.parse(git(place.url, 'show', 'main:shop/drillmaster.json'))).toMatchObject({ drillmaster_version: VERSION })
    await old.exited
    expect(existsSync(projectServerInfoFile(key, env))).toBe(false)
  })

  it('pushes the pin only once the old server has finished its work and exited', async () => {
    await pin('0.3.0')
    // 5 s of work: far longer than a pin push takes, so a push that didn't wait would land first.
    const server = await stoppingStandIn({ workMs: 5_000, pinOf: place.url })
    expect(await upgradeProject(work, env)).toMatchObject({ from: '0.3.0', version: VERSION, stopped: true })
    expect(await exitedBy(server.exit)).toBe(true)
    expect(await server.markerLines()).toEqual(['stop requested', 'pin 0.3.0', 'done'])
    expect(JSON.parse(git(place.url, 'show', 'main:shop/drillmaster.json'))).toMatchObject({ drillmaster_version: VERSION })
  }, 60_000)

  it('moves no pin while the old server has not exited, nor on a second run while it still runs', async () => {
    await pin('0.3.0')
    const server = await stoppingStandIn({ runsOn: true })
    try {
      for (let run = 1; run <= 2; run++) {
        // The second run finds it silent, as after a first refusal: it waits for it all the same.
        await expect(upgradeProject(work, env, { exitWithinMs: 1_000 })).rejects.toThrow(new RegExp(`server \\(pid ${server.pid}, named in .*daemon\\.json\\) has not exited.*still be finishing its work.*Nothing moved`, 's'))
        expect(JSON.parse(git(place.url, 'show', 'main:shop/drillmaster.json'))).toMatchObject({ drillmaster_version: '0.3.0' })
        expect(JSON.parse(await readFile(projectServerInfoFile(key, env), 'utf8'))).toMatchObject({ pid: server.pid })
        expect(processRuns(server.pid)).toBe(true)
      }
    } finally {
      server.standIn.kill('SIGKILL')
      await server.exit
    }
    expect(await stopProjectServer(key, env)).toMatchObject({ stopped: false, exited: true })
    expect(existsSync(projectServerInfoFile(key, env))).toBe(false)
    await pin(VERSION)
  }, 60_000)

  it('moves no pin when another server took the project over while it waited for the old one', async () => {
    await pin('0.3.0')
    // Its work outlasts the other's start, a node process that takes seconds under load.
    const server = await stoppingStandIn({ workMs: 10_000 })
    // A session's hook starts a server during the wait: here, a stand-in that claims daemon.json once
    // the upgrade has asked the old one to stop (under load, the upgrade's pin check alone takes seconds).
    let other: Awaited<ReturnType<typeof stoppingStandIn>> | undefined
    const takeOver = (async () => {
      if (!(await until(async () => (await server.markerLines()).includes('stop requested'), 50_000))) throw new Error('The upgrade never asked the old server to stop.')
      other = await stoppingStandIn({ workMs: 100 })
    })()
    try {
      await expect(upgradeProject(work, env)).rejects.toThrow(/no Claude Code session open in this project.*Nothing moved|Nothing moved.*no Claude Code session open/s)
      expect(JSON.parse(git(place.url, 'show', 'main:shop/drillmaster.json'))).toMatchObject({ drillmaster_version: '0.3.0' })
      await takeOver
    } finally {
      await takeOver.catch(() => {})
      // An upgrade that failed otherwise may have left it running: the test fails with its own error.
      if (processRuns(server.pid)) server.standIn.kill('SIGKILL')
      await server.exit
      if (other) {
        expect(await stopProjectServer(key, env)).toMatchObject({ exited: true })
        await other.exit
      }
      await pin(VERSION)
    }
  }, 60_000)

  it('never moves a pin back', async () => {
    await pin(`${MAJOR}.${MINOR + 1}.0`)
    await expect(upgradeProject(work, env)).rejects.toThrow(/never moves back/)
    expect(JSON.parse(git(place.url, 'show', 'main:shop/drillmaster.json'))).toMatchObject({ drillmaster_version: `${MAJOR}.${MINOR + 1}.0` })
    await pin(VERSION)
  })
})

describe("a real server's stop", () => {
  /** The server's env with `ext::` remotes allowed (GIT_CONFIG_* needs git 2.31). */
  const withExt = (base: NodeJS.ProcessEnv): NodeJS.ProcessEnv => {
    const count = Number(base.GIT_CONFIG_COUNT ?? 0)
    return { ...base, GIT_CONFIG_COUNT: String(count + 1), [`GIT_CONFIG_KEY_${count}`]: 'protocol.ext.allow', [`GIT_CONFIG_VALUE_${count}`]: 'always' }
  }
  const cloneOf = () => path.join(env.DRILLMASTER_HOME!, 'projects', key, 'repository.git')
  const locksIn = (clone: string) => (readdirSync(clone, { recursive: true }) as string[]).filter((name) => name.endsWith('.lock'))
  const sessionStart = (url: string, sessionId: string) =>
    fetch(`${url}/hooks/SessionStart`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ project: work, payload: { session_id: sessionId, hook_event_name: 'SessionStart', source: 'startup', cwd: work } }) })

  /**
   * A remote that serves the project's repository through a node script (`ext::`), for whatever
   * service git asks (`%S`). Once the flag file exists, an upload-pack (a fetch) waits `delayMs`
   * first. Each slow one logs "started <ms>" and "served <ms>".
   */
  async function slowRemote(delayMs: number) {
    const name = `slow-${Date.now()}-${Math.random().toString(36).slice(2)}`
    const files = { flag: path.join(root.dir, `${name}.flag`), log: path.join(root.dir, `${name}.log`) }
    const script = path.join(root.dir, `${name}.mjs`)
    await writeFile(
      script,
      `import { spawnSync } from 'node:child_process'
import { appendFileSync, existsSync } from 'node:fs'
const service = process.argv[2].replace(/^git-/, '')
const slow = service === 'upload-pack' && existsSync(${JSON.stringify(files.flag)})
if (slow) appendFileSync(${JSON.stringify(files.log)}, 'started ' + Date.now() + '\\n')
if (slow) await new Promise((resolve) => setTimeout(resolve, ${delayMs}))
spawnSync('git', [service, ${JSON.stringify(place.url)}], { stdio: 'inherit' })
if (slow) appendFileSync(${JSON.stringify(files.log)}, 'served ' + Date.now() + '\\n')
`,
    )
    const spaced = (file: string) => file.replace(/\\/g, '/').replace(/%/g, '%%').replace(/ /g, '% ')
    const lines = () => (existsSync(files.log) ? readFileSync(files.log, 'utf8').split('\n').filter(Boolean).map((line) => line.split(' ') as [string, string]) : [])
    return { url: `ext::${spaced(process.execPath)} ${spaced(script)} %S`, ...files, lines, count: (what: string) => lines().filter(([kind]) => kind === what).length }
  }

  /** This build's server, started here so its exit code shows; resolved once its claim is done. */
  async function startRealServer(serverEnv: NodeJS.ProcessEnv) {
    await pin(VERSION)
    const { command, args } = fromSources(VERSION, key)
    const child = spawn(command, args, { stdio: 'ignore', env: serverEnv, windowsHide: true })
    const exit = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve) => child.on('exit', (code, signal) => resolve({ code, signal })))
    expect(await until(async () => (await runningProjectServerOf(key, env))?.pid === child.pid && !(await ownFilesOf(child.pid!)).some((name) => name.endsWith('.tmp')), 60_000)).toBe(true)
    const info = JSON.parse(await readFile(projectServerInfoFile(key, env), 'utf8')) as { url: string; stopToken: string }
    // The clone the server uses, so a test can point it at a slow remote.
    await new GitRepository(cloneOf(), place.url).ensureClone()
    return { child, pid: child.pid!, url: info.url, token: info.stopToken, exit }
  }
  const postStop = (url: string, body: string, method = 'POST') => fetch(`${url}/stop`, { method, headers: { 'content-type': 'application/json' }, body: method === 'GET' ? undefined : body })

  afterEach(async () => {
    if (existsSync(cloneOf())) git(cloneOf(), 'remote', 'set-url', 'origin', place.url)
    await stopRealServer()
  })

  it('takes a stop request only with the token of its daemon.json, then finishes and exits with code 0', async () => {
    const server = await startRealServer(env)
    expect(server.token).toMatch(/^[0-9a-f]{64}$/)
    if (process.platform !== 'win32') expect((await stat(projectServerInfoFile(key, env))).mode & 0o777).toBe(0o600)
    expect(JSON.stringify(await (await fetch(`${server.url}/health`)).json())).not.toContain(server.token)
    expect((await postStop(server.url, '{}')).status).toBe(403)
    expect((await postStop(server.url, JSON.stringify({ token: '0'.repeat(64) }))).status).toBe(403)
    expect((await postStop(server.url, JSON.stringify({ token: 'abc' }))).status).toBe(403)
    expect((await postStop(server.url, JSON.stringify({ token: server.token, pad: 'x'.repeat(2048) }))).status).toBe(413)
    expect((await postStop(server.url, '', 'GET')).status).toBe(405)
    expect(await runningProjectServerOf(key, env)).toMatchObject({ pid: server.pid })
    expect((await postStop(server.url, JSON.stringify({ token: server.token }))).status).toBe(202)
    expect(await server.exit).toEqual({ code: 0, signal: null })
    expect(await infoFilesNow()).toEqual([])
  }, 90_000)

  it('keeps a stop that comes before its claim is done, and stops as soon as the claim is won', async () => {
    const server = await startRealServer({ ...env, DRILLMASTER_TEST_HOLD_AFTER_CLAIM_MS: '3000' })
    expect((await postStop(server.url, JSON.stringify({ token: server.token }))).status).toBe(202)
    expect(await server.exit).toEqual({ code: 0, signal: null })
    expect(await infoFilesNow()).toEqual([])
  }, 90_000)

  it("lets the git command it runs finish its write before it exits", async () => {
    const server = await startRealServer(withExt(env))
    const slow = await slowRemote(2_000)
    git(cloneOf(), 'remote', 'set-url', 'origin', slow.url)
    await pinByHand(place.url, 'shop', VERSION, root.dir)
    const tip = git(place.url, 'rev-parse', 'main')
    await writeFile(slow.flag, '')
    // Session start imports from the repository: a fetch, held 2 s by the remote.
    void sessionStart(server.url, 't6').catch(() => {})
    expect(await until(() => slow.count('started') > 0, 30_000)).toBe(true)
    expect(await stopProjectServer(key, env)).toMatchObject({ stopped: true, exited: true })
    expect(await server.exit).toEqual({ code: 0, signal: null })
    expect(slow.count('served')).toBe(slow.count('started'))
    expect(git(cloneOf(), 'rev-parse', 'refs/remotes/origin/main')).toBe(tip)
    expect(locksIn(cloneOf())).toEqual([])
    expect(await infoFilesNow()).toEqual([])
  }, 90_000)

  it('starts no sync after a stop began, and lets the one running finish', async () => {
    // The server's own record of its sync ticks and its stop, in the order it ran them: the slow
    // remote's clock can't tell, as under load a fetch a tick began before the stop reaches it late.
    const syncLog = path.join(root.dir, `sync-${Date.now()}.log`)
    const server = await startRealServer({ ...withExt(env), DRILLMASTER_SYNC_INTERVAL_MS: '1000', DRILLMASTER_TEST_SYNC_LOG: syncLog })
    const slow = await slowRemote(1_500)
    git(cloneOf(), 'remote', 'set-url', 'origin', slow.url)
    await sessionStart(server.url, 't15')
    await writeFile(slow.flag, '')
    const record = () => (existsSync(syncLog) ? readFileSync(syncLog, 'utf8').split('\n').filter(Boolean) : [])
    // A sync tick began and a fetch is held by the remote (the session start's own import may be the
    // first to reach it; a tick's fetch then waits behind it or runs beside it).
    expect(await until(() => record().includes('tick') && slow.count('started') > 0, 30_000)).toBe(true)
    expect((await postStop(server.url, JSON.stringify({ token: server.token }))).status).toBe(202)
    expect(await server.exit).toEqual({ code: 0, signal: null })
    expect(record().filter((line) => line === 'stop')).toEqual(['stop'])
    expect(record().slice(record().indexOf('stop'))).toEqual(['stop'])
    expect(slow.count('served')).toBe(slow.count('started'))
    expect(await infoFilesNow()).toEqual([])
  }, 90_000)

  it.skipIf(process.platform === 'win32')('stops gracefully on SIGTERM too, as Ctrl-C or a shutdown sends', async () => {
    const server = await startRealServer(withExt(env))
    const slow = await slowRemote(2_000)
    git(cloneOf(), 'remote', 'set-url', 'origin', slow.url)
    await pinByHand(place.url, 'shop', VERSION, root.dir)
    await writeFile(slow.flag, '')
    void sessionStart(server.url, 't16').catch(() => {})
    expect(await until(() => slow.count('started') > 0, 30_000)).toBe(true)
    server.child.kill('SIGTERM')
    expect(await server.exit).toEqual({ code: 0, signal: null })
    expect(slow.count('served')).toBe(slow.count('started'))
    expect(await infoFilesNow()).toEqual([])
  }, 90_000)
})

describe("a stop's wait for the server's work", () => {
  it('waits also for work that running work schedules, such as a publish of an event it appended', async () => {
    const app = new Drillmaster(testPorts())
    const inBackground = (app as unknown as { runInBackground: (task: () => Promise<void>) => void }).runInBackground.bind(app)
    const done: string[] = []
    inBackground(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
      inBackground(async () => {
        await new Promise((resolve) => setTimeout(resolve, 100))
        done.push('scheduled by it')
      })
      done.push('running')
    })
    await app.idle()
    expect(done).toEqual(['running', 'scheduled by it'])
  })
})

describe('the pin read at a session start, which takes no lock', () => {
  const cloneOf = () => path.join(env.DRILLMASTER_HOME!, 'projects', key, 'repository.git')
  const mainLock = () => path.join(cloneOf(), 'refs', 'remotes', 'origin', 'main.lock')
  const holdLock = async () => {
    await mkdir(path.dirname(mainLock()), { recursive: true })
    await writeFile(mainLock(), '')
  }
  const locksIn = (clone: string) => (readdirSync(clone, { recursive: true }) as string[]).filter((name) => name.endsWith('.lock'))
  afterEach(async () => {
    await rm(mainLock(), { force: true })
    await pin(VERSION)
  })

  it("reads the remote's pin with a lock a killed git left in the clone", async () => {
    await new GitRepository(cloneOf(), place.url).ensureClone()
    await holdLock()
    await pin('0.3.0')
    expect(await pinnedVersion(key, place, env)).toBe('0.3.0')
    expect(await pinnedVersion(key, place, env, { strict: true })).toBe('0.3.0')
  })

  it("reads main's pin when another fetch overwrote FETCH_HEAD in between, and falls back when it names no main", async () => {
    await pin('0.3.0')
    const writer = new GitRepository(path.join(root.dir, `branch-writer-${Date.now()}`), place.url)
    await writer.ensureClone()
    await writer.writeFiles('drillmaster/aaa', { 'shop/drillmaster.json': JSON.stringify({ drillmaster_version: '0.1.0' }) }, 'another branch')
    await writer.tryPush('drillmaster/aaa')
    // The server's own fetch of every branch, between the read's fetch and its read of FETCH_HEAD.
    const globFetch = () => void execFileSync('git', ['fetch', '--quiet', 'origin', '+refs/heads/*:refs/remotes/origin/*'], { cwd: cloneOf() })
    const reading = new RepositoryPublisher(cloneOf(), place, 'w_test', { afterLocklessFetch: globFetch })
    expect(await reading.readPinWithoutLock()).toBe('0.3.0')
    // A torn FETCH_HEAD: the pin as last fetched (refs/remotes/origin/main, 0.3.0 since the glob fetch).
    const torn = new RepositoryPublisher(cloneOf(), place, 'w_test', { afterLocklessFetch: () => writeFile(path.join(cloneOf(), 'FETCH_HEAD'), 'not a line') })
    await pin(VERSION)
    expect(await torn.readPinWithoutLock()).toBe('0.3.0')
    // Strict, it never goes by the old view: twice no main, and it throws.
    await expect(torn.readPinWithoutLock({ strict: true })).rejects.toThrow(/named no commit of main, twice/)
    execFileSync('git', ['push', '--quiet', place.url, '--delete', 'drillmaster/aaa'], { cwd: cloneOf() })
  })

  it.skipIf(process.platform !== 'win32')('leaves no lock in the clone when the process reading the pin is killed outright, 50 times', async () => {
    const module = pathToFileURL(path.join(SERVER_DIR, 'src', 'projectServer.ts')).href
    for (let run = 0; run < 50; run++) {
      await pinByHand(place.url, 'shop', VERSION, root.dir)
      const reader = spawn(process.execPath, ['--import', 'tsx', '-e', `import(${JSON.stringify(module)}).then(async ({ pinnedVersion }) => { console.log('ready'); for (;;) await pinnedVersion(${JSON.stringify(key)}, ${JSON.stringify(place)}, process.env) })`], { cwd: SERVER_DIR, stdio: ['ignore', 'pipe', 'ignore'], env })
      const exit = new Promise((resolve) => reader.on('exit', resolve))
      await new Promise((resolve) => reader.stdout!.once('data', resolve))
      await new Promise((resolve) => setTimeout(resolve, Math.random() * 400))
      reader.kill()
      await exit
    }
    expect(locksIn(cloneOf())).toEqual([])
  }, 300_000)

  it('drillmaster upgrade names a lock file in the clone, without telling to update the plugin, and moves nothing', async () => {
    await new GitRepository(cloneOf(), place.url).ensureClone()
    await pin('0.3.0')
    await holdLock()
    const refusal = String(await upgradeProject(work, env).catch((error: unknown) => error))
    expect(refusal).toMatch(/main\.lock is a lock file\..*delete it.*Nothing moved\./s)
    expect(refusal).not.toMatch(/update it as the Drillmaster README says/)
    expect(JSON.parse(git(place.url, 'show', 'main:shop/drillmaster.json'))).toMatchObject({ drillmaster_version: '0.3.0' })
    await rm(mainLock())
    expect(await upgradeProject(work, env)).toMatchObject({ from: '0.3.0', version: VERSION })
  })
})

describe("the server's start in a neutral folder", () => {
  it("resolves Node's loader and file flags against the folder it was started from", () => {
    // The server's folder, as the tests run from it: bare specifiers resolve from there.
    const from = SERVER_DIR
    const args = nodeArgsFrom(['--import', 'tsx', '--import=./x.mjs', '--loader', './y.mjs', '-r', './z.cjs', '-r', 'tsx', '--env-file', '.env', '--no-warnings', '/abs/cli.js', 'daemon'], from)
    expect(args[0]).toBe('--import')
    // A bare specifier, as Node resolves it from this module's place, which the folder it ran in shares.
    expect(args[1]).toMatch(/^file:\/\/.*tsx/)
    expect(args[2]).toBe(`--import=${pathToFileURL(path.join(from, 'x.mjs')).href}`)
    expect(args.slice(3, 5)).toEqual(['--loader', pathToFileURL(path.join(from, 'y.mjs')).href])
    // --require and --env-file take paths, not URLs.
    expect(args.slice(5, 7)).toEqual(['-r', path.join(from, 'z.cjs')])
    expect(args[7]).toBe('-r')
    expect(path.isAbsolute(args[8]!)).toBe(true)
    expect(args.slice(9)).toEqual(['--env-file', path.join(from, '.env'), '--no-warnings', '/abs/cli.js', 'daemon'])
  })
})
