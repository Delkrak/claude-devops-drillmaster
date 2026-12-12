import { createElement, Fragment, type ReactNode } from 'react'

export type InlineNode =
  | { type: 'text'; text: string }
  | { type: 'code'; text: string }
  | { type: 'strong'; children: InlineNode[] }
  | { type: 'em'; children: InlineNode[] }
  | { type: 'link'; href: string; children: InlineNode[] }
  | { type: 'break' }

export type BlockNode =
  | { type: 'paragraph'; children: InlineNode[] }
  | { type: 'heading'; level: number; children: InlineNode[] }
  | { type: 'list'; ordered: boolean; items: InlineNode[][] }
  | { type: 'code'; text: string }

const SAFE_URL = /^(https?:\/\/|mailto:)/i
const WORD_CHAR = /[A-Za-z0-9]/
const SENTENCE_END = /[.!?]["')]?(?=\s|$)/

const isOrderedItem = (line: string) => /^\s*\d+\.\s+/.test(line)
const isUnorderedItem = (line: string) => /^\s*[-*+]\s+/.test(line)
const isHeadingLine = (line: string) => /^#{1,6}\s+/.test(line)
const isFenceLine = (line: string) => /^\s*```/.test(line)
const isTestOutputLine = (line: string) => /^\s*[✖✔ℹ✗✓]\s+/.test(line)

/** Parse inline markdown: code spans, links, strong, emphasis. Raw HTML is kept as plain text. */
export function parseInlines(source: string): InlineNode[] {
  const nodes: InlineNode[] = []
  let i = 0

  const pushText = (text: string) => {
    if (!text) return
    const last = nodes[nodes.length - 1]
    if (last && last.type === 'text') last.text += text
    else nodes.push({ type: 'text', text })
  }

  while (i < source.length) {
    const ch = source[i]!

    // Backslash escape for punctuation
    if (ch === '\\' && i + 1 < source.length && /[\\`*_{}[\]()#+\-.!~]/.test(source[i + 1]!)) {
      pushText(source[i + 1]!)
      i += 2
      continue
    }

    // Inline code: `...`
    if (ch === '`') {
      const end = source.indexOf('`', i + 1)
      if (end !== -1) {
        nodes.push({ type: 'code', text: source.slice(i + 1, end) })
        i = end + 1
        continue
      }
    }

    // Link: [label](url)
    if (ch === '[') {
      const closeBracket = findClosingBracket(source, i)
      if (closeBracket !== -1 && source[closeBracket + 1] === '(') {
        const closeParen = source.indexOf(')', closeBracket + 2)
        if (closeParen !== -1) {
          const label = source.slice(i + 1, closeBracket)
          const url = source.slice(closeBracket + 2, closeParen).trim()
          if (SAFE_URL.test(url)) {
            nodes.push({ type: 'link', href: url, children: parseInlines(label) })
            i = closeParen + 1
            continue
          }
        }
      }
    }

    // Strong: **...** or __...__
    if ((ch === '*' && source[i + 1] === '*') || (ch === '_' && source[i + 1] === '_' && !isWordChar(source[i - 1]))) {
      const delim = ch + ch
      const end = findClosingDelimiter(source, i + 2, delim, ch === '_')
      if (end !== -1) {
        nodes.push({ type: 'strong', children: parseInlines(source.slice(i + 2, end)) })
        i = end + 2
        continue
      }
    }

    // Emphasis: *...* or _..._
    if ((ch === '*' && source[i + 1] !== '*') || (ch === '_' && source[i + 1] !== '_' && !isWordChar(source[i - 1]))) {
      const end = findClosingDelimiter(source, i + 1, ch, ch === '_')
      if (end !== -1) {
        nodes.push({ type: 'em', children: parseInlines(source.slice(i + 1, end)) })
        i = end + 1
        continue
      }
    }

    pushText(ch)
    i += 1
  }

  return nodes
}

const isWordChar = (ch: string | undefined) => (ch ? WORD_CHAR.test(ch) : false)

function findClosingBracket(source: string, open: number): number {
  let depth = 0
  for (let i = open; i < source.length; i++) {
    if (source[i] === '\\') {
      i += 1
      continue
    }
    if (source[i] === '[') depth += 1
    else if (source[i] === ']') {
      depth -= 1
      if (depth === 0) return i
    }
  }
  return -1
}

function findClosingDelimiter(source: string, from: number, delim: string, requireWordBoundary: boolean): number {
  if (from >= source.length || source[from] === ' ') return -1
  let idx = from
  while (idx < source.length) {
    const found = source.indexOf(delim, idx)
    if (found === -1) return -1
    if (found > from && source[found - 1] !== ' ' && source[found - 1] !== '\\') {
      const after = source[found + delim.length]
      if (!requireWordBoundary || !isWordChar(after)) return found
    }
    idx = found + 1
  }
  return -1
}

