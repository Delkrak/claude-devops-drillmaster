import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { gitBlobId } from '../core/repositoryLayout.js'

const GIT_TIMEOUT_MS = 60_000
const MAX_OUTPUT_BYTES = 64 * 1024 * 1024
/** A fetch that met a ref another git process held is tried once more after this. */
const FETCH_RETRY_MS = 500
/** git's message for a lock file that exists; the path runs to the last `.lock'`, so one with an apostrophe matches. */
const LOCK_FILE_EXISTS = /Unable to create '(.+\.lock)': File exists/
const REF_LOCKED = new RegExp(`cannot lock ref|${LOCK_FILE_EXISTS.source}`)
/** Before every command: git's own housekeeping runs inside the command, never left running past it. */
const NO_DETACHED_HOUSEKEEPING = ['-c', 'gc.autoDetach=false', '-c', 'maintenance.autoDetach=false']
/** The pin read at a session's start: no housekeeping, which takes locks, in a process Claude Code may end at once. */
const NO_HOUSEKEEPING = ['-c', 'maintenance.auto=false', '-c', 'gc.auto=0']
const PUSH_ATTEMPTS = 3
const MAIN = 'main'
const MISSING_REF = '0'.repeat(40)

export class GitError extends Error {}

/** A file of a Drillmaster repository as one ref of the clone has it. */
export interface RefFile {
  ref: string
  path: string
  blob: string
}

/**
 * Parses `git cat-file --batch` output as it streams in: `<id> <type> <size>\n<bytes>\n` per
 * object, or `<id> missing\n`. No output limit applies, unlike the git runner's.
 */
class BatchReader {
  private pending: Buffer = Buffer.alloc(0)
  readonly blobs: (Buffer | undefined)[] = []

  push(chunk: Buffer) {
    this.pending = this.pending.length ? Buffer.concat([this.pending, chunk]) : chunk
    for (;;) {
      const newline = this.pending.indexOf(0x0a)
      if (newline < 0) return
      const header = this.pending.subarray(0, newline).toString('utf8')
      if (header.endsWith(' missing')) {
        this.blobs.push(undefined)
        this.pending = this.pending.subarray(newline + 1)
        continue
      }
      const size = Number(header.split(' ')[2])
      if (!Number.isInteger(size)) throw new GitError(`git cat-file --batch gave an unexpected header: ${header}`)
      if (this.pending.length < newline + 1 + size + 1) return
      this.blobs.push(Buffer.from(this.pending.subarray(newline + 1, newline + 1 + size)))
      this.pending = this.pending.subarray(newline + 1 + size + 1)
    }
  }
}

export interface GitRepositoryOptions {
  /** How long one git command may run before it is ended (tests make it short). */
  timeoutMs?: number
  /** Called once when a fetch met a locked ref, before it is tried again (a test seam). */
  beforeFetchRetry?: () => void | Promise<void>
  /** Called between the lock-free fetch of main and its read of `FETCH_HEAD` (a test seam). */
  afterLocklessFetch?: () => void | Promise<void>
}

/**
 * Starts git, attached: never detached, as on Windows libuv starts a detached child suspended and
 * resumes it a moment later, and a parent ended in between leaves it suspended for good, holding its
 * folder (round 30). A stop no longer ends the server inside a git command: it finishes its work and
 * its git commands first. git's messages are the English ones (`LC_ALL=C`), which the fetch retry and
 * the lock word read.
 */
const startGit = (args: string[], options: { cwd?: string; env: NodeJS.ProcessEnv }) =>
  spawn('git', [...NO_DETACHED_HOUSEKEEPING, ...args], { ...options, env: { ...options.env, LC_ALL: 'C', LANGUAGE: 'C' }, windowsHide: true })

/** git's error, with a word on a lock file it met: one left by a git that was ended stays until removed. */
function gitErrorOf(command: string, message: string) {
  const lock = LOCK_FILE_EXISTS.exec(message)?.[1]
  const word = lock ? ` ${path.normalize(lock)} is a lock file. If no Drillmaster server and no git runs for this project, it is left from a git that was ended (a crash, Task Manager, a shutdown): delete it, and the next command works.` : ''
  return new GitError(`${command}: ${message}${word}`)
}

