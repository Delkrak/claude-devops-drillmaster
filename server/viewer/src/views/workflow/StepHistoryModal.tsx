import * as stylex from '@stylexjs/stylex'
import { useEffect, useState } from 'react'
import { api, usePolled } from '../../api'
import { href } from '../../router'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import { dayAndTime } from '../../time'
import { Loading } from '../../ui/Loading'
import { Markdown } from '../../ui/Markdown'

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
  title: {
    margin: 0,
    fontSize: '18px',
    fontWeight: font.weightHeavy,
    color: colors.line,
    lineHeight: 1.25,
  },
  body: {
    overflowY: 'auto',
    paddingBlock: space.lg,
    paddingInline: space.xl,
    display: 'grid',
    rowGap: space.lg,
    alignContent: 'start',
  },
  toggles: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: space.xs,
  },
  toggle: {
    paddingBlock: '4px',
    paddingInline: space.md,
    borderRadius: '14px',
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.panelRule, ':hover': colors.accent },
    backgroundColor: colors.ground,
    color: { default: colors.line, ':hover': colors.accent },
    fontFamily: font.sans,
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    cursor: 'pointer',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '2px',
  },
  toggleActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
    color: colors.accent,
  },
  list: {
    margin: 0,
    padding: 0,
    listStyle: 'none',
    display: 'grid',
    rowGap: space.md,
  },
  card: {
    display: 'grid',
    rowGap: '6px',
    backgroundColor: colors.ground,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusSm,
    paddingBlock: space.md,
    paddingInline: space.lg,
  },
  cardHead: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.sm,
  },
  version: {
    fontFamily: font.mono,
    fontSize: font.sizeXs,
    fontWeight: font.weightHeavy,
    color: colors.line,
  },
  badge: {
    fontFamily: font.mono,
    fontSize: '11px',
    fontWeight: font.weightHeavy,
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
    color: colors.dim,
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: '4px',
    paddingInline: '6px',
    paddingBlock: '1px',
  },
  badgeAdded: {
    color: colors.helped,
    borderColor: colors.helped,
    backgroundColor: colors.helpedSoft,
  },
  badgeChanged: {
    color: colors.sand,
    borderColor: colors.sand,
    backgroundColor: colors.sandSoft,
  },
  date: {
    marginLeft: 'auto',
    fontFamily: font.mono,
    fontSize: '11.5px',
    color: colors.dim,
    fontVariantNumeric: 'tabular-nums',
  },
  instructionBox: {
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusSm,
    paddingBlock: space.sm,
    paddingInline: space.md,
  },
  itemLink: {
    fontFamily: font.mono,
    fontSize: '11px',
    fontWeight: font.weightHeavy,
    color: { default: colors.accent, ':hover': colors.line },
    textDecoration: 'none',
  },
  empty: {
    margin: 0,
    fontSize: font.sizeSm,
    color: colors.dim,
  },
  foot: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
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
})

