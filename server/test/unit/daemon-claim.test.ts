import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { checkClaim, claimInfoFile, type ClaimOptions, type ClaimOutcome, type ClaimPorts } from '../../src/daemon/claim.js'
import type { DaemonInfo } from '../../src/projectLocator.js'
import { everySchedule, makeWorld, type FakeFsOptions, type World } from '../claimWorld.js'

const DIR = path.join(path.sep, 'home', '.drillmaster', 'projects', 'shop')
const INFO = path.join(DIR, 'daemon.json')
// Short waits, so that each wait is one or two steps of a schedule.
const OPTIONS: ClaimOptions = {
  emptyWaitMs: 100,
  emptyPollMs: 50,
  busyWaitMs: 100,
  busyPollMs: 50,
  maxRounds: 6,
  transientTries: 3,
  transientDelayMs: 10,
  leftoverAgeMs: 60_000,
}
const DEAD_PID = 999
const BUSY_PID = 777

const infoOf = (pid: number): DaemonInfo => ({ port: pid, pid, url: `http://127.0.0.1:${pid}`, version: '9.9.9' })
const pidOf = (id: number) => 100 + id

/** How a server of an earlier build (0.17.0 and before) claims: create, then write; write over a dead one. */
async function earlierBuildClaim(ownInfo: DaemonInfo, ports: ClaimPorts): Promise<ClaimOutcome> {
  try {
    const handle = await ports.openExclusive(INFO)
    await ports.writeHandle(handle, JSON.stringify(ownInfo))
    await ports.closeHandle(handle)
    return 'won'
  } catch {
    const read = await ports.read(INFO)
    let otherInfo: DaemonInfo | undefined
    try {
      otherInfo = read ? (JSON.parse(read.content) as DaemonInfo) : undefined
    } catch {
      otherInfo = undefined
    }
    if (otherInfo && otherInfo.pid !== ownInfo.pid && (await ports.answers(otherInfo))) return 'lost'
    await ports.writeFile(INFO, JSON.stringify(ownInfo))
    return 'won'
  }
}

type Start = 'no file' | 'empty file' | 'dead server' | 'busy unrelated pid'

interface Run {
  world: World
  kinds: Array<'new' | 'earlier'>
  outcomes: Array<ClaimOutcome | undefined>
  events: string[]
}

function setupRun(start: Start, kinds: Array<'new' | 'earlier'>, fsOptions: FakeFsOptions = {}) {
  return () => {
    const world = makeWorld(structuredClone(fsOptions))
    if (start === 'empty file') world.fs.put(INFO, '', 10_000)
    if (start === 'dead server') world.fs.put(INFO, JSON.stringify(infoOf(DEAD_PID)), 10_000)
    if (start === 'busy unrelated pid') {
      world.fs.put(INFO, JSON.stringify(infoOf(BUSY_PID)), 10_000)
      world.alive.add(BUSY_PID)
      world.silentFor.set(BUSY_PID, Number.POSITIVE_INFINITY)
    }
    const run: Run = { world, kinds, outcomes: kinds.map(() => undefined), events: [] }
    const options = { ...OPTIONS, note: (event: string) => run.events.push(event) }
    const programs = kinds.map((kind, id) => async () => {
      const pid = pidOf(id)
      world.alive.add(pid)
      const ports = world.portsOf(id, pid)
      const outcome = kind === 'new' ? await claimInfoFile(INFO, infoOf(pid), ports, options) : await earlierBuildClaim(infoOf(pid), ports)
      run.outcomes[id] = outcome
      if (outcome !== 'won') return void world.alive.delete(pid)
      // A server's check may run at any moment after its claim: a watch event or the 30 s read.
      if (kind === 'new' && (await checkClaim(INFO, pid, ports)) === 'lost') world.alive.delete(pid)
    })
    return { world, programs, run }
  }
}

/** The end of every schedule: one server runs and is named, the others exited, nothing is left behind. */
async function oneServerNamed(run: Run, schedule: number[]) {
  const { world } = run
  world.scheduler.free = true
  // Each server's next check, once everything has settled.
  for (const [id, kind] of run.kinds.entries()) {
    const pid = pidOf(id)
    if (kind === 'new' && world.alive.has(pid) && (await checkClaim(INFO, pid, world.portsOf(id, pid))) === 'lost') world.alive.delete(pid)
  }
  const running = run.kinds.map((_, id) => pidOf(id)).filter((pid) => world.alive.has(pid))
  const named = world.fs.content(INFO)
  const where = `schedule ${schedule.join('')}: outcomes ${JSON.stringify(run.outcomes)}, daemon.json ${JSON.stringify(named)}, files ${world.fs.list(DIR).join(' ')}`
  expect(run.outcomes.filter((outcome) => typeof outcome === 'object'), where).toEqual([])
  expect(running, `one server runs, ${where}`).toHaveLength(1)
  expect(named && (JSON.parse(named) as DaemonInfo).pid, `daemon.json names it, ${where}`).toBe(running[0])
  expect(world.fs.list(DIR), `nothing left behind, ${where}`).toEqual(['daemon.json'])
}

const explore = async (maxSwitches: number, start: Start, kinds: Array<'new' | 'earlier'>, fsOptions: FakeFsOptions = {}) => {
  const setup = setupRun(start, kinds, fsOptions)
  let current: Run | undefined
  return everySchedule(
    maxSwitches,
    () => {
      const made = setup()
      current = made.run
      return made
    },
    (_world, schedule) => oneServerNamed(current!, schedule),
  )
}

describe("two servers claiming a project's daemon.json, in every order with up to 3 switches", () => {
  for (const start of ['no file', 'empty file', 'dead server', 'busy unrelated pid'] as const) {
    it(`ends with one server named and running, the other exited, from ${start}`, async () => {
      const runs = await explore(3, start, ['new', 'new'])
      expect(runs).toBeGreaterThan(1)
    }, 120_000)
  }
})
