import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { mkdir, rm, symlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { oldPluginRuns } from '../../src/oldPlugin.js'
import { tempDir } from '../helpers.js'
import { OLD_MARKETPLACE, OLD_PLUGIN, OLD_PLUGIN_ID } from '../oldNames.js'

// Session start warns while the plugin of before round 19 (issue #43) runs in the folder too. Its
// records are written here in the shape the rehearsal showed: installed_plugins.json version 2,
// each plugin id a list of installs with their scope and, at project and local scope, projectPath.

let root: Awaited<ReturnType<typeof tempDir>>
let config: string
let project: string
let worktree: string
let notARepository: string
let env: NodeJS.ProcessEnv

const OTHER_ID = `${OLD_PLUGIN}@claude-coach`
const settings = (folder: string, file: 'settings.json' | 'settings.local.json', enabledPlugins: Record<string, boolean>) =>
  mkdir(path.join(folder, '.claude'), { recursive: true }).then(() => writeFile(path.join(folder, '.claude', file), JSON.stringify({ enabledPlugins }, null, 2)))
const userSettings = (enabledPlugins: Record<string, boolean>) => writeFile(path.join(config, 'settings.json'), JSON.stringify({ enabledPlugins }))
const installs = (plugins: Record<string, { scope: string; projectPath?: string }[]>) =>
  mkdir(path.join(config, 'plugins'), { recursive: true }).then(() =>
    writeFile(
      path.join(config, 'plugins', 'installed_plugins.json'),
      JSON.stringify({
        version: 2,
        plugins: Object.fromEntries(Object.entries(plugins).map(([id, list]) => [id, list.map((install) => ({ ...install, installPath: path.join(config, 'plugins', 'cache', id), version: '0.14.0', installedAt: '2026-12-13T00:00:00.000Z' }))])),
      }),
    ),
  )
/** The same folder as Windows may also write it: a lower-case drive letter, forward slashes, a slash at the end. */
const otherSpelling = (folder: string) => (process.platform === 'win32' ? `${folder[0]!.toLowerCase()}${folder.slice(1).split(path.sep).join('/')}/` : `${folder}/`)

/** Every file under a folder with its content, to show that the check changes none. */
const snapshot = (folder: string): Record<string, string> =>
  Object.fromEntries(
    readdirSync(folder, { recursive: true, encoding: 'utf8' })
      .map((file) => path.join(folder, file))
      .filter((file) => statSync(file).isFile() && !file.includes(`${path.sep}.git${path.sep}`))
      .map((file) => [file, readFileSync(file, 'utf8')]),
  )

beforeAll(async () => {
  root = await tempDir('old-plugin')
  project = path.join(root.dir, 'project')
  worktree = path.join(root.dir, 'project-worktree')
  notARepository = path.join(root.dir, 'plain')
  await mkdir(project)
  await mkdir(notARepository)
  const git = (...args: string[]) => execFileSync('git', args, { cwd: project, stdio: 'pipe' })
  git('init', '--quiet', '--initial-branch=main')
  git('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '--quiet', '--allow-empty', '-m', 'init')
  git('worktree', 'add', '--quiet', worktree, '-b', 'w')
})
afterAll(() => root.remove())

beforeEach(async () => {
  config = path.join(root.dir, 'config')
  await rm(config, { recursive: true, force: true })
  await mkdir(config)
  for (const folder of [project, worktree, notARepository]) await rm(path.join(folder, '.claude'), { recursive: true, force: true })
  env = { CLAUDE_CONFIG_DIR: config, USERPROFILE: root.dir, HOME: root.dir }
})

describe('the warning that the old plugin still runs here', () => {
  it('shows, naming the key and its file, when the project enables it and it is installed for this folder', async () => {
    await settings(project, 'settings.json', { [OLD_PLUGIN_ID]: true })
    await installs({ [OLD_PLUGIN_ID]: [{ scope: 'project', projectPath: project }] })
    const warning = oldPluginRuns(project, env)
    expect(warning).toContain(`${OLD_PLUGIN_ID} is enabled in ${path.join(project, '.claude', 'settings.json')}`)
    expect(warning).toMatch(/two sets of Drillmaster skills and tools, every work trace is recorded twice.*servers replace each other/)
    expect(warning).toContain(`("Moving from ${OLD_PLUGIN}")`)
    expect(warning).not.toContain('if it is installed here')
  })

  it('shows for a key of any marketplace, from local settings or the user\'s (CLAUDE_CONFIG_DIR)', async () => {
    await settings(project, 'settings.local.json', { [OTHER_ID]: true })
    await installs({ [OTHER_ID]: [{ scope: 'local', projectPath: project }] })
    expect(oldPluginRuns(project, env)).toContain(`${OTHER_ID} is enabled in ${path.join(project, '.claude', 'settings.local.json')}`)
    await rm(path.join(project, '.claude'), { recursive: true })
    await userSettings({ [OLD_PLUGIN_ID]: true })
    await installs({ [OLD_PLUGIN_ID]: [{ scope: 'user' }] })
    expect(oldPluginRuns(project, env)).toContain(`${OLD_PLUGIN_ID} is enabled in ${path.join(config, 'settings.json')}`)
  })

  it('reads the user settings in <home>/.claude when CLAUDE_CONFIG_DIR is not set', async () => {
    const home = path.join(root.dir, 'home')
    await mkdir(path.join(home, '.claude', 'plugins'), { recursive: true })
    await writeFile(path.join(home, '.claude', 'settings.json'), JSON.stringify({ enabledPlugins: { [OLD_PLUGIN_ID]: true } }))
    await writeFile(path.join(home, '.claude', 'plugins', 'installed_plugins.json'), JSON.stringify({ version: 2, plugins: { [OLD_PLUGIN_ID]: [{ scope: 'user' }] } }))
    expect(oldPluginRuns(project, { USERPROFILE: home, HOME: home })).toContain(path.join(home, '.claude', 'settings.json'))
    await rm(home, { recursive: true })
  })

  it('reads the install records in CLAUDE_CODE_PLUGIN_CACHE_DIR when it is set', async () => {
    await settings(project, 'settings.json', { [OLD_PLUGIN_ID]: true })
    const cache = path.join(root.dir, 'cache')
    await mkdir(cache, { recursive: true })
    await writeFile(path.join(cache, 'installed_plugins.json'), JSON.stringify({ version: 2, plugins: { [OLD_PLUGIN_ID]: [{ scope: 'project', projectPath: project }] } }))
    await installs({})
    expect(oldPluginRuns(project, { ...env, CLAUDE_CODE_PLUGIN_CACHE_DIR: cache })).toBeDefined()
    expect(oldPluginRuns(project, env)).toBeUndefined()
  })

  it("doesn't show when no key enables it, or it is false, or local settings turn off what the project turns on", async () => {
    await installs({ [OLD_PLUGIN_ID]: [{ scope: 'project', projectPath: project }] })
    expect(oldPluginRuns(project, env)).toBeUndefined()
    await settings(project, 'settings.json', { 'drillmaster@claude-drillmaster': true, [OLD_PLUGIN_ID]: false })
    expect(oldPluginRuns(project, env)).toBeUndefined()
    await settings(project, 'settings.json', { [OLD_PLUGIN_ID]: true })
    await settings(project, 'settings.local.json', { [OLD_PLUGIN_ID]: false })
    expect(oldPluginRuns(project, env)).toBeUndefined()
    await userSettings({ [OLD_PLUGIN_ID]: true })
    await rm(path.join(project, '.claude'), { recursive: true })
    await settings(project, 'settings.json', { [OLD_PLUGIN_ID]: false })
    expect(oldPluginRuns(project, env)).toBeUndefined()
  })

  it("doesn't show when it is enabled but installed only for another folder, or not at all", async () => {
    await settings(project, 'settings.json', { [OLD_PLUGIN_ID]: true })
    await installs({ [OLD_PLUGIN_ID]: [{ scope: 'project', projectPath: notARepository }] })
    expect(oldPluginRuns(project, env)).toBeUndefined()
    await installs({})
    expect(oldPluginRuns(project, env)).toBeUndefined()
  })

  it('compares folders however Windows spells them', async () => {
    await settings(project, 'settings.json', { [OLD_PLUGIN_ID]: true })
    await installs({ [OLD_PLUGIN_ID]: [{ scope: 'project', projectPath: otherSpelling(project) }] })
    expect(oldPluginRuns(project, env)).toBeDefined()
  })

  it('compares folders by what they are, not how they are written: a link to the folder, or a short name, is the folder', async () => {
    // Windows' 8.3 names (C:\Users\RUNNER~1) and links both give one folder two paths that
    // path.resolve keeps apart; git gives the long one.
    const link = path.join(root.dir, 'link-to-project')
    await rm(link, { recursive: true, force: true })
    await symlink(project, link, 'junction')
    await settings(project, 'settings.json', { [OLD_PLUGIN_ID]: true })
    await installs({ [OLD_PLUGIN_ID]: [{ scope: 'project', projectPath: link }] })
    expect(oldPluginRuns(project, env)).toBeDefined()
    await settings(worktree, 'settings.json', { [OLD_PLUGIN_ID]: true })
    expect(oldPluginRuns(worktree, env)).toBeDefined()
    await rm(link, { recursive: true, force: true })
  })

  it("shows in a worktree for a project install at the repository's main checkout, but not for a local one there", async () => {
    await settings(worktree, 'settings.json', { [OLD_PLUGIN_ID]: true })
    await installs({ [OLD_PLUGIN_ID]: [{ scope: 'local', projectPath: project }] })
    expect(oldPluginRuns(worktree, env)).toBeUndefined()
    await installs({ [OLD_PLUGIN_ID]: [{ scope: 'project', projectPath: otherSpelling(project) }] })
    expect(oldPluginRuns(worktree, env)).toBeDefined()
  })

  it('compares only the folder itself when it is no git repository, or git fails', async () => {
    await settings(notARepository, 'settings.json', { [OLD_PLUGIN_ID]: true })
    await installs({ [OLD_PLUGIN_ID]: [{ scope: 'project', projectPath: project }] })
    expect(oldPluginRuns(notARepository, env)).toBeUndefined()
    await installs({ [OLD_PLUGIN_ID]: [{ scope: 'project', projectPath: notARepository }] })
    expect(oldPluginRuns(notARepository, env)).toBeDefined()
    await settings(worktree, 'settings.json', { [OLD_PLUGIN_ID]: true })
    await installs({ [OLD_PLUGIN_ID]: [{ scope: 'project', projectPath: project }] })
    const noGit = { readFile: (file: string) => readFileSync(file, 'utf8'), runGit: () => { throw new Error('git: not found') } }
    expect(oldPluginRuns(worktree, env, noGit)).toBeUndefined()
  })

  it('shows "if it is installed here" when there is no install record it can read', async () => {
    await settings(project, 'settings.json', { [OLD_PLUGIN_ID]: true })
    expect(oldPluginRuns(project, env)).toContain(`still runs in this folder, if it is installed here: ${OLD_PLUGIN_ID}`)
    await mkdir(path.join(config, 'plugins'), { recursive: true })
    await writeFile(path.join(config, 'plugins', 'installed_plugins.json'), JSON.stringify({ version: 3, installs: [] }))
    expect(oldPluginRuns(project, env)).toContain('if it is installed here')
  })

  it('skips a settings file that is not JSON, or is a folder, and never throws', async () => {
    await settings(project, 'settings.json', { [OLD_PLUGIN_ID]: true })
    await installs({ [OLD_PLUGIN_ID]: [{ scope: 'project', projectPath: project }] })
    await writeFile(path.join(project, '.claude', 'settings.local.json'), '{ not json')
    expect(oldPluginRuns(project, env)).toBeDefined()
    await rm(path.join(project, '.claude', 'settings.local.json'))
    await mkdir(path.join(project, '.claude', 'settings.local.json'))
    expect(oldPluginRuns(project, env)).toBeDefined()
    await rm(path.join(project, '.claude', 'settings.json'))
    await mkdir(path.join(project, '.claude', 'settings.json'))
    expect(oldPluginRuns(project, env)).toBeUndefined()
    const throwing = { readFile: () => { throw new Error('boom') }, runGit: () => { throw new Error('boom') } }
    expect(oldPluginRuns(project, env, throwing)).toBeUndefined()
    const throwingStrangely = { readFile: () => { throw 'not an error' }, runGit: () => '' }
    expect(() => oldPluginRuns(project, env, throwingStrangely)).not.toThrow()
  })

  it('changes no file', async () => {
    await settings(project, 'settings.json', { [OLD_PLUGIN_ID]: true })
    await installs({ [OLD_PLUGIN_ID]: [{ scope: 'project', projectPath: project }] })
    const before = { ...snapshot(project), ...snapshot(config) }
    expect(oldPluginRuns(project, env)).toBeDefined()
    expect({ ...snapshot(project), ...snapshot(config) }).toEqual(before)
  })

  it('is about the old plugin only: the new one enabled and installed is no warning', async () => {
    await settings(project, 'settings.json', { 'drillmaster@claude-drillmaster': true })
    await installs({ 'drillmaster@claude-drillmaster': [{ scope: 'project', projectPath: project }] })
    expect(oldPluginRuns(project, env)).toBeUndefined()
    expect(existsSync(path.join(project, '.claude', 'settings.json'))).toBe(true)
    expect(OLD_MARKETPLACE).toBe(`claude-${OLD_PLUGIN}`)
  })
})
