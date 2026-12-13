import * as stylex from '@stylexjs/stylex'
import { colors, font, shape } from '../../styles/tokens.stylex'
import { BUILT_IN_KEYS, keyPatternMark } from '../keys'

const styles = stylex.create({
  line: { margin: 0, color: colors.dim, fontFamily: font.sans, fontSize: font.sizeSm, fontWeight: font.weightMedium },
  code: {
    fontFamily: font.mono,
    fontSize: '0.92em',
    color: colors.line,
    backgroundColor: colors.codeGround,
    borderRadius: '4px',
    paddingInline: '4px',
  },
  mark: {
    marginInlineStart: '4px',
    color: colors.line,
    fontSize: '11px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.dim,
    borderRadius: '4px',
    paddingInline: '5px',
    paddingBlock: '1px',
  },
})

/**
 * The format a new work item's key must match (issue #39): the project's own pattern, else the
 * built-in formats. With `before`, the pattern now, a staged change's new, changed or removed pattern is marked.
 */
export function KeyFormat({ pattern, before }: { pattern: string | null; before?: string | null }) {
  const mark = before === undefined ? null : keyPatternMark(before, pattern)
  return (
    <p data-testid="key-format" {...stylex.props(styles.line)}>
      {pattern === null ? (
        `work item keys: ${BUILT_IN_KEYS}`
      ) : (
        <>
          work item keys match <code {...stylex.props(styles.code)}>{pattern}</code>
        </>
      )}
      {mark && (
        <>
          {' '}
          <span data-testid="key-format-mark" data-tip={before ? `was ${before}` : 'the built-in formats before'} tabIndex={0} {...stylex.props(styles.mark)}>
            {mark}
          </span>
        </>
      )}
    </p>
  )
}
