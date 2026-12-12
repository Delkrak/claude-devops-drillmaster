import { createElement, Fragment, type ReactNode } from 'react'
import { inlineOf, parseMarkdown, splitFirstSentenceInlines, type BlockNode, type InlineNode } from '../../../src/core/markdown.js'

export interface MarkdownRenderProps {
  root?: Record<string, unknown>
  paragraph?: Record<string, unknown>
  heading?: Record<string, unknown>
  list?: Record<string, unknown>
  listItem?: Record<string, unknown>
  code?: Record<string, unknown>
  pre?: Record<string, unknown>
  preCode?: Record<string, unknown>
  strong?: Record<string, unknown>
  em?: Record<string, unknown>
  link?: Record<string, unknown>
  firstSentence?: Record<string, unknown>
  quote?: Record<string, unknown>
  tableWrap?: Record<string, unknown>
  table?: Record<string, unknown>
  cell?: Record<string, unknown>
  headCell?: Record<string, unknown>
  /** Draw links as text that only looks like a link: for one-line places inside a row that is itself a link or a button. */
  linksAsText?: boolean
}

export function renderInlines(nodes: readonly InlineNode[], props: MarkdownRenderProps, keyPrefix: string): ReactNode[] {
  return nodes.map((node, index) => {
    const key = `${keyPrefix}-${index}`
    switch (node.type) {
      case 'text':
        return createElement(Fragment, { key }, node.text)
      case 'code':
        return createElement('code', { key, ...props.code }, node.text)
      case 'strong':
        return createElement('strong', { key, ...props.strong }, renderInlines(node.children, props, key))
      case 'em':
        return createElement('em', { key, ...props.em }, renderInlines(node.children, props, key))
      case 'link':
        if (props.linksAsText) return createElement('span', { key, ...props.link }, renderInlines(node.children, props, key))
        return createElement('a', { key, href: node.href, target: '_blank', rel: 'noreferrer', ...props.link }, renderInlines(node.children, props, key))
    }
  })
}

function renderBlocks(blocks: readonly BlockNode[], props: MarkdownRenderProps, keyPrefix: string, emphasis: { pending: boolean }): ReactNode[] {
  return blocks.map((block, index) => {
    const key = `${keyPrefix}-${index}`
    switch (block.type) {
      case 'paragraph': {
        if (emphasis.pending) {
          emphasis.pending = false
          const [first, rest] = splitFirstSentenceInlines(block.children)
          return createElement(
            'p',
            { key, ...props.paragraph },
            createElement('span', { ...props.firstSentence }, renderInlines(first, props, `${key}-f`)),
            rest.length > 0 ? renderInlines(rest, props, `${key}-r`) : null,
          )
        }
        return createElement('p', { key, ...props.paragraph }, renderInlines(block.children, props, key))
      }
      case 'heading':
        emphasis.pending = false
        return createElement('h4', { key, 'data-markdown-heading': block.level, ...props.heading }, renderInlines(block.children, props, key))
      case 'list':
        emphasis.pending = false
        return createElement(
          block.ordered ? 'ol' : 'ul',
          { key, ...(block.ordered && block.start !== 1 ? { start: block.start } : {}), ...props.list },
          block.items.map((item, itemIndex) => {
            const itemKey = `${key}-i-${itemIndex}`
            return createElement('li', { key: itemKey, ...props.listItem }, ...renderInlines(item.children, props, itemKey), ...renderBlocks(item.blocks, props, `${itemKey}-b`, emphasis))
          }),
        )
      case 'code':
        emphasis.pending = false
        return createElement('pre', { key, ...props.pre }, createElement('code', { ...props.preCode }, block.text))
      case 'quote':
        return createElement('blockquote', { key, ...props.quote }, renderBlocks(block.blocks, props, key, emphasis))
      case 'table': {
        emphasis.pending = false
        const style = (columnIndex: number) => (block.align[columnIndex] ? { style: { textAlign: block.align[columnIndex] } } : {})
        return createElement(
          'div',
          { key, 'data-markdown-table': 'true', ...props.tableWrap },
          createElement(
            'table',
            { ...props.table },
            createElement('thead', null, createElement('tr', null, block.head.map((cell, columnIndex) => createElement('th', { key: columnIndex, ...style(columnIndex), ...props.headCell }, renderInlines(cell, props, `${key}-h-${columnIndex}`))))),
            createElement(
              'tbody',
              null,
              block.rows.map((row, rowIndex) =>
                createElement('tr', { key: rowIndex }, row.map((cell, columnIndex) => createElement('td', { key: columnIndex, ...style(columnIndex), ...props.cell }, renderInlines(cell, props, `${key}-${rowIndex}-${columnIndex}`)))),
              ),
            ),
          ),
        )
      }
    }
  })
}

/** Render a whole field as markdown blocks. Safe by construction: raw HTML is always escaped text. */
export function renderMarkdown(source: string, options: { emphasizeFirstSentence?: boolean; props?: MarkdownRenderProps } = {}): ReactNode {
  const props = options.props ?? {}
  return createElement('div', { ...props.root }, renderBlocks(parseMarkdown(source), props, 'b', { pending: !!options.emphasizeFirstSentence }))
}

/** Render a field on one line: its first sentence, or with `whole` every block run together. Only code, bold, italic and links. */
export function renderInline(source: string, options: { whole?: boolean; props?: MarkdownRenderProps } = {}): ReactNode {
  return createElement(Fragment, null, renderInlines(inlineOf(source, options.whole), options.props ?? {}, 'i'))
}
