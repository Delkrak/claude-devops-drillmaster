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
  issue: { margin: 0, color: colors.line, fontSize: '30px', fontWeight: font.weightHeavy },
  kind: {
    color: colors.dim,
    fontSize: font.sizeXs,
    fontWeight: font.weightHeavy,
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    backgroundColor: colors.surfaceBand,
    paddingBlock: '2px',
    paddingInline: space.sm,
    borderRadius: '4px',
  },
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

export function ItemTitle({ issue, kind, state, description }: { issue: string; kind: string | null; state: ReactNode; description: string }) {
  return (
    <header {...stylex.props(styles.card)}>
      <div {...stylex.props(styles.title)}>
        <h2 {...stylex.props(styles.issue)}>{issue}</h2>
        {kind && <span {...stylex.props(styles.kind)}>{kind}</span>}
        <span data-testid="item-state" {...stylex.props(styles.state)}>
          {state}
        </span>
      </div>
      {description && (
        <div {...stylex.props(styles.description)}>
          <Markdown text={description} />
        </div>
      )}
    </header>
  )
}

export const Strong = ({ children }: { children: ReactNode }) => <b {...stylex.props(styles.strong)}>{children}</b>
