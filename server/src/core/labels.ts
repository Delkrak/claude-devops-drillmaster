/**
 * Work item labels (issue #39) from the inputs Drillmaster had before them. A yes/no input becomes
 * the label of its name; any other input one label per option. Old data is converted where it is
 * read, never rewritten: a workflow document in `migrateWorkflow`, an `input_set` in the fold, a
 * staged op in `applyWorkflowOps`.
 */
import { CONDITION_KEYWORDS, conditionText, LABEL_NAME, type Condition } from './conditions.js'
import { comparisonsOf, parseCondition as parseOldCondition, type Condition as OldCondition } from './oldConditions.js'
import { guidFromSeed } from './refs.js'

/** An input as Drillmaster 0.14 and earlier defined it; where it was set (`set_at`) and by whom (`by`) are dropped. */
export interface OldInput {
  guid: string
  name: string
  options: { value: string; description: string }[]
  instruction: string
}

export interface LabelOrigin {
  guid: string
  name: string
  option?: string
}

/** A label, made from an input or not. */
export interface LabelLike {
  guid: string
  name: string
  from_input?: LabelOrigin
}

export interface ConvertedLabel {
  guid: string
  name: string
  description: string
  from_input: LabelOrigin
}

/** An input whose options are exactly yes and no. */
export const isYesNoInput = (input: Pick<OldInput, 'options'>) =>
  input.options.length === 2 && input.options.some((option) => option.value === 'yes') && input.options.some((option) => option.value === 'no')

/** The GUID of the label an input's option became. */
export const optionLabelGuid = (inputGuid: string, option: string) => guidFromSeed(`label:${inputGuid}:${option}`)

const validName = (text: string) => {
  const name = text.replace(/[^\w-]+/g, '_').replace(/^[^A-Za-z_]/, '_$&')
  return LABEL_NAME.test(name) ? name : `_${name}`
}

/**
 * The labels a workflow's inputs become. An option keeps its name as a label when it is a valid name
 * that collides with no other label or keyword, else `<input>-<option>`. A label `earlier` names
 * for the same input and option keeps its name, so names stay put across versions.
 */
export function labelsOfInputs(inputs: readonly OldInput[], earlier: readonly { name: string; from_input?: LabelOrigin }[] = []): ConvertedLabel[] {
  const taken = new Set<string>([...CONDITION_KEYWORDS, ...inputs.filter(isYesNoInput).map((input) => input.name)])
  const optionCounts = new Map<string, number>()
  for (const input of inputs.filter((candidate) => !isYesNoInput(candidate))) for (const option of input.options) optionCounts.set(option.value, (optionCounts.get(option.value) ?? 0) + 1)
  const earlierName = (origin: LabelOrigin) => earlier.find((label) => label.from_input?.guid === origin.guid && label.from_input.option === origin.option)?.name
  return inputs.flatMap((input): ConvertedLabel[] => {
    if (isYesNoInput(input)) {
      return [{ guid: input.guid, name: input.name, description: input.instruction, from_input: { guid: input.guid, name: input.name } }]
    }
    const oneOf = `One of: ${input.options.map((option) => option.value).join(', ')}.`
    return input.options.map((option) => {
      const origin = { guid: input.guid, name: input.name, option: option.value }
      const plain = LABEL_NAME.test(option.value) && !taken.has(option.value) && optionCounts.get(option.value) === 1 ? option.value : validName(`${input.name}-${option.value}`)
      const name = earlierName(origin) ?? plain
      taken.add(name)
      return { guid: optionLabelGuid(input.guid, option.value), name, description: `${option.description}. ${input.instruction} ${oneOf}`, from_input: origin }
    })
  })
}

/** The label an input's value is, as a literal: `ui` for ui yes, `not ui` for ui no, `bug` for kind bug. */
function literalOf(labels: readonly LabelLike[], input: string, value: string): Condition {
  const yesNo = labels.find((label) => (label.from_input?.name ?? label.name) === input && label.from_input?.option === undefined)
  if (yesNo) return value === 'yes' ? { kind: 'label', name: yesNo.name } : { kind: 'not', operand: { kind: 'label', name: yesNo.name } }
  const option = labels.find((label) => label.from_input?.name === input && label.from_input.option === value)
  // An unknown input or option stays named as it was, so the workflow's check says what is wrong.
  return { kind: 'label', name: option?.name ?? validName(`${input}-${value}`) }
}

const negate = (condition: Condition): Condition => (condition.kind === 'not' ? condition.operand : { kind: 'not', operand: condition })

function convert(old: OldCondition, labels: readonly LabelLike[]): Condition {
  switch (old.kind) {
    case 'compare': {
      const literals = old.values.map((value) => literalOf(labels, old.input, value))
      const any = literals.slice(1).reduce<Condition>((left, right) => ({ kind: 'or', left, right }), literals[0]!)
      return old.op === '!=' ? negate(any) : any
    }
    case 'not':
      return negate(convert(old.operand, labels))
    default:
      return { kind: old.kind, left: convert(old.left, labels), right: convert(old.right, labels) }
  }
}

/** Whether a condition is written as before labels. */
export const isOldCondition = (text: string) => {
  try {
    parseOldCondition(text)
    return true
  } catch {
    return false
  }
}

/** A condition written before labels, on those labels: `ui == 'yes' && build != 'yes'` is `ui and not build`. */
export const labelConditionOf = (text: string, labels: readonly LabelLike[]) => conditionText(convert(parseOldCondition(text), labels))

/** The inputs an old condition reads. */
export const inputsReadBy = (text: string) => [...new Set(comparisonsOf(parseOldCondition(text)).map((comparison) => comparison.input))]

/** What an old `input_set` reports: every label made from that input (`kind: bug` is bug true, feature false). */
export function labelsOfInputSet(labels: readonly LabelLike[], input: string, value: string): { guid: string; name: string; value: boolean }[] {
  return labels.flatMap((label) => (label.from_input?.name === input ? [{ guid: label.guid, name: label.name, value: label.from_input.option === undefined ? value === 'yes' : label.from_input.option === value }] : []))
}
