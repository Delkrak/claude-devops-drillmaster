// Every Drillmaster text field is markdown. This is the one parser for it, shared by the server
// (the items list's summary, plain text for logs and labels) and the viewer (which renders what it
// parses). It imports neither React nor node, so both can use it. Raw HTML is never an element:
// it stays text; a link opens only for http, https and mailto; an image shows its alt text.

export type InlineNode =
  | { type: 'text'; text: string }
  | { type: 'code'; text: string }
  | { type: 'strong'; children: InlineNode[] }
  | { type: 'em'; children: InlineNode[] }
  | { type: 'link'; href: string; children: InlineNode[] }

export type TableAlign = 'left' | 'center' | 'right' | null

export interface ListItem {
  children: InlineNode[]
  /** What is indented under the item: a nested list, or more. */
  blocks: BlockNode[]
}

export type BlockNode =
  | { type: 'paragraph'; children: InlineNode[] }
  | { type: 'heading'; level: number; children: InlineNode[] }
  | { type: 'list'; ordered: boolean; start: number; items: ListItem[] }
  | { type: 'code'; text: string }
  | { type: 'quote'; blocks: BlockNode[] }
  | { type: 'table'; align: TableAlign[]; head: InlineNode[][]; rows: InlineNode[][][] }

const SAFE_URL = /^(https?:\/\/|mailto:)[^\s]*$/i
const WORD_CHAR = /[A-Za-z0-9]/
const SENTENCE_END = /[.!?]["')]?(?=\s|$)/
const ESCAPABLE = /[\\`*_{}[\]()#+\-.!~>|]/

const LIST_ITEM = /^(\s*)([-*+]|\d+\.)\s+(.*)$/
const isListItem = (line: string) => LIST_ITEM.test(line)
const isHeadingLine = (line: string) => /^#{1,6}\s+/.test(line)
const isFenceLine = (line: string) => /^\s*```/.test(line)
const isQuoteLine = (line: string) => /^\s*>/.test(line)
const TABLE_DELIMITER = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/
const isTableStart = (line: string, next: string | undefined) => line.includes('|') && next !== undefined && next.includes('-') && TABLE_DELIMITER.test(next) && (next.includes('|') || line.includes('|'))

const isWordChar = (ch: string | undefined) => (ch ? WORD_CHAR.test(ch) : false)

/** Parse inline markdown: code spans, links, images (as their alt text), strong, emphasis. Raw HTML is kept as plain text. */
export function parseInlines(source: string): InlineNode[] {
  const nodes: InlineNode[] = []
  let i = 0

  const pushText = (text: string) => {
    if (!text) return
    const last = nodes[nodes.length - 1]
    if (last && last.type === 'text') last.text += text
    else nodes.push({ type: 'text', text })
  }
  const pushAll = (list: InlineNode[]) => list.forEach((node) => (node.type === 'text' ? pushText(node.text) : nodes.push(node)))

  while (i < source.length) {
    const ch = source[i]!

    if (ch === '\\' && i + 1 < source.length && ESCAPABLE.test(source[i + 1]!)) {
      pushText(source[i + 1]!)
      i += 2
      continue
    }

    if (ch === '`') {
      const end = source.indexOf('`', i + 1)
      if (end !== -1) {
        nodes.push({ type: 'code', text: source.slice(i + 1, end) })
        i = end + 1
        continue
      }
    }

    // Image: ![alt](url) shows its alt text only.
    if (ch === '!' && source[i + 1] === '[') {
      const link = linkAt(source, i + 1)
      if (link) {
        pushText(inlinesToPlainText(parseInlines(link.label)))
        i = link.end
        continue
      }
    }

    // Link: [label](url). An unsafe url shows the label only.
    if (ch === '[') {
      const link = linkAt(source, i)
      if (link) {
        const children = parseInlines(link.label)
        if (SAFE_URL.test(link.url)) nodes.push({ type: 'link', href: link.url, children })
        else pushAll(children)
        i = link.end
        continue
      }
    }

    if ((ch === '*' && source[i + 1] === '*') || (ch === '_' && source[i + 1] === '_' && !isWordChar(source[i - 1]))) {
      const delim = ch + ch
      const end = findClosingDelimiter(source, i + 2, delim, ch === '_')
      if (end !== -1) {
        nodes.push({ type: 'strong', children: parseInlines(source.slice(i + 2, end)) })
        i = end + 2
        continue
      }
    }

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

/** A [label](url) starting at open: its label, its url (trimmed) and where it ends. Parentheses in the url nest. */
function linkAt(source: string, open: number): { label: string; url: string; end: number } | null {
  const closeBracket = findClosingBracket(source, open)
  if (closeBracket === -1 || source[closeBracket + 1] !== '(') return null
  let depth = 0
  for (let j = closeBracket + 1; j < source.length; j++) {
    if (source[j] === '(') depth += 1
    else if (source[j] === ')') {
      depth -= 1
      if (depth === 0) return { label: source.slice(open + 1, closeBracket), url: source.slice(closeBracket + 2, j).trim(), end: j + 1 }
    }
  }
  return null
}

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

const indentOf = (line: string) => line.length - line.trimStart().length

/** The cells of a table row: split at pipes outside code spans and not escaped. */
function tableCells(line: string): string[] {
  let body = line.trim()
  if (body.startsWith('|')) body = body.slice(1)
  if (body.endsWith('|') && !body.endsWith('\\|')) body = body.slice(0, -1)
  const cells: string[] = []
  let cell = ''
  let inCode = false
  for (let i = 0; i < body.length; i++) {
    const ch = body[i]!
    if (ch === '\\' && body[i + 1] === '|') {
      cell += '\\|'
      i += 1
      continue
    }
    if (ch === '`') inCode = !inCode
    if (ch === '|' && !inCode) {
      cells.push(cell.trim())
      cell = ''
      continue
    }
    cell += ch
  }
  cells.push(cell.trim())
  return cells
}

const alignOf = (cell: string): TableAlign => {
  const left = cell.startsWith(':')
  const right = cell.endsWith(':')
  return left && right ? 'center' : left ? 'left' : right ? 'right' : null
}

/** Parse markdown into blocks: paragraphs, headings, lists (nested), quotes, tables and fenced code blocks. */
export function parseMarkdown(source: string): BlockNode[] {
  return parseLines(source.replace(/\r\n?/g, '\n').split('\n'))
}

function parseLines(lines: readonly string[]): BlockNode[] {
  const blocks: BlockNode[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]!
    if (!line.trim()) {
      i += 1
      continue
    }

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

    if (isHeadingLine(line)) {
      const match = /^(#{1,6})\s+(.*)$/.exec(line)!
      blocks.push({ type: 'heading', level: match[1]!.length, children: parseInlines(match[2]!.trim()) })
      i += 1
      continue
    }

    if (isQuoteLine(line)) {
      const inner: string[] = []
      while (i < lines.length && isQuoteLine(lines[i]!)) {
        inner.push(lines[i]!.replace(/^\s*>\s?/, ''))
        i += 1
      }
      blocks.push({ type: 'quote', blocks: parseLines(inner) })
      continue
    }

    if (isTableStart(line, lines[i + 1])) {
      const head = tableCells(line)
      const align = tableCells(lines[i + 1]!).map(alignOf)
      const width = head.length
      i += 2
      const rows: InlineNode[][][] = []
      while (i < lines.length && lines[i]!.trim() && !startsOtherBlock(lines, i)) {
        const cells = tableCells(lines[i]!)
        rows.push(Array.from({ length: width }, (_, index) => parseInlines(cells[index] ?? '')))
        i += 1
      }
      blocks.push({ type: 'table', align: Array.from({ length: width }, (_, index) => align[index] ?? null), head: head.map(parseInlines), rows })
      continue
    }

    if (isListItem(line)) {
      const first = LIST_ITEM.exec(line)!
      const ordered = first[2] !== '-' && first[2] !== '*' && first[2] !== '+'
      const baseIndent = first[1]!.length
      const items: ListItem[] = []
      while (i < lines.length) {
        const match = LIST_ITEM.exec(lines[i]!)
        if (!match || match[1]!.length !== baseIndent || (match[2] !== '-' && match[2] !== '*' && match[2] !== '+') !== ordered) break
        const text = [match[3]!.trim()]
        i += 1
        // Lines indented under the item: its text goes on, until a nested block starts.
        const under: string[] = []
        while (i < lines.length && lines[i]!.trim() && indentOf(lines[i]!) > baseIndent) {
          if (!under.length && !isListItem(lines[i]!) && !isFenceLine(lines[i]!) && !isQuoteLine(lines[i]!)) text.push(lines[i]!.trim())
          else under.push(lines[i]!)
          i += 1
        }
        const minIndent = under.length ? Math.min(...under.map(indentOf)) : 0
        items.push({ children: parseInlines(text.join(' ')), blocks: parseLines(under.map((underLine) => underLine.slice(minIndent))) })
      }
      const start = ordered ? Number.parseInt(first[2]!, 10) : 1
      blocks.push({ type: 'list', ordered, start, items })
      continue
    }

    const parts: string[] = []
    while (i < lines.length) {
      if (!lines[i]!.trim() || (parts.length && startsOtherBlock(lines, i))) break
      parts.push(lines[i]!.trim())
      i += 1
    }
    blocks.push({ type: 'paragraph', children: parseInlines(parts.join(' ')) })
  }

  return blocks
}

function startsOtherBlock(lines: readonly string[], i: number) {
  const line = lines[i]!
  return isFenceLine(line) || isHeadingLine(line) || isListItem(line) || isQuoteLine(line) || isTableStart(line, lines[i + 1])
}

/** Flatten inline nodes to plain text with all markdown syntax removed. */
export function inlinesToPlainText(nodes: readonly InlineNode[]): string {
  return nodes.map((node) => (node.type === 'text' || node.type === 'code' ? node.text : inlinesToPlainText(node.children))).join('')
}

const SPACE: InlineNode = { type: 'text', text: ' ' }
const joinInlines = (parts: readonly InlineNode[][]) => parts.filter((part) => part.length).flatMap((part, index) => (index ? [SPACE, ...part] : part))

/** Every block of a field on one line: what a tip shows. */
function blocksInline(blocks: readonly BlockNode[]): InlineNode[] {
  return joinInlines(
    blocks.map((block): InlineNode[] => {
      switch (block.type) {
        case 'paragraph':
        case 'heading':
          return block.children
        case 'code':
          return [{ type: 'code', text: block.text.split('\n').map((line) => line.trim()).filter(Boolean).join(' ') }]
        case 'quote':
          return blocksInline(block.blocks)
        case 'list':
          return joinInlines(block.items.map((item) => joinInlines([item.children, blocksInline(item.blocks)])))
        case 'table':
          return joinInlines([...block.head, ...block.rows.flat()])
      }
    }),
  )
}

/** The first block of a field, on one line: a list shows its first item, a quote its first block, a table its header, a code block its first line. */
function firstBlockInline(blocks: readonly BlockNode[]): InlineNode[] {
  const block = blocks[0]
  if (!block) return []
  switch (block.type) {
    case 'paragraph':
    case 'heading':
      return block.children
    case 'code':
      return [{ type: 'code', text: block.text.split('\n').find((line) => line.trim())?.trim() ?? '' }]
    case 'quote':
      return firstBlockInline(block.blocks)
    case 'list':
      return block.items[0]?.children ?? []
    case 'table':
      return joinInlines(block.head)
  }
}

/** A field as one line of inline markdown: by default its first sentence, with `whole` every block run together. */
export function inlineOf(source: string, whole = false): InlineNode[] {
  const blocks = parseMarkdown(source)
  return whole ? blocksInline(blocks) : splitFirstSentenceInlines(firstBlockInline(blocks))[0]
}

/** A field as plain text on one line, every mark taken off: for SVG labels, native tooltips and aria-labels. */
export const plainText = (source: string) => inlinesToPlainText(inlineOf(source, true)).replace(/\s+/g, ' ').trim()

/** The first sentence of a field as plain text, with markdown marks removed. */
export const firstSentencePlain = (source: string) => inlinesToPlainText(inlineOf(source)).trim()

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
        if (childFirst.length) intoFirst.push(withChildren(node, childFirst))
        if (childRest.length) intoRest.push(withChildren(node, childRest))
      }
    }
  }

  walk(nodes, first, rest)
  return [first, rest]
}