interface GitRun {
  args: string[]
  input?: string | Buffer
  env?: NodeJS.ProcessEnv
  allowFailure?: boolean
}

/**
 * A Drillmaster repository, written through its own bare clone with git plumbing: any number of
 * branches are written side by side, and nothing is ever checked out.
 */
export class GitRepository {
  constructor(
    private readonly cloneDir: string,
    private readonly remote: string,
    private readonly options: GitRepositoryOptions = {},
  ) {}

  private gitEnv(env?: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
    return { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_AUTHOR_NAME: 'Drillmaster', GIT_AUTHOR_EMAIL: 'drillmaster@localhost', GIT_COMMITTER_NAME: 'Drillmaster', GIT_COMMITTER_EMAIL: 'drillmaster@localhost', ...env }
  }

  /** Whether the clone is there. */
  hasClone() {
    return existsSync(path.join(this.cloneDir, 'HEAD'))
  }

  private git({ args, input, env, allowFailure }: GitRun): Promise<{ ok: boolean; stdout: string; stderr: string }> {
    return new Promise((resolve, reject) => {
      const command = `git ${args.join(' ')}`
      const child = startGit(args, { cwd: existsSync(this.cloneDir) ? this.cloneDir : undefined, env: this.gitEnv(env) })
      const stdout: Buffer[] = []
      const stderr: Buffer[] = []
      let size = 0
      let failure: string | undefined
      let settled = false
      const settle = (ok: boolean, why?: string) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        const out = { ok, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }
        if (!ok && !allowFailure) reject(gitErrorOf(command, (out.stderr || why || '').trim()))
        else resolve(out)
      }
      const end = (why: string) => {
        failure ??= why
        child.kill()
      }
      const timer = setTimeout(() => end(`timed out after ${(this.options.timeoutMs ?? GIT_TIMEOUT_MS) / 1000}s`), this.options.timeoutMs ?? GIT_TIMEOUT_MS)
      const collect = (into: Buffer[]) => (chunk: Buffer) => {
        size += chunk.length
        if (size > MAX_OUTPUT_BYTES) return end(`its output passed ${MAX_OUTPUT_BYTES} bytes`)
        into.push(chunk)
      }
      child.stdout.on('data', collect(stdout))
      child.stderr.on('data', collect(stderr))
      // No git on PATH, say: `close` may not follow.
      child.on('error', (error) => settle(false, error.message))
      // On `close`, not `exit`: all its output is in. One ended here settles at its exit: a helper it
      // started (ssh, a remote helper) may hold its output open long after.
      child.on('exit', () => failure && settle(false, failure))
      child.on('close', (code, signal) => settle(code === 0 && !failure, failure ?? `exit ${signal ?? `code ${code}`}`))
      // A git that exits before reading its input (EPIPE) fails on its own; the write must not crash the server.
      child.stdin.on('error', () => {})
      child.stdin.end(input)
    })
  }

  /**
   * Fetches main without writing any ref, so it takes no lock: only into `FETCH_HEAD`, and with no
   * housekeeping. For the pin read at a session's start, in a process Claude Code may end at once.
   * Returns main's commit as that file names it, or undefined when it names none (another fetch in
   * the clone overwrote it meanwhile, or it is torn).
   */
  async fetchMainWithoutLock(): Promise<string | undefined> {
    await this.git({ args: [...NO_HOUSEKEEPING, 'fetch', '--quiet', '--no-prune', '--no-tags', '--refmap=', 'origin', `refs/heads/${MAIN}`] })
    await this.options.afterLocklessFetch?.()
    const fetchHead = await readFile(path.join(this.cloneDir, 'FETCH_HEAD'), 'utf8').catch(() => '')
    const commit = fetchHead
      .split('\n')
      .find((line) => line.includes(`\tbranch '${MAIN}' of `))
      ?.split('\t')[0]
    if (!commit || !/^[0-9a-f]{40,64}$/.test(commit)) return undefined
    return (await this.tip(commit)) ?? undefined
  }

  /** Clones beside the clone's place and moves it there, so processes that clone at once don't break each other. */
  async ensureClone() {
    if (existsSync(path.join(this.cloneDir, 'HEAD'))) return
    await mkdir(path.dirname(this.cloneDir), { recursive: true })
    const aside = `${this.cloneDir}.${process.pid}-${Math.random().toString(36).slice(2)}`
    try {
      await this.git({ args: ['clone', '--bare', '--quiet', this.remote, aside] })
      await rename(aside, this.cloneDir).catch((error: unknown) => {
        if (!existsSync(path.join(this.cloneDir, 'HEAD'))) throw error
      })
    } finally {
      await rm(aside, { recursive: true, force: true })
    }
  }

  async tip(ref: string): Promise<string | null> {
    const { ok, stdout } = await this.git({ args: ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`], allowFailure: true })
    return ok ? stdout.trim() : null
  }

  private async treeOf(commit: string) {
    return (await this.git({ args: ['rev-parse', `${commit}^{tree}`] })).stdout.trim()
  }

  /**
   * The tree of `base` with `entries` written and `removed` taken out: one git call for the whole
   * index, however many files.
   */
  private async buildTree(base: string | null, entries: { path: string; blob: string }[], removed: readonly string[] = []) {
    const indexFile = path.join(os.tmpdir(), `drillmaster-index-${process.pid}-${Math.random().toString(36).slice(2)}`)
    const env = { GIT_INDEX_FILE: indexFile }
    try {
      await this.git({ args: base ? ['read-tree', base] : ['read-tree', '--empty'], env })
      const lines = [...removed.map((filePath) => `0 ${MISSING_REF}\t${filePath}`), ...entries.map((entry) => `100644 ${entry.blob}\t${entry.path}`)]
      if (lines.length) await this.git({ args: ['update-index', '--index-info'], input: lines.join('\n') + '\n', env })
      return (await this.git({ args: ['write-tree'], env })).stdout.trim()
    } finally {
      await rm(indexFile, { force: true })
    }
  }

  /** Commits the tree on the branch, only if the branch is still where it was (or still missing). */
  private async commit(branch: string, tree: string, parent: string | null, message: string) {
    const commit = (await this.git({ args: ['commit-tree', tree, ...(parent ? ['-p', parent] : []), '-m', message] })).stdout.trim()
    const branchTip = await this.tip(`refs/heads/${branch}`)
    await this.git({ args: ['update-ref', `refs/heads/${branch}`, commit, branchTip ?? MISSING_REF] })
    return commit
  }

  /**
   * The blobs of these contents, with ids computed here: only contents git doesn't have yet are
   * handed to it, all in one call.
   */
  private async blobsOf(contents: (string | Buffer)[]): Promise<string[]> {
    const ids = contents.map((content) => gitBlobId(content))
    const unique = [...new Set(ids)]
    if (unique.length === 0) return ids
    const { stdout } = await this.git({ args: ['cat-file', '--batch-check'], input: unique.join('\n') + '\n' })
    const missing = new Set(stdout.split('\n').filter((line) => line.endsWith(' missing')).map((line) => line.split(' ')[0]!))
    if (missing.size === 0) return ids
    const folder = await mkdtemp(path.join(os.tmpdir(), 'drillmaster-blobs-'))
    try {
      const files: string[] = []
      for (const [index, id] of ids.entries()) {
        if (!missing.has(id)) continue
        missing.delete(id)
        const file = path.join(folder, id)
        await writeFile(file, contents[index]!)
        files.push(file)
      }
      await this.git({ args: ['hash-object', '-w', '--no-filters', '--stdin-paths'], input: files.join('\n') + '\n' })
    } finally {
      await rm(folder, { recursive: true, force: true })
    }
    return ids
  }

  /**
   * Writes files on a branch (new branches start from main), and deletes the branch's files under
   * `under` that `stale` matches and that aren't written. Returns false when nothing changed.
   */
  async writeFiles(branch: string, files: Record<string, string | Buffer>, message: string, deleting?: { under: string; stale: (filePath: string) => boolean }): Promise<boolean> {
    const branchTip = await this.tip(`refs/heads/${branch}`)
    const parent = branchTip ?? (await this.tip(`refs/heads/${MAIN}`))
    const paths = Object.keys(files)
    const blobs = await this.blobsOf(Object.values(files))
    const entries = paths.map((filePath, index) => ({ path: filePath, blob: blobs[index]! }))
    const removed = deleting && parent ? (await this.filesUnder(parent, deleting.under)).map((file) => file.path).filter((filePath) => deleting.stale(filePath) && !(filePath in files)) : []
    const tree = await this.buildTree(parent, entries, removed)
    if (parent && branchTip && tree === (await this.treeOf(parent))) return false
    await this.commit(branch, tree, parent, message)
    return true
  }

  /** The files under `folder` on a ref (all of them without a folder), with their blob ids. */
  async filesUnder(ref: string, folder?: string): Promise<{ path: string; blob: string }[]> {
    const { stdout } = await this.git({ args: ['ls-tree', '-r', ref, ...(folder ? ['--', folder] : [])] })
    return stdout
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const [meta, filePath] = line.split('\t') as [string, string]
        return { path: filePath, blob: meta.split(' ')[2]! }
      })
  }

  /** One commit on main that adds the branch's `folder`, as it is on the branch. */
  async squashMerge(branch: string, folder: string, message: string) {
    const branchTip = await this.tip(`refs/heads/${branch}`)
    if (!branchTip) throw new GitError(`There is no branch ${branch} to merge.`)
    const mainTip = await this.tip(`refs/heads/${MAIN}`)
    const tree = await this.buildTree(mainTip, await this.filesUnder(branchTip, folder))
    if (mainTip && tree === (await this.treeOf(mainTip))) return
    await this.commit(MAIN, tree, mainTip, message)
  }

  /** Pushes a branch as it is: false when the remote refused it, because it moved on. */
  async tryPush(branch: string) {
    const pushed = await this.git({ args: ['push', '--quiet', 'origin', `refs/heads/${branch}:refs/heads/${branch}`], allowFailure: true })
    return pushed.ok
  }

  /**
   * Pushes a branch. When the remote moved on (another machine pushed), the files this writer owns
   * are laid on top of the remote's branch and pushed again: writers never share an event file, so
   * this never conflicts. Files `addOnly` matches (version files, which writers share) are added
   * only where the remote lacks them; the remote's files that `stale` matches and this branch no
   * longer has are deleted.
   */
  async push(branch: string, ownsFile: (filePath: string) => boolean, { addOnly, stale }: { addOnly?: (filePath: string) => boolean; stale?: (filePath: string) => boolean } = {}) {
    for (let attempt = 1; attempt <= PUSH_ATTEMPTS; attempt++) {
      const pushed = await this.git({ args: ['push', '--quiet', 'origin', `refs/heads/${branch}:refs/heads/${branch}`], allowFailure: true })
      if (pushed.ok) return
      const fetched = await this.git({ args: ['fetch', '--quiet', 'origin', `+refs/heads/${branch}:refs/remotes/origin/${branch}`], allowFailure: true })
      const remoteTip = fetched.ok ? await this.tip(`refs/remotes/origin/${branch}`) : null
      const localTip = await this.tip(`refs/heads/${branch}`)
      if (!remoteTip || !localTip) throw new GitError(`Could not push ${branch}: ${pushed.stderr.trim()}`)
      const local = await this.filesUnder(localTip)
      const localPaths = new Set(local.map((file) => file.path))
      const remotePaths = new Set((await this.filesUnder(remoteTip)).map((file) => file.path))
      const ours = local.filter((file) => ownsFile(file.path) || (addOnly?.(file.path) && !remotePaths.has(file.path)))
      const removed = stale ? [...remotePaths].filter((filePath) => stale(filePath) && !localPaths.has(filePath)) : []
      const tree = await this.buildTree(remoteTip, ours, removed)
      if (tree === (await this.treeOf(remoteTip))) {
        // Nothing of this writer's is missing there: no empty commit on top (issue #68).
        await this.git({ args: ['update-ref', `refs/heads/${branch}`, remoteTip] })
        return
      }
      const commit = (await this.git({ args: ['commit-tree', tree, '-p', remoteTip, '-m', `Drillmaster: ${branch} on top of the remote`] })).stdout.trim()
      await this.git({ args: ['update-ref', `refs/heads/${branch}`, commit] })
    }
    throw new GitError(`Could not push ${branch} after ${PUSH_ATTEMPTS} attempts.`)
  }

  async deleteBranch(branch: string) {
    await this.git({ args: ['update-ref', '-d', `refs/heads/${branch}`], allowFailure: true })
    await this.git({ args: ['push', '--quiet', 'origin', '--delete', branch], allowFailure: true })
  }

  /**
   * Fetches every branch. A fetch that met a ref another git process held (two fetches in one clone,
   * or a stopped server's git still finishing its write) is tried once more, a moment later.
   */
  async fetch() {
    const fetch = () => this.git({ args: ['fetch', '--quiet', '--prune', 'origin', '+refs/heads/*:refs/remotes/origin/*'] })
    try {
      await fetch()
    } catch (error) {
      if (!(error instanceof GitError) || !REF_LOCKED.test(error.message)) throw error
      await this.options.beforeFetchRetry?.()
      await new Promise((resolve) => setTimeout(resolve, FETCH_RETRY_MS))
      await fetch()
    }
  }

  /** The text of every `.jsonl` file under `folder`, on every local and fetched branch. */
  async readJsonlFiles(folder: string): Promise<string[]> {
    return (await this.readJsonlEntries(folder)).map((entry) => entry.text)
  }

  /**
   * Every `.jsonl` file under `folder`, with its path and text, on every local and fetched branch
   * (only the fetched ones with `remoteOnly`), each blob once. The refs are listed once with their
   * commit ids and read by id, so a ref a fetch prunes meanwhile doesn't break the read. `strict`:
   * any git error throws, instead of skipping that ref (issue #68).
   */
  async readJsonlEntries(folder: string, { strict = false, remoteOnly = false }: { strict?: boolean; remoteOnly?: boolean } = {}): Promise<{ path: string; text: string }[]> {
    const files = (await this.filesOfRefs(folder, { strict, remoteOnly })).filter((file) => file.path.endsWith('.jsonl'))
    const unique = [...new Map(files.map((file) => [file.blob, file])).values()]
    const blobs = await this.readBlobs(unique.map((file) => file.blob))
    return unique.map((file, index) => {
      const bytes = blobs[index]
      if (!bytes) throw new GitError(`The clone lacks the blob ${file.blob} of ${file.path} on ${file.ref}.`)
      return { path: file.path, text: bytes.toString('utf8') }
    })
  }

  /** The refs of the clone, with the commit each names: local branches and fetched ones. */
  async refs({ remoteOnly = false }: { remoteOnly?: boolean } = {}): Promise<{ ref: string; commit: string }[]> {
    const { stdout } = await this.git({ args: ['for-each-ref', '--format=%(objectname) %(refname)', ...(remoteOnly ? [] : ['refs/heads']), 'refs/remotes/origin'] })
    return stdout
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const [commit, ref] = line.split(' ') as [string, string]
        return { ref, commit }
      })
      .filter((entry) => entry.ref !== 'refs/remotes/origin/HEAD')
  }

  /** The files under `folder` on every ref, read by commit id. */
  async filesOfRefs(folder: string, { strict = false, remoteOnly = false }: { strict?: boolean; remoteOnly?: boolean } = {}): Promise<RefFile[]> {
    const files: RefFile[] = []
    for (const { ref, commit } of await this.refs({ remoteOnly })) {
      const listed = await this.filesUnder(commit, folder).catch((error: unknown) => {
        if (strict) throw error
        return []
      })
      for (const file of listed) files.push({ ref, ...file })
    }
    return files
  }

  /** The bytes of these blobs, in order (undefined for one the clone lacks), through one `cat-file --batch`. */
  readBlobs(ids: readonly string[]): Promise<(Buffer | undefined)[]> {
    if (ids.length === 0) return Promise.resolve([])
    return new Promise((resolve, reject) => {
      const child = startGit(['cat-file', '--batch'], { cwd: this.cloneDir, env: this.gitEnv() })
      const reader = new BatchReader()
      const errors: Buffer[] = []
      let failed: unknown
      const timer = setTimeout(() => child.kill(), GIT_TIMEOUT_MS * 5)
      child.stdout.on('data', (chunk: Buffer) => {
        try {
          reader.push(chunk)
        } catch (error) {
          failed = error
          child.kill()
        }
      })
      child.stderr.on('data', (chunk: Buffer) => errors.push(chunk))
      child.on('error', (error) => {
        clearTimeout(timer)
        reject(new GitError(`git cat-file --batch: ${error.message}`))
      })
      child.on('close', (code) => {
        clearTimeout(timer)
        if (failed) return reject(failed)
        if (code !== 0 || reader.blobs.length !== ids.length) return reject(gitErrorOf('git cat-file --batch', `${Buffer.concat(errors).toString('utf8').trim() || `exit ${code}, ${reader.blobs.length} of ${ids.length} objects read`}`))
        resolve(reader.blobs)
      })
      child.stdin.end(ids.join('\n') + '\n')
    })
  }

  /** A file's bytes on a ref, binary safe; undefined when the ref or the file isn't there. */
  async readBytes(ref: string, filePath: string): Promise<Buffer | undefined> {
    if (!(await this.tip(ref))) return undefined
    const listed = await this.filesUnder(ref, filePath).catch(() => [])
    const file = listed.find((entry) => entry.path === filePath)
    if (!file) return undefined
    return (await this.readBlobs([file.blob]))[0]
  }

  /** Whether `ancestor` is `descendant` or one of its ancestors. */
  async isAncestor(ancestor: string, descendant: string) {
    return (await this.git({ args: ['merge-base', '--is-ancestor', ancestor, descendant], allowFailure: true })).ok
  }

  async readFile(ref: string, filePath: string): Promise<string | undefined> {
    const { ok, stdout } = await this.git({ args: ['cat-file', 'blob', `${ref}:${filePath}`], allowFailure: true })
    return ok ? stdout : undefined
  }

  /** Moves the local branch up to the fetched remote one, when the local one has nothing of its own. */
  async adoptRemote(branch: string) {
    const remoteTip = await this.tip(`refs/remotes/origin/${branch}`)
    if (!remoteTip) return
    const localTip = await this.tip(`refs/heads/${branch}`)
    if (localTip) {
      const behind = await this.git({ args: ['merge-base', '--is-ancestor', localTip, remoteTip], allowFailure: true })
      if (!behind.ok) return
    }
    await this.git({ args: ['update-ref', `refs/heads/${branch}`, remoteTip] })
  }

  /** Whether a branch (`main`) or a full ref (`refs/remotes/origin/main`) has the path. */
  async hasPath(ref: string, filePath: string) {
    const fullRef = ref.startsWith('refs/') ? ref : `refs/heads/${ref}`
    if (!(await this.tip(fullRef))) return false
    const { stdout } = await this.git({ args: ['ls-tree', fullRef, '--', filePath] })
    return stdout.trim() !== ''
  }

  async branches(): Promise<string[]> {
    const { stdout } = await this.git({ args: ['for-each-ref', '--format=%(refname:short)', 'refs/heads'] })
    return stdout.split('\n').filter(Boolean)
  }
}
