import * as stylex from '@stylexjs/stylex'
import type { KeyboardEvent, MouseEvent } from 'react'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import type { WorkflowPage, WorkflowPageStage } from '../../types'
import type { MeasurePill } from '../../ui/workflow/marks'
import { InlineMarkdown } from '../../ui/Markdown'
import { describeItems, IN_THIS_STAGE, NO_STEP_COVERS, NO_STEP_ROW_NAME, pillsOf, stageAnchorId, type OpenItems } from './describe'

const ROW_GRID = 'minmax(0, 1fr) 48px minmax(0, 1fr)'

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
    display: 'grid',
    gridTemplateColumns: ROW_GRID,
    columnGap: space.md,
    alignItems: 'center',
    paddingBlock: space.sm,
    paddingInline: space.xl,
    backgroundColor: colors.surfaceBand,
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.rule,
    color: colors.dim,
    fontSize: '11px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.09em',
    textTransform: 'uppercase',
  },
  headLeft: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    columnGap: space.md,
    alignItems: 'center',
  },
  headEnd: { textAlign: 'end', whiteSpace: 'nowrap' },
  headCenter: { textAlign: 'center' },
  rowLeft: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    columnGap: space.md,
    alignItems: 'center',
    minWidth: 0,
  },
  row: {
    display: 'grid',
    gridTemplateColumns: ROW_GRID,
    columnGap: space.md,
    alignItems: 'stretch',
    paddingInline: space.xl,
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.rule,
    backgroundColor: { default: 'transparent', ':hover': colors.surfaceBand },
    cursor: 'pointer',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '-2px',
  },
  staticRow: {
    display: 'grid',
    gridTemplateColumns: ROW_GRID,
    columnGap: space.md,
    alignItems: 'stretch',
    paddingInline: space.xl,
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.rule,
  },
  deliveryRow: {
    display: 'grid',
    gridTemplateColumns: ROW_GRID,
    columnGap: space.md,
    alignItems: 'stretch',
    paddingInline: space.xl,
    backgroundColor: colors.surfaceBand,
  },
  stageCol: {
    paddingBlock: space.md,
    display: 'grid',
    gridTemplateColumns: '32px minmax(0, 1fr)',
    columnGap: space.md,
    alignItems: 'baseline',
  },
  stageNum: {
    fontFamily: font.mono,
    fontSize: font.sizeSm,
    fontWeight: font.weightHeavy,
    color: colors.dim,
    letterSpacing: '0.06em',
  },
  stageBody: {
    display: 'grid',
    rowGap: '3px',
    minWidth: 0,
  },
  stageTitleLine: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.sm,
  },
  stageName: {
    fontSize: '16px',
    fontWeight: font.weightHeavy,
    color: colors.line,
  },
  stagePurpose: {
    margin: 0,
    fontSize: font.sizeSm,
    color: colors.dim,
    lineHeight: 1.4,
  },
  stageMeta: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '6px',
    paddingTop: '2px',
  },
  metaChip: {
    fontFamily: font.mono,
    fontSize: '11px',
    fontWeight: font.weightBold,
    color: colors.dim,
    backgroundColor: colors.surfaceBand,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: '4px',
    paddingInline: '6px',
    paddingBlock: '1px',
  },
  metaChipOwner: {
    color: colors.sand,
    backgroundColor: colors.sandSoft,
    borderColor: colors.sand,
  },
  itemsCol: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: space.xs,
    paddingBlock: space.md,
  },
  trackCol: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '64px',
  },
  trackLine: {
    position: 'absolute',
    left: '50%',
    top: 0,
    bottom: 0,
    width: '2.5px',
    transform: 'translateX(-50%)',
    backgroundColor: colors.line,
  },
  trackLineTopHalf: {
    bottom: '50%',
  },
  trackDotted: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    bottom: 0,
    width: 0,
    transform: 'translateX(-50%)',
    borderLeftWidth: '2.5px',
    borderLeftStyle: 'dotted',
    borderLeftColor: colors.dim,
  },
  hub: {
    position: 'relative',
    zIndex: 1,
    width: '12px',
    height: '12px',
    borderRadius: '50%',
    backgroundColor: colors.surface,
    borderWidth: '2.5px',
    borderStyle: 'solid',
    borderColor: colors.line,
  },
  hubActive: {
    backgroundColor: colors.line,
  },
  deliveryBar: {
    position: 'relative',
    zIndex: 1,
    width: '28px',
    height: '4px',
    borderRadius: '2px',
    backgroundColor: colors.dim,
  },
  measuresCol: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: '6px',
    paddingBlock: space.md,
  },
  itemPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    height: '26px',
    paddingInline: '10px',
    borderRadius: '13px',
    backgroundColor: { default: colors.surface, ':hover': colors.line },
    color: { default: colors.line, ':hover': colors.surface },
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.line,
    fontFamily: font.sans,
    fontSize: font.sizeSm,
    fontWeight: font.weightHeavy,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '2px',
  },
  itemDot: {
    width: '7px',
    height: '7px',
    borderRadius: '50%',
    backgroundColor: 'currentColor',
  },
  measurePill: {
    display: 'inline-flex',
    alignItems: 'center',
    height: '26px',
    paddingInline: '10px',
    borderRadius: '13px',
    borderWidth: '2px',
    borderStyle: 'solid',
    fontFamily: font.sans,
    fontSize: font.sizeSm,
    fontWeight: font.weightHeavy,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '2px',
  },
  orange: { borderColor: colors.orange, color: colors.orange, backgroundColor: 'rgb(194 65 12 / 0.08)' },
  rose: { borderColor: colors.rose, color: colors.rose, backgroundColor: 'rgb(190 24 93 / 0.08)' },
  violet: { borderColor: colors.violet, color: colors.violet, backgroundColor: 'rgb(109 40 217 / 0.08)' },
  sky: { borderColor: colors.sky, color: colors.sky, backgroundColor: 'rgb(3 105 161 / 0.08)' },
  old: { borderColor: colors.dim, borderStyle: 'dashed', color: colors.dim, backgroundColor: colors.surfaceBand },
  quietLabel: {
    paddingBlock: space.md,
    alignSelf: 'center',
    color: colors.dim,
    fontSize: font.sizeSm,
    fontWeight: font.weightBold,
  },
})

