import * as stylex from '@stylexjs/stylex'
import { useState, type MouseEvent } from 'react'
import { api } from '../../api'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import type { ItemMark, StepProcess, WorkflowPageStage, WorkItemPage, WorkItemPageStep } from '../../types'
import { BreakdownToggle, StageMetricSub, StepMetricCols, type BreakdownMode } from '../../ui/workflow/BreakdownControls'
import type { MeasurePill } from '../../ui/workflow/marks'
import { measureTip, shortOfMeasure, toneOfMeasure } from '../measures'
import { PipelineBoard, type PipelineStageItem } from '../workflow/PipelineBoard'
import { StageModal } from '../workflow/StageModal'
import { StepModal } from '../workflow/StepModal'
import { AbandonedDetail, DeliveryDetail, NoStepMarksDetail, type DetailDepth } from './StepDetail'
import { itemMetricsOf } from './stepMetrics'
import { stepNoteOf } from './words'

export type OpenedDepths = ReadonlyMap<string, DetailDepth>
const DELIVERY_KEY = 'delivery'
const NO_STEP_KEY = 'no step'

/** A pill per measure among the marks, in the key's order. */
function pillsOfMarks(page: WorkItemPage, marks: readonly ItemMark[], where: string): MeasurePill[] {
  return page.measures.flatMap((measure) => {
    const count = marks.filter((mark) => mark.measure === measure.name).length
    return count ? [{ measure: measure.name, short: shortOfMeasure(page.measures, measure.name), count, tone: toneOfMeasure(page.measures, measure.name), tip: measureTip(page.measures, measure.name, count, where) }] : []
  })
}

const styles = stylex.create({
  herePill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    height: '24px',
    paddingLeft: '10px',
    paddingRight: '8px',
    borderRadius: '12px',
    backgroundColor: colors.surface,
    color: colors.line,
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.line,
    fontFamily: font.sans,
    fontSize: font.sizeSm,
    fontWeight: font.weightHeavy,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  hereDot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    backgroundColor: 'currentColor',
  },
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
  measuresGroup: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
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
    whiteSpace: 'nowrap',
  },
  measureButton: {
    cursor: 'pointer',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '2px',
  },
  orange: { borderColor: colors.orange, color: colors.orange, backgroundColor: 'rgb(194 65 12 / 0.08)' },
  rose: { borderColor: colors.rose, color: colors.rose, backgroundColor: 'rgb(190 24 93 / 0.08)' },
  violet: { borderColor: colors.violet, color: colors.violet, backgroundColor: 'rgb(109 40 217 / 0.08)' },
  sky: { borderColor: colors.sky, color: colors.sky, backgroundColor: 'rgb(3 105 161 / 0.08)' },
  deliverySummaryBtn: {
    fontFamily: font.sans,
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    color: { default: colors.dim, ':hover': colors.line },
    backgroundColor: { default: colors.surface, ':hover': colors.ground },
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.rule, ':hover': colors.panelRule },
    borderRadius: '12px',
    paddingBlock: '3px',
    paddingInline: space.md,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
})

function stopProp(fn: () => void) {
  return (event: MouseEvent) => {
    event.stopPropagation()
    fn()
  }
}

export interface RouteProps {
  projectId?: string
  page: WorkItemPage
  opened: OpenedDepths
  onOpen: (key: string, depth: DetailDepth | null) => void
  processHref?: string
  stepHref?: (guid: string) => string
  stepProcesses?: ReadonlyMap<string, StepProcess>
  workflowStages?: ReadonlyMap<string, WorkflowPageStage>
}

