import { execFileSync } from 'node:child_process'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { projectKey } from '../../src/adapters/projects.js'
import { stopProjectServer } from '../../src/projectServer.js'
import { VERSION } from '../../src/version.js'
import { OBJECTIVE, pinByHand, tempDir } from '../helpers.js'
import { OLD_UPGRADE_COMMAND } from '../oldNames.js'
import { useRepositoryTimeout } from '../repositoryTimeout.js'

// The shim's server sets the project up and moves its pin: it publishes to a Drillmaster repository.
useRepositoryTimeout()

const SERVER_DIR = path.resolve(import.meta.dirname, '../..')
let home: Awaited<ReturnType<typeof tempDir>>
let project: Awaited<ReturnType<typeof tempDir>>
let client: Client
let drillmasterRepository: string

const text = (result: Awaited<ReturnType<Client['callTool']>>) =>
  (result.content as { type: string; text: string }[])[0]!.text
const key = () => projectKey({ url: drillmasterRepository, folder: 'shim' })
const serverInfoFile = () => path.join(home.dir, 'projects', key(), 'daemon.json')
const cloneDir = () => path.join(home.dir, 'projects', key(), 'repository.git')
/**
 * Stops the project's server as `drillmaster upgrade` does: it finishes its work and its git commands
 * first, which under load takes longer than the 10 s a session start waits, so up to the minute the
 * upgrade waits.
 */
const stopServer = () => stopProjectServer(key(), { ...process.env, DRILLMASTER_HOME: home.dir }, undefined, { exitWithinMs: 60_000, waitForSilent: true })
/** A test that stops the server: the stop's minute, and the test's own work after it. */
const STOP_TEST_TIMEOUT_MS = 120_000

beforeAll(async () => {
  home = await tempDir('home')
  project = await tempDir('project')
  drillmasterRepository = path.join(home.dir, 'drillmaster.git')
  execFileSync('git', ['init', '--bare', '--quiet', '--initial-branch=main', drillmasterRepository])
  client = new Client({ name: 'shim-test', version: '0.0.0' })
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: ['--import', 'tsx', path.join(SERVER_DIR, 'src', 'cli.ts'), 'mcp'],
      cwd: SERVER_DIR,
      env: { ...(process.env as Record<string, string>), DRILLMASTER_HOME: home.dir, CLAUDE_PROJECT_DIR: project.dir, DRILLMASTER_REVIEWER: 'none', DRILLMASTER_BROWSER: 'none' },
      stderr: 'pipe',
    }),
  )
})

afterAll(async () => {
  await client?.close()
  // Only a server that answers as the project's: the file may name a stopped one's pid, which another
  // program may have taken since.
  await stopServer().catch(() => {})
  await project.remove()
  await home.remove()
}, STOP_TEST_TIMEOUT_MS)

