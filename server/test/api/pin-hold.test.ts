import { execFileSync } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DotDrillmasterResolver, projectKey } from '../../src/adapters/projects.js'
import { Drillmaster } from '../../src/app.js'
import { VERSION } from '../../src/version.js'
import { OLD_UPGRADE_COMMAND } from '../oldNames.js'
import { OBJECTIVE, pinByHand, reviewOf, stageAndApply, tempDir, testPorts } from '../helpers.js'
import { useRepositoryTimeout } from '../repositoryTimeout.js'

useRepositoryTimeout()

// A server whose pin is behind its build (Keeper: pinned 0.4.0, served by a newer plugin) serves
// and records, but writes nothing to the Drillmaster repository: older builds can't read what it
// writes, and the pin still invites them.

let root: Awaited<ReturnType<typeof tempDir>>
let drillmasterRepository: string
let work: string
let folder = 'shop'
const place = () => ({ url: drillmasterRepository, folder })
const git = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
const filesOnMain = () => git(drillmasterRepository, 'ls-tree', '-r', '--name-only', 'main').split('\n').filter((file) => file.startsWith(`${folder}/`))
const textOf = (result: { content: { text?: string }[] }) => result.content[0]!.text ?? ''
const scripted = { enqueue: () => undefined }
const [MAJOR, MINOR] = VERSION.split('.').map(Number) as [number, number]
const timeIt = (n: number) => [{ change: `time it ${n}`, ops: [{ op: 'set_objective', measures: n % 2 ? ['minutes_per_item'] : ['gate_rejections_per_item'] }] }]
const pin = (version: string) => pinByHand(drillmasterRepository, folder, version, root.dir)

const machine = (writer: string) => {
  const ports = { ...testPorts({ stage_review: [reviewOf(), reviewOf('minutes_per_item'), reviewOf(), reviewOf('minutes_per_item')] }), projects: new DotDrillmasterResolver() }
  const ids = ports.ids
  ports.ids = { next: (prefix) => `${writer}_${ids.next(prefix)}`, secret: () => ids.secret() }
  return new Drillmaster(ports, { repositories: { writer, projectsRoot: path.join(root.dir, `home-${writer}`, 'projects') } })
}

/** A project of its own for each case, set up at this version in the shared Drillmaster repository. */
async function newProject(name: string) {
  folder = name
  work = path.join(root.dir, name)
  await mkdir(work)
  execFileSync('git', ['init', '--quiet'], { cwd: work })
  const setUp = machine(`w_setup_${name}`)
  const setup = await setUp.callTool(work, 'workflow_setup', { objective: OBJECTIVE.text, measures: OBJECTIVE.measures, drillmaster_repository: drillmasterRepository, folder: name })
  expect(setup.isError).toBeUndefined()
  await setUp.idle()
}

beforeAll(async () => {
  root = await tempDir('pin-hold')
  drillmasterRepository = path.join(root.dir, 'drillmaster.git')
  execFileSync('git', ['init', '--bare', '--quiet', '--initial-branch=main', drillmasterRepository])
})
afterAll(() => root.remove())

