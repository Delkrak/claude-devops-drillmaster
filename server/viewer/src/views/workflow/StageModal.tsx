import * as stylex from '@stylexjs/stylex'
import { useEffect, useState } from 'react'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import type { WorkflowPageStage } from '../../types'
import { StageSteps } from './StepProcess'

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
    maxWidth: '840px',
    maxHeight: '88vh',
    display: 'grid',
    gridTemplateRows: 'auto minmax(0, 1fr) auto',
    backgroundColor: colors.ground,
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
    gridTemplateColumns: '1fr auto 1fr',
    alignItems: 'center',
    gap: space.md,
    paddingBlock: space.md,
    paddingInline: space.xl,
    backgroundColor: colors.surfaceBand,
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.rule,
  },
  eyebrow: {
    margin: 0,
    fontFamily: font.mono,
    fontSize: '12px',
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
  body: {
    overflowY: 'auto',
    padding: space.lg,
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

/** Popup modal showing a full stage's Process view (left train track, steps, instructions, and policies). */
export function StageModal({
  stage,
  processHref,
  stepHref,
  prev,
  next,
  onClose,
}: {
  stage: WorkflowPageStage
  processHref: string
  stepHref: (guid: string) => string
  prev?: { label: string; onClick: () => void } | null
  next?: { label: string; onClick: () => void } | null
  onClose: () => void
}) {
  const [openSteps, setOpenSteps] = useState<Set<string>>(() => new Set())

  useEffect(() => {
    setOpenSteps(new Set())
  }, [stage.guid])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopImmediatePropagation()
      onClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])

  const toggleStep = (guid: string) => {
    setOpenSteps((prev) => {
      const next = new Set(prev)
      if (next.has(guid)) next.delete(guid)
      else next.add(guid)
      return next
    })
  }

  const toggleStage = (guids: string[], open: boolean) => {
    setOpenSteps((prev) => {
      const next = new Set(prev)
      for (const guid of guids) {
        if (open) next.add(guid)
        else next.delete(guid)
      }
      return next
    })
  }

  return (
    <div {...stylex.props(styles.backdrop)} onClick={onClose} data-testid="stage-popup-backdrop">
      <section
        role="dialog"
        aria-modal="true"
        aria-label={`Stage ${stage.n}, ${stage.name}`}
        data-testid="stage-popup"
        onClick={(event) => event.stopPropagation()}
        {...stylex.props(styles.dialog)}
      >
        <header {...stylex.props(styles.head)}>
          <p {...stylex.props(styles.eyebrow)}>
            Stage {String(stage.n).padStart(2, '0')} · {stage.name}
          </p>
          {prev ? (
            <button
              type="button"
              data-testid="stage-popup-prev"
              data-tip={`Previous stage: ${prev.label}`}
              aria-label={`Previous stage: ${prev.label}`}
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
          <button type="button" aria-label="close stage popup" onClick={onClose} {...stylex.props(styles.close)}>
            ×
          </button>
        </header>

        <div {...stylex.props(styles.body)}>
          <StageSteps
            stage={{ n: stage.n, name: stage.name, purpose: stage.purpose, when: stage.when }}
            steps={stage.steps.map((step) => ({
              n: step.n,
              guid: step.guid,
              name: step.name,
              gate: step.gate,
              alternative: step.alternative,
              process: step.process,
              mark: null,
              was_at: null,
              was: null,
            }))}
            openSteps={openSteps}
            onToggleStep={toggleStep}
            onToggleStage={toggleStage}
            stepHref={stepHref}
          />
        </div>

        <footer {...stylex.props(styles.foot)}>
          <span {...stylex.props(styles.footHint)}>Esc to close</span>
          {next ? (
            <button
              type="button"
              data-testid="stage-popup-next"
              data-tip={`Next stage: ${next.label}`}
              aria-label={`Next stage: ${next.label}`}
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
          <a href={processHref} onClick={onClose} data-testid="stage-popup-process-link" {...stylex.props(styles.processLink)}>
            open in process ›
          </a>
        </footer>
      </section>
    </div>
  )
}
