import { describe, expect, it } from 'vitest'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { findWorkflowParts, findWorkItems, type WorkItemQuery } from '../../src/core/find.js'
import { foldState } from '../../src/core/state.js'
import { Refused } from '../../src/core/work.js'
import { InvalidReference } from '../../src/core/refs.js'
import { migrateWorkflow, workflowZero } from '../../src/core/workflow.js'
import { EXPERIMENT_1, OBJECTIVE } from '../helpers.js'

// Issue #46: agents find work items and the parts of the workflow.

const step = (guid: string, n: number, name: string, extra: Record<string, unknown> = {}) => ({ guid, n, name, instruction: `Do: ${name}.`, gate: 'self', rules: [], report: [`what ${name} gave`], ...extra })
const label = (guid: string, name: string, description: string, extra: Record<string, unknown> = {}) => ({ guid, name, description, ...extra })

/** 1.0.0: stage 1 Plan (1.1 read, 1.2 plan if ui, 1.3 scope), stage 2 Build (2.1 write code, 2.2 an old step). Labels bug, ui, flaky. */
const V1 = migrateWorkflow({
  version: '1.0.0',
  objective: { text: OBJECTIVE.text, measures: ['owner_friction_per_item'] },
  stages: [
    { guid: 'st-plan', n: 1, name: 'Plan', purpose: 'know what to build', steps: [step('s-read', 1, 'read the issue'), step('s-plan', 2, 'write a plan', { if: 'ui' }), step('s-scope', 3, 'check the scope')] },
    { guid: 'st-build', n: 2, name: 'Build', purpose: 'it works', steps: [step('s-code', 1, 'write code', { rules: ['test 1.1'] }), step('s-old', 2, 'an old step')] },
  ],
  policies: [{ guid: 'p-test', name: 'test', rules: [{ guid: 'r-test', id: '1.1', rule: 'the tests pass', verified_by: 'running npm test' }] }],
  labels: [label('l-bug', 'bug', 'it fixes a bug'), label('l-ui', 'ui', 'it changes the UI'), label('l-flaky', 'flaky', 'a flaky test')],
  tool_captures: [],
})

/**
 * 2.0.0: ui renamed user-facing and a new label named ui; step 1.3 moved to stage 2; a review step
 * before write code (so 2.1 is 2.2 now); the old step removed; stage 3 Ship if bug; a stage named
 * Build twice is avoided, a Review stage named as stage 4 to test a duplicate name; captures and
 * experiments.
 */
const V2 = migrateWorkflow({
  version: '2.0.0',
  objective: { text: OBJECTIVE.text, measures: ['owner_friction_per_item'] },
  stages: [
    { guid: 'st-plan', n: 1, name: 'Plan', purpose: 'know what to build', steps: [step('s-read', 1, 'read the issue'), step('s-plan', 2, 'write a plan', { if: 'user-facing' })] },
    {
      guid: 'st-build',
      n: 2,
      name: 'Build',
      purpose: 'it works',
      steps: [
        step('s-review', 1, 'review the PR', { gate: 'drillmaster', rules: ['pr 1.1'], skippable: 'owner', update: 'minor' }),
        step('s-code', 2, 'write code', { rules: ['test 1.1'] }),
        step('s-scope', 3, 'check the scope'),
      ],
    },
    { guid: 'st-ship', n: 3, name: 'Ship', purpose: 'it reaches users', if: 'bug', steps: [step('s-release', 1, 'release', { gate: 'owner' })] },
    { guid: 'st-check', n: 4, name: 'Check', purpose: 'look again', steps: [step('s-look', 1, 'look again')] },
    { guid: 'st-check2', n: 5, name: 'Check', purpose: 'and again', steps: [step('s-look2', 1, 'look once more')] },
  ],
  policies: [
    { guid: 'p-test', name: 'test', rules: [{ guid: 'r-test', id: '1.1', rule: 'the tests pass', verified_by: 'running npm test' }] },
    { guid: 'p-pr', name: 'pr', rules: [{ guid: 'r-pr', id: '1.1', rule: 'the PR says what it changes', verified_by: 'reading the PR description' }] },
    { guid: 'p-docs', name: 'docs', rules: [{ guid: 'r-docs', id: '1.1', rule: 'the README is current', verified_by: 'reading the README' }] },
  ],
  labels: [
    label('l-bug', 'bug', 'it fixes a bug'),
    label('l-ui', 'user-facing', 'it changes the UI'),
    label('l-newui', 'ui', 'it has a new UI'),
    label('l-risk', 'risk', 'it is risky'),
    label('l-small', 'size-small', 'a small change', { from_input: { guid: 'in-size', name: 'size', option: 'small', option_description: 'a small change', instruction: '' } }),
    label('l-large', 'size-large', 'a large change', { from_input: { guid: 'in-size', name: 'size', option: 'large', option_description: 'a large change', instruction: '' } }),
  ],
  tool_captures: [{ guid: 'c-tests', name: 'tests', command: 'npm test', keep: '|~ `^# (pass|fail) `' }],
  experiments: [
    { ...EXPERIMENT_1, id: 1, change: 'add a review step', version: '2.0.0', affects: ['s-review'] },
    { ...EXPERIMENT_1, id: 2, change: 'shorter reports', version: '2.0.0' },
  ],
})