/** Work item route adapter over the unified `PipelineBoard` (always folded out) and unified `StepModal` / `StageModal`. */
export function Route({ projectId, page, opened, onOpen, processHref, stepHref, stepProcesses, workflowStages }: RouteProps) {
  const [modalStep, setModalStep] = useState<{ stage: { n: number; name: string }; step: WorkItemPageStep } | null>(null)
  const [modalStage, setModalStage] = useState<WorkflowPageStage | null>(null)
  const [metricsMode, setMetricsMode] = useState<BreakdownMode>('stages')

  const deliveryOpen = opened.has(DELIVERY_KEY)
  const noStepOpen = opened.has(NO_STEP_KEY)
  const uncoveredPills = pillsOfMarks(page, page.marks_no_step, '; no step of the workflow covers it')
  const delivered = page.delivered
  const abandoned = page.abandoned
  const ended = delivered !== null || abandoned !== null
  const artifactUrl = projectId ? (name: string) => api.artifactUrl(projectId, page.work_item_id, name) : undefined
  const metrics = itemMetricsOf(page)
  const hasAnyStepMetrics = [...metrics.byStep.values()].some((m) => m.workingSeconds != null || m.cost != null)
  const hasAnyCost = [...metrics.byStep.values()].some((m) => m.cost != null)

  const stages: PipelineStageItem[] = page.stages.map((stage) => {
    const workflowStage = workflowStages?.get(stage.guid)
    const stageMetric = metrics.byStage.get(stage.guid)
    const showStageSub = metricsMode === 'stages' && Boolean(stageMetric && (stageMetric.workingSeconds != null || stageMetric.cost != null))
    return {
    guid: stage.guid,
    n: stage.n,
    name: stage.name,
    testId: 'route-stage',
    allAhead: stage.steps.length > 0 && stage.steps.every((step) => step.status === 'ahead'),
    onShowStage: workflowStage ? () => setModalStage(workflowStage) : undefined,
    sub: showStageSub && stageMetric ? (
      <StageMetricSub
        workingSeconds={stageMetric.workingSeconds}
        cost={stageMetric.cost}
        timeEstimated={stageMetric.timeEstimated}
        costEstimated={stageMetric.costEstimated}
      />
    ) : undefined,
    steps: stage.steps.map((step) => {
      const stepPills = pillsOfMarks(page, step.marks, '; this step should have caught it')
      const passedCount = step.happened.verdicts.filter((verdict) => verdict.by === 'drillmaster' && verdict.accepted).length
      const sentBackCount = step.happened.verdicts.filter((verdict) => !verdict.accepted && verdict.by !== 'agent').length
      const note = stepNoteOf(step)
      const isSkipped = step.status === 'skipped'
      const isHere = step.status === 'here'
      const stepMetric = metrics.byStep.get(step.guid)

      return {
        guid: step.guid,
        n: step.n,
        name: step.name,
        gate: step.gate,
        if: step.if,
        when: step.when,
        alternative: step.alternative,
        labels: page.labels,
        status: step.status,
        testId: 'route-step',
        statusNote: isHere && note ? { text: note, tone: 'sand' } : isSkipped && note ? { text: 'skipped', tone: 'dim' } : null,
        onClick: () => setModalStep({ stage: { n: stage.n, name: stage.name }, step }),
        leftBadges: (
          <>
            {metricsMode === 'steps' && stepMetric && (
              <StepMetricCols
                workingSeconds={stepMetric.workingSeconds}
                cost={stepMetric.cost}
                timeEstimated={stepMetric.timeEstimated}
                costEstimated={stepMetric.costEstimated}
                reserveCostCol={hasAnyCost}
              />
            )}
            {stepPills.length > 0 && (
              <span {...stylex.props(styles.measuresGroup)}>
                {stepPills.map((pill) => (
                  <span key={pill.measure} data-testid="measure-pill" data-measure={pill.measure} data-tip={pill.tip} {...stylex.props(styles.measurePill, styles[pill.tone])}>
                    {pill.short} {pill.count}
                  </span>
                ))}
              </span>
            )}
            {sentBackCount > 0 && (
              <span
                data-testid="reviews-sent-back"
                data-tip={`Drillmaster sent work back ${sentBackCount} ${sentBackCount === 1 ? 'time' : 'times'} here`}
                {...stylex.props(styles.reviewMark, styles.reviewSentBack)}
              >
                <span>{sentBackCount}</span>
                <span aria-hidden>↩</span>
              </span>
            )}
            {passedCount > 0 && (
              <span data-testid="reviews-passed" data-tip="Drillmaster passed this step" {...stylex.props(styles.reviewMark)}>
                <svg width="12" height="12" viewBox="0 0 14 14" aria-hidden {...stylex.props(styles.reviewCheckSvg)}>
                  <path d="M2.2 7.4 L5.5 10.6 L11.8 3.6" />
                </svg>
              </span>
            )}
            {isHere && (
              <span
                data-testid="here"
                data-tip={abandoned ? `${page.issue} was abandoned here` : page.stopped ? `${page.issue} is stopped here` : `${page.issue} is here now`}
                {...stylex.props(styles.herePill)}
              >
                <span>{page.key ?? page.issue}</span>
                <span aria-hidden {...stylex.props(styles.hereDot)} />
              </span>
            )}
          </>
        ),
      }
    }),
    }
  })

  return (
    <>
      <PipelineBoard
        testId="work-item-route"
        ariaLabel={`route of ${page.issue}`}
        collapsible={false}
        headerLeft={hasAnyStepMetrics ? <BreakdownToggle mode={metricsMode} onChange={setMetricsMode} testId="route-metrics-toggle" /> : undefined}
        stages={stages}
        delivery={{
          reached: delivered !== null,
          testId: 'route-end',
          expanded: deliveryOpen,
          ariaLabel: delivered ? 'delivered' : abandoned ? 'abandoned' : undefined,
          onClick: ended ? () => onOpen(DELIVERY_KEY, deliveryOpen ? null : 1) : undefined,
          left: delivered ? (
            <button
              type="button"
              data-testid="delivered"
              onClick={stopProp(() => onOpen(DELIVERY_KEY, deliveryOpen ? null : 1))}
              {...stylex.props(styles.deliverySummaryBtn)}
            >
              {deliveryOpen ? 'hide summary' : 'delivery summary'}
            </button>
          ) : abandoned ? (
            <button
              type="button"
              data-testid="abandoned"
              onClick={stopProp(() => onOpen(DELIVERY_KEY, deliveryOpen ? null : 1))}
              {...stylex.props(styles.deliverySummaryBtn)}
            >
              {abandoned.step ? `abandoned at ${abandoned.step}` : 'abandoned'}
            </button>
          ) : undefined,
          right:
            uncoveredPills.length > 0 ? (
              <div {...stylex.props(styles.measuresGroup)}>
                {uncoveredPills.map((pill) => (
                  <button
                    key={pill.measure}
                    type="button"
                    data-testid="no-step"
                    data-measure={pill.measure}
                    data-tip={pill.tip}
                    aria-label={pill.tip}
                    aria-expanded={noStepOpen}
                    onClick={stopProp(() => onOpen(NO_STEP_KEY, noStepOpen ? null : 1))}
                    {...stylex.props(styles.measurePill, styles.measureButton, styles[pill.tone])}
                  >
                    {pill.short} {pill.count}
                  </button>
                ))}
              </div>
            ) : undefined,
          below:
            deliveryOpen || noStepOpen ? (
              <>
                {deliveryOpen && abandoned && <AbandonedDetail abandoned={abandoned} />}
                {deliveryOpen && delivered && <DeliveryDetail delivered={delivered} projectId={projectId} workItemId={page.work_item_id} />}
                {noStepOpen && <NoStepMarksDetail marks={page.marks_no_step} measures={page.measures} />}
              </>
            ) : undefined,
        }}
      />

      {modalStage && processHref && stepHref && (() => {
        const list = page.stages.map((s) => workflowStages?.get(s.guid)).filter((s): s is WorkflowPageStage => Boolean(s))
        const idx = list.findIndex((s) => s.guid === modalStage.guid)
        const prevStage = idx > 0 ? list[idx - 1]! : null
        const nextStage = idx >= 0 && idx + 1 < list.length ? list[idx + 1]! : null
        return (
          <StageModal
            stage={modalStage}
            processHref={processHref}
            stepHref={stepHref}
            prev={prevStage ? { label: `${String(prevStage.n).padStart(2, '0')} ${prevStage.name}`, onClick: () => setModalStage(prevStage) } : null}
            next={nextStage ? { label: `${String(nextStage.n).padStart(2, '0')} ${nextStage.name}`, onClick: () => setModalStage(nextStage) } : null}
            onClose={() => setModalStage(null)}
          />
        )
      })()}

      {modalStep && (() => {
        const flat = page.stages.flatMap((stage) => stage.steps.map((step) => ({ stage: { n: stage.n, name: stage.name }, step })))
        const idx = flat.findIndex((entry) => entry.step.guid === modalStep.step.guid)
        const prevEntry = idx > 0 ? flat[idx - 1]! : null
        const nextEntry = idx >= 0 && idx + 1 < flat.length ? flat[idx + 1]! : null
        return (
          <StepModal
            stage={modalStep.stage}
            step={modalStep.step}
            process={stepProcesses?.get(modalStep.step.guid)}
            workItem={{ issue: page.issue, step: modalStep.step, measures: page.measures, artifactUrl }}
            processHref={stepHref?.(modalStep.step.guid)}
            prev={prevEntry ? { label: `${prevEntry.stage.n}.${prevEntry.step.n} ${prevEntry.step.name}`, onClick: () => setModalStep(prevEntry) } : null}
            next={nextEntry ? { label: `${nextEntry.stage.n}.${nextEntry.step.n} ${nextEntry.step.name}`, onClick: () => setModalStep(nextEntry) } : null}
            onClose={() => setModalStep(null)}
          />
        )
      })()}
    </>
  )
}
