import * as stylex from '@stylexjs/stylex'
import { useState, type ReactNode } from 'react'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import { InlineMarkdown, Markdown } from '../Markdown'

const COLUMNS = '170px 56px minmax(0, 1fr) 18px'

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
  headCount: { textAlign: 'end' },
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
  tool: { fontFamily: font.mono, fontSize: '14px', fontWeight: font.weightHeavy },
  workflowGap: { color: colors.dim, fontSize: '14px', fontWeight: font.weightHeavy },
  count: { fontSize: font.sizeLg, fontWeight: font.weightHeavy, fontVariantNumeric: 'tabular-nums', textAlign: 'end' },
  countFriction: { color: colors.orange },
  latest: { fontSize: '14px', color: colors.line, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 },
  chevron: { display: 'inline-flex', justifyContent: 'center', color: colors.dim },
  chevronSvg: { fill: 'none', stroke: 'currentColor', strokeWidth: '1.8px', strokeLinecap: 'round', strokeLinejoin: 'round' },
  chevronOpen: { transform: 'rotate(90deg)' },
  detail: { paddingInline: space.lg, paddingBottom: space.lg, paddingTop: space.xs },
  complaints: { margin: 0, padding: 0, listStyle: 'none', fontSize: '14px', lineHeight: 1.5, display: 'grid', rowGap: space.xs },
  complaint: { paddingBlock: space.md, borderTopWidth: shape.borderWidth, borderTopStyle: 'solid', borderTopColor: colors.panelRule, display: 'grid', rowGap: space.xs },
  who: { display: 'flex', flexWrap: 'wrap', gap: space.sm, color: colors.dim, fontSize: '11.5px', fontWeight: font.weightHeavy, letterSpacing: '0.08em', textTransform: 'uppercase' },
  link: { color: colors.line },
  problemSection: { margin: 0, padding: 0 },
  problemButton: {
    display: 'flex',
    alignItems: 'center',
    gap: space.sm,
    width: '100%',
    paddingTop: space.md,
    paddingBottom: space.xs,
    paddingInline: 0,
    backgroundColor: 'transparent',
    borderWidth: 0,
    borderStyle: 'none',
    color: colors.line,
    fontFamily: font.sans,
    fontSize: '15px',
    fontWeight: font.weightHeavy,
    textAlign: 'start',
    cursor: 'pointer',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.line}` },
    borderRadius: '3px',
  },
  problemCount: { color: colors.dim, fontWeight: font.weightBold, whiteSpace: 'nowrap' },
  problemItems: { margin: 0, padding: 0, listStyle: 'none' },
  quiet: { color: colors.dim },
})

export const ComplaintList = ({ children }: { children: ReactNode }) => (
  <div {...stylex.props(styles.wrap)}>
    <ul aria-label="complaints about Drillmaster" {...stylex.props(styles.list)}>
      <li aria-hidden {...stylex.props(styles.head)}>
        <span>tool</span>
        <span {...stylex.props(styles.headCount)}>heard</span>
        <span>biggest problem</span>
        <span />
      </li>
      {children}
    </ul>
  </div>
)

export function ComplaintGroup({ name, isWorkflowGap = false, heardCount, headline, headlineIsLatestComplaint = false, open, onToggle, children }: { name: string; isWorkflowGap?: boolean; heardCount: number; headline: string; headlineIsLatestComplaint?: boolean; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <li data-testid="complaint-group" {...stylex.props(styles.item)}>
      <button type="button" aria-expanded={open} onClick={onToggle} {...stylex.props(styles.row)}>
        <span {...stylex.props(isWorkflowGap ? styles.workflowGap : styles.tool)}>{name}</span>
        <span data-testid="heard" {...stylex.props(styles.count, isWorkflowGap && styles.countFriction)}>
          {heardCount}
        </span>
        <span title={headline} data-testid="biggest" {...stylex.props(styles.latest, headlineIsLatestComplaint && styles.quiet)}>
          <InlineMarkdown text={headline} />
        </span>
        <span aria-hidden {...stylex.props(styles.chevron)}>
          <svg width="14" height="14" viewBox="0 0 14 14" {...stylex.props(styles.chevronSvg, open && styles.chevronOpen)}>
            <path d="M5 3.5 L9 7 L5 10.5" />
          </svg>
        </span>
      </button>
      {open && (
        <div {...stylex.props(styles.detail)}>
          <ul data-testid="complaints" {...stylex.props(styles.complaints)}>
            {children}
          </ul>
        </div>
      )}
    </li>
  )
}

export function ComplaintLine({ who, issue, workItemHref, when, text }: { who: string; issue: string; workItemHref: string; when: string; text: string }) {
  return (
    <li {...stylex.props(styles.complaint)}>
      <span {...stylex.props(styles.who)}>
        <span>{who}</span>
        <a href={workItemHref} {...stylex.props(styles.link)}>
          {issue}
        </a>
        <span>{when}</span>
      </span>
      <Markdown text={text} />
    </li>
  )
}

export function ProblemSection({
  summary,
  complaintCount,
  toolComplaintCount,
  children,
}: {
  summary: string
  complaintCount: number
  toolComplaintCount: number
  children: ReactNode
}) {
  const [open, setOpen] = useState(true)
  return (
    <li {...stylex.props(styles.problemSection)}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((was) => !was)} data-testid="problem" {...stylex.props(styles.problemButton)}>
        <span aria-hidden {...stylex.props(styles.chevron)}>
          <svg width="12" height="12" viewBox="0 0 14 14" {...stylex.props(styles.chevronSvg, open && styles.chevronOpen)}>
            <path d="M5 3.5 L9 7 L5 10.5" />
          </svg>
        </span>
        <span>
          <InlineMarkdown text={summary} />{' '}
          <span {...stylex.props(styles.problemCount)}>
            · {complaintCount} of {toolComplaintCount}
          </span>
        </span>
      </button>
      {open && <ul {...stylex.props(styles.problemItems)}>{children}</ul>}
    </li>
  )
}
