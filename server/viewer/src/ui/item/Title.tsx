import * as stylex from '@stylexjs/stylex'
import { useState, type ReactNode } from 'react'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import { InlineMarkdown, Markdown, plainText } from '../Markdown'

const styles = stylex.create({
  title: { display: 'flex', alignItems: 'baseline', gap: '14px', paddingInline: '44px', paddingBottom: '6px', fontFamily: font.sans },
  issue: { margin: 0, color: colors.line, fontSize: '30px', fontWeight: font.weightHeavy },
  kind: { color: colors.dim, fontSize: '16px', fontWeight: font.weightBold },
  state: { marginInlineStart: 'auto', color: colors.dim, fontSize: font.sizeMd, fontWeight: font.weightBold },
  description: {
    margin: 0,
    paddingInline: '44px',
    paddingBottom: '6px',
    color: colors.dim,
    fontFamily: font.sans,
    fontSize: '14px',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  briefRow: {
    paddingInline: '44px',
    paddingBottom: '20px',
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.rule,
    fontFamily: font.sans,
    fontSize: '14px',
    lineHeight: 1.45,
    color: colors.line,
  },
  opener: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: { default: colors.dim, ':hover': colors.line, ':focus-visible': colors.line },
    fontFamily: font.sans,
    fontSize: font.sizeSm,
    fontWeight: font.weightHeavy,
    cursor: 'pointer',
  },
  brief: { paddingTop: space.sm, maxWidth: '72ch' },
  strong: { color: colors.line },
  gap: { height: space.xs },
})

export function ItemTitle({ issue, kind, state, description }: { issue: string; kind: string | null; state: ReactNode; description: string }) {
  return (
    <header>
      <div {...stylex.props(styles.title)}>
        <h2 {...stylex.props(styles.issue)}>{issue}</h2>
        {kind && <span {...stylex.props(styles.kind)}>{kind}</span>}
        <span data-testid="item-state" {...stylex.props(styles.state)}>
          {state}
        </span>
      </div>
      <p data-testid="item-title" title={plainText(description)} {...stylex.props(styles.description)}>
        <InlineMarkdown text={description} />
      </p>
      <Brief description={description} />
    </header>
  )
}

/** The whole description, which the title line cuts to its first sentence: opened on request. */
function Brief({ description }: { description: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div {...stylex.props(styles.briefRow)}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} {...stylex.props(styles.opener)}>
        {open ? 'the brief ‹' : 'the brief ›'}
      </button>
      {open && (
        <div data-testid="item-brief" {...stylex.props(styles.brief)}>
          <Markdown text={description} />
        </div>
      )}
    </div>
  )
}

export const Strong = ({ children }: { children: ReactNode }) => <b {...stylex.props(styles.strong)}>{children}</b>
