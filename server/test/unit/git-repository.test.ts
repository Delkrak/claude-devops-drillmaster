import { execFileSync, spawn } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { GitError, GitRepository } from '../../src/adapters/gitRepository.js'
import { tempDir } from '../helpers.js'

let root: Awaited<ReturnType<typeof tempDir>>
let remote: string
const git = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
const ownedBy = (writer: string) => (filePath: string) => filePath.endsWith(`/${writer}.jsonl`)

beforeAll(async () => {
  root = await tempDir('git-store')
  remote = path.join(root.dir, 'store.git')
  execFileSync('git', ['init', '--bare', '--quiet', '--initial-branch=main', remote])
})
afterAll(() => root.remove())

describe('the Drillmaster repository, through git plumbing', () => {
  it('writes item branches side by side, without a checkout, and pushes them', async () => {
    const store = new GitRepository(path.join(root.dir, 'clone-a'), remote)
    await store.ensureClone()
    expect(await store.writeFiles('main', { 'p/project/a.jsonl': '{"id":"e1"}\n' }, 'setup')).toBe(true)
    await store.push('main', ownedBy('a'))
    await store.writeFiles('drillmaster/wi_1', { 'p/items/wi_1/a.jsonl': '{"id":"e2"}\n' }, 'wi_1 stage 1')
    await store.writeFiles('drillmaster/wi_2', { 'p/items/wi_2/a.jsonl': '{"id":"e3"}\n' }, 'wi_2 stage 1')
    expect(await store.writeFiles('drillmaster/wi_2', { 'p/items/wi_2/a.jsonl': '{"id":"e3"}\n' }, 'no change')).toBe(false)
    await store.push('drillmaster/wi_1', ownedBy('a'))
    await store.push('drillmaster/wi_2', ownedBy('a'))
    expect(git(remote, 'for-each-ref', '--format=%(refname:short)').split('\n').sort()).toEqual(['drillmaster/wi_1', 'drillmaster/wi_2', 'main'])
    expect(git(remote, 'show', 'drillmaster/wi_1:p/items/wi_1/a.jsonl')).toBe('{"id":"e2"}')
    expect(git(remote, 'show', 'drillmaster/wi_1:p/project/a.jsonl')).toBe('{"id":"e1"}')
  })

  it('squash-merges a finished item into main as one commit, and deletes its branch', async () => {
    const store = new GitRepository(path.join(root.dir, 'clone-a'), remote)
    await store.writeFiles('drillmaster/wi_1', { 'p/items/wi_1/a.jsonl': '{"id":"e2"}\n{"id":"e4"}\n' }, 'wi_1 stage 2')
    const mainBefore = git(remote, 'rev-parse', 'main')
    await store.squashMerge('drillmaster/wi_1', 'p/items/wi_1', 'wi_1 (#1) delivered')
    await store.push('main', ownedBy('a'))
    await store.deleteBranch('drillmaster/wi_1')
    expect(git(remote, 'rev-list', '--count', `${mainBefore}..main`)).toBe('1')
    expect(git(remote, 'log', '-1', '--format=%s', 'main')).toBe('wi_1 (#1) delivered')
    expect(git(remote, 'show', 'main:p/items/wi_1/a.jsonl')).toBe('{"id":"e2"}\n{"id":"e4"}')
    expect(git(remote, 'for-each-ref', '--format=%(refname:short)')).not.toContain('drillmaster/wi_1')
  })

  it('lays its own files on top when another machine pushed first, and reads every branch', async () => {
    const first = new GitRepository(path.join(root.dir, 'clone-a'), remote)
    const second = new GitRepository(path.join(root.dir, 'clone-b'), remote)
    await second.ensureClone()
    await second.writeFiles('main', { 'p/project/b.jsonl': '{"id":"b1"}\n' }, 'b writes')
    await second.push('main', ownedBy('b'))
    await first.writeFiles('main', { 'p/project/a.jsonl': '{"id":"e1"}\n{"id":"e5"}\n' }, 'a writes')
    await first.push('main', ownedBy('a'))
    expect(git(remote, 'show', 'main:p/project/b.jsonl')).toBe('{"id":"b1"}')
    expect(git(remote, 'show', 'main:p/project/a.jsonl')).toBe('{"id":"e1"}\n{"id":"e5"}')
    await second.fetch()
    const texts = await second.readJsonlFiles('p')
    expect(texts.join('')).toContain('"e5"')
    expect(texts.join('')).toContain('"e3"')
  })

  it("deletes stale files in the same commit, also from a remote that moved, and keeps another writer's", async () => {
    const first = new GitRepository(path.join(root.dir, 'clone-a'), remote)
    const second = new GitRepository(path.join(root.dir, 'clone-b'), remote)
    await first.fetch()
    await first.adoptRemote('main')
    const stale = (filePath: string) => filePath === 'p/project/a.jsonl'
    expect(await first.writeFiles('main', { 'p/owner/a.jsonl': '{"id":"e1"}\n' }, 'a moves', { under: 'p', stale })).toBe(true)
    expect(git(path.join(root.dir, 'clone-a'), 'show', '--name-status', '--no-renames', '--format=', 'main').split('\n').sort()).toEqual(['A\tp/owner/a.jsonl', 'D\tp/project/a.jsonl'])
    await second.fetch()
    await second.adoptRemote('main')
    await second.writeFiles('main', { 'p/project/b.jsonl': '{"id":"b1"}\n{"id":"b2"}\n' }, 'b writes')
    await second.push('main', ownedBy('b'))
    await first.push('main', ownedBy('a'), { stale })
    expect(() => git(remote, 'show', 'main:p/project/a.jsonl')).toThrow()
    expect(git(remote, 'show', 'main:p/owner/a.jsonl')).toBe('{"id":"e1"}')
    expect(git(remote, 'show', 'main:p/project/b.jsonl')).toBe('{"id":"b1"}\n{"id":"b2"}')
  })

  it('carries a new version file over a remote that moved, and never replaces one the remote has', async () => {
    const first = new GitRepository(path.join(root.dir, 'clone-a'), remote)
    const second = new GitRepository(path.join(root.dir, 'clone-b'), remote)
    const isVersionFile = (filePath: string) => filePath.startsWith('p/workflows/')
    await second.fetch()
    await second.adoptRemote('main')
    await second.writeFiles('main', { 'p/workflows/1.0.0.json': '{"by":"b"}\n', 'p/project/b.jsonl': '{"id":"b3"}\n' }, 'b adds 1.0.0')
    await second.push('main', ownedBy('b'), { addOnly: isVersionFile })
    await first.writeFiles('main', { 'p/workflows/1.0.0.json': '{"by":"a"}\n', 'p/workflows/2.0.0.json': '{"by":"a"}\n', 'p/owner/a.jsonl': '{"id":"e1"}\n{"id":"e6"}\n' }, 'a adds versions')
    await first.push('main', ownedBy('a'), { addOnly: isVersionFile })
    expect(git(remote, 'show', 'main:p/workflows/1.0.0.json')).toBe('{"by":"b"}')
    expect(git(remote, 'show', 'main:p/workflows/2.0.0.json')).toBe('{"by":"a"}')
    expect(git(remote, 'show', 'main:p/owner/a.jsonl')).toBe('{"id":"e1"}\n{"id":"e6"}')
  })

  it('hands git only what it does not have, and writes binary files as they are', async () => {
    const store = new GitRepository(path.join(root.dir, 'clone-a'), remote)
    const bytes = Buffer.from([0, 1, 2, 255, 13, 10])
    await store.writeFiles('drillmaster/wi_9', { 'p/items/wi_9/artifacts/shot.png': bytes, 'p/items/wi_9/events/a.jsonl': '{"id":"e7"}\r\n' }, 'binary')
    const clone = path.join(root.dir, 'clone-a')
    expect(execFileSync('git', ['cat-file', 'blob', 'drillmaster/wi_9:p/items/wi_9/artifacts/shot.png'], { cwd: clone })).toEqual(bytes)
    expect(execFileSync('git', ['cat-file', 'blob', 'drillmaster/wi_9:p/items/wi_9/events/a.jsonl'], { cwd: clone, encoding: 'utf8' })).toBe('{"id":"e7"}\r\n')
    expect(await store.writeFiles('drillmaster/wi_9', { 'p/items/wi_9/artifacts/shot.png': bytes }, 'same again')).toBe(false)
  })
})

