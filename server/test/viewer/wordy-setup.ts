import { mkdirSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { ownerAsksToStage, ownerDecides, TEST_REPOSITORY, withOwnerWordsJudge, workToolCall } from '../helpers.js'

// A project whose every prose field is long, wordy markdown, written through the tools as Agent,
// the reviewer and Owner would write it: headings, nested lists, code blocks, quotes, tables, links,
// inline code and bold. The markdown spec checks each page renders it as elements.

export const WORDY_DIR = path.join(os.tmpdir(), 'dm-viewer-demo', 'wordy-demo')

/** A field with every kind of block. `name` says which field it is, so a test can find it. */
export const wordy = (name: string) => `**${name}**: the first sentence sums it up. It goes on with \`inline code\`, *emphasis* and a [link](https://example.com/${name.replace(/\W+/g, '-')}).

## What to check

- the parser in \`server/src/core/markdown.ts\`
  - nested under it: \`npm test\`
  - and \`npm run bundle\`
- the viewer's pages

> Owner said: **keep** the old export.

| step | result |
|:---|---:|
| \`npm test\` | **pass** |

\`\`\`
npm test
npm run bundle
\`\`\``

/** A one-line field: inline marks only. */
export const oneLine = (name: string) => `**${name}** with \`code\` and *emphasis*`

const MEASURE = { name: 'missed docs', short: 'MD', color: 'orange', definition: wordy('measure definition'), show: true }

export async function seedWordy(deps: {
  Drillmaster: any
  store: any
  artifacts: any
  clock: any
  ids: any
  ScriptedReviewer: any
  FolderResolver: any
  folderKey: (dir: string) => string
}) {
  rmSync(WORDY_DIR, { recursive: true, force: true })
  mkdirSync(WORDY_DIR, { recursive: true })
  const reviewer = withOwnerWordsJudge(
    new deps.ScriptedReviewer({
      gate: [{ accepted: true, rule: null, why: wordy('gate verdict why') }],
      post_mortem: [
        {
          keep: wordy('drillmaster keep'),
          change: wordy('drillmaster change'),
          experiment_reflections: 'none running',
          measured: [{ measure: 'missed docs', occurrences: [{ step: '1.2', events: [], why: wordy('measure occurrence why') }] }],
          free_text: '',
        },
      ],
      retrospective: [{ findings: { should: wordy('retro should'), did: wordy('retro did'), why: wordy('retro why'), keep: [], improve: [] } }],
      stage_review: [
        { review: wordy('applied hand-in review'), experiment: { measure: 'missed docs', purpose: wordy('applied experiment purpose') } },
        { review: wordy('hand-in review'), experiment: { measure: 'missed docs', purpose: wordy('experiment purpose') } },
      ],
    }),
  )
  // Every complaint of a tool in one group, with a one-line markdown summary.
  const review = reviewer.review.bind(reviewer)
  reviewer.review = async (request: { kind: string; prompt: string }) => {
    if (request.kind !== 'complaint_grouping') return review(request)
    const groups = request.prompt
      .split(/^Tool /m)
      .slice(1)
      .map((section) => ({ tool: section.split(':')[0]!, summary: oneLine('complaint summary'), complaints: [...section.matchAll(/^- (\S+) \(/gm)].map((match) => match[1]!) }))
    return { answer: { groups } }
  }
  const app = new deps.Drillmaster({ store: deps.store, artifacts: deps.artifacts, clock: deps.clock, ids: deps.ids, reviewer, projects: new deps.FolderResolver() })
  await app.callTool(WORDY_DIR, 'workflow_retrospective', { action: 'setup', drillmaster_repository: TEST_REPOSITORY, objective: 'every change is documented', measures: ['missed docs'], define_measures: [MEASURE] })

  const step = (n: number, name: string, gate: string, extra: Record<string, unknown> = {}) => ({
    n,
    name: oneLine(name),
    instruction: wordy(`${name} instruction`),
    gate,
    rules: ['docs 1.1'],
    report: [oneLine(`${name} report`)],
    ...extra,
  })
  const workflow = {
    version: 1,
    objective: { text: wordy('objective'), measures: ['missed docs'] },
    measures: [MEASURE],
    stages: [
      { n: 1, name: oneLine('build'), purpose: wordy('build purpose'), steps: [step(1, 'write the docs', 'self', { skippable: 'self' }), step(2, 'describe the PR', 'drillmaster')] },
      { n: 2, name: oneLine('review'), purpose: wordy('review purpose'), steps: [step(1, 'Owner approves', 'owner')] },
    ],
    inputs: [
      {
        name: 'size',
        options: [
          { value: 'small', description: oneLine('small option') },
          { value: 'large', description: oneLine('large option') },
        ],
        set_at: '1.2',
        by: 'agent',
        instruction: wordy('input instruction'),
      },
    ],
    policies: [{ name: 'docs', rules: [{ id: '1.1', rule: wordy('docs rule'), verified_by: wordy('docs rule check') }] }],
    experiments: [],
  }
  await deps.store.append(deps.folderKey(WORDY_DIR), { id: 'wordy_change', at: new Date().toISOString(), type: 'workflow_changed', workflow, reason: 'wordy' })

  const call = async (args: Record<string, unknown>) => {
    const { name, arguments: toolArgs } = workToolCall('work_report', args)
    return (await app.callTool(WORDY_DIR, name, toolArgs)).structuredContent as any
  }
  const item = await call({ action: 'start', issue: '#1', description: wordy('work item description') })
  await app.hook(WORDY_DIR, 'PostToolUse', { session_id: 'wordy', tool_name: 'mcp__x__work_start', tool_input: { issue: '#1' }, tool_response: { work_item_id: item.work_item_id } })
  await call({ token: item.agent_token, action: 'report', kind: 'impediment', text: wordy('impediment report'), step: '1.1' })
  await call({ token: item.agent_token, action: 'report', kind: 'decision', text: wordy('decision report'), chosen: wordy('decision chosen'), by: 'Agent', why: wordy('decision why') })
  await call({ token: item.agent_token, action: 'skip', step: '1.1', why: wordy('skip why') })
  await call({
    token: item.agent_token,
    action: 'gate',
    step: '1.2',
    self_check: [{ rule: 'docs 1.1', accepted: true, evidence: wordy('self-check evidence') }],
    text: wordy('gate hand-in'),
    inputs: [{ name: 'size', value: 'small', explanation: wordy('input explanation') }],
  })
  await call({ token: item.agent_token, action: 'gate', step: '2.1', text: wordy('owner gate hand-in') })
  await ownerDecides(app, WORDY_DIR, () => 'Approve', 'wordy')
  await call({ token: item.agent_token, action: 'deliver', pr: '#41', summary: wordy('delivery summary') })
  await call({
    token: item.agent_token,
    action: 'post_mortem',
    keep: [{ refs: ['step 1.2'], text: wordy('agent keep') }],
    change: [{ refs: ['tool work_gate'], text: wordy('agent change') }],
    experiment_reflections: [],
  })
  await app.hook(WORDY_DIR, 'UserPromptSubmit', { session_id: 'wordy', prompt: wordy('owner prompt') })
  await call({ token: item.agent_token, action: 'report', kind: 'added_step', text: wordy('added step text'), why: wordy('added step why') })
  await app.idle()
  // A retrospective groups the complaints about Drillmaster's tools.
  await app.callTool(WORDY_DIR, 'workflow_retrospective', { action: 'run' })
  await app.idle()

  // One change applied (the Changes page), and one staged and handed in (the Process page's band),
  // each with a markdown one-liner and purpose.
  const stageAndHandIn = async (name: string) => {
    await ownerAsksToStage(app, WORDY_DIR, 'wordy')
    await app.callTool(WORDY_DIR, 'workflow_stage', {
      action: 'add',
      change: oneLine(`${name} change`),
      purpose: wordy(`${name} purpose`),
      ops: [{ op: 'change_step', step: '1.2', instruction: wordy(`${name} instruction`) }],
      open_items: 'go_through',
    })
    await app.callTool(WORDY_DIR, 'workflow_stage', { action: 'hand_in' })
    await app.idle()
  }
  await stageAndHandIn('applied')
  await ownerDecides(app, WORDY_DIR, () => 'Approve', 'wordy')
  await app.callTool(WORDY_DIR, 'workflow_stage', { action: 'apply' })
  await stageAndHandIn('staged')
  return app
}