/** Popup modal displaying a step's version-by-version evolution, retrospective/post-mortem feedback, and gate activity. */
export function StepHistoryModal({
  projectId,
  guid,
  label,
  eyebrow = 'Step History',
  onClose,
}: {
  projectId: string
  guid: string
  label: string
  eyebrow?: string
  onClose: () => void
}) {
  const loaded = usePolled(() => api.componentHistory(projectId, guid), `${projectId}:hist:${guid}`, null, null)
  const [tab, setTab] = useState<'versions' | 'feedback' | 'activity'>('versions')

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div {...stylex.props(styles.backdrop)} onClick={onClose} data-testid="step-history-backdrop">
      <section
        role="dialog"
        aria-modal="true"
        aria-label={`History of ${label}`}
        data-testid="step-history-modal"
        onClick={(event) => event.stopPropagation()}
        {...stylex.props(styles.dialog)}
      >
        <header {...stylex.props(styles.head)}>
          <div {...stylex.props(styles.headTop)}>
            <p {...stylex.props(styles.eyebrow)}>{eyebrow}</p>
            <button type="button" aria-label="close step history" onClick={onClose} {...stylex.props(styles.close)}>
              ×
            </button>
          </div>
          <h2 {...stylex.props(styles.title)}>{label}</h2>
        </header>

        <div {...stylex.props(styles.body)}>
          <Loading loaded={loaded}>
            {(history) => (
              <>
                <div {...stylex.props(styles.toggles)}>
                  <button type="button" aria-pressed={tab === 'versions'} onClick={() => setTab('versions')} {...stylex.props(styles.toggle, tab === 'versions' && styles.toggleActive)}>
                    versions · {history.versions.length}
                  </button>
                  <button type="button" aria-pressed={tab === 'feedback'} onClick={() => setTab('feedback')} {...stylex.props(styles.toggle, tab === 'feedback' && styles.toggleActive)}>
                    feedback · {history.feedback.length}
                  </button>
                  <button type="button" aria-pressed={tab === 'activity'} onClick={() => setTab('activity')} {...stylex.props(styles.toggle, tab === 'activity' && styles.toggleActive)}>
                    activity · {history.activity.length}
                  </button>
                </div>

                {tab === 'versions' && (
                  <ol {...stylex.props(styles.list)}>
                    {[...history.versions].reverse().map((v) => {
                      const instruction = v.definition && typeof v.definition.instruction === 'string' ? v.definition.instruction : null
                      const ruleText = v.definition && typeof v.definition.rule === 'string' ? v.definition.rule : null
                      const verifiedBy = v.definition && typeof v.definition.verified_by === 'string' ? v.definition.verified_by : null
                      return (
                        <li key={v.version} {...stylex.props(styles.card)}>
                          <div {...stylex.props(styles.cardHead)}>
                            <span {...stylex.props(styles.version)}>v{v.version}</span>
                            <span
                              {...stylex.props(
                                styles.badge,
                                v.change === 'added' && styles.badgeAdded,
                                v.change === 'changed' && styles.badgeChanged,
                              )}
                            >
                              {v.change}
                            </span>
                            <span {...stylex.props(styles.date)}>{dayAndTime(v.at)}</span>
                          </div>
                          <Markdown text={v.reason} fullWidth />
                          {instruction && (v.change === 'added' || v.change === 'changed') && (
                            <div {...stylex.props(styles.instructionBox)}>
                              <Markdown text={instruction} fullWidth />
                            </div>
                          )}
                          {ruleText && (v.change === 'added' || v.change === 'changed') && (
                            <div {...stylex.props(styles.instructionBox)}>
                              <Markdown text={ruleText} fullWidth />
                              {verifiedBy && <p {...stylex.props(styles.footHint)}>✓ {verifiedBy}</p>}
                            </div>
                          )}
                        </li>
                      )
                    })}
                  </ol>
                )}

                {tab === 'feedback' &&
                  (history.feedback.length === 0 ? (
                    <p {...stylex.props(styles.empty)}>No post-mortem or retrospective feedback mentions this step yet.</p>
                  ) : (
                    <ul {...stylex.props(styles.list)}>
                      {[...history.feedback].reverse().map((entry) => (
                        <li key={`${entry.id}-${entry.text.slice(0, 16)}`} {...stylex.props(styles.card)}>
                          <div {...stylex.props(styles.cardHead)}>
                            <span {...stylex.props(styles.badge)}>{entry.type.replace(/_/g, ' ')}</span>
                            {entry.work_item_id && (
                              <a href={href.workItem(projectId, entry.work_item_id)} onClick={onClose} {...stylex.props(styles.itemLink)}>
                                open work item ›
                              </a>
                            )}
                            <span {...stylex.props(styles.date)}>{dayAndTime(entry.at)}</span>
                          </div>
                          <Markdown text={entry.text} fullWidth />
                        </li>
                      ))}
                    </ul>
                  ))}

                {tab === 'activity' &&
                  (history.activity.length === 0 ? (
                    <p {...stylex.props(styles.empty)}>No gate activity recorded on this step yet.</p>
                  ) : (
                    <ul {...stylex.props(styles.list)}>
                      {[...history.activity].reverse().map((entry) => (
                        <li key={`${entry.id}-${entry.text.slice(0, 16)}`} {...stylex.props(styles.card)}>
                          <div {...stylex.props(styles.cardHead)}>
                            <span {...stylex.props(styles.badge)}>{entry.type.replace(/_/g, ' ')}</span>
                            {entry.work_item_id && (
                              <a href={href.workItem(projectId, entry.work_item_id)} onClick={onClose} {...stylex.props(styles.itemLink)}>
                                open work item ›
                              </a>
                            )}
                            <span {...stylex.props(styles.date)}>{dayAndTime(entry.at)}</span>
                          </div>
                          <Markdown text={entry.text} fullWidth />
                        </li>
                      ))}
                    </ul>
                  ))}
              </>
            )}
          </Loading>
        </div>

        <footer {...stylex.props(styles.foot)}>
          <span {...stylex.props(styles.footHint)}>Esc to close</span>
        </footer>
      </section>
    </div>
  )
}