/** Parse markdown into blocks: paragraphs, headings, ordered/unordered lists, fenced code blocks. */
export function parseMarkdown(source: string): BlockNode[] {
  const lines = source.replace(/\r\n?/g, '\n').split('\n')
  const blocks: BlockNode[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]!
    if (!line.trim()) {
      i += 1
      continue
    }

    // Fenced code block
    if (isFenceLine(line)) {
      const codeLines: string[] = []
      i += 1
      while (i < lines.length && !isFenceLine(lines[i]!)) {
        codeLines.push(lines[i]!)
        i += 1
      }
      if (i < lines.length) i += 1
      blocks.push({ type: 'code', text: codeLines.join('\n') })
      continue
    }

    // Heading
    if (isHeadingLine(line)) {
      const match = /^(#{1,6})\s+(.*)$/.exec(line)!
      blocks.push({ type: 'heading', level: match[1]!.length, children: parseInlines(match[2]!.trim()) })
      i += 1
      continue
    }

    // Ordered or unordered list
    if (isOrderedItem(line) || isUnorderedItem(line)) {
      const ordered = isOrderedItem(line)
      const matchesKind = ordered ? isOrderedItem : isUnorderedItem
      const stripMarker = ordered ? (l: string) => l.replace(/^\s*\d+\.\s+/, '') : (l: string) => l.replace(/^\s*[-*+]\s+/, '')
      const items: InlineNode[][] = []
      while (i < lines.length && matchesKind(lines[i]!)) {
        const parts = [stripMarker(lines[i]!).trim()]
        i += 1
        while (i < lines.length && lines[i]!.trim() !== '' && /^\s{2,}/.test(lines[i]!) && !isOrderedItem(lines[i]!) && !isUnorderedItem(lines[i]!) && !isFenceLine(lines[i]!)) {
          parts.push(lines[i]!.trim())
          i += 1
        }
        items.push(parseInlines(parts.join(' ')))
      }
      blocks.push({ type: 'list', ordered, items })
      continue
    }

    // Test runner output lines (✖ / ✔ / ℹ / ✗ / ✓) kept aligned in a monospace code block
    if (isTestOutputLine(line)) {
      const outLines: string[] = []
      while (i < lines.length && isTestOutputLine(lines[i]!)) {
        outLines.push(lines[i]!)
        i += 1
      }
      blocks.push({ type: 'code', text: outLines.join('\n') })
      continue
    }

    // Paragraph (preserve intentional single line breaks with <br /> so multi-line reports stay legible)
    const parts: string[] = []
    while (i < lines.length) {
      const next = lines[i]!
      if (!next.trim() || isFenceLine(next) || isHeadingLine(next) || isOrderedItem(next) || isUnorderedItem(next) || isTestOutputLine(next)) break
      parts.push(next.trim())
      i += 1
    }
    const children: InlineNode[] = []
    parts.forEach((part, idx) => {
      if (idx > 0) children.push({ type: 'break' })
      children.push(...parseInlines(part))
    })
    blocks.push({ type: 'paragraph', children })
  }

  return blocks
}

/** Flatten inline nodes to plain text with all markdown syntax removed. */
export function inlinesToPlainText(nodes: readonly InlineNode[]): string {
  return nodes
    .map((node) => (node.type === 'break' ? ' ' : node.type === 'text' || node.type === 'code' ? node.text : inlinesToPlainText(node.children)))
    .join('')
}

/** Extract the first sentence of a markdown string as plain text, with markdown marks removed. */
export function firstSentencePlain(source: string): string {
  const blocks = parseMarkdown(source)
  let plain = ''
  for (const block of blocks) {
    if (block.type === 'paragraph' || block.type === 'heading') {
      plain = inlinesToPlainText(block.children).trim()
      break
    }
    if (block.type === 'list' && block.items.length > 0) {
      plain = inlinesToPlainText(block.items[0]!).trim()
      break
    }
    if (block.type === 'code') {
      plain = block.text.split('\n')[0]?.trim() ?? ''
      break
    }
  }
  if (!plain) return ''
  const match = SENTENCE_END.exec(plain)
  if (!match) return plain
  return plain.slice(0, match.index + match[0].length)
}

