import { execFileSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DotDrillmasterResolver, readArtifactsAllowed } from '../../src/adapters/projects.js'
import { tempDir } from '../helpers.js'

// Issue #74 (round 31 D19): reading artifacts is on only by the committed `.drillmaster` of the call's own folder.

let root: Awaited<ReturnType<typeof tempDir>>
beforeAll(async () => {
  root = await tempDir('projects')
})
afterAll(() => root.remove())

const git = (cwd: string, ...args: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, stdio: 'pipe' })
let n = 0
async function repo(dotDrillmaster?: unknown) {
  const dir = path.join(root.dir, `repo-${++n}`)
  await mkdir(dir, { recursive: true })
  git(dir, 'init', '--quiet')
  if (dotDrillmaster !== undefined) {
    await writeFile(path.join(dir, '.drillmaster'), JSON.stringify(dotDrillmaster))
    git(dir, 'add', '.drillmaster')
    git(dir, 'commit', '--quiet', '-m', 'link')
  }
  return dir
}

describe('readArtifactsAllowed', () => {
  it('reads the committed read_artifacts: true on, and false, missing or not a boolean off', async () => {
    expect(readArtifactsAllowed(await repo({ drillmaster_repository: 'r', folder: 'f', read_artifacts: true }))).toBe(true)
    expect(readArtifactsAllowed(await repo({ drillmaster_repository: 'r', folder: 'f', read_artifacts: false }))).toBe(false)
    expect(readArtifactsAllowed(await repo({ drillmaster_repository: 'r', folder: 'f' }))).toBe(false)
    expect(readArtifactsAllowed(await repo({ drillmaster_repository: 'r', folder: 'f', read_artifacts: 'yes' }))).toBe(false)
  })

  it('is off when true is only in the working file, not committed', async () => {
    const dir = await repo({ drillmaster_repository: 'r', folder: 'f' })
    await writeFile(path.join(dir, '.drillmaster'), JSON.stringify({ drillmaster_repository: 'r', folder: 'f', read_artifacts: true }))
    expect(readArtifactsAllowed(dir)).toBe(false)
  })

  it('is off in a folder that is no git repository, and in one with no commit', async () => {
    const plain = path.join(root.dir, 'plain')
    await mkdir(plain, { recursive: true })
    await writeFile(path.join(plain, '.drillmaster'), JSON.stringify({ read_artifacts: true }))
    expect(readArtifactsAllowed(plain)).toBe(false)
    const empty = await repo()
    await writeFile(path.join(empty, '.drillmaster'), JSON.stringify({ read_artifacts: true }))
    expect(readArtifactsAllowed(empty)).toBe(false)
  })

  it("a work folder in a subfolder of its repository reads its own committed .drillmaster, not the root's", async () => {
    const dir = await repo({ read_artifacts: false })
    const sub = path.join(dir, 'app')
    await mkdir(sub)
    await writeFile(path.join(sub, '.drillmaster'), JSON.stringify({ read_artifacts: true }))
    git(dir, 'add', 'app/.drillmaster')
    git(dir, 'commit', '--quiet', '-m', 'sub')
    expect(readArtifactsAllowed(sub)).toBe(true)
    expect(readArtifactsAllowed(dir)).toBe(false)
  })

  it('two worktrees of one project each answer by their own committed value', async () => {
    const main = await repo({ drillmaster_repository: 'r', folder: 'f', read_artifacts: false })
    const other = path.join(root.dir, `worktree-${n}`)
    git(main, 'worktree', 'add', '--quiet', '-b', 'other', other)
    await writeFile(path.join(other, '.drillmaster'), JSON.stringify({ drillmaster_repository: 'r', folder: 'f', read_artifacts: true }))
    git(other, 'commit', '--quiet', '-am', 'on')
    expect(readArtifactsAllowed(main)).toBe(false)
    expect(readArtifactsAllowed(other)).toBe(true)
  })
})

describe('link', () => {
  it('keeps a read_artifacts field already in .drillmaster', async () => {
    const dir = await repo({ drillmaster_repository: 'old', folder: 'f', read_artifacts: true })
    await new DotDrillmasterResolver().link(dir, { url: 'new', folder: 'f' })
    expect(JSON.parse(await readFile(path.join(dir, '.drillmaster'), 'utf8'))).toEqual({ drillmaster_repository: 'new', folder: 'f', read_artifacts: true })
  })
})
