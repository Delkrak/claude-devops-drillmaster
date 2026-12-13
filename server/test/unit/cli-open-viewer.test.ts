import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { tempDir } from '../helpers.js'

// The command that opens the viewer is open-viewer, in a session and in a terminal (issue #42).

const SERVER_DIR = path.resolve(import.meta.dirname, '../..')
const REPOSITORY = path.resolve(SERVER_DIR, '..')
let root: Awaited<ReturnType<typeof tempDir>>

beforeAll(async () => {
  root = await tempDir('cli-open-viewer')
})
afterAll(async () => {
  await root.remove()
})

/** The CLI from the sources (run from server/, where tsx resolves), with its own home. */
function cli(...args: string[]) {
  const env = { ...process.env, DRILLMASTER_HOME: path.join(root.dir, 'home'), DRILLMASTER_BROWSER: 'none', DRILLMASTER_REVIEWER: 'none' }
  const run = spawnSync(process.execPath, ['--import', 'tsx', path.join(SERVER_DIR, 'src', 'cli.ts'), ...args], { cwd: SERVER_DIR, env, encoding: 'utf8' })
  return { status: run.status, out: `${run.stdout}${run.stderr}` }
}

describe('drillmaster open-viewer in a terminal', () => {
  it('is the command: in a folder that is no project it says so', () => {
    // A folder that is no project, so no server starts.
    const { status, out } = cli('open-viewer', '--project', root.dir)
    expect(status).toBe(1)
    expect(out).toMatch(/is not a Drillmaster project/)
  }, 30_000)

  it('drillmaster open names the new command, with any flags, in any folder', () => {
    const { status, out } = cli('open', '--project', 'x')
    expect(status).toBe(1)
    expect(out).toMatch(/^drillmaster open is now drillmaster open-viewer\./)
    expect(out).toContain('drillmaster open-viewer [--project <dir>]')
  }, 30_000)
})

describe('/drillmaster:open-viewer, the skill', () => {
  const skill = readFileSync(path.join(REPOSITORY, 'skills', 'open-viewer', 'SKILL.md'), 'utf8')

  it('is named open-viewer', () => {
    expect(skill).toMatch(/^---\r?\nname: open-viewer\r?\n/)
  })

  it("opens the viewer in Claude's own browser pane when the agent has one, with the system browser left closed", () => {
    expect(skill).toContain('mcp__Claude_Browser__')
    expect(skill).toContain('viewer_open({system_browser: false})')
    expect(skill).toContain('show_pane')
    expect(skill).toContain('select:mcp__Claude_Browser__tabs_context,mcp__Claude_Browser__tabs_select,mcp__Claude_Browser__navigate,mcp__Claude_Browser__preview_start,mcp__ccd_view__show_pane')
  })

  it('counts no other browser as inside Claude, by name', () => {
    expect(skill).toContain('mcp__remote-devices__')
    expect(skill).toContain('Claude in Chrome')
  })

  it('gives the address as a link, either way', () => {
    expect(skill).toMatch(/markdown link/)
  })
})
