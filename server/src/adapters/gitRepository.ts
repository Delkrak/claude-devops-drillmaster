import { execFile, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { gitBlobId } from '../core/repositoryLayout.js'

const GIT_TIMEOUT_MS = 60_000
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
 * object, or `<id> missing\n`. No buffer limit applies, unlike execFile's maxBuffer.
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
      const child = execFile(
        'git',
        args,
        {
          cwd: existsSync(this.cloneDir) ? this.cloneDir : undefined,
          env: this.gitEnv(env),
          timeout: GIT_TIMEOUT_MS,
          maxBuffer: 64 * 1024 * 1024,
          windowsHide: true,
        },
        (error, stdout, stderr) => {
          if (error && !allowFailure) reject(new GitError(`git ${args.join(' ')}: ${(stderr || error.message).trim()}`))
          else resolve({ ok: !error, stdout: stdout.toString(), stderr: stderr.toString() })
        },
      )
      if (input !== undefined) child.stdin?.end(input)
    })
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

  async fetch() {
    await this.git({ args: ['fetch', '--quiet', '--prune', 'origin', '+refs/heads/*:refs/remotes/origin/*'] })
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
      const child = spawn('git', ['cat-file', '--batch'], { cwd: this.cloneDir, env: this.gitEnv(), windowsHide: true })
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
        if (code !== 0 || reader.blobs.length !== ids.length) return reject(new GitError(`git cat-file --batch: ${Buffer.concat(errors).toString('utf8').trim() || `exit ${code}, ${reader.blobs.length} of ${ids.length} objects read`}`))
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
