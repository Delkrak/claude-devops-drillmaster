/**
 * A history shaped like Keeper's (a project on Linear keys such as KEE-12), as Drillmaster 0.14
 * wrote it: items started by `issue` alone, `ui` and `build` yes/no inputs with conditions on them,
 * an option input, old tool names in the traces. Round 17 (issue #39) must read it unchanged.
 */
import type { DrillmasterEvent } from '../../src/core/events.js'
import { migrateWorkflow, type WorkflowDocument } from '../../src/core/workflow.js'
import { OBJECTIVE } from '../helpers.js'

/** The workflow as 0.14 stored it, with inputs. */
const OLD_KEEPER_WORKFLOW = {
  version: '20.1.0',
  objective: { text: OBJECTIVE.text, measures: ['owner_friction_per_item'] },
  stages: [
    {
      n: 1,
      name: 'capture',
      purpose: 'the issue is a ticket',
      steps: [{ n: 1, name: 'capture the issue', instruction: 'Create the Linear ticket.', gate: 'self', rules: [], report: [] }],
    },
    {
      n: 2,
      name: 'build',
      purpose: 'the change works',
      if: "build == 'yes'",
      steps: [
        { n: 1, name: 'implement', instruction: 'Write the tests first, then the code.', gate: 'self', rules: [], report: [] },
        { n: 2, name: 'take screenshots', instruction: 'Screenshot every changed screen.', gate: 'self', rules: [], report: [], if: "ui == 'yes'" },
        { n: 3, name: 'triage', instruction: 'Say how it was found.', gate: 'self', rules: [], report: [], if: "kind in ['bug', 'chore']" },
      ],
    },
    {
      n: 3,
      name: 'close',
      purpose: 'nothing to build',
      if: "build == 'no'",
      steps: [{ n: 1, name: 'close the issue', instruction: 'Close the ticket with why.', gate: 'self', rules: [], report: [] }],
    },
  ],
  policies: [],
  inputs: [
    { name: 'ui', options: [{ value: 'yes', description: 'it changes a screen' }, { value: 'no', description: 'no screen changes' }], set_at: 'start', by: 'agent', instruction: 'Does it change a screen?' },
    { name: 'build', options: [{ value: 'yes', description: 'it is built' }, { value: 'no', description: 'it is closed' }], set_at: '1.1', by: 'agent', instruction: 'Is it built?' },
    {
      name: 'kind',
      options: [
        { value: 'bug', description: 'something is broken' },
        { value: 'feature', description: 'something new' },
        { value: 'chore', description: 'upkeep' },
      ],
      set_at: 'start',
      by: 'owner',
      instruction: 'What kind of work is it?',
    },
  ],
  tool_captures: [],
  experiments: [],
}

/** The workflow as round 17 reads it: labels made from the inputs. */
export const KEEPER_WORKFLOW: WorkflowDocument = migrateWorkflow(OLD_KEEPER_WORKFLOW)

const VERSION = KEEPER_WORKFLOW.version
const step = (stage: number, n: number) => KEEPER_WORKFLOW.stages[stage - 1]!.steps[n - 1]!.guid

let sequence = 0
const at = () => `2026-11-0${1 + Math.floor(sequence / 50)}T${String(8 + Math.floor((sequence % 50) / 6)).padStart(2, '0')}:${String((sequence % 6) * 10).padStart(2, '0')}:00Z`
const event = (fields: Record<string, unknown>) => ({ id: `ev_k${++sequence}`, at: at(), workflow_version: VERSION, ...fields }) as DrillmasterEvent

const started = (id: string, issue: string) => event({ type: 'work_item_started', work_item_id: id, issue, workflow_version: VERSION, token_hash: `h_${id}`, stage: 1, step: 1 })
const input = (id: string, name: string, value: string, at: { stage: number | null; step: number | null }, by: 'agent' | 'owner' = 'agent') =>
  event({ type: 'input_set', work_item_id: id, stage: at.stage, step: at.step, name, value, by })
