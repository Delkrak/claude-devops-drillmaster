import * as stylex from '@stylexjs/stylex'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import type { ProjectMeasureTrend } from '../../types'
import { LabelTag } from '../../ui/LabelTag'
import { hashLabel } from '../labelWords'

const NARROW = '@media (max-width: 720px)'

const styles = stylex.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusLg,
    boxShadow: shape.shadow,
    overflow: 'hidden',
    fontFamily: font.sans,
    color: colors.line,
  },
  head: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: space.sm,
    paddingBlock: space.sm,
    paddingInline: space.xl,
    backgroundColor: colors.surfaceBand,
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.rule,
  },
  eyebrow: {
    margin: 0,
    fontSize: '11px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.09em',
    textTransform: 'uppercase',
    color: colors.dim,
  },
  hint: {
    margin: 0,
    fontSize: font.sizeXs,
    color: colors.dim,
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: { default: 'repeat(auto-fit, minmax(300px, 1fr))', [NARROW]: '1fr' },
  },
  measure: {
    display: 'grid',
    rowGap: space.md,
    paddingBlock: space.lg,
    paddingInline: space.xl,
    borderRightWidth: shape.borderWidth,
    borderRightStyle: 'solid',
    borderRightColor: colors.rule,
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.rule,
  },
  topRow: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  name: {
    margin: 0,
    fontSize: '14.5px',
    fontWeight: font.weightHeavy,
    color: colors.line,
  },
  stats: {
    display: 'inline-flex',
    alignItems: 'baseline',
    gap: space.md,
    fontFamily: font.mono,
    fontSize: font.sizeXs,
    fontVariantNumeric: 'tabular-nums',
  },
  stat: {
    display: 'inline-flex',
    alignItems: 'baseline',
    gap: '4px',
    color: colors.dim,
  },
  statValue: {
    fontSize: '15px',
    fontWeight: font.weightHeavy,
    color: colors.line,
  },
  statImproved: {
    color: colors.helped,
  },
  spark: {
    display: 'flex',
    alignItems: 'flex-end',
    gap: '5px',
    height: '44px',
    paddingTop: '4px',
  },
  barButton: {
    flex: '1 1 0',
    minWidth: '20px',
    maxWidth: '42px',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: '3px',
    padding: 0,
    borderWidth: 0,
    borderStyle: 'none',
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    borderRadius: '3px',
  },
  bar: {
    width: '100%',
    borderRadius: '3px',
    backgroundColor: colors.orange,
    minHeight: '3px',
  },
  barZero: {
    backgroundColor: colors.helped,
    opacity: 0.45,
  },
  barNull: {
    backgroundColor: colors.rule,
  },
  // A work item is named "KEY: title" (issue #39): the key shows, the rest is in the tip.
  barLabel: {
    maxWidth: '100%',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontFamily: font.mono,
    fontSize: '10px',
    color: colors.dim,
    lineHeight: 1,
  },
  splits: {
    display: 'grid',
    rowGap: '6px',
  },
  splitRow: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '6px',
  },
  splitName: {
    fontFamily: font.mono,
    fontSize: '11px',
    fontWeight: font.weightBold,
    color: colors.dim,
    minWidth: '72px',
  },
  splitChip: {
    fontFamily: font.mono,
    fontSize: '11px',
    color: colors.line,
    backgroundColor: colors.ground,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: '4px',
    paddingInline: '6px',
    paddingBlock: '1px',
    fontVariantNumeric: 'tabular-nums',
  },
  splitDim: {
    color: colors.dim,
  },
})

const formatNum = (value: number | null) => (value === null ? '—' : String(Math.round(value * 100) / 100))
const readableName = (name: string) => name.replace(/_/g, ' ')

/** Per-measure trends (last 5 vs all-time), clickable per-item sparkline, and by-input breakdown. */
export function MeasureTrends({
  measures,
  onOpenItem,
}: {
  measures: readonly ProjectMeasureTrend[]
  onOpenItem: (workItemId: string) => void
}) {
  if (measures.length === 0) return null
  return (
    <section data-testid="measure-trends" aria-label="measure trends" {...stylex.props(styles.card)}>
      <header {...stylex.props(styles.head)}>
        <h2 {...stylex.props(styles.eyebrow)}>Measure Trends</h2>
        <p {...stylex.props(styles.hint)}>last 5 delivered vs all-time · click any bar to inspect item</p>
      </header>
      <div {...stylex.props(styles.grid)}>
        {measures.map((measure) => {
          const improved = measure.last_5 !== null && measure.all !== null && measure.last_5 < measure.all
          const numericValues = measure.per_item.map((item) => item.value ?? 0)
          const max = Math.max(...numericValues, 1)
          const splits = measure.by_label.filter((group) => group.options.some((opt) => opt.items > 0))
          return (
            <div key={measure.name} {...stylex.props(styles.measure)}>
              <div {...stylex.props(styles.topRow)}>
                <h3 {...stylex.props(styles.name)}>{readableName(measure.name)}</h3>
                <div {...stylex.props(styles.stats)}>
                  <span {...stylex.props(styles.stat)}>
                    last 5 <span {...stylex.props(styles.statValue, improved && styles.statImproved)}>{formatNum(measure.last_5)}</span>
                  </span>
                  <span {...stylex.props(styles.stat)}>
                    all <span {...stylex.props(styles.statValue)}>{formatNum(measure.all)}</span>
                  </span>
                </div>
              </div>

              {measure.per_item.length > 0 && (
                <div {...stylex.props(styles.spark)} role="group" aria-label={`${readableName(measure.name)} per work item`}>
                  {measure.per_item.map((item) => {
                    const isNull = item.value === null
                    const isZero = item.value === 0
                    const pct = isNull || isZero ? 14 : Math.max(22, Math.round((item.value! / max) * 100))
                    const tip = `${item.issue}: ${isNull ? 'not measured' : `${item.value} ${readableName(measure.name)}`}`
                    return (
                      <button
                        key={item.work_item_id}
                        type="button"
                        data-tip={tip}
                        aria-label={tip}
                        onClick={() => onOpenItem(item.work_item_id)}
                        {...stylex.props(styles.barButton)}
                      >
                        <span
                          style={{ height: `${Math.round((pct / 100) * 28)}px` }}
                          {...stylex.props(styles.bar, isZero && styles.barZero, isNull && styles.barNull)}
                        />
                        <span {...stylex.props(styles.barLabel)}>{item.issue}</span>
                      </button>
                    )
                  })}
                </div>
              )}

              {splits.length > 0 && (
                <div {...stylex.props(styles.splits)}>
                  {splits.map((group) => (
                    <div key={group.label} data-testid="measure-split" data-label={group.label} {...stylex.props(styles.splitRow)}>
                      <span {...stylex.props(styles.splitName)}>
                        <LabelTag label={hashLabel(group.label)} />
                      </span>
                      {group.options
                        .filter((opt) => opt.items > 0)
                        .map((opt) => (
                          <span key={opt.option} {...stylex.props(styles.splitChip)}>
                            {opt.option}: {formatNum(opt.mean)} <span {...stylex.props(styles.splitDim)}>({opt.items})</span>
                          </span>
                        ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