const onEnterOrSpace = (run: () => void) => (event: KeyboardEvent) => {
  if (event.key !== 'Enter' && event.key !== ' ') return
  event.preventDefault()
  run()
}

function stopClick(fn: (point: { x: number; y: number }) => void) {
  return (event: MouseEvent) => {
    event.stopPropagation()
    fn({ x: event.clientX, y: event.clientY })
  }
}

function MeasureButton({ pill }: { pill: MeasurePill }) {
  const open = pill.onOpen
  return (
    <button
      type="button"
      data-testid="measure-pill"
      data-measure={pill.measure}
      data-tip={pill.tip}
      aria-label={pill.tip}
      onClick={open ? stopClick(open) : undefined}
      onKeyDown={(event) => {
        if (!open || (event.key !== 'Enter' && event.key !== ' ')) return
        event.stopPropagation()
        event.preventDefault()
        const box = event.currentTarget.getBoundingClientRect()
        open({ x: box.right, y: box.bottom })
      }}
      {...stylex.props(styles.measurePill, styles[pill.tone])}
    >
      {pill.short} {pill.count}
    </button>
  )
}

function stageBadges(stage: WorkflowPageStage) {
  const hasOwner = stage.steps.some((step) => step.gate === 'owner')
  const hasReview = stage.steps.some((step) => step.gate === 'drillmaster')
  const ruleCount = stage.steps.reduce((sum, step) => sum + step.process.rules.length, 0)
  return { hasOwner, hasReview, ruleCount }
}

