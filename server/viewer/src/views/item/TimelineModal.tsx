import * as stylex from '@stylexjs/stylex'
import { Fragment, useEffect, useMemo, useState } from 'react'
import { api, usePolled } from '../../api'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import { dayAndTime, dayLabel, timeWithSeconds } from '../../time'
import type { WorkItemPage } from '../../types'
import { ArtifactList } from '../../ui/item/route'
import { Loading } from '../../ui/Loading'
import { Markdown } from '../../ui/Markdown'
import {
  buildTimeline,
  CHARS_PER_TOKEN,
  formatExactTokens,
  formatTokens,
  producerLabel,
  TIMELINE_CATEGORIES,
  TIMELINE_PRODUCERS,
  type TimelineBlock,
  type TimelineCategory,
  type TimelineEntry,
  type TimelineProducer,
} from './timeline'

const NARROW = '@media (max-width: 720px)'

const styles = stylex.create({
  backdrop: {
    position: 'fixed',
    inset: 0,
    zIndex: 45,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: { default: space.xl, [NARROW]: space.sm },
    backgroundColor: 'rgba(23, 26, 24, 0.42)',
  },
  dialog: {
    width: '100%',
    maxWidth: '960px',
    maxHeight: '88vh',
    display: 'grid',
    gridTemplateRows: 'auto minmax(0, 1fr) auto',
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.panelRule,
    borderRadius: shape.radiusLg,
    boxShadow: '0 18px 48px rgba(23, 26, 24, 0.24)',
    overflow: 'hidden',
    fontFamily: font.sans,
    color: colors.line,
  },
  head: {
    display: 'grid',
    rowGap: space.md,
    paddingBlock: space.lg,
    paddingInline: { default: space.xl, [NARROW]: space.lg },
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
  titleRow: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: space.md,
  },
  title: {
    margin: 0,
    fontSize: '20px',
    fontWeight: font.weightHeavy,
    lineHeight: 1.2,
    color: colors.line,
  },
  totals: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    gap: space.sm,
  },
  totalTok: {
    fontFamily: font.mono,
    fontSize: '15px',
    fontWeight: font.weightHeavy,
    fontVariantNumeric: 'tabular-nums',
    color: colors.accent,
  },
  totalMeta: {
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    color: colors.dim,
    fontVariantNumeric: 'tabular-nums',
  },
  controls: {
    display: 'grid',
    rowGap: space.sm,
  },
  filterRow: {
    display: 'grid',
    gridTemplateColumns: '52px minmax(0, 1fr)',
    alignItems: 'baseline',
    columnGap: '8px',
  },
  filterLabel: {
    fontFamily: font.mono,
    fontSize: '10.5px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.07em',
    textTransform: 'uppercase',
    color: colors.dim,
  },
  pills: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '6px',
  },
  pill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    paddingBlock: '4px',
    paddingInline: '10px',
    borderRadius: '14px',
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.panelRule, ':hover': colors.accent },
    backgroundColor: colors.surface,
    color: { default: colors.line, ':hover': colors.accent },
    fontFamily: font.sans,
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '2px',
  },
  pillActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
    color: colors.accent,
  },
  pillMeta: {
    fontFamily: font.mono,
    fontSize: '11px',
    fontWeight: font.weightBold,
    fontVariantNumeric: 'tabular-nums',
    color: colors.dim,
  },
  pillMetaActive: {
    color: colors.accent,
  },
  toolbar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.sm,
  },
  search: {
    flexGrow: 1,
    minWidth: '180px',
    height: '30px',
    paddingInline: space.md,
    borderRadius: shape.radiusSm,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.panelRule, ':hover': colors.dim, ':focus-visible': colors.accent },
    outline: 'none',
    backgroundColor: colors.surface,
    color: colors.line,
    fontFamily: font.sans,
    fontSize: font.sizeSm,
    fontWeight: font.weightMedium,
    '::placeholder': { color: colors.dim },
  },
  actionBtn: {
    height: '30px',
    paddingInline: space.md,
    borderRadius: '15px',
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.panelRule, ':hover': colors.accent },
    backgroundColor: colors.surface,
    color: { default: colors.dim, ':hover': colors.line },
    fontFamily: font.sans,
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '2px',
  },
  body: {
    overflowY: 'auto',
    paddingBlock: space.lg,
    paddingInline: { default: space.xl, [NARROW]: space.md },
    backgroundColor: colors.surface,
  },
  empty: {
    margin: 0,
    paddingBlock: space.xl,
    textAlign: 'center',
    fontSize: font.sizeSm,
    color: colors.dim,
  },
  dayHeading: {
    display: 'flex',
    alignItems: 'center',
    gap: space.sm,
    marginTop: space.md,
    marginBottom: space.xs,
    fontFamily: font.mono,
    fontSize: '11px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    color: colors.dim,
  },
  dayHeadingFirst: {
    marginTop: 0,
  },
  dayRule: {
    flexGrow: 1,
    height: '1px',
    backgroundColor: colors.rule,
  },
  list: {
    margin: 0,
    padding: 0,
    listStyle: 'none',
    display: 'grid',
    rowGap: '2px',
  },
  item: {
    position: 'relative',
    paddingLeft: '22px',
  },
  rail: {
    position: 'absolute',
    left: '7px',
    top: 0,
    bottom: 0,
    width: '2px',
    backgroundColor: colors.rule,
  },
  dot: {
    position: 'absolute',
    left: '3px',
    top: '14px',
    width: '10px',
    height: '10px',
    borderRadius: '50%',
    backgroundColor: colors.surface,
    borderWidth: '2px',
    borderStyle: 'solid',
    borderColor: colors.line,
    boxSizing: 'border-box',
    zIndex: 1,
  },
  dotSand: {
    borderColor: colors.sand,
    backgroundColor: colors.sandSoft,
  },
  dotExpanded: {
    backgroundColor: colors.line,
  },
  dotSandExpanded: {
    backgroundColor: colors.sand,
  },
  rowBtn: {
    width: '100%',
    display: 'grid',
    gridTemplateColumns: '64px auto minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: space.sm,
    rowGap: '4px',
    paddingBlock: '7px',
    paddingInline: space.sm,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: 'transparent',
    borderRadius: shape.radiusSm,
    backgroundColor: { default: 'transparent', ':hover': colors.surfaceBand },
    color: colors.line,
    fontFamily: font.sans,
    textAlign: 'left',
    cursor: 'pointer',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '-2px',
  },
  rowBtnOpen: {
    backgroundColor: colors.ground,
    borderColor: colors.rule,
  },
  time: {
    fontFamily: font.mono,
    fontSize: '11.5px',
    fontWeight: font.weightBold,
    fontVariantNumeric: 'tabular-nums',
    color: colors.dim,
    whiteSpace: 'nowrap',
  },
  badges: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    flexShrink: 0,
  },
  badge: {
    fontFamily: font.mono,
    fontSize: '10.5px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
    color: colors.dim,
    backgroundColor: colors.surfaceBand,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: '4px',
    paddingInline: '6px',
    paddingBlock: '1px',
    whiteSpace: 'nowrap',
  },
  badgeSand: {
    color: colors.sand,
    borderColor: colors.sand,
    backgroundColor: colors.sandSoft,
  },
  stepChip: {
    fontFamily: font.mono,
    fontSize: '10.5px',
    fontWeight: font.weightHeavy,
    fontVariantNumeric: 'tabular-nums',
    color: colors.line,
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.panelRule,
    borderRadius: '4px',
    paddingInline: '5px',
    paddingBlock: '1px',
    whiteSpace: 'nowrap',
  },
  summary: {
    minWidth: 0,
    fontSize: '13.5px',
    fontWeight: font.weightMedium,
    color: colors.line,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  tokenCell: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: space.sm,
    flexShrink: 0,
  },
  tokenBarTrack: {
    width: '44px',
    height: '4px',
    borderRadius: '2px',
    backgroundColor: colors.surfaceBand,
    overflow: 'hidden',
    display: { default: 'block', [NARROW]: 'none' },
  },
  tokenBarFill: {
    display: 'block',
    height: '100%',
    borderRadius: '2px',
    backgroundColor: colors.accent,
  },
  tokenPill: {
    fontFamily: font.mono,
    fontSize: '11.5px',
    fontWeight: font.weightHeavy,
    fontVariantNumeric: 'tabular-nums',
    color: colors.line,
    minWidth: '66px',
    textAlign: 'right',
    whiteSpace: 'nowrap',
  },
  chevron: {
    fontFamily: font.mono,
    fontSize: '12px',
    color: colors.dim,
    width: '12px',
    textAlign: 'center',
  },
  detail: {
    marginTop: '4px',
    marginBottom: space.sm,
    paddingBlock: space.md,
    paddingInline: space.lg,
    backgroundColor: colors.ground,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusSm,
    display: 'grid',
    rowGap: space.md,
  },
  detailHead: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
    paddingBottom: space.sm,
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.rule,
  },
  detailStats: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '6px',
    fontFamily: font.mono,
    fontSize: '11px',
    color: colors.dim,
    fontVariantNumeric: 'tabular-nums',
  },
  fieldChip: {
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: '4px',
    paddingInline: '6px',
    paddingBlock: '1px',
    color: colors.line,
  },
  rawBtn: {
    fontFamily: font.mono,
    fontSize: '11px',
    fontWeight: font.weightBold,
    color: { default: colors.dim, ':hover': colors.accent },
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.panelRule, ':hover': colors.accent },
    borderRadius: '12px',
    paddingBlock: '2px',
    paddingInline: '9px',
    cursor: 'pointer',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '2px',
  },
  rawBtnActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
    color: colors.accent,
  },
  block: {
    display: 'grid',
    rowGap: '4px',
  },
  blockLabel: {
    margin: 0,
    fontSize: '11px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    color: colors.dim,
  },
  blockLabelSand: {
    color: colors.sand,
  },
  blockCard: {
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusSm,
    paddingBlock: space.sm,
    paddingInline: space.md,
    fontSize: '13.5px',
    lineHeight: 1.5,
  },
  pre: {
    margin: 0,
    paddingBlock: space.sm,
    paddingInline: space.md,
    backgroundColor: colors.codeGround,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusSm,
    fontFamily: font.mono,
    fontSize: '12px',
    lineHeight: 1.5,
    color: colors.line,
    overflowX: 'auto',
    maxHeight: '300px',
    overflowY: 'auto',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
  },
  codeNote: {
    margin: 0,
    fontSize: '11.5px',
    fontStyle: 'italic',
    color: colors.dim,
  },
  kvList: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '6px',
  },
  kvItem: {
    display: 'inline-flex',
    alignItems: 'baseline',
    gap: '5px',
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: '4px',
    paddingBlock: '2px',
    paddingInline: '8px',
    fontSize: '12px',
  },
  kvKey: {
    fontFamily: font.mono,
    fontSize: '11px',
    color: colors.dim,
  },
  kvVal: {
    fontFamily: font.mono,
    fontSize: '11.5px',
    fontWeight: font.weightBold,
    color: colors.line,
  },
  kvValSand: {
    color: colors.sand,
  },
  blockList: {
    margin: 0,
    padding: 0,
    listStyle: 'none',
    display: 'grid',
    rowGap: '6px',
  },
  blockListItem: {
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusSm,
    paddingBlock: space.sm,
    paddingInline: space.md,
    display: 'grid',
    rowGap: '3px',
    fontSize: '13.5px',
  },
  blockListHeading: {
    fontFamily: font.mono,
    fontSize: '11px',
    fontWeight: font.weightHeavy,
    color: colors.dim,
  },
  blockListHeadingSand: {
    color: colors.sand,
  },
  qaOption: {
    fontFamily: font.mono,
    fontSize: '11.5px',
    color: colors.dim,
  },
  foot: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingBlock: space.md,
    paddingInline: { default: space.xl, [NARROW]: space.lg },
    backgroundColor: colors.surfaceBand,
    borderTopWidth: shape.borderWidth,
    borderTopStyle: 'solid',
    borderTopColor: colors.rule,
  },
  footHint: {
    fontSize: font.sizeXs,
    color: colors.dim,
  },
  footTotals: {
    fontFamily: font.mono,
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    fontVariantNumeric: 'tabular-nums',
    color: colors.line,
  },
})