const W0 = workflowZero(OBJECTIVE as never)
const at = (minute: number) => `2026-12-01T10:${String(minute).padStart(2, '0')}:00Z`
let n = 0
const event = (fields: Record<string, unknown>, minute = 1) => ({ id: `e${n++}`, at: at(minute), ...fields }) as DrillmasterEvent
const seed = (): DrillmasterEvent[] => [
  { id: 's0', at: at(0), type: 'project_initialized', dir: '/p', workflow: W0 },
  { id: 's1', at: at(0), type: 'workflow_changed', workflow: V1, reason: 'r' },
  { id: 's2', at: at(0), type: 'workflow_changed', workflow: V2, reason: 'r' },
]
const started = (id: string, key: string | null, title: string, options: { version?: string; stage?: number | null; step?: number | null; description?: string; minute?: number; issue?: string } = {}) =>
  event(
    {
      type: 'work_item_started',
      work_item_id: id,
      ...(options.issue !== undefined ? { issue: options.issue } : { issue: key ? `${key}: ${title}` : title, key, title }),
      description: options.description ?? `${title}. More about it.`,
      workflow_version: options.version ?? '2.0.0',
      token_hash: `h_${id}`,
      stage: options.stage === undefined ? 1 : options.stage,
      step: options.step === undefined ? 1 : options.step,
    },
    options.minute ?? 1,
  )
const labels = (id: string, values: Record<string, [string, boolean]>, minute = 2) =>
  event({ type: 'labels_reported', work_item_id: id, stage: null, step: null, labels: Object.entries(values).map(([guid, [name, value]]) => ({ guid, name, value })) }, minute)
const gate = (id: string, stage: number, step: number, kind: 'owner' | 'drillmaster', minute = 3) => event({ type: 'gate_submitted', work_item_id: id, stage, step, gate: kind, self_check: [], text: 'done' }, minute)
const reviewFailed = (id: string, minute = 4) => event({ type: 'review_failed', work_item_id: id, error: 'the reviewer timed out' }, minute)
const verdict = (id: string, stage: number, step: number, next: { stage: number | null; step: number | null }, done = false, minute = 5) =>
  event({ type: 'gate_verdict', work_item_id: id, stage, step, accepted: true, by: 'self', why: 'ok', next, done }, minute)
const delivered = (id: string, minute = 9) => event({ type: 'work_item_delivered', work_item_id: id, summary: 's' }, minute)
const postMortem = (id: string, author: 'agent' | 'drillmaster' = 'agent', minute = 9) => event({ type: 'post_mortem_written', work_item_id: id, author, keep: [], change: [], experiment_reflections: [] }, minute)
const abandoned = (id: string, minute = 8) => event({ type: 'work_item_abandoned', work_item_id: id, why: 'Owner went another way.\nMore.', quote: 'drop it', owner_words: 'ow', stage: 2, step: 2 }, minute)
const trace = (id: string, minute: number, fields: Record<string, unknown>) => event({ type: 'work_trace', session_id: 'sess', work_item_id: id, stage: null, step: null, hook: 'PostToolUse', ...fields }, minute)