describe('a server whose pin is behind its build', () => {
  it('records locally, pushes no events and no workflow, and says to run the skill', async () => {
    await newProject('behind')
    await pin('0.4.0')
    const behind = machine('w_b')
    const session = await behind.hook(work, 'SessionStart', { session_id: 's_b', source: 'startup' })
    await behind.idle()
    const applied = await stageAndApply(behind, scripted, work, timeIt(1), { sessionId: 's_b' })
    await behind.idle()
    expect(applied.isError).toBe(true)
    expect(textOf(applied)).toMatch(/writes nothing to the Drillmaster repository while the project is pinned to Drillmaster 0\.4\.0.*\/drillmaster:upgrade.*apply again/s)
    expect(filesOnMain().filter((file) => file.includes('w_b'))).toEqual([])
    expect((await behind.events(work)).some((event) => event.type === 'change_staged')).toBe(true)
    // A hold is no failure of the repository: the next session isn't told it couldn't be updated.
    const next = await behind.hook(work, 'SessionStart', { session_id: 's_b2', source: 'startup' })
    expect(JSON.stringify(next.output ?? session.output)).not.toMatch(/could not be updated/)
  })

  it("leaves a repository in an older layout as it is, until the pin moves (round 12's layout move waits too)", async () => {
    await newProject('layout')
    // As a 0.4.0 machine left it: layout 1, no layout in the pin.
    await pin('0.4.0')
    const pinOnMain = () => JSON.parse(git(drillmasterRepository, 'show', 'main:layout/drillmaster.json')) as Record<string, unknown>
    expect(pinOnMain()).toEqual({ drillmaster_version: '0.4.0' })
    const behind = machine('w_l')
    await behind.hook(work, 'SessionStart', { session_id: 's_l', source: 'startup' })
    await behind.idle()
    const held = await stageAndApply(behind, scripted, work, timeIt(6), { sessionId: 's_l' })
    await behind.idle()
    expect(held.isError).toBe(true)
    expect(pinOnMain()).toEqual({ drillmaster_version: '0.4.0' })
    expect(filesOnMain().filter((file) => file.includes('w_l'))).toEqual([])
    await behind.hook(work, 'UserPromptSubmit', { session_id: 's_l', prompt: '/drillmaster:upgrade' })
    expect(await behind.movePin(work)).toMatchObject({ from: '0.4.0', to: VERSION, moved: true, published: true })
    expect(pinOnMain()).toEqual({ drillmaster_version: VERSION, layout: 2 })
    expect(filesOnMain().some((file) => file.includes('w_l'))).toBe(true)
  })

  it('writes again once the pin is its version, read again at the next sync', async () => {
    await newProject('moved')
    await pin('0.4.0')
    const behind = machine('w_c')
    await behind.hook(work, 'SessionStart', { session_id: 's_c', source: 'startup' })
    await behind.idle()
    await pin(VERSION)
    // The session start syncs, and the sync reads the pin again.
    await behind.hook(work, 'SessionStart', { session_id: 's_c2', source: 'startup' })
    await behind.idle()
    const applied = await stageAndApply(behind, scripted, work, timeIt(2), { sessionId: 's_c2' })
    await behind.idle()
    expect(applied.isError).toBeUndefined()
    expect(filesOnMain().some((file) => file.includes('w_c'))).toBe(true)
  })

  it('holds its writes when another machine moved the pin past it while it runs', async () => {
    await newProject('passed')
    const current = machine('w_d')
    await current.hook(work, 'SessionStart', { session_id: 's_d', source: 'startup' })
    await current.idle()
    await pin(`${MAJOR}.${MINOR + 1}.0`)
    await current.hook(work, 'SessionStart', { session_id: 's_d2', source: 'startup' })
    await current.idle()
    const applied = await stageAndApply(current, scripted, work, timeIt(3), { sessionId: 's_d2' })
    expect(textOf(applied)).toMatch(/newer than this .*update the plugin/)
  })

  it('counts a repository with no pin file as current, as before', async () => {
    await newProject('unpinned')
    const clone = path.join(root.dir, 'unpin')
    git(root.dir, 'clone', '--quiet', drillmasterRepository, clone)
    git(clone, 'rm', '--quiet', 'unpinned/drillmaster.json')
    git(clone, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '--quiet', '-m', 'no pin')
    git(clone, 'push', '--quiet', 'origin', 'main')
    const unpinned = machine('w_e')
    await unpinned.hook(work, 'SessionStart', { session_id: 's_e', source: 'startup' })
    await unpinned.idle()
    const applied = await stageAndApply(unpinned, scripted, work, timeIt(4), { sessionId: 's_e' })
    await unpinned.idle()
    expect(applied.isError).toBeUndefined()
  })
})

