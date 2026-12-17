import * as stylex from '@stylexjs/stylex'
import { useState } from 'react'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import type { StagedBand as Band } from '../../types'
import { InlineMarkdown, Markdown } from '../../ui/Markdown'

const COMPACT = '@media (max-width: 900px)'
const TOP_BAR = '@media (max-width: 960px)'

const styles = stylex.create({
  bar: {
    position: 'sticky',
    top: { default: space.sm, [TOP_BAR]: `calc(${shape.headerHeight} + 8px)` },
    zIndex: 6,
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusLg,
    boxShadow: '0 8px 24px rgba(23, 26, 24, 0.11)',
    paddingBlock: space.sm,
    paddingInline: { default: space.lg, [COMPACT]: space.md },
    fontFamily: font.sans,
    color: colors.line,
    display: 'grid',
    rowGap: space.md,
  },
  waiting: {
    // Opaque surface beneath sandSoft so scrolled stage cards never bleed through while floating.
    backgroundColor: colors.surface,
    backgroundImage: `linear-gradient(${colors.sandSoft}, ${colors.sandSoft})`,
    borderColor: colors.sand,
  },
  line: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: { default: space.md, [COMPACT]: space.sm },
    rowGap: space.xs,
    minHeight: '32px',
  },
  summary: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: space.sm,
    rowGap: '2px',
    minWidth: 0,
    flexGrow: 1,
  },
  title: {
    margin: 0,
    fontSize: { default: font.sizeSm, [COMPACT]: font.sizeXs },
    fontWeight: font.weightHeavy,
    color: colors.line,
  },
  sep: {
    color: colors.dim,
    fontSize: { default: font.sizeSm, [COMPACT]: font.sizeXs },
  },
  approval: {
    fontSize: { default: font.sizeSm, [COMPACT]: font.sizeXs },
    fontWeight: font.weightBold,
    color: colors.dim,
  },
  approvalBone: {
    color: colors.line,
  },
  approvalWaiting: {
    color: colors.sand,
  },
  controls: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.sm,
    marginLeft: 'auto',
    flexShrink: 0,
  },
  toggleButton: {
    display: 'inline-flex',
    alignItems: 'center',
    fontFamily: font.sans,
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    color: { default: colors.dim, ':hover': colors.line },
    backgroundColor: 'transparent',
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.panelRule, ':hover': colors.dim },
    borderRadius: shape.radiusSm,
    paddingBlock: space.xs,
    paddingInline: space.sm,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.line}` },
    outlineOffset: '2px',
  },
  toggleButtonOn: {
    color: { default: colors.surface, ':hover': colors.surface },
    backgroundColor: colors.line,
    borderColor: colors.line,
  },
  disclosureButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    fontFamily: font.sans,
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    color: { default: colors.dim, ':hover': colors.line },
    backgroundColor: 'transparent',
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.panelRule, ':hover': colors.dim },
    borderRadius: shape.radiusSm,
    paddingBlock: space.xs,
    paddingInline: space.sm,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.line}` },
    outlineOffset: '2px',
  },
  chevronSvg: {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '1.8px',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  },
  chevronOpen: {
    transform: 'rotate(90deg)',
  },
  switch: {
    display: 'inline-flex',
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.panelRule,
    borderRadius: shape.radiusSm,
    overflow: 'hidden',
  },
  switchButton: {
    fontFamily: font.sans,
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    color: { default: colors.dim, ':hover': colors.line },
    backgroundColor: 'transparent',
    borderWidth: 0,
    borderStyle: 'none',
    paddingBlock: space.xs,
    paddingInline: { default: space.md, [COMPACT]: space.sm },
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.line}` },
    outlineOffset: '-2px',
  },
  switchOn: {
    color: { default: colors.surface, ':hover': colors.surface },
    backgroundColor: colors.line,
  },
  details: {
    borderTopWidth: shape.borderWidth,
    borderTopStyle: 'solid',
    borderTopColor: colors.panelRule,
    paddingTop: space.md,
    paddingBottom: space.xs,
    maxHeight: '60vh',
    overflowY: 'auto',
    display: 'grid',
    rowGap: space.sm,
  },
  changes: {
    margin: 0,
    paddingLeft: space.lg,
    display: 'grid',
    rowGap: space.xs,
    fontSize: font.sizeSm,
    lineHeight: 1.45,
    maxWidth: '65ch',
  },
  dim: {
    margin: 0,
    color: colors.dim,
    fontSize: font.sizeSm,
    lineHeight: 1.45,
  },
  // Warnings are bone, never sand (Meaning-Only Colour Rule).
  warning: {
    margin: 0,
    color: colors.line,
    fontSize: font.sizeSm,
    fontWeight: font.weightBold,
    lineHeight: 1.45,
    maxWidth: '65ch',
  },
  reviewBlock: {
    display: 'grid',
    rowGap: space.xs,
    paddingTop: space.xs,
  },
  reviewLabel: {
    margin: 0,
    color: colors.dim,
    fontSize: '11.5px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
  },
  reviewText: {
    margin: 0,
    fontSize: font.sizeSm,
    whiteSpace: 'pre-wrap',
    lineHeight: 1.5,
    maxWidth: '65ch',
    color: colors.line,
  },
})

const OPEN_ITEMS_WORDS = { redo: 'open work items redo it', go_through: 'open work items go through' }

function approvalLine(band: Band) {
  const handIn = band.hand_in
  if (!handIn) return { short: 'Not handed in yet', note: 'Owner decides once Agent hands it in.', tone: 'dim' as const }
  // Owner approves a hand-in by naming the workflow version it makes (issue #64).
  const named = handIn.version ? `workflow ${handIn.version} (hand-in ${handIn.n})` : `hand-in ${handIn.n}`
  if (handIn.decided === 'approved') return { short: `Owner approved ${named}`, note: 'Agent applies it.', tone: 'bone' as const }
  if (handIn.decided === 'declined') return { short: `Owner sent ${named} back`, note: null, tone: 'dim' as const }
  return {
    short: `${named.charAt(0).toUpperCase()}${named.slice(1)} waits for Owner`,
    note: `A yes counts when it names it ("${handIn.version ? `approve workflow ${handIn.version}` : `yes to hand-in ${handIn.n}`}").`,
    tone: 'sand' as const,
  }
}

/** The staged change at the top of the process page: one line with "the changes" disclosure and now / after switch. */
export function StagedBand({
  band,
  showing,
  show,
  changesOnly = false,
  onToggleChangesOnly,
}: {
  band: Band
  showing: 'now' | 'after'
  show: (view: 'now' | 'after') => void
  changesOnly?: boolean
  onToggleChangesOnly?: () => void
}) {
  const [open, setOpen] = useState(false)
  const approval = approvalLine(band)
  const waitsForOwner = approval.tone === 'sand'
  const hasWarnings = Boolean(band.does_not_apply || band.workflow_moved)

  return (
    <section {...stylex.props(styles.bar, waitsForOwner && styles.waiting)} data-testid="staged-band" aria-label="the staged change">
      <div {...stylex.props(styles.line)}>
        <div {...stylex.props(styles.summary)}>
          <span {...stylex.props(styles.title)}>
            Staged: {band.changes.length} change{band.changes.length === 1 ? '' : 's'} to workflow {band.base_version}
            {band.after_version ? `, making ${band.after_version} (${band.level})` : ''}
          </span>
          <span {...stylex.props(styles.sep)} aria-hidden>
            ·
          </span>
          <span
            {...stylex.props(styles.approval, approval.tone === 'bone' && styles.approvalBone, waitsForOwner && styles.approvalWaiting)}
            data-testid="staged-approval"
          >
            {approval.short}
          </span>
        </div>
        <div {...stylex.props(styles.controls)}>
          <button type="button" aria-expanded={open} onClick={() => setOpen((was) => !was)} {...stylex.props(styles.disclosureButton)}>
            the changes
            <svg width="12" height="12" viewBox="0 0 14 14" aria-hidden {...stylex.props(styles.chevronSvg, open && styles.chevronOpen)}>
              <path d="M5 3.5 L9 7 L5 10.5" />
            </svg>
          </button>
          <div {...stylex.props(styles.switch)} role="group" aria-label="which workflow the page shows">
            {(['now', 'after'] as const).map((view) => (
              <button key={view} type="button" aria-pressed={showing === view} onClick={() => show(view)} {...stylex.props(styles.switchButton, showing === view && styles.switchOn)}>
                {view === 'after' ? 'after the change' : 'now'}
              </button>
            ))}
          </div>
          {onToggleChangesOnly && (
            <button
              type="button"
              aria-pressed={showing === 'after' && changesOnly}
              onClick={() => {
                if (showing !== 'after') {
                  show('after')
                  if (!changesOnly) onToggleChangesOnly()
                } else {
                  onToggleChangesOnly()
                }
              }}
              data-testid="staged-changes-only"
              {...stylex.props(styles.toggleButton, showing === 'after' && changesOnly && styles.toggleButtonOn)}
            >
              changes only
            </button>
          )}
        </div>
      </div>

      {open && (
        <div {...stylex.props(styles.details)}>
          <ol {...stylex.props(styles.changes)}>
            {band.changes.map((change) => (
              <li key={change.n} data-testid="staged-change">
                <InlineMarkdown text={change.change} allowLinks />: <InlineMarkdown text={change.purpose} allowLinks />{' '}
                <span {...stylex.props(styles.dim)}>
                  ({change.level}; {OPEN_ITEMS_WORDS[change.open_items]})
                </span>
              </li>
            ))}
          </ol>
          {band.note && (
            <div {...stylex.props(styles.reviewBlock)} data-testid="staged-note">
              <p {...stylex.props(styles.reviewLabel)}>Note on the version</p>
              <Markdown text={band.note} />
            </div>
          )}
          {approval.note && <p {...stylex.props(styles.dim)}>{approval.note}</p>}
          {hasWarnings && (
            <>
              {band.does_not_apply && (
                <div {...stylex.props(styles.warning)}>
                  <Markdown text={`It doesn't apply: ${band.does_not_apply}`} />
                </div>
              )}
              {band.workflow_moved && (
                <p {...stylex.props(styles.warning)}>
                  The workflow moved from {band.workflow_moved.from} to {band.workflow_moved.to} under it: Agent rebases it before it is handed in.
                </p>
              )}
            </>
          )}
          {band.hand_in && (
            <div {...stylex.props(styles.reviewBlock)}>
              <p {...stylex.props(styles.reviewLabel)}>
                Drillmaster's review of hand-in {band.hand_in.n}
                {band.hand_in.version ? ` (workflow ${band.hand_in.version})` : ''}
              </p>
              <Markdown text={band.hand_in.review} />
            </div>
          )}
        </div>
      )}
    </section>
  )
}
