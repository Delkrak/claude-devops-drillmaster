import * as stylex from '@stylexjs/stylex'
import type { ReactNode } from 'react'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import type { ShownMeasure, WorkflowPageStage, WorkflowPageStep } from '../../types'
import { AFTER_SPLIT, AXIS, branchOffsets, ITEM_COLUMN, itemBoxWidth, MEASURE_COLUMN, SPLIT_HEIGHT, splitAlternatives, STAGE_HEADER, STEP_ROW } from '../../ui/workflow/geometry'
import { Drawing } from '../../ui/workflow/layout'
import { InlineMarkdown } from '../../ui/Markdown'
import { Branch, ItemBox, Line, MeasurePills, ReviewMarks, Stop, StepLabel, stopKindOf } from '../../ui/workflow/marks'
import { describeItems, estimatedLabelWidth, IN_THIS_STAGE, pillsOf, stageAnchorId, type OpenItems } from './describe'

const STEP_NAME_FONT_SIZE = 17

const styles = stylex.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusLg,
    boxShadow: shape.shadow,
    overflow: 'hidden',
    scrollMarginTop: space.lg,
    fontFamily: font.sans,
  },
  band: {
    display: 'grid',
    gridTemplateColumns: 'max-content minmax(0, 1fr) auto',
    columnGap: space.lg,
    alignItems: 'center',
    paddingBlock: space.md,
    paddingInline: space.xl,
    backgroundColor: colors.surfaceBand,
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.rule,
  },
  num: {
    fontFamily: font.mono,
    fontSize: '24px',
    fontWeight: font.weightHeavy,
    color: colors.dim,
    lineHeight: 1,
  },
  bandText: {
    display: 'grid',
    rowGap: '2px',
    minWidth: 0,
  },
  name: {
    margin: 0,
    fontSize: '18px',
    fontWeight: font.weightHeavy,
    color: colors.line,
    lineHeight: 1.25,
  },
  purpose: {
    margin: 0,
    fontSize: font.sizeSm,
    color: colors.dim,
    lineHeight: 1.4,
  },
  processLink: {
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    color: { default: colors.dim, ':hover': colors.accent },
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.rule, ':hover': colors.accent },
    borderRadius: '14px',
    paddingBlock: '4px',
    paddingInline: space.md,
    textDecoration: 'none',
    whiteSpace: 'nowrap',
  },
  body: {
    paddingBlock: 0,
  },
})

function DrawnStep({ step, x, y, side, onBranch, openItems, onOpenStep }: { step: WorkflowPageStep; x: number; y: number; side: 'left' | 'right'; onBranch: boolean; openItems: OpenItems; onOpenStep?: (step: WorkflowPageStep) => void }) {
  const nameWidth = estimatedLabelWidth(step.name, STEP_NAME_FONT_SIZE)
  const itemsDotX = !onBranch ? ITEM_COLUMN : side === 'left' ? x - 30 - nameWidth - 20 : x - 22
  const hereNowCount = step.here_now.length
  return (
    <g data-testid="walk-step">
      <Stop x={x} y={y} kind={stopKindOf(step)} condition={step.if} />
      <StepLabel x={x} y={y} side={side} name={step.name} note={onBranch && step.alternative ? step.alternative.value : step.when && `only when ${step.when}`} onOpen={onOpenStep ? () => onOpenStep(step) : undefined} />
      {hereNowCount > 0 && <ItemBox dotX={itemsDotX} y={y} boxText={hereNowCount} tip={describeItems(step.here_now, 'here now')} onOpen={(point) => openItems('here now', step.here_now, point)} />}
      <ReviewMarks
        passedX={hereNowCount > 0 ? itemsDotX + 12 - itemBoxWidth(hereNowCount) - 14 : itemsDotX + 12}
        sentBackX={side === 'right' ? x + 30 + nameWidth + 16 : AXIS + 40}
        y={y}
        passedCount={step.reviews.passed}
        sentBackCount={step.reviews.sent_back}
      />
    </g>
  )
}

export function StageWalk({
  stage,
  measures,
  openItems,
  onOpenStep,
  processHref,
}: {
  stage: WorkflowPageStage
  measures: readonly ShownMeasure[]
  openItems: OpenItems
  onOpenStep?: (step: WorkflowPageStep) => void
  processHref?: string
}) {
  const drawnParts: ReactNode[] = []
  let y = Math.max(24, STAGE_HEADER - 22)
  let straightLineFrom = 0
  for (const stepOrAlternatives of splitAlternatives(stage.steps)) {
    if (Array.isArray(stepOrAlternatives)) {
      const top = y
      const bottom = y + SPLIT_HEIGHT
      const middle = (top + bottom) / 2
      const offsets = branchOffsets(stepOrAlternatives.length)
      drawnParts.push(<Line key={`line-${top}`} from={straightLineFrom} to={top} />)
      stepOrAlternatives.forEach((step, idx) => {
        const x = AXIS + offsets[idx]!
        const side: 'left' | 'right' = idx === 0 ? 'left' : 'right'
        if (offsets[idx] === 0) drawnParts.push(<Line key={`branch-${step.guid}`} from={top} to={bottom} />)
        else drawnParts.push(<Branch key={`branch-${step.guid}`} from={top} to={bottom} x={x} />)
        drawnParts.push(<DrawnStep key={step.guid} step={step} x={x} y={middle} side={side} onBranch openItems={openItems} onOpenStep={onOpenStep} />)
      })
      straightLineFrom = bottom
      y = bottom + AFTER_SPLIT
    } else {
      drawnParts.push(<DrawnStep key={stepOrAlternatives.guid} step={stepOrAlternatives} x={AXIS} y={y + 20} side="right" onBranch={false} openItems={openItems} onOpenStep={onOpenStep} />)
      y += STEP_ROW
    }
  }
  const height = y + 8
  return (
    <section id={stageAnchorId(stage.n)} data-testid="walk-stage" aria-label={`stage ${stage.n}, ${stage.name}${stage.when ? `, only when ${stage.when}` : ''}`} {...stylex.props(styles.card)}>
      <header {...stylex.props(styles.band)}>
        <span {...stylex.props(styles.num)} aria-hidden>
          {String(stage.n).padStart(2, '0')}
        </span>
        <div {...stylex.props(styles.bandText)}>
          <h2 {...stylex.props(styles.name)}>{stage.name}</h2>
          {stage.purpose && (
            <p {...stylex.props(styles.purpose)}>
              <InlineMarkdown text={stage.purpose} allowLinks />
            </p>
          )}
        </div>
        {processHref && (
          <a href={processHref} {...stylex.props(styles.processLink)}>
            stage rules ›
          </a>
        )}
      </header>
      <div {...stylex.props(styles.body)}>
        <Drawing height={height} label={`steps of stage ${stage.n}, ${stage.name}`}>
          <Line from={straightLineFrom} to={height} />
          {drawnParts}
          <MeasurePills x={MEASURE_COLUMN} y={24} pills={pillsOf(measures, stage.marks, IN_THIS_STAGE, openItems)} />
        </Drawing>
      </div>
    </section>
  )
}
