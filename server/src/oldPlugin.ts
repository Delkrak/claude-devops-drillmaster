import { execFileSync } from 'node:child_process'
import { readFileSync, realpathSync } from 'node:fs'
import path from 'node:path'

/**
 * The plugin's name before round 19 (issue #43). Moving to drillmaster is by hand, once per
 * project and machine (README, "Moving from ..."), and a folder can end up with both plugins
 * enabled: two sets of skills and tools, every trace twice, and two servers replacing each other.
 * Session start warns while the old one still runs here.
 */
export const OLD_PLUGIN_NAME = 'devops-drillmaster'

/** What the check reads: replaced in tests. */
export interface OldPluginIo {
  readFile(file: string): string
  runGit(args: string[]): string
}

const DEFAULT_IO: OldPluginIo = {
  readFile: (file) => readFileSync(file, 'utf8'),
  runGit: (args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000, windowsHide: true }),
}

type Scope = 'user' | 'project' | 'local'
interface InstallRecord {
  scope?: unknown
  projectPath?: unknown
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

/** A settings file's enabledPlugins, or nothing when the file is missing, unreadable or not JSON. */
function enabledPluginsIn(file: string, io: OldPluginIo): Record<string, unknown> | undefined {
  try {
    const settings: unknown = JSON.parse(io.readFile(file))
    return isObject(settings) && isObject(settings.enabledPlugins) ? settings.enabledPlugins : undefined
  } catch {
    return undefined
  }
}

/**
 * A folder as it is on disk: links followed and, on Windows, 8.3 short names (C:\Users\RUNNER~1)
 * written out long, as git writes them. A folder that is gone is compared as written.
 */
function realFolder(folder: string) {
  const resolved = path.resolve(folder)
  try {
    return realpathSync.native(resolved)
  } catch {
    return resolved
  }
}

/** Whether two folders are one: as they are on disk, and on Windows whatever the case. */
function sameFolder(a: string, b: string) {
  const normal = (folder: string) => (process.platform === 'win32' ? realFolder(folder).toLowerCase() : realFolder(folder))
  return normal(a) === normal(b)
}

/**
 * The warning's text when the plugin of before round 19 runs in this folder too, or nothing. Never
 * throws.
 *
 * Runs here: some `<old name>@<any marketplace>` key is effectively true in enabledPlugins, key by
 * key with local settings over project settings over the user's (as Claude Code merges them), and
 * installed_plugins.json has that id for this folder: at user scope, at project or local scope with
 * this folder as its projectPath, or at project scope in the main checkout of this folder's
 * repository (a project install there also loads in its worktrees). Claude Code doesn't load a
 * plugin enabled only in project settings until it is installed, so a key alone doesn't warn,
 * unless there is no readable install record to tell.
 *
 * Not seen: managed settings, the --settings flag, --add-dir folders, and a plugin loaded for one
 * session by /reload-plugins without an install. On macOS and Linux Claude Code keeps a worktree's
 * local settings at the repository's root; this reads the folder's own, which is right on Windows.
 */
export function oldPluginRuns(projectDir: string, env: NodeJS.ProcessEnv = process.env, io: OldPluginIo = DEFAULT_IO): string | undefined {
  try {
    return warningFor(projectDir, env, io)
  } catch {
    return undefined
  }
}

function warningFor(projectDir: string, env: NodeJS.ProcessEnv, io: OldPluginIo) {
  const home = env.USERPROFILE ?? env.HOME
  const config = env.CLAUDE_CONFIG_DIR ?? (home ? path.join(home, '.claude') : undefined)
  const settingsFiles: { scope: Scope; file: string }[] = [
    { scope: 'local', file: path.join(projectDir, '.claude', 'settings.local.json') },
    { scope: 'project', file: path.join(projectDir, '.claude', 'settings.json') },
    ...(config ? [{ scope: 'user' as const, file: path.join(config, 'settings.json') }] : []),
  ]
  const enabledPlugins = settingsFiles.map(({ scope, file }) => ({ scope, file, plugins: enabledPluginsIn(file, io) }))
  const oldKeys = [...new Set(enabledPlugins.flatMap(({ plugins }) => Object.keys(plugins ?? {}).filter((key) => key.startsWith(`${OLD_PLUGIN_NAME}@`))))]
  // Key by key, the first scope that sets it decides.
  const enabled = oldKeys.flatMap((key) => {
    const deciding = enabledPlugins.find(({ plugins }) => plugins !== undefined && key in plugins)
    return deciding && deciding.plugins![key] === true ? [{ key, file: deciding.file }] : []
  })
  if (!enabled.length) return undefined

  const records = installRecords(env, config, io)
  if (!records) return warning(enabled[0]!, false)
  let mainCheckout: string | undefined | null = null
  const mainCheckoutOf = () => (mainCheckout === null ? (mainCheckout = mainCheckoutOfRepository(projectDir, io)) : mainCheckout)
  const installedHere = (record: InstallRecord) => {
    if (record.scope === 'user') return true
    if (typeof record.projectPath !== 'string') return false
    if ((record.scope === 'project' || record.scope === 'local') && sameFolder(record.projectPath, projectDir)) return true
    const main = record.scope === 'project' ? mainCheckoutOf() : undefined
    return main !== undefined && sameFolder(record.projectPath, main)
  }
  const running = enabled.find(({ key }) => (records[key] ?? []).some(installedHere))
  return running ? warning(running, true) : undefined
}

/** installed_plugins.json's records by plugin id, or nothing when it is missing or not of the shape known (version 2). */
function installRecords(env: NodeJS.ProcessEnv, config: string | undefined, io: OldPluginIo): Record<string, InstallRecord[]> | undefined {
  const plugins = env.CLAUDE_CODE_PLUGIN_CACHE_DIR ?? (config ? path.join(config, 'plugins') : undefined)
  if (!plugins) return undefined
  try {
    const file: unknown = JSON.parse(io.readFile(path.join(plugins, 'installed_plugins.json')))
    if (!isObject(file) || file.version !== 2 || !isObject(file.plugins)) return undefined
    return Object.fromEntries(Object.entries(file.plugins).map(([id, records]) => [id, Array.isArray(records) ? records.filter(isObject) : []]))
  } catch {
    return undefined
  }
}

/** The main checkout of the folder's repository, or nothing when git can't tell (no git, no repository). */
function mainCheckoutOfRepository(projectDir: string, io: OldPluginIo) {
  try {
    const commonDir = io.runGit(['-C', projectDir, 'rev-parse', '--path-format=absolute', '--git-common-dir']).trim()
    return commonDir ? path.dirname(commonDir) : undefined
  } catch {
    return undefined
  }
}

function warning({ key, file }: { key: string; file: string }, installed: boolean) {
  return [
    `The Drillmaster plugin of before 0.16.0, ${OLD_PLUGIN_NAME}, still runs in this folder${installed ? '' : ', if it is installed here'}: ${key} is enabled in ${file}.`,
    'With both it and drillmaster, the session has two sets of Drillmaster skills and tools, every work trace is recorded twice, and the two plugins\' servers replace each other.',
    `Move to drillmaster as the Drillmaster README says ("Moving from ${OLD_PLUGIN_NAME}"), with every session of this project closed.`,
  ].join(' ')
}