describe("moving the pin on Owner's words", () => {
  const prompt = (app: Drillmaster, sessionId: string, words: string) => app.hook(work, 'UserPromptSubmit', { session_id: sessionId, prompt: words })

  it("moves nothing unless Owner's latest message is the upgrade command", async () => {
    await newProject('words')
    await pin('0.4.0')
    const behind = machine('w_f')
    await behind.hook(work, 'SessionStart', { session_id: 's_f', source: 'startup' })
    await behind.idle()
    await expect(behind.movePin(work)).rejects.toThrow(/only when Owner's latest message is the command \/drillmaster:upgrade\. Nothing moved/)
    // Claude Code's own /upgrade is about Owner's plan, not Drillmaster.
    await prompt(behind, 's_f', '/upgrade')
    await expect(behind.movePin(work)).rejects.toThrow(/Owner's latest message is "\/upgrade"/)
    await prompt(behind, 's_f', '/drillmaster:upgrade')
    await prompt(behind, 's_f', 'and fix the tests')
    await expect(behind.movePin(work)).rejects.toThrow(/Owner's latest message is "and fix the tests"/)
    expect(JSON.parse(git(drillmasterRepository, 'show', 'main:words/drillmaster.json'))).toEqual({ drillmaster_version: '0.4.0' })
  })

  it('moves the pin to its version, publishes what it held at once, and serves on', async () => {
    await newProject('upgrade')
    await pin('0.4.0')
    const behind = machine('w_g')
    await behind.hook(work, 'SessionStart', { session_id: 's_g', source: 'startup' })
    await behind.idle()
    const held = await stageAndApply(behind, scripted, work, timeIt(5), { sessionId: 's_g' })
    expect(held.isError).toBe(true)
    expect(filesOnMain().filter((file) => file.includes('w_g'))).toEqual([])
    await prompt(behind, 's_g', '/drillmaster:upgrade')
    expect(await behind.movePin(work)).toEqual({ from: '0.4.0', to: VERSION, moved: true, published: true })
    expect(JSON.parse(git(drillmasterRepository, 'show', 'main:upgrade/drillmaster.json'))).toMatchObject({ drillmaster_version: VERSION })
    expect(filesOnMain().some((file) => file.includes('w_g'))).toBe(true)
    // The approval stands: the held workflow change applies now.
    const applied = await behind.callTool(work, 'workflow_stage', { action: 'apply' })
    expect(applied.isError).toBeUndefined()
  })

  it('never moves a pin back', async () => {
    await newProject('back')
    await pin(`${MAJOR}.${MINOR + 1}.0`)
    const older = machine('w_h')
    await older.hook(work, 'SessionStart', { session_id: 's_h', source: 'startup' })
    await older.idle()
    await prompt(older, 's_h', '/drillmaster:upgrade')
    await expect(older.movePin(work)).rejects.toThrow(/never moves back/)
  })

  // Keeper is pinned to 0.14.0, the last version before the plugin's rename; round 17 is 0.15.0.
  it.each(['0.14.0', '0.15.0'])('moves a pin of %s, from before the rename, to its version on /drillmaster:upgrade alone', async (pinned) => {
    await newProject(`renamed-${pinned.replaceAll('.', '-')}`)
    await pin(pinned)
    const behind = machine(`w_r${pinned.split('.')[1]}`)
    await behind.hook(work, 'SessionStart', { session_id: 's_r', source: 'startup' })
    await behind.idle()
    await prompt(behind, 's_r', OLD_UPGRADE_COMMAND)
    await expect(behind.movePin(work)).rejects.toThrow(/only when Owner's latest message is the command \/drillmaster:upgrade.*Nothing moved/s)
    await prompt(behind, 's_r', '/drillmaster:upgrade')
    expect(await behind.movePin(work)).toMatchObject({ from: pinned, to: VERSION, moved: true })
    expect(JSON.parse(git(drillmasterRepository, 'show', `main:${folder}/drillmaster.json`))).toMatchObject({ drillmaster_version: VERSION })
  })
})
