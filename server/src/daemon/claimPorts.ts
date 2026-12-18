import { watch } from 'node:fs'
import { link, open, readdir, rename, unlink, writeFile, type FileHandle } from 'node:fs/promises'
import { drillmasterServerAt } from '../client.js'
import type { ClaimPorts, WatchPorts } from './claim.js'

/** The claim's ports on this machine: Node's filesystem, the server's /health and real time. */
export function nodeClaimPorts(projectKeyOfServer: string): ClaimPorts {
  return {
    // Owner only: daemon.json holds the stop token (round 30).
    openExclusive: (file) => open(file, 'wx', 0o600),
    writeHandle: async (handle, content) => {
      await (handle as FileHandle).writeFile(content)
    },
    closeHandle: (handle) => (handle as FileHandle).close(),
    writeFile: (file, content) => writeFile(file, content, { mode: 0o600 }),
    link: (existing, newPath) => link(existing, newPath),
    rename: (from, to) => rename(from, to),
    unlink: (file) => unlink(file),
    read: async (file) => {
      let handle: FileHandle
      try {
        handle = await open(file, 'r')
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
        throw error
      }
      try {
        // One handle for both, so the content is the identity's file's.
        const stats = await handle.stat({ bigint: true })
        const content = await handle.readFile('utf8')
        return { identity: { ino: stats.ino, size: stats.size, mtimeNs: stats.mtimeNs }, content }
      } finally {
        await handle.close()
      }
    },
    list: (dir) => readdir(dir),
    answers: async (info) => {
      const health = await drillmasterServerAt(info.url)
      return health?.project === projectKeyOfServer && health.pid === info.pid
    },
    isProcess: async (pid) => {
      try {
        process.kill(pid, 0)
        return true
      } catch (error) {
        // EPERM: it runs, as another user's.
        return (error as NodeJS.ErrnoException).code === 'EPERM'
      }
    },
    now: () => Date.now(),
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  }
}

export const nodeWatchPorts: WatchPorts = {
  watch: (dir, onEvent, onError) => {
    const watcher = watch(dir, { persistent: false }, () => onEvent())
    watcher.on('error', onError)
    return { close: () => watcher.close() }
  },
  every: (ms, fire) => {
    const timer = setInterval(fire, ms)
    timer.unref()
    return { clear: () => clearInterval(timer) }
  },
}
