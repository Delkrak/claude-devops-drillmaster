import * as stylex from '@stylexjs/stylex'
import type { ReactNode } from 'react'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import { LabelTag } from '../LabelTag'
import { InlineMarkdown } from '../Markdown'
import type { MeasureTone } from '../workflow/marks'

const COLUMNS = '14px 92px 96px minmax(0, 1fr) minmax(88px, auto) 112px'

const styles = stylex.create({
  wrap: {
    width: '100%',
    maxWidth: shape.pipelineWidth,
    marginInline: 'auto',
    paddingInline: space.xxl,
    paddingBlock: space.xl,
    display: 'grid',
    rowGap: space.lg,
    fontFamily: font.sans,
    color: colors.line,
  },
  toolbar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.md,
  },
  tabs: {
    display: 'inline-flex',
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusSm,
    boxShadow: shape.shadow,
    overflow: 'hidden',
  },
  tab: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    fontFamily: font.sans,
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    color: { default: colors.dim, ':hover': colors.line },
    backgroundColor: 'transparent',
    borderWidth: 0,
    borderStyle: 'none',
    paddingBlock: '6px',
    paddingInline: space.md,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '-2px',
  },
  tabOn: {
    color: { default: colors.surface, ':hover': colors.surface },
    backgroundColor: colors.line,
  },
  tabCount: {
    fontVariantNumeric: 'tabular-nums',
    opacity: 0.7,
  },
  filter: {
    marginLeft: 'auto',
    width: '210px',
    height: '32px',
    paddingInline: space.md,
    borderRadius: shape.radiusSm,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.rule, ':hover': colors.panelRule, ':focus-visible': colors.accent },
    outline: 'none',
    backgroundColor: colors.surface,
    color: colors.line,
    fontFamily: font.sans,
    fontSize: font.sizeSm,
    fontWeight: font.weightMedium,
    '::placeholder': { color: colors.dim },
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
    alignItems: 'center',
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
  headEnd: { textAlign: 'end' },
  row: {
    display: 'grid',
    gridTemplateColumns: COLUMNS,
    alignItems: 'center',
    minHeight: '52px',
    columnGap: space.md,
    paddingBlock: space.md,
    paddingInline: space.lg,
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.rule,
    color: colors.line,
    textDecoration: 'none',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.line}` },
    outlineOffset: '-2px',
    backgroundColor: { default: 'transparent', ':hover': colors.surfaceBand },
  },
  dot: { width: '9px', height: '9px', borderRadius: '50%', backgroundColor: colors.line },
  dotDelivered: { backgroundColor: colors.notReached },
  // Abandoned (issue #44): closed like a delivered one, but hollow, as it never got there.
  dotAbandoned: { boxSizing: 'border-box', backgroundColor: 'transparent', borderWidth: '2px', borderStyle: 'solid', borderColor: colors.notReached },
  issue: { fontSize: font.sizeLg, fontWeight: font.weightHeavy, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 },
  kind: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '6px',
    minWidth: 0,
    overflow: 'hidden',
  },
  summary: { color: colors.line, fontSize: '14px', lineHeight: 1.4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 },
  rowTitle: { fontWeight: font.weightHeavy, marginInlineEnd: space.sm },
  rowSummary: { color: colors.dim },
  where: { color: colors.line, fontSize: font.sizeSm, fontWeight: font.weightBold, whiteSpace: 'nowrap', textAlign: 'end' },
  whereDelivered: { color: colors.dim, fontWeight: font.weightMedium },
  whereAbandoned: { fontStyle: 'italic' },
  pills: { display: 'flex', gap: '6px', justifyContent: 'flex-end', alignItems: 'center' },
  pill: {
    boxSizing: 'border-box',
    height: '26px',
    paddingInline: '9px',
    borderRadius: '13px',
    whiteSpace: 'nowrap',
    borderWidth: '2.5px',
    borderStyle: 'solid',
    fontSize: font.sizeSm,
    fontWeight: font.weightHeavy,
    display: 'grid',
    placeItems: 'center',
  },
  orange: { borderColor: colors.orange, color: colors.orange },
  rose: { borderColor: colors.rose, color: colors.rose },
  violet: { borderColor: colors.violet, color: colors.violet },
  sky: { borderColor: colors.sky, color: colors.sky },
  emptyMatch: { margin: 0, paddingBlock: space.xl, paddingInline: space.lg, color: colors.dim, fontSize: '14px' },
})

export interface RowPill {
  measure: string
  short: string
  count: number
  tone: MeasureTone
  tip: string
}

export type StatusFilter = 'all' | 'active' | 'delivered' | 'abandoned'

export function ItemList({
  label,
  filter,
  onFilter,
  query,
  onQuery,
  counts,
  emptyText,
  children,
}: {
  label: string
  filter: StatusFilter
  onFilter: (next: StatusFilter) => void
  query: string
  onQuery: (next: string) => void
  counts: { all: number; active: number; delivered: number; abandoned: number }
  emptyText?: string
  children: ReactNode
}) {
  return (
    <div {...stylex.props(styles.wrap)}>
      <div {...stylex.props(styles.toolbar)}>
        <div role="group" aria-label="filter by status" data-testid="items-filter" {...stylex.props(styles.tabs)}>
          {(['all', 'active', 'delivered', 'abandoned'] as const).map((status) => (
            <button
              key={status}
              type="button"
              aria-pressed={filter === status}
              onClick={() => onFilter(status)}
              {...stylex.props(styles.tab, filter === status && styles.tabOn)}
            >
              <span>{status}</span>
              <span {...stylex.props(styles.tabCount)}>{counts[status]}</span>
            </button>
          ))}
        </div>
        <input
          type="search"
          value={query}
          onChange={(event) => onQuery(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              onQuery('')
              event.currentTarget.blur()
            }
          }}
          placeholder="filter key, title, id…"
          aria-label="filter work items"
          {...stylex.props(styles.filter)}
        />
      </div>
      <ul aria-label={label} {...stylex.props(styles.list)}>
        <li aria-hidden data-testid="items-header" {...stylex.props(styles.head)}>
          <span />
          <span>key</span>
          <span>labels</span>
          <span>title</span>
          <span {...stylex.props(styles.headEnd)}>status</span>
          <span {...stylex.props(styles.headEnd)}>measures</span>
        </li>
        {emptyText ? <li {...stylex.props(styles.emptyMatch)}>{emptyText}</li> : children}
      </ul>
    </div>
  )
}

/** A work item in the list: its key, the labels it reported true, its title and the first line of its description (issue #39). */
export function ItemRow({
  itemHref,
  itemKey,
  title,
  labels,
  summary,
  where,
  delivered,
  abandoned = false,
  pills,
}: {
  itemHref: string
  itemKey: string | null
  title: string
  labels: string | null
  summary: string
  where: ReactNode
  delivered: boolean
  abandoned?: boolean
  pills: readonly RowPill[]
}) {
  return (
    <li>
      <a href={itemHref} data-testid="item-row" {...stylex.props(styles.row)}>
        <span aria-hidden {...stylex.props(styles.dot, delivered && styles.dotDelivered, abandoned && styles.dotAbandoned)} />
        <span data-testid="item-row-key" title={itemKey ?? undefined} {...stylex.props(styles.issue)}>
          {itemKey}
        </span>
        <span data-testid="item-row-labels" title={labels ?? undefined} {...stylex.props(styles.kind)}>
          {labels
            ? labels
                .split(',')
                .map((part) => part.trim())
                .filter(Boolean)
                .map((tag) => <LabelTag key={tag} label={tag} size="md" />)
            : null}
        </span>
        <span title={title ? `${title}: ${summary}` : summary} {...stylex.props(styles.summary)}>
          {title && (
            <span data-testid="item-row-title" {...stylex.props(styles.rowTitle)}>
              {title}
            </span>
          )}
          <span {...stylex.props(title ? styles.rowSummary : null)}>
            <InlineMarkdown text={summary} />
          </span>
        </span>
        <span {...stylex.props(styles.where, (delivered || abandoned) && styles.whereDelivered, abandoned && styles.whereAbandoned)}>{where}</span>
        <span {...stylex.props(styles.pills)}>
          {pills.map((pill) => (
            <span key={pill.measure} data-testid="measure-pill" data-measure={pill.measure} data-tip={pill.tip} aria-label={pill.tip} {...stylex.props(styles.pill, styles[pill.tone])}>
              {pill.short} {pill.count}
            </span>
          ))}
        </span>
      </a>
    </li>
  )
}
