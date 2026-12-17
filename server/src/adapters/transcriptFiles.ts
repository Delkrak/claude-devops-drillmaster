import { lstat, open, readdir } from 'node:fs/promises'
import path from 'node:path'
import type { TranscriptFiles } from '../ports.js'

export const nodeTranscriptFiles: TranscriptFiles = {
  async stat(file) {
    try {
      const stats = await lstat(file)
      return stats.isFile() ? { size: stats.size, mtimeMs: stats.mtimeMs } : undefined
    } catch {
      return undefined
    }
  },
  async read(file, from, length) {
    const handle = await open(file, 'r')
    try {
      const buffer = new Uint8Array(length)
      const { bytesRead } = await handle.read(buffer, 0, length, from)
      return buffer.subarray(0, bytesRead)
    } finally {
      await handle.close()
    }
  },
  async list(dir) {
    try {
      return await readdir(dir)
    } catch {
      return []
    }
  },
}

const SESSION_ID = /^[A-Za-z0-9_-]{1,100}$/
const AGENT_FILE = /^agent-([A-Za-z0-9_-]{1,100})\.jsonl$/

/**
 * A session's transcript path, when it has the shape Claude Code gives it: `<dir>/<session id>.jsonl`,
 * absolute. Anything else (a hook payload is not to be trusted with files) is not read.
 */
export function sessionTranscriptOf(sessionId: string, file: string | null | undefined): string | undefined {
  if (!file || !SESSION_ID.test(sessionId) || !path.isAbsolute(file)) return undefined
  return path.basename(file) === `${sessionId}.jsonl` && path.normalize(file) === file ? file : undefined
}

/** The transcripts of a session's subagents: `<dir>/<session id>/subagents/agent-<id>.jsonl`, as `agent-<id>`. */
export async function subagentTranscriptsOf(files: TranscriptFiles, sessionFile: string, sessionId: string) {
  const dir = path.join(path.dirname(sessionFile), sessionId, 'subagents')
  return (await files.list(dir)).flatMap((name) => {
    const agent = AGENT_FILE.exec(name)
    return agent ? [{ transcript: `agent-${agent[1]}`, file: path.join(dir, name) }] : []
  })
}
