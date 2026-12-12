import * as stylex from '@stylexjs/stylex'
import { useEffect } from 'react'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import type { WorkflowPageStage, WorkflowPageStep } from '../../types'
import { Markdown } from '../../ui/Markdown'
import { Facts, GateStop, Policies, stopKindOf } from './StepProcess'

const styles = stylex.create({
  backdrop: {
    position: 'fixed',
    inset: 0,
    zIndex: 30,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xl,
    backgroundColor: 'rgba(23, 26, 24, 0.38)',
  },
  dialog: {
    width: '100%',
    maxWidth: '680px',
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
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  },
  close: {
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
  chip: {
    fontFamily: font.mono,
    fontSize: '11px',
    fontWeight: font.weightBold,
    color: colors.dim,
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: '4px',
    paddingInline: '6px',
    paddingBlock: '1px',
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
  block: {
    display: 'grid',
    rowGap: space.md,
  },
  blockLabel: {
    margin: 0,
    color: colors.dim,
    fontSize: '11.5px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
  },
  foot: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  },
  processLink: {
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

/** Popup modal displaying a step's full process, markdown instruction, facts, and policy rules. */
export function StepModal({
  stage,
  step,
  processHref,
  onClose,
}: {
  stage: WorkflowPageStage
  step: WorkflowPageStep
  processHref: string
  onClose: () => void
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const kind = stopKindOf(step.gate, step.process.when)
  const conditionLabel = step.alternative ? `${step.alternative.input}: ${step.alternative.value}` : step.when ? `only when ${step.when}` : null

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
              {String(stage.n).padStart(2, '0')} · {stage.name}
            </p>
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
            {conditionLabel && <span {...stylex.props(styles.chip)}>{conditionLabel}</span>}
          </div>
          <div {...stylex.props(styles.metaRow)}>
            <Facts process={step.process} before={null} />
          </div>
        </header>

        <div {...stylex.props(styles.body)}>
          <div {...stylex.props(styles.block)} data-testid="step-popup-instruction">
            <p {...stylex.props(styles.blockLabel)}>What it does</p>
            <Markdown text={step.process.instruction} />
          </div>
          <Policies process={step.process} before={null} />
        </div>

        <footer {...stylex.props(styles.foot)}>
          <span {...stylex.props(styles.footHint)}>Esc to close</span>
          <a href={processHref} onClick={onClose} data-testid="step-popup-process-link" {...stylex.props(styles.processLink)}>
            open in process ›
          </a>
        </footer>
      </section>
    </div>
  )
}
