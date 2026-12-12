import * as stylex from '@stylexjs/stylex'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import type { AskedBand as Band } from '../../types'
import { InlineMarkdown } from '../../ui/Markdown'

const COMPACT = '@media (max-width: 900px)'

const styles = stylex.create({
  bar: {
    backgroundColor: colors.surface,
    backgroundImage: `linear-gradient(${colors.sandSoft}, ${colors.sandSoft})`,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.sand,
    borderRadius: shape.radiusLg,
    boxShadow: shape.shadow,
    paddingBlock: space.sm,
    paddingInline: { default: space.lg, [COMPACT]: space.md },
    fontFamily: font.sans,
    color: colors.line,
    display: 'grid',
    rowGap: space.xs,
  },
  line: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: space.sm,
    rowGap: '2px',
  },
  who: {
    fontSize: { default: font.sizeSm, [COMPACT]: font.sizeXs },
    fontWeight: font.weightHeavy,
    color: colors.line,
  },
  ask: {
    margin: 0,
    fontSize: { default: font.sizeSm, [COMPACT]: font.sizeXs },
    color: colors.line,
  },
  waiting: {
    fontSize: { default: font.sizeSm, [COMPACT]: font.sizeXs },
    fontWeight: font.weightBold,
    color: colors.sand,
  },
  detail: {
    margin: 0,
    fontSize: font.sizeXs,
    color: colors.dim,
  },
  does: {
    margin: 0,
    paddingLeft: space.lg,
    fontSize: font.sizeXs,
    color: colors.dim,
  },
})

/**
 * Agent's question that waits for Owner: an edit Agent wanted to stage and Owner had not asked for.
 * Nothing is staged until Owner says yes; sand, because it waits on Owner.
 */
export function AskedBand({ band }: { band: Band }) {
  return (
    <section {...stylex.props(styles.bar)} data-testid="asked-band" aria-label="Agent's question to Owner">
      <div {...stylex.props(styles.line)}>
        <span {...stylex.props(styles.who)}>Agent asks</span>
        <p {...stylex.props(styles.ask)} data-testid="asked-question">
          <InlineMarkdown text={band.ask} allowLinks />
        </p>
        <span {...stylex.props(styles.waiting)}>waits for Owner's words; nothing is staged yet</span>
      </div>
      {band.purpose && (
        <p {...stylex.props(styles.detail)}>
          Its purpose: <InlineMarkdown text={band.purpose} allowLinks />
        </p>
      )}
      {band.does_not_apply ? (
        <p {...stylex.props(styles.detail)}>It would not apply: {band.does_not_apply}</p>
      ) : (
        band.does.length > 0 && (
          <ul {...stylex.props(styles.does)} aria-label="what it would do" data-testid="asked-does">
            {band.does.map((line, index) => (
              <li key={`${index}-${line}`}>{line}</li>
            ))}
          </ul>
        )
      )}
    </section>
  )
}