/** A self gate passed, and where the item goes next. */
const passed = (id: string, stage: number, n: number, next: { stage: number; step: number } | null) => [
  event({ type: 'gate_submitted', work_item_id: id, stage, step: n, step_guid: step(stage, n), gate: 'self', self_check: [], text: `step ${stage}.${n} done` }),
  event({ type: 'gate_verdict', work_item_id: id, stage, step: n, step_guid: step(stage, n), accepted: true, by: 'agent', why: 'self gate', rule: null, next: next ?? { stage, step: n }, done: next === null }),
]
const trace = (id: string | null, tool: string, input: Record<string, unknown>, output = '') =>
  event({ type: 'work_trace', session_id: `s_${id ?? 'none'}`, work_item_id: id, stage: null, step: null, hook: 'PostToolUse', tool: `mcp__plugin_drillmaster_drillmaster__${tool}`, input: JSON.stringify(input), output })

/** Started before keys: what each item's issue was. */
export const KEEPER_ISSUES = {
  wi_kee12: 'KEE-12',
  wi_gh118: '#118',
  wi_new: 'new: Ctrl+A selects all',
  wi_csv: '#1 CSV export',
  wi_login: 'KEE-53: fix login',
  wi_dark1: 'new: dark mode',
  wi_dark2: 'new: dark mode',
  wi_nopm: 'KEE-40',
  wi_done: 'KEE-41',
  wi_back: 'KEE-60',
} as const

