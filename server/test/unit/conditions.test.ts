import { describe, expect, it } from 'vitest'
import { conditionInWords, describeLabelsOf, evaluateCondition, InvalidCondition, parseCondition } from '../../src/core/conditions.js'
import { labelConditionOf, labelsOfInputs, optionLabelGuid } from '../../src/core/labels.js'
import { migrateWorkflow, WorkflowDocument } from '../../src/core/workflow.js'
import { WORKFLOW_3 } from '../helpers.js'

const evaluate = (text: string, labels: Record<string, boolean | undefined>) => evaluateCondition(parseCondition(text), labels)

describe('the if of a stage or step', () => {
  it('says a condition in plain words, with brackets where parts join the other way', () => {
    const words = (text: string) => conditionInWords(parseCondition(text))
    expect(words('feature or user_visible')).toBe('feature or user visible')
    expect(words('feature and (user_visible or high-risk)')).toBe('feature and (user visible or high risk)')
    expect(words('(bug and large) or high-risk')).toBe('(bug and large) or high risk')
    expect(words('not (ui and build)')).toBe('not (ui and build)')
  })

  it('reads labels joined with and, or and not, grouped with parentheses', () => {
    expect(evaluate('bug', { bug: true })).toBe(true)
    expect(evaluate('not bug', { bug: true })).toBe(false)
    expect(evaluate('bug or chore', { bug: false, chore: true })).toBe(true)
    expect(evaluate('feature and not small', { feature: true, small: false })).toBe(true)
    expect(evaluate('not (feature and small)', { feature: true, small: true })).toBe(false)
  })

  it('needs a label not reported only where it decides the outcome', () => {
    expect(evaluate('bug', {})).toEqual({ missing: ['bug'] })
    expect(evaluate('bug or large', { bug: true })).toBe(true)
    expect(evaluate('bug and large', { bug: false })).toBe(false)
    expect(evaluate('bug and large', { bug: true })).toEqual({ missing: ['large'] })
    expect(evaluate('not bug', {})).toEqual({ missing: ['bug'] })
  })

  it('says why a condition is not met by the labels it names', () => {
    expect(describeLabelsOf(parseCondition('bug or large'), { bug: false })).toBe('bug is reported false, large is not reported')
    expect(describeLabelsOf(parseCondition('not bug'), { bug: true })).toBe('bug is reported true')
  })

  it('refuses what it cannot read, saying where, and the old form with a hint', () => {
    expect(() => parseCondition('')).toThrow(InvalidCondition)
    expect(() => parseCondition('bug large')).toThrow(/expected and, or or the end at "large"/)
    expect(() => parseCondition('(bug')).toThrow(/expected "\)" at the end/)
    expect(() => parseCondition("kind == 'bug'")).toThrow(/names labels, joined with and, or, not/)
    expect(() => parseCondition('ui && build')).toThrow(/names labels, joined with and, or, not/)
  })
})

describe('a workflow with conditions', () => {
  const bug = { guid: 'guid-bug', name: 'bug', description: 'Something is wrong.' }
  const withIf = (stageIf: string | undefined, stepIf: string | undefined, label = bug) => {
    const workflow = structuredClone(WORKFLOW_3)
    if (stageIf) workflow.stages[1]!.if = stageIf
    if (stepIf) workflow.stages[0]!.steps[1]!.if = stepIf
    return { ...workflow, labels: [label] }
  }

  it('takes a condition on any label it lists, wherever the label is reported', () => {
    expect(() => WorkflowDocument.parse(withIf('not bug', 'bug'))).not.toThrow()
  })

  it('refuses one that names a label it does not list', () => {
    const problems = (workflow: unknown) => WorkflowDocument.safeParse(workflow).error?.issues.map((issue) => issue.message)
    expect(problems(withIf('large', undefined))).toEqual([`the if of work stage 2: it names label "large", which the workflow doesn't list`])
  })

  it('reads a label written with where it was decided, dropping it', () => {
    expect(WorkflowDocument.parse(withIf(undefined, 'bug', { ...bug, set_at: '1.2' } as typeof bug)).labels).toEqual([bug])
  })

  it('refuses a label named like a keyword', () => {
    expect(WorkflowDocument.safeParse(withIf(undefined, undefined, { ...bug, name: 'not' })).success).toBe(false)
  })
})

describe('inputs written before labels', () => {
  const kind = { guid: 'guid-kind', name: 'kind', options: [{ value: 'bug', description: 'wrong' }, { value: 'feature', description: 'new' }], set_at: 'start', by: 'owner', instruction: 'Bug or feature?' }
  const ui = { guid: 'guid-ui', name: 'ui', options: [{ value: 'yes', description: 'it shows' }, { value: 'no', description: "it doesn't" }], set_at: 'start', by: 'agent', instruction: 'Does it change the UI?' }

  it('become a label of the same GUID for a yes/no input, and one label per option otherwise', () => {
    const migrated = migrateWorkflow({ ...WORKFLOW_3, labels: undefined, inputs: [kind, ui] })
    expect(migrated.labels.map((label) => [label.name, label.guid])).toEqual([
      ['bug', optionLabelGuid('guid-kind', 'bug')],
      ['feature', optionLabelGuid('guid-kind', 'feature')],
      ['ui', 'guid-ui'],
    ])
    expect(migrated).not.toHaveProperty('inputs')
  })

  it("describe an option's label by the option, the input's instruction and its options, a sentence each", () => {
    const sentences = labelsOfInputs([{ ...kind, options: [{ value: 'bug', description: 'Something is wrong.' }, { value: 'feature', description: 'new' }] }])
    expect(sentences.map((label) => label.description)).toEqual(['Something is wrong. Bug or feature? One of: bug, feature.', 'new. Bug or feature? One of: bug, feature.'])
  })

  it('turn their conditions into conditions on labels', () => {
    const labels = migrateWorkflow({ ...WORKFLOW_3, labels: undefined, inputs: [kind, ui] }).labels
    expect(labelConditionOf("kind == 'bug' && ui == 'yes'", labels)).toBe('bug and ui')
    expect(labelConditionOf("kind != 'bug' || ui == 'no'", labels)).toBe('not bug or not ui')
    expect(labelConditionOf("kind in ['bug', 'feature']", labels)).toBe('bug or feature')
  })

  it('read metrics written before they were inputs, keeping their GUIDs', () => {
    const migrated = migrateWorkflow({ ...WORKFLOW_3, labels: undefined, metrics: [{ guid: 'guid-size', name: 'size', categories: ui.options, at_step: '1.1', by: 'agent', instruction: 'How big?' }] })
    expect(migrated.labels).toEqual([{ guid: 'guid-size', name: 'size', description: 'How big?', from_input: { guid: 'guid-size', name: 'size' } }])
    expect(migrated).not.toHaveProperty('metrics')
  })
})
