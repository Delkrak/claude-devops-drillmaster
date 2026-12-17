import { execFileSync } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DotDrillmasterResolver } from '../../src/adapters/projects.js'
import { itemsWaitingForMeasures } from '../../src/core/judgedMeasures.js'
import { Drillmaster } from '../../src/app.js'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { workflowJson } from '../../src/core/repositoryLayout.js'
import { VERSION } from '../../src/version.js'
import { KEEPER_EVENTS } from '../fixtures/keeperShaped.js'
import { tempDir, testPorts } from '../helpers.js'

// Old data converts in the read models only (issue #39): a history written before 0.15 is
// published again exactly as it was written, byte for byte.

const WRITER = 'w_a'
const FOLDER = 'shop'

let root: Awaited<ReturnType<typeof tempDir>>
let remote: string
const git = (cwd: string, ...args: string[]) => execFileSync('git', ['-c', 'core.autocrlf=false', '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, encoding: 'utf8' })

/**
 * Keeper's history as a 0.14 server on machine w_a stored it, a minute apart: a server's clock
 * only moves on, and an import puts what it brings in in time order.
 */
const OLD_EVENTS = KEEPER_EVENTS.map((event, index) => ({ ...event, at: new Date(Date.UTC(2026, 10, 1, 8, index)).toISOString(), drillmaster_version: '0.14.0', writer: WRITER }) as DrillmasterEvent)
const OLD_WORKFLOW = (OLD_EVENTS[0] as Extract<DrillmasterEvent, { type: 'project_initialized' }>).workflow
const VERSION_FILE = `workflows/${OLD_WORKFLOW.version}.json`

const itemOf = (event: DrillmasterEvent) => ('work_item_id' in event && typeof event.work_item_id === 'string' ? event.work_item_id : undefined)

/** The file each old event was written to in layout 2, by hand: the item's events or traces, else the project's. */
function fileOf(event: DrillmasterEvent) {
  const item = itemOf(event)
  if (item) return `${FOLDER}/items/${item}/${event.type === 'work_trace' ? 'traces' : 'events'}/${WRITER}.jsonl`
  if (event.type === 'project_initialized') return `${FOLDER}/workflow/${WRITER}.jsonl`
  if (event.type === 'change_staged') return `${FOLDER}/staged/${WRITER}.jsonl`
  if (event.type === 'work_trace') return `${FOLDER}/traces/${event.at.slice(0, 10)}/${WRITER}.jsonl`
  throw new Error(`no file for ${event.type} in this test`)
}

/** Each old event as its line: a workflow event names its version file instead of holding the workflow. */
function lineOf(event: DrillmasterEvent) {
  if (event.type !== 'project_initialized') return JSON.stringify(event)
  const { workflow: _workflow, ...rest } = event
  return JSON.stringify({ ...rest, workflow_file: VERSION_FILE })
}

/** The old event files, by the branch they are on: an open work item's on its own branch, the project's on main. */
function oldFiles() {
  const byBranch = new Map<string, Map<string, string>>()
  for (const event of OLD_EVENTS) {
    const item = itemOf(event)
    const branch = item ? `drillmaster/${item}` : 'main'
    const files = byBranch.get(branch) ?? new Map<string, string>()
    files.set(fileOf(event), `${files.get(fileOf(event)) ?? ''}${lineOf(event)}\n`)
    byBranch.set(branch, files)
  }
  return byBranch
}

/** Commits the old files to the remote as the 0.14 server pushed them: main first, then each item's branch from it. */
async function pushOldRepository() {
  const hand = path.join(root.dir, 'hand')
  git(root.dir, 'clone', '--quiet', remote, hand)
  const commit = async (branch: string, files: Record<string, string>) => {
    git(hand, 'checkout', '--quiet', ...(branch === 'main' ? ['-B', 'main'] : ['-B', branch, 'main']))
    for (const [filePath, text] of Object.entries(files)) {
      await mkdir(path.dirname(path.join(hand, filePath)), { recursive: true })
      await writeFile(path.join(hand, filePath), text)
    }
    git(hand, 'add', '-A')
    git(hand, 'commit', '--quiet', '-m', `0.14: ${branch}`)
    git(hand, 'push', '--quiet', 'origin', branch)
  }
  const { main, ...items } = Object.fromEntries([...oldFiles()].map(([branch, files]) => [branch, Object.fromEntries(files)]))
  await commit('main', {
    [`${FOLDER}/drillmaster.json`]: JSON.stringify({ drillmaster_version: VERSION, layout: 2 }, null, 2) + '\n',
    [`${FOLDER}/${VERSION_FILE}`]: workflowJson(OLD_WORKFLOW),
    ...main,
  })
  for (const [branch, files] of Object.entries(items)) await commit(branch, files)
}

beforeAll(async () => {
  root = await tempDir('old-history-publish')
  remote = path.join(root.dir, 'drillmaster.git')
  execFileSync('git', ['init', '--bare', '--quiet', '--initial-branch=main', remote])
  await pushOldRepository()
}, 120_000)
afterAll(() => root.remove())

describe('a history from before 0.15, published again (issue #39)', () => {
  it('publishes every old event file byte for byte as it was written, beside the new events', async () => {
    const work = path.join(root.dir, 'work')
    await mkdir(work)
    await writeFile(path.join(work, '.drillmaster'), JSON.stringify({ drillmaster_repository: remote, folder: FOLDER }))
    // The same machine after the upgrade: Drillmaster 0.15, writer w_a, with a fresh home that imports the history.
    const ports = { ...testPorts(), projects: new DotDrillmasterResolver() }
    const app = new Drillmaster(ports, { repositories: { writer: WRITER, projectsRoot: path.join(root.dir, 'home', 'projects') } })
    await app.hook(work, 'SessionStart', { session_id: 's1', source: 'startup' })
    await app.idle()
    expect((await app.events(work)).map((event) => event.id)).toEqual(expect.arrayContaining(OLD_EVENTS.map((event) => event.id)))

    // A start is a publish moment: every file of this writer is written again, the old ones included.
    const started = await app.callTool(work, 'work_item_start', { key: 'KEE-99', title: 'CSV export', description: 'the first work item on 0.15' })
    expect(started.isError).toBeUndefined()
    await app.idle()
    const { work_item_id: newItem } = started.structuredContent as { work_item_id: string }
    expect(git(remote, 'show', `drillmaster/${newItem}:${FOLDER}/items/${newItem}/events/${WRITER}.jsonl`)).toContain('"key":"KEE-99"')

    // A delivered item the old server never judged is judged now (issue #66): its measures_judged follows its old lines, which stay byte for byte.
    const judgedNow = new Set(itemsWaitingForMeasures(OLD_EVENTS))
    for (const [branch, files] of oldFiles()) {
      for (const [filePath, text] of files) {
        const item = branch.replace('drillmaster/', '')
        // Judged now, a delivered item with Agent's post mortem is complete: its branch merges to main.
        const completeNow = judgedNow.has(item) && OLD_EVENTS.some((event) => event.type === 'post_mortem_written' && event.work_item_id === item && event.author === 'agent')
        const published = git(remote, 'show', `${completeNow ? 'main' : branch}:${filePath}`)
        if (!judgedNow.has(item) || !filePath.includes('/events/')) {
          expect(published, `${branch}:${filePath}`).toBe(text)
          continue
        }
        expect(published.startsWith(text), `${branch}:${filePath}`).toBe(true)
        expect(published.slice(text.length).trim().split('\n').map((line) => JSON.parse(line).type)).toEqual(['measures_judged'])
      }
    }
    expect(git(remote, 'show', `main:${FOLDER}/${VERSION_FILE}`)).toBe(workflowJson(OLD_WORKFLOW))
  }, 120_000)
})
