import { execFileSync } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { projectKey } from '../../src/adapters/projects.js'
import { RepositoryPublisher } from '../../src/adapters/repositoryPublisher.js'
import { workflowZero } from '../../src/core/workflow.js'
import { stopProjectServer } from '../../src/projectServer.js'
import { VERSION } from '../../src/version.js'
import { openViewer } from '../../src/viewer.js'
import { fromSources, OBJECTIVE, tempDir } from '../helpers.js'

// The viewer opens in Claude's own browser pane when the agent has one (issue #42): the skill then
// asks viewer_open not to open the system browser too.

let root: Awaited<ReturnType<typeof tempDir>>
let env: NodeJS.ProcessEnv
let work: string
let key: string

beforeAll(async () => {
  root = await tempDir('viewer-open')
  env = { ...process.env, DRILLMASTER_HOME: path.join(root.dir, 'home'), DRILLMASTER_REVIEWER: 'none' }
  delete env.DRILLMASTER_BROWSER
  const place = { url: path.join(root.dir, 'drillmaster.git'), folder: 'shop' }
  key = projectKey(place)
  execFileSync('git', ['init', '--bare', '--quiet', '--initial-branch=main', place.url])
  work = path.join(root.dir, 'work')
  await mkdir(work)
  await writeFile(path.join(work, '.drillmaster'), JSON.stringify({ drillmaster_repository: place.url, folder: place.folder }))
  await RepositoryPublisher.forProject(path.join(root.dir, 'setup-clones'), key, place, 'w_setup').setUp(workflowZero(OBJECTIVE as never), VERSION)
}, 60_000)

afterAll(async () => {
  await stopProjectServer(key, env)
  await root.remove()
})

/** Opens the viewer of the test project with a fake system browser, and says what it was asked to open. */
async function openWith(options: { systemBrowser?: boolean }, envOverride: NodeJS.ProcessEnv = {}) {
  const opened: string[] = []
  const result = await openViewer(work, { ...env, ...envOverride }, { ...options, open: (url) => opened.push(url), startCommand: fromSources })
  return { ...result, opened }
}

describe('opening the viewer, with or without the system browser', () => {
  it('opens the system browser once, at the address, by default', async () => {
    const { url, text, opened } = await openWith({})
    expect(url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/$/)
    expect(opened).toEqual([url])
    expect(text).toContain(`Drillmaster viewer of this project: ${url}`)
    expect(text).toContain('Asked the default browser to open it.')
    expect((await fetch(url!)).ok).toBe(true)
  }, 60_000)

  it("opens no system browser when told not to, and says to open it in Claude's browser pane", async () => {
    const { url, text, opened } = await openWith({ systemBrowser: false })
    expect(opened).toEqual([])
    expect(text).toBe(`Drillmaster viewer of this project: ${url}\nNot opened in the system browser (system_browser: false): open the address in Claude's browser pane.`)
  }, 60_000)

  it('opens nothing with DRILLMASTER_BROWSER=none, and says why; system_browser: false says its own text', async () => {
    const none = await openWith({}, { DRILLMASTER_BROWSER: 'none' })
    expect(none.opened).toEqual([])
    expect(none.text).toBe(`Drillmaster viewer of this project: ${none.url}\nNot opened in a browser (DRILLMASTER_BROWSER=none): open the address.`)
    const both = await openWith({ systemBrowser: false }, { DRILLMASTER_BROWSER: 'none' })
    expect(both.opened).toEqual([])
    expect(both.text).toContain('Not opened in the system browser (system_browser: false)')
  }, 60_000)

  it('opens nothing in a folder that is no project', async () => {
    const opened: string[] = []
    const result = await openViewer(root.dir, env, { open: (url) => opened.push(url), startCommand: fromSources })
    expect(result.url).toBeUndefined()
    expect(result.text).toMatch(/not a Drillmaster project/)
    expect(opened).toEqual([])
  })
})
