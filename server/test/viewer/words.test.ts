import { describe, expect, it } from 'vitest'
import type { ItemLabelRecord, WorkItemsEntry } from '../../viewer/src/types.js'
import { editWords } from '../../viewer/src/views/changeWords.js'
import { hashCondition, hashLabelList, labelRecordWords, labelValueWords, labelsTip, readsLabelsTip } from '../../viewer/src/views/labelWords.js'
import { BUILT_IN_KEYS, findWorkItem, keyPatternMark, soughtOf } from '../../viewer/src/views/keys.js'

// The viewer's words for keys, labels and key pattern edits (issue #39).

const entry = (work_item_id: string, key: string | null, status: WorkItemsEntry['status'] = 'active') => ({ work_item_id, key, status })

describe('the find box', () => {
  // Latest first, as the server lists them.
  const items = [entry('wi_9', 'KEE-12', 'delivered'), entry('wi_8', 'owner/repo#3'), entry('wi_7', '#2'), entry('wi_6', null), entry('wi_5', 'KEE-12'), entry('wi_4', 'KEE-12', 'delivered')]

  it('finds a work item by its key, trimmed and without case', () => {
    expect(findWorkItem(items, '#2')?.work_item_id).toBe('wi_7')
    expect(findWorkItem(items, ' owner/repo#3 ')?.work_item_id).toBe('wi_8')
    expect(findWorkItem(items, 'OWNER/REPO#3')?.work_item_id).toBe('wi_8')
  })

  it('reads a bare number as a GitHub key', () => {
    expect(soughtOf(' 2 ')).toBe('#2')
    expect(findWorkItem(items, '2')?.work_item_id).toBe('wi_7')
  })

  it('finds a work item by its id, also one without a key', () => {
    expect(findWorkItem(items, 'wi_6')?.work_item_id).toBe('wi_6')
    expect(findWorkItem(items, ' wi_9 ')?.work_item_id).toBe('wi_9')
  })

  it('takes the open item of a key several items hold, the latest when none is open', () => {
    expect(findWorkItem(items, 'kee-12')?.work_item_id).toBe('wi_5')
    expect(findWorkItem([entry('wi_2', 'KEE-1', 'delivered'), entry('wi_1', 'KEE-1', 'delivered')], 'KEE-1')?.work_item_id).toBe('wi_2')
  })

  it('finds nothing for a key or id no item has, or for nothing typed', () => {
    expect(findWorkItem(items, '99')).toBeNull()
    expect(findWorkItem(items, 'wi_1')).toBeNull()
    expect(findWorkItem(items, '   ')).toBeNull()
    expect(soughtOf('  ')).toBeNull()
  })
})

describe('the key pattern', () => {
  it('names the built-in key formats when the project has no pattern of its own', () => {
    expect(BUILT_IN_KEYS).toBe('a tracker key such as KEE-12, or a GitHub issue: #12 or owner/repo#12')
  })

  it('marks how a staged change makes it', () => {
    expect(keyPatternMark('KEE-\\d+', 'KEE-\\d+')).toBeNull()
    expect(keyPatternMark(null, null)).toBeNull()
    expect(keyPatternMark(null, 'KEE-\\d+')).toBe('new')
    expect(keyPatternMark('KEE-\\d+', 'ABC-\\d+')).toBe('changed')
    expect(keyPatternMark('KEE-\\d+', null)).toBe('removed')
  })
})

