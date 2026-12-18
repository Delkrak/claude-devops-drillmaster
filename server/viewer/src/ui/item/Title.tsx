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
  title: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '14px', fontFamily: font.sans },
  issue: { display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: '12px', margin: 0, color: colors.line, fontSize: '30px', fontWeight: font.weightHeavy },
  key: { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' },
  itemTitle: { fontWeight: font.weightBold },
  metaRight: { marginInlineStart: 'auto', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
  state: { color: colors.dim, fontSize: font.sizeSm, fontWeight: font.weightBold },
  description: {
    paddingTop: space.md,
    borderTopWidth: shape.borderWidth,
    borderTopStyle: 'solid',
    borderTopColor: colors.rule,
    color: colors.line,
    fontFamily: font.sans,
    fontSize: '14.5px',
    lineHeight: 1.6,
  },
  descriptionInner: {
    maxWidth: '68ch',
  },
  strong: { color: colors.line },
})

/**
 * A work item's key and title (issue #39), its state, its labels and its description. An old item
 * may have a key and no title, or a title and no key; `issue` names one with neither.
 */
export function ItemTitle({
  itemKey,
  title,
  issue,
  state,
  actions,
  labels,
  notes,
  description,
}: {
  itemKey: string | null
  title: string
  issue: string
  state: ReactNode
  actions?: ReactNode
  labels?: ReactNode
  notes?: ReactNode
  description: string
}) {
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
        <div {...stylex.props(styles.metaRight)}>
          <span data-testid="item-state" {...stylex.props(styles.state)}>
            {state}
          </span>
          {actions}
        </div>
      </div>
      {labels}
      {notes}
      {description && (
        <div {...stylex.props(styles.description)}>
          <div {...stylex.props(styles.descriptionInner)}>
            <Markdown text={description} />
          </div>
        </div>
      )}
    </header>
  )
}

export const Strong = ({ children }: { children: ReactNode }) => <b {...stylex.props(styles.strong)}>{children}</b>
