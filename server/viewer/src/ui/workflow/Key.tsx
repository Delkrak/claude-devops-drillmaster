import * as stylex from '@stylexjs/stylex'
import type { ReactNode } from 'react'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import type { MeasureTone } from './marks'

const INLINE_KEY = '@media (max-width: 1480px)'

const styles = stylex.create({
  key: {
    position: { default: 'fixed', [INLINE_KEY]: 'static' },
    right: { default: space.xl, [INLINE_KEY]: 'auto' },
    bottom: { default: space.lg, [INLINE_KEY]: 'auto' },
    marginBottom: { default: 0, [INLINE_KEY]: space.lg },
    zIndex: 4,
    display: 'flex',
    flexDirection: { default: 'column', [INLINE_KEY]: 'row' },
    flexWrap: { default: 'nowrap', [INLINE_KEY]: 'wrap' },
    columnGap: { default: space.sm, [INLINE_KEY]: space.lg },
    rowGap: '7px',
    paddingBlock: space.md,
    paddingInline: space.lg,
    borderRadius: shape.radiusLg,
    backgroundColor: colors.keyGround,
    boxShadow: shape.shadow,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    color: colors.dim,
    fontFamily: font.sans,
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
  },
  keyStickyBottom: {
    position: 'sticky',
    right: 'auto',
    bottom: space.md,
    marginBottom: 0,
    marginInline: 'auto',
    justifySelf: 'center',
    width: 'fit-content',
    maxWidth: '100%',
    zIndex: 7,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: space.lg,
    rowGap: '6px',
    paddingBlock: '8px',
    paddingInline: space.lg,
    boxShadow: '0 6px 22px rgb(24 23 21 / 0.12)',
    borderColor: colors.panelRule,
    backdropFilter: 'blur(8px)',
  },
  entry: { display: 'flex', alignItems: 'center', gap: space.sm },
  sand: { color: colors.sand },
  orange: { color: colors.orange },
  rose: { color: colors.rose },
  violet: { color: colors.violet },
  sky: { color: colors.sky },
  lineFill: { fill: colors.line },
  lineStroke: { fill: 'none', stroke: colors.line, strokeWidth: '1.6px' },
  sandStroke: { fill: 'none', stroke: colors.sand, strokeWidth: '1.8px' },
  orangeStroke: { fill: 'none', stroke: colors.orange, strokeWidth: '2px' },
  roseStroke: { fill: 'none', stroke: colors.rose, strokeWidth: '2px' },
  violetStroke: { fill: 'none', stroke: colors.violet, strokeWidth: '2px' },
  skyStroke: { fill: 'none', stroke: colors.sky, strokeWidth: '2px' },
  pillText: { fontFamily: font.sans, fontSize: '9px', fontWeight: font.weightHeavy, fill: 'currentColor' },
  dimFill: { fill: colors.dim },
  dimHollow: { fill: colors.surface, stroke: colors.dim, strokeWidth: '1.8px' },
  lineTrack: { stroke: colors.line, strokeWidth: '2.2px' },
  dimDotted: { stroke: colors.dim, strokeWidth: '2px', strokeDasharray: '2 4' },
  glyph: { fontFamily: font.sans, fontSize: font.sizeSm, fontWeight: font.weightHeavy, fill: colors.line },
  sandGlyph: { fill: colors.sand },
  faded: { opacity: 0.28 },
  notReachedLine: { stroke: colors.notReached, strokeWidth: '3px' },
})

type KeyTone = 'sand' | MeasureTone

function KeyEntry({
  swatch,
  word,
  tone,
  tip,
  swatchWidth = 18,
  symbol,
}: {
  swatch: ReactNode
  word: string
  tone?: KeyTone
  tip?: string
  swatchWidth?: number
  symbol?: KeyMark
}) {
  return (
    <span data-tip={tip} data-key-symbol={symbol} {...stylex.props(styles.entry, tone && styles[tone])}>
      <svg width={swatchWidth} height="18" viewBox={`0 0 ${swatchWidth} 18`} aria-hidden>
        {swatch}
      </svg>
      {word}
    </span>
  )
}

export type KeyMark = 'always' | 'if' | 'approve' | 'review' | 'passed' | 'sentBack' | 'skipped' | 'ahead' | 'workItem' | 'waiting' | 'here' | 'delivered' | 'afterDelivery'

