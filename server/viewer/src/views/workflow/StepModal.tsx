import * as stylex from '@stylexjs/stylex'
import { useEffect } from 'react'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import type { ShownMeasure, StepProcess, WorkItemPageStep } from '../../types'
import { ConditionTags, tokenizeConditionString } from '../../ui/LabelTag'
import { hashCondition, readsLabelsTip } from '../labelWords'
import { StepRunSection } from '../item/StepDetail'
import { Facts, GateStop, StepSpecBody, stopKindOf } from './StepProcess'

const styles = stylex.create({
  backdrop: {
    position: 'fixed',
    inset: 0,
    zIndex: 40,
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
  head: {
    display: 'grid',
    rowGap: space.xs,
    paddingBlock: space.lg,
    paddingInline: space.xl,
    backgroundColor: colors.surfaceBand,
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.rule,
  },
  headTop: {
    display: 'grid',
    gridTemplateColumns: '1fr auto 1fr',
    alignItems: 'center',
    gap: space.md,
  },
  eyebrow: {
    margin: 0,
    fontFamily: font.mono,
    fontSize: '11.5px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.07em',
    textTransform: 'uppercase',
    color: colors.dim,
    justifySelf: 'start',
  },
  navBtn: {
    width: '32px',
    height: '26px',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    justifySelf: 'center',
    color: { default: colors.dim, ':hover': colors.line },
    backgroundColor: { default: colors.surface, ':hover': colors.ground },
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.rule, ':hover': colors.panelRule },
    borderRadius: '13px',
    padding: 0,
    cursor: 'pointer',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '2px',
  },
  navSvg: {
    display: 'block',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '1.9px',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  },
  close: {
    justifySelf: 'end',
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
  titleRow: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.sm,
  },
  stepNum: {
    fontFamily: font.mono,
    fontSize: font.sizeXs,
    fontWeight: font.weightHeavy,
    color: colors.line,
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: '4px',
    paddingInline: '6px',
    paddingBlock: '1px',
    fontVariantNumeric: 'tabular-nums',
  },
  title: {
    margin: 0,
    fontSize: '18px',
    fontWeight: font.weightHeavy,
    color: colors.line,
    lineHeight: 1.25,
  },
  metaRow: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.sm,
    paddingTop: '2px',
  },
  body: {
    overflowY: 'auto',
    paddingBlock: space.lg,
    paddingInline: space.xl,
    display: 'grid',
    rowGap: space.xl,
    alignContent: 'start',
  },
  runSection: {
    borderTopWidth: shape.borderWidth,
    borderTopStyle: 'solid',
    borderTopColor: colors.rule,
    paddingTop: space.lg,
    fontSize: '14.5px',
    lineHeight: 1.55,
  },
  foot: {
    display: 'grid',
    gridTemplateColumns: '1fr auto 1fr',
    alignItems: 'center',
    gap: space.md,
    paddingBlock: space.md,
    paddingInline: space.xl,
    backgroundColor: colors.surfaceBand,
    borderTopWidth: shape.borderWidth,
    borderTopStyle: 'solid',
    borderTopColor: colors.rule,
  },
  footHint: {
    fontSize: font.sizeXs,
    color: colors.dim,
    justifySelf: 'start',
  },
  processLink: {
    justifySelf: 'end',
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    color: { default: colors.line, ':hover': colors.accent },
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.panelRule, ':hover': colors.accent },
    borderRadius: '14px',
    paddingBlock: '4px',
    paddingInline: space.md,
    textDecoration: 'none',
    whiteSpace: 'nowrap',
  },
})

export interface StepModalStep {
  n: number
  guid: string
  name: string
  gate: 'self' | 'drillmaster' | 'owner'
  when: string | null
  alternative: { input: string; value: string } | null
  process?: StepProcess
}

