import * as stylex from '@stylexjs/stylex'
import type { ReactNode } from 'react'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import { InlineMarkdown } from '../Markdown'
import { WIDTH } from './geometry'

const TOP_BAR = '@media (max-width: 960px)'
const NARROW_KPI = '@media (max-width: 640px)'

const styles = stylex.create({
  column: {
    width: '100%',
    maxWidth: shape.pipelineWidth,
    marginInline: 'auto',
    paddingInline: { default: space.xxl, [TOP_BAR]: space.lg },
    paddingBottom: '96px',
  },
  firstScreen: {
    minHeight: { default: '100vh', [TOP_BAR]: `calc(100vh - ${shape.headerHeight})` },
    display: 'grid',
    gridTemplateRows: 'auto 1fr auto',
    alignItems: 'center',
    paddingTop: space.xl,
    paddingBottom: space.lg,
    rowGap: space.lg,
  },
  headerBlock: {
    display: 'grid',
    rowGap: space.md,
  },
  titleRow: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  eyebrow: {
    margin: 0,
    fontSize: '11.5px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.1em',
    textTransform: 'uppercase',
    color: colors.dim,
  },
  objective: {
    margin: 0,
    fontSize: '15px',
    fontWeight: font.weightBold,
    color: colors.line,
    lineHeight: 1.4,
  },
  summary: {
    margin: 0,
    fontFamily: font.mono,
    fontSize: font.sizeXs,
    fontWeight: font.weightMedium,
    color: colors.dim,
    fontVariantNumeric: 'tabular-nums',
  },
  kpiGrid: {
    display: 'grid',
    gridTemplateColumns: { default: 'repeat(4, minmax(0, 1fr))', [NARROW_KPI]: 'repeat(2, minmax(0, 1fr))' },
    gap: space.md,
  },
  kpiCard: {
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusLg,
    boxShadow: shape.shadow,
    paddingBlock: space.md,
    paddingInline: space.lg,
    display: 'grid',
    rowGap: '4px',
  },
  kpiCardSand: {
    borderColor: colors.sand,
    backgroundColor: colors.sandSoft,
  },
  kpiLabel: {
    fontSize: '11px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    color: colors.dim,
  },
  kpiLabelSand: {
    color: colors.sand,
  },
  kpiValue: {
    fontSize: '22px',
    fontWeight: font.weightHeavy,
    lineHeight: 1.15,
    fontVariantNumeric: 'tabular-nums',
    color: colors.line,
  },
  kpiNote: {
    fontSize: font.sizeXs,
    color: colors.dim,
    lineHeight: 1.35,
  },
  paperCard: {},
  walkSheet: {
    display: 'grid',
    rowGap: space.lg,
  },
  firstBottom: {
    justifySelf: 'center',
  },
  scrollCue: {
    fontFamily: font.sans,
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    letterSpacing: '0.06em',
    color: { default: colors.dim, ':hover': colors.line },
    backgroundColor: { default: colors.surface, ':hover': colors.surfaceBand },
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.rule, ':hover': colors.panelRule },
    borderRadius: '16px',
    paddingBlock: '6px',
    paddingInline: space.lg,
    cursor: 'pointer',
    boxShadow: shape.shadow,
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '2px',
  },
  drawing: { display: 'block', width: '100%', height: 'auto', overflow: 'visible', scrollMarginTop: space.lg },
})

export interface KpiStat {
  label: string
  value: string
  note: string
  sand?: boolean
}

/** The pipeline's one column; it scrolls until its end reaches the middle of the screen. */
export const PipelineColumn = ({ children }: { children: ReactNode }) => <div {...stylex.props(styles.column)}>{children}</div>

/** A screen of its own, so the overview never shares the view with the walkthrough. */
export const FirstScreen = ({
  children,
  testId,
  objective,
  summary,
  keyFormat,
  kpis = [],
  onScrollToSteps,
}: {
  children: ReactNode
  testId: string
  objective?: string
  summary?: string
  /** The format of a work item's key, under the objective. */
  keyFormat?: ReactNode
  kpis?: readonly KpiStat[]
  onScrollToSteps?: () => void
}) => (
  <section data-testid={testId} {...stylex.props(styles.firstScreen)}>
    <div {...stylex.props(styles.headerBlock)}>
      <div {...stylex.props(styles.titleRow)}>
        <p {...stylex.props(styles.eyebrow)}>Pipeline Route Card</p>
        {summary && (
          <p data-testid="workflow-summary" {...stylex.props(styles.summary)}>
            {summary}
          </p>
        )}
      </div>
      {objective && (
        <p data-testid="project-objective" {...stylex.props(styles.objective)}>
          <InlineMarkdown text={objective} />
        </p>
      )}
      {keyFormat}
      {kpis.length > 0 && (
        <div {...stylex.props(styles.kpiGrid)}>
          {kpis.map((kpi) => (
            <div key={kpi.label} {...stylex.props(styles.kpiCard, kpi.sand && styles.kpiCardSand)}>
              <span {...stylex.props(styles.kpiLabel, kpi.sand && styles.kpiLabelSand)}>{kpi.label}</span>
              <span {...stylex.props(styles.kpiValue)}>{kpi.value}</span>
              <span {...stylex.props(styles.kpiNote)}>{kpi.note}</span>
            </div>
          ))}
        </div>
      )}
    </div>
    <div {...stylex.props(styles.paperCard)}>{children}</div>
    <div {...stylex.props(styles.firstBottom)}>
      {onScrollToSteps && (
        <button type="button" onClick={onScrollToSteps} {...stylex.props(styles.scrollCue)}>
          scroll for steps ↓
        </button>
      )}
    </div>
  </section>
)

export const WalkSheet = ({ children }: { children: ReactNode }) => <div {...stylex.props(styles.walkSheet)}>{children}</div>

export const Drawing = ({ height, children, testId, id, label }: { height: number; children: ReactNode; testId?: string; id?: string; label?: string }) => (
  <svg viewBox={`0 0 ${WIDTH} ${height}`} data-testid={testId} id={id} role="group" aria-label={label} {...stylex.props(styles.drawing)}>
    {children}
  </svg>
)
