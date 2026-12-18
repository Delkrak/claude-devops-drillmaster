// Compact Measures card for a Work Item: shows the workflow's judged measures (PF, PC, ...)
// alongside Cost as a first-class measure. Clicking the Cost measure opens a modal popup with
// the full Agent / Drillmaster per-model token and pricing breakdown.

import * as stylex from '@stylexjs/stylex'
import { useEffect, useState } from 'react'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import type { WorkItemPage } from '../../types'
import { toneOfMeasure } from '../measures'
import { costInWords, tokensInWords } from '../tokenWords'
import { formatDuration, itemMetricsOf } from './stepMetrics'
import { ItemTokens } from './Tokens'

const styles = stylex.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusLg,
    boxShadow: shape.shadow,
    marginBottom: space.lg,
    overflow: 'hidden',
    fontFamily: font.sans,
    color: colors.line,
  },
  head: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
    paddingBlock: space.sm,
    paddingInline: space.lg,
    minHeight: '38px',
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
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
    gap: '1px',
    backgroundColor: colors.rule,
  },
  tile: {
    backgroundColor: colors.surface,
    paddingBlock: space.md,
    paddingInline: space.lg,
    display: 'grid',
    alignContent: 'start',
    rowGap: '4px',
    minWidth: 0,
  },
  tileButton: {
    appearance: 'none',
    borderWidth: 0,
    borderStyle: 'none',
    margin: 0,
    textAlign: 'start',
    fontFamily: font.sans,
    cursor: 'pointer',
    backgroundColor: { default: colors.surface, ':hover': colors.surfaceBand },
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '-2px',
  },
  tileHead: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    minWidth: 0,
  },
  tileLabel: {
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    color: colors.dim,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  tileCue: {
    marginLeft: 'auto',
    fontSize: '11.5px',
    fontWeight: font.weightBold,
    color: colors.accent,
    whiteSpace: 'nowrap',
    flexShrink: 0,
  },
  tileValue: {
    fontSize: '22px',
    fontWeight: font.weightHeavy,
    lineHeight: 1.2,
    fontVariantNumeric: 'tabular-nums',
    color: colors.line,
  },
  tileValueMuted: {
    color: colors.dim,
    fontWeight: font.weightBold,
  },
  tileSub: {
    fontSize: font.sizeXs,
    fontWeight: font.weightMedium,
    color: colors.dim,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  pill: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: '18px',
    paddingInline: '6px',
    borderRadius: '9px',
    borderWidth: '1.5px',
    borderStyle: 'solid',
    fontFamily: font.sans,
    fontSize: '10.5px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.03em',
    flexShrink: 0,
  },
  orange: { borderColor: colors.orange, color: colors.orange, backgroundColor: 'rgb(194 65 12 / 0.08)' },
  rose: { borderColor: colors.rose, color: colors.rose, backgroundColor: 'rgb(190 24 93 / 0.08)' },
  violet: { borderColor: colors.violet, color: colors.violet, backgroundColor: 'rgb(109 40 217 / 0.08)' },
  sky: { borderColor: colors.sky, color: colors.sky, backgroundColor: 'rgb(3 105 161 / 0.08)' },
  old: { borderColor: colors.dim, borderStyle: 'dashed', color: colors.dim, backgroundColor: colors.surfaceBand },
  valOrange: { color: colors.orange },
  valRose: { color: colors.rose },
  valViolet: { color: colors.violet },
  valSky: { color: colors.sky },
  backdrop: {
    position: 'fixed',
    inset: 0,
    zIndex: 30,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xl,
    backgroundColor: 'rgba(23, 26, 24, 0.38)',
  },
  dialog: {
    width: '100%',
    maxWidth: '720px',
    maxHeight: '85vh',
    display: 'grid',
    gridTemplateRows: 'auto minmax(0, 1fr) auto',
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.panelRule,
    borderRadius: shape.radiusLg,
    boxShadow: '0 18px 48px rgba(23, 26, 24, 0.22)',
    overflow: 'hidden',
    fontFamily: font.sans,
    color: colors.line,
  },
  dialogHead: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingBlock: space.md,
    paddingInline: space.xl,
    backgroundColor: colors.surfaceBand,
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.rule,
  },
  dialogTitleGroup: {
    display: 'grid',
    rowGap: '2px',
  },
  dialogEyebrow: {
    margin: 0,
    fontFamily: font.mono,
    fontSize: '11.5px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.07em',
    textTransform: 'uppercase',
    color: colors.dim,
  },
  dialogTitle: {
    margin: 0,
    fontSize: '18px',
    fontWeight: font.weightHeavy,
    color: colors.line,
    lineHeight: 1.25,
  },
  close: {
    width: '28px',
    height: '28px',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '14px',
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.rule, ':hover': colors.dim },
    backgroundColor: colors.surface,
    color: { default: colors.dim, ':hover': colors.line },
    fontFamily: font.sans,
    fontSize: '16px',
    lineHeight: 1,
    cursor: 'pointer',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '2px',
  },
  dialogBody: {
    overflowY: 'auto',
    padding: 0,
  },
  dialogFoot: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBlock: space.sm,
    paddingInline: space.xl,
    backgroundColor: colors.surfaceBand,
    borderTopWidth: shape.borderWidth,
    borderTopStyle: 'solid',
    borderTopColor: colors.rule,
    fontSize: font.sizeXs,
    color: colors.dim,
  },
  clockSvg: {
    display: 'block',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '1.8px',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    color: colors.dim,
    flexShrink: 0,
  },
})

