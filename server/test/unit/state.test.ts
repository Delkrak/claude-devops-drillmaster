import { describe, expect, it } from 'vitest'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { foldState, labelNameOf, namedLabelsOf, viewWorkflow } from '../../src/core/state.js'
import { workflowZero } from '../../src/core/workflow.js'
import { OBJECTIVE, WORKFLOW_2 } from '../helpers.js'

const W0 = workflowZero(OBJECTIVE as never)
const EVENTS: DrillmasterEvent[] = [
  { id: 'ev_1', at: '2026-11-09T10:00:00Z', type: 'project_initialized', dir: '/p', workflow: W0 },
  { id: 'ev_2', at: '2026-11-09T11:00:00Z', type: 'workflow_changed', workflow: { ...W0, version: '1.0.0' }, reason: 'retro 1' },
  { id: 'ev_3', at: '2026-11-09T12:00:00Z', type: 'workflow_changed', workflow: WORKFLOW_2, reason: 'retro 2' },
]

describe('folding events', () => {
  it('knows nothing before the project is initialized', () => {
    expect(foldState([])).toEqual({
      initialized: false,
      retros: {},
      latestRetroId: null,
      versions: [],
      sessions: {},
      workItems: {},
      ownerAsked: {},
      agentFilledIn: {},
      ownerComments: {},
      ownerWordsJudged: {},
      ownerWordsUndecided: {},
      traceCount: 0,
      eventCount: 0,
      staged: null,
      stagingWordsSince: null,
      stagingWordsUsed: {},
      stageAsk: null,
      latestStagingEvent: null,
      ignoredStaging: [],
      handIns: 0,
      openRetroId: null,
      goThrough: {},
      goThroughVersions: [],
    })
  })

  it('keeps every workflow version and the latest as current', () => {
    const state = foldState(EVENTS)
    expect(state.initialized).toBe(true)
    expect(state.workflow).toEqual(WORKFLOW_2)
    expect(state.versions.map((v) => v.version)).toEqual(['0.0.0', '1.0.0', '2.0.0'])
  })
})

describe('workflow_get views', () => {
  const state = foldState(EVENTS)

  it('gives an overview by default', () => {
    expect(viewWorkflow(state, {})).toEqual({
      kind: 'overview',
      version: '2.0.0',
      objective: WORKFLOW_2.objective,
      stages: [{ n: 1, name: 'build', purpose: 'the change works and is described', steps: 2 }],
      labels: [],
      tool_captures: [],
      experiments: WORKFLOW_2.experiments,
    })
  })

  it("gives the project's own key pattern in the overview, when it has one (issue #39)", () => {
    const withPattern = foldState([...EVENTS, { id: 'k', at: '2026-12-13T00:00:00Z', type: 'workflow_changed', workflow: { ...WORKFLOW_2, version: '2.0.1', key_pattern: 'KEE-\\d+' }, reason: 'keys' } as DrillmasterEvent])
    expect(viewWorkflow(withPattern, {})).toMatchObject({ kind: 'overview', key_pattern: 'KEE-\\d+' })
    expect(viewWorkflow(withPattern, { version: '2.0.0' })).not.toHaveProperty('key_pattern')
  })

  it('gives a work stage with its rules in full', () => {
    const view = viewWorkflow(state, { stage: 1 })
    expect(view).toMatchObject({ kind: 'stage', stage: { n: 1, name: 'build' } })
    if (view.kind !== 'stage') throw new Error()
    expect(view.steps[1]).toEqual({
      n: '1.2',
      name: 'say what the pull request changes',
      instruction: 'Write the PR description.',
      gate: 'owner',
      rules: [{ ref: 'pr 1.1', rule: 'the PR says what it changes', verified_by: 'reading the PR description' }],
      report: ['what the PR changes'],
    })
  })

  it('reads back an earlier version', () => {
    expect(viewWorkflow(state, { version: '0.0.0', full: true })).toEqual({ kind: 'full', workflow: W0 })
  })

  it('explains what is missing', () => {
    expect(() => viewWorkflow(foldState([]), {})).toThrow(/no workflow yet/)
    expect(() => viewWorkflow(state, { stage: 2 })).toThrow(/work stages are 1-1/)
    expect(() => viewWorkflow(state, { version: '0.0.0', stage: 1 })).toThrow(/no work stages yet/)
    expect(() => viewWorkflow(state, { version: '7.0.0' })).toThrow(/no workflow version 7.0.0/)
  })
})

