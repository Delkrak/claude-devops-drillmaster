// Shared time & cost Breakdown toggle and tabular metric columns reused by
// both the Work Item route and the Overview workflow railway.

import * as stylex from '@stylexjs/stylex'
import { colors, font, shape } from '../../styles/tokens.stylex'
import { formatCompactCost, formatDuration } from '../../views/item/stepMetrics'

export type BreakdownMode = 'off' | 'stages' | 'steps'

const styles = stylex.create({
  modeWrap: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
  },
  modeLabel: {
    fontFamily: font.sans,
    fontSize: '11.5px',
    fontWeight: font.weightBold,
    color: colors.dim,
    whiteSpace: 'nowrap',
  },
  modeToggle: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '2px',
    gap: '2px',
    backgroundColor: colors.ground,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: '12px',
  },
  modeIconBtn: {
    width: '24px',
    height: '20px',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
    borderWidth: 0,
    borderStyle: 'none',
    borderRadius: '10px',
    backgroundColor: 'transparent',
    color: { default: colors.dim, ':hover': colors.line },
    cursor: 'pointer',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '1px',
  },
  modeIconBtnActive: {
    backgroundColor: colors.surface,
    color: colors.line,
    boxShadow: '0 1px 2px rgb(23 26 24 / 0.12)',
  },
  modeIconSvg: {
    display: 'block',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '1.6px',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  },
  stageMetricCols: {
    display: 'inline-flex',
    alignItems: 'baseline',
    gap: '8px',
    fontFamily: font.sans,
    fontSize: '12px',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  stageTimeText: {
    color: colors.dim,
    fontWeight: font.weightMedium,
    cursor: 'help',
  },
  stageCostText: {
    color: colors.line,
    fontWeight: font.weightBold,
    cursor: 'help',
  },
  metricCols: {
    display: 'inline-flex',
    alignItems: 'center',
    height: '24px',
    gap: '10px',
    fontFamily: font.sans,
    fontSize: '12px',
    lineHeight: 1,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  metricTimeText: {
    color: colors.dim,
    fontWeight: font.weightMedium,
    minWidth: '40px',
    textAlign: 'right',
    cursor: 'help',
  },
  metricCostText: {
    color: colors.line,
    fontWeight: font.weightBold,
    minWidth: '48px',
    textAlign: 'right',
    cursor: 'help',
  },
})

/** Minimal `BREAKDOWN [ (optional ⊘) | stage icon | steps icon ]` toggle (no hover tooltips). */
export function BreakdownToggle({
  mode,
  onChange,
  allowOff = false,
  testId = 'route-metrics-toggle',
}: {
  mode: BreakdownMode
  onChange: (mode: BreakdownMode) => void
  allowOff?: boolean
  testId?: string
}) {
  return (
    <div {...stylex.props(styles.modeWrap)}>
      <span {...stylex.props(styles.modeLabel)}>Breakdown</span>
      <div role="group" aria-label="Time and cost breakdown" data-testid={testId} {...stylex.props(styles.modeToggle)}>
        {allowOff && (
          <button
            type="button"
            aria-pressed={mode === 'off'}
            aria-label="Hide cost and time breakdown"
            data-testid="metrics-mode-off"
            onClick={(event) => {
              event.stopPropagation()
              onChange('off')
            }}
            {...stylex.props(styles.modeIconBtn, mode === 'off' && styles.modeIconBtnActive)}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden {...stylex.props(styles.modeIconSvg)}>
              <circle cx="7" cy="7" r="4.5" />
              <path d="M3.8 10.2 L10.2 3.8" />
            </svg>
          </button>
        )}
        <button
          type="button"
          aria-pressed={mode === 'stages'}
          aria-label="Breakdown by stage"
          data-testid="metrics-mode-stages"
          onClick={(event) => {
            event.stopPropagation()
            onChange('stages')
          }}
          {...stylex.props(styles.modeIconBtn, mode === 'stages' && styles.modeIconBtnActive)}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden {...stylex.props(styles.modeIconSvg)}>
            <rect x="2" y="2.5" width="10" height="3.5" rx="1" />
            <rect x="2" y="8" width="10" height="3.5" rx="1" />
          </svg>
        </button>
        <button
          type="button"
          aria-pressed={mode === 'steps'}
          aria-label="Breakdown by step"
          data-testid="metrics-mode-steps"
          onClick={(event) => {
            event.stopPropagation()
            onChange('steps')
          }}
          {...stylex.props(styles.modeIconBtn, mode === 'steps' && styles.modeIconBtnActive)}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden {...stylex.props(styles.modeIconSvg)}>
            <circle cx="3" cy="3.5" r="0.9" fill="currentColor" stroke="none" />
            <path d="M5.5 3.5 H12" />
            <circle cx="3" cy="7" r="0.9" fill="currentColor" stroke="none" />
            <path d="M5.5 7 H12" />
            <circle cx="3" cy="10.5" r="0.9" fill="currentColor" stroke="none" />
            <path d="M5.5 10.5 H12" />
          </svg>
        </button>
      </div>
    </div>
  )
}

