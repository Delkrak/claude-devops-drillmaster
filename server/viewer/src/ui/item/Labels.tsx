// A work item's labels as Agent reported them, and Drillmaster's label checks (issue #39).

import * as stylex from '@stylexjs/stylex'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import { LabelTag } from '../LabelTag'

const styles = stylex.create({
  row: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
  heading: {
    color: colors.dim,
    fontSize: '11px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
  },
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
        <LabelTag
          key={label.name}
          label={label.name.startsWith('#') ? label.name : `#${label.name}`}
          value={label.value}
          tip={label.tip}
          muted={label.reportedFalse}
          missing={label.missing}
          testId="item-label"
          dataValue={label.value}
        />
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
