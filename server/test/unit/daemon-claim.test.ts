import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { checkClaim, claimInfoFile, removeInfoFileOf, removeOwnFilesOf, watchClaim, type ClaimOptions, type ClaimOutcome } from '../../src/daemon/claim.js'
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

type Start = 'no file' | 'empty file' | 'dead server' | 'busy unrelated pid'

interface Run {
  world: World
  kinds: Array<'new'>
  outcomes: Array<ClaimOutcome | undefined>
  events: string[]
}

function setupRun(start: Start, kinds: Array<'new'>, fsOptions: FakeFsOptions = {}) {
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
    const programs = kinds.map((_kind, id) => async () => {
      const pid = pidOf(id)
      world.alive.add(pid)
      const ports = world.portsOf(id, pid)
      const outcome = await claimInfoFile(INFO, infoOf(pid), ports, options)
      run.outcomes[id] = outcome
      if (outcome !== 'won') return void world.alive.delete(pid)
      // A server's check may run at any moment after its claim: a watch event or the 30 s read.
      if ((await checkClaim(INFO, pid, ports)) === 'lost') world.alive.delete(pid)
    })
    return { world, programs, run }
  }
}

/** The end of every schedule: one server runs and is named, the others exited, nothing is left behind. */
async function oneServerNamed(run: Run, schedule: number[]) {
  const { world } = run
  world.scheduler.free = true
  // Each server's next check, once everything has settled.
  for (const id of run.kinds.keys()) {
    const pid = pidOf(id)
    if (world.alive.has(pid) && (await checkClaim(INFO, pid, world.portsOf(id, pid))) === 'lost') world.alive.delete(pid)
  }
  const named = world.fs.content(INFO)
  const running = run.kinds.map((_, id) => pidOf(id)).filter((pid) => world.alive.has(pid))
  const where = `schedule ${schedule.join('')}: outcomes ${JSON.stringify(run.outcomes)}, daemon.json ${JSON.stringify(named)}, files ${world.fs.list(DIR).join(' ')}`
  expect(run.outcomes.filter((outcome) => typeof outcome === 'object'), where).toEqual([])
  expect(running, `one server runs, ${where}`).toHaveLength(1)
  expect(named && (JSON.parse(named) as DaemonInfo).pid, `daemon.json names it, ${where}`).toBe(running[0])
  expect(world.fs.list(DIR), `nothing left behind, ${where}`).toEqual(['daemon.json'])
}

