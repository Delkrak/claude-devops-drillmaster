// One work item's route: rows of drawing, each followed by what Owner opened under it. The line runs
// on through the opened text, so the route never breaks.

import * as stylex from '@stylexjs/stylex'
import type { ReactNode } from 'react'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import { Markdown } from '../Markdown'
import type { LineTone, MeasureTone } from '../workflow/marks'

const NARROW = '@media (max-width: 900px)'

const lineThrough = (color: string) => ({
  backgroundImage: `linear-gradient(${color}, ${color})`,
  backgroundSize: `${shape.lineWidth} 100%`,
  backgroundPosition: 'center top',
  backgroundRepeat: 'no-repeat',
})

const styles = stylex.create({
  column: {
    width: '100%',
    maxWidth: shape.pipelineWidth,
    marginInline: 'auto',
    paddingInline: { default: space.xxl, [NARROW]: space.lg },
    paddingTop: space.xl,
    paddingBottom: space.xxl,
  },
  routeSheet: {
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusLg,
    boxShadow: shape.shadow,
    paddingBlock: space.md,
  },
  under: {
    display: 'flow-root',
    paddingTop: space.xs,
    paddingBottom: space.lg,
  },
  underLit: lineThrough(colors.line),
  underAhead: lineThrough(colors.notReached),
  text: {
    position: 'relative',
    zIndex: 1,
    marginInline: { default: '44px', [NARROW]: space.md },
    backgroundColor: colors.ground,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.panelRule,
    borderRadius: shape.radiusLg,
    boxShadow: shape.shadow,
    paddingBlock: space.lg,
    paddingInline: { default: space.xl, [NARROW]: space.lg },
    color: colors.line,
    fontFamily: font.sans,
    fontSize: '14.5px',
    lineHeight: 1.55,
  },
  level: {
    display: 'grid',
    rowGap: space.md,
    paddingTop: 0,
    paddingBottom: 0,
  },
  nextLevel: {
    borderTopWidth: shape.borderWidth,
    borderTopStyle: 'solid',
    borderTopColor: colors.panelRule,
    paddingTop: space.lg,
    marginTop: space.lg,
  },
  section: {
    display: 'grid',
    rowGap: '4px',
  },
  reportBox: {
    display: 'grid',
    rowGap: '6px',
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusSm,
    paddingBlock: space.md,
    paddingInline: space.lg,
  },
  markCard: {
    display: 'grid',
    rowGap: '6px',
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderLeftWidth: '3px',
    borderRadius: shape.radiusSm,
    paddingBlock: space.md,
    paddingInline: space.lg,
  },
  markOrange: { borderLeftColor: colors.orange },
  markRose: { borderLeftColor: colors.rose },
  markViolet: { borderLeftColor: colors.violet },
  markSky: { borderLeftColor: colors.sky },
  markOld: { borderLeftColor: colors.dim },
  label: {
    display: 'block',
    marginTop: 0,
    marginBottom: 0,
    color: colors.dim,
    fontSize: '11px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
  },
  sand: { color: colors.sand },
  orange: { color: colors.orange },
  rose: { color: colors.rose },
  violet: { color: colors.violet },
  sky: { color: colors.sky },
  old: { color: colors.dim },
  para: { marginTop: 0, marginBottom: 0 },
  bulletList: {
    margin: 0,
    paddingLeft: '20px',
    display: 'grid',
    rowGap: space.sm,
  },
  bulletItem: {
    margin: 0,
  },
  prChip: {
    fontFamily: font.mono,
    fontSize: '11px',
    fontWeight: font.weightHeavy,
    color: colors.line,
    backgroundColor: colors.surfaceBand,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: '4px',
    paddingInline: '6px',
    paddingBlock: '1px',
    textDecoration: 'none',
  },
  prLink: {
    color: { default: colors.accent, ':hover': colors.line },
    borderColor: { default: colors.accent, ':hover': colors.line },
  },
  artifactGrid: {
    display: 'grid',
    rowGap: space.sm,
  },
  artifactCard: {
    display: 'grid',
    rowGap: space.xs,
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusSm,
    paddingBlock: space.sm,
    paddingInline: space.md,
  },
  artifactRow: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  artifactLink: {
    fontFamily: font.mono,
    fontSize: font.sizeXs,
    fontWeight: font.weightHeavy,
    color: { default: colors.line, ':hover': colors.accent },
    textDecoration: 'none',
  },
  artifactMeta: {
    fontFamily: font.mono,
    fontSize: '11px',
    color: colors.dim,
  },
  artifactImg: {
    maxWidth: '100%',
    maxHeight: '340px',
    objectFit: 'contain',
    borderRadius: shape.radiusSm,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    backgroundColor: colors.ground,
  },
  quiet: { color: colors.dim },
  quote: {
    marginTop: 0,
    marginBottom: '4px',
    marginInline: 0,
    fontWeight: font.weightBold,
    fontSize: '15px',
    lineHeight: 1.45,
    color: colors.line,
  },
  kept: {
    margin: 0,
    paddingBlock: space.sm,
    paddingInline: space.md,
    backgroundColor: colors.codeGround,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusSm,
    color: colors.line,
    fontFamily: font.mono,
    fontSize: font.sizeXs,
    lineHeight: 1.5,
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  },
  actions: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.xs,
    paddingTop: space.xs,
  },
  processHead: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  more: {
    paddingBlock: '4px',
    paddingInline: space.md,
    borderRadius: '14px',
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.panelRule, ':hover': colors.accent, ':focus-visible': colors.accent },
    outline: 'none',
    backgroundColor: colors.surface,
    color: { default: colors.line, ':hover': colors.accent },
    fontFamily: font.sans,
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    textDecoration: 'none',
    cursor: 'pointer',
  },
  moreActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
    color: colors.accent,
  },
  moreDim: {
    marginLeft: 'auto',
    color: { default: colors.dim, ':hover': colors.accent },
  },
  processCard: {
    display: 'grid',
    rowGap: space.md,
    backgroundColor: colors.surfaceBand,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusSm,
    paddingBlock: space.md,
    paddingInline: space.lg,
  },
  policyList: {
    margin: 0,
    padding: 0,
    listStyle: 'none',
    display: 'grid',
    rowGap: space.sm,
  },
  policyItem: {
    display: 'grid',
    gridTemplateColumns: 'minmax(64px, max-content) minmax(0, 1fr)',
    columnGap: space.md,
    alignItems: 'baseline',
    fontSize: '13.5px',
    lineHeight: 1.45,
  },
  policyRef: {
    fontFamily: font.mono,
    fontSize: '11.5px',
    fontWeight: font.weightBold,
    color: colors.dim,
    whiteSpace: 'nowrap',
  },
  policyBody: {
    display: 'grid',
    rowGap: '2px',
    minWidth: 0,
  },
  policyCheck: {
    margin: 0,
    fontSize: font.sizeXs,
    color: colors.dim,
  },
  callList: {
    display: 'grid',
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusSm,
    overflow: 'hidden',
  },
  call: {
    display: 'grid',
    gridTemplateColumns: { default: '50px 132px minmax(0, 1fr)', [NARROW]: '46px minmax(0, 1fr)' },
    columnGap: space.md,
    rowGap: '2px',
    paddingBlock: '6px',
    paddingInline: space.md,
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.rule,
    fontSize: '12.5px',
    alignItems: 'baseline',
  },
  callTime: { color: colors.dim, fontFamily: font.mono, fontSize: '11.5px', fontVariantNumeric: 'tabular-nums' },
  callTool: { fontWeight: font.weightHeavy, color: colors.line, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  callDid: { gridColumn: { default: 'auto', [NARROW]: '2' }, color: colors.dim, fontFamily: font.mono, fontSize: '11.5px', overflowWrap: 'anywhere' },
})