const withChildren = (node: Extract<InlineNode, { children: InlineNode[] }>, children: InlineNode[]): InlineNode =>
  node.type === 'link' ? { type: 'link', href: node.href, children } : { type: node.type, children }

const escapeText = (text: string) => text.replace(/[\\`*_[\]]/g, (ch) => `\\${ch}`)

/** Write inline nodes back as markdown, escaping text that would read as a mark or start a block. */
export function inlinesToMarkdown(nodes: readonly InlineNode[]): string {
  const written = nodes
    .map((node) => {
      switch (node.type) {
        case 'text':
          return escapeText(node.text)
        case 'code':
          return `\`${node.text}\``
        case 'strong':
          return `**${inlinesToMarkdown(node.children)}**`
        case 'em':
          return `*${inlinesToMarkdown(node.children)}*`
        case 'link':
          return `[${inlinesToMarkdown(node.children)}](${node.href})`
      }
    })
    .join('')
  // A line that starts like a heading, a list item, a quote or a table row would read as a block.
  return written.replace(/^(\s*)([#>|+-])/, '$1\\$2').replace(/^(\s*\d+)\.(\s)/, '$1\\.$2')
}

const visibleLength = (nodes: readonly InlineNode[]) => inlinesToPlainText(nodes).length

/** Cut inline nodes to at most `max` visible characters at a word break; a mark that crosses the limit is dropped whole. */
function cutInlines(nodes: readonly InlineNode[], max: number): InlineNode[] {
  const kept: InlineNode[] = []
  let used = 0
  for (const node of nodes) {
    const length = visibleLength([node])
    if (used + length <= max) {
      kept.push(node)
      used += length
      continue
    }
    if (node.type === 'text') {
      const room = node.text.slice(0, max - used + 1)
      const lastBreak = room.lastIndexOf(' ')
      if (lastBreak > 0) kept.push({ type: 'text', text: node.text.slice(0, lastBreak) })
    }
    break
  }
  const last = kept[kept.length - 1]
  if (last?.type === 'text') {
    last.text = last.text.trimEnd()
    if (!last.text) kept.pop()
  }
  return kept
}

const SUMMARY_LENGTH = 90

/**
 * A field's one-line summary, as inline markdown: the first sentence of its first block, without
 * a leading label ("Bug: ") or the final full stop, at most `max` visible characters, cut at a word
 * break with an ellipsis, never inside a mark.
 */
export function summaryOf(source: string, max = SUMMARY_LENGTH): string {
  const nodes = inlineOf(source).map((node) => (node.type === 'text' ? { ...node } : node))
  const first = nodes[0]
  if (first?.type === 'text') {
    first.text = first.text.replace(/^\s*\w+:\s*/, '')
    if (!first.text) nodes.shift()
  }
  const last = nodes[nodes.length - 1]
  if (last?.type === 'text') {
    last.text = last.text.replace(/\.\s*$/, '')
    if (!last.text) nodes.pop()
  }
  if (visibleLength(nodes) <= max) return inlinesToMarkdown(nodes)
  const cut = cutInlines(nodes, max - 1)
  if (cut.length) return `${inlinesToMarkdown(cut)}…`
  const plain = inlinesToPlainText(nodes)
  const room = plain.slice(0, max)
  const lastBreak = room.lastIndexOf(' ')
  return `${escapeText((lastBreak > 0 ? room.slice(0, lastBreak) : plain.slice(0, max - 1)).trimEnd())}…`
}