/** The project the tests read: every kind of work item. */
const project = (): DrillmasterEvent[] => [
  ...seed(),
  // At 2.2 write code, labels reported.
  started('wi_login', 'KEE-1', 'Fix the login page', { stage: 2, step: 2, description: 'Users cannot log in. Since Monday.' }),
  labels('wi_login', { 'l-bug': ['bug', true], 'l-ui': ['user-facing', false], 'l-newui': ['ui', true] }),
  // An Owner gate pending at 3.1.
  started('wi_owner', 'KEE-2', 'Release notes', { stage: 3, step: 1, minute: 2 }),
  labels('wi_owner', { 'l-bug': ['bug', true] }, 2),
  gate('wi_owner', 3, 1, 'owner'),
  // A Drillmaster gate pending at 2.1.
  started('wi_dm', 'KEE-3', 'Export the report', { stage: 2, step: 1, minute: 3 }),
  labels('wi_dm', { 'l-bug': ['bug', false] }, 3),
  gate('wi_dm', 2, 1, 'drillmaster', 4),
  // A Drillmaster gate at 1.1 whose review failed, the item waiting for label user-facing too (1.2's if).
  started('wi_failed', 'KEE-4', 'Speed up CI', { stage: 1, step: 1, minute: 4 }),
  gate('wi_failed', 1, 1, 'drillmaster', 4),
  reviewFailed('wi_failed', 5),
  // At 1.2, whose if needs user-facing, not reported.
  started('wi_labels', 'KEE-5', 'Dark mode', { stage: 1, step: 2, minute: 5 }),
  // At 1.2 in the fold, but user-facing is false, so it is at 2.1.
  started('wi_skip', 'KEE-6', 'Config cleanup', { stage: 1, step: 2, minute: 6 }),
  labels('wi_skip', { 'l-ui': ['user-facing', false], 'l-bug': ['bug', false] }, 6),
  // On 1.0.0 at 2.1 write code, which 2.0.0 numbers 2.2.
  started('wi_old', 'KEE-10', 'Old version item', { version: '1.0.0', stage: 2, step: 1, minute: 1 }),
  labels('wi_old', { 'l-ui': ['ui', true], 'l-newui': ['ui', false], 'l-bug': ['bug', true] }, 1),
  // On 1.0.0 at 2.2, a step 2.0.0 removed.
  started('wi_removed', 'KEE-11', 'Removed step item', { version: '1.0.0', stage: 2, step: 2, minute: 1 }),
  labels('wi_removed', { 'l-bug': ['bug', false] }, 1),
  // On 1.0.0 at 1.3 check the scope, which 2.0.0 moved to stage 2 as 2.3.
  started('wi_moved', 'KEE-12', 'Moved step item', { version: '1.0.0', stage: 1, step: 3, minute: 1 }),
  labels('wi_moved', { 'l-bug': ['bug', false] }, 1),
  // On 0.0.0, the built-in step.
  started('wi_builtin', 'KEE-13', 'First ever item', { version: '0.0.0', stage: 0, step: 1, minute: 1 }),
  // Past its last step, to deliver.
  started('wi_deliver', 'KEE-14', 'Ready to ship', { stage: 5, step: 1, minute: 7 }),
  verdict('wi_deliver', 5, 1, { stage: null, step: null }, true, 7),
  // Delivered, with Agent's post mortem.
  started('wi_delivered', 'KEE-7', 'Old login work', { stage: 5, step: 1, minute: 1 }),
  delivered('wi_delivered', 2),
  postMortem('wi_delivered', 'agent', 2),
  // Delivered without Agent's post mortem: old data, still open.
  started('wi_nopm', 'KEE-8', 'Delivered long ago', { stage: 5, step: 1, minute: 1 }),
  delivered('wi_nopm', 2),
  // Abandoned, holding its key.
  started('wi_aband', 'KEE-9', 'Abandoned login idea', { stage: 2, step: 2, minute: 1 }),
  abandoned('wi_aband', 3),
  postMortem('wi_aband', 'agent', 3),
  // An old item without a key, and an old "new: ..." item.
  started('wi_nokey', null, '', { issue: 'export the data', stage: 4, minute: 1 }),
  started('wi_new', null, '', { issue: 'new: export the logs', stage: 4, minute: 1 }),
]

