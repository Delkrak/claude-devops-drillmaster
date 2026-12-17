// Crisp word-level inline diff for staged workflow changes (instructions, policy rules, measure
// definitions, and verification notes). Uses high-contrast green additions and red deletions,
// merges tiny connector islands so edits read as clean phrases, and falls back to clear
// removed/added blocks when a passage is rewritten almost from scratch.

import * as stylex from '@stylexjs/stylex'
import { Fragment } from 'react'
import { colors, font, shape, space } from '../styles/tokens.stylex'
import { Markdown } from './Markdown'

const styles = stylex.create({
  prose: {
    margin: 0,
    fontFamily: font.sans,
    fontSize: font.sizeMd,
    fontWeight: font.weightMedium,
    lineHeight: 1.65,
    color: colors.line,
    maxWidth: '65ch',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  },
  proseFullWidth: {
    maxWidth: 'none',
  },
  proseCompact: {
    fontSize: font.sizeXs,
    lineHeight: 1.5,
  },
  del: {
    backgroundColor: colors.diffRemovedBg,
    color: colors.diffRemovedInk,
    textDecoration: 'line-through',
    textDecorationColor: colors.diffRemoved,
    textDecorationThickness: '1.5px',
    borderRadius: '3px',
    paddingInline: '3px',
    paddingBlock: '1px',
    boxDecorationBreak: 'clone',
  },
  ins: {
    backgroundColor: colors.diffAddedBg,
    color: colors.diffAddedInk,
    fontWeight: font.weightBold,
    textDecoration: 'none',
    borderRadius: '3px',
    paddingInline: '3px',
    paddingBlock: '1px',
    boxDecorationBreak: 'clone',
  },
  rewriteStack: {
    display: 'grid',
    rowGap: space.sm,
    maxWidth: '65ch',
  },
  rewriteStackFull: {
    maxWidth: 'none',
  },
  rewriteBlock: {
    display: 'grid',
    gridTemplateColumns: '16px minmax(0, 1fr)',
    columnGap: space.sm,
    alignItems: 'baseline',
    paddingBlock: space.sm,
    paddingInline: space.md,
    borderRadius: shape.radiusSm,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    fontFamily: font.sans,
    fontSize: font.sizeMd,
    lineHeight: 1.55,
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  },
  rewriteRemoved: {
    backgroundColor: colors.diffRemovedTint,
    borderColor: colors.diffRemovedBorder,
    borderLeftWidth: '3px',
    borderLeftColor: colors.diffRemoved,
    color: colors.diffRemovedInk,
  },
  rewriteAdded: {
    backgroundColor: colors.diffAddedTint,
    borderColor: colors.diffAddedBorder,
    borderLeftWidth: '3px',
    borderLeftColor: colors.diffAdded,
    color: colors.diffAddedInk,
    fontWeight: font.weightMedium,
  },
  sign: {
    fontFamily: font.mono,
    fontWeight: font.weightHeavy,
    userSelect: 'none',
  },
  signRemoved: {
    color: colors.diffRemoved,
  },
  signAdded: {
    color: colors.diffAdded,
  },
  rewriteBody: {
    minWidth: 0,
  },
  struckBody: {
    textDecoration: 'line-through',
    textDecorationColor: colors.diffRemoved,
    color: colors.diffRemovedInk,
  },
})

export interface DiffChunk {
  kind: 'eq' | 'del' | 'ins'
  text: string
}

/** Split into words, newlines, and whitespace so punctuation and line breaks stay intact. */
function tokenize(text: string): string[] {
  return text.match(/\n+|[ \t]+|[^\s]+/g) ?? []
}