const VALUE_TONE = {
  orange: styles.valOrange,
  rose: styles.valRose,
  violet: styles.valViolet,
  sky: styles.valSky,
  old: undefined,
} as const

function CostBreakdownModal({
  page,
  knownCost,
  totalTokens,
  hasTokenData,
  onClose,
}: {
  page: WorkItemPage
  knownCost: number | null
  totalTokens: number
  hasTokenData: boolean
  onClose: () => void
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      {...stylex.props(styles.backdrop)}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={`Cost and tokens for ${page.issue}`}
        data-testid="item-tokens-modal"
        {...stylex.props(styles.dialog)}
      >
        <header {...stylex.props(styles.dialogHead)}>
          <div {...stylex.props(styles.dialogTitleGroup)}>
            <p {...stylex.props(styles.dialogEyebrow)}>
              Cost &amp; Tokens · {page.issue}
            </p>
            <h2 {...stylex.props(styles.dialogTitle)}>
              {knownCost !== null ? `${costInWords(knownCost)} · ${tokensInWords(totalTokens)}` : hasTokenData ? tokensInWords(totalTokens) : 'Not tracked'}
            </h2>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} {...stylex.props(styles.close)}>
            ×
          </button>
        </header>
        <div {...stylex.props(styles.dialogBody)}>
          <ItemTokens tokens={page.tokens} embedded />
        </div>
        <footer {...stylex.props(styles.dialogFoot)}>
          <span>Esc to close</span>
        </footer>
      </section>
    </div>
  )
}

