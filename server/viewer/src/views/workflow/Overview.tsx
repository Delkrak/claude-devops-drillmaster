import * as stylex from '@stylexjs/stylex'
import { useState, type MouseEvent } from 'react'
import { colors, font } from '../../styles/tokens.stylex'
import type { WorkflowPage, WorkflowPageStage, WorkflowPageStep } from '../../types'
import { BreakdownToggle, StageMetricSub, StepMetricCols, type BreakdownMode } from '../../ui/workflow/BreakdownControls'
import type { MeasurePill } from '../../ui/workflow/marks'
import type { OverviewMetrics } from '../item/stepMetrics'
import { describeItems, IN_THIS_STAGE, NO_STEP_COVERS, pillsOf, stageAnchorId, type OpenItems } from './describe'
import { PipelineBoard, type PipelineStageItem } from './PipelineBoard'

const styles = stylex.create({
  itemPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    height: '24px',
    paddingLeft: '10px',
    paddingRight: '8px',
    borderRadius: '12px',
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
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    backgroundColor: 'currentColor',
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
  measuresCol: {
    display: 'inline-flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '6px',
  },
  stepMeasuresGroup: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    marginRight: '4px',
  },
  measurePill: {
    display: 'inline-flex',
    alignItems: 'center',
    height: '24px',
    paddingInline: '9px',
    borderRadius: '12px',
    borderWidth: '2px',
    borderStyle: 'solid',
    fontFamily: font.sans,
    fontSize: font.sizeXs,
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
  reviewMark: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    height: '24px',
    paddingLeft: '10px',
    paddingRight: '7px',
    fontFamily: font.sans,
    fontSize: font.sizeSm,
    fontWeight: font.weightHeavy,
    fontVariantNumeric: 'tabular-nums',
    lineHeight: 1,
    color: colors.line,
    cursor: 'help',
    whiteSpace: 'nowrap',
  },
  reviewCheckSvg: {
    display: 'block',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '2.2px',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    flexShrink: 0,
    position: 'relative',
    top: '0.5px',
  },
  reviewSentBack: {
    color: colors.sand,
  },
})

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

