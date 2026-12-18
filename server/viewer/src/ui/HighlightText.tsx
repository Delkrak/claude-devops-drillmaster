// Lightweight inline highlighter for search matches across Process steps, rules, markdown, and measures.

import * as stylex from '@stylexjs/stylex'
import { cloneElement, Fragment, isValidElement, type ReactNode } from 'react'
import { colors } from '../styles/tokens.stylex'

const styles = stylex.create({
  mark: {
    backgroundColor: colors.searchMarkBg,
    color: colors.line,
    borderRadius: '2px',
    paddingInline: '1px',
    boxDecorationBreak: 'clone',
  },
})

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Splits `text` and wraps every case-insensitive match of `query` in a crisp `<mark>`. */
export function highlightString(text: string, query?: string): ReactNode {
  const needle = query?.trim()
  if (!needle) return text
  const pattern = new RegExp(`(${escapeRegExp(needle)})`, 'gi')
  const parts = text.split(pattern)
  if (parts.length === 1) return text
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <mark key={idx} data-testid="search-hit" {...stylex.props(styles.mark)}>
        {part}
      </mark>
    ) : (
      <Fragment key={idx}>{part}</Fragment>
    ),
  )
}

/** Recursively highlights string leaves inside any rendered React tree (e.g. Markdown blocks). */
export function highlightNode(node: ReactNode, query?: string): ReactNode {
  if (!query?.trim() || node == null || typeof node === 'boolean') return node
  if (typeof node === 'string') return highlightString(node, query)
  if (Array.isArray(node)) {
    return node.map((child, idx) => <Fragment key={idx}>{highlightNode(child, query)}</Fragment>)
  }
  if (isValidElement<{ children?: ReactNode }>(node) && node.props.children !== undefined) {
    return cloneElement(node, undefined, highlightNode(node.props.children, query))
  }
  return node
}

export function HighlightText({ text, query }: { text: string; query?: string }) {
  return <>{highlightString(text, query)}</>
}
