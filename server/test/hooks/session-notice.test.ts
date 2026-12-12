import { execFileSync, spawn } from 'node:child_process'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DotDrillmasterResolver, projectKey } from '../../src/adapters/projects.js'
import { RepositoryPublisher } from '../../src/adapters/repositoryPublisher.js'
import { Drillmaster } from '../../src/app.js'
import { listen, type RunningServer } from '../../src/daemon/http.js'
import { VERSION } from '../../src/version.js'
import { OBJECTIVE, tempDir, testPorts } from '../helpers.js'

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
const pin = (version: string) => RepositoryPublisher.forProject(path.join(root.dir, 'pin-clones'), projectKey(place), place, 'w_pin').pushPin(version)

function sessionStart() {
  return new Promise<{ code: number | null; output: { systemMessage?: string; hookSpecificOutput?: { additionalContext?: string } }; ms: number }>((resolve) => {
    const started = Date.now()
    const child = spawn(process.execPath, [HOOK, 'SessionStart'], { env: { ...process.env, DRILLMASTER_HOME: home(), CLAUDE_PROJECT_DIR: work, DRILLMASTER_REVIEWER: 'none' } })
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
  expect((await app.callTool(work, 'workflow_retrospective', { action: 'setup', objective: OBJECTIVE.text, measures: OBJECTIVE.measures, drillmaster_repository: place.url, folder: place.folder })).isError).toBeUndefined()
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
    expect(output.systemMessage).toMatch(/serves this project, which is pinned to Drillmaster 0\.4\.0.*writes nothing to the Drillmaster repository.*every worktree and on every machine.*\/devops-drillmaster:upgrade/s)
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
