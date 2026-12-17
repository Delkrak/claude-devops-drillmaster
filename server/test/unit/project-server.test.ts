import { execFileSync, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { projectKey } from '../../src/adapters/projects.js'
import { RepositoryPublisher } from '../../src/adapters/repositoryPublisher.js'
import { workflowZero } from '../../src/core/workflow.js'
import { projectServerInfoFile, runningProjectServerOf } from '../../src/projectLocator.js'
import { CannotServeProject, findOrStartProjectServer, ownBuildServes, pinStanding, serverCommandFor, stopProjectServer, upgradeProject, type StartCommand } from '../../src/projectServer.js'
import { VERSION } from '../../src/version.js'
import { fromSources, OBJECTIVE, pinByHand, tempDir } from '../helpers.js'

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

const WINDOWS = process.platform === 'win32'

/**
 * A stand-in server that stops as a real one does on SIGTERM (not on Windows, where a stop ends it
 * at once): it stops answering, finishes its work for `workMs`, then exits with code 0; with
 * `runsOn`, it stops answering and runs on. Each SIGTERM adds a line to its marker file; with
 * `pinOf`, the pin on main of that repository is added just before it exits.
 */
async function stoppingStandIn({ workMs = 1_500, runsOn = false, pinOf }: { workMs?: number; runsOn?: boolean; pinOf?: string } = {}) {
  const marker = path.join(root.dir, `stand-in-${Date.now()}-${Math.random().toString(36).slice(2)}.log`)
  const script = `
    const fs = require('fs')
    let terms = 0
    // Set before the port is printed: a stop may come as soon as the test reads it.
    process.on('SIGTERM', () => {
      fs.appendFileSync(process.env.MARKER, 'SIGTERM\\n')
      if (++terms > 1) return
      server.close()
      server.closeAllConnections()
      if (process.env.RUNS_ON) return
      setTimeout(() => {
        if (process.env.PIN_OF) fs.appendFileSync(process.env.MARKER, 'pin ' + JSON.parse(require('child_process').execFileSync('git', ['show', 'main:shop/drillmaster.json'], { cwd: process.env.PIN_OF, encoding: 'utf8' })).drillmaster_version + '\\n')
        fs.appendFileSync(process.env.MARKER, 'done\\n')
        process.exit(0)
      }, Number(process.env.WORK_MS))
    })
    setInterval(() => {}, 1000)
    const server = require('http').createServer((q, s) => s.end(JSON.stringify({ name: 'drillmaster', version: process.env.VERSION, pid: process.pid, project: process.env.KEY }))).listen(0, '127.0.0.1', function () { console.log(this.address().port) })
  `
  const standIn = spawn(process.execPath, ['-e', script], {
    stdio: ['ignore', 'pipe', 'ignore'],
    env: { ...process.env, MARKER: marker, WORK_MS: String(workMs), RUNS_ON: runsOn ? '1' : '', PIN_OF: pinOf ?? '', VERSION, KEY: key },
  })
  const exit = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve) => standIn.on('exit', (code, signal) => resolve({ code, signal })))
  const port = await new Promise<string>((resolve) => standIn.stdout!.once('data', (data) => resolve(String(data).trim())))
  await mkdir(path.dirname(projectServerInfoFile(key, env)), { recursive: true })
  await writeFile(projectServerInfoFile(key, env), JSON.stringify({ port: Number(port), pid: standIn.pid, url: `http://127.0.0.1:${port}`, version: VERSION }))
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
 * process has exited, and a graceful stop removes all it wrote: on Linux and macOS the server
 * removes daemon.json itself; on Windows, where a stop ends it at once, stopProjectServer does.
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
    expect(processRuns(server.pid)).toBe(false)
    if (!WINDOWS) {
      // Its own stop ran to the end: not ended by a signal, nor killed past a bound.
      expect(await server.markerLines()).toEqual(['SIGTERM', 'done'])
      expect(await server.exit).toEqual({ code: 0, signal: null })
    }
    expect(existsSync(projectServerInfoFile(key, env))).toBe(false)
  })

  it('a second stop of a server already stopping waits for it too, sending nothing more', async () => {
    const server = await stoppingStandIn()
    const first = stopProjectServer(key, env, server.pid)
    // The second starts once the server no longer answers, as the session's hook or MCP server may.
    expect(await until(async () => (await runningProjectServerOf(key, env)) === undefined, 5_000)).toBe(true)
    const second = await stopProjectServer(key, env, server.pid)
    expect(await first).toMatchObject({ stopped: true, exited: true })
    expect(second).toMatchObject({ exited: true })
    if (!WINDOWS) {
      // On Windows the first stop ends the process at once, so the second may find nothing to stop.
      expect(second).toMatchObject({ stopped: true })
      expect(await server.markerLines()).toEqual(['SIGTERM', 'done'])
    }
  })

  it('gives up waiting past its bound, without killing, and keeps daemon.json', async () => {
    const server = await stoppingStandIn({ runsOn: true })
    try {
      const outcome = await stopProjectServer(key, env, undefined, { exitWithinMs: 1_000 })
      if (WINDOWS) return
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
    expect(processRuns(server.pid)).toBe(false)
    if (!WINDOWS) expect(await server.markerLines()).toEqual(['SIGTERM', 'pin 0.3.0', 'done'])
    expect(JSON.parse(git(place.url, 'show', 'main:shop/drillmaster.json'))).toMatchObject({ drillmaster_version: VERSION })
  }, 60_000)

  it.skipIf(WINDOWS)('moves no pin while the old server has not exited, nor on a second run while it still runs', async () => {
    await pin('0.3.0')
    const server = await stoppingStandIn({ runsOn: true })
    try {
      for (let run = 1; run <= 2; run++) {
        // The second run finds it silent, as after a first refusal: it waits for it all the same.
        await expect(upgradeProject(work, env, { exitWithinMs: 1_000 })).rejects.toThrow(new RegExp(`server \\(pid ${server.pid}, named in .*daemon\\.json\\) has not exited.*still finishing its work.*Nothing moved`, 's'))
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

  it('never moves a pin back', async () => {
    await pin(`${MAJOR}.${MINOR + 1}.0`)
    await expect(upgradeProject(work, env)).rejects.toThrow(/never moves back/)
    expect(JSON.parse(git(place.url, 'show', 'main:shop/drillmaster.json'))).toMatchObject({ drillmaster_version: `${MAJOR}.${MINOR + 1}.0` })
    await pin(VERSION)
  })
})
