import * as stylex from '@stylexjs/stylex'
import { colors, font, shape, space } from '../styles/tokens.stylex'
import { renderInline, renderMarkdown, type MarkdownRenderProps } from './markdownRender'

export { firstSentencePlain, plainText } from '../../../src/core/markdown.js'

// Every Drillmaster text field is markdown. <Markdown> shows a whole field where there is room;
// <InlineMarkdown> shows it on one line (code, bold, italic, links only). Both take their size
// and colour from where they stand, except the Process page's prose, which asks for `process`.

const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'

const styles = stylex.create({
  root: {
    display: 'grid',
    rowGap: space.sm,
    minWidth: 0,
  },
  process: {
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
    fontFamily: MONO,
    fontSize: '0.93em',
    backgroundColor: 'rgb(217 222 214 / 0.08)',
    borderRadius: '4px',
    paddingInline: '4px',
    paddingBlock: '1px',
  },
  inlineCode: {
    fontFamily: MONO,
    fontSize: '0.93em',
    backgroundColor: 'rgb(217 222 214 / 0.08)',
    borderRadius: '4px',
    paddingInline: '3px',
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
    fontFamily: MONO,
    fontSize: '0.93em',
    lineHeight: 1.45,
  },
  strong: {
    fontWeight: font.weightHeavy,
  },
  em: {
    fontStyle: 'italic',
  },
  link: {
    color: 'inherit',
    textDecoration: 'underline',
    textUnderlineOffset: '2px',
  },
  firstSentence: {
    fontWeight: font.weightBold,
  },
  quote: {
    margin: 0,
    paddingLeft: space.md,
    borderLeftWidth: '2px',
    borderLeftStyle: 'solid',
    borderLeftColor: colors.panelRule,
    display: 'grid',
    rowGap: space.sm,
  },
  tableWrap: {
    overflowX: 'auto',
    maxWidth: '100%',
  },
  table: {
    borderCollapse: 'collapse',
    fontSize: '0.93em',
  },
  cell: {
    paddingBlock: space.xs,
    paddingInline: space.sm,
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.panelRule,
    verticalAlign: 'top',
    textAlign: 'left',
  },
  headCell: {
    paddingBlock: space.xs,
    paddingInline: space.sm,
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.dim,
    color: colors.dim,
    fontWeight: font.weightHeavy,
    textAlign: 'left',
    whiteSpace: 'nowrap',
  },
})

const blockProps = (): MarkdownRenderProps => ({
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
  quote: stylex.props(styles.quote),
  tableWrap: stylex.props(styles.tableWrap),
  table: stylex.props(styles.table),
  cell: stylex.props(styles.cell),
  headCell: stylex.props(styles.headCell),
})

/** A whole field as safe markdown blocks (no raw HTML). `process` gives it the Process page's prose size. */
export function Markdown({
  text,
  emphasizeFirstSentence = false,
  dim = false,
  struck = false,
  process = false,
  testId,
}: {
  text: string
  emphasizeFirstSentence?: boolean
  dim?: boolean
  struck?: boolean
  process?: boolean
  testId?: string
}) {
  const props: MarkdownRenderProps = {
    ...blockProps(),
    root: { ...stylex.props(styles.root, process && styles.process, dim && styles.dim, struck && styles.struck), 'data-markdown': 'block', ...(testId ? { 'data-testid': testId } : {}) },
  }
  return <>{renderMarkdown(text, { emphasizeFirstSentence, props })}</>
}

/**
 * A field on one line: its first sentence (or, with `whole`, all of it run together), with code,
 * bold, italic and links only. Its links are text unless `links` is set, since a one-line place
 * usually sits in a row that is itself a link or a button.
 */
export function InlineMarkdown({ text, whole = false, links = false }: { text: string; whole?: boolean; links?: boolean }) {
  const props: MarkdownRenderProps = {
    linksAsText: !links,
    code: stylex.props(styles.inlineCode),
    strong: stylex.props(styles.strong),
    em: stylex.props(styles.em),
    link: stylex.props(styles.link),
  }
  return <span data-markdown="inline">{renderInline(text, { whole, props })}</span>
}
