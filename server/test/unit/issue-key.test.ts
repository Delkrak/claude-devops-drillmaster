import { describe, expect, it } from 'vitest'
import { InvalidKey, nameOf, parseKey, parseTitle, sameKey, splitOldIssue, WORK_ITEM_ID_PATTERN } from '../../src/core/issueKey.js'
import { parseNewKey } from '../../src/core/work.js'
import { WORKFLOW_3 } from '../helpers.js'

describe('a work item key (issue #39)', () => {
  it('takes the built-in formats, trimmed, a tracker key in capitals', () => {
    expect(parseKey('KEE-2132')).toBe('KEE-2132')
    expect(parseKey(' kee-12 ')).toBe('KEE-12')
    expect(parseKey('PROJ_X-7')).toBe('PROJ_X-7')
    expect(parseKey('#12')).toBe('#12')
    expect(parseKey('Delkrak/claude-devops-drillmaster#39')).toBe('Delkrak/claude-devops-drillmaster#39')
  })

  it('refuses a title, a URL, #0 and a key with a zero, saying what to do without a ticket', () => {
    for (const text of ['new: CI runner speed switch', 'CI runner speed switch', 'https://linear.app/keeper/issue/KEE-12', '#0', 'KEE-0', 'KEE-012', '12', ''])
      expect(() => parseKey(text), text).toThrow(InvalidKey)
    expect(() => parseKey('new: CI runner speed switch')).toThrow(/create it first, or ask Owner for its key.*Never make a key up/)
    expect(() => parseKey('new: CI runner speed switch')).toThrow(/goes in `title`/)
  })

  it("takes a project's own pattern instead, matched whole, its case kept", () => {
    expect(parseKey('KEE-12', '^KEE-\\d+$')).toBe('KEE-12')
    expect(parseKey('KEE-12', 'KEE-\\d+')).toBe('KEE-12')
    expect(() => parseKey('#12', 'KEE-\\d+')).toThrow(/matching this project's pattern `KEE-\\d\+`/)
    expect(() => parseKey('kee-12', 'KEE-\\d+')).toThrow(InvalidKey)
    expect(() => parseKey('XKEE-12', 'KEE-\\d+')).toThrow(InvalidKey)
  })

  it("checks a new key against the pattern of the project's latest workflow version", () => {
    const workflowWith = (key_pattern?: string) => ({ ...WORKFLOW_3, ...(key_pattern ? { key_pattern } : {}) })
    const state = (latest: ReturnType<typeof workflowWith>) => ({ workflow: latest }) as Parameters<typeof parseNewKey>[0]
    expect(parseNewKey(state(workflowWith()), ' kee-12 ')).toBe('KEE-12')
    expect(parseNewKey(state(workflowWith('ops-\\d+')), ' ops-7 ')).toBe('ops-7')
    expect(() => parseNewKey(state(workflowWith('ops-\\d+')), 'KEE-12')).toThrow(/matching this project's pattern `ops-\\d\+`/)
  })

  it('compares keys trimmed and without case, never checking the format', () => {
    expect(sameKey('KEE-12', ' kee-12')).toBe(true)
    expect(sameKey('#118', '#118')).toBe(true)
    expect(sameKey('#12', 'owner/repo#12')).toBe(false)
    expect(sameKey('new: thing', 'new: thing')).toBe(true)
  })
})

describe('a work item title', () => {
  it('is one trimmed line of at most 80 characters', () => {
    expect(parseTitle('  CI runner speed switch ', 'KEE-2132')).toBe('CI runner speed switch')
    expect(() => parseTitle('', 'KEE-1')).toThrow(/needs a title/)
    expect(() => parseTitle('a\nb', 'KEE-1')).toThrow(/one line/)
    expect(() => parseTitle('x'.repeat(81), 'KEE-1')).toThrow(/at most 80/)
  })

  it('is not a key, and does not start with its own key', () => {
    expect(() => parseTitle('KEE-2132', 'KEE-2132')).toThrow(/goes in `key`/)
    expect(() => parseTitle('#5', 'KEE-2132')).toThrow(/goes in `key`/)
    expect(() => parseTitle('KEE-2132 CI runner', 'KEE-2132')).toThrow(/starts with the key/)
    expect(() => parseTitle('kee-2132: CI runner', 'KEE-2132')).toThrow(/starts with the key/)
    expect(parseTitle('KEE-21320 is not it', 'KEE-2132')).toBe('KEE-21320 is not it')
    expect(parseTitle('UTF-8 handling', 'KEE-2132')).toBe('UTF-8 handling')
  })

  it("never matches the hook's work item pattern", () => {
    expect(() => parseTitle('see work_item_id: wi_1', 'KEE-1')).toThrow(/work_item_id/)
    expect(() => parseTitle('see work_item_id : wi_1', 'KEE-1')).toThrow(/work_item_id/)
    expect(WORK_ITEM_ID_PATTERN.test(JSON.stringify('{"work_item_id":"wi_1"}'))).toBe(true)
  })
})

describe('the name of a work item', () => {
  it('reads KEY: title, the key alone or the title alone', () => {
    expect(nameOf({ key: 'KEE-12', title: 'CI runner speed switch' })).toBe('KEE-12: CI runner speed switch')
    expect(nameOf({ key: 'KEE-53', title: '' })).toBe('KEE-53')
    expect(nameOf({ key: null, title: 'new: Ctrl+A selects all' })).toBe('new: Ctrl+A selects all')
  })

  it('splits the issue of an item started before keys', () => {
    expect(splitOldIssue('KEE-53')).toEqual({ key: 'KEE-53', title: '' })
    expect(splitOldIssue('#118')).toEqual({ key: '#118', title: '' })
    expect(splitOldIssue('#1 CSV export')).toEqual({ key: '#1', title: 'CSV export' })
    expect(splitOldIssue('#2: JSON export')).toEqual({ key: '#2', title: 'JSON export' })
    expect(splitOldIssue('KEE-53: fix login')).toEqual({ key: 'KEE-53', title: 'fix login' })
    expect(splitOldIssue('new: Ctrl+A selects all')).toEqual({ key: null, title: 'new: Ctrl+A selects all' })
    expect(splitOldIssue('UTF-8 handling')).toEqual({ key: null, title: 'UTF-8 handling' })
    expect(splitOldIssue('kee-53')).toEqual({ key: null, title: 'kee-53' })
  })
})
