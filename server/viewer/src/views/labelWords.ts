// A work item's labels and Drillmaster's label checks in words (issue #39).
import type { ItemLabelRecord, WorkItemPage } from '../types.js'

/** A reported label is true or false; one not reported yet is not reported. */
export const labelValueWords = (value: boolean | null) => (value === null ? 'not reported' : String(value))

/** A label's tip: its value, then what it means. */
export const labelsTip = (label: WorkItemPage['labels'][number]) => `${label.name}: ${labelValueWords(label.value)}${label.description ? `. ${label.description}` : ''}`

const whereOf = (record: ItemLabelRecord) => (record.at_start ? 'at start' : record.step !== null ? `at ${record.step}` : 'after the gates')

/** A label check or a refusal for labels not reported: what it was, where, the labels, and Drillmaster's why or what needed them. */
export function labelRecordWords(record: ItemLabelRecord): { head: string; labels: string; text: string | null; refused: boolean } {
  const where = whereOf(record)
  if (record.type === 'labels_checked') {
    const labels = record.labels.map((label) => `${label.name} ${label.value}`).join(', ')
    if (record.accepted) return { head: `Drillmaster agreed · ${where}`, labels, text: record.why || null, refused: false }
    return { head: `${record.error !== null ? 'label check failed' : 'Drillmaster disagreed'} · ${where}`, labels, text: record.error ?? record.why, refused: true }
  }
  const several = record.labels.length > 1
  const needer = `${record.needed_by.kind === 'stage' ? 'Stage' : 'Step'} "${record.needed_by.name}"`
  return {
    head: `${record.at_start ? 'start refused' : 'refused'}: ${several ? 'labels' : 'label'} not reported · ${where}`,
    labels: record.labels.map((label) => label.name).join(', '),
    text: `${needer} needs ${several ? 'them' : 'it'} to tell whether it applies.`,
    refused: true,
  }
}

/** The labels a step's condition reads, which tell whether it applies, each with what it means. */
export function readsLabelsTip(labels: readonly { name: string; description: string }[]) {
  const named = labels.map((label) => (label.description ? `${label.name} (${label.description})` : label.name))
  const listed = named.length > 1 ? `${named.slice(0, -1).join(', ')} and ${named.at(-1)}` : (named[0] ?? '')
  return `Whether it applies reads the ${named.length === 1 ? 'label' : 'labels'} ${listed}`
}