/** Split inline nodes into [firstSentence, rest] at the first sentence boundary outside code spans. */
export function splitFirstSentenceInlines(nodes: readonly InlineNode[]): [InlineNode[], InlineNode[]] {
  const first: InlineNode[] = []
  const rest: InlineNode[] = []
  let found = false

  const walk = (list: readonly InlineNode[], intoFirst: InlineNode[], intoRest: InlineNode[]) => {
    for (const node of list) {
      if (found) {
        intoRest.push(node)
        continue
      }
      if (node.type === 'break') {
        found = true
        intoRest.push(node)
        continue
      }
      if (node.type === 'text') {
        const match = SENTENCE_END.exec(node.text)
        if (match) {
          const cut = match.index + match[0].length
          const head = node.text.slice(0, cut)
          const tail = node.text.slice(cut)
          if (head) intoFirst.push({ type: 'text', text: head })
          if (tail) intoRest.push({ type: 'text', text: tail })
          found = true
        } else {
          intoFirst.push(node)
        }
      } else if (node.type === 'code') {
        intoFirst.push(node)
      } else {
        const childFirst: InlineNode[] = []
        const childRest: InlineNode[] = []
        walk(node.children, childFirst, childRest)
        if (childFirst.length) {
          intoFirst.push(node.type === 'link' ? { type: 'link', href: node.href, children: childFirst } : { type: node.type, children: childFirst })
        }
        if (childRest.length) {
          intoRest.push(node.type === 'link' ? { type: 'link', href: node.href, children: childRest } : { type: node.type, children: childRest })
        }
      }
    }
  }

  walk(nodes, first, rest)
  return [first, rest]
}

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
}

function renderInlines(nodes: readonly InlineNode[], props: MarkdownRenderProps, keyPrefix: string): ReactNode[] {
  return nodes.map((node, index) => {
    const key = `${keyPrefix}-${index}`
    switch (node.type) {
      case 'break':
        return createElement('br', { key })
      case 'text':
        return createElement(Fragment, { key }, node.text)
      case 'code':
        return createElement('code', { key, ...props.code }, node.text)
      case 'strong':
        return createElement('strong', { key, ...props.strong }, renderInlines(node.children, props, key))
      case 'em':
        return createElement('em', { key, ...props.em }, renderInlines(node.children, props, key))
      case 'link':
        return createElement('a', { key, href: node.href, target: '_blank', rel: 'noreferrer', ...props.link }, renderInlines(node.children, props, key))
    }
  })
}

/** Render parsed markdown to React elements. Safe by construction: raw HTML is always escaped text. */
export function renderMarkdown(
  source: string,
  options: { emphasizeFirstSentence?: boolean; props?: MarkdownRenderProps } = {},
): ReactNode {
  const blocks = parseMarkdown(source)
  const props = options.props ?? {}
  let emphasized = !options.emphasizeFirstSentence

  const children = blocks.map((block, index) => {
    const key = `b-${index}`
    switch (block.type) {
      case 'paragraph': {
        if (!emphasized) {
          emphasized = true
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
        return createElement('h4', { key, 'data-markdown-heading': block.level, ...props.heading }, renderInlines(block.children, props, key))
      case 'list':
        return createElement(
          block.ordered ? 'ol' : 'ul',
          { key, ...props.list },
          block.items.map((item, itemIndex) => createElement('li', { key: `${key}-i-${itemIndex}`, ...props.listItem }, renderInlines(item, props, `${key}-i-${itemIndex}`))),
        )
      case 'code':
        return createElement('pre', { key, ...props.pre }, createElement('code', { ...props.preCode }, block.text))
    }
  })

  return createElement('div', { ...props.root }, children)
}

/** Render inline markdown only (code spans, strong, emphasis, optional links) for single-line text. */
export function renderInlineMarkdown(
  source: string,
  options: { props?: MarkdownRenderProps; allowLinks?: boolean } = {},
): ReactNode {
  const nodes = parseInlines(source)
  const props = options.props ?? {}
  const allowLinks = options.allowLinks ?? true
  const walk = (items: InlineNode[], prefix: string): ReactNode[] =>
    items.map((node, index) => {
      const key = `${prefix}-${index}`
      switch (node.type) {
        case 'break':
          return createElement(Fragment, { key }, ' ')
        case 'text':
          return createElement(Fragment, { key }, node.text)
        case 'code':
          return createElement('code', { key, ...props.code }, node.text)
        case 'strong':
          return createElement('strong', { key, ...props.strong }, walk(node.children, key))
        case 'em':
          return createElement('em', { key, ...props.em }, walk(node.children, key))
        case 'link':
          return allowLinks
            ? createElement('a', { key, href: node.href, target: '_blank', rel: 'noreferrer', ...props.link }, walk(node.children, key))
            : createElement('span', { key, ...props.link }, walk(node.children, key))
      }
    })
  return createElement(Fragment, null, walk(nodes, 'in'))
}
