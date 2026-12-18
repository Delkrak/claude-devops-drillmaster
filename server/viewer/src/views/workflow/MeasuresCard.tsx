// Archival Measures card for the Process page: lists every measure the workflow defines
// (pill code, color, name, Markdown definition, shown/hidden state) and surfaces staged
// new / changed / removed measure diffs with high-contrast inline highlighting.

import * as stylex from '@stylexjs/stylex'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import type { AfterMeasure, WorkflowPageMeasure } from '../../types'
import { HighlightText } from '../../ui/HighlightText'
import { Markdown } from '../../ui/Markdown'
import { TextDiff } from '../../ui/TextDiff'
import type { MeasureTone } from '../../ui/workflow/marks'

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
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingBlock: space.sm,
    paddingInline: space.lg,
    minHeight: '40px',
    backgroundColor: colors.surfaceBand,
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.rule,
  },
  heading: {
    margin: 0,
    color: colors.dim,
    fontSize: '11.5px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
  },
  count: {
    color: colors.dim,
    fontSize: font.sizeXs,
    fontWeight: font.weightMedium,
    fontVariantNumeric: 'tabular-nums',
  },
  list: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
  },
  row: {
    display: 'grid',
    gridTemplateColumns: '64px minmax(0, 1fr)',
    columnGap: space.md,
    alignItems: 'start',
    paddingBlock: space.md,
    paddingInline: space.lg,
  },
  rowDivider: {
    borderTopWidth: shape.borderWidth,
    borderTopStyle: 'solid',
    borderTopColor: colors.rule,
  },
  rowNew: {
    backgroundColor: colors.diffAddedTint,
  },
  rowChanged: {
    backgroundColor: colors.diffChangedTint,
  },
  rowRemoved: {
    backgroundColor: colors.diffRemovedTint,
  },
  pillCol: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: '4px',
    paddingTop: '1px',
  },
  pill: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: '40px',
    height: '24px',
    paddingInline: '9px',
    borderRadius: '12px',
    borderWidth: '2px',
    borderStyle: 'solid',
    fontFamily: font.sans,
    fontSize: font.sizeXs,
    fontWeight: font.weightHeavy,
    letterSpacing: '0.04em',
    whiteSpace: 'nowrap',
  },
  orange: { borderColor: colors.orange, color: colors.orange, backgroundColor: 'rgb(194 65 12 / 0.08)' },
  rose: { borderColor: colors.rose, color: colors.rose, backgroundColor: 'rgb(190 24 93 / 0.08)' },
  violet: { borderColor: colors.violet, color: colors.violet, backgroundColor: 'rgb(109 40 217 / 0.08)' },
  sky: { borderColor: colors.sky, color: colors.sky, backgroundColor: 'rgb(3 105 161 / 0.08)' },
  old: { borderColor: colors.dim, borderStyle: 'dashed', color: colors.dim, backgroundColor: colors.surfaceBand },
  hiddenTag: {
    fontFamily: font.mono,
    fontSize: '10.5px',
    fontWeight: font.weightBold,
    color: colors.dim,
    backgroundColor: colors.surfaceBand,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: '4px',
    paddingInline: '5px',
    paddingBlock: '1px',
    cursor: 'help',
  },
  body: {
    display: 'grid',
    rowGap: '6px',
    minWidth: 0,
  },
  titleLine: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.sm,
  },
  name: {
    margin: 0,
    fontSize: font.sizeMd,
    fontWeight: font.weightHeavy,
    color: colors.line,
    lineHeight: 1.35,
  },
  removedText: {
    color: colors.diffRemovedInk,
    textDecoration: 'line-through',
    textDecorationColor: colors.diffRemoved,
  },
  mark: {
    fontSize: '11px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderRadius: '4px',
    paddingInline: '6px',
    paddingBlock: '1px',
    whiteSpace: 'nowrap',
  },
  markNew: {
    color: colors.surface,
    borderColor: colors.diffAdded,
    backgroundColor: colors.diffAdded,
  },
  markChanged: {
    color: colors.surface,
    borderColor: colors.line,
    backgroundColor: colors.line,
  },
  markRemoved: {
    color: colors.surface,
    borderColor: colors.diffRemoved,
    backgroundColor: colors.diffRemoved,
  },
  traitList: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: space.sm,
    alignItems: 'center',
  },
  traitItem: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    color: colors.line,
  },
  traitLabel: {
    color: colors.dim,
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
    fontSize: '10.5px',
  },
  chipDel: {
    backgroundColor: colors.diffRemovedBg,
    color: colors.diffRemovedInk,
    textDecoration: 'line-through',
    textDecorationColor: colors.diffRemoved,
    borderRadius: '3px',
    paddingInline: '5px',
    paddingBlock: '1px',
  },
  chipIns: {
    backgroundColor: colors.diffAddedBg,
    color: colors.diffAddedInk,
    borderRadius: '3px',
    paddingInline: '5px',
    paddingBlock: '1px',
  },
})

export type ShownMeasureDef = WorkflowPageMeasure & {
  mark?: 'new' | 'changed' | null
  was?: WorkflowPageMeasure | null
}

const TONES: readonly MeasureTone[] = ['orange', 'rose', 'violet', 'sky']