/** Rich Swiss railway timetable overview of every stage, active work items, and measured friction. */
export function Overview({ page, openItems, openDelivered }: { page: WorkflowPage; openItems: OpenItems; openDelivered: () => void }) {
  return (
    <div data-testid="workflow-overview" role="group" aria-label="overview of the pipeline" {...stylex.props(styles.card)}>
      <div aria-hidden {...stylex.props(styles.head)}>
        <div {...stylex.props(styles.headLeft)}>
          <span>Stage &amp; Purpose</span>
          <span {...stylex.props(styles.headEnd)}>Work items</span>
        </div>
        <span {...stylex.props(styles.headCenter)}>Line</span>
        <span>Measures</span>
      </div>
      {page.stages.map((stage) => {
        const jump = () => document.getElementById(stageAnchorId(stage.n))?.scrollIntoView({ block: 'start' })
        const pills = pillsOf(page.measures, stage.marks, IN_THIS_STAGE, openItems)
        const { hasOwner, hasReview, ruleCount } = stageBadges(stage)
        const active = stage.here_now.length > 0
        return (
          <div
            key={stage.guid}
            data-testid="stage-row"
            role="link"
            tabIndex={0}
            aria-label={`go to stage ${stage.n}, ${stage.name}`}
            onClick={jump}
            onKeyDown={onEnterOrSpace(jump)}
            {...stylex.props(styles.row)}
          >
            <div {...stylex.props(styles.rowLeft)}>
              <div {...stylex.props(styles.stageCol)}>
                <span {...stylex.props(styles.stageNum)}>{String(stage.n).padStart(2, '0')}</span>
                <div {...stylex.props(styles.stageBody)}>
                  <div {...stylex.props(styles.stageTitleLine)}>
                    <span {...stylex.props(styles.stageName)}>{stage.name}</span>
                  </div>
                  {stage.purpose && (
                    <p {...stylex.props(styles.stagePurpose)}>
                      <InlineMarkdown text={stage.purpose} />
                    </p>
                  )}
                  <div {...stylex.props(styles.stageMeta)}>
                    <span {...stylex.props(styles.metaChip)}>
                      {stage.steps.length} {stage.steps.length === 1 ? 'step' : 'steps'}
                    </span>
                    {ruleCount > 0 && (
                      <span {...stylex.props(styles.metaChip)}>
                        {ruleCount} {ruleCount === 1 ? 'rule' : 'rules'}
                      </span>
                    )}
                    {hasReview && <span {...stylex.props(styles.metaChip)}>◉ review</span>}
                    {hasOwner && <span {...stylex.props(styles.metaChip, styles.metaChipOwner)}>◆ owner</span>}
                  </div>
                </div>
              </div>

              <div {...stylex.props(styles.itemsCol)}>
                {active && (
                  <button
                    type="button"
                    data-testid="item-box"
                    data-tip={describeItems(stage.here_now, 'here now')}
                    aria-label={describeItems(stage.here_now, 'here now')}
                    onClick={stopClick((point) => openItems('here now', stage.here_now, point))}
                    onKeyDown={(event) => {
                      if (event.key !== 'Enter' && event.key !== ' ') return
                      event.stopPropagation()
                      event.preventDefault()
                      const box = event.currentTarget.getBoundingClientRect()
                      openItems('here now', stage.here_now, { x: box.right, y: box.bottom })
                    }}
                    {...stylex.props(styles.itemPill)}
                  >
                    <span>{stage.here_now.length}</span>
                    <span aria-hidden {...stylex.props(styles.itemDot)} />
                  </button>
                )}
              </div>
            </div>

            <div aria-hidden {...stylex.props(styles.trackCol)}>
              <span {...stylex.props(styles.trackLine)} />
              <span {...stylex.props(styles.hub, active && styles.hubActive)} />
            </div>

            <div {...stylex.props(styles.measuresCol)}>
              {pills.map((pill) => (
                <MeasureButton key={pill.measure} pill={pill} />
              ))}
            </div>
          </div>
        )
      })}

      {page.no_step.length > 0 && (
        <div data-testid="no-step-row" {...stylex.props(styles.staticRow)}>
          <div {...stylex.props(styles.rowLeft)}>
            <div {...stylex.props(styles.quietLabel)}>{NO_STEP_ROW_NAME}</div>
            <div {...stylex.props(styles.itemsCol)} />
          </div>
          <div aria-hidden {...stylex.props(styles.trackCol)}>
            <span {...stylex.props(styles.trackLine)} />
          </div>
          <div {...stylex.props(styles.measuresCol)}>
            {pillsOf(page.measures, page.no_step, NO_STEP_COVERS, openItems).map((pill) => (
              <MeasureButton key={pill.measure} pill={pill} />
            ))}
          </div>
        </div>
      )}

      <div {...stylex.props(styles.deliveryRow)}>
        <div {...stylex.props(styles.rowLeft)}>
          <div {...stylex.props(styles.quietLabel)}>delivered</div>
          <div {...stylex.props(styles.itemsCol)}>
            {page.waiting_to_deliver.length > 0 && (
              <button
                type="button"
                data-testid="item-box"
                data-tip={describeItems(page.waiting_to_deliver, 'waiting to be delivered')}
                aria-label={describeItems(page.waiting_to_deliver, 'waiting to be delivered')}
                onClick={stopClick((point) => openItems('waiting to be delivered', page.waiting_to_deliver, point))}
                {...stylex.props(styles.itemPill)}
              >
                <span>{page.waiting_to_deliver.length}</span>
                <span aria-hidden {...stylex.props(styles.itemDot)} />
              </button>
            )}
            {page.delivered > 0 && (
              <button
                type="button"
                data-testid="delivered"
                data-tip={`${page.delivered} work items delivered`}
                aria-label={`${page.delivered} work items delivered`}
                onClick={openDelivered}
                {...stylex.props(styles.itemPill)}
              >
                <span>{page.delivered}</span>
                <span aria-hidden {...stylex.props(styles.itemDot)} />
              </button>
            )}
          </div>
        </div>
        <div aria-hidden {...stylex.props(styles.trackCol)}>
          <span {...stylex.props(styles.trackLine, styles.trackLineTopHalf)} />
          <span {...stylex.props(styles.trackDotted)} />
          <span {...stylex.props(styles.deliveryBar)} />
        </div>
        <div {...stylex.props(styles.measuresCol)} />
      </div>
    </div>
  )
}