function BlockView({ block, artifactUrl }: { block: TimelineBlock; artifactUrl: (name: string) => string }) {
  switch (block.kind) {
    case 'markdown':
      return (
        <div {...stylex.props(styles.block)}>
          <p {...stylex.props(styles.blockLabel, block.tone === 'sand' && styles.blockLabelSand)}>{block.label}</p>
          <div {...stylex.props(styles.blockCard)}>
            <Markdown text={block.text} fullWidth />
          </div>
        </div>
      )
    case 'code':
      return (
        <div {...stylex.props(styles.block)}>
          <p {...stylex.props(styles.blockLabel)}>{block.label}</p>
          <pre {...stylex.props(styles.pre)}>{block.text}</pre>
          {block.note && <p {...stylex.props(styles.codeNote)}>{block.note}</p>}
        </div>
      )
    case 'kv':
      return (
        <div {...stylex.props(styles.block)}>
          <p {...stylex.props(styles.blockLabel)}>{block.label}</p>
          <div {...stylex.props(styles.kvList)}>
            {block.items.map((item, idx) => (
              <span key={`${item.key}-${idx}`} {...stylex.props(styles.kvItem)}>
                <span {...stylex.props(styles.kvKey)}>{item.key}</span>
                <span {...stylex.props(styles.kvVal, item.tone === 'sand' && styles.kvValSand)}>{item.value}</span>
              </span>
            ))}
          </div>
        </div>
      )
    case 'list':
      return (
        <div {...stylex.props(styles.block)}>
          <p {...stylex.props(styles.blockLabel)}>{block.label}</p>
          <ul {...stylex.props(styles.blockList)}>
            {block.items.map((item, idx) => (
              <li key={idx} {...stylex.props(styles.blockListItem)}>
                {item.heading && <span {...stylex.props(styles.blockListHeading, item.tone === 'sand' && styles.blockListHeadingSand)}>{item.heading}</span>}
                <Markdown text={item.text} fullWidth />
              </li>
            ))}
          </ul>
        </div>
      )
    case 'qa':
      return (
        <div {...stylex.props(styles.block)}>
          <p {...stylex.props(styles.blockLabel)}>{block.label}</p>
          <ul {...stylex.props(styles.blockList)}>
            {block.items.map((item, idx) => (
              <li key={idx} {...stylex.props(styles.blockListItem)}>
                <Markdown text={item.question} fullWidth />
                {item.options && item.options.length > 0 && <span {...stylex.props(styles.qaOption)}>options: {item.options.join(' | ')}</span>}
                {item.answer && <Markdown text={`**Answer:** ${item.answer}`} fullWidth />}
                {item.notes && <Markdown text={`*Note:* ${item.notes}`} fullWidth />}
              </li>
            ))}
          </ul>
        </div>
      )
    case 'artifacts':
      return (
        <div {...stylex.props(styles.block)}>
          <p {...stylex.props(styles.blockLabel)}>{block.label}</p>
          <ArtifactList artifacts={block.artifacts} urlOf={artifactUrl} />
        </div>
      )
  }
}