function lcsDiff(oldTokens: string[], newTokens: string[]): DiffChunk[] {
  const m = oldTokens.length
  const n = newTokens.length
  // Trim common prefix & suffix for speed and clean boundaries.
  let start = 0
  while (start < m && start < n && oldTokens[start] === newTokens[start]) start++
  let endOld = m - 1
  let endNew = n - 1
  while (endOld >= start && endNew >= start && oldTokens[endOld] === newTokens[endNew]) {
    endOld--
    endNew--
  }

  const a = oldTokens.slice(start, endOld + 1)
  const b = newTokens.slice(start, endNew + 1)
  const am = a.length
  const bn = b.length

  const raw: DiffChunk[] = []
  if (start > 0) raw.push({ kind: 'eq', text: oldTokens.slice(0, start).join('') })

  if (am === 0 && bn > 0) {
    raw.push({ kind: 'ins', text: b.join('') })
  } else if (bn === 0 && am > 0) {
    raw.push({ kind: 'del', text: a.join('') })
  } else if (am > 0 && bn > 0) {
    // Cap DP table size on very long passages to guarantee instant rendering.
    if (am * bn > 160_000) {
      raw.push({ kind: 'del', text: a.join('') })
      raw.push({ kind: 'ins', text: b.join('') })
    } else {
      const cols = bn + 1
      const dp = new Uint32Array((am + 1) * cols)
      for (let i = am - 1; i >= 0; i--) {
        const ai = a[i]!
        for (let j = bn - 1; j >= 0; j--) {
          if (ai === b[j]) dp[i * cols + j] = dp[(i + 1) * cols + (j + 1)]! + 1
          else dp[i * cols + j] = Math.max(dp[(i + 1) * cols + j]!, dp[i * cols + (j + 1)]!)
        }
      }
      let i = 0
      let j = 0
      while (i < am && j < bn) {
        if (a[i] === b[j]) {
          raw.push({ kind: 'eq', text: a[i]! })
          i++
          j++
        } else if (dp[(i + 1) * cols + j]! >= dp[i * cols + (j + 1)]!) {
          raw.push({ kind: 'del', text: a[i]! })
          i++
        } else {
          raw.push({ kind: 'ins', text: b[j]! })
          j++
        }
      }
      while (i < am) raw.push({ kind: 'del', text: a[i++]! })
      while (j < bn) raw.push({ kind: 'ins', text: b[j++]! })
    }
  }

  if (endOld < m - 1) raw.push({ kind: 'eq', text: oldTokens.slice(endOld + 1).join('') })
  return coalesce(raw)
}

/** Merge adjacent chunks of the same kind, and put del before ins inside each changed run. */
function coalesce(chunks: DiffChunk[]): DiffChunk[] {
  const merged: DiffChunk[] = []
  for (const chunk of chunks) {
    if (!chunk.text) continue
    const prev = merged[merged.length - 1]
    if (prev && prev.kind === chunk.kind) {
      prev.text += chunk.text
    } else {
      merged.push({ ...chunk })
    }
  }
  // Normalize adjacent del/ins clusters so deletions consistently appear before insertions.
  const ordered: DiffChunk[] = []
  let idx = 0
  while (idx < merged.length) {
    if (merged[idx]!.kind === 'eq') {
      ordered.push(merged[idx]!)
      idx++
      continue
    }
    let del = ''
    let ins = ''
    while (idx < merged.length && merged[idx]!.kind !== 'eq') {
      if (merged[idx]!.kind === 'del') del += merged[idx]!.text
      else ins += merged[idx]!.text
      idx++
    }
    if (del) ordered.push({ kind: 'del', text: del })
    if (ins) ordered.push({ kind: 'ins', text: ins })
  }
  return ordered
}

/**
 * Absorb tiny 1-word or whitespace-only "equal" islands trapped between two edits so prose diffs
 * read as coherent phrases rather than fragmented single words (e.g. "a" / "the" / "of").
 */
