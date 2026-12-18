import * as stylex from '@stylexjs/stylex'
import type { KeyboardEvent, MouseEvent, ReactNode } from 'react'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import { stopKindOf, type StopKind } from '../../ui/workflow/marks'
import { ConditionTags } from '../../ui/LabelTag'
import { hashCondition } from '../labelWords'
import { conditionTokensOf } from './StageWalk'
import { GateStop, TrackRail, trackSpecsOf } from './StepProcess'

export const PIPELINE_ROW_GRID = 'minmax(0, 1fr) 72px minmax(0, 1.08fr)'

const STOP_TIPS: Record<StopKind, string> = {
  always: 'Always runs',
  if: 'Runs only when condition holds',
  approve: 'Owner approves it',
  review: 'Drillmaster reviews it',
}

export interface PipelineStepItem {
  guid: string
  n: number
  name: string
  gate: 'self' | 'drillmaster' | 'owner'
  if: string | null
  when: string | null
  alternative: { input: string; value: string } | null
  /** The labels its condition reads, so its words tag `user visible` as `#user_visible`. */
  labels?: readonly { name: string }[]
  /** Work-item progression state. Omit on Overview (always lit). */
  status?: 'passed' | 'skipped' | 'here' | 'ahead'
  statusNote?: { text: string; tone?: 'dim' | 'sand' } | null
  leftBadges?: ReactNode
  onClick?: () => void
  testId?: string
}

export interface PipelineStageItem {
  guid: string
  n: number
  name: string
  anchorId?: string
  when?: string | null
  hubActive?: boolean
  /** True when the entire stage has not been reached yet (work-item view). */
  allAhead?: boolean
  collapsedLeft?: ReactNode
  collapsedRight?: ReactNode
  onShowStage?: () => void
  /** Optional quiet sub-line rendered directly underneath the stage name (e.g. stage working time & cost). */
  sub?: ReactNode
  waitingRow?: {
    count: number
    tip: string
    onClick: (point: { x: number; y: number }) => void
  } | null
  steps: PipelineStepItem[]
  testId?: string
}

