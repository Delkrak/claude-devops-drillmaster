import * as stylex from '@stylexjs/stylex'
import type { KeyboardEvent, MouseEvent } from 'react'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import type { ShownMeasure, WorkflowPageStage, WorkflowPageStep } from '../../types'
import { stopKindOf, type MeasurePill, type StopKind } from '../../ui/workflow/marks'
import { describeItems, pillsOf, type OpenItems } from './describe'
import { GateStop, TrackRail, trackSpecsOf } from './StepProcess'

const ROW_GRID = 'minmax(0, 1fr) 72px minmax(0, 1.08fr)'

const STOP_TIPS: Record<StopKind, string> = {
  always: 'Always runs',
  if: 'Runs only when condition holds',
  approve: 'Owner approves it',
  review: 'Drillmaster reviews it',
}

export type ConditionToken = { kind: 'pill'; label: string; negated?: boolean } | { kind: 'join'; label: string }

/** Format a step's `if` condition into compact pill tokens (`bug`, `≠ bug`, `feature`, `user visible`). */
export function conditionTokensOf(
  step: { alternative?: { input: string; value: string } | null; if?: string | null; when?: string | null },
  isBranch: boolean,
): ConditionToken[] {
  if (isBranch && step.alternative) return [{ kind: 'pill', label: step.alternative.value }]
  const raw = step.if?.trim()
  if (!raw) return step.when ? [{ kind: 'pill', label: step.when }] : []

  const formatAtom = (atom: string): ConditionToken[] => {
    const clean = atom.trim().replace(/^\(+|\)+$/g, '').trim()
    const cmp = /^([A-Za-z0-9_]+)\s*(==|!=)\s*['"]([^'"]+)['"]$/.exec(clean)
    if (cmp) {
      const [, input, op, value] = cmp
      const niceInput = input!.replace(/_/g, ' ')
      if (value === 'yes' || value === 'true') {
        const negated = op === '!='
        return [{ kind: 'pill', label: negated ? `≠ ${niceInput}` : niceInput, negated }]
      }
      if (value === 'no' || value === 'false') {
        const negated = op === '=='
        return [{ kind: 'pill', label: negated ? `≠ ${niceInput}` : niceInput, negated }]
      }
      const negated = op === '!='
      return [{ kind: 'pill', label: negated ? `≠ ${value!}` : value!, negated }]
    }
    const inMatch = /^([A-Za-z0-9_]+)\s+(not\s+)?in\s*\[([^\]]+)\]$/.exec(clean)
    if (inMatch) {
      const negated = Boolean(inMatch[2])
      const vals = inMatch[3]!
        .split(',')
        .map((v) => v.trim().replace(/^['"]|['"]$/g, ''))
        .filter(Boolean)
      return vals.flatMap((v, idx): ConditionToken[] =>
        idx === 0 ? [{ kind: 'pill', label: negated ? `≠ ${v}` : v, negated }] : [{ kind: 'join', label: 'or' }, { kind: 'pill', label: negated ? `≠ ${v}` : v, negated }],
      )
    }
    const notMatch = /^not\s+([A-Za-z0-9_]+)$/.exec(clean)
    if (notMatch) {
      return [{ kind: 'pill', label: `≠ ${notMatch[1]!.replace(/_/g, ' ')}`, negated: true }]
    }
    return [{ kind: 'pill', label: clean.replace(/_/g, ' ') }]
  }

  const orParts = raw.split(/\s*(?:\|\||\bor\b)\s*/)
  const tokens: ConditionToken[] = []
  orParts.forEach((orPart, orIdx) => {
    if (orIdx > 0) tokens.push({ kind: 'join', label: 'or' })
    const andParts = orPart.split(/\s*(?:&&|\band\b)\s*/)
    andParts.forEach((andPart, andIdx) => {
      if (andIdx > 0) tokens.push({ kind: 'join', label: '&' })
      tokens.push(...formatAtom(andPart))
    })
  })
  return tokens
}

const styles = stylex.create({
  list: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
    fontFamily: font.sans,
    color: colors.line,
  },
  waitingRow: {
    display: 'grid',
    gridTemplateColumns: ROW_GRID,
    columnGap: space.md,
    alignItems: 'stretch',
    paddingInline: space.xl,
    minHeight: '44px',
  },
  stepRow: {
    display: 'grid',
    gridTemplateColumns: ROW_GRID,
    columnGap: space.md,
    alignItems: 'stretch',
    paddingInline: space.xl,
    minHeight: '46px',
    backgroundColor: { default: 'transparent', ':hover': colors.surfaceBand },
    cursor: 'pointer',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '-2px',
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
    alignItems: 'center',
    paddingBlock: '8px',
  },
  leftCellFork: {
    paddingTop: '18px',
  },
  leftCellSiding: {
    paddingTop: '20px',
  },
  leftCellCenter: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: '6px',
    paddingBlock: '8px',
  },
  measuresGroup: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    marginRight: '4px',
  },
  trackCol: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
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
    fontSize: font.sizeSm,
    fontWeight: font.weightMedium,
    color: colors.dim,
  },
  rightCell: {
    display: 'grid',
    gridTemplateColumns: '34px minmax(0, 1fr)',
    columnGap: space.sm,
    alignItems: 'baseline',
    alignContent: 'start',
    paddingTop: '11px',
    paddingBottom: space.sm,
    minWidth: 0,
  },
  rightCellMain: {
    alignContent: 'center',
    paddingBlock: '8px',
  },
  rightCellFork: {
    paddingTop: '19px',
  },
  rightCellSiding: {
    paddingTop: '21px',
  },
  stepNum: {
    justifySelf: 'start',
    fontFamily: font.mono,
    fontSize: '11.5px',
    fontWeight: font.weightHeavy,
    color: colors.dim,
    backgroundColor: colors.surfaceBand,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: '4px',
    paddingInline: '5px',
    paddingBlock: '1px',
    fontVariantNumeric: 'tabular-nums',
  },
  stepContent: {
    display: 'grid',
    rowGap: '3px',
    minWidth: 0,
  },
  stepTitleLine: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: '7px',
    rowGap: '3px',
    minWidth: 0,
  },
  stepName: {
    fontSize: '15px',
    fontWeight: font.weightHeavy,
    color: colors.line,
    lineHeight: 1.3,
  },
  condGroup: {
    display: 'inline-flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '3px',
  },
  stepNoteChip: {
    fontFamily: font.sans,
    fontSize: '10.5px',
    fontWeight: font.weightMedium,
    color: colors.dim,
    opacity: 0.78,
    backgroundColor: colors.ground,
    borderRadius: '4px',
    paddingInline: '5px',
    paddingBlock: '0px',
    lineHeight: 1.5,
    whiteSpace: 'nowrap',
  },
  stepNoteNegated: {
    borderWidth: '1px',
    borderStyle: 'dashed',
    borderColor: colors.rule,
  },
  condJoin: {
    fontFamily: font.sans,
    fontSize: '10px',
    fontWeight: font.weightMedium,
    color: colors.notReached,
  },
  stopButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'help',
    borderRadius: '4px',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.line}` },
    outlineOffset: '2px',
  },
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
  reviewMark: {
    display: 'inline-flex',
    alignItems: 'center',
    height: '24px',
    fontSize: font.sizeSm,
    fontWeight: font.weightHeavy,
    fontVariantNumeric: 'tabular-nums',
    color: colors.line,
    cursor: 'help',
    whiteSpace: 'nowrap',
  },
  reviewSentBack: {
    color: colors.sand,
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
  old: { borderColor: colors.dim, borderStyle: 'dashed', color: colors.dim, backgroundColor: colors.surfaceBand },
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

function StepMeasureButton({ pill }: { pill: MeasurePill }) {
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

/** Row-based step list aligned on the center 72px track: Measures & Work items left, step badge + name + conditionals right. */
export function StageStepsRows({
  stage,
  measures,
  openItems,
  onOpenStep,
}: {
  stage: WorkflowPageStage
  measures: readonly ShownMeasure[]
  openItems: OpenItems
  onOpenStep?: (step: WorkflowPageStep) => void
}) {
  const waiting = stage.waiting_here ?? []
  const trackSpecs = trackSpecsOf(stage.steps.map((step) => ({ kind: 'step' as const, step })))

  return (
    <ol {...stylex.props(styles.list)} aria-label={`steps of stage ${stage.n}, ${stage.name}`}>
      {waiting.length > 0 && (
        <li data-testid="stage-waiting-row" {...stylex.props(styles.waitingRow)}>
          <div {...stylex.props(styles.leftCellCenter)}>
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
          </div>
          <div {...stylex.props(styles.trackCol)}>
            <span aria-hidden {...stylex.props(styles.trackLine)} />
            <span
              data-tip="Waiting to start this stage"
              aria-label="Waiting to start this stage"
              role="img"
              tabIndex={0}
              {...stylex.props(styles.waitingNode)}
            />
          </div>
          <div {...stylex.props(styles.waitingLabel)}>waiting to start</div>
        </li>
      )}

      {stage.steps.map((step, index) => {
        const spec = trackSpecs[index]!
        const kind = stopKindOf(step)
        const stopTip = step.when ? `${STOP_TIPS[kind]}: ${step.when}` : STOP_TIPS[kind]
        const waitingIds = new Set((step.waiting_here ?? []).map((item) => item.work_item_id))
        const active = step.here_now.filter((item) => !waitingIds.has(item.work_item_id))
        const isMain = spec.mode === 'main' || spec.mode === 'removed'
        const isSiding = spec.mode === 'siding'
        const isForkTop = spec.mode === 'alt-first' || spec.mode === 'alt-mid'
        const isBranch = spec.mode === 'alt-first' || spec.mode === 'alt-mid' || spec.mode === 'alt-last'
        const condTokens = conditionTokensOf(step, isBranch)
        const condTip = step.when ? `only when ${step.when}` : undefined
        const stepPills = pillsOf(measures, step.marks ?? [], 'at this step', openItems)
        const openStep = onOpenStep ? () => onOpenStep(step) : undefined

        return (
          <li
            key={step.guid}
            data-testid="walk-step"
            role={openStep ? 'button' : undefined}
            tabIndex={openStep ? 0 : undefined}
            aria-label={openStep ? `${stage.n}.${step.n} ${step.name}` : undefined}
            onClick={openStep}
            onKeyDown={openStep ? onEnterOrSpace(openStep) : undefined}
            {...stylex.props(
              styles.stepRow,
              spec.mode === 'siding' && styles.stepRowSiding,
              spec.mode === 'alt-last' && styles.stepRowAltLast,
            )}
          >
            <div {...stylex.props(styles.leftCell, isMain && styles.leftCellMain, isForkTop && styles.leftCellFork, isSiding && styles.leftCellSiding)}>
              {stepPills.length > 0 && (
                <span {...stylex.props(styles.measuresGroup)}>
                  {stepPills.map((pill) => (
                    <StepMeasureButton key={pill.measure} pill={pill} />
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
                  ↩ {step.reviews.sent_back}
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
                  ✓ {step.reviews.passed}
                </span>
              )}
              {active.length > 0 && (
                <button
                  type="button"
                  data-testid="item-box"
                  data-state="active"
                  data-tip={describeItems(active, 'here now')}
                  aria-label={describeItems(active, 'here now')}
                  onClick={stopClick((point) => openItems('here now', active, point))}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter' && event.key !== ' ') return
                    event.stopPropagation()
                    event.preventDefault()
                    const box = event.currentTarget.getBoundingClientRect()
                    openItems('here now', active, { x: box.right, y: box.bottom })
                  }}
                  {...stylex.props(styles.itemPill)}
                >
                  <span>{active.length}</span>
                  <span aria-hidden {...stylex.props(styles.itemDot)} />
                </button>
              )}
            </div>

            <TrackRail
              spec={spec}
              testId="workflow-track"
              showLeader
              compact
              stop={
                <span
                  data-testid="stop"
                  data-kind={kind}
                  data-tip={stopTip}
                  aria-label={stopTip}
                  role="img"
                  tabIndex={0}
                  onClick={(event) => event.stopPropagation()}
                  {...stylex.props(styles.stopButton)}
                >
                  <GateStop kind={kind} size={18} tip={null} />
                </span>
              }
            />

            <div {...stylex.props(styles.rightCell, isMain && styles.rightCellMain, isForkTop && styles.rightCellFork, isSiding && styles.rightCellSiding)}>
              <span {...stylex.props(styles.stepNum)}>
                {stage.n}.{step.n}
              </span>
              <div {...stylex.props(styles.stepContent)}>
                <div {...stylex.props(styles.stepTitleLine)}>
                  <span {...stylex.props(styles.stepName)}>{step.name}</span>
                  {condTokens.length > 0 && (
                    <span data-testid="step-note" data-tip={condTip} {...stylex.props(styles.condGroup)}>
                      {condTokens.map((token, idx) =>
                        token.kind === 'join' ? (
                          <span key={idx} {...stylex.props(styles.condJoin)}>
                            {token.label}
                          </span>
                        ) : (
                          <span key={idx} {...stylex.props(styles.stepNoteChip, token.negated && styles.stepNoteNegated)}>
                            {token.label}
                          </span>
                        ),
                      )}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