export function ItemMeasuresCard({ page }: { page: WorkItemPage }) {
  const [costOpen, setCostOpen] = useState(false)
  const { tokens, measures, stages, marks_no_step: marksNoStep } = page
  const metrics = itemMetricsOf(page)
  const allMarks = [...stages.flatMap((stage) => stage.steps.flatMap((step) => step.marks)), ...marksNoStep]
  const countByMeasure = new Map<string, number>()
  for (const mark of allMarks) countByMeasure.set(mark.measure, (countByMeasure.get(mark.measure) ?? 0) + 1)

  const judged = page.measures_judged ?? (page.status !== 'active' || allMarks.length > 0)
  const totalTokens = (tokens.agent?.tokens ?? 0) + tokens.drillmaster.tokens
  const hasTokenData = Boolean(tokens.agent || tokens.drillmaster.lines.length > 0 || tokens.drillmaster.tokens > 0)
  const knownCost =
    tokens.agent && tokens.agent.cost !== null && tokens.drillmaster.cost !== null
      ? tokens.agent.cost + tokens.drillmaster.cost
      : !tokens.agent && hasTokenData && tokens.drillmaster.cost !== null
        ? tokens.drillmaster.cost
        : null

  return (
    <>
      <section aria-label="Measures" data-testid="item-measures" {...stylex.props(styles.card)}>
        <header {...stylex.props(styles.head)}>
          <h3 {...stylex.props(styles.heading)}>Measures</h3>
        </header>
        <div {...stylex.props(styles.grid)}>
          {measures.map((measure) => {
            const tone = toneOfMeasure(measures, measure.name)
            const count = countByMeasure.get(measure.name) ?? 0
            return (
              <div key={measure.name} data-testid="item-measure-tile" data-tip={measure.definition} tabIndex={0} {...stylex.props(styles.tile)}>
                <div {...stylex.props(styles.tileHead)}>
                  <span {...stylex.props(styles.pill, styles[tone])}>{measure.short}</span>
                  <span {...stylex.props(styles.tileLabel)}>{measure.name}</span>
                </div>
                <span {...stylex.props(styles.tileValue, !judged && styles.tileValueMuted, judged && count > 0 && VALUE_TONE[tone])}>
                  {judged ? count : '—'}
                </span>
                <span {...stylex.props(styles.tileSub)}>{judged ? (count === 1 ? '1 occurrence' : `${count} occurrences`) : 'not judged yet'}</span>
              </div>
            )
          })}

          <button
            type="button"
            data-testid="item-measure-cost"
            onClick={() => setCostOpen(true)}
            {...stylex.props(styles.tile, styles.tileButton)}
          >
            <div {...stylex.props(styles.tileHead)}>
              <span {...stylex.props(styles.tileLabel)}>cost</span>
              <span {...stylex.props(styles.tileCue)}>breakdown ›</span>
            </div>
            <span {...stylex.props(styles.tileValue, knownCost === null && styles.tileValueMuted)}>
              {knownCost !== null ? costInWords(knownCost) : '—'}
            </span>
            <span {...stylex.props(styles.tileSub)}>
              {hasTokenData
                ? tokensInWords(totalTokens)
                : tokens.partial.some((reason) => reason.includes('before Drillmaster'))
                  ? 'not tracked'
                  : 'no usage yet'}
            </span>
          </button>

          <div
            data-testid="item-measure-minutes"
            data-tip={
              metrics.timeEstimated
                ? 'Active working time (preview estimate from step timestamps until backend working_seconds is wired)'
                : 'Active working time between start/resume and stop/delivery'
            }
            tabIndex={0}
            {...stylex.props(styles.tile)}
          >
            <div {...stylex.props(styles.tileHead)}>
              <svg width="12" height="12" viewBox="0 0 14 14" aria-hidden {...stylex.props(styles.clockSvg)}>
                <circle cx="7" cy="7" r="5.5" />
                <path d="M7 4 V7.2 L9.2 8.5" />
              </svg>
              <span {...stylex.props(styles.tileLabel)}>time</span>
            </div>
            <span {...stylex.props(styles.tileValue, metrics.workingSeconds == null && styles.tileValueMuted)}>
              {formatDuration(metrics.workingSeconds)}
            </span>
            <span {...stylex.props(styles.tileSub)}>{page.status === 'active' ? 'active work so far' : 'active work'}</span>
          </div>
        </div>
      </section>
      {costOpen && (
        <CostBreakdownModal
          page={page}
          knownCost={knownCost}
          totalTokens={totalTokens}
          hasTokenData={hasTokenData}
          onClose={() => setCostOpen(false)}
        />
      )}
    </>
  )
}
