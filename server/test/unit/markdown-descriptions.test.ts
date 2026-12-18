import { describe, expect, it } from 'vitest'
import { TOOLS } from '../../src/app.js'
import { WORKFLOW_OP_REFERENCE } from '../../src/core/retro.js'

// Every Drillmaster text field Agent writes is markdown, and every description says so (issue #32).

/** The fields Agent writes as prose: tool, then the path to the property in its input schema. */
const PROSE: [string, string][] = [
  ['work_item_start', 'description'],
  ['work_item_update', 'patch.description'],
  ['work_item_update', 'why'],
  ['work_item_skip', 'why'],
  ['work_item_report', 'text'],
  ['work_item_report', 'why'],
  ['work_item_gate', 'text'],
  ['work_item_gate', 'self_check_report.items.evidence'],
  ['work_item_deliver', 'post_mortem.keep.items.text'],
  ['work_item_deliver', 'post_mortem.change.items.text'],
  ['workflow_retrospective', 'analysis'],
  ['workflow_retrospective', 'proposals.items.text'],
  ['workflow_stage', 'text'],
  ['workflow_setup', 'objective'],
  ['workflow_setup', 'define_measures.items.definition'],
  ['workflow_stage', 'change'],
  ['workflow_stage', 'purpose'],
  ['workflow_stage', 'patch.change'],
  ['workflow_stage', 'patch.purpose'],
]

/** Fields that are literal: names, references, values, paths. Their descriptions never say markdown. */
const LITERAL: [string, string][] = [
  ['workflow_get', 'stage'],
  ['workflow_get', 'version'],
  ['work_item_start', 'key'],
  ['work_item_start', 'title'],
  ['work_item_start', 'labels'],
  ['work_item_start', 'target_stage'],
  ['work_item_resume', 'key'],
  ['work_item_resume', 'work_item_id'],
  ['work_item_resume', 'target_stage'],
  ['work_item_update', 'patch.key'],
  ['work_item_update', 'patch.title'],
  ['work_item_skip', 'step'],
  ['work_item_skip', 'labels'],
  ['work_item_report', 'step'],
  ['work_item_report', 'artifacts'],
  ['work_item_gate', 'step'],
  ['work_item_gate', 'self_check_report.items.rule'],
  ['work_item_gate', 'labels'],
  ['work_item_gate', 'artifacts'],
  ['work_item_deliver', 'post_mortem.keep.items.refs'],
  ['workflow_setup', 'define_measures.items.name'],
  ['workflow_setup', 'define_measures.items.short'],
  ['workflow_setup', 'drillmaster_repository'],
  ['workflow_setup', 'folder'],
  ['work_item_status', 'stage'],
  ['work_item_status', 'step'],
  ['work_item_status', 'key'],
  ['work_item_status', 'work_item_id'],
  ['work_item_find', 'text'],
  ['work_item_find', 'keys'],
  ['work_item_find', 'states'],
  ['work_item_find', 'at'],
  ['work_item_find', 'waiting'],
  ['work_item_find', 'labels'],
  ['work_item_find', 'limit'],
  ['workflow_find', 'refs'],
  ['workflow_find', 'text'],
  ['workflow_find', 'version'],
  // query_logs takes no text Agent writes: its words are search words (issue #74).
  ['query_logs', 'text'],
  ['query_logs', 'steps'],
  ['query_logs', 'rules'],
  ['query_logs', 'retro'],
]

type Schema = { description?: string; properties?: Record<string, Schema>; items?: Schema }

function propertyAt(tool: string, path: string): Schema {
  const definition = TOOLS.find((candidate) => candidate.name === tool)
  if (!definition) throw new Error(`no tool ${tool}`)
  let schema = definition.inputSchema as Schema
  for (const part of path.split('.')) {
    const next = part === 'items' ? schema.items : schema.properties?.[part]
    if (!next) throw new Error(`no ${path} in ${tool}`)
    schema = next
  }
  return schema
}

describe('Every description says which fields are markdown', () => {
  it.each(PROSE)("%s's %s says it is markdown", (tool, path) => {
    expect(propertyAt(tool, path).description ?? '').toMatch(/\bMarkdown\b/)
  })

  it.each(LITERAL)("%s's %s does not say markdown", (tool, path) => {
    expect(propertyAt(tool, path).description ?? '').not.toMatch(/markdown/i)
  })

  it.each([...new Set(PROSE.map(([tool]) => tool))])('%s says its text fields are markdown', (tool) => {
    expect(TOOLS.find((candidate) => candidate.name === tool)!.description).toMatch(/Text fields are markdown/)
  })

  it('the workflow operations say which of their fields are markdown', () => {
    expect(WORKFLOW_OP_REFERENCE).toMatch(/markdown: instruction, purpose, rule, text, verified_by, definition/)
  })
})
