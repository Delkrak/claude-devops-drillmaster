// A work item's labels and Drillmaster's label checks in words (issue #39).
import type { ItemLabelRecord, WorkItemPage } from '../types.js'

const CONDITION_KEYWORDS = new Set(['if', 'not', 'and', 'or', 'only', 'when', 'true', 'false'])

/** Format a label name with a leading `#` so labels are unmistakable everywhere (`#bug`, `#user_visible`). */
export const hashLabel = (name: string) => {
  const trimmed = name.trim()
  if (!trimmed) return ''
  return trimmed.startsWith('#') ? trimmed : `#${trimmed}`
}

/** Format a comma-separated label string (`"bug, user_visible"`) as `"#bug, #user_visible"`. */
export const hashLabelList = (csv: string | null): string | null => {
  if (!csv) return csv
  const parts = csv
    .split(',')
    .map((part) => hashLabel(part))
    .filter(Boolean)
  return parts.length > 0 ? parts.join(', ') : null
}

/**
 * Prefix label names inside a plain-word condition (`"bug"`, `"not bug"`, `"if bug and user_visible"`) with `#`.
 * The server words a label `user_visible` as "user visible": given the labels, that reads `#user_visible` again.
 */
export function hashCondition(expr: string, knownLabels?: readonly { name: string }[]): string {
  if (knownLabels && knownLabels.length > 0) {
    const forms = [...new Set(knownLabels.map((l) => l.name).filter(Boolean))].flatMap((name) => [...new Set([name, name.replace(/[_-]+/g, ' ')])].map((form) => ({ form, name })))
    const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const pattern = new RegExp(`(?<![#\\w])(${forms.sort((a, b) => b.form.length - a.form.length).map(({ form }) => escape(form)).join('|')})(?!\\w)`, 'g')
    const nameOf = new Map(forms.map(({ form, name }) => [form, name]))
    return expr.replace(pattern, (form) => `#${nameOf.get(form)!}`)
  }
  return expr.replace(/(?<![#\w])([A-Za-z_][A-Za-z0-9_-]*)(?!\w)/g, (word) =>
    CONDITION_KEYWORDS.has(word.toLowerCase()) ? word : `#${word}`,
  )
}

/** A reported label is true or false; one not reported yet is not reported. */
export const labelValueWords = (value: boolean | null) => (value === null ? 'not reported' : String(value))

/** A label's tip: its value, then what it means. */
export const labelsTip = (label: WorkItemPage['labels'][number]) => `${hashLabel(label.name)}: ${labelValueWords(label.value)}${label.description ? `. ${label.description}` : ''}`

const whereOf = (record: ItemLabelRecord) => (record.at_start ? 'at start' : record.step !== null ? `at ${record.step}` : 'after the gates')

/** A label check or a refusal for labels not reported: what it was, where, the labels, and Drillmaster's why or what needed them. */
export function labelRecordWords(record: ItemLabelRecord): { head: string; labels: string; text: string | null; refused: boolean } {
  const where = whereOf(record)
  if (record.type === 'labels_checked') {
    const labels = record.labels.map((label) => `${hashLabel(label.name)} ${label.value}`).join(', ')
    if (record.accepted) return { head: `Drillmaster agreed · ${where}`, labels, text: record.why || null, refused: false }
    return { head: `${record.error !== null ? 'label check failed' : 'Drillmaster disagreed'} · ${where}`, labels, text: record.error ?? record.why, refused: true }
  }
  const several = record.labels.length > 1
  const needer = `${record.needed_by.kind === 'stage' ? 'Stage' : 'Step'} "${record.needed_by.name}"`
  return {
    head: `${record.at_start ? 'start refused' : 'refused'}: ${several ? 'labels' : 'label'} not reported · ${where}`,
    labels: record.labels.map((label) => hashLabel(label.name)).join(', '),
    text: `${needer} needs ${several ? 'them' : 'it'} to tell whether it applies.`,
    refused: true,
  }
}

/** The labels a step's condition reads, which tell whether it applies, each with what it means. */
export function readsLabelsTip(labels: readonly { name: string; description: string }[]) {
  const named = labels.map((label) => (label.description ? `${hashLabel(label.name)} (${label.description})` : hashLabel(label.name)))
  const listed = named.length > 1 ? `${named.slice(0, -1).join(', ')} and ${named.at(-1)}` : (named[0] ?? '')
  return `Whether it applies reads the ${named.length === 1 ? 'label' : 'labels'} ${listed}`
}
