import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { steppingClock, sequentialIds } from '../src/adapters/clocks.js'
import { ScriptedReviewer } from '../src/adapters/reviewers.js'
import { MemoryArtifactStore } from '../src/adapters/artifacts.js'
import { MemoryStore } from '../src/adapters/stores.js'
import { pendingOwnerQuestions, wordsKeyOf, type OwnerQuestion } from '../src/core/questions.js'
import { LABELS_REVIEW_KIND, OWNER_WORDS_REVIEW_KIND } from '../src/core/review.js'
import { MEASURES_REVIEW_KIND } from '../src/core/retro.js'
import type { ProjectState } from '../src/core/state.js'
import { migrateWorkflow, type WorkflowDocument } from '../src/core/workflow.js'
import { FolderResolver, folderKey } from '../src/adapters/projects.js'
import type { Ports } from '../src/ports.js'
import { serverCommandFor, type StartCommand } from '../src/projectServer.js'

/** Deterministic ports: memory store, fixed clock, sequential ids, scripted reviewer. */
export function testPorts(script: Record<string, unknown[]> = {}): Ports & { reviewer: ScriptedReviewer } {
  return {
    store: new MemoryStore(),
    artifacts: new MemoryArtifactStore(),
    clock: steppingClock('2026-11-09T10:00:00Z'),
    ids: sequentialIds(),
    reviewer: withOwnerWordsJudge(new ScriptedReviewer(script)),
    projects: new FolderResolver(),
  }
}

/** What Owner says in a test to decide a question: `decide <key>: accepted|rejected[ value=<option>][, because <words>]`. */
const DECIDES = /^decide (.+?): (accepted|rejected)(?: value=(\S+))?(?:, because (.*))?$/

/** What Owner says in a test to have a change to the workflow staged, or not: it decides every edit of the staged change. */
export const OWNER_ASKS_TO_STAGE = 'change the workflow so'
export const OWNER_REFUSES_TO_STAGE = 'do not change the workflow so'
const STAGES = /^(do not )?change the workflow so$/

/** Owner asks, in a test's words, for the changes Agent stages next. */
export const ownerAsksToStage = (app: { hook(dir: string, hookEvent: string, payload: unknown): Promise<unknown> }, dir: string, sessionId = 's1') =>
  app.hook(dir, 'UserPromptSubmit', { session_id: sessionId, prompt: OWNER_ASKS_TO_STAGE })

/**
 * The scripted reviewer, reading Owner's words as a judge would when no answer is scripted for it: a
 * question is decided by the latest of Owner's lines that decides it in the test's words.
 */
export function withOwnerWordsJudge<Reviewer extends Pick<ScriptedReviewer, "review">>(reviewer: Reviewer) {
  const review = reviewer.review.bind(reviewer)
  reviewer.review = async (request) => {
    try {
      return await review(request)
    } catch (failure) {
      // Answered in the test, so no tokens were used (issue #69).
      if (request.kind === LABELS_REVIEW_KIND) return { answer: agreeWithEveryLabel(request.prompt), usage: [] }
      // Drillmaster's judgement of a delivered item's measures (issue #66), where a test scripts none: nothing occurred.
      if (request.kind === MEASURES_REVIEW_KIND) return { answer: { measured: [] }, usage: [] }
      if (request.kind !== OWNER_WORDS_REVIEW_KIND) throw failure
      return { answer: judgeOwnerWordsInTests(request.prompt), usage: [] }
    }
  }
  return reviewer
}

/** Drillmaster's label check in a test where none is scripted: it agrees with every label it checks. */
function agreeWithEveryLabel(_prompt: string) {
  return { accepted: true, why: '' }
}

function judgeOwnerWordsInTests(prompt: string) {
  const decided = prompt
    .split(/^## Question /m)
    .slice(1)
    .flatMap((section) => {
      const key = section.split('\n')[0]!
      const lines = [...section.matchAll(/^- (\S+) \S+ Owner: (.*)$/gm)].flatMap((line) =>
        (JSON.parse(line[2]!) as string).split('\n').flatMap((words) => {
          if (key.startsWith('staged_edit ') && STAGES.test(words)) return [{ event: line[1]!, decision: words === OWNER_ASKS_TO_STAGE ? 'accepted' : 'rejected', value: undefined, quote: words }]
          const match = DECIDES.exec(words)
          return match && match[1] === key ? [{ event: line[1]!, decision: match[2]!, value: match[3], quote: match[4] ?? words }] : []
        }),
      )
      const latest = lines.at(-1)
      return latest ? [{ question: key, ...latest, why: 'Owner said so.' }] : []
    })
  return { decided }
}

export const TEST_REPOSITORY = 'git@example.com:owner/drillmaster.git'

export async function tempDir(prefix: string) {
  const dir = await mkdtemp(path.join(os.tmpdir(), `drillmaster-${prefix}-`))
  // Windows can hold a folder a moment after a child process leaves it: retry, never fail a test.
  return { dir, remove: () => rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => {}) }
}

