import { execFileSync, spawn } from 'node:child_process'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DotDrillmasterResolver, projectKey } from '../../src/adapters/projects.js'
import { Drillmaster } from '../../src/app.js'
import { listen, type RunningServer } from '../../src/daemon/http.js'
import { VERSION } from '../../src/version.js'
import { OBJECTIVE, pinByHand, tempDir, testPorts, withoutClaudeConfig } from '../helpers.js'
import { OLD_PLUGIN_ID } from '../oldNames.js'

// What the session-start hook (scripts/hook.mjs, on the committed bundle) tells Owner and Agent
// about the project's pin.

const HOOK = path.resolve(import.meta.dirname, '../../../scripts/hook.mjs')
const [MAJOR, MINOR] = VERSION.split('.').map(Number) as [number, number]
let root: Awaited<ReturnType<typeof tempDir>>
let server: RunningServer
let work: string
let place: { url: string; folder: string }
const home = () => path.join(root.dir, 'home')
const infoFile = () => path.join(home(), 'projects', projectKey(place), 'daemon.json')
const pin = (version: string) => pinByHand(place.url, place.folder, version, root.dir)

const claudeConfig = () => path.join(root.dir, 'claude-config')

function sessionStart({ projectDir = work, env = withoutClaudeConfig(process.env, claudeConfig()) }: { projectDir?: string; env?: NodeJS.ProcessEnv } = {}) {
  return new Promise<{ code: number | null; output: { systemMessage?: string; hookSpecificOutput?: { additionalContext?: string } }; ms: number }>((resolve) => {
    const started = Date.now()
    const child = spawn(process.execPath, [HOOK, 'SessionStart'], { env: { ...env, DRILLMASTER_HOME: home(), CLAUDE_PROJECT_DIR: projectDir, DRILLMASTER_REVIEWER: 'none' } })
    let stdout = ''
    child.stdout.on('data', (d) => (stdout += d))
    child.on('close', (code) => resolve({ code, output: stdout ? JSON.parse(stdout) : {}, ms: Date.now() - started }))
    child.stdin.end(JSON.stringify({ session_id: `s${Date.now()}`, source: 'startup', hook_event_name: 'SessionStart' }))
  })
}

const announce = () => writeFile(infoFile(), JSON.stringify({ port: server.port, pid: process.pid, url: server.url, version: VERSION }))

beforeAll(async () => {
  root = await tempDir('session-notice')
  place = { url: path.join(root.dir, 'drillmaster.git'), folder: 'notice' }
  execFileSync('git', ['init', '--bare', '--quiet', '--initial-branch=main', place.url])
  work = path.join(root.dir, 'work')
  await mkdir(work)
  execFileSync('git', ['init', '--quiet'], { cwd: work })
  const app = new Drillmaster({ ...testPorts(), projects: new DotDrillmasterResolver() }, { repositories: { writer: 'w_n', projectsRoot: path.join(root.dir, 'server-home', 'projects') } })
  server = await listen(app)
  expect((await app.callTool(work, 'workflow_setup', { objective: OBJECTIVE.text, measures: OBJECTIVE.measures, drillmaster_repository: place.url, folder: place.folder })).isError).toBeUndefined()
  await app.idle()
  await mkdir(path.dirname(infoFile()), { recursive: true })
})
afterAll(async () => {
  await server.close()
  await root.remove()
})

describe('the session-start notice about the pin', () => {
  it('says nothing when the pin is this version', async () => {
    await announce()
    const { code, output } = await sessionStart()
    expect(code).toBe(0)
    expect(output.systemMessage).toBeUndefined()
    expect(output.hookSpecificOutput?.additionalContext).toMatch(/Drillmaster runs this project/)
  })

  it('tells Owner and Agent a pin behind this version holds writes, and how to move it', async () => {
    await pin('0.4.0')
    await announce()
    const { output } = await sessionStart()
    expect(output.systemMessage).toMatch(/serves this project, which is pinned to Drillmaster 0\.4\.0.*writes nothing to the Drillmaster repository.*every worktree and on every machine.*\/drillmaster:upgrade/s)
    expect(output.hookSpecificOutput?.additionalContext).toMatch(/Drillmaster runs this project[\s\S]*pinned to Drillmaster 0\.4\.0/)
  })

  it("says, within seconds, that a newer pin can't be served, and what to do", async () => {
    await pin(`${MAJOR}.${MINOR + 1}.0`)
    await rm(infoFile(), { force: true })
    const { code, output, ms } = await sessionStart()
    expect(code).toBe(0)
    expect(output.systemMessage).toMatch(/can't serve this project: .*newer than this plugin's .*Update the plugin/s)
    expect(ms).toBeLessThan(15_000)
    await pin(VERSION)
  })
})

