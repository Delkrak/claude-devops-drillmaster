import path from 'node:path'
import { performance } from 'node:perf_hooks'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Drillmaster } from '../../src/app.js'
import { JsonlStore } from '../../src/adapters/stores.js'
import { migrateEvent } from '../../src/core/feedback.js'
import { foldState } from '../../src/core/state.js'
import { SYNTHETIC_DIR, writeSyntheticLog } from '../fixtures/syntheticLog.js'
import { tempDir, testPorts } from '../helpers.js'

// Issue #59: a hook, a tool call or a page must not read and replay the whole log. Each check is
// against a yardstick taken in the same run, so a slower or busier machine moves both sides.

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!

/** Times `a` and `b` in turn, `times` each, so both see the same load: their medians. */
async function timedInTurn(times: number, a: () => Promise<unknown>, b: () => Promise<unknown>) {
  await a()
  await b()
  const spentA: number[] = []
  const spentB: number[] = []
  for (let i = 0; i < times; i++) {
    for (const [run, spent] of [[a, spentA], [b, spentB]] as const) {
      const start = performance.now()
      await run()
      spent.push(performance.now() - start)
    }
  }
  return [median(spentA), median(spentB)] as const
}

async function served(root: string, items: number) {
  const projectsRoot = path.join(root, `projects-${items}`)
  const { key } = await writeSyntheticLog(projectsRoot, items, 100)
  const store = new JsonlStore(projectsRoot)
  const app = new Drillmaster({ ...testPorts(), store }, { checkLog: false })
  let n = 0
  const hook = () => app.hook(SYNTHETIC_DIR, 'PreToolUse', { session_id: 'timing', tool_name: 'Bash', tool_use_id: `tu_timing_${n++}`, tool_input: { command: 'ls' } })
  return { app, store, key, hook }
}

describe('a long history costs a hook and a page no full replay (issue #59)', () => {
  let root: Awaited<ReturnType<typeof tempDir>>
  let small: Awaited<ReturnType<typeof served>>
  let large: Awaited<ReturnType<typeof served>>

  beforeAll(async () => {
    root = await tempDir('log-timing')
    small = await served(root.dir, 3)
    large = await served(root.dir, 300)
  }, 120_000)
  afterAll(async () => {
    await small?.app.idle()
    await large?.app.idle()
    await root?.remove()
  })

  it('takes a hook on a log of 30,000 events at most 4 times as long as on one of 300', async () => {
    const [onSmall, onLarge] = await timedInTurn(50, small.hook, large.hook)
    expect(onLarge, `median hook: ${onLarge.toFixed(1)} ms on 30,000 events, ${onSmall.toFixed(1)} ms on 300`).toBeLessThanOrEqual(4 * Math.max(onSmall, 1))
  }, 120_000)

  it('makes the work items list page in at most half the time of one plain read and fold of the log', async () => {
    // An event before each load, so no cached page can answer.
    const [readAndFold, page] = await timedInTurn(
      20,
      async () => foldState((await large.store.read(large.key)).map(migrateEvent)),
      async () => {
        await large.hook()
        await large.app.workItemsList(large.key)
      },
    )
    // `page` includes the hook; the bound is on the page and the hook together, which is stricter.
    expect(page, `median hook and page: ${page.toFixed(1)} ms; one read and fold: ${readAndFold.toFixed(1)} ms`).toBeLessThanOrEqual(readAndFold / 2)
  }, 120_000)
})