/** A post mortem with nothing in it, for a delivery under test. */
export const EMPTY_POST_MORTEM = { keep: [], change: [] }

/**
 * Test shorthand: { action, ...fields } becomes the work tool for that action (work_item_<action>),
 * with the fields every call of it needs: a start's title and description, a delivery's post mortem.
 */
export function workToolCall(name: string, args: Record<string, unknown>): { name: string; arguments: Record<string, unknown> } {
  if (name !== 'work_item_report' || typeof args.action !== 'string') return { name, arguments: args }
  const { action, ...fields } = args
  const required = action === 'start' ? { title: 'the work item under test', description: 'the work item under test' } : action === 'deliver' ? { post_mortem: EMPTY_POST_MORTEM } : {}
  return { name: `work_item_${action}`, arguments: { ...required, ...fields } }
}

export const OBJECTIVE = { text: 'ship features without Owner stepping in', measures: ['gate_rejections_per_item'] }

/** Two work stages: build (two self gates) and review (an Owner gate). */
export const WORKFLOW_3: WorkflowDocument = migrateWorkflow({
  version: '3.0.0',
  objective: { text: OBJECTIVE.text, measures: ['owner_friction_per_item'] },
  stages: [
    {
      n: 1,
      name: 'build',
      purpose: 'the change works and is described',
      steps: [
        { n: 1, name: 'run the tests', instruction: 'Run npm test and fix what is red.', gate: 'self', rules: ['test 1.1'], report: ['test result'] },
        { n: 2, name: 'say what the pull request changes', instruction: 'Write the PR description.', gate: 'self', rules: ['pr 1.1'], report: ['what the PR changes'] },
      ],
    },
    {
      n: 2,
      name: 'review',
      purpose: 'Owner accepts the change',
      steps: [{ n: 1, name: 'Owner approves', instruction: 'Ask Owner to review the PR.', gate: 'owner', rules: ['pr 1.1'], report: ['PR link'] }],
    },
  ],
  policies: [
    { name: 'test', rules: [{ id: '1.1', rule: 'the tests run green before a PR', verified_by: 'the test output' }] },
    { name: 'pr', rules: [{ id: '1.1', rule: 'the PR says what it changes', verified_by: 'reading the PR description' }] },
  ],
  inputs: [],
  experiments: [],
})

/** WORKFLOW_3 with work step 1.2 judged by Drillmaster instead of Agent. */
export const WORKFLOW_DM: WorkflowDocument = {
  ...WORKFLOW_3,
  version: '1.0.0',
  stages: WORKFLOW_3.stages.map((stage) =>
    stage.n === 1 ? { ...stage, steps: stage.steps.map((s) => (s.n === 2 ? { ...s, gate: 'drillmaster' as const } : s)) } : stage,
  ),
}

/** A retrospective's findings, as Drillmaster answers `run`. */
export const FINDINGS = { findings: { should: 's', did: 'd', why: 'w', keep: [], improve: [] } }

/** Drillmaster's review of a hand-in, as it answers `hand_in`. */
export const reviewOf = (_measure = 'gate_rejections_per_item', review = 'Nothing to add.') => ({ review })

type ToolCaller = { callTool(dir: string, name: string, args: Record<string, unknown>): Promise<{ isError?: boolean; content: { text?: string }[]; structuredContent?: unknown }> }

/**
 * Stages the changes, hands them in, has Owner approve the hand-in in chat, and applies it: the
 * dialogue of a workflow change, in one call. Returns apply's result.
 */
