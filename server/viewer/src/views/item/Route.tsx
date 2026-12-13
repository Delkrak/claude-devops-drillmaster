import type { ReactNode } from 'react'
import { api } from '../../api'
import type { ItemMark, StepProcess, WorkItemPage, WorkItemPageStep } from '../../types'
import { UnderRow } from '../../ui/item/route'
import { AXIS, branchOffsets, MEASURE_COLUMN, ITEM_COLUMN, ROUTE_ROW, ROUTE_SPLIT, splitAlternatives, WIDTH } from '../../ui/workflow/geometry'
import { Drawing } from '../../ui/workflow/layout'
import { AfterDeliveryLine, Branch, DeliveryBar, ItemBox, Line, LineWord, MeasurePills, Opener, RowName, ReviewMarks, StageLabel, StageRule, Stop, StepLabel, stopKindOf, type LineTone, type MeasurePill, type Reached } from '../../ui/workflow/marks'
import { estimatedLabelWidth, NO_STEP_ROW_NAME } from '../workflow/describe'
import { measureTip, shortOfMeasure, toneOfMeasure } from '../measures'
import { AbandonedDetail, DeliveryDetail, NoStepMarksDetail, StepDetail, type DetailDepth } from './StepDetail'
import { stepNoteOf } from './words'

const STEP_NAME_FONT_SIZE = 17
const STAGE_HEAD_ROOM = 16

const reachedOf = (step: WorkItemPageStep): Reached => (step.status === 'skipped' ? 'skipped' : step.status === 'ahead' ? 'ahead' : 'yes')
const lineToneAbove = (step: WorkItemPageStep): LineTone => (step.status === 'ahead' ? 'ahead' : 'lit')
const lineToneBelow = (step: WorkItemPageStep): LineTone => (step.status === 'passed' || step.status === 'skipped' ? 'lit' : 'ahead')
const branchToneOf = (step: WorkItemPageStep): LineTone => (step.status === 'skipped' ? 'faded' : lineToneBelow(step))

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

interface RouteProps {
  projectId?: string
  page: WorkItemPage
  opened: OpenedDepths
  onOpen: (key: string, depth: DetailDepth | null) => void
  stepHref?: (guid: string) => string
  stepProcesses?: ReadonlyMap<string, StepProcess>
}

function RouteStep({
  step,
  stageNumber,
  x,
  y,
  side,
  onBranch,
  hitX,
  hitWidth,
  page,
  opened,
  onOpen,
}: {
  step: WorkItemPageStep
  stageNumber: number
  x: number
  y: number
  side: 'left' | 'right'
  onBranch: boolean
  hitX?: number
  hitWidth?: number
} & RouteProps) {
  const nameWidth = estimatedLabelWidth(step.name, STEP_NAME_FONT_SIZE)
  const compactNameWidth = Math.ceil(step.name.length * STEP_NAME_FONT_SIZE * 0.48)
  const passedCount = step.happened.verdicts.filter((verdict) => verdict.by === 'drillmaster' && verdict.accepted).length
  const sentBackCount = step.happened.verdicts.filter((verdict) => !verdict.accepted && verdict.by !== 'agent').length
  const itemX = !onBranch ? ITEM_COLUMN : side === 'left' ? x - 30 - nameWidth - 20 : x - 22
  const note = stepNoteOf(step)
  const isOpen = opened.has(step.guid)
  const resolvedHitX = hitX ?? (onBranch ? 30 : 210)
  const resolvedHitWidth = hitWidth ?? (onBranch ? WIDTH - 60 : WIDTH - 14 - 210)
  const pillsX = side === 'right' ? Math.min(WIDTH - 96, x + 30 + compactNameWidth + (sentBackCount > 0 ? 64 : 18)) : x + 30
  return (
    <Opener
      x={resolvedHitX}
      y={y + (note ? 6 : 0)}
      width={resolvedHitWidth}
      height={note ? ROUTE_ROW + 8 : ROUTE_ROW - 6}
      label={`${stageNumber}.${step.n} ${step.name}`}
      open={isOpen}
      onToggle={() => onOpen(step.guid, isOpen ? null : 1)}
      testId="route-step"
    >
      <Stop x={x} y={y} kind={stopKindOf(step)} condition={step.when && `only when ${step.when}`} reached={reachedOf(step)} />
      <StepLabel x={x} y={y} side={side} name={step.name} note={note} reached={reachedOf(step)} noteTone={step.status === 'here' ? 'sand' : 'dim'} />
      {step.status === 'here' && <ItemBox dotX={itemX} y={y} boxText={page.key ?? page.issue} tip={page.abandoned ? `${page.issue} was abandoned here` : `${page.issue} is here now`} testId="here" />}
      <ReviewMarks passedX={side === 'left' ? x - 30 - nameWidth - 16 : x - 24} sentBackX={side === 'right' ? x + 30 + compactNameWidth + 14 : AXIS + 40} y={y} passedCount={passedCount} sentBackCount={sentBackCount} showsPassedCount={false} />
      <MeasurePills x={pillsX} y={y} pills={pillsOfMarks(page, step.marks, '; this step should have caught it')} />
    </Opener>
  )
}

