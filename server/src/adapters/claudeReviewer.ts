import { spawn } from 'node:child_process'
import os from 'node:os'
import { addBuckets, type UsageBucket } from '../core/tokens.js'
import { ReviewerFailure, type Reviewer, type ReviewRequest, type ReviewResult } from '../ports.js'

const DEFAULT_TIMEOUT_PER_ATTEMPT_MS = 90_000
const DEFAULT_ATTEMPTS = 2
const MAX_STDERR_IN_ERROR = 300
const MAX_ERROR_LENGTH = 500

export interface ClaudeReviewerOptions {
  command?: string
  prefixArgs?: string[]
  model?: string
  timeoutPerAttemptMs?: number
  attempts?: number
}

export class ClaudeReviewer implements Reviewer {
  constructor(private readonly options: ClaudeReviewerOptions = {}) {}

  async review(request: ReviewRequest): Promise<ReviewResult> {
    const attempts = this.options.attempts ?? DEFAULT_ATTEMPTS
    const errors: string[] = []
    // The tokens of every attempt (issue #69): a failed attempt that answered still used them.
    let usage: UsageBucket[] = []
    let unknownAttempts = 0
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        const result = await this.runClaudeOnce(request)
        return { answer: result.answer, usage: addBuckets(usage, result.usage), unknownAttempts }
      } catch (error) {
        if (error instanceof AttemptFailed && error.usage) usage = addBuckets(usage, error.usage)
        else unknownAttempts++
        errors.push(`attempt ${attempt}: ${error instanceof Error ? error.message : String(error)}`)
      }
    }
    throw new ReviewerFailure(errors.join(' | '), usage, unknownAttempts)
  }

  private runClaudeOnce(request: ReviewRequest) {
    const { command = 'claude', prefixArgs = [], model } = this.options
    const timeoutMs = Math.max(this.options.timeoutPerAttemptMs ?? DEFAULT_TIMEOUT_PER_ATTEMPT_MS, request.minTimeoutMs ?? 0)
    // No tools, no MCP servers and a neutral directory: the plugin's own hooks must never trace
    // the reviewer's session into the project it judges.
    const args = [
      ...prefixArgs,
      '-p',
      '--output-format',
      'json',
      '--tools',
      '',
      '--strict-mcp-config',
      '--no-session-persistence',
      '--disable-slash-commands',
      ...(model ? ['--model', model] : []),
    ]
    return new Promise<{ answer: unknown; usage: UsageBucket[] }>((resolve, reject) => {
      const child = spawn(command, args, { cwd: os.tmpdir(), windowsHide: true, env: { ...process.env, CLAUDE_PROJECT_DIR: os.tmpdir() } })
      let stdout = ''
      let stderr = ''
      const timer = setTimeout(() => {
        child.kill()
        const stderrTail = stderr.trim().slice(-MAX_STDERR_IN_ERROR)
        reject(new Error(`The reviewer did not answer within ${timeoutMs / 1000}s.${stderrTail ? ` stderr: ${stderrTail}` : ''}`))
      }, timeoutMs)
      child.stdout.on('data', (chunk) => (stdout += chunk))
      child.stderr.on('data', (chunk) => (stderr += chunk))
      child.on('error', (error) => {
        clearTimeout(timer)
        reject(new Error(`Could not run the reviewer (${command}): ${error.message}`))
      })
      child.on('close', (exitCode) => {
        clearTimeout(timer)
        let usage: UsageBucket[] | undefined
        try {
          const claudeOutput = JSON.parse(stdout) as { result?: unknown; is_error?: boolean; modelUsage?: unknown; usage?: { speed?: unknown } }
          usage = usageOfModelUsage(claudeOutput.modelUsage, claudeOutput.usage?.speed)
          if (exitCode !== 0 || claudeOutput.is_error) throw new Error(String(claudeOutput.result ?? stderr ?? `exit ${exitCode}`))
          resolve({ answer: claudeOutput.result, usage: usage ?? [] })
        } catch (error) {
          reject(new AttemptFailed(`The reviewer failed (exit ${exitCode}): ${error instanceof Error ? error.message : stderr}`.slice(0, MAX_ERROR_LENGTH), usage))
        }
      })
      child.stdin.end(request.prompt)
    })
  }
}

/** An attempt that failed, with the tokens it used when Claude Code reported them. */
class AttemptFailed extends Error {
  constructor(
    message: string,
    readonly usage: UsageBucket[] | undefined,
  ) {
    super(message)
  }
}

interface ModelUsage {
  inputTokens?: unknown
  outputTokens?: unknown
  cacheReadInputTokens?: unknown
  cacheCreationInputTokens?: unknown
  cacheCreationEphemeral5mInputTokens?: unknown
  cacheCreationEphemeral1hInputTokens?: unknown
  webSearchRequests?: unknown
}

const count = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0)

/**
 * The tokens of a `claude -p --output-format json` run, by model, from its `modelUsage`: the whole
 * run's (issue #69). Its top-level `usage` is only the last reply's. Undefined when it has none.
 */
export function usageOfModelUsage(modelUsage: unknown, speed: unknown): UsageBucket[] | undefined {
  if (!modelUsage || typeof modelUsage !== 'object') return undefined
  return Object.entries(modelUsage as Record<string, ModelUsage>).map(([model, used]) => {
    const written = count(used.cacheCreationInputTokens)
    const oneHour = count(used.cacheCreationEphemeral1hInputTokens)
    const fiveMinutes = used.cacheCreationEphemeral5mInputTokens === undefined ? written - oneHour : count(used.cacheCreationEphemeral5mInputTokens)
    return {
      model,
      speed: speed === 'fast' ? 'fast' : 'standard',
      input: count(used.inputTokens),
      output: count(used.outputTokens),
      cache_write_5m: Math.max(0, fiveMinutes),
      cache_write_1h: oneHour,
      cache_read: count(used.cacheReadInputTokens),
      web_search_requests: count(used.webSearchRequests),
      replies: 1,
    }
  })
}