export async function stageAndApply(
  app: ToolCaller & Parameters<typeof ownerDecides>[0],
  reviewer: Pick<ScriptedReviewer, 'enqueue'>,
  dir: string,
  changes: { change: string; purpose?: string; ops: unknown[]; open_items?: 'redo' | 'go_through' }[],
  options: { measure?: string; sessionId?: string } = {},
) {
  const call = async (args: Record<string, unknown>) => {
    const result = await app.callTool(dir, 'workflow_stage', args)
    if (result.isError) throw new Error(`workflow_stage ${String(args.action)}: ${result.content[0]?.text}`)
    return result
  }
  // A yes stages one change: Owner asks for each.
  for (const change of changes) {
    await ownerAsksToStage(app, dir, options.sessionId)
    await call({ action: 'add', change: change.change, purpose: change.purpose ?? 'p', ops: change.ops, open_items: change.open_items ?? 'redo' })
  }
  reviewer.enqueue('stage_review', reviewOf(options.measure))
  await call({ action: 'hand_in' })
  await ownerDecides(app, dir, (question) => (question.startsWith('Hand-in ') ? 'Approve' : undefined), options.sessionId)
  return app.callTool(dir, 'workflow_stage', { action: 'apply' })
}

/** Seeds a project's events directly, as if earlier workflow retrospectives had happened. */
export async function seedWorkflow(ports: Ports, dir: string, workflow: WorkflowDocument) {
  const project = folderKey(dir)
  const v0 = { version: '0.0.0', objective: workflow.objective, stages: [], policies: [], labels: [], tool_captures: [], measures: workflow.measures, experiments: [] }
  await ports.store.append(project, { id: 'seed_0', at: '2026-11-01T00:00:00Z', type: 'project_initialized', dir, workflow: v0 })
  const major = Number(workflow.version.split('.')[0])
  for (let v = 1; v <= major; v++) {
    const doc = v === major ? workflow : { ...v0, version: `${v}.0.0` }
    await ports.store.append(project, { id: `seed_${v}`, at: '2026-11-01T00:00:00Z', type: 'workflow_changed', workflow: doc, reason: 'seeded' })
  }
}

export const EXPERIMENT_1 = {
  id: 1,
  change: 'add pr 1.1',
  purpose: 'Owner corrected missing PR descriptions',
  hypothesis: 'A PR rule stops the corrections',
  null_hypothesis: 'The rule makes no difference',
  measure: 'owner_friction_per_item' as const,
  baseline: 2,
  baseline_sd: 0.5,
  target: 0.5,
  judge_after: 3,
  version: '2.0.0',
  started: '2026-11-09',
}

/** A workflow after a few retrospectives: one work stage, one work policy, one experiment. */
export const WORKFLOW_2: WorkflowDocument = migrateWorkflow({
  version: '2.0.0',
  objective: { text: OBJECTIVE.text, measures: ['owner_friction_per_item'] },
  stages: [
    {
      n: 1,
      name: 'build',
      purpose: 'the change works and is described',
      steps: [
        { n: 1, name: 'run the tests', instruction: 'Run npm test.', gate: 'self', rules: [], report: ['test result'] },
        { n: 2, name: 'say what the pull request changes', instruction: 'Write the PR description.', gate: 'owner', rules: ['pr 1.1'], report: ['what the PR changes'] },
      ],
    },
  ],
  policies: [{ name: 'pr', rules: [{ id: '1.1', rule: 'the PR says what it changes', verified_by: 'reading the PR description' }] }],
  inputs: [],
  experiments: [EXPERIMENT_1],
})

/**
 * Owner decides in chat, as Owner would in Owner's own words: `answerFor` gives, for each pending
 * question it wants to answer, Approve or Reject (Decline), an input's option, or any other words.
 * The session is bound to the questions' work item, Owner's words are recorded, and Drillmaster reads
 * them: the result is what Drillmaster decided, one line each.
 */
