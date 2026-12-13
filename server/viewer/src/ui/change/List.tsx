import * as stylex from '@stylexjs/stylex'
import type { ReactNode } from 'react'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import { InlineMarkdown, Markdown } from '../Markdown'

const COLUMNS = '56px minmax(0, 1fr) 116px 132px 18px'

const styles = stylex.create({
  wrap: {
    width: '100%',
    maxWidth: shape.pipelineWidth,
    marginInline: 'auto',
    paddingInline: space.xxl,
    paddingBlock: space.xl,
    fontFamily: font.sans,
  },
  list: {
    width: '100%',
    margin: 0,
    padding: 0,
    listStyle: 'none',
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusLg,
    boxShadow: shape.shadow,
    overflow: 'hidden',
  },
  item: { borderBottomWidth: shape.borderWidth, borderBottomStyle: 'solid', borderBottomColor: colors.rule },
  row: {
    display: 'grid',
    gridTemplateColumns: COLUMNS,
    alignItems: 'center',
    columnGap: space.md,
    width: '100%',
    minHeight: '56px',
    paddingBlock: space.md,
    paddingInline: space.lg,
    borderWidth: 0,
    borderStyle: 'none',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '-2px',
    backgroundColor: { default: 'transparent', ':hover': colors.surfaceBand },
    color: colors.line,
    fontFamily: font.sans,
    textAlign: 'start',
    cursor: 'pointer',
  },
  head: {
    display: 'grid',
    gridTemplateColumns: COLUMNS,
    columnGap: space.md,
    paddingInline: space.lg,
    paddingBlock: space.sm,
    backgroundColor: colors.surfaceBand,
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.rule,
    color: colors.dim,
    fontSize: '11.5px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
  },
  headMeasure: { gridColumn: '3 / span 2', justifySelf: 'end', whiteSpace: 'nowrap' },
  version: { color: colors.dim, fontSize: font.sizeSm, fontWeight: font.weightHeavy, letterSpacing: '1px', fontVariantNumeric: 'tabular-nums' },
  change: { fontSize: '15px', fontWeight: font.weightBold, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 },
  numbers: { display: 'flex', alignItems: 'baseline', justifyContent: 'flex-end', gap: space.sm, fontSize: font.sizeLg, fontWeight: font.weightHeavy, fontVariantNumeric: 'tabular-nums' },
  before: { color: colors.dim },
  arrow: { color: colors.dim, fontSize: font.sizeSm },
  verdict: { color: colors.dim, fontSize: '14px', fontWeight: font.weightHeavy, whiteSpace: 'nowrap', cursor: 'help' },
  helped: { color: colors.helped },
  notProven: { color: colors.sand },
  tooEarly: { color: colors.dim },
  chevron: { display: 'inline-flex', justifyContent: 'center', color: colors.dim },
  chevronSvg: { fill: 'none', stroke: 'currentColor', strokeWidth: '1.8px', strokeLinecap: 'round', strokeLinejoin: 'round' },
  chevronOpen: { transform: 'rotate(90deg)' },
  detail: {
    display: 'grid',
    gridTemplateColumns: '56px minmax(0, 1fr)',
    columnGap: space.md,
    paddingInline: space.lg,
    paddingTop: space.xs,
    paddingBottom: space.lg,
    fontSize: '14px',
    lineHeight: 1.5,
  },
  detailBody: { gridColumn: 2, maxWidth: '65ch' },
  label: { display: 'block', marginTop: space.md, marginBottom: '2px', color: colors.dim, fontSize: '11.5px', fontWeight: font.weightHeavy, letterSpacing: '0.08em', textTransform: 'uppercase' },
  para: { marginTop: 0, marginBottom: '6px' },
  paraDim: { color: colors.dim, fontSize: font.sizeSm },
  stagedList: { margin: 0, paddingLeft: space.lg, display: 'grid', rowGap: space.xs },
  edits: { margin: 0, padding: 0, listStyle: 'none' },
  edit: { display: 'grid', gridTemplateColumns: '72px 120px minmax(0, 1fr)', columnGap: space.sm, paddingBlock: '3px' },
  editWhat: { color: colors.dim, fontWeight: font.weightHeavy },
  editRef: { color: colors.dim, fontVariantNumeric: 'tabular-nums' },
  editCode: { fontFamily: font.mono, fontSize: '0.92em', overflowWrap: 'anywhere' },
  bars: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: space.md,
    marginTop: space.xs,
    marginBottom: space.sm,
  },
  barRow: { display: 'grid', rowGap: '4px' },
  barHead: { display: 'flex', justifyContent: 'space-between', fontSize: font.sizeXs, color: colors.dim, fontVariantNumeric: 'tabular-nums' },
  barTrack: { height: '6px', borderRadius: '3px', backgroundColor: colors.surfaceBand, overflow: 'hidden' },
  barFillBase: { height: '100%', borderRadius: '3px', backgroundColor: colors.notReached },
  barFillHelped: { height: '100%', borderRadius: '3px', backgroundColor: colors.helped },
  barFillNotProven: { height: '100%', borderRadius: '3px', backgroundColor: colors.sand },
  barFillTooEarly: { height: '100%', borderRadius: '3px', backgroundColor: colors.dim },
  versionLink: {
    display: 'inline-block',
    marginTop: space.md,
    paddingBlock: space.xs,
    paddingInline: space.md,
    borderRadius: '14px',
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.rule, ':hover': colors.dim, ':focus-visible': colors.line },
    color: { default: colors.dim, ':hover': colors.line },
    fontSize: font.sizeSm,
    fontWeight: font.weightBold,
    textDecoration: 'none',
    outline: 'none',
  },
})