const SERVER_DIR = path.resolve(import.meta.dirname, '../..')
const until = async (done: () => boolean, ms: number) => {
  const deadline = Date.now() + ms
  while (Date.now() < deadline && !done()) await new Promise((resolve) => setTimeout(resolve, 50))
  return done()
}
const refOf = (clone: string, ref: string) => {
  try {
    return git(clone, 'rev-parse', '--verify', '--quiet', ref)
  } catch {
    return ''
  }
}
const locksIn = (clone: string) => (readdirSync(path.join(clone, 'refs'), { recursive: true }) as string[]).filter((name) => name.endsWith('.lock'))

/**
 * A remote whose fetch is slow on purpose: an `ext::` remote that runs a node script, which writes
 * `<name>.started`, waits `delayMs`, serves the fetch with `git upload-pack`, and then writes
 * `<name>.served`. git splits an `ext::` command at spaces, and `% ` is a space in it: node's path
 * may hold one (`C:\Program Files\nodejs\node.exe`).
 */
async function slowRemote(of: string, name: string, delayMs: number) {
  const files = { started: path.join(root.dir, `${name}.started`), served: path.join(root.dir, `${name}.served`) }
  const script = path.join(root.dir, `${name}.mjs`)
  await writeFile(
    script,
    `import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
writeFileSync(${JSON.stringify(files.started)}, '')
await new Promise((resolve) => setTimeout(resolve, ${delayMs}))
spawnSync('git', ['upload-pack', ${JSON.stringify(of)}], { stdio: 'inherit' })
writeFileSync(${JSON.stringify(files.served)}, '')
`,
  )
  const spaced = (file: string) => file.replace(/\\/g, '/').replace(/%/g, '%%').replace(/ /g, '% ')
  return { url: `ext::${spaced(process.execPath)} ${spaced(script)}`, ...files }
}

