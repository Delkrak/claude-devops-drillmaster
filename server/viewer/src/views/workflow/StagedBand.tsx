import * as stylex from '@stylexjs/stylex'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import type { StagedBand as Band } from '../../types'

const styles = stylex.create({
  band: {
    paddingBlock: space.md,
    paddingInline: space.lg,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.panelRule,
    borderRadius: shape.radiusLg,
    fontFamily: font.sans,
    color: colors.line,
    display: 'grid',
    gap: space.sm,
  },
  waiting: { borderColor: colors.sand },
  top: { display: 'flex', alignItems: 'center', gap: space.md },
  title: { margin: 0, fontSize: font.sizeMd, fontWeight: font.weightHeavy, color: colors.line },
  dim: { color: colors.dim, fontSize: font.sizeSm },
  switch: { marginLeft: 'auto', display: 'flex', gap: space.xs, flexShrink: 0 },
  switchButton: {
    fontFamily: font.sans,
    fontSize: font.sizeSm,
    fontWeight: font.weightBold,
    color: colors.dim,
    backgroundColor: 'transparent',
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.panelRule,
    borderRadius: shape.radiusSm,
    paddingBlock: space.xs,
    paddingInline: space.md,
    cursor: 'pointer',
  },
  switchOn: { color: colors.ground, backgroundColor: colors.line, borderColor: colors.line },
  changes: { margin: 0, paddingLeft: space.lg, display: 'grid', gap: '2px', fontSize: font.sizeSm, lineHeight: 1.45 },
  approval: { margin: 0, fontSize: font.sizeSm, fontWeight: font.weightBold },
  approvalWaiting: { color: colors.sand },
  review: { fontSize: font.sizeSm, color: colors.line },
  reviewSummary: { cursor: 'pointer', color: colors.dim, fontWeight: font.weightBold },
  reviewText: { margin: 0, paddingTop: space.sm, whiteSpace: 'pre-wrap', lineHeight: 1.5, maxWidth: '72ch' },
  openItems: { color: colors.dim, fontSize: font.sizeSm },
  warning: { color: colors.sand, fontSize: font.sizeMd, margin: 0 },
  section: { margin: 0, fontSize: font.sizeSm, whiteSpace: 'pre-wrap', lineHeight: 1.5 },
})

const OPEN_ITEMS_WORDS = { redo: 'open work items redo it', go_through: 'open work items go through' }

function approvalWords(band: Band) {
  const handIn = band.hand_in
  if (!handIn) return 'Not handed in yet: Owner decides once Agent hands it in.'
  if (handIn.decided === 'approved') return `Owner approved hand-in ${handIn.n}: Agent applies it.`
  if (handIn.decided === 'declined') return `Owner sent hand-in ${handIn.n} back.`
  return `Hand-in ${handIn.n} waits for Owner: a yes counts when it names it ("yes to hand-in ${handIn.n}").`
}

/** The staged change at the top of the process page: what it changes, and where Owner's approval stands. */
export function StagedBand({ band, showing, show }: { band: Band; showing: 'now' | 'after'; show: (view: 'now' | 'after') => void }) {
  const experiment = band.hand_in?.experiment
  const waitsForOwner = band.hand_in !== null && band.hand_in.decided === null
  return (
    <section {...stylex.props(styles.band, waitsForOwner && styles.waiting)} data-testid="staged-band" aria-label="the staged change">
      <div {...stylex.props(styles.top)}>
        <h2 {...stylex.props(styles.title)}>
          Staged: {band.changes.length} change{band.changes.length === 1 ? '' : 's'} to workflow {band.base_version}
          {band.after_version ? `, making ${band.after_version} (${band.level})` : ''}
        </h2>
        <div {...stylex.props(styles.switch)} role="group" aria-label="which workflow the page shows">
          {(['after', 'now'] as const).map((view) => (
            <button key={view} type="button" aria-pressed={showing === view} onClick={() => show(view)} {...stylex.props(styles.switchButton, showing === view && styles.switchOn)}>
              {view === 'after' ? 'after the change' : 'now'}
            </button>
          ))}
        </div>
      </div>
      <span {...stylex.props(styles.dim)}>{band.retro_ids.length ? `From ${band.retro_ids.join(', ')}.` : 'Staged outside a retrospective.'}</span>
      <ol {...stylex.props(styles.changes)}>
        {band.changes.map((change) => (
          <li key={change.n} data-testid="staged-change">
            {change.change}: {change.purpose} <span {...stylex.props(styles.openItems)}>({change.level}; {OPEN_ITEMS_WORDS[change.open_items]})</span>
          </li>
        ))}
      </ol>
      {band.does_not_apply && <p {...stylex.props(styles.warning)}>It doesn't apply: {band.does_not_apply}</p>}
      {band.workflow_moved && (
        <p {...stylex.props(styles.warning)}>
          The workflow moved from {band.workflow_moved.from} to {band.workflow_moved.to} under it: Agent rebases it before it is handed in.
        </p>
      )}
      <p {...stylex.props(styles.approval, waitsForOwner && styles.approvalWaiting)} data-testid="staged-approval">
        {approvalWords(band)}
      </p>
      {band.hand_in && (
        <details {...stylex.props(styles.review)}>
          <summary {...stylex.props(styles.reviewSummary)}>Drillmaster's review of hand-in {band.hand_in.n}{experiment ? ', and how it is measured' : ''}</summary>
          <p {...stylex.props(styles.reviewText)}>{band.hand_in.review}</p>
          {experiment && (
            <p {...stylex.props(styles.reviewText)}>
              <span {...stylex.props(styles.dim)}>Measured: </span>
              {band.hand_in.experiment_problem ?? `on ${experiment.measure}${experiment.target !== undefined && experiment.target !== null ? `, aiming for ${experiment.target}` : ''}${experiment.judge_after ? `, after ${experiment.judge_after} delivered work items` : ''}: ${experiment.purpose}`}
            </p>
          )}
        </details>
      )}
    </section>
  )
}