export async function ownerDecides(
  app: { state(dir: string): Promise<ProjectState>; hook(dir: string, hookEvent: string, payload: unknown): Promise<{ output?: unknown }> },
  dir: string,
  answerFor: (question: string) => string | { answer: string; notes: string } | undefined,
  sessionId = 's1',
) {
  const state = await app.state(dir)
  const asked = pendingOwnerQuestions(state).filter((question) => answerFor(question.question) !== undefined)
  // Owner's words on a work item are said in a session on it (issue #54): the session that holds it,
  // else one of its own, bound to it; one session holds one item, so none is moved off another.
  const sessionOf = new Map<string, string>()
  for (const workItemId of new Set(asked.flatMap((question) => ('work_item_id' in question ? [question.work_item_id] : [])))) {
    const holder = state.workItems[workItemId]?.held_by
    const session = holder ?? `${sessionId}-${workItemId}`
    sessionOf.set(workItemId, session)
    if (!holder) await app.hook(dir, 'PostToolUse', { session_id: session, tool_name: 'mcp__drillmaster__work_item_resume', tool_input: {}, tool_response: { work_item_id: workItemId } })
  }
  const wordsBySession = new Map<string, string[]>()
  for (const question of asked) {
    const session = 'work_item_id' in question ? sessionOf.get(question.work_item_id)! : sessionId
    wordsBySession.set(session, [...(wordsBySession.get(session) ?? []), ownerWordsFor(question, answerFor(question.question)!)])
  }
  for (const [session, words] of wordsBySession) await app.hook(dir, 'UserPromptSubmit', { session_id: session, prompt: words.join('\n') })
  const lines: string[] = await (app as unknown as { decideFromOwnerWords(dir: string, isOfInterest: () => boolean): Promise<string[]> }).decideFromOwnerWords(dir, () => true)
  return lines.join(' ')
}

/** Owner's words for a question in the test's form, or the words as they are when they decide nothing. */
function ownerWordsFor(question: OwnerQuestion, answer: string | { answer: string; notes: string }) {
  const { answer: chosen, notes } = typeof answer === 'string' ? { answer, notes: '' } : answer
  const key = wordsKeyOf(question)
  const because = notes ? `, because ${notes}` : ''
  if (chosen === 'Approve') return `decide ${key}: accepted${because}`
  if (chosen === 'Reject' || chosen === 'Decline') return `decide ${key}: rejected${because}`
  return chosen
}

let handPins = 0
/**
 * Pins a project by hand, as a Drillmaster of that version would: an older one without the layout
 * it doesn't know. The publisher refuses a pin that moves back or below the layout, which tests of
 * old and moved pins need.
 *
 * The clone copies the objects instead of hard-linking them: after each link, git checks that the
 * file is still the one it listed, and on Windows CI that check failed once ("hardlink different
 * from source").
 */
export async function pinByHand(repository: string, folder: string, version: string, scratch: string) {
  const { execFileSync } = await import('node:child_process')
  const { writeFile } = await import('node:fs/promises')
  const { compareVersions } = await import('../src/core/versions.js')
  const { FIRST_VERSION_OF_LAYOUT, LAYOUT } = await import('../src/core/repositoryLayout.js')
  const git = (cwd: string, ...args: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, stdio: 'pipe' })
  const clone = path.join(scratch, `hand-pin-${process.pid}-${++handPins}`)
  git(scratch, 'clone', '--quiet', '--no-hardlinks', repository, clone)
  const layout = compareVersions(version, FIRST_VERSION_OF_LAYOUT) < 0 ? {} : { layout: LAYOUT }
  await writeFile(path.join(clone, folder, 'drillmaster.json'), JSON.stringify({ drillmaster_version: version, ...layout }, null, 2) + '\n')
  git(clone, 'commit', '--quiet', '--allow-empty', '-am', `pin ${version}`)
  git(clone, 'push', '--quiet', 'origin', 'main')
}

/**
 * A hook's environment without the developer's Claude Code config: CLAUDE_CONFIG_DIR is a folder of
 * the test's and CLAUDE_CODE_PLUGIN_CACHE_DIR is gone, since session start reads both to warn about
 * the plugin of before round 19 (issue #43).
 */
export function withoutClaudeConfig(env: NodeJS.ProcessEnv, configDir: string): NodeJS.ProcessEnv {
  const { CLAUDE_CODE_PLUGIN_CACHE_DIR: _cache, ...rest } = env
  return { ...rest, CLAUDE_CONFIG_DIR: configDir }
}

/** This build's real project server, run from the sources (vitest's own process has no tsx loader). */
export const fromSources: StartCommand = (version, projectKeyOfServer) => {
  const { args } = serverCommandFor(version, projectKeyOfServer)
  return { command: process.execPath, args: ['--import', 'tsx', path.join(import.meta.dirname, '..', 'src', 'cli.ts'), ...args.slice(args.indexOf('daemon'))] }
}