function smoothIslands(chunks: DiffChunk[]): DiffChunk[] {
  let current = coalesce(chunks)
  let changed = true
  while (changed) {
    changed = false
    const next: DiffChunk[] = []
    for (let i = 0; i < current.length; i++) {
      const item = current[i]!
      const prev = i > 0 ? current[i - 1] : null
      const after = i + 1 < current.length ? current[i + 1] : null
      if (item.kind === 'eq' && prev && after && prev.kind !== 'eq' && after.kind !== 'eq' && !item.text.includes('\n')) {
        const words = item.text.trim().split(/\s+/).filter(Boolean)
        if (words.length <= 1 && item.text.trim().length <= 5) {
          next.push({ kind: 'del', text: item.text }, { kind: 'ins', text: item.text })
          changed = true
          continue
        }
      }
      next.push(item)
    }
    current = coalesce(next)
  }
  return current
}

/** Compute clean diff chunks and whether the change is a local edit vs a near-complete rewrite. */
export function computeTextDiff(before: string, after: string): { chunks: DiffChunk[]; isRewrite: boolean } {
  const chunks = smoothIslands(lcsDiff(tokenize(before), tokenize(after)))
  const eqChars = chunks.filter((c) => c.kind === 'eq').reduce((sum, c) => sum + c.text.trim().length, 0)
  const totalChars = Math.max(before.trim().length, after.trim().length, 1)
  const isRewrite = totalChars >= 40 && eqChars / totalChars < 0.25
  return { chunks, isRewrite }
}

/**
 * High-contrast inline word diff between `before` and `after`.
 * - For edits that keep structure/context: renders exact deleted words (red) and added words (green) inline.
 * - For near-total rewrites (<25% shared text): renders a crisp red `−` block above a crisp green `+` block.
 */
export function TextDiff({
  before,
  after,
  fullWidth = false,
  compact = false,
  forceInline = false,
  testId = 'text-diff',
}: {
  before: string
  after: string
  fullWidth?: boolean
  compact?: boolean
  forceInline?: boolean
  testId?: string
}) {
  const { chunks, isRewrite } = computeTextDiff(before, after)

  if (isRewrite && !forceInline && !compact) {
    return (
      <div {...stylex.props(styles.rewriteStack, fullWidth && styles.rewriteStackFull)} data-testid={testId}>
        <div {...stylex.props(styles.rewriteBlock, styles.rewriteRemoved)} data-diff="del">
          <span {...stylex.props(styles.sign, styles.signRemoved)} aria-hidden>
            −
          </span>
          <div {...stylex.props(styles.rewriteBody, styles.struckBody)}>
            <Markdown text={before} fullWidth={fullWidth} />
          </div>
        </div>
        <div {...stylex.props(styles.rewriteBlock, styles.rewriteAdded)} data-diff="ins">
          <span {...stylex.props(styles.sign, styles.signAdded)} aria-hidden>
            +
          </span>
          <div {...stylex.props(styles.rewriteBody)}>
            <Markdown text={after} fullWidth={fullWidth} />
          </div>
        </div>
      </div>
    )
  }

  return (
    <p {...stylex.props(styles.prose, fullWidth && styles.proseFullWidth, compact && styles.proseCompact)} data-testid={testId}>
      {chunks.map((chunk, idx) => {
        if (chunk.kind === 'eq') return <Fragment key={idx}>{chunk.text}</Fragment>
        // Keep leading/trailing spaces outside highlight pills so highlights sit neatly on words.
        const match = chunk.text.match(/^(\s*)([\s\S]*?)(\s*)$/)
        const lead = match?.[1] ?? ''
        const core = match?.[2] ?? chunk.text
        const trail = match?.[3] ?? ''
        if (!core) return <Fragment key={idx}>{chunk.text}</Fragment>
        return (
          <Fragment key={idx}>
            {lead}
            {chunk.kind === 'del' ? (
              <del {...stylex.props(styles.del)} data-diff="del">
                {core}
              </del>
            ) : (
              <ins {...stylex.props(styles.ins)} data-diff="ins">
                {core}
              </ins>
            )}
            {trail}
          </Fragment>
        )
      })}
    </p>
  )
}
