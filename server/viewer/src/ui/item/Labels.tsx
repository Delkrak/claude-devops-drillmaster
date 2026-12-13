// A work item's labels as Agent reported them, and Drillmaster's label checks (issue #39).

import * as stylex from '@stylexjs/stylex'
import { colors, font, shape, space } from '../../styles/tokens.stylex'

const styles = stylex.create({
  row: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: space.xs },
  heading: {
    marginInlineEnd: space.xs,
    color: colors.dim,
    fontSize: '11px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
  },
  chip: {
    display: 'inline-flex',
    alignItems: 'baseline',
    gap: '5px',
    paddingBlock: '2px',
    paddingInline: space.sm,
    borderRadius: '4px',
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    backgroundColor: colors.surfaceBand,
    color: colors.line,
    fontSize: font.sizeXs,
    fontWeight: font.weightHeavy,
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.line}` },
  },
  chipFalse: { backgroundColor: colors.surface },
  chipMissing: { backgroundColor: 'transparent', borderStyle: 'dashed', color: colors.dim },
  value: { color: colors.dim, fontWeight: font.weightMedium },
  records: { display: 'grid', rowGap: space.sm, margin: 0, padding: 0, listStyle: 'none' },
  record: {
    display: 'grid',
    rowGap: '3px',
    paddingBlock: space.sm,
    paddingInline: space.md,
    borderRadius: shape.radiusSm,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    backgroundColor: colors.surface,
    fontSize: '13.5px',
    lineHeight: 1.45,
  },
  recordHead: {
    color: colors.dim,
    fontSize: '11px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
  },
  refused: { color: colors.sand },
  recordLabels: { fontFamily: font.mono, fontSize: '12px', color: colors.line },
  recordText: { margin: 0, color: colors.line },
})

export function LabelChips({ labels }: { labels: readonly { name: string; value: string; tip: string; missing: boolean; reportedFalse: boolean }[] }) {
  return (
    <div data-testid="item-labels" {...stylex.props(styles.row)}>
      <span {...stylex.props(styles.heading)}>labels</span>
      {labels.map((label) => (
        <span
          key={label.name}
          data-testid="item-label"
          data-value={label.value}
          data-tip={label.tip}
          aria-label={label.tip}
          tabIndex={0}
          {...stylex.props(styles.chip, label.reportedFalse && styles.chipFalse, label.missing && styles.chipMissing)}
        >
          {label.name} <span {...stylex.props(styles.value)}>{label.value}</span>
        </span>
      ))}
    </div>
  )
}

export function LabelRecords({ records }: { records: readonly { key: string; head: string; time: string; labels: string; text: string | null; refused: boolean }[] }) {
  return (
    <ol data-testid="label-records" {...stylex.props(styles.records)}>
      {records.map((record) => (
        <li key={record.key} data-testid="label-record" {...stylex.props(styles.record)}>
          <span title={record.time} {...stylex.props(styles.recordHead, record.refused && styles.refused)}>
            <span data-testid="label-record-head">{record.head}</span> · {record.time}
          </span>
          <span {...stylex.props(styles.recordLabels)}>{record.labels}</span>
          {record.text && <p {...stylex.props(styles.recordText)}>{record.text}</p>}
        </li>
      ))}
    </ol>
  )
}
