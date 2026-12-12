import * as stylex from '@stylexjs/stylex'
import { colors, font, shape, space } from '../styles/tokens.stylex'
import { renderMarkdown, type MarkdownRenderProps } from './markdownParse'

export { firstSentencePlain } from './markdownParse'

const styles = stylex.create({
  root: {
    display: 'grid',
    rowGap: space.sm,
    fontFamily: font.sans,
    fontSize: '14px',
    fontWeight: font.weightMedium,
    lineHeight: 1.5,
    color: colors.line,
    maxWidth: '65ch',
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
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    fontSize: '13px',
    backgroundColor: 'rgb(217 222 214 / 0.08)',
    borderRadius: '4px',
    paddingInline: '4px',
    paddingBlock: '1px',
  },
  pre: {
    margin: 0,
    paddingBlock: space.sm,
    paddingInline: space.md,
    borderRadius: shape.radiusSm,
    backgroundColor: 'rgb(217 222 214 / 0.06)',
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.panelRule,
    overflowX: 'auto',
  },
  preCode: {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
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
}: {
  text: string
  emphasizeFirstSentence?: boolean
  dim?: boolean
  struck?: boolean
}) {
  const props: MarkdownRenderProps = {
    root: stylex.props(styles.root, dim && styles.dim, struck && styles.struck),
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
  return <>{renderMarkdown(text, { emphasizeFirstSentence, props })}</>
}
