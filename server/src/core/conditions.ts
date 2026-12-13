/**
 * The `if` of a work stage or step: a condition on the work item's labels. A label's name is the
 * value Agent reported for it, true or false, and unknown while it is not reported; names join with `and`, `or` and `not`, grouped with parentheses:
 * `ui and not build`. `and` binds tighter than `or`, as in GitHub's expressions.
 */

export type Condition =
  | { kind: 'label'; name: string }
  | { kind: 'not'; operand: Condition }
  | { kind: 'and' | 'or'; left: Condition; right: Condition }

export class InvalidCondition extends Error {}

/** Words a label may not be named. */
export const CONDITION_KEYWORDS = ['and', 'or', 'not'] as const
export const LABEL_NAME = /^[A-Za-z_][\w-]*$/

type Token = { type: 'name' | 'keyword' | 'symbol'; text: string; at: number }

/** Whether a condition is still written as before labels: `kind == 'bug'`, `a && b`. */
const OLD_FORM = /==|!=|&&|\|\||'|"|\bin\s*\[|!/

function tokenize(text: string): Token[] {
  if (OLD_FORM.test(text)) {
    throw new InvalidCondition(`"${text}": a condition names labels, joined with and, or, not and parentheses, such as "ui and not build"; it compares no values.`)
  }
  const tokens: Token[] = []
  let at = 0
  while (at < text.length) {
    const rest = text.slice(at)
    const space = /^\s+/.exec(rest)
    if (space) {
      at += space[0].length
      continue
    }
    const name = /^[A-Za-z_][\w-]*/.exec(rest)
    if (name) {
      tokens.push({ type: (CONDITION_KEYWORDS as readonly string[]).includes(name[0]) ? 'keyword' : 'name', text: name[0], at })
      at += name[0].length
      continue
    }
    if (rest[0] === '(' || rest[0] === ')') {
      tokens.push({ type: 'symbol', text: rest[0], at })
      at++
      continue
    }
    throw new InvalidCondition(`"${text}": unexpected "${rest[0]}" at ${at + 1}.`)
  }
  return tokens
}

export function parseCondition(text: string): Condition {
  const tokens = tokenize(text)
  let index = 0
  const fail = (expected: string): never => {
    const token = tokens[index]
    throw new InvalidCondition(`"${text}": expected ${expected} ${token ? `at "${token.text}" (${token.at + 1})` : 'at the end'}.`)
  }
  const take = (type: Token['type'], word: string) => (tokens[index]?.type === type && tokens[index]!.text === word ? (index++, true) : false)

  const parseOr = (): Condition => {
    let left = parseAnd()
    while (take('keyword', 'or')) left = { kind: 'or', left, right: parseAnd() }
    return left
  }
  const parseAnd = (): Condition => {
    let left = parseUnary()
    while (take('keyword', 'and')) left = { kind: 'and', left, right: parseUnary() }
    return left
  }
  const parseUnary = (): Condition => {
    if (take('keyword', 'not')) return { kind: 'not', operand: parseUnary() }
    if (take('symbol', '(')) {
      const inner = parseOr()
      if (!take('symbol', ')')) fail('")"')
      return inner
    }
    return tokens[index]?.type === 'name' ? { kind: 'label', name: tokens[index++]!.text } : fail('a label')
  }

  if (tokens.length === 0) throw new InvalidCondition('A condition is empty.')
  const condition = parseOr()
  if (index < tokens.length) fail('and, or or the end')
  return condition
}

/** Every label a condition names, each once. */
export function labelsOf(condition: Condition): string[] {
  switch (condition.kind) {
    case 'label':
      return [condition.name]
    case 'not':
      return labelsOf(condition.operand)
    default:
      return [...new Set([...labelsOf(condition.left), ...labelsOf(condition.right)])]
  }
}

/** The labels of a work item by name: true or false as Agent reported it, undefined not reported yet. */
export type LabelValues = Readonly<Record<string, boolean | undefined>>

/**
 * True or false, or the labels it still needs when a label not reported decides it. A label that
 * can't change the outcome needn't be reported: `bug or large` is true for a bug.
 */
export function evaluateCondition(condition: Condition, labels: LabelValues): boolean | { missing: string[] } {
  switch (condition.kind) {
    case 'label': {
      const value = labels[condition.name]
      return value === undefined ? { missing: [condition.name] } : value
    }
    case 'not': {
      const operand = evaluateCondition(condition.operand, labels)
      return typeof operand === 'boolean' ? !operand : operand
    }
    case 'and':
    case 'or': {
      const decisive = condition.kind === 'or'
      const left = evaluateCondition(condition.left, labels)
      if (left === decisive) return decisive
      const right = evaluateCondition(condition.right, labels)
      if (right === decisive) return decisive
      if (typeof left === 'boolean' && typeof right === 'boolean') return !decisive
      return { missing: [...new Set([...(typeof left === 'boolean' ? [] : left.missing), ...(typeof right === 'boolean' ? [] : right.missing)])] }
    }
  }
}

/** A condition as text, with brackets only where they are needed: what the workflow stores. */
export function conditionText(condition: Condition): string {
  switch (condition.kind) {
    case 'label':
      return condition.name
    case 'not':
      return `not ${condition.operand.kind === 'and' || condition.operand.kind === 'or' ? `(${conditionText(condition.operand)})` : conditionText(condition.operand)}`
    case 'and':
    case 'or': {
      const operandText = (operand: Condition) => (condition.kind === 'and' && operand.kind === 'or' ? `(${conditionText(operand)})` : conditionText(operand))
      return `${operandText(condition.left)} ${condition.kind} ${operandText(condition.right)}`
    }
  }
}

/** A condition in plain words, with brackets where parts join the other way: "ui and (bug or chore)". */
export function conditionInWords(condition: Condition): string {
  switch (condition.kind) {
    case 'label':
      return condition.name.replace(/[_-]+/g, ' ')
    case 'not':
      return `not ${condition.operand.kind === 'label' ? conditionInWords(condition.operand) : `(${conditionInWords(condition.operand)})`}`
    case 'and':
    case 'or': {
      const operandInWords = (operand: Condition) => (operand.kind !== condition.kind && (operand.kind === 'and' || operand.kind === 'or') ? `(${conditionInWords(operand)})` : conditionInWords(operand))
      return `${operandInWords(condition.left)} ${condition.kind} ${operandInWords(condition.right)}`
    }
  }
}

/** Why a condition isn't met, from the labels it names: "ui is reported true, build is not reported". */
export const describeLabelsOf = (condition: Condition, labels: LabelValues) =>
  labelsOf(condition)
    .map((name) => `${name} ${labels[name] === undefined ? 'is not reported' : `is reported ${labels[name]}`}`)
    .join(', ')

/** The condition with each label's name replaced, as `rename` gives it: a label's GUID, to compare conditions across versions. */
export function mapLabels(condition: Condition, rename: (name: string) => string): Condition {
  switch (condition.kind) {
    case 'label':
      return { kind: 'label', name: rename(condition.name) }
    case 'not':
      return { kind: 'not', operand: mapLabels(condition.operand, rename) }
    default:
      return { kind: condition.kind, left: mapLabels(condition.left, rename), right: mapLabels(condition.right, rename) }
  }
}

/** The condition with a label renamed, as `change_label {name}` rewrites the conditions naming it. */
export const renameLabel = (condition: Condition, from: string, to: string) => mapLabels(condition, (name) => (name === from ? to : name))