function OpenedUnderRow({ steps, tone, projectId, page, opened, onOpen, stepHref, stepProcesses }: { steps: readonly WorkItemPageStep[]; tone: LineTone } & RouteProps) {
  const openSteps = steps.filter((step) => opened.has(step.guid))
  if (openSteps.length === 0) return null
  return (
    <UnderRow tone={tone}>
      {openSteps.map((step) => (
        <StepDetail
          key={step.guid}
          step={step}
          measures={page.measures}
          depth={opened.get(step.guid)!}
          onOpenDeeper={(depth) => onOpen(step.guid, depth)}
          processHref={stepHref?.(step.guid)}
          stepProcess={stepProcesses?.get(step.guid)}
          artifactUrl={projectId ? (name) => api.artifactUrl(projectId, page.work_item_id, name) : undefined}
        />
      ))}
    </UnderRow>
  )
}

function StageRows({ stage, ...props }: { stage: WorkItemPage['stages'][number] } & RouteProps) {
  const rows: ReactNode[] = []
  splitAlternatives(stage.steps).forEach((stepOrAlternatives, index) => {
    const isFirstRow = index === 0
    const stageHead = isFirstRow && (
      <>
        <StageRule y={0} />
        <StageLabel x={44} y={30} n={stage.n} name={stage.name} />
      </>
    )
    if (Array.isArray(stepOrAlternatives)) {
      const top = isFirstRow ? STAGE_HEAD_ROOM : 4
      const bottom = top + ROUTE_SPLIT * 2 + ROUTE_ROW
      const height = bottom + 14
      const middle = top + ROUTE_SPLIT + ROUTE_ROW / 2
      const offsets = branchOffsets(stepOrAlternatives.length)
      const toneBelowRow: LineTone = stepOrAlternatives.some((step) => lineToneBelow(step) === 'ahead' && step.status !== 'skipped') ? 'ahead' : 'lit'
      // draw skipped branches first so the taken branch sits cleanly on top
      const positioned = stepOrAlternatives.map((step, idx) => {
        const x = AXIS + offsets[idx]!
        const side: 'left' | 'right' = idx === 0 ? 'left' : 'right'
        let hitX = 30
        let hitWidth = WIDTH - 60
        if (stepOrAlternatives.length === 2) {
          hitX = idx === 0 ? 30 : AXIS + 8
          hitWidth = idx === 0 ? AXIS - 38 : WIDTH - 30 - (AXIS + 8)
        } else if (idx === 0) {
          hitX = 30
          hitWidth = x + 28 - 30
        } else if (idx === stepOrAlternatives.length - 1) {
          hitX = x - 24
          hitWidth = WIDTH - 30 - hitX
        } else {
          const nextX = AXIS + offsets[idx + 1]!
          hitX = x - 24
          hitWidth = nextX - 28 - hitX
        }
        return { step, x, offset: offsets[idx]!, side, hitX, hitWidth }
      })
      const ordered = [...positioned].sort((a, b) => (a.step.status === 'skipped' ? 0 : 1) - (b.step.status === 'skipped' ? 0 : 1))
      rows.push(
        <Drawing key={stepOrAlternatives[0]!.guid} height={height} testId="route-row">
          {stageHead}
          <Line from={0} to={top} tone={stepOrAlternatives.every((step) => step.status === 'ahead') ? 'ahead' : 'lit'} />
          {ordered.map(({ step, x, offset }) =>
            offset === 0 ? <Line key={step.guid} from={top} to={bottom} tone={branchToneOf(step)} /> : <Branch key={step.guid} from={top} to={bottom} x={x} tone={branchToneOf(step)} />,
          )}
          <Line from={bottom} to={height} tone={toneBelowRow} />
          {positioned.map(({ step, x, side, hitX, hitWidth }) => (
            <RouteStep key={step.guid} step={step} stageNumber={stage.n} x={x} y={middle} side={side} onBranch hitX={hitX} hitWidth={hitWidth} {...props} />
          ))}
        </Drawing>,
        <OpenedUnderRow key={`${stepOrAlternatives[0]!.guid}-opened`} steps={stepOrAlternatives} tone={toneBelowRow} {...props} />,
      )
      return
    }
    const step = stepOrAlternatives
    const hasNote = Boolean(stepNoteOf(step))
    const top = isFirstRow ? STAGE_HEAD_ROOM : 0
    const height = top + ROUTE_ROW + (hasNote ? 14 : 0)
    const middle = top + ROUTE_ROW / 2
    rows.push(
      <Drawing key={step.guid} height={height} testId="route-row">
        {stageHead}
        <Line from={0} to={middle} tone={lineToneAbove(step)} />
        <Line from={middle} to={height} tone={lineToneBelow(step)} />
        <RouteStep step={step} stageNumber={stage.n} x={AXIS} y={middle} side="right" onBranch={false} {...props} />
      </Drawing>,
      <OpenedUnderRow key={`${step.guid}-opened`} steps={[step]} tone={lineToneBelow(step)} {...props} />,
    )
  })
  return <>{rows}</>
}