describe("Agent's question that waits for Owner", () => {
  const at = '2026-11-09T10:00:00Z'
  const init = { id: 'i', at, type: 'project_initialized', dir: '/p', workflow: { version: '1.0.0', objective: { text: 'o', measures: [] }, stages: [], policies: [], labels: [], tool_captures: [], measures: [], experiments: [] } } as any
  const asked = { id: 'q', at, type: 'stage_asked', staging: { action: 'add', change: 'lint', purpose: 'p', ops: [], open_items: 'redo' }, key: 'add-1', ask: 'Do you want to change the Drillmaster workflow: lint?', on_version: '1.0.0' } as any
  const staged = { id: 's', at, type: 'change_staged', base: null, edit: 'add', change: 'other', purpose: 'p', ops: [], open_items: 'redo', on_version: '1.0.0' } as any
  const handedIn = { id: 'h', at, type: 'stage_handed_in', base: 's', hand_in: 1, review: 'fine', experiment: { measure: 'm', purpose: 'p' } } as any
  const decided = { id: 'd', at, type: 'stage_decided', base: 'h', hand_in: 1, approved: false, by: 'owner', via: 'chat', quote: 'no' } as any
  const askAfter = { ...asked, id: 'q2' }

  it('waits until a staged edit, a rebase, a drop, a no or a workflow change ends it', () => {
    expect(foldState([init, asked]).stageAsk).toMatchObject({ event: 'q', key: 'add-1' })
    expect(foldState([init, asked, staged]).stageAsk).toBeNull()
    expect(foldState([init, asked, { id: 'n', at, type: 'stage_ask_answered', ask: 'q', quote: 'no' } as any]).stageAsk).toBeNull()
    expect(foldState([init, asked, { id: 'w', at, type: 'workflow_changed', workflow: { ...init.workflow, version: '1.1.0' }, reason: 'r' } as any]).stageAsk).toBeNull()
    expect(foldState([init, staged, askAfter, { id: 'x', at, type: 'stage_dropped', base: 's', quote: 'drop it' } as any]).stageAsk).toBeNull()
    expect(foldState([init, staged, askAfter, { id: 'r', at, type: 'stage_rebased', base: 's', version: '1.0.0' } as any]).stageAsk).toBeNull()
  })

  it('keeps waiting through a hand-in and Owner deciding it, and is not a staging event', () => {
    const state = foldState([init, staged, askAfter, { ...handedIn }, decided])
    expect(state.stageAsk).toMatchObject({ event: 'q2' })
    expect(state.latestStagingEvent).toBe('d')
  })
})


describe('a work item key and title (issue #39)', () => {
  const started = (id: string, at: string, fields: Record<string, unknown>): DrillmasterEvent =>
    ({ id: `ev_${id}`, at, type: 'work_item_started', work_item_id: id, workflow_version: '2.0.0', token_hash: 'h', stage: 1, step: 1, ...fields }) as DrillmasterEvent

  it('folds a key and title given at start, and splits the issue of an older item', () => {
    const state = foldState([
      ...EVENTS,
      started('wi_new', '2026-11-10T10:00:00Z', { issue: 'KEE-2132: CI runner speed switch', key: 'KEE-2132', title: 'CI runner speed switch' }),
      started('wi_key', '2026-11-10T10:01:00Z', { issue: 'KEE-53' }),
      started('wi_both', '2026-11-10T10:02:00Z', { issue: '#1 CSV export' }),
      started('wi_title', '2026-11-10T10:03:00Z', { issue: 'new: Ctrl+A selects all' }),
    ])
    const named = (id: string) => ({ key: state.workItems[id]!.key, title: state.workItems[id]!.title, issue: state.workItems[id]!.issue })
    expect(named('wi_new')).toEqual({ key: 'KEE-2132', title: 'CI runner speed switch', issue: 'KEE-2132: CI runner speed switch' })
    expect(named('wi_key')).toEqual({ key: 'KEE-53', title: '', issue: 'KEE-53' })
    expect(named('wi_both')).toEqual({ key: '#1', title: 'CSV export', issue: '#1: CSV export' })
    expect(named('wi_title')).toEqual({ key: null, title: 'new: Ctrl+A selects all', issue: 'new: Ctrl+A selects all' })
  })

  it('folds an edit of the key, title and description', () => {
    const state = foldState([
      ...EVENTS,
      started('wi_title', '2026-11-10T10:03:00Z', { issue: 'new: Ctrl+A selects all' }),
      {
        id: 'ev_edit',
        at: '2026-11-10T10:04:00Z',
        type: 'work_item_edited',
        work_item_id: 'wi_title',
        changes: { key: { from: null, to: 'KEE-2140' }, title: { from: 'new: Ctrl+A selects all', to: 'Ctrl+A selects all' }, description: { from: '', to: 'In the list view.' } },
        why: 'the ticket exists now',
      },
    ])
    const item = state.workItems.wi_title!
    expect([item.key, item.title, item.issue, item.description]).toEqual(['KEE-2140', 'Ctrl+A selects all', 'KEE-2140: Ctrl+A selects all', 'In the list view.'])
  })

  it('still folds work_item_updated as a move to a newer workflow version', () => {
    const state = foldState([
      ...EVENTS,
      started('wi_key', '2026-11-10T10:01:00Z', { issue: 'KEE-53', workflow_version: '1.0.0' }),
      { id: 'ev_up', at: '2026-11-10T10:05:00Z', type: 'work_item_updated', work_item_id: 'wi_key', from_version: '1.0.0', to_version: '2.0.0', kept: [], resumes_at: { stage: 1, step: 1 }, done: false },
    ])
    expect(state.workItems.wi_key!.workflow_version).toBe('2.0.0')
    expect(state.workItems.wi_key!.key).toBe('KEE-53')
  })
})

