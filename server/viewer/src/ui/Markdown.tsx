import * as stylex from '@stylexjs/stylex'
import { colors, font, shape, space } from '../styles/tokens.stylex'
import { highlightNode } from './HighlightText'
import { renderInlineMarkdown, renderMarkdown, type MarkdownRenderProps } from './markdownParse'

export { firstSentencePlain } from './markdownParse'

const styles = stylex.create({
  root: {
    display: 'grid',
    rowGap: space.sm,
    fontFamily: font.sans,
    fontSize: '14px',
    fontWeight: font.weightMedium,
    lineHeight: 1.55,
    color: colors.line,
    maxWidth: '65ch',
  },
  fullWidth: {
    maxWidth: '100%',
  },
  dim: {
    color: colors.dim,
  },
  struck: {
    textDecoration: 'line-through',
  },
  paragraph: {
    margin: 0,
  },
  heading: {
    margin: 0,
    paddingTop: space.xs,
    color: colors.dim,
    fontSize: '11.5px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    lineHeight: 1.35,
  },
  list: {
    margin: 0,
    paddingLeft: '20px',
    display: 'grid',
    rowGap: space.xs,
  },
  listItem: {
    margin: 0,
  },
  code: {
    fontFamily: font.mono,
    fontSize: '13px',
    backgroundColor: colors.codeGround,
    borderRadius: '4px',
    paddingInline: '4px',
    paddingBlock: '1px',
  },
  pre: {
    margin: 0,
    paddingBlock: space.sm,
    paddingInline: space.md,
    borderRadius: shape.radiusSm,
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.panelRule,
    overflowX: 'auto',
  },
  preCode: {
    fontFamily: font.mono,
    fontSize: '13px',
    lineHeight: 1.45,
    color: colors.line,
  },
  strong: {
    fontWeight: font.weightHeavy,
  },
  em: {
    fontStyle: 'italic',
  },
  link: {
    color: colors.line,
    textDecoration: 'underline',
    textUnderlineOffset: '2px',
  },
  firstSentence: {
    fontWeight: font.weightBold,
  },
})

/** Renders process instructions and compliance rules as safe markdown blocks (no raw HTML). */
export function Markdown({
  text,
  emphasizeFirstSentence = false,
  dim = false,
  struck = false,
  fullWidth = false,
  highlight,
}: {
  text: string
  emphasizeFirstSentence?: boolean
  dim?: boolean
  struck?: boolean
  fullWidth?: boolean
  highlight?: string
}) {
  const props: MarkdownRenderProps = {
    root: stylex.props(styles.root, fullWidth && styles.fullWidth, dim && styles.dim, struck && styles.struck),
    paragraph: stylex.props(styles.paragraph),
    heading: stylex.props(styles.heading),
    list: stylex.props(styles.list),
    listItem: stylex.props(styles.listItem),
    code: stylex.props(styles.code),
    pre: stylex.props(styles.pre),
    preCode: stylex.props(styles.preCode),
    strong: stylex.props(styles.strong),
    em: stylex.props(styles.em),
    link: stylex.props(styles.link),
    firstSentence: stylex.props(styles.firstSentence),
  }
  const rendered = renderMarkdown(text, { emphasizeFirstSentence, props })
  return <>{highlight ? highlightNode(rendered, highlight) : rendered}</>
}

/** Renders inline markdown (`code`, **bold**, *italic*, optional links) inside single-line summaries and headings. */
export function InlineMarkdown({ text, allowLinks = false, highlight }: { text: string; allowLinks?: boolean; highlight?: string }) {
  const props: MarkdownRenderProps = {
    code: stylex.props(styles.code),
    strong: stylex.props(styles.strong),
    em: stylex.props(styles.em),
    link: stylex.props(styles.link),
  }
  const rendered = renderInlineMarkdown(text, { props, allowLinks })
  return <>{highlight ? highlightNode(rendered, highlight) : rendered}</>
}