function TimelineRow({
  entry,
  maxTokens,
  totalTokens,
  expanded,
  onToggle,
  artifactUrl,
}: {
  entry: TimelineEntry
  maxTokens: number
  totalTokens: number
  expanded: boolean
  onToggle: () => void
  artifactUrl: (name: string) => string
}) {
  const [showRaw, setShowRaw] = useState(false)
  const share = totalTokens > 0 ? (entry.tokens / totalTokens) * 100 : 0
  const barPct = maxTokens > 0 ? Math.max(4, Math.round((entry.tokens / maxTokens) * 100)) : 0
  const tokenTip = `${formatExactTokens(entry.tokens)} (${entry.chars.toLocaleString('en-US')} chars · ~${CHARS_PER_TOKEN} chars/token) · ${share.toFixed(1)}% of total · cumulative ${formatExactTokens(entry.cumulativeTokens)}`

  return (
    <li data-testid="timeline-entry" data-event-type={entry.type} data-category={entry.category} data-producer={entry.producer} {...stylex.props(styles.item)}>
      <span aria-hidden {...stylex.props(styles.rail)} />
      <span
        aria-hidden
        {...stylex.props(
          styles.dot,
          entry.tone === 'sand' && styles.dotSand,
          expanded && (entry.tone === 'sand' ? styles.dotSandExpanded : styles.dotExpanded),
        )}
      />
      <button
        type="button"
        aria-expanded={expanded}
        onClick={onToggle}
        {...stylex.props(styles.rowBtn, expanded && styles.rowBtnOpen)}
      >
        <span data-tip={`${dayAndTime(entry.at)} UTC (${entry.at})`} {...stylex.props(styles.time)}>
          {timeWithSeconds(entry.at)}
        </span>
        <span {...stylex.props(styles.badges)}>
          <span {...stylex.props(styles.badge, entry.tone === 'sand' && styles.badgeSand)}>{entry.badge}</span>
          {entry.stepRef && (
            <span data-tip={entry.stepName ? `Step ${entry.stepRef}: ${entry.stepName}` : `Step ${entry.stepRef}`} {...stylex.props(styles.stepChip)}>
              {entry.stepRef}
            </span>
          )}
        </span>
        <span title={entry.summary} {...stylex.props(styles.summary)}>
          {entry.summary}
        </span>
        <span data-tip={tokenTip} {...stylex.props(styles.tokenCell)}>
          <span aria-hidden {...stylex.props(styles.tokenBarTrack)}>
            <span style={{ width: `${barPct}%` }} {...stylex.props(styles.tokenBarFill)} />
          </span>
          <span data-testid="timeline-entry-tokens" {...stylex.props(styles.tokenPill)}>
            {formatTokens(entry.tokens)}
          </span>
          <span aria-hidden {...stylex.props(styles.chevron)}>
            {expanded ? '⌄' : '›'}
          </span>
        </span>
      </button>

      {expanded && (
        <div data-testid="timeline-entry-detail" {...stylex.props(styles.detail)}>
          <div {...stylex.props(styles.detailHead)}>
            <div {...stylex.props(styles.detailStats)}>
              <span {...stylex.props(styles.fieldChip)}>{producerLabel(entry.producer)}</span>
              <span>
                {formatExactTokens(entry.tokens)} ({entry.chars.toLocaleString('en-US')} chars)
              </span>
              <span>·</span>
              <span>cumulative {formatExactTokens(entry.cumulativeTokens)}</span>
              {entry.fieldTokens.length > 0 &&
                entry.fieldTokens.map((field) => (
                  <span key={field.label} {...stylex.props(styles.fieldChip)}>
                    {field.label} {formatTokens(field.tokens)}
                  </span>
                ))}
            </div>
            <button
              type="button"
              aria-pressed={showRaw}
              onClick={() => setShowRaw((v) => !v)}
              {...stylex.props(styles.rawBtn, showRaw && styles.rawBtnActive)}
            >
              {showRaw ? 'formatted' : 'raw json'}
            </button>
          </div>

          {showRaw ? (
            <pre data-testid="timeline-raw-json" {...stylex.props(styles.pre)}>
              {JSON.stringify(entry.raw, null, 2)}
            </pre>
          ) : (
            entry.blocks.map((block, idx) => <BlockView key={`${block.kind}-${block.label}-${idx}`} block={block} artifactUrl={artifactUrl} />)
          )}
        </div>
      )}
    </li>
  )
}

