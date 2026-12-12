import * as stylex from '@stylexjs/stylex'
import { InlineMarkdown, Markdown, plainText } from '../Markdown'
import type { ReactNode } from 'react'
import { colors, font, shape, space } from '../../styles/tokens.stylex'

const COLUMNS = '170px 56px 1fr'

const styles = stylex.create({
  list: { width: '100%', maxWidth: '900px', marginInline: 'auto', marginBlock: space.xxl, padding: 0, listStyle: 'none', fontFamily: font.sans },
  head: { display: 'grid', gridTemplateColumns: COLUMNS, columnGap: space.lg, paddingInline: space.lg, paddingBottom: space.sm, borderBottomWidth: shape.borderWidth, borderBottomStyle: 'solid', borderBottomColor: colors.rule, color: colors.dim, fontSize: '11.5px', fontWeight: font.weightHeavy, letterSpacing: '0.08em', textTransform: 'uppercase' },
  headCount: { textAlign: 'end' },
  item: { borderBottomWidth: shape.borderWidth, borderBottomStyle: 'solid', borderBottomColor: colors.rule },
  row: {
    display: 'grid',
    gridTemplateColumns: COLUMNS,
    alignItems: 'center',
    columnGap: space.lg,
    width: '100%',
    minHeight: '52px',
    paddingBlock: space.md,
    paddingInline: space.lg,
    borderWidth: 0,
    borderStyle: 'none',
    outline: 'none',
    backgroundColor: { default: 'transparent', ':hover': 'rgb(217 222 214 / 0.04)', ':focus-visible': 'rgb(217 222 214 / 0.08)' },
    color: colors.line,
    fontFamily: font.sans,
    textAlign: 'start',
    cursor: 'pointer',
  },
  tool: { fontFamily: 'ui-monospace, Consolas, monospace', fontSize: '14px', fontWeight: font.weightHeavy },
  workflowGap: { color: colors.dim, fontSize: '14px', fontWeight: font.weightHeavy },
  count: { fontSize: '17px', fontWeight: font.weightHeavy, fontVariantNumeric: 'tabular-nums', textAlign: 'end' },
  countFriction: { color: colors.orange },
  latest: { fontSize: '14px', color: colors.line, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  detail: { display: 'grid', gridTemplateColumns: COLUMNS, columnGap: space.lg, paddingInline: space.lg, paddingBottom: space.lg },
  complaints: { gridColumn: '3', margin: 0, padding: 0, listStyle: 'none', fontSize: '14px', lineHeight: 1.45 },
  complaint: { paddingBlock: space.sm, borderTopWidth: shape.borderWidth, borderTopStyle: 'solid', borderTopColor: colors.panelRule },
  who: { display: 'flex', gap: space.sm, marginBottom: '2px', color: colors.dim, fontSize: '11.5px', fontWeight: font.weightHeavy, letterSpacing: '0.08em', textTransform: 'uppercase' },
  link: { color: colors.line },
  problem: { paddingTop: space.md, paddingBottom: space.xs, fontSize: '15px', fontWeight: font.weightHeavy },
  problemCount: { color: colors.dim, fontWeight: font.weightBold },
  quiet: { color: colors.dim },
  text: { margin: 0 },
})

export const ComplaintList = ({ children }: { children: ReactNode }) => (
  <ul aria-label="complaints about Drillmaster" {...stylex.props(styles.list)}>
    <li aria-hidden {...stylex.props(styles.head)}>
      <span>tool</span>
      <span {...stylex.props(styles.headCount)}>heard</span>
      <span>biggest problem</span>
    </li>
    {children}
  </ul>
)

export function ComplaintGroup({ name, isWorkflowGap = false, heardCount, headline, headlineCount = '', headlineIsLatestComplaint = false, open, onToggle, children }: { name: string; isWorkflowGap?: boolean; heardCount: number; headline: string; headlineCount?: string; headlineIsLatestComplaint?: boolean; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <li data-testid="complaint-group" {...stylex.props(styles.item)}>
      <button type="button" aria-expanded={open} onClick={onToggle} {...stylex.props(styles.row)}>
        <span {...stylex.props(isWorkflowGap ? styles.workflowGap : styles.tool)}>{name}</span>
        <span data-testid="heard" {...stylex.props(styles.count, isWorkflowGap && styles.countFriction)}>
          {heardCount}
        </span>
        <span title={`${plainText(headline)}${headlineCount}`} data-testid="biggest" {...stylex.props(styles.latest, headlineIsLatestComplaint && styles.quiet)}>
          <InlineMarkdown text={headline} whole={!headlineIsLatestComplaint} />
          {headlineCount}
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
      <div {...stylex.props(styles.text)}>
        <Markdown text={text} />
      </div>
    </li>
  )
}

export const ProblemHeading = ({ summary, complaintCount, toolComplaintCount }: { summary: string; complaintCount: number; toolComplaintCount: number }) => (
  <li data-testid="problem" {...stylex.props(styles.problem)}>
    <InlineMarkdown text={summary} whole /> <span {...stylex.props(styles.problemCount)}>· {complaintCount} of {toolComplaintCount}</span>
  </li>
)
