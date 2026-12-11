import * as stylex from '@stylexjs/stylex'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import type { StagedBand as Band } from '../../types'

const styles = stylex.create({
  band: {
    marginTop: space.xl,
    marginInline: space.xl,
    padding: space.lg,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.sand,
    borderRadius: shape.radiusLg,
    fontFamily: font.sans,
    color: colors.line,
    display: 'grid',
    gap: space.md,
  },
  top: { display: 'flex', alignItems: 'baseline', gap: space.md, flexWrap: 'wrap' },
  title: { margin: 0, fontSize: font.sizeLg, fontWeight: font.weightHeavy, color: colors.sand },
  dim: { color: colors.dim, fontSize: font.sizeSm },
  switch: { marginLeft: 'auto', display: 'flex', gap: space.xs },
  switchButton: {
    fontFamily: font.sans,
    fontSize: font.sizeSm,
    fontWeight: font.weightBold,
    color: colors.dim,
    background: 'transparent',
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.panelRule,
    borderRadius: shape.radiusSm,
    paddingBlock: space.xs,
    paddingInline: space.md,
    cursor: 'pointer',
  },
  switchOn: { color: colors.ground, backgroundColor: colors.sand, borderColor: colors.sand },
  changes: { margin: 0, paddingLeft: space.xl, display: 'grid', gap: space.xs, fontSize: font.sizeMd },
  openItems: { color: colors.dim, fontSize: font.sizeSm },
  warning: { color: colors.sand, fontSize: font.sizeMd, margin: 0 },
  section: { margin: 0, fontSize: font.sizeMd, whiteSpace: 'pre-wrap' },
})

const OPEN_ITEMS_WORDS = { redo: 'open work items redo it', go_through: 'open work items go through' }

function approvalWords(band: Band) {
  const handIn = band.hand_in
  if (!handIn) return 'Not handed in yet: Owner decides once Agent hands it in.'
  if (handIn.decided === 'approved') return `Owner approved hand-in ${handIn.n}: Agent applies it.`
  if (handIn.decided === 'declined') return `Owner sent hand-in ${handIn.n} back.`
  return `Hand-in ${handIn.n} waits for Owner: a yes counts when it names it ("yes to hand-in ${handIn.n}").`
}

/** The staged change at the top of the workflow page: what it changes, and where Owner's approval stands. */
export function StagedBand({ band, showing, show }: { band: Band; showing: 'now' | 'after'; show: (view: 'now' | 'after') => void }) {
  const experiment = band.hand_in?.experiment
  return (
    <section {...stylex.props(styles.band)} data-testid="staged-band" aria-label="the staged change">
      <div {...stylex.props(styles.top)}>
        <h2 {...stylex.props(styles.title)}>
          Staged: {band.changes.length} change{band.changes.length === 1 ? '' : 's'} to workflow {band.base_version}
          {band.after_version ? `, making ${band.after_version} (${band.level})` : ''}
        </h2>
        <span {...stylex.props(styles.dim)}>{band.retro_ids.length ? `from ${band.retro_ids.join(', ')}` : 'staged outside a retrospective'}</span>
        <div {...stylex.props(styles.switch)} role="group" aria-label="which workflow the page shows">
          {(['after', 'now'] as const).map((view) => (
            <button key={view} type="button" aria-pressed={showing === view} onClick={() => show(view)} {...stylex.props(styles.switchButton, showing === view && styles.switchOn)}>
              {view === 'after' ? 'after the change' : 'now'}
            </button>
          ))}
        </div>
      </div>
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
      {band.hand_in && (
        <>
          <p {...stylex.props(styles.section)}>
            <span {...stylex.props(styles.dim)}>Drillmaster's review of hand-in {band.hand_in.n}: </span>
            {band.hand_in.review}
          </p>
          {experiment && (
            <p {...stylex.props(styles.section)}>
              <span {...stylex.props(styles.dim)}>Measured: </span>
              {band.hand_in.experiment_problem ?? `on ${experiment.measure}${experiment.target !== undefined && experiment.target !== null ? `, aiming for ${experiment.target}` : ''}${experiment.judge_after ? `, after ${experiment.judge_after} delivered work items` : ''}: ${experiment.purpose}`}
            </p>
          )}
        </>
      )}
      <p {...stylex.props(styles.section)} data-testid="staged-approval">
        {approvalWords(band)}
      </p>
    </section>
  )
}