const find = (query: WorkItemQuery = {}, events = project()) => findWorkItems(events, query)
const ids = (query: WorkItemQuery = {}, events = project()) => find(query, events).items.map((item) => item.work_item_id)
const row = (id: string, query: WorkItemQuery = { states: ['active', 'delivered', 'abandoned'] }) => find(query).items.find((item) => item.work_item_id === id)!

describe('work_item_find: the rows', () => {
  it('lists the open items by default, closed ones counted in not_shown', () => {
    const result = find()
    expect(result.items.map((item) => item.work_item_id).sort()).toEqual(
      ['wi_login', 'wi_owner', 'wi_dm', 'wi_failed', 'wi_labels', 'wi_skip', 'wi_old', 'wi_removed', 'wi_moved', 'wi_builtin', 'wi_deliver', 'wi_nopm', 'wi_nokey', 'wi_new'].sort(),
    )
    expect(result.not_shown).toEqual({ delivered: 1, abandoned: 1 })
    expect(result.more).toBe(0)
  })

  it('an active item is at the step it is at, named in its own version, at as the latest numbers it', () => {
    expect(row('wi_login')).toMatchObject({ key: 'KEE-1', title: 'Fix the login page', summary: 'Users cannot log in', state: 'active', stage: '2 Build', step: '2.2 write code', at: '2.2', waiting: 'none', workflow_version: '2.0.0' })
    expect(row('wi_old')).toMatchObject({ stage: '2 Build', step: '2.1 write code', at: '2.2', workflow_version: '1.0.0' })
    expect(row('wi_moved')).toMatchObject({ stage: '1 Plan', step: '1.3 check the scope', at: '2.3' })
    expect(row('wi_removed')).toMatchObject({ step: '2.2 an old step', at: null })
    expect(row('wi_builtin')).toMatchObject({ stage: '0 the work', step: '0.1 do the work', at: '0.1' })
  })

  it('an item at a step its condition skips is at the next step that applies', () => {
    expect(row('wi_skip')).toMatchObject({ step: '2.1 review the PR', at: '2.1', waiting: 'none' })
  })

  it('says what each item waits for, the first that applies', () => {
    expect(row('wi_owner').waiting).toBe('owner')
    expect(row('wi_dm').waiting).toBe('drillmaster')
    expect(row('wi_failed')).toMatchObject({ waiting: 'agent', waiting_for_labels: ['user-facing'], at: '1.1' })
    expect(row('wi_labels')).toMatchObject({ waiting: 'labels', waiting_for_labels: ['user-facing'], at: '1.2' })
    expect(row('wi_deliver')).toMatchObject({ waiting: 'deliver', stage: null, step: null, at: null })
    expect(row('wi_login').waiting_for_labels).toBeUndefined()
  })

  it('a closed row says when it closed, with no position or waiting', () => {
    const done = row('wi_delivered')
    expect(done).toMatchObject({ state: 'delivered', delivered_at: at(2) })
    expect(done).not.toHaveProperty('stage')
    expect(done).not.toHaveProperty('waiting')
    const dropped = row('wi_aband')
    expect(dropped).toMatchObject({ state: 'abandoned', abandoned_at: at(3), abandoned_at_step: '2.2 write code', abandoned_why: 'Owner went another way.' })
    expect(dropped).not.toHaveProperty('at')
  })

  it('an old item delivered without Agent post mortem is open, delivered and waits for the post mortem', () => {
    expect(row('wi_nopm', {})).toMatchObject({ state: 'delivered', waiting: 'post_mortem', delivered_at: at(2) })
    expect(ids({ states: ['delivered'] })).toEqual(expect.arrayContaining(['wi_nopm', 'wi_delivered']))
  })

  it('labels are named as the item page names them, a clashing name with its suffix', () => {
    expect(row('wi_login').labels).toEqual({ bug: true, 'user-facing': false, ui: true })
    expect(row('wi_old').labels).toEqual({ ui: true, 'ui (in workflow 2.0.0)': false, bug: true })
  })

  it('old items: one without a key, one named new: ..., found by words', () => {
    expect(row('wi_nokey')).toMatchObject({ key: null, title: 'export the data' })
    expect(ids({ text: 'export' })).toEqual(expect.arrayContaining(['wi_nokey', 'wi_new', 'wi_dm']))
    expect(ids({ text: 'logs' })).toEqual(['wi_new'])
  })
})