const NO_STEP_ROW = 56
const NO_STEP_PILL_Y = 26
const DELIVERY_BAR_Y = 20

function RouteEnd({ projectId, page, opened, onOpen }: RouteProps) {
  const delivered = page.delivered
  const abandoned = page.abandoned
  const noStepMarks = page.marks_no_step
  const top = noStepMarks.length > 0 ? NO_STEP_ROW : 0
  const height = top + (delivered || abandoned ? 70 : 40)
  const deliveryOpen = opened.has(DELIVERY_KEY)
  const noStepOpen = opened.has(NO_STEP_KEY)
  const lineTone = delivered ? 'lit' : 'ahead'
  return (
    <>
      <Drawing height={height} testId="route-end">
        <StageRule y={0} />
        {noStepMarks.length > 0 && (
          <Opener y={NO_STEP_PILL_Y} height={36} label="what no step covers" open={noStepOpen} onToggle={() => onOpen(NO_STEP_KEY, noStepOpen ? null : 1)} testId="no-step">
            <RowName y={NO_STEP_PILL_Y + 5}>{NO_STEP_ROW_NAME}</RowName>
            <MeasurePills x={MEASURE_COLUMN} y={NO_STEP_PILL_Y} pills={pillsOfMarks(page, noStepMarks, '; no step of the workflow covers it')} />
          </Opener>
        )}
        {noStepMarks.length > 0 && <StageRule y={top} />}
        <Line from={0} to={top + DELIVERY_BAR_Y} tone={lineTone} />
        <DeliveryBar y={top + DELIVERY_BAR_Y} reached={delivered !== null} />
        {delivered && (
          <Opener y={top + DELIVERY_BAR_Y} height={36} label="delivered" open={deliveryOpen} onToggle={() => onOpen(DELIVERY_KEY, deliveryOpen ? null : 1)} testId="delivered">
            <LineWord x={AXIS + 26} y={top + DELIVERY_BAR_Y}>
              delivered
            </LineWord>
          </Opener>
        )}
        {delivered && <AfterDeliveryLine from={top + DELIVERY_BAR_Y + 2} to={height} />}
        {abandoned && (
          <Opener y={top + DELIVERY_BAR_Y} height={36} label="abandoned" open={deliveryOpen} onToggle={() => onOpen(DELIVERY_KEY, deliveryOpen ? null : 1)} testId="abandoned">
            <LineWord x={AXIS + 26} y={top + DELIVERY_BAR_Y}>
              {abandoned.step ? `abandoned at ${abandoned.step}` : 'abandoned'}
            </LineWord>
          </Opener>
        )}
      </Drawing>
      {(deliveryOpen || noStepOpen) && (
        <UnderRow tone="none">
          {deliveryOpen && abandoned && <AbandonedDetail abandoned={abandoned} />}
          {deliveryOpen && delivered && <DeliveryDetail delivered={delivered} projectId={projectId} workItemId={page.work_item_id} />}
          {noStepOpen && <NoStepMarksDetail marks={noStepMarks} measures={page.measures} />}
        </UnderRow>
      )}
    </>
  )
}

export function Route(props: RouteProps) {
  return (
    <>
      {props.page.stages.map((stage) => (
        <StageRows key={stage.guid} stage={stage} {...props} />
      ))}
      <RouteEnd {...props} />
    </>
  )
}