describe("a work item's labels", () => {
  it('says reported values as true or false, and a missing one as not reported', () => {
    expect([true, false, null].map(labelValueWords)).toEqual(['true', 'false', 'not reported'])
  })

  it('says which labels tell whether a step applies, and what each means', () => {
    expect(readsLabelsTip([{ name: 'ui', description: 'The change shows in the UI.' }])).toBe('Whether it applies reads the label #ui (The change shows in the UI.)')
    expect(readsLabelsTip([{ name: 'ui', description: '' }, { name: 'build', description: 'It changes the build.' }, { name: 'docs', description: 'Users read about it.' }])).toBe(
      'Whether it applies reads the labels #ui, #build (It changes the build.) and #docs (Users read about it.)',
    )
  })

  it('tags each label in a condition with #, also one the server wrote in words', () => {
    expect(hashCondition('feature or user visible', [{ name: 'feature' }, { name: 'user_visible' }])).toBe('#feature or #user_visible')
    expect(hashCondition('not user visible and visible', [{ name: 'visible' }, { name: 'user_visible' }])).toBe('not #user_visible and #visible')
    expect(hashCondition('not bug and docs')).toBe('not #bug and #docs')
    expect(hashLabelList('small, docs')).toBe('#small, #docs')
    expect(hashLabelList(null)).toBeNull()
  })

  it('explains a label by its description', () => {
    expect(labelsTip({ name: 'ui', description: 'The change shows in the UI.', value: null })).toBe('#ui: not reported. The change shows in the UI.')
    expect(labelsTip({ name: 'ui', description: '', value: true })).toBe('#ui: true')
  })

  const checked = (fields: Partial<Extract<ItemLabelRecord, { type: 'labels_checked' }>>): ItemLabelRecord => ({
    type: 'labels_checked',
    at: '2026-12-01T10:00:00.000Z',
    at_start: false,
    step: '1.2',
    labels: [
      { name: 'ui', value: true },
      { name: 'build', value: false },
    ],
    accepted: true,
    why: '',
    error: null,
    ...fields,
  })

  it("says what Drillmaster's label check found, and where", () => {
    expect(labelRecordWords(checked({}))).toEqual({ head: 'Drillmaster agreed · at 1.2', labels: '#ui true, #build false', text: null, refused: false })
    expect(labelRecordWords(checked({ accepted: false, why: 'Nothing in the UI changes.' }))).toEqual({ head: 'Drillmaster disagreed · at 1.2', labels: '#ui true, #build false', text: 'Nothing in the UI changes.', refused: true })
    expect(labelRecordWords(checked({ at_start: true, accepted: false, why: 'timed out', error: 'timed out' }))).toEqual({ head: 'label check failed · at start', labels: '#ui true, #build false', text: 'timed out', refused: true })
    expect(labelRecordWords(checked({ step: null })).head).toBe('Drillmaster agreed · after the gates')
  })

  it('says which labels a refused call had not reported, and what needs them', () => {
    const needed: ItemLabelRecord = { type: 'labels_needed', at: '2026-12-01T10:00:00.000Z', at_start: false, step: '1.2', labels: [{ name: 'docs' }, { name: 'ui' }], needed_by: { kind: 'step', name: 'Owner approves' } }
    expect(labelRecordWords(needed)).toEqual({ head: 'refused: labels not reported · at 1.2', labels: '#docs, #ui', text: 'Step "Owner approves" needs them to tell whether it applies.', refused: true })
    expect(labelRecordWords({ ...needed, at_start: true, labels: [{ name: 'ui' }], needed_by: { kind: 'stage', name: 'review' } })).toEqual({
      head: 'start refused: label not reported · at start',
      labels: '#ui',
      text: 'Stage "review" needs it to tell whether it applies.',
      refused: true,
    })
  })
})

describe("a workflow change's edits", () => {
  it('names a step or rule by its ref, and what it was', () => {
    expect(editWords({ what: 'changed', kind: 'step', ref: 'step 3.1', name: 'reproduce the bug', was: 'step 2.1' })).toEqual({ what: 'changed', ref: 'step 3.1 (was 2.1)', name: 'reproduce the bug', code: false })
    expect(editWords({ what: 'new', kind: 'rule', ref: 'rule test 1.2', name: 'Every fix has a test.', was: null })).toEqual({ what: 'new', ref: 'rule test 1.2', name: 'Every fix has a test.', code: false })
  })

  it('shows the key pattern as code, and the pattern it replaced', () => {
    expect(editWords({ what: 'new', kind: 'key_pattern', ref: 'key pattern', name: 'KEE-\\d+', was: null })).toEqual({ what: 'new', ref: 'key pattern', name: 'KEE-\\d+', code: true })
    expect(editWords({ what: 'changed', kind: 'key_pattern', ref: 'key pattern', name: 'ABC-\\d+', was: 'KEE-\\d+' })).toEqual({ what: 'changed', ref: 'key pattern (was KEE-\\d+)', name: 'ABC-\\d+', code: true })
    expect(editWords({ what: 'removed', kind: 'key_pattern', ref: 'key pattern', name: 'KEE-\\d+', was: null })).toEqual({ what: 'removed', ref: 'key pattern', name: 'KEE-\\d+', code: true })
  })
})
