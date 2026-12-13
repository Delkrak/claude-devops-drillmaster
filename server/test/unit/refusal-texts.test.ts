import { describe, expect, it } from 'vitest'
import { WORK_ITEM_ID_PATTERN, withoutWorkItemId } from '../../src/core/issueKey.js'
import { takenUpWorkItemId } from '../../src/core/hooks.js'
import { literalsOf, sourceFiles } from '../sourceLiterals.js'

// The hook binds a session to the work item a take-up result names, `work_item_id: wi_...`
// (hooks.ts). A refusal the hook can't see is an error must never look like such a result (issue #39).

describe("the hook's work item pattern, in the source", () => {
  it('is in no text but the results of a start and a resume, which name the work item they took up', () => {
    const found = sourceFiles().flatMap((file) => literalsOf(file).flatMap(({ text }) => (WORK_ITEM_ID_PATTERN.test(text) ? [`${file}: ${text}`] : [])))
    expect(found).toEqual(['core/render.ts: work_item_id: ', 'core/render.ts: work_item_id: '])
  })
})

describe('a refusal that quotes what Agent gave', () => {
  it("is kept out of the hook's pattern, in text and as JSON, and reads the same otherwise", () => {
    for (const quoted of ['"work_item_id: wi_1" is not a key.', 'There is no work item work_item_id : wi_1.', 'work_item_id:wi_1 and work_item_id: wi_2']) {
      const refusal = withoutWorkItemId(quoted)
      expect(refusal).not.toMatch(WORK_ITEM_ID_PATTERN)
      expect(JSON.stringify({ content: [{ type: 'text', text: refusal }] })).not.toMatch(WORK_ITEM_ID_PATTERN)
    }
    expect(withoutWorkItemId('"work_item_id: wi_1" is not a key.')).toBe('"work item id: wi_1" is not a key.')
    expect(withoutWorkItemId('No open work item has key KEE-9.')).toBe('No open work item has key KEE-9.')
  })

  it('binds no session when the hook gets it as plain text', () => {
    const refusal = withoutWorkItemId('"work_item_id: wi_kee12" is not a key.')
    expect(takenUpWorkItemId({ hook_event_name: 'PostToolUse', session_id: 's1', tool_name: 'mcp__drillmaster__work_item_start', tool_input: {}, tool_response: refusal })).toBeUndefined()
    expect(takenUpWorkItemId({ hook_event_name: 'PostToolUse', session_id: 's1', tool_name: 'mcp__drillmaster__work_item_start', tool_input: {}, tool_response: '"work_item_id: wi_kee12" is not a key.' })).toBe('wi_kee12')
  })
})