describe('work_item_find: the filters', () => {
  it('text: every word, without case, in the key, id, title or description', () => {
    expect(ids({ text: 'LOGIN' }).sort()).toEqual(['wi_login'])
    expect(ids({ text: 'login monday' })).toEqual(['wi_login'])
    expect(ids({ text: 'login tuesday' })).toEqual([])
    expect(ids({ text: 'wi_dm' })).toEqual(['wi_dm'])
    expect(ids({ text: 'kee-3' })).toEqual(['wi_dm'])
  })

  it('keys: exact keys without case, any state unless states narrows it', () => {
    expect(ids({ keys: ['kee-9'] })).toEqual(['wi_aband'])
    expect(ids({ keys: ['KEE-7', 'KEE-1'] }).sort()).toEqual(['wi_delivered', 'wi_login'])
    expect(ids({ keys: ['KEE-7', 'KEE-1'], states: ['active'] })).toEqual(['wi_login'])
    expect(ids({ keys: ['KEE-'] })).toEqual([])
  })

  it('states: any of them', () => {
    expect(ids({ states: ['abandoned'] })).toEqual(['wi_aband'])
    expect(ids({ states: ['abandoned', 'delivered'] }).sort()).toEqual(['wi_aband', 'wi_delivered', 'wi_nopm'])
  })

  it('not_shown counts what states left out of the matches of every other argument', () => {
    const result = find({ text: 'login' })
    expect(result.items.map((item) => item.work_item_id)).toEqual(['wi_login'])
    expect(result.not_shown).toEqual({ delivered: 1, abandoned: 1 })
  })

  it('at: a step by the latest numbering, matched by GUID in any version', () => {
    expect(ids({ at: ['2.2'] }).sort()).toEqual(['wi_login', 'wi_old'])
    expect(ids({ at: ['2.1'] }).sort()).toEqual(['wi_dm', 'wi_skip'])
    expect(ids({ at: ['2.3'] })).toEqual(['wi_moved'])
  })

  it('at: a stage by number or by name, holding steps moved into it', () => {
    expect(ids({ at: ['2'] }).sort()).toEqual(['wi_dm', 'wi_login', 'wi_moved', 'wi_old', 'wi_skip'])
    expect(ids({ at: ['Build'] }).sort()).toEqual(ids({ at: ['2'] }).sort())
    expect(ids({ at: ['stage 1'] }).sort()).toEqual(['wi_failed', 'wi_labels'])
    expect(ids({ at: ['1.2', '3.1'] }).sort()).toEqual(['wi_labels', 'wi_owner'])
  })

  it('at: the built-in step by 0.1 or 0, though the latest version has stages', () => {
    expect(ids({ at: ['0.1'] })).toEqual(['wi_builtin'])
    expect(ids({ at: ['0'] })).toEqual(['wi_builtin'])
  })

  it('at: closed items, items past their last step and items at a removed step are at nothing', () => {
    const all = ids({ at: ['1', '2', '3', '4', '5', '0'], states: ['active', 'delivered', 'abandoned'] })
    for (const id of ['wi_aband', 'wi_delivered', 'wi_nopm', 'wi_deliver', 'wi_removed']) expect(all).not.toContain(id)
  })

  it('at: an unknown entry is refused, listing the stages and steps; a name two stages share too', () => {
    expect(() => find({ at: ['9.9'] })).toThrow(Refused)
    expect(() => find({ at: ['9.9'] })).toThrow(/1 Plan \(1\.1 read the issue, 1\.2 write a plan\)[^]*"0\.1"/)
    expect(() => find({ at: ['Deploy'] })).toThrow(/no stage or step "Deploy"/)
    expect(() => find({ at: ['Check'] })).toThrow(/Several stages[^]*4, 5/)
    expect(() => find({ at: ['build'] })).toThrow(Refused)
  })

  it('waiting: any of the values', () => {
    expect(ids({ waiting: ['owner'] })).toEqual(['wi_owner'])
    expect(ids({ waiting: ['agent', 'labels'] }).sort()).toEqual(['wi_failed', 'wi_labels'])
    expect(ids({ waiting: ['deliver'] })).toEqual(['wi_deliver'])
    expect(ids({ waiting: ['post_mortem'] })).toEqual(['wi_nopm'])
    expect(ids({ waiting: ['none'], states: ['abandoned'] })).toEqual([])
  })

  it('labels: true, false, or null for not reported, by name in the item own version, else the latest', () => {
    expect(ids({ labels: { bug: true } }).sort()).toEqual(['wi_login', 'wi_old', 'wi_owner'])
    expect(ids({ labels: { bug: false, 'user-facing': false } })).toEqual(['wi_skip'])
    expect(ids({ labels: { bug: null, 'user-facing': null }, at: ['1'] }).sort()).toEqual(['wi_failed', 'wi_labels'])
    expect(ids({ labels: { bug: null }, at: ['2'] })).toEqual([])
  })

  it('labels: a renamed label matches by GUID under its new name', () => {
    // wi_old reported ui on 1.0.0; 2.0.0 calls it user-facing.
    expect(ids({ labels: { 'user-facing': true } })).toEqual(['wi_old'])
  })

  it('labels: a name two labels share means the item own; the shown suffixed name the other', () => {
    expect(ids({ labels: { ui: true } }).sort()).toEqual(['wi_login', 'wi_old'])
    expect(ids({ labels: { 'ui (in workflow 2.0.0)': false } })).toEqual(['wi_old'])
  })

  it('labels: an old option input label by its name, and a name only an older version defines', () => {
    expect(ids({ labels: { 'size-small': null }, keys: ['KEE-1'] })).toEqual(['wi_login'])
    expect(ids({ labels: { flaky: null } }).sort()).toEqual(['wi_moved', 'wi_old', 'wi_removed'])
  })

  it('labels: a name no version defines is refused', () => {
    expect(() => find({ labels: { nonsense: true } })).toThrow(/no label "nonsense"/)
  })

  it('every argument narrows the list', () => {
    expect(ids({ text: 'login', at: ['2'], labels: { bug: true }, waiting: ['none'] })).toEqual(['wi_login'])
    expect(ids({ text: 'login', waiting: ['owner'] })).toEqual([])
  })
})