/** A bare remote with one commit on main, and a clone of it made before that commit, so a fetch has a ref to write. */
async function remoteAheadOfClone(name: string) {
  const ahead = path.join(root.dir, `${name}.git`)
  execFileSync('git', ['init', '--bare', '--quiet', '--initial-branch=main', ahead])
  const clone = path.join(root.dir, `${name}-clone`)
  const store = new GitRepository(clone, ahead)
  await store.ensureClone()
  const writer = new GitRepository(path.join(root.dir, `${name}-writer`), ahead)
  await writer.ensureClone()
  await writer.writeFiles('main', { 'p/project/a.jsonl': '{"id":"e1"}\n' }, 'setup')
  await writer.push('main', ownedBy('a'))
  return { ahead, clone }
}

describe('the git runner', () => {
  // The slow remotes are `ext::` remotes, which git runs only when allowed (GIT_CONFIG_* needs git 2.31).
  beforeAll(() => {
    const count = Number(process.env.GIT_CONFIG_COUNT ?? 0)
    process.env[`GIT_CONFIG_KEY_${count}`] = 'protocol.ext.allow'
    process.env[`GIT_CONFIG_VALUE_${count}`] = 'always'
    process.env.GIT_CONFIG_COUNT = String(count + 1)
  })

  it.skipIf(process.platform !== 'win32')('leaves no git behind by a process killed while it starts one', async () => {
    // On Windows, libuv starts a detached child suspended and resumes it a moment later: a parent
    // killed in between left it suspended for good, holding its folder (round 30). Attached, a git
    // ends with its parent. The git processes are found by their parent, so ones a child never got
    // to report count too, and by their start time, so a reused pid of another program does not.
    const since = new Date()
    const killed: number[] = []
    const store = path.join(root.dir, 'clone-a')
    const module = pathToFileURL(path.join(SERVER_DIR, 'src', 'adapters', 'gitRepository.ts')).href
    for (let run = 0; run < 20; run++) {
      const starter = spawn(process.execPath, ['--import', 'tsx', '-e', `import(${JSON.stringify(module)}).then(({ GitRepository }) => { const store = new GitRepository(${JSON.stringify(store)}, 'unused'); console.log('ready'); setInterval(() => void store.tip('HEAD').catch(() => {}), 1) })`], { cwd: SERVER_DIR, stdio: ['ignore', 'pipe', 'ignore'] })
      const exit = new Promise((resolve) => starter.on('exit', resolve))
      await new Promise((resolve) => starter.stdout!.once('data', resolve))
      await new Promise((resolve) => setTimeout(resolve, 200 + Math.random() * 800))
      killed.push(starter.pid!)
      starter.kill()
      await exit
    }
    await new Promise((resolve) => setTimeout(resolve, 3_000))
    const listed = execFileSync('powershell.exe', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process -Filter "Name='git.exe'" | ForEach-Object { "$($_.ProcessId) $($_.ParentProcessId) $($_.CreationDate.ToUniversalTime().ToString('o'))" }`], { encoding: 'utf8' })
    const leftBehind = listed
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => line.split(' ') as [string, string, string])
      .filter(([, parent, created]) => killed.includes(Number(parent)) && new Date(created) >= since)
    expect(leftBehind).toEqual([])
  }, 120_000)

  it('fails a command with git\'s message, or answers it with allowFailure', async () => {
    const store = new GitRepository(path.join(root.dir, 'no-remote'), path.join(root.dir, 'none.git'))
    const failure = await store.ensureClone().catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(GitError)
    expect(String(failure)).toMatch(/git clone --bare --quiet .*none\.git.*: .+/s)
    await new GitRepository(path.join(root.dir, 'clone-a'), remote).deleteBranch('drillmaster/never-there')
  })

  it('gives git its input on stdin, and survives a command that exits before reading a large one', async () => {
    const store = new GitRepository(path.join(root.dir, 'clone-a'), remote)
    expect(await store.writeFiles('drillmaster/wi_input', { 'p/items/wi_input/a.jsonl': '{"id":"e9"}\n' }, 'input')).toBe(true)
    const run = (store as unknown as { git: (run: { args: string[]; input?: string }) => Promise<{ ok: boolean; stdout: string }> }).git.bind(store)
    expect((await run({ args: ['--version'], input: 'x'.repeat(16 * 1024 * 1024) })).stdout).toMatch(/^git version/)
  })

  it('fails once, with a GitError, when git is not on PATH', async () => {
    const store = new GitRepository(path.join(root.dir, 'clone-a'), remote)
    const run = (store as unknown as { git: (run: { args: string[]; env?: NodeJS.ProcessEnv }) => Promise<unknown> }).git.bind(store)
    const empty = path.join(root.dir, 'empty-path')
    await expect(run({ args: ['--version'], env: { PATH: empty, Path: empty } })).rejects.toBeInstanceOf(GitError)
  })

  it('ends a command that runs past its timeout', async () => {
    const { ahead, clone } = await remoteAheadOfClone('timeout')
    const slow = await slowRemote(ahead, 'timeout', 4_000)
    git(clone, 'remote', 'set-url', 'origin', slow.url)
    const started = Date.now()
    await expect(new GitRepository(clone, slow.url, { timeoutMs: 1_000 }).fetch()).rejects.toBeInstanceOf(GitError)
    expect(Date.now() - started).toBeLessThan(3_900)
    // Its script runs on: it is waited for, so the folder can be removed.
    expect(await until(() => existsSync(slow.served), 30_000)).toBe(true)
  }, 60_000)

  it('tries a fetch that met a locked ref once more, and fails with git\'s message when the lock stays', async () => {
    const { ahead, clone } = await remoteAheadOfClone('locked')
    const lock = path.join(clone, 'refs', 'remotes', 'origin', 'main.lock')
    const holdLock = async () => {
      await import('node:fs/promises').then((fs) => fs.mkdir(path.dirname(lock), { recursive: true }))
      await writeFile(lock, '')
    }
    await holdLock()
    let retries = 0
    await new GitRepository(clone, ahead, {
      beforeFetchRetry: async () => {
        retries++
        await import('node:fs/promises').then((fs) => fs.rm(lock))
      },
    }).fetch()
    expect(retries).toBe(1)
    expect(refOf(clone, 'refs/remotes/origin/main')).toBe(git(ahead, 'rev-parse', 'main'))

    // A new commit to fetch, and a lock nobody removes.
    const writer = new GitRepository(path.join(root.dir, 'locked-writer'), ahead)
    await writer.writeFiles('main', { 'p/project/a.jsonl': '{"id":"e1"}\n{"id":"e2"}\n' }, 'more')
    await writer.push('main', ownedBy('a'))
    await holdLock()
    retries = 0
    await expect(new GitRepository(clone, ahead, { beforeFetchRetry: () => void retries++ }).fetch()).rejects.toThrow(/lock/i)
    expect(retries).toBe(1)
  }, 60_000)

  it("names a lock file a git left, and says it may be deleted, without removing it", async () => {
    const { ahead, clone } = await remoteAheadOfClone("O'Brien locked")
    const lock = path.join(clone, 'refs', 'remotes', 'origin', 'main.lock')
    await import('node:fs/promises').then((fs) => fs.mkdir(path.dirname(lock), { recursive: true }))
    await writeFile(lock, '')
    let retries = 0
    const failure = String(await new GitRepository(clone, ahead, { beforeFetchRetry: () => void retries++ }).fetch().catch((error: unknown) => error))
    // A path with an apostrophe still matches: the retry ran, and the word names the file.
    expect(retries).toBe(1)
    expect(failure).toMatch(/main\.lock is a lock file\. If no Drillmaster server and no git runs for this project, it is left from a git that was ended .*: delete it, and the next command works\./s)
    expect(failure).toContain(`O'Brien locked-clone`)
    expect(existsSync(lock)).toBe(true)
  }, 60_000)

  it('gives no such word for a ref another process moved (a lost race, not a lock file)', async () => {
    const store = new GitRepository(path.join(root.dir, 'clone-a'), remote)
    const run = (store as unknown as { git: (run: { args: string[] }) => Promise<unknown> }).git.bind(store)
    const tip = (await store.tip('refs/heads/main'))!
    const failure = String(await run({ args: ['update-ref', 'refs/heads/main', tip, '1'.repeat(40)] }).catch((error: unknown) => error))
    expect(failure).toMatch(/cannot lock ref/)
    expect(failure).not.toMatch(/delete it/)
  })

  it("runs no housekeeping in the lock-free fetch of main, which a server's own fetch runs", async () => {
    const { ahead, clone } = await remoteAheadOfClone('housekeeping')
    // Housekeeping on (the tests' env turns it off), with a threshold of one object: it would run
    // after any fetch that brings one. A command line's `-c` still wins over these.
    const traced = async (fetch: (store: GitRepository) => Promise<unknown>) => {
      const trace = path.join(root.dir, `trace-${Date.now()}.log`)
      const saved = { ...process.env }
      const count = Number(process.env.GIT_CONFIG_COUNT ?? 0)
      Object.assign(process.env, {
        GIT_TRACE: trace,
        GIT_CONFIG_COUNT: String(count + 2),
        [`GIT_CONFIG_KEY_${count}`]: 'maintenance.auto',
        [`GIT_CONFIG_VALUE_${count}`]: 'true',
        [`GIT_CONFIG_KEY_${count + 1}`]: 'gc.auto',
        [`GIT_CONFIG_VALUE_${count + 1}`]: '1',
      })
      try {
        await fetch(new GitRepository(clone, ahead))
      } finally {
        for (const name of Object.keys(process.env)) if (!(name in saved)) delete process.env[name]
        Object.assign(process.env, saved)
      }
      return readFileSync(trace, 'utf8')
    }
    const writer = new GitRepository(path.join(root.dir, 'housekeeping-writer'), ahead)
    const another = async (n: number) => {
      await writer.writeFiles('main', { [`p/project/${n}.jsonl`]: `{"id":"e${n}"}\n` }, `more ${n}`)
      await writer.push('main', () => true)
    }
    await another(1)
    expect(await traced((store) => store.fetchMainWithoutLock())).not.toMatch(/maintenance run|gc --auto|pack-refs/)
    await another(2)
    expect(await traced((store) => store.fetch())).toMatch(/maintenance run|gc --auto/)
  }, 60_000)

  it("runs git with English messages, git's housekeeping never detached, and the caller's settings kept", async () => {
    const store = new GitRepository(path.join(root.dir, 'clone-a'), remote)
    const run = (store as unknown as { git: (run: { args: string[] }) => Promise<{ stdout: string }> }).git.bind(store)
    // An alias that runs `env` shows the environment git runs its commands in.
    const envOfGit = (await run({ args: ['-c', 'alias.show-env=!env', 'show-env'] })).stdout
    expect(envOfGit).toMatch(/^LC_ALL=C$/m)
    expect(envOfGit).toMatch(/^LANGUAGE=C$/m)
    // This describe's own setting (protocol.ext.allow), through GIT_CONFIG_*, is kept.
    expect(envOfGit).toMatch(/^GIT_CONFIG_KEY_\d+=protocol\.ext\.allow$/m)
    expect((await run({ args: ['config', '--get', 'gc.autoDetach'] })).stdout.trim()).toBe('false')
    expect((await run({ args: ['config', '--get', 'maintenance.autoDetach'] })).stdout.trim()).toBe('false')
  })
})