const explore = async (maxSwitches: number, start: Start, kinds: Array<'new'>, fsOptions: FakeFsOptions = {}) => {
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

describe('three servers over a dead daemon.json', () => {
  it('end with one server named, in every order with up to 3 switches', async () => {
    await explore(3, 'dead server', ['new', 'new', 'new'])
  }, 300_000)

  it('end with one server named when a put-back loses, which takes 4 switches', async () => {
    // A judges the file dead; B takes it over and links its own; A moves B's file, sees another
    // file and puts it back, but C linked its own first. B is then no longer named.
    const setup = setupRun('dead server', ['new', 'new', 'new'])
    let current: ReturnType<typeof setup>['run'] | undefined
    let putBackLost = 0
    await everySchedule(
      4,
      () => {
        const made = setup()
        current = made.run
        return made
      },
      async (_world, schedule) => {
        await oneServerNamed(current!, schedule)
        if (current!.events.includes('put-back lost')) putBackLost++
        return putBackLost >= 3
      },
    )
    expect(putBackLost).toBe(3)
  }, 300_000)
})

describe('Windows and filesystems without hard links', () => {
  it('retries a rename, link or unlink that Windows refuses for a moment', async () => {
    await explore(2, 'dead server', ['new', 'new'], { transientEperm: { rename: 1, link: 2, unlink: 1 } })
  }, 120_000)

  for (const start of ['no file', 'empty file', 'dead server'] as const) {
    it(`falls back to create-then-write where links fail, still ending with one server named, from ${start}`, async () => {
      await explore(3, start, ['new', 'new'], { noLinks: true })
    }, 120_000)
  }
})

describe('one claim on its own', () => {
  const claimAlone = async (world: World, pid = pidOf(0)) => {
    world.scheduler.free = true
    world.alive.add(pid)
    const events: string[] = []
    const outcome = await claimInfoFile(INFO, infoOf(pid), world.portsOf(0, pid), { ...OPTIONS, note: (event) => events.push(event) })
    return { outcome, events }
  }

  it("doesn't take over a server that answers late: busy, not dead", async () => {
    const world = makeWorld()
    world.fs.put(INFO, JSON.stringify(infoOf(BUSY_PID)), 10_000)
    world.alive.add(BUSY_PID)
    world.silentFor.set(BUSY_PID, 1)
    expect((await claimAlone(world)).outcome).toBe('lost')
    expect(JSON.parse(world.fs.content(INFO)!)).toMatchObject({ pid: BUSY_PID })
  })

  it('waits on an empty file that is being written (a fallback claim), then loses to the server that wrote it', async () => {
    const world = makeWorld()
    world.fs.put(INFO, '')
    world.alive.add(DEAD_PID + 1)
    // The other claim's write lands while this server waits.
    const ports = world.portsOf(0, pidOf(0))
    const sleep = ports.sleep
    ports.sleep = async (ms) => {
      await sleep(ms)
      world.fs.names.get(INFO)!.content = JSON.stringify(infoOf(DEAD_PID + 1))
    }
    world.scheduler.free = true
    world.alive.add(pidOf(0))
    expect(await claimInfoFile(INFO, infoOf(pidOf(0)), ports, OPTIONS)).toBe('lost')
  })

  it('takes over a file naming its own pid that it never wrote: a server long gone had that pid', async () => {
    const world = makeWorld()
    world.fs.put(INFO, JSON.stringify({ ...infoOf(pidOf(0)), port: 1 }), 10_000)
    expect((await claimAlone(world)).outcome).toBe('won')
    expect(JSON.parse(world.fs.content(INFO)!)).toEqual(infoOf(pidOf(0)))
  })

  it("never writes into a leftover .tmp of its own pid, which may still be linked as daemon.json", async () => {
    const world = makeWorld()
    world.fs.put(INFO, JSON.stringify(infoOf(BUSY_PID)), 10_000)
    world.fs.names.set(`${INFO}.${pidOf(0)}.tmp`, world.fs.names.get(INFO)!)
    world.alive.add(BUSY_PID)
    expect((await claimAlone(world)).outcome).toBe('lost')
    expect(JSON.parse(world.fs.content(INFO)!)).toMatchObject({ pid: BUSY_PID })
  })

  it('removes leftovers of processes that are gone, once they are a minute old', async () => {
    const world = makeWorld()
    world.fs.put(`${INFO}.555.tmp`, '{}', 120_000)
    world.fs.put(`${INFO}.556.stale`, '', 120_000)
    world.fs.put(`${INFO}.557.probe-link`, '', 120_000)
    world.fs.put(`${INFO}.558.tmp`, '{}', 5_000)
    world.fs.put(`${INFO}.559.probe`, '', 120_000)
    world.alive.add(559)
    world.fs.put(path.join(DIR, 'other.json'), '{}', 120_000)
    expect((await claimAlone(world)).outcome).toBe('won')
    expect(world.fs.list(DIR).sort()).toEqual(['daemon.json', 'daemon.json.558.tmp', 'daemon.json.559.probe', 'other.json'])
  })

  it('gives up after its rounds rather than serving unannounced', async () => {
    const world = makeWorld()
    world.fs.put(INFO, JSON.stringify(infoOf(DEAD_PID)), 10_000)
    const ports = world.portsOf(0, pidOf(0))
    // Each time it moves the dead file away, another dead one appears in its place.
    const rename = ports.rename
    ports.rename = async (from, to) => {
      await rename(from, to)
      if (from === INFO) world.fs.put(INFO, JSON.stringify(infoOf(DEAD_PID - 1)), 10_000)
    }
    world.scheduler.free = true
    world.alive.add(pidOf(0))
    expect(await claimInfoFile(INFO, infoOf(pidOf(0)), ports, OPTIONS)).toEqual({ failed: expect.stringMatching(/still taken after 6 tries/) })
  })
})

describe("a server's check that it is still the one named", () => {
  const check = async (content: string | undefined) => {
    const world = makeWorld()
    if (content !== undefined) world.fs.put(INFO, content)
    world.scheduler.free = true
    return checkClaim(INFO, pidOf(0), world.portsOf(0, pidOf(0)))
  }

  it('is lost only when daemon.json names another pid', async () => {
    expect(await check(JSON.stringify(infoOf(pidOf(1))))).toBe('lost')
    expect(await check(JSON.stringify(infoOf(pidOf(0))))).toBe('kept')
    expect(await check(undefined)).toBe('kept')
    expect(await check('')).toBe('kept')
    expect(await check('{"po')).toBe('kept')
  })

  it('is kept when the read fails, as an antivirus may make it on Windows', async () => {
    const world = makeWorld()
    world.scheduler.free = true
    const ports = world.portsOf(0, pidOf(0))
    ports.read = () => Promise.reject(Object.assign(new Error('EBUSY'), { code: 'EBUSY' }))
    expect(await checkClaim(INFO, pidOf(0), ports)).toBe('kept')
  })
})

describe('removing daemon.json only while it is one\'s own', () => {
  it('removes the file that names the pid', async () => {
    const world = makeWorld()
    world.scheduler.free = true
    world.fs.put(INFO, JSON.stringify(infoOf(pidOf(0))))
    expect(await removeInfoFileOf(INFO, pidOf(0), world.portsOf(0, pidOf(0)), pidOf(0), OPTIONS)).toBe(true)
    expect(world.fs.list(DIR)).toEqual([])
  })

  it("never moves a file that names another pid, so its name is never free", async () => {
    const world = makeWorld()
    world.scheduler.free = true
    world.fs.put(INFO, JSON.stringify(infoOf(pidOf(1))))
    const ports = world.portsOf(0, pidOf(0))
    let renames = 0
    const rename = ports.rename
    ports.rename = (from, to) => {
      renames++
      return rename(from, to)
    }
    expect(await removeInfoFileOf(INFO, pidOf(0), ports, pidOf(0), OPTIONS)).toBe(false)
    expect(renames).toBe(0)
    expect(world.fs.list(DIR)).toEqual(['daemon.json'])
  })

  it('puts back a claim made between its read and its move', async () => {
    const world = makeWorld()
    world.scheduler.free = true
    world.fs.put(INFO, JSON.stringify(infoOf(pidOf(0))))
    const ports = world.portsOf(0, pidOf(0))
    const rename = ports.rename
    ports.rename = async (from, to) => {
      // Another server took the file over meanwhile.
      world.fs.unlink(INFO)
      world.fs.put(INFO, JSON.stringify(infoOf(pidOf(1))))
      return rename(from, to)
    }
    expect(await removeInfoFileOf(INFO, pidOf(0), ports, pidOf(0), OPTIONS)).toBe(false)
    expect(JSON.parse(world.fs.content(INFO)!)).toMatchObject({ pid: pidOf(1) })
    expect(world.fs.list(DIR)).toEqual(['daemon.json'])
  })

  it("leaves a new server named, in every order, when a stopping server removes its own file meanwhile", async () => {
    // Server 0 stops: its port is closed, so it no longer answers, and it removes its daemon.json.
    // Server 1 starts at the same time and finds that file dead.
    let run: { world: World; outcome?: ClaimOutcome } | undefined
    const stopping = pidOf(0)
    const starting = pidOf(1)
    const runs = await everySchedule(
      3,
      () => {
        const world = makeWorld()
        world.fs.put(INFO, JSON.stringify(infoOf(stopping)), 10_000)
        world.alive.add(stopping)
        world.silentFor.set(stopping, Number.POSITIVE_INFINITY)
        run = { world }
        const programs = [
          async () => {
            await removeInfoFileOf(INFO, stopping, world.portsOf(0, stopping), stopping, OPTIONS)
            world.alive.delete(stopping)
          },
          async () => {
            world.alive.add(starting)
            run!.outcome = await claimInfoFile(INFO, infoOf(starting), world.portsOf(1, starting), OPTIONS)
          },
        ]
        return { world, programs }
      },
      (world, schedule) => {
        const where = `schedule ${schedule.join('')}: ${JSON.stringify(run!.outcome)}, files ${world.fs.list(DIR).join(' ')}`
        expect(run!.outcome, where).toBe('won')
        expect(JSON.parse(world.fs.content(INFO) ?? '{}'), where).toMatchObject({ pid: starting })
        expect(world.fs.list(DIR), where).toEqual(['daemon.json'])
      },
    )
    expect(runs).toBeGreaterThan(1)
  }, 120_000)
})

describe('removing what a claim ended from outside left', () => {
  const ownFiles = (pid: number) => ['tmp', 'stale', 'probe', 'probe-link'].map((kind) => `${INFO}.${pid}.${kind}`)

  it("removes the ended process's own files only, never daemon.json, nor another's", async () => {
    const world = makeWorld()
    world.scheduler.free = true
    world.fs.put(INFO, JSON.stringify(infoOf(pidOf(0))))
    for (const file of ownFiles(pidOf(1))) world.fs.put(file, '{}')
    world.fs.put(`${INFO}.${pidOf(2)}.tmp`, '{}')
    await removeOwnFilesOf(INFO, pidOf(1), world.portsOf(0, pidOf(0)), OPTIONS)
    expect(world.fs.list(DIR).sort()).toEqual(['daemon.json', `daemon.json.${pidOf(2)}.tmp`])
  })

  it('keeps them while that process still runs', async () => {
    const world = makeWorld()
    world.scheduler.free = true
    world.alive.add(pidOf(1))
    world.fs.put(`${INFO}.${pidOf(1)}.tmp`, '{}')
    await removeOwnFilesOf(INFO, pidOf(1), world.portsOf(0, pidOf(0)), OPTIONS)
    expect(world.fs.list(DIR)).toEqual([`daemon.json.${pidOf(1)}.tmp`])
  })
})

describe("a server's watch on its claim", () => {
  const setup = (content: string) => {
    const world = makeWorld()
    world.scheduler.free = true
    world.fs.put(INFO, content)
    let onEvent: (() => void) | undefined
    let tick: (() => void) | undefined
    const closed = { watch: false, timer: false }
    let lost = 0
    const stop = watchClaim(
      INFO,
      pidOf(0),
      world.portsOf(0, pidOf(0)),
      {
        watch: (dir, event) => {
          expect(dir).toBe(DIR)
          onEvent = event
          return { close: () => (closed.watch = true) }
        },
        every: (ms, fire) => {
          expect(ms).toBe(30_000)
          tick = fire
          return { clear: () => (closed.timer = true) }
        },
      },
      () => lost++,
    )
    return { world, fire: () => onEvent!(), tick: () => tick!(), closed, lost: () => lost, stop }
  }
  const settled = () => new Promise((resolve) => setImmediate(resolve))

  it('stops the server when daemon.json names another pid, on a change in the folder', async () => {
    const watched = setup(JSON.stringify(infoOf(pidOf(0))))
    watched.fire()
    await settled()
    expect(watched.lost()).toBe(0)
    watched.world.fs.names.get(INFO)!.content = JSON.stringify(infoOf(pidOf(1)))
    watched.fire()
    watched.fire()
    await settled()
    expect(watched.lost()).toBe(1)
    expect(watched.closed).toEqual({ watch: true, timer: true })
  })

  it('reads every 30 s too, for folders whose changes send no events', async () => {
    const watched = setup(JSON.stringify(infoOf(pidOf(1))))
    watched.tick()
    await settled()
    expect(watched.lost()).toBe(1)
  })

  it('reads one at a time: a burst of events makes one more read, not one each', async () => {
    const watched = setup(JSON.stringify(infoOf(pidOf(0))))
    const ports = watched.world.portsOf(0, pidOf(0))
    let reads = 0
    const read = watched.world.fs.read.bind(watched.world.fs)
    watched.world.fs.read = (file) => {
      reads++
      return read(file)
    }
    for (let i = 0; i < 10; i++) watched.fire()
    await settled()
    expect(reads).toBeLessThanOrEqual(2)
    expect(ports).toBeDefined()
  })

  it('goes on with the 30 s read when the watch fails or can\'t start', async () => {
    const world = makeWorld()
    world.scheduler.free = true
    world.fs.put(INFO, JSON.stringify(infoOf(pidOf(1))))
    let tick: (() => void) | undefined
    let lost = 0
    watchClaim(
      INFO,
      pidOf(0),
      world.portsOf(0, pidOf(0)),
      {
        watch: () => {
          throw Object.assign(new Error('not supported'), { code: 'ERR_FEATURE_UNAVAILABLE_ON_PLATFORM' })
        },
        every: (_ms, fire) => {
          tick = fire
          return { clear: () => {} }
        },
      },
      () => lost++,
    )
    tick!()
    await settled()
    expect(lost).toBe(1)
  })

  it('changes nothing once stopped', async () => {
    const watched = setup(JSON.stringify(infoOf(pidOf(1))))
    watched.stop()
    expect(watched.closed).toEqual({ watch: true, timer: true })
    watched.fire()
    await settled()
    expect(watched.lost()).toBe(0)
  })
})