describe('work_item_find: order, limit, note', () => {
  it('without text, the most recent activity first', () => {
    const events = [...seed(), started('wi_a', 'A-1', 'a', { minute: 1 }), started('wi_b', 'A-2', 'b', { minute: 2 }), started('wi_c', 'A-3', 'c', { minute: 3 }), trace('wi_a', 9, { hook: 'UserPromptSubmit', prompt: 'go on' })]
    expect(ids({}, events)).toEqual(['wi_a', 'wi_c', 'wi_b'])
  })

  it('with text: an exact key or id first, then a title with every word, then the rest', () => {
    const events = [
      ...seed(),
      started('wi_a', 'A-1', 'other thing', { description: 'mentions login and A-2', minute: 9 }),
      started('wi_b', 'A-2', 'misc', { description: 'about login', minute: 1 }),
      started('wi_c', 'A-3', 'the login page', { minute: 2 }),
    ]
    expect(ids({ text: 'login' }, events)).toEqual(['wi_c', 'wi_a', 'wi_b'])
    expect(ids({ text: 'a-2' }, events)).toEqual(['wi_b', 'wi_a'])
  })

  it('limit: at most that many, more says how many beyond', () => {
    const result = find({ limit: 3 })
    expect(result.items).toHaveLength(3)
    expect(result.more).toBe(11)
  })

  it('a note when a shown row waits for Owner, who may have answered in chat since', () => {
    expect(find({ waiting: ['owner'] }).note).toMatch(/work_item_status reads it/)
    expect(find({ waiting: ['drillmaster'] }).note).toBeUndefined()
  })

  it('last activity: moves, decisions and traces, but not background records or Drillmaster tool calls', () => {
    const events = [
      ...seed(),
      started('wi_a', 'A-1', 'a', { minute: 1 }),
      trace('wi_a', 2, { tool: 'Bash', input: 'npm test' }),
      trace('wi_a', 3, { tool: 'mcp__plugin_drillmaster_drillmaster__work_item_status' }),
      trace('wi_a', 4, { tool: 'mcp__drillmaster__work_status' }),
      trace('wi_a', 5, { tool: 'workflow_find' }),
      trace('wi_a', 6, { tool: 'mcp__drillmaster__viewer_open' }),
      postMortem('wi_a', 'drillmaster', 7),
      event({ type: 'labels_checked', work_item_id: 'wi_a', stage: 1, step: 1, labels: [], accepted: true, why: 'ok' }, 8),
      event({ type: 'owner_words_judged', judged: [{ question: 'q', last_words: 'w' }] }, 9),
    ]
    expect(find({}, events).items[0]!.last_activity).toBe(at(2))
    expect(find({}, [...events, verdict('wi_a', 1, 1, { stage: 1, step: 2 }, false, 10)]).items[0]!.last_activity).toBe(at(10))
  })
})

