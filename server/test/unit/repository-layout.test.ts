import { execFileSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { compareVersions } from '../../src/core/versions.js'
import { VERSION } from '../../src/version.js'
import { dayOf, eventFolder, FIRST_VERSION_OF_LAYOUT, filesOfWriter, gitBlobId, highestVersion, isStaleInItem, isStaleOnMain, layoutOfPin, versionFile, workflowJson } from '../../src/core/repositoryLayout.js'
import { foldState } from '../../src/core/state.js'

const at = '2026-12-11T10:00:00.000Z'
const event = (fields: Record<string, unknown>) => ({ id: `e_${Math.random().toString(36).slice(2)}`, at, writer: 'w_a', ...fields }) as unknown as DrillmasterEvent
const workflow = (version: unknown, objective = 'ship') => ({ version, objective: { text: objective, measures: [] }, stages: [], policies: [] }) as never

describe('where each event goes in the Drillmaster repository', () => {
  it('puts each kind with no work item in a folder of its own', () => {
    expect(eventFolder(event({ type: 'project_initialized', dir: '/w', workflow: workflow('0.0.0') }))).toBe('workflow')
    expect(eventFolder(event({ type: 'workflow_changed', workflow: workflow('1.0.0'), reason: 'r', retro_id: 'r_1' }))).toBe('workflow')
    for (const type of ['retrospective_ran', 'retrospective_planned', 'plan_decided', 'owner_decided']) expect(eventFolder(event({ type, retro_id: 'r_1' }))).toBe('retrospectives/r_1')
    for (const type of ['owner_asked', 'owner_commented', 'owner_words_judged']) expect(eventFolder(event({ type }))).toBe('owner')
    expect(eventFolder(event({ type: 'session_registered', session_id: 's', source: 'startup' }))).toBe('sessions')
    expect(eventFolder(event({ type: 'complaints_grouped', groups: [] }))).toBe('drillmaster')
    expect(eventFolder(event({ type: 'change_staged' }))).toBe('staged')
  })

  it('puts a trace with no work item under the UTC day it happened', () => {
    expect(eventFolder(event({ type: 'work_trace', work_item_id: null, at: '2026-12-10T23:59:59.000Z' }))).toBe('traces/2026-12-10')
    expect(eventFolder(event({ type: 'work_trace', work_item_id: null, at: '2026-12-11T00:00:01.000Z' }))).toBe('traces/2026-12-11')
    expect(dayOf('2026-12-11T00:30:00.000+01:00')).toBe('2026-12-10')
  })

  it('puts an event with a work item in its item, whatever its kind, traces apart', () => {
    expect(eventFolder(event({ type: 'gate_verdict', work_item_id: 'wi_1' }))).toBe('items/wi_1/events')
    expect(eventFolder(event({ type: 'owner_commented', work_item_id: 'wi_1' }))).toBe('items/wi_1/events')
    expect(eventFolder(event({ type: 'work_trace', work_item_id: 'wi_1' }))).toBe('items/wi_1/traces')
  })
})

describe("a writer's files", () => {
  const started = event({ type: 'project_initialized', dir: '/w', workflow: workflow('0.0.0') })
  const changed = event({ type: 'workflow_changed', workflow: workflow('1.0.0'), reason: 'r' })

  it('adds a version file for each version and names it in the workflow events instead of the workflow', () => {
    const events = [started, changed, event({ type: 'session_registered', session_id: 's', source: 'startup' })]
    const files = filesOfWriter(events, foldState(events), 'shop', 'w_a')
    expect(Object.keys(files.versions)).toEqual(['shop/workflows/0.0.0.json', 'shop/workflows/1.0.0.json'])
    expect(JSON.parse(files.versions['shop/workflows/1.0.0.json']!)).toMatchObject({ version: '1.0.0' })
    const lines = files.project['shop/workflow/w_a.jsonl']!.trim().split('\n').map((line) => JSON.parse(line))
    expect(lines).toEqual([expect.objectContaining({ type: 'project_initialized', workflow_file: 'workflows/0.0.0.json' }), expect.objectContaining({ type: 'workflow_changed', workflow_file: 'workflows/1.0.0.json' })])
    expect(lines.every((line) => !('workflow' in line))).toBe(true)
    expect(Object.keys(files.project).sort()).toEqual(['shop/sessions/w_a.jsonl', 'shop/workflow/w_a.jsonl'])
  })

  it('never rewrites a version file main has, and keeps the workflow of an event that file does not hold', () => {
    const other = event({ type: 'workflow_changed', workflow: workflow('1.0.0', 'something else'), reason: 'r' })
    const onMain = new Map([[versionFile('shop', '1.0.0'), gitBlobId(workflowJson(workflow('1.0.0')))]])
    const files = filesOfWriter([started, other], foldState([started]), 'shop', 'w_a', onMain)
    expect(Object.keys(files.versions)).toEqual(['shop/workflows/0.0.0.json'])
    const [, kept] = files.project['shop/workflow/w_a.jsonl']!.trim().split('\n').map((line) => JSON.parse(line))
    expect(kept).toMatchObject({ workflow: { objective: { text: 'something else' } } })
    expect(kept.workflow_file).toBeUndefined()
  })

  it('names a whole-number version from before semver as its semver', () => {
    expect(versionFile('shop', 3)).toBe('shop/workflows/3.0.0.json')
    expect(highestVersion('shop', ['shop/workflows/9.0.0.json', 'shop/workflows/10.0.0.json', 'shop/workflows/9.1.0.json', 'shop/drillmaster.json'])).toBe('10.0.0')
  })

  it("leaves out other writers' events and empty files, and splits an item's events from its traces", () => {
    const item = event({ type: 'work_item_started', work_item_id: 'wi_1', issue: '#1', workflow_version: '0.0.0' })
    const trace = event({ type: 'work_trace', work_item_id: 'wi_1', session_id: 's', hook: 'Stop', stage: null, step: null })
    const theirs = event({ type: 'session_registered', session_id: 's2', source: 'startup', writer: 'w_b' })
    const events = [started, item, trace, theirs]
    const files = filesOfWriter(events, foldState(events), 'shop', 'w_a')
    expect(Object.keys(files.project)).toEqual(['shop/workflow/w_a.jsonl'])
    expect(Object.keys(files.items[0]!.files).sort()).toEqual(['shop/items/wi_1/events/w_a.jsonl', 'shop/items/wi_1/traces/w_a.jsonl'])
  })

  it('computes the id git gives a file', () => {
    const id = execFileSync('git', ['hash-object', '--stdin'], { input: 'a line\n', encoding: 'utf8' }).trim()
    expect(gitBlobId('a line\n')).toBe(id)
  })
})

describe('what a publish deletes', () => {
  const made = { 'shop/workflow/w_a.jsonl': '', 'shop/owner/w_a.jsonl': '' }
  it("deletes this writer's own old files and layout 1's workflow file, nothing else", () => {
    const stale = isStaleOnMain('shop', 'w_a', made)
    expect(stale('shop/project/w_a.jsonl')).toBe(true)
    expect(stale('shop/workflow.json')).toBe(true)
    expect(stale('shop/workflow/w_a.jsonl')).toBe(false)
    expect(stale('shop/project/w_b.jsonl')).toBe(false)
    expect(stale('shop/items/wi_1/w_a.jsonl')).toBe(false)
    expect(stale('shop/workflows/1.0.0.json')).toBe(false)
    expect(stale('shop/drillmaster.json')).toBe(false)
    expect(stale('other/project/w_a.jsonl')).toBe(false)
  })

  it("deletes this writer's old file in an item's folder, not its artifacts or another writer's", () => {
    const stale = isStaleInItem('shop/items/wi_1', 'w_a', { 'shop/items/wi_1/events/w_a.jsonl': '' })
    expect(stale('shop/items/wi_1/w_a.jsonl')).toBe(true)
    expect(stale('shop/items/wi_1/events/w_a.jsonl')).toBe(false)
    expect(stale('shop/items/wi_1/w_b.jsonl')).toBe(false)
    expect(stale('shop/items/wi_1/artifacts/w_a.jsonl.png')).toBe(false)
    expect(stale('shop/items/wi_2/w_a.jsonl')).toBe(false)
  })

  it('names a first version of the layout that this build is, or follows', () => {
    expect(compareVersions(FIRST_VERSION_OF_LAYOUT, VERSION)).toBeLessThanOrEqual(0)
  })

  it('reads the layout from the pin file, 1 when it names none', () => {
    expect(layoutOfPin(undefined)).toBeUndefined()
    expect(layoutOfPin('{"drillmaster_version":"0.9.0"}')).toBe(1)
    expect(layoutOfPin('{"drillmaster_version":"0.10.0","layout":2}')).toBe(2)
  })
})