export interface PipelineDeliveryItem {
  left?: ReactNode
  right?: ReactNode
  reached: boolean
  onClick?: () => void
  expanded?: boolean
  ariaLabel?: string
  testId?: string
  below?: ReactNode
}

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
    gridTemplateColumns: PIPELINE_ROW_GRID,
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
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: space.md,
  },
  headCenter: {
    justifySelf: 'center',
    textAlign: 'center',
    whiteSpace: 'nowrap',
  },
  headRight: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: space.md,
  },
  toggleAllBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    height: '26px',
    fontFamily: font.sans,
    fontSize: '11.5px',
    fontWeight: font.weightBold,
    letterSpacing: '0.01em',
    textTransform: 'none',
    color: { default: colors.dim, ':hover': colors.line },
    backgroundColor: { default: colors.ground, ':hover': colors.surface },
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.rule, ':hover': colors.panelRule },
    boxShadow: { default: 'none', ':hover': '0 1px 2px rgb(23 26 24 / 0.10)' },
    borderRadius: '12px',
    paddingInline: '9px',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '1px',
  },
  toggleAllSvg: {
    display: 'block',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '1.6px',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  },
  stageGroup: {
    position: 'relative',
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.rule,
  },
  stageGroupCollapsible: {
    cursor: 'pointer',
    userSelect: 'none',
    position: 'relative',
    zIndex: { default: 0, ':hover': 1 },
    boxShadow: { default: 'none', ':hover': `inset 3px 0 0 0 ${colors.panelRule}` },
  },
  stageRow: {
    display: 'grid',
    gridTemplateColumns: PIPELINE_ROW_GRID,
    columnGap: space.md,
    alignItems: 'stretch',
    paddingInline: space.xl,
    minHeight: '48px',
  },
  rowLeft: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    columnGap: space.md,
    alignItems: 'center',
    minWidth: 0,
  },
  stageCol: {
    paddingBlock: '12px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: space.sm,
    justifySelf: 'start',
    minWidth: 0,
  },
  stageColCompact: {
    paddingBlock: 0,
  },
  stageToggleBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '3px',
    borderRadius: '3px',
  },
  chevron: {
    fontFamily: font.sans,
    fontSize: '12px',
    color: colors.dim,
    lineHeight: 1,
    userSelect: 'none',
    width: '14px',
    textAlign: 'left',
  },
  stageNum: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontFamily: font.mono,
    fontSize: '11.5px',
    fontWeight: font.weightHeavy,
    lineHeight: 1,
    height: '20px',
    minWidth: '28px',
    color: colors.dim,
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.panelRule,
    borderRadius: '4px',
    paddingInline: '5px',
    fontVariantNumeric: 'tabular-nums',
    flexShrink: 0,
  },
  stageName: {
    fontSize: '16px',
    fontWeight: font.weightHeavy,
    color: colors.line,
    lineHeight: '20px',
    position: 'relative',
    top: '-1.5px',
  },
  stageNameBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: space.sm,
    paddingBlock: '2px',
    paddingInline: '6px',
    marginBlock: '-2px',
    marginInline: '-6px',
    borderWidth: 0,
    backgroundColor: { default: 'transparent', ':hover': colors.surfaceBand },
    boxShadow: { default: 'none', ':hover': `0 0 0 1px ${colors.panelRule}` },
    fontFamily: font.sans,
    color: colors.line,
    cursor: 'pointer',
    textAlign: 'left',
    borderRadius: shape.radiusSm,
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '2px',
  },
  stageNameStatic: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: space.sm,
  },
  stageOpenAnchor: {
    position: 'absolute',
    top: 0,
    left: space.xl,
    minHeight: '48px',
    zIndex: 2,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
  },
  stageOpenAnchorWithSub: {
    paddingTop: '12px',
    justifyContent: 'flex-start',
  },
  stageColWrap: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    paddingBlock: '10px',
    minWidth: 0,
  },
  stageSub: {
    paddingLeft: '36px',
    marginTop: '2px',
    fontSize: '12px',
    fontWeight: font.weightMedium,
    fontVariantNumeric: 'tabular-nums',
    color: colors.dim,
    lineHeight: 1.3,
    whiteSpace: 'nowrap',
  },
  stageSubCollapsible: {
    paddingLeft: '58px',
  },
  stepRowSingleWithSub: {
    minHeight: '60px',
  },
  leftBadges: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: '6px',
    paddingBlock: '10px',
  },
  rightStack: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: space.sm,
    paddingBlock: '10px',
    minWidth: 0,
  },
  trackCol: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '48px',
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
  trackAhead: {
    backgroundColor: colors.notReached,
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
  stepsList: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
  },
  waitingRow: {
    display: 'grid',
    gridTemplateColumns: PIPELINE_ROW_GRID,
    columnGap: space.md,
    alignItems: 'stretch',
    paddingInline: space.xl,
    minHeight: '48px',
  },
  waitingLeft: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: '6px',
    paddingBlock: '8px',
  },
  waitingPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    height: '24px',
    paddingLeft: '10px',
    paddingRight: '8px',
    borderRadius: '12px',
    backgroundColor: { default: colors.surface, ':hover': colors.surfaceBand },
    color: { default: colors.dim, ':hover': colors.line },
    borderWidth: '1.5px',
    borderStyle: 'dashed',
    borderColor: { default: colors.dim, ':hover': colors.line },
    fontFamily: font.sans,
    fontSize: font.sizeSm,
    fontWeight: font.weightHeavy,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '2px',
  },
  waitingDot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    borderWidth: '1.8px',
    borderStyle: 'solid',
    borderColor: 'currentColor',
    backgroundColor: 'transparent',
    boxSizing: 'border-box',
  },
  waitingNode: {
    position: 'relative',
    zIndex: 1,
    width: '10px',
    height: '10px',
    borderRadius: '50%',
    backgroundColor: colors.surface,
    borderWidth: '2px',
    borderStyle: 'solid',
    borderColor: colors.dim,
    boxSizing: 'border-box',
    cursor: 'help',
  },
  waitingLabel: {
    display: 'flex',
    alignItems: 'center',
    paddingBlock: '8px',
    paddingLeft: '42px',
    fontSize: font.sizeSm,
    fontWeight: font.weightMedium,
    color: colors.dim,
  },
  stepRow: {
    display: 'grid',
    gridTemplateColumns: PIPELINE_ROW_GRID,
    columnGap: space.md,
    alignItems: 'stretch',
    paddingInline: space.xl,
    minHeight: '48px',
  },
  stepRowSiding: {
    minHeight: '68px',
  },
  stepRowAltLast: {
    minHeight: '62px',
  },
  leftCell: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    justifyContent: 'flex-end',
    gap: '6px',
    paddingTop: '10px',
    paddingBottom: space.sm,
  },
  leftCellMain: {
    paddingTop: '12px',
    paddingBottom: '12px',
  },
  leftCellFork: {
    paddingTop: '18px',
  },
  leftCellSiding: {
    paddingTop: '20px',
  },
  rightCell: {
    display: 'grid',
    rowGap: '2px',
    alignContent: 'start',
    paddingTop: '11px',
    paddingBottom: space.sm,
    minWidth: 0,
  },
  rightCellMain: {
    paddingTop: '14px',
    paddingBottom: '14px',
  },
  rightCellFork: {
    paddingTop: '19px',
  },
  rightCellSiding: {
    paddingTop: '21px',
  },
  stepNum: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    justifySelf: 'start',
    fontFamily: font.mono,
    fontSize: '11.5px',
    fontWeight: font.weightHeavy,
    lineHeight: 1,
    height: '20px',
    minWidth: '32px',
    color: colors.dim,
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.panelRule,
    borderRadius: '4px',
    paddingInline: '5px',
    fontVariantNumeric: 'tabular-nums',
  },
  stepNumFaded: {
    opacity: 0.45,
  },
  stepTitleLine: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: '7px',
    rowGap: '3px',
    minWidth: 0,
  },
  stepNameBtn: {
    display: 'inline-grid',
    gridTemplateColumns: '34px auto',
    columnGap: space.sm,
    alignItems: 'center',
    paddingBlock: '2px',
    paddingInline: '6px',
    marginBlock: '-2px',
    marginInline: '-6px',
    borderWidth: 0,
    backgroundColor: { default: 'transparent', ':hover': colors.surfaceBand },
    boxShadow: { default: 'none', ':hover': `0 0 0 1px ${colors.panelRule}` },
    fontFamily: font.sans,
    fontSize: '15px',
    fontWeight: font.weightHeavy,
    color: colors.line,
    lineHeight: '20px',
    textAlign: 'left',
    cursor: 'pointer',
    borderRadius: shape.radiusSm,
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '2px',
  },
  stepNameText: {
    position: 'relative',
    top: '-1px',
  },
  stepNameFaded: {
    color: { default: colors.dim, ':hover': colors.line },
    fontWeight: font.weightMedium,
    opacity: { default: 0.65, ':hover': 1 },
  },
  stepNameAhead: {
    color: { default: colors.dim, ':hover': colors.line },
    fontWeight: font.weightMedium,
  },
  stepStatusNote: {
    paddingLeft: '42px',
    fontSize: font.sizeXs,
    fontWeight: font.weightMedium,
    color: colors.dim,
    lineHeight: 1.35,
  },
  stepStatusSand: {
    color: colors.sand,
    fontWeight: font.weightBold,
  },
  stopWrap: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'help',
    borderRadius: '4px',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.line}` },
    outlineOffset: '2px',
  },
  stopFaded: {
    opacity: 0.3,
  },
  stopAhead: {
    opacity: 0.45,
  },
  deliveryRow: {
    display: 'grid',
    gridTemplateColumns: PIPELINE_ROW_GRID,
    columnGap: space.md,
    alignItems: 'stretch',
    paddingInline: space.xl,
    backgroundColor: colors.surfaceBand,
  },
  deliveryRowClickable: {
    cursor: 'pointer',
    backgroundColor: { default: colors.surfaceBand, ':hover': colors.ground },
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '-2px',
  },
  deliveryBar: {
    position: 'relative',
    zIndex: 1,
    width: '28px',
    height: '4px',
    borderRadius: '2px',
    backgroundColor: colors.dim,
  },
  deliveryBarAhead: {
    backgroundColor: colors.notReached,
  },
  deliveryBelow: {
    paddingBlock: space.md,
    backgroundColor: colors.surface,
    borderTopWidth: shape.borderWidth,
    borderTopStyle: 'solid',
    borderTopColor: colors.rule,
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

const lineToneAbove = (status?: PipelineStepItem['status']): 'lit' | 'ahead' => (status === 'ahead' ? 'ahead' : 'lit')
const lineToneBelow = (status?: PipelineStepItem['status']): 'lit' | 'ahead' => (!status || status === 'passed' || status === 'skipped' ? 'lit' : 'ahead')
const stepRailTone = (status?: PipelineStepItem['status']): 'lit' | 'faded' | 'ahead' => (status === 'skipped' ? 'faded' : status === 'ahead' ? 'ahead' : 'lit')

/**
 * Unified center-track Swiss railway timetable shared by Overview (`collapsible=true`)
 * and Work Item (`collapsible=false`, always folded out):
 * - Clicking any stage row background (or chevron) folds/unfolds the stage.
 * - Clicking the stage name text opens the stage popup (`StageModal`).
 * - Clicking the step name text opens the step popup (`StepModal`).
 */
export function PipelineBoard({
  stages,
  delivery,
  collapsible,
  openStages,
  onToggleStage,
  onToggleAllStages,
  headerLeft,
  headerRight,
  testId,
  ariaLabel,
}: {
  stages: readonly PipelineStageItem[]
  delivery: PipelineDeliveryItem
  collapsible: boolean
  openStages?: ReadonlySet<string>
  onToggleStage?: (guid: string) => void
  onToggleAllStages?: () => void
  headerLeft?: ReactNode
  headerRight?: ReactNode
  testId: string
  ariaLabel: string
}) {
  const allOpen = collapsible && stages.length > 0 && stages.every((stage) => openStages?.has(stage.guid))

  return (
    <div data-testid={testId} role="group" aria-label={ariaLabel} {...stylex.props(styles.card)}>
      <div {...stylex.props(styles.head)}>
        <div {...stylex.props(styles.headLeft)}>{headerLeft}</div>
        <span aria-hidden {...stylex.props(styles.headCenter)}>Workflow</span>
        <div {...stylex.props(styles.headRight)}>
          {headerRight}
          {collapsible && onToggleAllStages && stages.length > 0 && (
            <button type="button" data-testid="toggle-all-stages" onClick={onToggleAllStages} {...stylex.props(styles.toggleAllBtn)}>
              <svg width="12" height="12" viewBox="0 0 14 14" aria-hidden {...stylex.props(styles.toggleAllSvg)}>
                {allOpen ? (
                  <>
                    <path d="M4 2.5 L7 5.5 L10 2.5" />
                    <path d="M4 11.5 L7 8.5 L10 11.5" />
                  </>
                ) : (
                  <>
                    <path d="M4 5 L7 2 L10 5" />
                    <path d="M4 9 L7 12 L10 9" />
                  </>
                )}
              </svg>
              <span>{allOpen ? 'collapse all' : 'expand all'}</span>
            </button>
          )}
        </div>
      </div>

      {stages.map((stage) => {
        const isOpen = !collapsible || Boolean(openStages?.has(stage.guid))
        const toggle = () => onToggleStage?.(stage.guid)
        const trackSpecs = trackSpecsOf(stage.steps.map((step) => ({ kind: 'step' as const, step })))

        const hasStageSub = isOpen && Boolean(stage.sub)
        const stageHeading = (
          <div {...stylex.props(styles.stageCol, hasStageSub && styles.stageColCompact)}>
            {collapsible && (
              <button
                type="button"
                data-testid="stage-toggle"
                aria-expanded={isOpen}
                aria-label={`stage ${stage.n}, ${stage.name}`}
                onClick={(event) => {
                  event.stopPropagation()
                  toggle()
                }}
                {...stylex.props(styles.stageToggleBtn)}
              >
                <span aria-hidden {...stylex.props(styles.chevron)}>
                  {isOpen ? '▾' : '▸'}
                </span>
              </button>
            )}
            {stage.onShowStage ? (
              <button
                type="button"
                data-testid="show-stage-button"
                aria-label={`open stage ${stage.n}, ${stage.name}`}
                onClick={(event) => {
                  event.stopPropagation()
                  stage.onShowStage!()
                }}
                {...stylex.props(styles.stageNameBtn)}
              >
                <span {...stylex.props(styles.stageNum)}>{String(stage.n).padStart(2, '0')}</span>
                <span {...stylex.props(styles.stageName)}>{stage.name}</span>
              </button>
            ) : (
              <span {...stylex.props(styles.stageNameStatic)}>
                <span {...stylex.props(styles.stageNum)}>{String(stage.n).padStart(2, '0')}</span>
                <span {...stylex.props(styles.stageName)}>{stage.name}</span>
              </span>
            )}
          </div>
        )

        const stepsList = (
          <ol {...stylex.props(styles.stepsList)} aria-label={`steps of stage ${stage.n}, ${stage.name}`}>
            {stage.waitingRow && (
              <li data-testid="stage-waiting-row" {...stylex.props(styles.waitingRow)}>
                <div {...stylex.props(styles.waitingLeft)}>
                  <button
                    type="button"
                    data-testid="item-box"
                    data-state="waiting"
                    data-tip={stage.waitingRow.tip}
                    aria-label={stage.waitingRow.tip}
                    onClick={stopClick(stage.waitingRow.onClick)}
                    onKeyDown={(event) => {
                      if (event.key !== 'Enter' && event.key !== ' ') return
                      event.stopPropagation()
                      event.preventDefault()
                      const box = event.currentTarget.getBoundingClientRect()
                      stage.waitingRow!.onClick({ x: box.right, y: box.bottom })
                    }}
                    {...stylex.props(styles.waitingPill)}
                  >
                    <span>{stage.waitingRow.count}</span>
                    <span aria-hidden {...stylex.props(styles.waitingDot)} />
                  </button>
                </div>
                <div {...stylex.props(styles.trackCol)}>
                  <span aria-hidden {...stylex.props(styles.trackLine)} />
                  <span
                    data-tip="Waiting to start this stage"
                    aria-label="Waiting to start this stage"
                    role="img"
                    tabIndex={0}
                    onClick={(event) => event.stopPropagation()}
                    {...stylex.props(styles.waitingNode)}
                  />
                </div>
                <div {...stylex.props(styles.waitingLabel)}>Waiting</div>
              </li>
            )}

            {stage.steps.map((step, index) => {
              const spec = trackSpecs[index]!
              const kind = stopKindOf(step)
              const stopTip = step.when ? `${STOP_TIPS[kind]}: ${hashCondition(step.when, step.labels)}` : STOP_TIPS[kind]
              const isMain = spec.mode === 'main' || spec.mode === 'removed'
              const isSiding = spec.mode === 'siding'
              const isForkTop = spec.mode === 'alt-first' || spec.mode === 'alt-mid'
              const isBranch = spec.mode === 'alt-first' || spec.mode === 'alt-mid' || spec.mode === 'alt-last'
              const condTokens = conditionTokensOf(step, isBranch)
              const condTip = step.when ? `only when ${hashCondition(step.when, step.labels)}` : undefined
              const isSkipped = step.status === 'skipped'
              const isAhead = step.status === 'ahead'

              let altBypassLit: boolean | undefined
              let altLeftLit: boolean | undefined
              let altRightLit: boolean | undefined
              if (isBranch && step.status !== undefined) {
                let start = index
                while (start > 0 && trackSpecs[start]!.mode !== 'alt-first') start -= 1
                let end = index
                while (end + 1 < stage.steps.length && trackSpecs[end]!.mode !== 'alt-last') end += 1
                const groupSteps = stage.steps.slice(start, end + 1)
                const firstTaken = stage.steps[start]!.status === 'passed' || stage.steps[start]!.status === 'here'
                const lastTaken = stage.steps[end]!.status === 'passed' || stage.steps[end]!.status === 'here'
                const midTaken = stage.steps.slice(start + 1, end).some((s) => s.status === 'passed' || s.status === 'here')
                const allSkippedInGroup = groupSteps.every((s) => s.status === 'skipped')
                altBypassLit = allSkippedInGroup
                altLeftLit = firstTaken || (spec.mode !== 'alt-first' && midTaken)
                altRightLit = lastTaken || (spec.mode === 'alt-first' && midTaken)
              }

              return (
                <li
                  key={step.guid}
                  {...stylex.props(
                    styles.stepRow,
                    isSiding && styles.stepRowSiding,
                    spec.mode === 'alt-last' && styles.stepRowAltLast,
                    hasStageSub && stage.steps.length <= 1 && styles.stepRowSingleWithSub,
                  )}
                >
                  <div {...stylex.props(styles.leftCell, isMain && styles.leftCellMain, isForkTop && styles.leftCellFork, isSiding && styles.leftCellSiding)}>
                    {step.leftBadges}
                  </div>

                  <TrackRail
                    spec={spec}
                    testId="workflow-track"
                    showLeader
                    compact
                    toneAbove={lineToneAbove(step.status)}
                    toneBelow={lineToneBelow(step.status)}
                    stepTone={stepRailTone(step.status)}
                    bypassRailLit={altBypassLit}
                    leftRailLit={altLeftLit}
                    rightRailLit={altRightLit}
                    stop={
                      <span
                        data-testid="stop"
                        data-kind={kind}
                        data-reached={step.status}
                        data-tip={stopTip}
                        aria-label={stopTip}
                        role="img"
                        tabIndex={0}
                        onClick={(event) => event.stopPropagation()}
                        {...stylex.props(styles.stopWrap, isSkipped && styles.stopFaded, isAhead && styles.stopAhead)}
                      >
                        <GateStop kind={kind} size={18} tip={null} />
                      </span>
                    }
                  />

                  <div {...stylex.props(styles.rightCell, isMain && styles.rightCellMain, isForkTop && styles.rightCellFork, isSiding && styles.rightCellSiding)}>
                    <div {...stylex.props(styles.stepTitleLine)}>
                      <button
                        type="button"
                        data-testid={step.testId ?? 'walk-step'}
                        aria-label={`${stage.n}.${step.n} ${step.name}`}
                        onClick={(event) => {
                          event.stopPropagation()
                          step.onClick?.()
                        }}
                        {...stylex.props(
                          styles.stepNameBtn,
                          isSkipped && styles.stepNameFaded,
                          isAhead && styles.stepNameAhead,
                        )}
                      >
                        <span {...stylex.props(styles.stepNum, (isSkipped || isAhead) && styles.stepNumFaded)}>
                          {stage.n}.{step.n}
                        </span>
                        <span {...stylex.props(styles.stepNameText)}>{step.name}</span>
                      </button>
                      {condTokens.length > 0 && <ConditionTags tokens={condTokens} tip={condTip} testId="step-note" />}
                    </div>
                    {step.statusNote && (
                      <span {...stylex.props(styles.stepStatusNote, step.statusNote.tone === 'sand' && styles.stepStatusSand)}>
                        {step.statusNote.text}
                      </span>
                    )}
                  </div>
                </li>
              )
            })}
          </ol>
        )

        return (
          <section
            key={stage.guid}
            id={stage.anchorId}
            data-testid={stage.testId ?? (collapsible ? 'stage-row' : 'route-stage')}
            aria-label={`stage ${stage.n}, ${stage.name}${stage.when ? `, only when ${stage.when}` : ''}`}
            onClick={collapsible ? toggle : undefined}
            {...stylex.props(
              styles.stageGroup,
              collapsible && styles.stageGroupCollapsible,
            )}
          >
            {!isOpen ? (
              <div {...stylex.props(styles.stageRow)}>
                <div {...stylex.props(styles.rowLeft)}>
                  {stage.sub ? (
                    <div {...stylex.props(styles.stageColWrap)}>
                      <div {...stylex.props(styles.stageCol, styles.stageColCompact)}>
                        {stageHeading.props.children}
                      </div>
                      <div data-testid="stage-metrics" {...stylex.props(styles.stageSub, collapsible && styles.stageSubCollapsible)}>
                        {stage.sub}
                      </div>
                    </div>
                  ) : (
                    stageHeading
                  )}
                  {stage.collapsedLeft && <div {...stylex.props(styles.leftBadges)}>{stage.collapsedLeft}</div>}
                </div>

                <div aria-hidden {...stylex.props(styles.trackCol)}>
                  <span {...stylex.props(styles.trackLine)} />
                  <span {...stylex.props(styles.hub, stage.hubActive && styles.hubActive)} />
                </div>

                <div {...stylex.props(styles.rightStack)}>{stage.collapsedRight}</div>
              </div>
            ) : (
              <>
                <div
                  data-testid={!collapsible ? 'route-stage-marker' : undefined}
                  {...stylex.props(styles.stageOpenAnchor, hasStageSub && styles.stageOpenAnchorWithSub)}
                >
                  {stageHeading}
                  {stage.sub && (
                    <div data-testid="stage-metrics" {...stylex.props(styles.stageSub, collapsible && styles.stageSubCollapsible)}>
                      {stage.sub}
                    </div>
                  )}
                </div>
                <div data-testid={collapsible ? 'stage-expanded' : undefined}>{stepsList}</div>
              </>
            )}
          </section>
        )
      })}

      <div
        data-testid={delivery.testId}
        role={delivery.onClick ? 'button' : undefined}
        tabIndex={delivery.onClick ? 0 : undefined}
        aria-expanded={delivery.onClick ? delivery.expanded : undefined}
        aria-label={delivery.ariaLabel}
        onClick={delivery.onClick}
        onKeyDown={delivery.onClick ? onEnterOrSpace(delivery.onClick) : undefined}
        {...stylex.props(styles.deliveryRow, delivery.onClick && styles.deliveryRowClickable)}
      >
        <div {...stylex.props(styles.rowLeft)}>
          <span aria-hidden />
          <div {...stylex.props(styles.leftBadges)}>{delivery.left}</div>
        </div>
        <div aria-hidden {...stylex.props(styles.trackCol)}>
          <span {...stylex.props(styles.trackLine, styles.trackLineTopHalf, !delivery.reached && styles.trackAhead)} />
          {delivery.reached && <span {...stylex.props(styles.trackDotted)} />}
          <span {...stylex.props(styles.deliveryBar, !delivery.reached && styles.deliveryBarAhead)} />
        </div>
        <div {...stylex.props(styles.rightStack)}>{delivery.right}</div>
      </div>

      {delivery.below && <div {...stylex.props(styles.deliveryBelow)}>{delivery.below}</div>}
    </div>
  )
}