describe('the session-start warning that the plugin of before 0.16.0 still runs here', () => {
  /** The old plugin enabled in the user's settings and installed for the user, in the test's own Claude Code config. */
  const oldPluginEnabled = async (install: { scope: string; projectPath?: string } = { scope: 'user' }) => {
    await mkdir(path.join(claudeConfig(), 'plugins'), { recursive: true })
    await writeFile(path.join(claudeConfig(), 'settings.json'), JSON.stringify({ enabledPlugins: { [OLD_PLUGIN_ID]: true } }))
    await writeFile(path.join(claudeConfig(), 'plugins', 'installed_plugins.json'), JSON.stringify({ version: 2, plugins: { [OLD_PLUGIN_ID]: [{ ...install, version: '0.14.0' }] } }))
  }
  const WARNING = /The Drillmaster plugin of before 0\.16\.0, .* still runs in this folder: .* is enabled in .*settings\.json\..*Move to drillmaster as the Drillmaster README says/s

  it('is added after the pin notice, each its own paragraph, on the fast path, and Agent is told too', async () => {
    await oldPluginEnabled()
    await pin('0.4.0')
    await announce()
    const { code, output } = await sessionStart()
    expect(code).toBe(0)
    const [pinNotice, warning, ...rest] = output.systemMessage!.split('\n\n')
    expect(pinNotice).toMatch(/pinned to Drillmaster 0\.4\.0.*\/drillmaster:upgrade/s)
    expect(warning).toMatch(WARNING)
    expect(rest).toEqual([])
    expect(output.hookSpecificOutput?.additionalContext).toMatch(/Drillmaster runs this project[\s\S]*pinned to Drillmaster 0\.4\.0[\s\S]*still runs in this folder/)
    await pin(VERSION)
  })

  it('is the only notice when the pin is this version', async () => {
    await oldPluginEnabled()
    await announce()
    const { output } = await sessionStart()
    expect(output.systemMessage).toMatch(WARNING)
    expect(output.systemMessage).not.toMatch(/pinned to/)
    expect(output.hookSpecificOutput?.additionalContext).toMatch(/Drillmaster runs this project[\s\S]*still runs in this folder/)
  })

  it('is not given in a folder that is no Drillmaster project', async () => {
    await oldPluginEnabled()
    const plain = path.join(root.dir, 'plain')
    await mkdir(plain, { recursive: true })
    const { code, output } = await sessionStart({ projectDir: plain })
    expect(code).toBe(0)
    expect(output).toEqual({})
  })

  it('is whole without git on the PATH, comparing only the folder itself', async () => {
    await oldPluginEnabled({ scope: 'project', projectPath: work })
    await announce()
    const noGit = path.join(root.dir, 'no-git')
    await mkdir(noGit, { recursive: true })
    const env = Object.fromEntries(Object.entries(withoutClaudeConfig(process.env, claudeConfig())).filter(([name]) => name.toUpperCase() !== 'PATH'))
    const { code, output } = await sessionStart({ env: { ...env, PATH: noGit } })
    expect(code).toBe(0)
    expect(output.systemMessage).toMatch(WARNING)
    expect(output.hookSpecificOutput?.additionalContext).toMatch(/Drillmaster runs this project/)
  })

  it('is not given when Claude Code config holds no old plugin', async () => {
    await rm(claudeConfig(), { recursive: true, force: true })
    await announce()
    const { output } = await sessionStart()
    expect(output.systemMessage).toBeUndefined()
  })
})