const MARK_BORDER: Record<MeasureTone, stylex.StyleXStyles> = {
  orange: styles.markOrange,
  rose: styles.markRose,
  violet: styles.markViolet,
  sky: styles.markSky,
  old: styles.markOld,
}

export const RouteColumn = ({ children }: { children: ReactNode }) => <div {...stylex.props(styles.column)}>{children}</div>
export const RouteSheet = ({ children }: { children: ReactNode }) => <div {...stylex.props(styles.routeSheet)}>{children}</div>

export function UnderRow({ tone, children }: { tone: LineTone | 'none'; children: ReactNode }) {
  return <div {...stylex.props(styles.under, tone === 'lit' ? styles.underLit : tone === 'ahead' ? styles.underAhead : null)}>{children}</div>
}

export const UnderStep = ({ testId, children }: { testId?: string; children: ReactNode }) => (
  <section data-testid={testId} {...stylex.props(styles.text)}>
    {children}
  </section>
)

export const Level = ({ deeper = false, children }: { deeper?: boolean; children: ReactNode }) => <div {...stylex.props(styles.level, deeper && styles.nextLevel)}>{children}</div>
export const DetailSection = ({ children }: { children: ReactNode }) => <div {...stylex.props(styles.section)}>{children}</div>
export const ReportBox = ({ children }: { children: ReactNode }) => <div {...stylex.props(styles.reportBox)}>{children}</div>
export const MarkCard = ({ tone, children }: { tone: MeasureTone; children: ReactNode }) => <div {...stylex.props(styles.markCard, MARK_BORDER[tone])}>{children}</div>
export const CallList = ({ children }: { children: ReactNode }) => <div {...stylex.props(styles.callList)}>{children}</div>

export const Label = ({ tone, children }: { tone?: 'sand' | MeasureTone; children: ReactNode }) => <span {...stylex.props(styles.label, tone && styles[tone])}>{children}</span>
export const Para = ({ quiet = false, children }: { quiet?: boolean; children: ReactNode }) =>
  typeof children === 'string' ? (
    <div {...stylex.props(styles.para)}>
      <Markdown text={children} dim={quiet} fullWidth />
    </div>
  ) : (
    <p {...stylex.props(styles.para, quiet && styles.quiet)}>{children}</p>
  )