describe('workflow_find', () => {
  const state = () => foldState(project())
  const parts = (query: Parameters<typeof findWorkflowParts>[1]) => findWorkflowParts(state(), query).parts
  const refs = (query: Parameters<typeof findWorkflowParts>[1]) => parts(query).map((part) => part.ref)

  it('a rule by ref, with the steps that check it; one no step checks has checked_by []', () => {
    expect(parts({ refs: ['rule pr 1.1'] })).toEqual([
      { kind: 'rule', ref: 'rule pr 1.1', policy: 'policy pr', rule: 'the PR says what it changes', verified_by: 'reading the PR description', checked_by: [{ ref: 'step 2.1', name: 'review the PR', gate: 'drillmaster' }] },
    ])
    expect(parts({ refs: ['rule docs 1.1'] })[0]).toMatchObject({ checked_by: [] })
  })

  it('a step in full: its stage, rules inline, labels its if reads, experiments touching it', () => {
    expect(parts({ refs: ['step 2.1'] })).toEqual([
      {
        kind: 'step',
        ref: 'step 2.1',
        name: 'review the PR',
        stage: { ref: 'stage 2', name: 'Build' },
        instruction: 'Do: review the PR.',
        gate: 'drillmaster',
        skippable: 'owner',
        update: 'minor',
        report: ['what review the PR gave'],
        rules: [{ ref: 'rule pr 1.1', rule: 'the PR says what it changes', verified_by: 'reading the PR description' }],
        labels: [],
        experiments: [
          { id: 1, change: 'add a review step' },
          { id: 2, change: 'shorter reports', affects: 'every step' },
        ],
      },
    ])
    expect(parts({ refs: ['step 1.2'] })[0]).toMatchObject({ if: 'user-facing', labels: ['label user-facing'], experiments: [{ id: 2, change: 'shorter reports', affects: 'every step' }] })
  })

  it('a stage with its steps and the labels its if reads; a step ref without its kind is refused', () => {
    expect(parts({ refs: ['stage 3'] })).toEqual([{ kind: 'stage', ref: 'stage 3', name: 'Ship', purpose: 'it reaches users', if: 'bug', steps: [{ ref: 'step 3.1', name: 'release', gate: 'owner' }], labels: ['label bug'] }])
    expect(() => parts({ refs: ['2.1'] })).toThrow(InvalidReference)
  })

  it('a label with what reads it; one no condition reads has used_by []', () => {
    expect(parts({ refs: ['label bug'] })).toEqual([{ kind: 'label', ref: 'label bug', description: 'it fixes a bug', used_by: ['stage 3'] }])
    expect(parts({ refs: ['label risk'] })[0]).toMatchObject({ used_by: [] })
  })

  it('an old input ref: of a label, and of an option input, its option labels', () => {
    expect(refs({ refs: ['input bug'] })).toEqual(['label bug'])
    expect(refs({ refs: ['input size'] })).toEqual(['label size-small', 'label size-large'])
  })

  it('a policy with its rules inline, each with what checks it', () => {
    expect(parts({ refs: ['policy test'] })).toEqual([
      { kind: 'policy', ref: 'policy test', rules: [{ ref: 'rule test 1.1', rule: 'the tests pass', verified_by: 'running npm test', checked_by: [{ ref: 'step 2.2', name: 'write code', gate: 'self' }] }] },
    ])
  })

  it('a capture by ref and by words', () => {
    expect(parts({ refs: ['capture tests'] })).toEqual([{ kind: 'capture', ref: 'capture tests', command: 'npm test', keep: '|~ `^# (pass|fail) `' }])
    expect(refs({ text: 'npm test' })).toEqual(['rule test 1.1', 'capture tests'])
  })

  it('text: every word in one part, without case, in the workflow order', () => {
    expect(refs({ text: 'LOOK' })).toEqual(['stage 4', 'step 4.1', 'step 5.1'])
    expect(refs({ text: 'readme' })).toEqual(['rule docs 1.1'])
    expect(refs({ text: 'drillmaster' })).toEqual(['step 2.1'])
    // 'ui' is part of 'build', so stage 1's purpose and stage 2's name hold it.
    expect(refs({ text: 'ui' })).toEqual(['stage 1', 'stage 2', 'label user-facing', 'label ui'])
  })

  it('refs in their order, then the parts the words find, each once', () => {
    expect(refs({ refs: ['label bug', 'step 2.1'] })).toEqual(['label bug', 'step 2.1'])
    expect(refs({ refs: ['capture tests'], text: 'npm test' })).toEqual(['capture tests', 'rule test 1.1'])
  })

  it('an earlier version: refs and numbers read in it', () => {
    const result = findWorkflowParts(state(), { refs: ['step 2.1'], version: '1.0.0' })
    expect(result.version).toBe('1.0.0')
    expect(result.parts[0]).toMatchObject({ name: 'write code', experiments: [] })
    expect(() => findWorkflowParts(state(), { refs: ['step 2.1'], version: '7.0.0' })).toThrow(/no workflow version 7\.0\.0; the latest is 2\.0\.0/)
  })

  it('step 0.1 in a version without stages is the built-in step; with stages it is unknown', () => {
    expect(findWorkflowParts(state(), { refs: ['step 0.1'], version: '0.0.0' }).parts[0]).toMatchObject({ kind: 'step', ref: 'step 0.1', name: 'do the work', gate: 'self', rules: [], stage: { ref: 'stage 0', name: 'the work' } })
    expect(findWorkflowParts(state(), { refs: ['stage 0'], version: '0.0.0' }).parts[0]).toMatchObject({ kind: 'stage', ref: 'stage 0', steps: [{ ref: 'step 0.1', name: 'do the work', gate: 'self' }] })
    expect(() => parts({ refs: ['step 0.1'] })).toThrow(InvalidReference)
  })

  it('refuses an unknown ref, a tool ref, and neither refs nor text', () => {
    expect(() => parts({ refs: ['rule pr 9.9'] })).toThrow(/no rule "pr 9\.9"/)
    expect(() => parts({ refs: ['tool work_item_gate'] })).toThrow(/names a Drillmaster tool/)
    expect(() => parts({})).toThrow(/workflow_get/)
    expect(() => parts({ refs: [], text: '  ' })).toThrow(/workflow_get/)
  })
})