/** Overview adapter over the unified `PipelineBoard` (collapsible stages, waiting/active item pills, stage & step measures). */
export function Overview({
  page,
  openStages,
  onToggleStage,
  onToggleAllStages,
  openItems,
  openDelivered,
  onOpenStep,
  onShowStage,
  metrics,
}: {
  page: WorkflowPage
  openStages: ReadonlySet<string>
  onToggleStage: (guid: string) => void
  onToggleAllStages: () => void
  openItems: OpenItems
  openDelivered: () => void
  onOpenStep?: (stage: WorkflowPageStage, step: WorkflowPageStep) => void
  onShowStage?: (stage: WorkflowPageStage) => void
  metrics?: OverviewMetrics
}) {
  const [metricsMode, setMetricsMode] = useState<BreakdownMode>('off')
  const uncoveredPills = pillsOf(page.measures, page.no_step, NO_STEP_COVERS, openItems)
  const hasAnyMetrics = Boolean(metrics && ([...metrics.byStage.values()].some((m) => m.workingSeconds != null || m.cost != null) || [...metrics.byStep.values()].some((m) => m.workingSeconds != null || m.cost != null)))
  const hasAnyCost = Boolean(metrics && [...metrics.byStep.values()].some((m) => m.cost != null))

  const stages: PipelineStageItem[] = page.stages.map((stage) => {
    const stagePills = pillsOf(page.measures, stage.marks, IN_THIS_STAGE, openItems)
    const waiting = stage.waiting_here ?? []
    const waitingIds = new Set(waiting.map((item) => item.work_item_id))
    const activeItems = stage.here_now.filter((item) => !waitingIds.has(item.work_item_id))
    const active = activeItems.length > 0
    const hasWaiting = waiting.length > 0
    const stageMetric = metrics?.byStage.get(stage.guid)
    const showStageSub = metricsMode === 'stages' && Boolean(stageMetric && (stageMetric.workingSeconds != null || stageMetric.cost != null))

    return {
      guid: stage.guid,
      n: stage.n,
      name: stage.name,
      anchorId: stageAnchorId(stage.n),
      when: stage.when,
      hubActive: active,
      onShowStage: onShowStage ? () => onShowStage(stage) : undefined,
      sub:
        showStageSub && stageMetric ? (
          <StageMetricSub
            workingSeconds={stageMetric.workingSeconds}
            cost={stageMetric.cost}
            timeEstimated={stageMetric.timeEstimated}
            costEstimated={stageMetric.costEstimated}
            timeTip={stageMetric.timeEstimated ? 'Estimated avg stage time per work item' : 'Avg stage working time per work item'}
            costTip={stageMetric.costEstimated ? 'Estimated avg stage cost per work item' : 'Avg stage cost per work item'}
          />
        ) : undefined,
      collapsedLeft:
        hasWaiting || active ? (
          <>
            {hasWaiting && (
              <button
                type="button"
                data-testid="item-box"
                data-state="waiting"
                data-tip={describeItems(waiting, `waiting to start ${stage.name}`)}
                aria-label={describeItems(waiting, `waiting to start ${stage.name}`)}
                onClick={stopClick((point) => openItems(`waiting to start ${stage.name}`, waiting, point))}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' && event.key !== ' ') return
                  event.stopPropagation()
                  event.preventDefault()
                  const box = event.currentTarget.getBoundingClientRect()
                  openItems(`waiting to start ${stage.name}`, waiting, { x: box.right, y: box.bottom })
                }}
                {...stylex.props(styles.waitingPill)}
              >
                <span>{waiting.length}</span>
                <span aria-hidden {...stylex.props(styles.waitingDot)} />
              </button>
            )}
            {active && (
              <button
                type="button"
                data-testid="item-box"
                data-state="active"
                data-tip={describeItems(activeItems, 'here now')}
                aria-label={describeItems(activeItems, 'here now')}
                onClick={stopClick((point) => openItems('here now', activeItems, point))}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' && event.key !== ' ') return
                  event.stopPropagation()
                  event.preventDefault()
                  const box = event.currentTarget.getBoundingClientRect()
                  openItems('here now', activeItems, { x: box.right, y: box.bottom })
                }}
                {...stylex.props(styles.itemPill)}
              >
                <span>{activeItems.length}</span>
                <span aria-hidden {...stylex.props(styles.itemDot)} />
              </button>
            )}
          </>
        ) : undefined,
      collapsedRight:
        stagePills.length > 0 ? (
          <div {...stylex.props(styles.measuresCol)}>
            {stagePills.map((pill) => (
              <MeasureButton key={pill.measure} pill={pill} />
            ))}
          </div>
        ) : undefined,
      waitingRow: hasWaiting
        ? {
            count: waiting.length,
            tip: describeItems(waiting, `waiting to start ${stage.name}`),
            onClick: (point) => openItems(`waiting to start ${stage.name}`, waiting, point),
          }
        : null,
      steps: stage.steps.map((step) => {
        const stepWaitingIds = new Set((step.waiting_here ?? []).map((item) => item.work_item_id))
        const stepActive = step.here_now.filter((item) => !stepWaitingIds.has(item.work_item_id))
        const stepPills = pillsOf(page.measures, step.marks ?? [], 'at this step', openItems)
        const stepMetric = metrics?.byStep.get(step.guid)
        return {
          guid: step.guid,
          n: step.n,
          name: step.name,
          gate: step.gate,
          if: step.if,
          when: step.when,
          alternative: step.alternative,
          labels: step.process.labels,
          onClick: onOpenStep ? () => onOpenStep(stage, step) : undefined,
          leftBadges: (
            <>
              {metricsMode === 'steps' && stepMetric && (
                <StepMetricCols
                  workingSeconds={stepMetric.workingSeconds}
                  cost={stepMetric.cost}
                  timeEstimated={stepMetric.timeEstimated}
                  costEstimated={stepMetric.costEstimated}
                  reserveCostCol={hasAnyCost}
                  timeTip={stepMetric.timeEstimated ? 'Estimated avg step time per work item' : 'Avg step working time per work item'}
                  costTip={stepMetric.costEstimated ? 'Estimated avg step cost per work item' : 'Avg step cost per work item'}
                />
              )}
              {stepPills.length > 0 && (
                <span {...stylex.props(styles.stepMeasuresGroup)}>
                  {stepPills.map((pill) => (
                    <MeasureButton key={pill.measure} pill={pill} />
                  ))}
                </span>
              )}
              {step.reviews.sent_back > 0 && (
                <span
                  data-testid="reviews-sent-back"
                  data-tip={`Drillmaster sent work back ${step.reviews.sent_back} times here`}
                  aria-label={`Drillmaster sent work back ${step.reviews.sent_back} times here`}
                  role="img"
                  tabIndex={0}
                  onClick={(event) => event.stopPropagation()}
                  {...stylex.props(styles.reviewMark, styles.reviewSentBack)}
                >
                  <span>{step.reviews.sent_back}</span>
                  <span aria-hidden>↩</span>
                </span>
              )}
              {step.reviews.passed > 0 && (
                <span
                  data-testid="reviews-passed"
                  data-tip={`Drillmaster passed ${step.reviews.passed} work items here`}
                  aria-label={`Drillmaster passed ${step.reviews.passed} work items here`}
                  role="img"
                  tabIndex={0}
                  onClick={(event) => event.stopPropagation()}
                  {...stylex.props(styles.reviewMark)}
                >
                  <span>{step.reviews.passed}</span>
                  <svg width="12" height="12" viewBox="0 0 14 14" aria-hidden {...stylex.props(styles.reviewCheckSvg)}>
                    <path d="M2.2 7.4 L5.5 10.6 L11.8 3.6" />
                  </svg>
                </span>
              )}
              {stepActive.length > 0 && (
                <button
                  type="button"
                  data-testid="item-box"
                  data-state="active"
                  data-tip={describeItems(stepActive, 'here now')}
                  aria-label={describeItems(stepActive, 'here now')}
                  onClick={stopClick((point) => openItems('here now', stepActive, point))}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter' && event.key !== ' ') return
                    event.stopPropagation()
                    event.preventDefault()
                    const box = event.currentTarget.getBoundingClientRect()
                    openItems('here now', stepActive, { x: box.right, y: box.bottom })
                  }}
                  {...stylex.props(styles.itemPill)}
                >
                  <span>{stepActive.length}</span>
                  <span aria-hidden {...stylex.props(styles.itemDot)} />
                </button>
              )}
            </>
          ),
        }
      }),
    }
  })

  return (
    <PipelineBoard
      testId="workflow-overview"
      ariaLabel="overview of the pipeline"
      collapsible
      stages={stages}
      openStages={openStages}
      onToggleStage={onToggleStage}
      onToggleAllStages={onToggleAllStages}
      headerLeft={hasAnyMetrics ? <BreakdownToggle mode={metricsMode} onChange={setMetricsMode} allowOff testId="overview-metrics-toggle" /> : undefined}
      delivery={{
        reached: true,
        testId: uncoveredPills.length > 0 ? 'no-step-row' : undefined,
        left: (
          <>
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
          </>
        ),
        right:
          uncoveredPills.length > 0 ? (
            <div {...stylex.props(styles.measuresCol)}>
              {uncoveredPills.map((pill) => (
                <MeasureButton key={pill.measure} pill={pill} />
              ))}
            </div>
          ) : undefined,
      }}
    />
  )
}
