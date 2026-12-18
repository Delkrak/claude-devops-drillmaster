// Shared archival Tool Captures card reused on both Process and Policies pages.

import * as stylex from '@stylexjs/stylex'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import type { ToolCaptureLine } from '../../types'
import { HighlightText } from '../../ui/HighlightText'
import { InlineMarkdown } from '../../ui/Markdown'

const styles = stylex.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusLg,
    boxShadow: shape.shadow,
    overflow: 'hidden',
    fontFamily: font.sans,
    color: colors.line,
  },
  head: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingBlock: space.sm,
    paddingInline: space.lg,
    minHeight: '40px',
    backgroundColor: colors.surfaceBand,
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.rule,
  },
  heading: {
    margin: 0,
    color: colors.dim,
    fontSize: '11.5px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
  },
  count: {
    color: colors.dim,
    fontSize: font.sizeXs,
    fontWeight: font.weightMedium,
    fontVariantNumeric: 'tabular-nums',
  },
  list: {
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  row: {
    display: 'grid',
    gridTemplateColumns: '140px minmax(0, 1fr)',
    columnGap: space.lg,
    rowGap: '4px',
    alignItems: 'baseline',
    paddingBlock: space.md,
    paddingInline: space.lg,
  },
  rowDivider: {
    borderTopWidth: shape.borderWidth,
    borderTopStyle: 'solid',
    borderTopColor: colors.rule,
  },
  name: {
    margin: 0,
    fontSize: font.sizeSm,
    fontWeight: font.weightHeavy,
    color: colors.line,
  },
  body: {
    display: 'grid',
    rowGap: '4px',
    minWidth: 0,
  },
  cmd: {
    fontFamily: font.mono,
    fontSize: '12px',
    fontWeight: font.weightBold,
    color: colors.line,
    backgroundColor: colors.codeGround,
    borderRadius: '4px',
    paddingInline: '6px',
    paddingBlock: '2px',
    width: 'fit-content',
  },
  keep: {
    margin: 0,
    fontSize: font.sizeXs,
    fontWeight: font.weightMedium,
    color: colors.dim,
    lineHeight: 1.45,
  },
})

export function ToolCapturesCard({
  id = 'tool-captures-section',
  captures,
  highlight,
}: {
  id?: string
  captures: readonly ToolCaptureLine[]
  highlight?: string
}) {
  if (captures.length === 0) return null
  return (
    <section id={id} aria-label="Tool captures" data-testid="tool-captures" {...stylex.props(styles.card)}>
      <header {...stylex.props(styles.head)}>
        <h2 {...stylex.props(styles.heading)}>Tool captures</h2>
        <span {...stylex.props(styles.count)}>
          {captures.length} {captures.length === 1 ? 'capture' : 'captures'}
        </span>
      </header>
      <ol {...stylex.props(styles.list)}>
        {captures.map((cap, index) => (
          <li key={cap.name} {...stylex.props(styles.row, index > 0 && styles.rowDivider)}>
            <p {...stylex.props(styles.name)}>
              <HighlightText text={cap.name} query={highlight} />
            </p>
            <div {...stylex.props(styles.body)}>
              <code {...stylex.props(styles.cmd)}>
                <HighlightText text={cap.command} query={highlight} />
              </code>
              <p {...stylex.props(styles.keep)}>
                Keeps: <InlineMarkdown text={cap.keep} highlight={highlight} />
              </p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