describe("a work item's labels by name (issue #39)", () => {
  const v1 = { ...W0, version: '1.0.0', labels: [{ guid: 'guid-bug', name: 'bug', description: 'Something is wrong.' }] }
  // bug renamed defect, and its name given to a new label.
  const v2 = {
    ...W0,
    version: '2.0.0',
    labels: [
      { guid: 'guid-bug', name: 'defect', description: 'Something is wrong.' },
      { guid: 'guid-bug-2', name: 'bug', description: 'It is in the bug tracker.' },
    ],
  }
  const state = { versions: [v1, v2], workflow: v2 }
  const item = (version: string) => ({
    workflow_version: version,
    labels: { 'guid-bug': { name: 'bug', value: true }, 'guid-bug-2': { name: 'bug', value: false }, 'guid-gone': { name: 'ui', value: true } },
  })

  it("reads a label's name in the item's version, else the latest, else as it was reported", () => {
    expect(labelNameOf(state, item('2.0.0'), 'guid-bug')).toBe('defect')
    expect(labelNameOf(state, item('1.0.0'), 'guid-bug')).toBe('bug')
    expect(labelNameOf(state, item('1.0.0'), 'guid-bug-2')).toBe('bug')
    expect(labelNameOf(state, item('1.0.0'), 'guid-gone')).toBe('ui')
    expect(labelNameOf(state, undefined, 'guid-gone', 'ui')).toBe('ui')
  })

  it('keeps two labels apart that come to one name, the item version keeping it', () => {
    expect(namedLabelsOf(state, item('2.0.0'))).toEqual([
      { guid: 'guid-bug', name: 'defect', value: true },
      { guid: 'guid-bug-2', name: 'bug', value: false },
      { guid: 'guid-gone', name: 'ui', value: true },
    ])
    expect(namedLabelsOf(state, item('1.0.0'))).toEqual([
      { guid: 'guid-bug', name: 'bug', value: true },
      { guid: 'guid-bug-2', name: 'bug (in workflow 2.0.0)', value: false },
      { guid: 'guid-gone', name: 'ui', value: true },
    ])
  })
})

describe('labels made from inputs across versions (review of round 17, phases 2 and 3)', () => {
  const kind = { guid: 'guid-kind', name: 'kind', options: [{ value: 'bug', description: 'wrong' }, { value: 'feature', description: 'new' }], set_at: 'start', by: 'owner', instruction: 'Bug or feature?' }
  const bugInput = { guid: 'guid-bug', name: 'bug', options: [{ value: 'yes', description: 'it is' }, { value: 'no', description: 'it is not' }], set_at: 'start', by: 'agent', instruction: 'Is it a bug?' }
  const history = (): DrillmasterEvent[] => [
    { id: 'ev_1', at: '2026-11-09T10:00:00Z', type: 'project_initialized', dir: '/p', workflow: { ...WORKFLOW_2, version: '1.0.0', labels: undefined, inputs: [kind] } as never },
    { id: 'ev_2', at: '2026-11-09T11:00:00Z', type: 'workflow_changed', workflow: { ...WORKFLOW_2, version: '1.1.0', labels: undefined, inputs: [kind, bugInput] } as never, reason: 'a yes/no input bug' },
  ]

  it("gives an option's label a new name when a later input takes its earlier name", () => {
    const names = foldState(history()).workflow!.labels.map((label) => label.name)
    expect(names).toEqual(['kind-bug', 'feature', 'bug'])
    expect(new Set(names).size).toBe(names.length)
  })

  it('shows the labels in the overview without where they came from, as the workflow is read elsewhere', () => {
    const overview = viewWorkflow(foldState(history()), {}) as { labels: object[] }
    expect(overview.labels.length).toBe(3)
    for (const label of overview.labels) expect(label).not.toHaveProperty('from_input')
  })
})
