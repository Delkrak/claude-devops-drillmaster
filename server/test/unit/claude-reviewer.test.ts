import { rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { ClaudeReviewer } from '../../src/adapters/claudeReviewer.js'
import { ReviewerFailure } from '../../src/ports.js'
import { tempDir } from '../helpers.js'

let dir: Awaited<ReturnType<typeof tempDir>>
let fake: string

beforeAll(async () => {
  dir = await tempDir('fake-claude')
  fake = path.join(dir.dir, 'fake-claude.mjs')
  // Echoes its stdin prompt and arguments back as the result; "FAIL" in the prompt fails like claude.
  await writeFile(
    fake,
    `import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
let input = ''
process.stdin.on('data', (d) => (input += d))
process.stdin.on('end', () => {
  const modelUsage = { 'claude-sonnet-5-5': { inputTokens: 2, outputTokens: 4, cacheReadInputTokens: 26810, cacheCreationInputTokens: 12815, webSearchRequests: 0, costUSD: 0.053985, cacheCreationEphemeral5mInputTokens: 0, cacheCreationEphemeral1hInputTokens: 12815 } }
  if (input.includes('FAIL')) { console.log(JSON.stringify({ is_error: true, result: 'boom', modelUsage })); process.exitCode = 1; return }
  if (input.includes('SLOW')) { setTimeout(() => {}, 60000); return }
  // STALL_ONCE: stalls on the first call only, tracked in a marker file next to this script.
  if (input.includes('STALL_ONCE')) {
    const fs = require('node:fs'), marker = process.argv[1] + '.stalled'
    if (!fs.existsSync(marker)) { fs.writeFileSync(marker, '1'); setTimeout(() => {}, 60000); return }
  }
  console.log(JSON.stringify({ is_error: false, result: JSON.stringify({ prompt: input, args: process.argv.slice(2) }), modelUsage, usage: { output_tokens: 1, speed: 'standard' } }))
})`,
  )
})
afterAll(() => dir.remove())

describe('ClaudeReviewer', () => {
  const reviewer = (timeoutMs = 10_000, attempts = 1) => new ClaudeReviewer({ command: process.execPath, prefixArgs: [fake], timeoutPerAttemptMs: timeoutMs, attempts })

  it('answers on the second attempt when the first stalls', async () => {
    // Each attempt's time includes starting Node for the fake claude, which under a full test run on
    // Windows can take longer than a second: the first attempt stalls whatever the limit is.
    const { answer } = await reviewer(4000, 2).review({ kind: 'gate', prompt: 'STALL_ONCE' })
    expect(JSON.parse(answer as string).prompt).toBe('STALL_ONCE')
  })

  it('sends the prompt on stdin with no tools, no MCP and no session, and returns the result text', async () => {
    const { answer } = await reviewer().review({ kind: 'gate', prompt: 'judge this' })
    const echoed = JSON.parse(answer as string) as { prompt: string; args: string[] }
    expect(echoed.prompt).toBe('judge this')
    expect(echoed.args).toEqual(['-p', '--output-format', 'json', '--tools', '', '--strict-mcp-config', '--no-session-persistence', '--disable-slash-commands'])
  })

  it("returns the tokens of the whole run from modelUsage, as Claude Code reported them (issue #69)", async () => {
    const { usage, unknownAttempts } = await reviewer().review({ kind: 'gate', prompt: 'judge this' })
    expect(usage).toEqual([{ model: 'claude-sonnet-5-5', speed: 'standard', input: 2, output: 4, cache_read: 26810, cache_write_5m: 0, cache_write_1h: 12815, web_search_requests: 0, replies: 1 }])
    expect(unknownAttempts).toBe(0)
  })

  it('counts a timed out attempt as unknown, and keeps the tokens of a failed attempt that answered (issue #69)', async () => {
    await rm(`${fake}.stalled`, { force: true })
    const stalled = await reviewer(4000, 2).review({ kind: 'gate', prompt: 'STALL_ONCE again' })
    expect(stalled.unknownAttempts).toBe(1)
    const failure = await reviewer(10_000, 2).review({ kind: 'gate', prompt: 'FAIL' }).catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(ReviewerFailure)
    expect((failure as ReviewerFailure).usage).toMatchObject([{ model: 'claude-sonnet-5-5', output: 8, replies: 2 }])
    expect((failure as ReviewerFailure).unknownAttempts).toBe(0)
  })

  it('fails when claude reports an error', async () => {
    await expect(reviewer().review({ kind: 'gate', prompt: 'FAIL' })).rejects.toThrow(/reviewer failed/)
  })

  it('fails on a timeout', async () => {
    await expect(reviewer(500).review({ kind: 'gate', prompt: 'SLOW' })).rejects.toThrow(/did not answer/)
  })

  it('fails when the executable is missing', async () => {
    await expect(new ClaudeReviewer({ command: path.join(dir.dir, 'nope') }).review({ kind: 'gate', prompt: 'x' })).rejects.toThrow(/Could not run/)
  })
})