/** Modal displaying every gathered event of a work item on a chronological timeline with approximate token usage. */
export function WorkItemTimelineModal({
  projectId,
  page,
  at,
  onClose,
}: {
  projectId: string
  page: WorkItemPage
  at: string | null
  onClose: () => void
}) {
  const loaded = usePolled(() => api.workItemDetail(projectId, page.work_item_id), `${projectId}/${page.work_item_id}:timeline`, at ? null : undefined, projectId)
  const [producer, setProducer] = useState<TimelineProducer | 'all'>('all')
  const [category, setCategory] = useState<TimelineCategory | 'all'>('all')
  const [query, setQuery] = useState('')
  const [newestFirst, setNewestFirst] = useState(false)
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set())

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (event.target instanceof HTMLInputElement && event.target.value !== '') return
      event.stopImmediatePropagation()
      onClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])

  const stepNames = useMemo(() => {
    const map = new Map<string, string>()
    for (const stage of page.stages) {
      for (const step of stage.steps) {
        if (step.guid) map.set(step.guid, step.name)
        map.set(`${stage.n}.${step.n}`, step.name)
      }
    }
    if (loaded.status === 'ready' && loaded.data.workflow) {
      for (const stage of loaded.data.workflow.stages) {
        for (const step of stage.steps) {
          if (step.guid && !map.has(step.guid)) map.set(step.guid, step.name)
          const ref = `${stage.n}.${step.n}`
          if (!map.has(ref)) map.set(ref, step.name)
        }
      }
    }
    return map
  }, [page.stages, loaded])

  const timeline = useMemo(() => {
    if (loaded.status !== 'ready') return null
    return buildTimeline(loaded.data.timeline ?? [], {
      at,
      stepNames,
      startLabelRecords: page.label_records,
    })
  }, [loaded, at, stepNames, page.label_records])

  const producerEntries = useMemo(() => {
    if (!timeline) return []
    return producer === 'all' ? timeline.entries : timeline.entries.filter((entry) => entry.producer === producer)
  }, [timeline, producer])

  const categoryStatsForProducer = useMemo(() => {
    const stats: Record<TimelineCategory, { count: number; tokens: number }> = {
      traces: { count: 0, tokens: 0 },
      reports: { count: 0, tokens: 0 },
      conversation: { count: 0, tokens: 0 },
      lifecycle: { count: 0, tokens: 0 },
      reviews: { count: 0, tokens: 0 },
    }
    let totalTokens = 0
    for (const entry of producerEntries) {
      stats[entry.category].count += 1
      stats[entry.category].tokens += entry.tokens
      totalTokens += entry.tokens
    }
    return { stats, totalCount: producerEntries.length, totalTokens }
  }, [producerEntries])

  const selectProducer = (next: TimelineProducer | 'all') => {
    setProducer(next)
    if (category !== 'all' && timeline) {
      const hasMatch = timeline.entries.some((entry) => (next === 'all' || entry.producer === next) && entry.category === category)
      if (!hasMatch) setCategory('all')
    }
  }

  const needle = query.trim().toLowerCase()
  const visibleEntries = useMemo(() => {
    const filtered = producerEntries.filter((entry) => {
      if (category !== 'all' && entry.category !== category) return false
      if (needle && !entry.searchText.includes(needle)) return false
      return true
    })
    return newestFirst ? [...filtered].reverse() : filtered
  }, [producerEntries, category, needle, newestFirst])

  const visibleTokens = useMemo(() => visibleEntries.reduce((sum, entry) => sum + entry.tokens, 0), [visibleEntries])
  const visibleMaxTokens = useMemo(() => visibleEntries.reduce((max, entry) => (entry.tokens > max ? entry.tokens : max), 0), [visibleEntries])
  const allExpanded = visibleEntries.length > 0 && visibleEntries.every((entry) => expandedIds.has(entry.id))

  const toggleEntry = (id: string) =>
    setExpandedIds((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const toggleAll = () => {
    if (allExpanded) {
      setExpandedIds(new Set())
    } else {
      setExpandedIds(new Set(visibleEntries.map((entry) => entry.id)))
    }
  }

  const artifactUrl = (name: string) => api.artifactUrl(projectId, page.work_item_id, name)

  return (
    <div
      {...stylex.props(styles.backdrop)}
      onClick={(event) => {
        event.stopPropagation()
        onClose()
      }}
      data-testid="timeline-modal-backdrop"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={`Gathered timeline for ${page.issue}`}
        data-testid="timeline-modal"
        onClick={(event) => event.stopPropagation()}
        {...stylex.props(styles.dialog)}
      >
        <header {...stylex.props(styles.head)}>
          <div {...stylex.props(styles.headTop)}>
            <p {...stylex.props(styles.eyebrow)}>
              Gathered timeline · {page.issue}
              {at ? ` · as of ${dayAndTime(at)} UTC` : ''}
            </p>
            <button type="button" aria-label="close gathered timeline" onClick={onClose} {...stylex.props(styles.close)}>
              ×
            </button>
          </div>

          <div {...stylex.props(styles.titleRow)}>
            <h2 {...stylex.props(styles.title)}>All gathered information</h2>
            {timeline && (
              <div {...stylex.props(styles.totals)}>
                <span
                  data-testid="timeline-total-tokens"
                  data-tip={`Approximate total across ${timeline.entries.length} gathered events (${timeline.totalChars.toLocaleString('en-US')} chars, ~${CHARS_PER_TOKEN} chars/token)`}
                  {...stylex.props(styles.totalTok)}
                >
                  {formatTokens(timeline.totalTokens)}
                </span>
                <span {...stylex.props(styles.totalMeta)}>
                  {timeline.entries.length} {timeline.entries.length === 1 ? 'event' : 'events'}
                </span>
              </div>
            )}
          </div>

          {timeline && (
            <div {...stylex.props(styles.controls)}>
              <div {...stylex.props(styles.filterRow)}>
                <span {...stylex.props(styles.filterLabel)}>source</span>
                <div role="group" aria-label="filter timeline by source" data-testid="timeline-source-filter" {...stylex.props(styles.pills)}>
                  <button
                    type="button"
                    aria-pressed={producer === 'all'}
                    onClick={() => selectProducer('all')}
                    {...stylex.props(styles.pill, producer === 'all' && styles.pillActive)}
                  >
                    <span>all</span>
                    <span {...stylex.props(styles.pillMeta, producer === 'all' && styles.pillMetaActive)}>
                      {timeline.entries.length} · {formatTokens(timeline.totalTokens)}
                    </span>
                  </button>
                  {TIMELINE_PRODUCERS.filter((item) => timeline.byProducer[item.id].count > 0).map((item) => {
                    const stats = timeline.byProducer[item.id]
                    const active = producer === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => selectProducer(item.id)}
                        {...stylex.props(styles.pill, active && styles.pillActive)}
                      >
                        <span>{item.label}</span>
                        <span {...stylex.props(styles.pillMeta, active && styles.pillMetaActive)}>
                          {stats.count} · {formatTokens(stats.tokens)}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div {...stylex.props(styles.filterRow)}>
                <span {...stylex.props(styles.filterLabel)}>kind</span>
                <div role="group" aria-label="filter timeline by category" data-testid="timeline-category-filter" {...stylex.props(styles.pills)}>
                  <button
                    type="button"
                    aria-pressed={category === 'all'}
                    onClick={() => setCategory('all')}
                    {...stylex.props(styles.pill, category === 'all' && styles.pillActive)}
                  >
                    <span>all</span>
                    <span {...stylex.props(styles.pillMeta, category === 'all' && styles.pillMetaActive)}>
                      {categoryStatsForProducer.totalCount} · {formatTokens(categoryStatsForProducer.totalTokens)}
                    </span>
                  </button>
                  {TIMELINE_CATEGORIES.filter((cat) => categoryStatsForProducer.stats[cat.id].count > 0).map((cat) => {
                    const stats = categoryStatsForProducer.stats[cat.id]
                    const active = category === cat.id
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setCategory(cat.id)}
                        {...stylex.props(styles.pill, active && styles.pillActive)}
                      >
                        <span>{cat.label}</span>
                        <span {...stylex.props(styles.pillMeta, active && styles.pillMetaActive)}>
                          {stats.count} · {formatTokens(stats.tokens)}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div {...stylex.props(styles.toolbar)}>
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.currentTarget.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape' && query) {
                      event.stopPropagation()
                      setQuery('')
                    }
                  }}
                  placeholder="filter tools, reports, prompts, text…"
                  aria-label="filter timeline events"
                  data-testid="timeline-search"
                  {...stylex.props(styles.search)}
                />
                <button
                  type="button"
                  data-testid="timeline-sort"
                  onClick={() => setNewestFirst((v) => !v)}
                  {...stylex.props(styles.actionBtn)}
                >
                  {newestFirst ? 'newest first' : 'oldest first'}
                </button>
                {visibleEntries.length > 0 && (
                  <button
                    type="button"
                    data-testid="timeline-expand-all"
                    onClick={toggleAll}
                    {...stylex.props(styles.actionBtn)}
                  >
                    {allExpanded ? 'collapse all' : 'expand all'}
                  </button>
                )}
              </div>
            </div>
          )}
        </header>

        <div {...stylex.props(styles.body)}>
          <Loading loaded={loaded}>
            {() => {
              if (!timeline || timeline.entries.length === 0) {
                return <p {...stylex.props(styles.empty)}>No gathered events recorded for this work item yet.</p>
              }
              if (visibleEntries.length === 0) {
                return <p {...stylex.props(styles.empty)}>No gathered events match the current filter.</p>
              }

              let lastDay = ''
              return (
                <ol aria-label="gathered timeline" {...stylex.props(styles.list)}>
                  {visibleEntries.map((entry, idx) => {
                    const day = dayLabel(entry.at)
                    const showDay = day !== lastDay
                    lastDay = day
                    return (
                      <Fragment key={entry.id}>
                        {showDay && (
                          <li aria-hidden {...stylex.props(styles.dayHeading, idx === 0 && styles.dayHeadingFirst)}>
                            <span>{day} UTC</span>
                            <span {...stylex.props(styles.dayRule)} />
                          </li>
                        )}
                        <TimelineRow
                          entry={entry}
                          maxTokens={visibleMaxTokens}
                          totalTokens={timeline.totalTokens}
                          expanded={expandedIds.has(entry.id)}
                          onToggle={() => toggleEntry(entry.id)}
                          artifactUrl={artifactUrl}
                        />
                      </Fragment>
                    )
                  })}
                </ol>
              )
            }}
          </Loading>
        </div>

        <footer {...stylex.props(styles.foot)}>
          <span {...stylex.props(styles.footHint)}>Esc to close · Token usage is approximate (~{CHARS_PER_TOKEN} chars/token)</span>
          {timeline && (
            <span data-testid="timeline-footer-summary" {...stylex.props(styles.footTotals)}>
              {visibleEntries.length === timeline.entries.length
                ? `${timeline.entries.length} events · ${formatExactTokens(timeline.totalTokens)}`
                : `${visibleEntries.length} of ${timeline.entries.length} events · ${formatExactTokens(visibleTokens)}`}
            </span>
          )}
        </footer>
      </section>
    </div>
  )
}
