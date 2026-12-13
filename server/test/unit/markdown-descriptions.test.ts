import { describe, expect, it } from 'vitest'
import { TOOLS } from '../../src/app.js'
import { WORKFLOW_OP_REFERENCE } from '../../src/core/retro.js'

// Every Drillmaster text field Agent writes is markdown, and every description says so (issue #32).

/** The fields Agent writes as prose: tool, then the path to the property in its input schema. */
const PROSE: [string, string][] = [
  ['work_start', 'description'],
  ['work_start', 'inputs.items.explanation'],
  ['work_skip', 'why'],
  ['work_input', 'why'],
  ['work_report', 'text'],
  ['work_report', 'chosen'],
  ['work_report', 'why'],
  ['work_report', 'asked'],
  ['work_report', 'answer'],
  ['work_gate', 'text'],
  ['work_gate', 'self_check.items.evidence'],
  ['work_gate', 'inputs.items.explanation'],
  ['work_deliver', 'summary'],
  ['work_post_mortem', 'keep.items.text'],
  ['work_post_mortem', 'change.items.text'],
  ['work_post_mortem', 'experiment_reflections.items.text'],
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
  ['work_start', 'issue'],
  ['work_resume', 'issue'],
  ['work_skip', 'step'],
  ['work_input', 'name'],
  ['work_input', 'value'],
  ['work_report', 'step'],
  ['work_report', 'by'],
  ['work_gate', 'step'],
  ['work_gate', 'self_check.items.rule'],
  ['work_deliver', 'pr'],
  ['work_post_mortem', 'keep.items.refs'],
  ['workflow_setup', 'define_measures.items.name'],
  ['workflow_setup', 'define_measures.items.short'],
  ['workflow_setup', 'drillmaster_repository'],
  ['workflow_setup', 'folder'],
  ['work_status', 'stage'],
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