export const BulletList = ({ items }: { items: readonly string[] }) => (
  <ul {...stylex.props(styles.bulletList)}>
    {items.map((item, index) => (
      <li key={index} {...stylex.props(styles.bulletItem)}>
        <Markdown text={item} fullWidth />
      </li>
    ))}
  </ul>
)

export function PrBadge({ pr }: { pr: string }) {
  const isUrl = /^https?:\/\//i.test(pr)
  return isUrl ? (
    <a href={pr} target="_blank" rel="noreferrer" {...stylex.props(styles.prChip, styles.prLink)}>
      PR ↗
    </a>
  ) : (
    <span {...stylex.props(styles.prChip)}>PR: {pr}</span>
  )
}

function formatBytes(bytes?: number) {
  if (bytes === undefined) return ''
  if (bytes < 1024) return `${bytes} B`
  return `${Math.round((bytes / 1024) * 10) / 10} KB`
}

export function ArtifactList({
  artifacts,
  urlOf,
  testId = 'delivery-artifacts',
}: {
  artifacts: readonly { name: string; path?: string; media_type?: string; bytes?: number }[]
  urlOf: (name: string) => string
  testId?: string
}) {
  return (
    <div data-testid={testId} {...stylex.props(styles.artifactGrid)}>
      {artifacts.map((artifact) => {
        const hrefUrl = urlOf(artifact.name)
        const isImage = Boolean(artifact.media_type?.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)$/i.test(artifact.name))
        const meta = [artifact.media_type, formatBytes(artifact.bytes)].filter(Boolean).join(' · ')
        return (
          <div key={artifact.name} {...stylex.props(styles.artifactCard)}>
            <div {...stylex.props(styles.artifactRow)}>
              <a href={hrefUrl} target="_blank" rel="noreferrer" {...stylex.props(styles.artifactLink)}>
                {artifact.path ?? artifact.name} ↗
              </a>
              {meta && <span {...stylex.props(styles.artifactMeta)}>{meta}</span>}
            </div>
            {isImage && <img src={hrefUrl} alt={artifact.path ?? artifact.name} {...stylex.props(styles.artifactImg)} />}
          </div>
        )
      })}
    </div>
  )
}
export const Quote = ({ children }: { children: ReactNode }) =>
  typeof children === 'string' ? (
    <blockquote {...stylex.props(styles.para, styles.quote)}>
      <Markdown text={`“${children}”`} />
    </blockquote>
  ) : (
    <p {...stylex.props(styles.para, styles.quote)}>“{children}”</p>
  )
export const KeptOutput = ({ lines }: { lines: readonly string[] }) => <pre {...stylex.props(styles.kept)}>{lines.join('\n')}</pre>

export const ActionRow = ({ children }: { children: ReactNode }) => <div {...stylex.props(styles.actions)}>{children}</div>
export const ProcessCard = ({ children }: { children: ReactNode }) => <div {...stylex.props(styles.processCard)}>{children}</div>
export const ProcessHead = ({ children }: { children: ReactNode }) => <div {...stylex.props(styles.processHead)}>{children}</div>
export const PolicyList = ({ children }: { children: ReactNode }) => <ol {...stylex.props(styles.policyList)}>{children}</ol>
export const PolicyItem = ({ ruleRef, text, checkedBy }: { ruleRef: string; text: string; checkedBy: string }) => (
  <li {...stylex.props(styles.policyItem)}>
    <span {...stylex.props(styles.policyRef)}>{ruleRef}</span>
    <div {...stylex.props(styles.policyBody)}>
      <Markdown text={text} emphasizeFirstSentence />
      <p {...stylex.props(styles.policyCheck)}>Checked by {checkedBy}</p>
    </div>
  </li>
)

export const DeeperButton = ({
  onOpen,
  active = false,
  testId,
  tip,
  children,
}: {
  onOpen: () => void
  active?: boolean
  testId?: string
  tip?: string
  children: ReactNode
}) => (
  <button type="button" data-testid={testId} data-tip={tip} onClick={onOpen} aria-pressed={active} {...stylex.props(styles.more, active && styles.moreActive)}>
    {children}
  </button>
)

export const DeeperLink = ({ to, testId, children }: { to: string; testId?: string; children: ReactNode }) => (
  <a href={to} data-testid={testId} {...stylex.props(styles.more, styles.moreDim)}>
    {children}
  </a>
)

export function CallLine({ time, tool, failed, did }: { time: string; tool: string; failed: boolean; did: string }) {
  return (
    <div data-testid="call" {...stylex.props(styles.call)}>
      <span {...stylex.props(styles.callTime)}>{time}</span>
      <span {...stylex.props(styles.callTool)}>
        {tool}
        {failed && <span {...stylex.props(styles.sand)}> failed</span>}
      </span>
      <span {...stylex.props(styles.callDid)}>{did}</span>
    </div>
  )
}