/** Borderless tabular stage time & cost line rendered beneath a stage name in `stages` mode. */
export function StageMetricSub({
  workingSeconds,
  cost,
  timeEstimated = false,
  costEstimated = false,
  timeTip,
  costTip,
}: {
  workingSeconds: number | null
  cost: number | null
  timeEstimated?: boolean
  costEstimated?: boolean
  timeTip?: string
  costTip?: string
}) {
  const costText = formatCompactCost(cost)
  if (workingSeconds === null && costText === null) return null
  return (
    <span {...stylex.props(styles.stageMetricCols)}>
      {workingSeconds !== null && (
        <span
          data-testid="stage-time"
          data-tip={timeTip ?? (timeEstimated ? 'Estimated stage working time' : 'Stage working time')}
          onClick={(event) => event.stopPropagation()}
          {...stylex.props(styles.stageTimeText)}
        >
          {timeEstimated ? '~' : ''}
          {formatDuration(workingSeconds)}
        </span>
      )}
      {costText !== null && (
        <span
          data-testid="stage-cost"
          data-tip={costTip ?? (costEstimated ? 'Estimated stage cost' : 'Stage token cost')}
          onClick={(event) => event.stopPropagation()}
          {...stylex.props(styles.stageCostText)}
        >
          {costEstimated ? '~' : ''}
          {costText}
        </span>
      )}
    </span>
  )
}

/** Borderless tabular per-step time & cost columns rendered left of the center rail in `steps` mode. */
export function StepMetricCols({
  workingSeconds,
  cost,
  timeEstimated = false,
  costEstimated = false,
  reserveCostCol = false,
  timeTip,
  costTip,
}: {
  workingSeconds: number | null
  cost: number | null
  timeEstimated?: boolean
  costEstimated?: boolean
  reserveCostCol?: boolean
  timeTip?: string
  costTip?: string
}) {
  const costText = formatCompactCost(cost)
  if (workingSeconds === null && costText === null) return null
  return (
    <span data-testid="step-metrics" {...stylex.props(styles.metricCols)}>
      {workingSeconds !== null && (
        <span
          data-testid="step-time"
          data-tip={timeTip ?? (timeEstimated ? 'Estimated working time' : 'Active working time')}
          onClick={(event) => event.stopPropagation()}
          {...stylex.props(styles.metricTimeText)}
        >
          {timeEstimated ? '~' : ''}
          {formatDuration(workingSeconds)}
        </span>
      )}
      {costText !== null ? (
        <span
          data-testid="step-cost"
          data-tip={costTip ?? (costEstimated ? 'Estimated token cost' : 'Token cost for this step')}
          onClick={(event) => event.stopPropagation()}
          {...stylex.props(styles.metricCostText)}
        >
          {costEstimated ? '~' : ''}
          {costText}
        </span>
      ) : (
        reserveCostCol && <span aria-hidden {...stylex.props(styles.metricCostText)} />
      )}
    </span>
  )
}
