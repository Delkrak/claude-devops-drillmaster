import * as stylex from '@stylexjs/stylex'
import type { ReactNode } from 'react'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import { Markdown } from '../Markdown'

const styles = stylex.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusLg,
    boxShadow: shape.shadow,
    paddingBlock: space.xl,
    paddingInline: space.xl,
    marginBottom: space.lg,
    display: 'grid',
    rowGap: space.md,
  },
  title: { display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '14px', fontFamily: font.sans },
  issue: { display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: '12px', margin: 0, color: colors.line, fontSize: '30px', fontWeight: font.weightHeavy },
  key: { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' },
  itemTitle: { fontWeight: font.weightBold },
  state: { marginInlineStart: 'auto', color: colors.dim, fontSize: font.sizeSm, fontWeight: font.weightBold },
  description: {
    paddingTop: space.md,
    borderTopWidth: shape.borderWidth,
    borderTopStyle: 'solid',
    borderTopColor: colors.rule,
    maxWidth: '68ch',
    color: colors.line,
    fontFamily: font.sans,
    fontSize: '14.5px',
    lineHeight: 1.6,
  },
  strong: { color: colors.line },
})

/**
 * A work item's key and title (issue #39), its state, its labels and its description. An old item
 * may have a key and no title, or a title and no key; `issue` names one with neither.
 */
export function ItemTitle({ itemKey, title, issue, state, labels, notes, description }: { itemKey: string | null; title: string; issue: string; state: ReactNode; labels?: ReactNode; notes?: ReactNode; description: string }) {
  return (
    <header {...stylex.props(styles.card)}>
      <div {...stylex.props(styles.title)}>
        <h2 {...stylex.props(styles.issue)}>
          {itemKey && (
            <span data-testid="item-key" {...stylex.props(styles.key)}>
              {itemKey}
            </span>
          )}
          {title && (
            <span data-testid="item-title" {...stylex.props(styles.itemTitle)}>
              {title}
            </span>
          )}
          {!itemKey && !title && issue}
        </h2>
        <span data-testid="item-state" {...stylex.props(styles.state)}>
          {state}
        </span>
      </div>
      {labels}
      {notes}
      {description && (
        <div {...stylex.props(styles.description)}>
          <Markdown text={description} />
        </div>
      )}
    </header>
  )
}

export const Strong = ({ children }: { children: ReactNode }) => <b {...stylex.props(styles.strong)}>{children}</b>