export const ChangeList = ({ measure, children }: { measure: string; children: ReactNode }) => (
  <div {...stylex.props(styles.wrap)}>
    <ul aria-label="changes to the workflow" {...stylex.props(styles.list)}>
      <li aria-hidden data-testid="changes-header" {...stylex.props(styles.head)}>
        <span />
        <span>change</span>
        <span {...stylex.props(styles.headMeasure)}>{measure}</span>
        <span />
      </li>
      {children}
    </ul>
  </div>
)

export type VerdictTone = 'helped' | 'notProven' | 'tooEarly'

export function ChangeItem({ version, change, before, after, verdict, tone, tip, open, onToggle, children }: { version: string; change: string; before: string; after: string; verdict: string; tone: VerdictTone; tip: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  const toneStyle = styles[tone]
  return (
    <li data-testid="change" {...stylex.props(styles.item)}>
      <button type="button" aria-expanded={open} onClick={onToggle} {...stylex.props(styles.row)}>
        <span {...stylex.props(styles.version)}>{version}</span>
        <span title={change} {...stylex.props(styles.change)}>
          <InlineMarkdown text={change} />
        </span>
        <span data-testid="measure" {...stylex.props(styles.numbers)}>
          <span {...stylex.props(styles.before)}>{before}</span>
          <span {...stylex.props(styles.arrow)}>→</span>
          <span {...stylex.props(toneStyle)}>{after}</span>
        </span>
        <span data-tip={tip} data-testid="verdict" data-tone={tone} {...stylex.props(styles.verdict, toneStyle)}>
          {verdict}
        </span>
        <span aria-hidden {...stylex.props(styles.chevron)}>
          <svg width="14" height="14" viewBox="0 0 14 14" {...stylex.props(styles.chevronSvg, open && styles.chevronOpen)}>
            <path d="M5 3.5 L9 7 L5 10.5" />
          </svg>
        </span>
      </button>
      {open && (
        <div data-testid="change-detail" {...stylex.props(styles.detail)}>
          <div {...stylex.props(styles.detailBody)}>{children}</div>
        </div>
      )}
    </li>
  )
}

export const DetailLabel = ({ children }: { children: ReactNode }) => <span {...stylex.props(styles.label)}>{children}</span>
export const DetailPara = ({ dim = false, children }: { dim?: boolean; children: ReactNode }) =>
  typeof children === 'string' ? (
    <div {...stylex.props(styles.para, dim && styles.paraDim)}>
      <Markdown text={children} dim={dim} />
    </div>
  ) : (
    <p {...stylex.props(styles.para, dim && styles.paraDim)}>{children}</p>
  )

export function MeasureBars({ before, after, tone }: { before: number; after: number; tone: VerdictTone }) {
  const max = Math.max(before, after, 0.1)
  const beforePct = `${Math.max(4, Math.round((before / max) * 100))}%`
  const afterPct = `${Math.max(4, Math.round((after / max) * 100))}%`
  const afterStyle = tone === 'helped' ? styles.barFillHelped : tone === 'notProven' ? styles.barFillNotProven : styles.barFillTooEarly
  return (
    <div {...stylex.props(styles.bars)}>
      <div {...stylex.props(styles.barRow)}>
        <div {...stylex.props(styles.barHead)}>
          <span>Baseline</span>
          <span>{Math.round(before * 100) / 100}</span>
        </div>
        <div {...stylex.props(styles.barTrack)}>
          <div style={{ width: beforePct }} {...stylex.props(styles.barFillBase)} />
        </div>
      </div>
      <div {...stylex.props(styles.barRow)}>
        <div {...stylex.props(styles.barHead)}>
          <span>After change</span>
          <span>{Math.round(after * 100) / 100}</span>
        </div>
        <div {...stylex.props(styles.barTrack)}>
          <div style={{ width: afterPct }} {...stylex.props(afterStyle)} />
        </div>
      </div>
    </div>
  )
}
export const StagedChanges = ({ children }: { children: ReactNode }) => <ol {...stylex.props(styles.stagedList)}>{children}</ol>
export const Edits = ({ children }: { children: ReactNode }) => <ul {...stylex.props(styles.edits)}>{children}</ul>

/** One edit a change made: what, to which ref, and its name; `code` for a name that is code, as a key pattern is. */
export const EditLine = ({ what, refName, name, code = false }: { what: string; refName: string; name: string; code?: boolean }) => (
  <li data-testid="edit" {...stylex.props(styles.edit)}>
    <span {...stylex.props(styles.editWhat)}>{what}</span>
    <span {...stylex.props(styles.editRef)}>{refName}</span>
    {code ? <code {...stylex.props(styles.editCode)}>{name}</code> : <span>{name}</span>}
  </li>
)

export const VersionLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <a href={to} data-testid="change-workflow-link" {...stylex.props(styles.versionLink)}>
    {children}
  </a>
)