/** Unified step popup shared by Overview and Work Item: shows Instruction + Policies, plus work-item artifacts/reports when opened from a work item. */
export function StepModal({
  stage,
  step,
  process,
  workItem,
  processHref,
  prev,
  next,
  onClose,
}: {
  stage: { n: number; name: string }
  step: StepModalStep
  process?: StepProcess
  workItem?: { issue: string; step: WorkItemPageStep; measures: readonly ShownMeasure[]; artifactUrl?: (name: string) => string }
  processHref?: string
  prev?: { label: string; onClick: () => void } | null
  next?: { label: string; onClick: () => void } | null
  onClose: () => void
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopImmediatePropagation()
      onClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])

  const resolvedProcess = process ?? step.process
  const kind = stopKindOf(step.gate, resolvedProcess?.when ?? step.when)
  const conditionLabel = step.alternative
    ? hashCondition(step.alternative.value, resolvedProcess?.labels)
    : step.when
      ? `if ${hashCondition(step.when, resolvedProcess?.labels)}`
      : null
  const conditionTip = resolvedProcess?.labels.length ? readsLabelsTip(resolvedProcess.labels) : undefined

  return (
    <div {...stylex.props(styles.backdrop)} onClick={onClose} data-testid="step-popup-backdrop">
      <section
        role="dialog"
        aria-modal="true"
        aria-label={`${stage.n}.${step.n} ${step.name}`}
        data-testid="step-popup"
        onClick={(event) => event.stopPropagation()}
        {...stylex.props(styles.dialog)}
      >
        <header {...stylex.props(styles.head)}>
          <div {...stylex.props(styles.headTop)}>
            <p {...stylex.props(styles.eyebrow)}>
              {workItem ? `${workItem.issue} · ` : ''}
              {String(stage.n).padStart(2, '0')} · {stage.name}
            </p>
            {prev ? (
              <button
                type="button"
                data-testid="step-popup-prev"
                data-tip={`Previous step: ${prev.label}`}
                aria-label={`Previous step: ${prev.label}`}
                onClick={prev.onClick}
                {...stylex.props(styles.navBtn)}
              >
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden {...stylex.props(styles.navSvg)}>
                  <path d="M3.5 6.8 L7 3.3 L10.5 6.8" />
                  <path d="M3.5 10.7 L7 7.2 L10.5 10.7" />
                </svg>
              </button>
            ) : (
              <span aria-hidden />
            )}
            <button type="button" aria-label="close step popup" onClick={onClose} {...stylex.props(styles.close)}>
              ×
            </button>
          </div>
          <div {...stylex.props(styles.titleRow)}>
            <GateStop kind={kind} size={18} />
            <span {...stylex.props(styles.stepNum)}>
              {stage.n}.{step.n}
            </span>
            <h2 {...stylex.props(styles.title)}>{step.name}</h2>
            {conditionLabel && <ConditionTags tokens={tokenizeConditionString(conditionLabel)} tip={conditionTip} size="md" />}
          </div>
          {resolvedProcess && (
            <div {...stylex.props(styles.metaRow)}>
              <Facts process={resolvedProcess} before={null} coveredCondition={conditionLabel} />
            </div>
          )}
        </header>

        <div {...stylex.props(styles.body)}>
          {resolvedProcess && <StepSpecBody process={resolvedProcess} framed={false} instructionTestId="step-popup-instruction" />}
          {workItem && (
            <div {...stylex.props(resolvedProcess && styles.runSection)}>
              <StepRunSection key={workItem.step.guid} step={workItem.step} measures={workItem.measures} artifactUrl={workItem.artifactUrl} />
            </div>
          )}
        </div>

        <footer {...stylex.props(styles.foot)}>
          <span {...stylex.props(styles.footHint)}>Esc to close</span>
          {next ? (
            <button
              type="button"
              data-testid="step-popup-next"
              data-tip={`Next step: ${next.label}`}
              aria-label={`Next step: ${next.label}`}
              onClick={next.onClick}
              {...stylex.props(styles.navBtn)}
            >
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden {...stylex.props(styles.navSvg)}>
                <path d="M3.5 3.3 L7 6.8 L10.5 3.3" />
                <path d="M3.5 7.2 L7 10.7 L10.5 7.2" />
              </svg>
            </button>
          ) : (
            <span aria-hidden />
          )}
          {processHref ? (
            <a href={processHref} onClick={onClose} data-testid="step-popup-process-link" {...stylex.props(styles.processLink)}>
              go to step rules ›
            </a>
          ) : (
            <span aria-hidden />
          )}
        </footer>
      </section>
    </div>
  )
}