describe('stdio MCP shim', () => {
  it('lists the tools in a folder that is no project yet, where only setup works', async () => {
    const { tools } = await client.listTools()
    expect(tools.map((t) => t.name)).toEqual([
      'workflow_get',
      'workflow_find',
      'workflow_setup',
      'workflow_retrospective',
      'workflow_stage',
      'work_item_start',
      'work_item_resume',
      'work_item_update',
      'work_item_skip',
      'work_item_report',
      'work_item_gate',
      'work_item_deliver',
      'work_item_stop',
      'work_item_abandon',
      'work_item_status',
      'work_item_find',
      'query_logs',
      'viewer_open',
      'drillmaster_upgrade',
    ])
    const before = await client.callTool({ name: 'workflow_get', arguments: {} })
    expect(before.isError).toBe(true)
    expect(text(before)).toMatch(/not a Drillmaster project/)
    // Setup is its own tool (issue #39): the old call names it, though there is no project yet.
    const oldSetup = await client.callTool({ name: 'workflow_retrospective', arguments: { action: 'setup', objective: OBJECTIVE.text, measures: OBJECTIVE.measures, drillmaster_repository: drillmasterRepository, folder: 'shim' } })
    expect(oldSetup.isError).toBe(true)
    expect(text(oldSetup)).toMatch(/^workflow_retrospective has no setup action now: call workflow_setup\(/)
  })

  it('says a folder that is no project has no viewer, and points at setup', async () => {
    const result = await client.callTool({ name: 'viewer_open', arguments: {} })
    expect(result.isError).toBeFalsy()
    expect(text(result)).toMatch(/not a Drillmaster project.*\/drillmaster:setup/s)
  })

  it("sets the project up through the project's own server, at this version", async () => {
    const setup = await client.callTool({
      name: 'workflow_setup',
      arguments: { objective: OBJECTIVE.text, measures: OBJECTIVE.measures, drillmaster_repository: drillmasterRepository, folder: 'shim' },
    })
    expect(setup.isError).toBeFalsy()
    const info = JSON.parse(await readFile(serverInfoFile(), 'utf8')) as { url: string; version: string }
    expect(info).toMatchObject({ url: expect.stringMatching(/^http:\/\/127\.0\.0\.1:\d+$/), version: VERSION })
    expect(JSON.parse(await readFile(path.join(project.dir, '.drillmaster'), 'utf8'))).toEqual({ drillmaster_repository: drillmasterRepository, folder: 'shim' })
    const after = await client.callTool({ name: 'workflow_get', arguments: {} })
    expect(JSON.parse(text(after))).toMatchObject({ kind: 'overview', version: '0.0.0', objective: OBJECTIVE })
  })

  it('keeps the events in the isolated home only', async () => {
    const { url } = JSON.parse(await readFile(serverInfoFile(), 'utf8')) as { url: string }
    const res = await fetch(`${url}/state?project=${encodeURIComponent(project.dir)}`)
    const { events } = (await res.json()) as { events: { type: string }[] }
    expect(events.map((e) => e.type)).toEqual(['project_initialized'])
  })

  it('gives Claude Code the markdown rendering, without structuredContent to show instead', async () => {
    const started = await client.callTool({ name: 'work_item_start', arguments: { key: '#1', title: 'the work item under test', description: 'through the shim' } })
    expect(started.structuredContent).toBeUndefined()
    expect(text(started)).toContain('# Work item ')
    expect(text(started)).toContain('work_item_id: wi_')
  })

  it("gives the address of the project's running viewer, from the plugin's own shim", async () => {
    const { tools } = await client.listTools()
    expect(tools.map((t) => t.name)).toContain('viewer_open')
    const { url } = JSON.parse(await readFile(serverInfoFile(), 'utf8')) as { url: string }
    const result = await client.callTool({ name: 'viewer_open', arguments: {} })
    expect(result.isError).toBeFalsy()
    expect(text(result)).toBe(`Drillmaster viewer of this project: ${url}/\nNot opened in a browser (DRILLMASTER_BROWSER=none): open the address.`)
    expect((await fetch(`${url}/`)).ok).toBe(true)
  })

  it("can be told not to open the system browser, for Claude's own browser pane (issue #42)", async () => {
    const { tools } = await client.listTools()
    const viewerOpen = tools.find((t) => t.name === 'viewer_open')!
    expect(viewerOpen.inputSchema.properties).toMatchObject({ system_browser: { type: 'boolean' } })
    expect(viewerOpen.description).toMatch(/system_browser: false/)
    const { url } = JSON.parse(await readFile(serverInfoFile(), 'utf8')) as { url: string }
    const result = await client.callTool({ name: 'viewer_open', arguments: { system_browser: false } })
    expect(result.isError).toBeFalsy()
    expect(text(result)).toBe(`Drillmaster viewer of this project: ${url}/\nNot opened in the system browser (system_browser: false): open the address in Claude's browser pane.`)
  })

  it("starts the project's server when it isn't running, and says so", async () => {
    const before = JSON.parse(await readFile(serverInfoFile(), 'utf8')) as { url: string; pid: number }
    // Stopped, not killed: a kill ended the server inside its git write, and the lock it left failed
    // every later fetch in the clone (round 30).
    expect(await stopServer()).toMatchObject({ stopped: true, exited: true })
    // A call with an argument the tool doesn't take is refused, and starts no server (issue #42).
    for (const args of [{ browser: 'pane' }, { system_browser: 'no' }]) {
      const refused = await client.callTool({ name: 'viewer_open', arguments: args })
      expect(refused.isError).toBe(true)
      expect(text(refused)).toMatch(/viewer_open takes one optional argument, system_browser \(true or false\)/)
    }
    // A stopped server removes its daemon.json: no new one is announced.
    expect(await readFile(serverInfoFile(), 'utf8').catch(() => undefined)).toBeUndefined()
    const result = await client.callTool({ name: 'viewer_open', arguments: {} })
    expect(result.isError).toBeFalsy()
    const after = JSON.parse(await readFile(serverInfoFile(), 'utf8')) as { url: string; pid: number }
    expect(after.pid).not.toBe(before.pid)
    expect(text(result)).toContain(`Drillmaster viewer of this project: ${after.url}/\nThe project's server wasn't running, so Drillmaster started it.`)
    const workflow = await client.callTool({ name: 'workflow_get', arguments: {} })
    expect(JSON.parse(text(workflow))).toMatchObject({ kind: 'overview', version: '0.0.0' })
  }, STOP_TEST_TIMEOUT_MS)
})

describe("the upgrade tool, answered by the plugin's own shim", () => {
  const place = () => ({ url: drillmasterRepository, folder: 'shim' })
  const pin = (version: string) => pinByHand(drillmasterRepository, 'shim', version, home.dir)
  const pinOnMain = () => JSON.parse(execFileSync('git', ['show', 'main:shim/drillmaster.json'], { cwd: drillmasterRepository, encoding: 'utf8' })) as { drillmaster_version: string }
  const ownerTypes = async (prompt: string) => {
    const { url } = JSON.parse(await readFile(serverInfoFile(), 'utf8')) as { url: string }
    await fetch(`${url}/hooks/UserPromptSubmit`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ project: project.dir, payload: { session_id: 'shim-s1', prompt } }) })
  }
  const [MAJOR, MINOR] = VERSION.split('.').map(Number) as [number, number]

  it('says there is nothing to move when the pin is this version', async () => {
    const result = await client.callTool({ name: 'drillmaster_upgrade', arguments: {} })
    expect(text(result)).toMatch(/already pinned to Drillmaster .*Nothing to move/)
  })

  it("moves a pin behind this version only when Owner's latest message is the command, and serves on", async () => {
    await pin('0.4.0')
    for (const words of ['what does upgrade do?', OLD_UPGRADE_COMMAND]) {
      await ownerTypes(words)
      const refused = await client.callTool({ name: 'drillmaster_upgrade', arguments: {} })
      expect(refused.isError).toBe(true)
      expect(text(refused)).toMatch(/only when Owner's latest message is the command \/drillmaster:upgrade/)
      expect(pinOnMain().drillmaster_version).toBe('0.4.0')
    }
    await ownerTypes('/drillmaster:upgrade')
    const moved = await client.callTool({ name: 'drillmaster_upgrade', arguments: {} })
    expect(moved.isError).toBeFalsy()
    expect(text(moved)).toMatch(new RegExp(`Moved this project's pin from Drillmaster 0\\.4\\.0 to ${VERSION.replace(/\./g, '\\.')}.*no restart is needed`))
    expect(pinOnMain().drillmaster_version).toBe(VERSION)
    expect(JSON.parse(text(await client.callTool({ name: 'workflow_get', arguments: {} })))).toMatchObject({ kind: 'overview' })
  })

  it("lists the tools and says at once what to do when no server here can serve the pin", async () => {
    await pin(`${MAJOR}.${MINOR + 1}.0`)
    expect(await stopServer()).toMatchObject({ stopped: true, exited: true })
    const started = Date.now()
    const upgrade = await client.callTool({ name: 'drillmaster_upgrade', arguments: {} })
    expect(upgrade.isError).toBe(true)
    expect(text(upgrade)).toMatch(/Nothing moved\. This project is pinned to Drillmaster .*newer than this plugin's .*Update the plugin/)
    const tool = await client.callTool({ name: 'workflow_get', arguments: {} })
    expect(tool.isError).toBe(true)
    expect(text(tool)).toMatch(/newer than this plugin's/)
    expect(Date.now() - started).toBeLessThan(10_000)
    expect((await client.listTools()).tools.map((t) => t.name)).toContain('drillmaster_upgrade')
    await pin(VERSION)
  }, STOP_TEST_TIMEOUT_MS)

  it('says it could not read the pin, and moves nothing, when the fetch fails: never "already pinned" from an old view', async () => {
    await pin('0.4.0')
    await client.callTool({ name: 'workflow_get', arguments: {} })
    execFileSync('git', ['remote', 'set-url', 'origin', path.join(home.dir, 'nowhere.git')], { cwd: cloneDir() })
    try {
      const result = await client.callTool({ name: 'drillmaster_upgrade', arguments: {} })
      expect(result.isError).toBe(true)
      expect(text(result)).toMatch(/could not read the pin in .*Nothing moved\./s)
      expect(pinOnMain().drillmaster_version).toBe('0.4.0')
    } finally {
      execFileSync('git', ['remote', 'set-url', 'origin', drillmasterRepository], { cwd: cloneDir() })
      await pin(VERSION)
    }
  })

  it('names a lock file a killed git left in the clone, and moves the pin once it is deleted', async () => {
    await pin('0.4.0')
    const lock = path.join(cloneDir(), 'refs', 'remotes', 'origin', 'main.lock')
    await mkdir(path.dirname(lock), { recursive: true })
    await writeFile(lock, '')
    try {
      await ownerTypes('/drillmaster:upgrade')
      const refused = await client.callTool({ name: 'drillmaster_upgrade', arguments: {} })
      expect(refused.isError).toBe(true)
      expect(text(refused)).toMatch(/main\.lock is a lock file\. If no Drillmaster server and no git runs for this project.*delete it.*Nothing moved\./s)
      expect(text(refused)).not.toMatch(/Update the plugin/)
      expect(pinOnMain().drillmaster_version).toBe('0.4.0')
    } finally {
      await rm(lock, { force: true })
    }
    await ownerTypes('/drillmaster:upgrade')
    const moved = await client.callTool({ name: 'drillmaster_upgrade', arguments: {} })
    expect(moved.isError).toBeFalsy()
    expect(text(moved)).toMatch(/Moved this project's pin from Drillmaster 0\.4\.0/)
  })
})

async function waitUntil(condition: () => Promise<boolean>, timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs
  while (!(await condition())) {
    if (Date.now() > deadline) throw new Error('timed out')
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
}