function toneOf(color: string): MeasureTone {
  return (TONES as readonly string[]).includes(color) ? (color as MeasureTone) : 'orange'
}

interface TraitDiff {
  label: string
  was: string
  now: string
}

function changedTraits(measure: ShownMeasureDef): TraitDiff[] {
  const was = measure.was
  if (!was) return []
  const diffs: TraitDiff[] = []
  if (was.short !== measure.short) diffs.push({ label: 'code', was: was.short, now: measure.short })
  if (was.color !== measure.color) diffs.push({ label: 'color', was: was.color, now: measure.color })
  if (was.show !== measure.show) {
    diffs.push({ label: 'visibility', was: was.show ? 'shown' : 'hidden', now: measure.show ? 'shown' : 'hidden' })
  }
  return diffs
}

export function MeasuresCard({
  measures,
  removed = [],
  changesOnly = false,
  highlight,
}: {
  measures: readonly (ShownMeasureDef | AfterMeasure)[]
  removed?: readonly WorkflowPageMeasure[]
  changesOnly?: boolean
  highlight?: string
}) {
  const live = changesOnly ? measures.filter((m) => Boolean(m.mark)) : measures
  if (live.length === 0 && removed.length === 0) return null

  const changedCount = live.filter((m) => Boolean(m.mark)).length + removed.length

  return (
    <section aria-label="Measures" data-testid="process-measures" {...stylex.props(styles.card)}>
      <header {...stylex.props(styles.head)}>
        <h2 {...stylex.props(styles.heading)}>Measures</h2>
        <span {...stylex.props(styles.count)}>
          {live.length} {live.length === 1 ? 'measure' : 'measures'}
          {changedCount > 0 ? ` · ${changedCount} ${changedCount === 1 ? 'change' : 'changes'}` : ''}
        </span>
      </header>
      <ol {...stylex.props(styles.list)}>
        {live.map((measure, index) => {
          const tone = toneOf(measure.color)
          const was = measure.was ?? null
          const defChanged = Boolean(was && was.definition !== measure.definition)
          const traits = changedTraits(measure)
          return (
            <li
              key={measure.name}
              data-testid="process-measure"
              {...stylex.props(
                styles.row,
                index > 0 && styles.rowDivider,
                measure.mark === 'new' && styles.rowNew,
                measure.mark === 'changed' && styles.rowChanged,
              )}
            >
              <div {...stylex.props(styles.pillCol)}>
                <span {...stylex.props(styles.pill, styles[tone])}>
                  <HighlightText text={measure.short} query={highlight} />
                </span>
              </div>
              <div {...stylex.props(styles.body)}>
                <div {...stylex.props(styles.titleLine)}>
                  <h3 {...stylex.props(styles.name)}>
                    <HighlightText text={measure.name} query={highlight} />
                  </h3>
                  {!measure.show && (
                    <span
                      data-tip="Defined on the workflow with show: false — kept for historical records, hidden from Overview cards and stage marks"
                      tabIndex={0}
                      {...stylex.props(styles.hiddenTag)}
                    >
                      hidden from overview
                    </span>
                  )}
                  {measure.mark === 'new' && (
                    <span data-testid="measure-mark" {...stylex.props(styles.mark, styles.markNew)}>
                      new
                    </span>
                  )}
                </div>
                {traits.length > 0 && (
                  <div {...stylex.props(styles.traitList)} data-testid="measure-trait-diffs">
                    {traits.map((trait) => (
                      <span key={trait.label} {...stylex.props(styles.traitItem)}>
                        <span {...stylex.props(styles.traitLabel)}>{trait.label}</span>
                        <span {...stylex.props(styles.chipDel)}>{trait.was}</span>
                        <span aria-hidden>→</span>
                        <span {...stylex.props(styles.chipIns)}>{trait.now}</span>
                      </span>
                    ))}
                  </div>
                )}
                {defChanged && was ? (
                  <TextDiff before={was.definition} after={measure.definition} fullWidth testId="measure-diff" highlight={highlight} />
                ) : (
                  <Markdown text={measure.definition} fullWidth highlight={highlight} />
                )}
              </div>
            </li>
          )
        })}
        {removed.map((measure, index) => {
          const tone = toneOf(measure.color)
          return (
            <li
              key={`removed-${measure.name}`}
              data-testid="process-measure-removed"
              {...stylex.props(styles.row, (live.length > 0 || index > 0) && styles.rowDivider, styles.rowRemoved)}
            >
              <div {...stylex.props(styles.pillCol)}>
                <span {...stylex.props(styles.pill, styles[tone])}>
                  <HighlightText text={measure.short} query={highlight} />
                </span>
              </div>
              <div {...stylex.props(styles.body)}>
                <div {...stylex.props(styles.titleLine)}>
                  <h3 {...stylex.props(styles.name, styles.removedText)}>
                    <HighlightText text={measure.name} query={highlight} />
                  </h3>
                  <span data-testid="measure-mark" {...stylex.props(styles.mark, styles.markRemoved)}>
                    removed
                  </span>
                </div>
                <div {...stylex.props(styles.removedText)}>
                  <Markdown text={measure.definition} fullWidth highlight={highlight} />
                </div>
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