const KEY_ENTRIES: Record<KeyMark, { swatch: ReactNode; word: string; tone?: KeyTone }> = {
  always: { swatch: <rect x="4" y="4" width="10" height="10" rx="2.5" {...stylex.props(styles.lineFill)} />, word: 'always' },
  if: { swatch: <rect x="4" y="4" width="10" height="10" rx="2.5" {...stylex.props(styles.lineStroke)} />, word: 'if' },
  approve: { swatch: <path d="M9 2 L16 9 L9 16 L2 9 Z" {...stylex.props(styles.sandStroke)} />, word: 'Owner approves', tone: 'sand' },
  review: {
    swatch: (
      <>
        <circle cx="9" cy="9" r="7" {...stylex.props(styles.lineStroke)} />
        <rect x="6" y="6" width="6" height="6" rx="1" {...stylex.props(styles.lineFill)} />
      </>
    ),
    word: 'Drillmaster reviews',
  },
  passed: { swatch: <text x="9" y="14" textAnchor="middle" {...stylex.props(styles.glyph)}>✓</text>, word: 'Drillmaster passed' },
  sentBack: { swatch: <text x="9" y="14" textAnchor="middle" {...stylex.props(styles.glyph, styles.sandGlyph)}>↩</text>, word: 'Drillmaster sent back', tone: 'sand' },
  skipped: { swatch: <rect x="4" y="4" width="10" height="10" rx="2.5" {...stylex.props(styles.lineFill, styles.faded)} />, word: 'skipped' },
  ahead: { swatch: <path d="M9 1 V17" {...stylex.props(styles.notReachedLine)} />, word: 'not reached yet' },
  workItem: { swatch: <circle cx="9" cy="9" r="4.5" {...stylex.props(styles.lineFill)} />, word: 'work item' },
  waiting: {
    swatch: (
      <>
        <path d="M9 1 V17" {...stylex.props(styles.lineTrack)} />
        <circle cx="9" cy="9" r="4.2" {...stylex.props(styles.dimHollow)} />
      </>
    ),
    word: 'waiting to start',
  },
  here: { swatch: <circle cx="9" cy="9" r="4.5" {...stylex.props(styles.lineFill)} />, word: 'where it is now' },
  delivered: { swatch: <rect x="3" y="8" width="12" height="3" rx="1.5" {...stylex.props(styles.dimFill)} />, word: 'delivered' },
  afterDelivery: { swatch: <path d="M9 1 V17" {...stylex.props(styles.dimDotted)} />, word: 'after delivery' },
}

const PILL_STROKES: Record<MeasureTone, stylex.StyleXStyles> = { orange: styles.orangeStroke, rose: styles.roseStroke, violet: styles.violetStroke, sky: styles.skyStroke }
const KEY_PILL_WIDTH = 30

const WORKFLOW_MARKS: KeyMark[] = ['always', 'if', 'approve', 'review', 'passed', 'sentBack', 'workItem', 'delivered', 'afterDelivery']
/** The measures' rings come after the marks of the work and before delivery. */
const MARKS_BEFORE_MEASURES = new Set<KeyMark>(['always', 'if', 'approve', 'review', 'passed', 'sentBack', 'skipped', 'ahead', 'workItem', 'waiting', 'here'])

export interface KeyMeasure {
  name: string
  short: string
  definition: string
  tone: MeasureTone
}

export function Key({
  marks = WORKFLOW_MARKS,
  measures = [],
  placement = 'dock',
  testId = 'key',
}: {
  marks?: readonly KeyMark[]
  measures?: readonly KeyMeasure[]
  placement?: 'dock' | 'sticky-bottom'
  testId?: string
}) {
  const shownMarks = (Object.keys(KEY_ENTRIES) as KeyMark[]).filter((mark) => marks.includes(mark))
  const entryOf = (mark: KeyMark) => <KeyEntry key={mark} symbol={mark} {...KEY_ENTRIES[mark]} />
  return (
    <aside aria-label="key" data-testid={testId} {...stylex.props(styles.key, placement === 'sticky-bottom' && styles.keyStickyBottom)}>
      {shownMarks.filter((mark) => MARKS_BEFORE_MEASURES.has(mark)).map(entryOf)}
      {measures.map((measure) => (
        <KeyEntry
          key={`measure-${measure.name}`}
          swatchWidth={KEY_PILL_WIDTH}
          swatch={
            <>
              <rect x="1" y="2" width={KEY_PILL_WIDTH - 2} height="14" rx="7" {...stylex.props(PILL_STROKES[measure.tone])} />
              <text x={KEY_PILL_WIDTH / 2} y="12.5" textAnchor="middle" {...stylex.props(styles.pillText)}>
                {measure.short}
              </text>
            </>
          }
          word={measure.name}
          tone={measure.tone}
          tip={`${measure.name}: ${measure.definition}`}
        />
      ))}
      {shownMarks.filter((mark) => !MARKS_BEFORE_MEASURES.has(mark)).map(entryOf)}
    </aside>
  )
}
