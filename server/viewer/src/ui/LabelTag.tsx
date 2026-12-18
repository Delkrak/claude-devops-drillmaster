// Shared #label tag and condition-tag primitives used across Overview, Process, Work Items,
// Work Item pages, and modals so every label surface stays visually consistent.

import * as stylex from '@stylexjs/stylex'
import { colors, font } from '../styles/tokens.stylex'
import { HighlightText } from './HighlightText'

export type ConditionToken = { kind: 'pill'; label: string; negated?: boolean } | { kind: 'join'; label: string }

const styles = stylex.create({
  groupBubble: {
    display: 'inline-flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '4px',
    backgroundColor: colors.accentSoft,
    borderRadius: '4px',
    paddingInline: '6px',
    paddingBlock: '1px',
  },
  tipTarget: {
    cursor: 'help',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '2px',
  },
  tag: {
    display: 'inline-flex',
    alignItems: 'baseline',
    gap: '4px',
    fontFamily: font.sans,
    fontSize: '12px',
    fontWeight: font.weightBold,
    color: colors.accent,
    lineHeight: 1.4,
    whiteSpace: 'nowrap',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '2px',
  },
  tagMd: {
    fontSize: '12.5px',
  },
  tagStandalone: {
    backgroundColor: colors.accentSoft,
    borderRadius: '4px',
    paddingInline: '6px',
    paddingBlock: '1px',
  },
  tagNegated: {
    color: colors.dim,
    fontWeight: font.weightMedium,
    fontStyle: 'italic',
  },
  tagMuted: {
    color: colors.dim,
    fontWeight: font.weightMedium,
    backgroundColor: 'transparent',
    paddingInline: '2px',
  },
  tagMissing: {
    color: colors.dim,
    fontWeight: font.weightMedium,
    opacity: 0.65,
    backgroundColor: 'transparent',
    paddingInline: '2px',
  },
  value: {
    color: colors.dim,
    fontWeight: font.weightMedium,
  },
  join: {
    fontFamily: font.sans,
    fontSize: '11.5px',
    fontWeight: font.weightMedium,
    color: colors.dim,
    lineHeight: 1.4,
  },
})

/** A single `#label` tag (used in Work Items list, Work Item header chips, and standalone label facts). */
export function LabelTag({
  label,
  value,
  negated = false,
  muted = false,
  missing = false,
  tip,
  highlight,
  testId,
  dataValue,
  dataFact,
  size = 'sm',
}: {
  label: string
  value?: string
  negated?: boolean
  muted?: boolean
  missing?: boolean
  tip?: string
  highlight?: string
  testId?: string
  dataValue?: string
  dataFact?: string
  size?: 'sm' | 'md'
}) {
  return (
    <span
      data-testid={testId}
      data-value={dataValue}
      data-fact={dataFact}
      data-tip={tip}
      aria-label={tip}
      tabIndex={tip ? 0 : undefined}
      {...stylex.props(
        styles.tag,
        styles.tagStandalone,
        size === 'md' && styles.tagMd,
        Boolean(tip) && styles.tipTarget,
        negated && styles.tagNegated,
        muted && styles.tagMuted,
        missing && styles.tagMissing,
      )}
    >
      <HighlightText text={label} query={highlight} />
      {value !== undefined && <span {...stylex.props(styles.value)}>{value}</span>}
    </span>
  )
}

/** Parse a formatted condition string (`"if #bug"`, `"#feature or #user_visible"`) into ConditionTokens. */
export function tokenizeConditionString(expr: string): ConditionToken[] {
  const parts = expr.split(/\s+(or|and|&)\s+/)
  const tokens: ConditionToken[] = []
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]!.trim()
    if (!part) continue
    if (i % 2 === 1) {
      tokens.push({ kind: 'join', label: part })
    } else {
      tokens.push({ kind: 'pill', label: part, negated: part.startsWith('≠') || part.startsWith('not ') })
    }
  }
  return tokens
}

/** A condition group of one or more `#label` tags joined by readable `or` / `&` inside one soft-tinted bubble. */
export function ConditionTags({
  tokens,
  tip,
  highlight,
  testId,
  size = 'sm',
}: {
  tokens: readonly ConditionToken[]
  tip?: string
  highlight?: string
  testId?: string
  size?: 'sm' | 'md'
}) {
  if (tokens.length === 0) return null
  return (
    <span
      data-testid={testId}
      data-tip={tip}
      aria-label={tip}
      tabIndex={tip ? 0 : undefined}
      {...stylex.props(styles.groupBubble, Boolean(tip) && styles.tipTarget)}
    >
      {tokens.map((token, idx) =>
        token.kind === 'join' ? (
          <span key={idx} {...stylex.props(styles.join)}>
            {token.label}
          </span>
        ) : (
          <span key={idx} {...stylex.props(styles.tag, size === 'md' && styles.tagMd, token.negated && styles.tagNegated)}>
            <HighlightText text={token.label} query={highlight} />
          </span>
        ),
      )}
    </span>
  )
}