export const KEEPER_EVENTS: DrillmasterEvent[] = [
  event({ type: 'project_initialized', dir: '/keeper', workflow: OLD_KEEPER_WORKFLOW }),
  // KEE-12: open at 2.1, a bug with a screen.
  trace(null, 'work_start', { issue: 'KEE-12', description: 'Login fails' }),
  started('wi_kee12', KEEPER_ISSUES.wi_kee12),
  // The hook binds the session right before it traces the take-up, as 0.14 did.
  event({ type: 'session_bound', session_id: 's_wi_kee12', work_item_id: 'wi_kee12' }),
  trace('wi_kee12', 'work_start', { issue: 'KEE-12' }, '{"work_item_id":"wi_kee12"}'),
  input('wi_kee12', 'ui', 'yes', { stage: null, step: null }),
  input('wi_kee12', 'kind', 'bug', { stage: null, step: null }, 'owner'),
  input('wi_kee12', 'build', 'yes', { stage: 1, step: 1 }),
  ...passed('wi_kee12', 1, 1, { stage: 2, step: 1 }),
  // #118: open at 1.1.
  started('wi_gh118', KEEPER_ISSUES.wi_gh118),
  input('wi_gh118', 'ui', 'no', { stage: null, step: null }),
  input('wi_gh118', 'kind', 'feature', { stage: null, step: null }, 'owner'),
  // A title with no key, open at 2.1, as Keeper's wi_1454a89a.
  started('wi_new', KEEPER_ISSUES.wi_new),
  input('wi_new', 'ui', 'yes', { stage: null, step: null }),
  input('wi_new', 'kind', 'feature', { stage: null, step: null }, 'owner'),
  input('wi_new', 'build', 'yes', { stage: 1, step: 1 }),
  ...passed('wi_new', 1, 1, { stage: 2, step: 1 }),
  // Key and title in one issue.
  started('wi_csv', KEEPER_ISSUES.wi_csv),
  started('wi_login', KEEPER_ISSUES.wi_login),
  // Two open items with the same old issue.
  started('wi_dark1', KEEPER_ISSUES.wi_dark1),
  started('wi_dark2', KEEPER_ISSUES.wi_dark2),
  // Delivered without Agent's post mortem: still open.
  started('wi_nopm', KEEPER_ISSUES.wi_nopm),
  input('wi_nopm', 'ui', 'no', { stage: null, step: null }),
  input('wi_nopm', 'kind', 'chore', { stage: null, step: null }, 'owner'),
  input('wi_nopm', 'build', 'no', { stage: 1, step: 1 }),
  ...passed('wi_nopm', 1, 1, { stage: 3, step: 1 }),
  ...passed('wi_nopm', 3, 1, null),
  event({ type: 'work_item_delivered', work_item_id: 'wi_nopm', pr: 'none', summary: 'closed as a duplicate' }),
  trace('wi_nopm', 'work_deliver', { token: 't', pr: 'none' }),
  // Delivered with Agent's post mortem: closed.
  started('wi_done', KEEPER_ISSUES.wi_done),
  input('wi_done', 'ui', 'no', { stage: null, step: null }),
  input('wi_done', 'kind', 'chore', { stage: null, step: null }, 'owner'),
  input('wi_done', 'build', 'no', { stage: 1, step: 1 }),
  ...passed('wi_done', 1, 1, { stage: 3, step: 1 }),
  ...passed('wi_done', 3, 1, null),
  event({ type: 'work_item_delivered', work_item_id: 'wi_done', pr: 'none', summary: 'closed' }),
  event({ type: 'post_mortem_written', work_item_id: 'wi_done', author: 'agent', keep: [], change: [], experiment_reflections: [] }),
  trace('wi_done', 'work_post_mortem', { token: 't' }),
  // KEE-60: a feature without a screen, past 2.2 and 2.3 by their conditions; Agent's change of ui went back to 2.2, as 0.14 did.
  started('wi_back', KEEPER_ISSUES.wi_back),
  input('wi_back', 'ui', 'no', { stage: null, step: null }),
  input('wi_back', 'kind', 'feature', { stage: null, step: null }, 'owner'),
  input('wi_back', 'build', 'yes', { stage: 1, step: 1 }),
  ...passed('wi_back', 1, 1, { stage: 2, step: 1 }),
  ...passed('wi_back', 2, 1, { stage: 2, step: 2 }),
  event({ type: 'step_skip_decided', work_item_id: 'wi_back', stage: 2, step: 2, step_guid: step(2, 2), accepted: true, by: 'condition', why: "ui == 'yes'", next: { stage: 2, step: 3 }, done: false }),
  event({ type: 'step_skip_decided', work_item_id: 'wi_back', stage: 2, step: 3, step_guid: step(2, 3), accepted: true, by: 'condition', why: "kind in ['bug', 'chore']", next: { stage: 3, step: 1 }, done: false }),
  event({ type: 'step_skip_decided', work_item_id: 'wi_back', stage: 3, step: 1, step_guid: step(3, 1), accepted: true, by: 'condition', why: "build == 'no'", next: { stage: null, step: null }, done: true }),
  event({ type: 'input_set', work_item_id: 'wi_back', stage: null, step: null, name: 'ui', value: 'yes', explanation: 'it adds a button', by: 'agent', goes_back: { to: { stage: 2, step: 2, step_guid: step(2, 2) }, kept: [step(1, 1), step(2, 1)] } }),
  // A staged change, not yet applied, written with the input ops and conditions of 0.14.
  event({
    type: 'change_staged',
    base: null,
    edit: 'add',
    change: 'risky builds get a review',
    purpose: 'risky changes are reviewed before they merge',
    ops: [
      { op: 'add_input', input: { name: 'risk', options: [{ value: 'yes', description: 'it is risky' }, { value: 'no', description: 'it is not' }], set_at: '1.1', by: 'drillmaster', instruction: 'Is it risky?' } },
      { op: 'add_step', stage: '2', after: '2.3', step: { name: 'review the risk', instruction: 'Ask for a review.', gate: 'drillmaster', rules: [], report: [], if: "risk == 'yes' && kind != 'chore'" } },
    ],
    open_items: 'redo',
    on_version: VERSION,
    owner_words: 'ev_owner',
    quote: 'add a risk review',
  }),
]
