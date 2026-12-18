import * as stylex from '@stylexjs/stylex'
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import type { AfterStep, RemovedStage, StepProcess } from '../../types'
import { HighlightText } from '../../ui/HighlightText'
import { ConditionTags, LabelTag, tokenizeConditionString } from '../../ui/LabelTag'
import { firstSentencePlain, InlineMarkdown, Markdown } from '../../ui/Markdown'
import { TextDiff } from '../../ui/TextDiff'
import { hashCondition, hashLabel, readsLabelsTip } from '../labelWords'

// One stage as an archival timetable card: a filled stone band on top (its number, name, purpose,
// and "open all steps"), then its steps along a continuous vertical train track down the left
// margin. Conditional and alternative steps branch smoothly onto a parallel siding rail at their
// own y-level and merge back cleanly below, while opened steps keep the track running beside their
// markdown prose and hanging clause numbers.

const TOP_BAR = '@media (max-width: 960px)'
const anchored = `calc(${shape.headerHeight} + 16px)`
const hairline = { borderTopWidth: shape.borderWidth, borderTopStyle: 'solid', borderTopColor: colors.rule } as const

const RAIL_WIDTH = 72
const CENTER_X = 36
const LEFT_X = 22
const RIGHT_X = 50
const WIDE_LEFT_X = 18
const WIDE_RIGHT_X = 54
const STOP_Y = 22
const FORK_STOP_Y = 30

const styles = stylex.create({
  stage: {
    fontFamily: font.sans,
    color: colors.line,
    scrollMarginTop: anchored,
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusLg,
    boxShadow: shape.shadow,
  },
  stageTop: {
    display: 'grid',
    gridTemplateColumns: `${RAIL_WIDTH}px minmax(0, 1fr) auto`,
    columnGap: 0,
    alignItems: 'start',
    paddingBlock: space.lg,
    paddingLeft: 0,
    paddingRight: space.xl,
    backgroundColor: colors.surfaceBand,
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.rule,
    borderTopLeftRadius: shape.radiusLg,
    borderTopRightRadius: shape.radiusLg,
  },
  stageTopNew: {
    backgroundColor: colors.diffAddedTint,
  },
  stageTopChanged: {
    backgroundColor: colors.diffChangedTint,
  },
  stageTopRemoved: {
    backgroundColor: colors.diffRemovedTint,
  },
  stageWasList: {
    display: 'grid',
    rowGap: '3px',
    marginTop: space.xs,
    paddingLeft: space.md,
    borderLeftWidth: '2px',
    borderLeftStyle: 'dashed',
    borderLeftColor: colors.panelRule,
  },
  stageWasLine: {
    margin: 0,
    fontSize: font.sizeXs,
    color: colors.dim,
    lineHeight: 1.4,
  },
  stageWasTag: {
    fontWeight: font.weightHeavy,
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
    marginRight: space.xs,
  },
  stageNumber: {
    fontSize: '34px',
    fontWeight: font.weightHeavy,
    lineHeight: 1,
    color: colors.dim,
    fontVariantNumeric: 'tabular-nums',
    textAlign: 'center',
  },
  stageText: {
    display: 'grid',
    rowGap: '4px',
    minWidth: 0,
    paddingLeft: space.sm,
    paddingRight: space.lg,
  },
  stageHead: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    gap: space.sm,
    margin: 0,
  },
  stageName: {
    fontSize: '22px',
    fontWeight: font.weightHeavy,
    lineHeight: 1.2,
    color: colors.line,
  },
  stagePurpose: {
    margin: 0,
    color: colors.line,
    fontSize: font.sizeMd,
    lineHeight: 1.45,
  },
  stageWhen: {
    color: colors.dim,
  },
  toggleAll: {
    fontFamily: font.sans,
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    color: { default: colors.dim, ':hover': colors.line },
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.panelRule, ':hover': colors.dim },
    borderRadius: '15px',
    paddingBlock: space.xs,
    paddingInline: space.md,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '2px',
  },
  steps: {
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  step: {
    scrollMarginTop: anchored,
    display: 'grid',
    gridTemplateColumns: `${RAIL_WIDTH}px minmax(0, 1fr)`,
  },
  stepContentDivider: {
    borderTopWidth: '2px',
    borderTopStyle: 'solid',
    borderTopColor: colors.panelRule,
  },
  trackLeaderSvg: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: `${RAIL_WIDTH}px`,
    height: '44px',
    pointerEvents: 'none',
    overflow: 'visible',
  },
  trackLeader: {
    stroke: colors.notReached,
    strokeWidth: '1.2px',
    strokeDasharray: '2 3',
  },
  trackCell: {
    position: 'relative',
    width: `${RAIL_WIDTH}px`,
    minHeight: '78px',
    flexShrink: 0,
  },
  trackCellCompactMain: {
    minHeight: '48px',
  },
  trackCellCompactAltFirst: {
    minHeight: '52px',
  },
  trackCellCompactAltLast: {
    minHeight: '62px',
  },
  trackCellCompactSiding: {
    minHeight: '68px',
  },
  trackTopSvg: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: `${RAIL_WIDTH}px`,
    height: '40px',
    pointerEvents: 'none',
    overflow: 'visible',
  },
  trackBottomSvg: {
    position: 'absolute',
    left: 0,
    width: `${RAIL_WIDTH}px`,
    height: '28px',
    pointerEvents: 'none',
    overflow: 'visible',
  },
  railSegment: {
    position: 'absolute',
    width: '2.5px',
    transform: 'translateX(-50%)',
    pointerEvents: 'none',
  },
  railLit: { backgroundColor: colors.line },
  railMuted: { backgroundColor: colors.notReached },
  railDashed: {
    width: 0,
    borderLeftWidth: '2px',
    borderLeftStyle: 'dashed',
    borderLeftColor: colors.notReached,
  },
  stopAnchor: {
    position: 'absolute',
    transform: 'translate(-50%, -50%)',
    zIndex: 2,
    display: 'inline-flex',
  },
  trackLine: { fill: 'none', stroke: colors.line, strokeWidth: '2.5px', strokeLinecap: 'round' },
  trackLineMuted: { fill: 'none', stroke: colors.notReached, strokeWidth: '2px', strokeLinecap: 'round' },
  stepContent: {
    minWidth: 0,
  },
  stepHeadButton: {
    display: 'grid',
    rowGap: '3px',
    paddingBlock: space.md,
    paddingLeft: space.sm,
    paddingRight: space.xl,
    cursor: 'pointer',
    backgroundColor: { default: 'transparent', ':hover': colors.surfaceBand },
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '-2px',
  },
  stepHeadForked: {
    paddingTop: '20px',
  },
  stepHeadOpen: {
    backgroundColor: { default: 'transparent', ':hover': colors.surfaceBand },
  },
  removedRow: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.sm,
    paddingBlock: space.md,
    paddingLeft: space.sm,
    paddingRight: space.xl,
    minHeight: '56px',
    backgroundColor: colors.diffRemovedTint,
  },
  removedNumber: {
    color: colors.diffRemovedInk,
    backgroundColor: colors.diffRemovedBg,
    borderColor: colors.diffRemovedBorder,
    textDecoration: 'line-through',
    textDecorationColor: colors.diffRemoved,
  },
  removedName: {
    color: colors.diffRemovedInk,
    textDecoration: 'line-through',
    textDecorationColor: colors.diffRemoved,
    textDecorationThickness: '1.5px',
  },
  line1: {
    display: 'flex',
    alignItems: 'center',
    gap: space.sm,
    minWidth: 0,
  },
  line1Left: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: space.sm,
    rowGap: '2px',
    minWidth: 0,
    flexGrow: 1,
  },
  line1Right: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: space.md,
    marginLeft: 'auto',
    flexShrink: 0,
  },
  stepNumber: {
    fontFamily: font.mono,
    color: colors.line,
    backgroundColor: colors.surfaceBand,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: '4px',
    paddingInline: '5px',
    paddingBlock: '1px',
    fontSize: font.sizeXs,
    fontWeight: font.weightHeavy,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  stepNumberWas: {
    fontFamily: font.mono,
    color: colors.diffRemovedInk,
    backgroundColor: colors.diffRemovedBg,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.diffRemovedBorder,
    borderRadius: '4px',
    paddingInline: '5px',
    paddingBlock: '1px',
    fontSize: font.sizeXs,
    fontWeight: font.weightHeavy,
    fontVariantNumeric: 'tabular-nums',
    textDecoration: 'line-through',
    textDecorationColor: colors.diffRemoved,
    whiteSpace: 'nowrap',
  },
  stepName: {
    margin: 0,
    fontSize: font.sizeMd,
    fontWeight: font.weightHeavy,
    lineHeight: 1.35,
    color: colors.line,
  },
  mark: {
    color: colors.line,
    fontSize: '11px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.dim,
    borderRadius: '4px',
    paddingInline: '5px',
    paddingBlock: '1px',
    whiteSpace: 'nowrap',
  },
  markNew: {
    color: colors.surface,
    borderColor: colors.diffAdded,
    backgroundColor: colors.diffAdded,
  },
  markChanged: {
    color: colors.surface,
    borderColor: colors.line,
    backgroundColor: colors.line,
  },
  markRemoved: {
    color: colors.surface,
    borderColor: colors.diffRemoved,
    backgroundColor: colors.diffRemoved,
  },
  markMoved: {
    color: colors.line,
    borderColor: colors.panelRule,
    backgroundColor: colors.surfaceBand,
  },
  caption: {
    margin: 0,
    fontSize: '14px',
    fontWeight: font.weightMedium,
    lineHeight: 1.4,
    color: colors.line,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    minWidth: 0,
  },
  applies: {
    margin: 0,
    fontSize: font.sizeSm,
    fontWeight: font.weightMedium,
    lineHeight: 1.35,
    color: colors.dim,
  },
  chevron: {
    display: 'inline-flex',
    color: colors.dim,
    flexShrink: 0,
  },
  chevronSvg: {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '1.8px',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  },
  chevronOpen: {
    transform: 'rotate(90deg)',
  },
  readingLine: {
    position: 'sticky',
    top: { default: '64px', [TOP_BAR]: `calc(${shape.headerHeight} + 64px)` },
    zIndex: 3,
    height: '38px',
    marginBottom: '-38px',
    display: 'flex',
    alignItems: 'center',
    gap: space.sm,
    paddingLeft: space.sm,
    paddingRight: space.xl,
    backgroundColor: colors.surface,
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.panelRule,
    fontSize: font.sizeSm,
    fontWeight: font.weightBold,
    color: colors.line,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  readingLineBelowStaged: {
    top: { default: '152px', [TOP_BAR]: `calc(${shape.headerHeight} + 152px)` },
  },
  readingStage: {
    color: colors.dim,
    fontWeight: font.weightBold,
  },
  readingSep: {
    color: colors.dim,
  },
  readingStep: {
    color: colors.line,
    fontWeight: font.weightHeavy,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  specBox: {
    paddingBlock: space.lg,
    paddingInline: space.lg,
    backgroundColor: colors.ground,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusSm,
    display: 'grid',
    rowGap: space.lg,
  },
  specBoxNew: {
    backgroundColor: colors.diffAddedTint,
    borderColor: colors.diffAddedBorder,
  },
  stepContentNew: {
    backgroundColor: colors.diffAddedTint,
  },
  specBoxInset: {
    marginTop: space.xs,
    marginBottom: space.lg,
    marginLeft: space.sm,
    marginRight: space.xl,
  },
  specBare: {
    display: 'grid',
    rowGap: space.lg,
  },
  metaDiffList: {
    margin: 0,
    paddingBlock: space.sm,
    paddingInline: space.md,
    listStyle: 'none',
    display: 'grid',
    rowGap: space.xs,
    backgroundColor: colors.diffChangedTint,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.diffChangedBorder,
    borderRadius: '4px',
  },
  metaDiffRow: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: space.sm,
    rowGap: '2px',
    fontSize: font.sizeSm,
    lineHeight: 1.45,
  },
  metaDiffLabel: {
    color: colors.dim,
    fontSize: '11px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    minWidth: '76px',
  },
  metaDiffOld: {
    backgroundColor: colors.diffRemovedBg,
    color: colors.diffRemovedInk,
    textDecoration: 'line-through',
    textDecorationColor: colors.diffRemoved,
    borderRadius: '3px',
    paddingInline: '5px',
    paddingBlock: '1px',
  },
  metaDiffArrow: {
    color: colors.dim,
    fontWeight: font.weightBold,
  },
  metaDiffNew: {
    backgroundColor: colors.diffAddedBg,
    color: colors.diffAddedInk,
    fontWeight: font.weightBold,
    borderRadius: '3px',
    paddingInline: '5px',
    paddingBlock: '1px',
  },
  changesFooter: {
    ...hairline,
    paddingTop: space.sm,
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
    fontSize: font.sizeXs,
    color: colors.dim,
  },
  changesExpandBtn: {
    fontFamily: font.sans,
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    color: { default: colors.accent, ':hover': colors.line },
    backgroundColor: 'transparent',
    borderWidth: 0,
    borderStyle: 'none',
    padding: 0,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '2px',
  },
  block: {
    display: 'grid',
    rowGap: space.md,
  },
  blockChanged: {
    backgroundColor: colors.diffChangedTint,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.diffChangedBorder,
    borderRadius: '4px',
    paddingBlock: space.sm,
    paddingInline: space.md,
  },
  reportsSection: {
    ...hairline,
    paddingTop: space.lg,
    display: 'grid',
    rowGap: space.sm,
  },
  reportsSectionFirst: {
    borderTopWidth: 0,
    paddingTop: 0,
  },
  reportsText: {
    margin: 0,
    fontSize: font.sizeSm,
    lineHeight: 1.5,
    color: colors.line,
    maxWidth: '65ch',
  },
  reportsList: {
    margin: 0,
    paddingLeft: space.lg,
    display: 'grid',
    rowGap: '4px',
    fontSize: font.sizeSm,
    lineHeight: 1.5,
    color: colors.line,
    maxWidth: '65ch',
  },
  policiesBlock: {
    display: 'grid',
    rowGap: space.lg,
  },
  policySection: {
    ...hairline,
    paddingTop: space.lg,
    display: 'grid',
    rowGap: space.md,
  },
  policySectionFirst: {
    borderTopWidth: 0,
    paddingTop: 0,
  },
  blockHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: space.md,
  },
  blockLabel: {
    margin: 0,
    color: colors.dim,
    fontSize: '11.5px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
  },
  blockActions: {
    marginLeft: 'auto',
    display: 'inline-flex',
    alignItems: 'center',
    gap: space.xs,
  },
  copyLink: {
    fontFamily: font.sans,
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    color: { default: colors.dim, ':hover': colors.line },
    backgroundColor: 'transparent',
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.rule, ':hover': colors.dim },
    borderRadius: '14px',
    paddingBlock: '2px',
    paddingInline: space.sm,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '2px',
  },
  wasBlock: {
    display: 'grid',
    rowGap: space.xs,
    marginTop: space.xs,
    paddingLeft: space.md,
    paddingBlock: '2px',
    borderLeftWidth: '2px',
    borderLeftStyle: 'dashed',
    borderLeftColor: colors.panelRule,
  },
  wasLabel: {
    margin: 0,
    color: colors.dim,
    fontSize: '11.5px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
  },
  wasName: {
    margin: 0,
    color: colors.dim,
    fontSize: font.sizeSm,
    textDecoration: 'line-through',
  },
  policyGroup: {
    display: 'grid',
    rowGap: space.md,
  },
  policyName: {
    margin: 0,
    color: colors.line,
    fontSize: '15px',
    fontWeight: font.weightHeavy,
    lineHeight: 1.35,
  },
  rules: {
    margin: 0,
    padding: 0,
    listStyle: 'none',
    display: 'grid',
    rowGap: space.lg,
  },
  rule: {
    display: 'grid',
    gridTemplateColumns: 'minmax(44px, max-content) minmax(0, 65ch)',
    columnGap: space.md,
    alignItems: 'baseline',
  },
  ruleNew: {
    backgroundColor: colors.diffAddedTint,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.diffAddedBorder,
    borderRadius: '4px',
    paddingBlock: space.sm,
    paddingInline: space.md,
  },
  ruleChanged: {
    backgroundColor: colors.diffChangedTint,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.diffChangedBorder,
    borderRadius: '4px',
    paddingBlock: space.sm,
    paddingInline: space.md,
  },
  ruleRemoved: {
    backgroundColor: colors.diffRemovedTint,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.diffRemovedBorder,
    borderRadius: '4px',
    paddingBlock: space.sm,
    paddingInline: space.md,
  },
  ruleRemovedText: {
    color: colors.diffRemovedInk,
    textDecoration: 'line-through',
    textDecorationColor: colors.diffRemoved,
  },
  checkedByDiff: {
    display: 'flex',
    alignItems: 'baseline',
    gap: '4px',
    color: colors.line,
    fontSize: font.sizeXs,
    fontWeight: font.weightMedium,
    lineHeight: 1.45,
  },
  ruleNumber: {
    fontFamily: font.mono,
    color: colors.dim,
    fontSize: font.sizeSm,
    fontWeight: font.weightHeavy,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  ruleBody: {
    display: 'grid',
    rowGap: space.xs,
    minWidth: 0,
  },
  ruleMarkRow: {
    display: 'flex',
    gap: space.xs,
    alignItems: 'center',
  },
  checkedBy: {
    margin: 0,
    color: colors.dim,
    fontSize: font.sizeXs,
    fontWeight: font.weightMedium,
    lineHeight: 1.4,
    opacity: 0.82,
  },
  noPolicy: {
    margin: 0,
    color: colors.dim,
    fontSize: '14px',
    fontWeight: font.weightMedium,
    lineHeight: 1.45,
  },
  facts: {
    display: 'inline-flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '6px',
  },
  fact: {
    display: 'inline-flex',
    alignItems: 'center',
    fontFamily: font.mono,
    fontSize: '11px',
    fontWeight: font.weightBold,
    color: colors.dim,
    backgroundColor: colors.surfaceBand,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: '4px',
    paddingInline: '6px',
    paddingBlock: '1px',
    whiteSpace: 'nowrap',
    cursor: 'help',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '2px',
  },
  factChanged: {
    color: colors.line,
    borderColor: colors.dim,
  },
  stopButton: {
    display: 'inline-flex',
    cursor: 'help',
    borderRadius: '3px',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
    outlineOffset: '2px',
  },
  faded: {
    opacity: 0.45,
  },
  struck: {
    textDecoration: 'line-through',
  },
  stopAlways: { fill: colors.line },
  stopIf: { fill: colors.surface, stroke: colors.line, strokeWidth: '2px' },
  stopApprove: { fill: colors.surface, stroke: colors.sand, strokeWidth: '2.2px', strokeLinejoin: 'round' },
  reviewRing: { fill: colors.surface, stroke: colors.line, strokeWidth: '1.6px' },
  reviewCore: { fill: colors.line },
  stopRemoved: { fill: colors.diffRemovedTint, stroke: colors.diffRemoved, strokeWidth: '2px', strokeDasharray: '3 2' },
})

export const stepAnchorId = (guid: string) => `step-${guid}`
export const stageAnchorId = (n: number) => `stage-${n}`

/** Who decides a skip. */
const BY_WORDS: Record<string, string> = { self: 'Agent', drillmaster: 'Drillmaster', owner: 'you' }
const UPDATE_WORDS: Record<NonNullable<StepProcess['update']>, string> = {
  patch: 'takes any newer workflow first',
  minor: 'takes a newer minor or major workflow first',
  major: 'takes a newer major workflow first',
  none: 'never takes a newer workflow',
}

export type StopKind = 'always' | 'if' | 'approve' | 'review' | 'removed'
export const stopKindOf = (gate: StepProcess['gate'], when: string | null): StopKind => (gate === 'owner' ? 'approve' : gate === 'drillmaster' ? 'review' : when ? 'if' : 'always')

const STOP_TIPS: Record<StopKind, string> = {
  always: 'Always runs',
  if: 'Runs only when condition holds',
  approve: 'Owner approves it',
  review: 'Drillmaster reviews it',
  removed: 'Removed by the staged change',
}

/** A step's stop: the overview's symbol for its gate, explained on hover and keyboard focus. */
export function GateStop({ kind, size = 18, tip }: { kind: StopKind; size?: number; tip?: string | null }) {
  const explained = tip === undefined ? STOP_TIPS[kind] : tip
  return (
    <span
      data-tip={explained ?? undefined}
      aria-label={explained ?? undefined}
      role={explained ? 'img' : undefined}
      tabIndex={explained ? 0 : undefined}
      aria-hidden={explained ? undefined : true}
      data-kind={kind}
      {...stylex.props(styles.stopButton)}
    >
      <svg width={size} height={size} viewBox="-12 -12 24 24" aria-hidden>
        {kind === 'approve' && <path d="M0 -10 L10 0 L0 10 L-10 0 Z" {...stylex.props(styles.stopApprove)} />}
        {kind === 'review' && (
          <>
            <circle r="10" {...stylex.props(styles.reviewRing)} />
            <rect x="-4.5" y="-4.5" width="9" height="9" rx="1.5" {...stylex.props(styles.reviewCore)} />
          </>
        )}
        {(kind === 'always' || kind === 'if') && <rect x="-7" y="-7" width="14" height="14" rx="3" {...stylex.props(kind === 'if' ? styles.stopIf : styles.stopAlways)} />}
        {kind === 'removed' && <rect x="-7" y="-7" width="14" height="14" rx="3" {...stylex.props(styles.stopRemoved)} />}
      </svg>
    </span>
  )
}

type FactKind = 'skip' | 'update' | 'label'

/** Plain-word micro-tag for a fact about a step; full detail shows in its tip on hover or focus. */
function Fact({ kind, label, tip, changed }: { kind: FactKind; label: string; tip: string; changed: boolean }) {
  if (kind === 'label') {
    return <LabelTag label={label} tip={tip} testId="step-fact" dataFact={kind} />
  }
  return (
    <span data-tip={tip} aria-label={tip} tabIndex={0} data-testid="step-fact" data-fact={kind} {...stylex.props(styles.fact, changed && styles.factChanged)}>
      {label}
    </span>
  )
}

export interface ShownStep {
  n: number
  guid: string
  name: string
  gate: StepProcess['gate']
  alternative?: { input: string; value: string } | null
  process: StepProcess
  mark?: AfterStep['mark']
  was_at?: string | null
  was?: AfterStep['was']
}

export function stepMarksOf(step: ShownStep): string[] {
  return step.mark === 'new' ? ['new'] : []
}

function factsOf(process: StepProcess, coveredCondition?: string | null): { kind: FactKind; label: string; tip: string }[] {
  const facts: { kind: FactKind; label: string; tip: string }[] = []
  // The condition is in the server's words, which write a label `user_visible` as "user visible".
  const named = (condition: string, name: string) =>
    [name, name.replace(/[_-]+/g, ' ')].some((form) => new RegExp(`(?<![\\w])${form.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\w)`).test(condition))
  const extraLabels = coveredCondition ? process.labels.filter((label) => !named(coveredCondition, label.name)) : process.labels
  if (extraLabels.length) {
    const names = extraLabels.map((label) => hashLabel(label.name)).join(', ')
    facts.push({ kind: 'label', label: names, tip: readsLabelsTip(extraLabels) })
  }
  if (process.skippable) facts.push({ kind: 'skip', label: 'skippable', tip: process.skippable === 'owner' ? 'Skippable: you decide' : `Skippable: ${BY_WORDS[process.skippable]} decides` })
  if (process.update) facts.push({ kind: 'update', label: 'updates', tip: `Updates: ${UPDATE_WORDS[process.update]}` })
  return facts
}

export function Facts({ process, before, coveredCondition }: { process: StepProcess; before: StepProcess | null; coveredCondition?: string | null }) {
  const now = factsOf(process, coveredCondition)
  const was = before ? factsOf(before, coveredCondition) : null
  const shown = [
    ...now,
    ...(was ?? [])
      .filter((old) => !now.some((fact) => fact.kind === old.kind))
      .map((old) => ({ kind: old.kind, label: `no longer ${old.label}`, tip: `No longer: ${old.tip}`, gone: true })),
  ]
  if (shown.length === 0) return null
  return (
    <span {...stylex.props(styles.facts)}>
      {shown.map((fact) => {
        const old = was?.find((candidate) => candidate.kind === fact.kind)
        const changed = was !== null && (!old || old.tip !== fact.tip)
        const tip = !changed || 'gone' in fact ? fact.tip : old ? `${fact.tip} (was: ${old.tip})` : `${fact.tip} (new in the staged change)`
        return <Fact key={fact.kind} kind={fact.kind} label={fact.label} tip={tip} changed={changed} />
      })}
    </span>
  )
}

function policySummary(rules: StepProcess['rules']): string | null {
  if (rules.length === 0) return null
  const counts = new Map<string, number>()
  for (const rule of rules) counts.set(rule.policy, (counts.get(rule.policy) ?? 0) + 1)
  return [...counts.entries()].map(([policy, count]) => `${policy}, ${count} ${count === 1 ? 'rule' : 'rules'}`).join('; ')
}

type RuleEntry =
  | { kind: 'live'; rule: StepProcess['rules'][number]; mark: 'new' | 'changed' | null; was: StepProcess['rules'][number] | null }
  | { kind: 'removed'; rule: StepProcess['rules'][number] }

interface StepMetaDiff {
  label: string
  was: string
  now: string
}

function ruleEntriesOf(process: StepProcess, before: StepProcess | null): RuleEntry[] {
  const beforeByRef = new Map((before?.rules ?? []).map((rule) => [rule.ref, rule]))
  const currentRefs = new Set(process.rules.map((rule) => rule.ref))
  const entries: RuleEntry[] = process.rules.map((rule) => {
    if (!before) return { kind: 'live', rule, mark: null, was: null }
    const old = beforeByRef.get(rule.ref) ?? null
    if (!old) return { kind: 'live', rule, mark: 'new', was: null }
    if (old.rule !== rule.rule || old.verified_by !== rule.verified_by) return { kind: 'live', rule, mark: 'changed', was: old }
    return { kind: 'live', rule, mark: null, was: null }
  })
  if (before) {
    for (const old of before.rules) {
      if (!currentRefs.has(old.ref)) entries.push({ kind: 'removed', rule: old })
    }
  }
  return entries
}

function gateSummary(gate: StepProcess['gate'], when: string | null, labels: StepProcess['labels']): string {
  const base = STOP_TIPS[stopKindOf(gate, when)]
  return when ? `${base} (only when ${hashCondition(when, labels)})` : base
}

function skipSummary(skippable: StepProcess['skippable']): string {
  if (!skippable) return 'not skippable'
  return skippable === 'owner' ? 'Owner decides' : `${BY_WORDS[skippable]} decides`
}

function stepMetaDiffsOf(step: ShownStep): StepMetaDiff[] {
  const before = step.was
  if (!before) return []
  const diffs: StepMetaDiff[] = []
  if (before.name !== step.name) {
    diffs.push({ label: 'Name', was: before.name, now: step.name })
  }
  if (before.gate !== step.gate || before.when !== step.process.when) {
    diffs.push({ label: 'Gate', was: gateSummary(before.gate, before.when, before.labels), now: gateSummary(step.gate, step.process.when, step.process.labels) })
  }
  if (before.skippable !== step.process.skippable) {
    diffs.push({ label: 'Skippable', was: skipSummary(before.skippable), now: skipSummary(step.process.skippable) })
  }
  if (before.update !== step.process.update) {
    diffs.push({
      label: 'Updates',
      was: before.update ? UPDATE_WORDS[before.update] : 'default',
      now: step.process.update ? UPDATE_WORDS[step.process.update] : 'default',
    })
  }
  return diffs
}

function MetaDiffs({ diffs }: { diffs: readonly StepMetaDiff[] }) {
  if (diffs.length === 0) return null
  return (
    <ul {...stylex.props(styles.metaDiffList)} data-testid="step-meta-diffs">
      {diffs.map((diff) => (
        <li key={diff.label} {...stylex.props(styles.metaDiffRow)}>
          <span {...stylex.props(styles.metaDiffLabel)}>{diff.label}</span>
          <span {...stylex.props(styles.metaDiffOld)}>{diff.was}</span>
          <span {...stylex.props(styles.metaDiffArrow)} aria-hidden>
            →
          </span>
          <span {...stylex.props(styles.metaDiffNew)}>{diff.now}</span>
        </li>
      ))}
    </ul>
  )
}

function markStyleOf(label: string) {
  if (label === 'new') return styles.markNew
  if (label === 'changed') return styles.markChanged
  if (label === 'removed') return styles.markRemoved
  return styles.markMoved
}

function StepReports({
  report,
  beforeReport = null,
  noHairline = false,
  highlight,
}: {
  report: readonly string[]
  beforeReport?: readonly string[] | null
  noHairline?: boolean
  highlight?: string
}) {
  const changed = Boolean(beforeReport && beforeReport.join('\0') !== report.join('\0'))
  if (!changed && report.length === 0) return null
  return (
    <section
      {...stylex.props(
        changed ? styles.blockChanged : styles.reportsSection,
        !changed && noHairline && styles.reportsSectionFirst,
        changed && styles.block,
      )}
      data-testid="step-reports"
      aria-label="gate report"
    >
      <p {...stylex.props(styles.blockLabel)}>Reports</p>
      {changed && beforeReport ? (
        <TextDiff
          before={beforeReport.length ? beforeReport.join('\n') : 'none'}
          after={report.length ? report.join('\n') : 'none'}
          testId="reports-diff"
          highlight={highlight}
        />
      ) : report.length === 1 ? (
        <p {...stylex.props(styles.reportsText)}>
          <HighlightText text={report[0]!} query={highlight} />
        </p>
      ) : (
        <ul {...stylex.props(styles.reportsList)}>
          {report.map((item, idx) => (
            <li key={idx}>
              <HighlightText text={item} query={highlight} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Reusable step specification body: Instruction (markdown + optional diff), Reports, and independent Policy sections. */
export function StepSpecBody({
  process,
  before = null,
  nameBefore = null,
  metaDiffs = [],
  tone,
  actions,
  framed = true,
  inset = false,
  instructionTestId = 'step-process',
  highlight,
}: {
  process: StepProcess
  before?: StepProcess | null
  nameBefore?: string | null
  metaDiffs?: readonly StepMetaDiff[]
  tone?: 'new' | 'changed'
  actions?: ReactNode
  framed?: boolean
  inset?: boolean
  instructionTestId?: string
  highlight?: string
}) {
  const instructionBefore = before && before.instruction !== process.instruction ? before.instruction : null
  const showNameInWas = Boolean(nameBefore && !metaDiffs.some((diff) => diff.label === 'Name'))
  return (
    <div
      {...stylex.props(
        framed ? styles.specBox : styles.specBare,
        framed && inset && styles.specBoxInset,
        framed && tone === 'new' && styles.specBoxNew,
      )}
    >
      <MetaDiffs diffs={metaDiffs} />
      <div {...stylex.props(styles.block, Boolean(instructionBefore) && styles.blockChanged)} data-testid={instructionTestId}>
        <div {...stylex.props(styles.blockHeader)}>
          <p {...stylex.props(styles.blockLabel)}>Instruction</p>
          {actions && <div {...stylex.props(styles.blockActions)}>{actions}</div>}
        </div>
        {showNameInWas && <p {...stylex.props(styles.wasName)}>{nameBefore}</p>}
        {instructionBefore ? (
          <TextDiff before={instructionBefore} after={process.instruction} testId="instruction-diff" highlight={highlight} />
        ) : (
          <Markdown text={process.instruction} highlight={highlight} />
        )}
      </div>
      <StepReports report={process.report} beforeReport={before?.report ?? null} highlight={highlight} />
      <Policies process={process} before={before} highlight={highlight} />
    </div>
  )
}

/** Compact folded-in diff for a changed step: shows ONLY what actually changed, hiding unchanged instruction & rules. */
function StepChangesOnly({
  step,
  metaDiffs,
  onExpand,
  highlight,
}: {
  step: ShownStep
  metaDiffs: readonly StepMetaDiff[]
  onExpand: () => void
  highlight?: string
}) {
  const before = step.was ?? null
  if (!before) return null
  const instructionBefore = before.instruction !== step.process.instruction ? before.instruction : null
  const reportsChanged = before.report.join('\0') !== step.process.report.join('\0')
  const allRuleEntries = ruleEntriesOf(step.process, before)
  const changedRuleCount = allRuleEntries.filter((entry) => entry.kind === 'removed' || entry.mark !== null).length
  const unchangedRuleCount = allRuleEntries.filter((entry) => entry.kind === 'live' && entry.mark === null).length

  if (metaDiffs.length === 0 && !instructionBefore && !reportsChanged && changedRuleCount === 0) return null

  const hiddenParts: string[] = []
  if (!instructionBefore) hiddenParts.push('unchanged instruction')
  if (unchangedRuleCount > 0) hiddenParts.push(`${unchangedRuleCount} unchanged ${unchangedRuleCount === 1 ? 'rule' : 'rules'}`)
  const hasTopContent = metaDiffs.length > 0 || Boolean(instructionBefore) || reportsChanged

  return (
    <div {...stylex.props(styles.specBox, styles.specBoxInset)} data-testid="step-changes-summary">
      <MetaDiffs diffs={metaDiffs} />
      {instructionBefore && (
        <div {...stylex.props(styles.block, styles.blockChanged)} data-testid="step-process">
          <div {...stylex.props(styles.blockHeader)}>
            <p {...stylex.props(styles.blockLabel)}>Instruction</p>
          </div>
          <TextDiff before={instructionBefore} after={step.process.instruction} testId="instruction-diff" highlight={highlight} />
        </div>
      )}
      {reportsChanged && <StepReports report={step.process.report} beforeReport={before.report} noHairline highlight={highlight} />}
      {changedRuleCount > 0 && <Policies process={step.process} before={before} onlyChanges noFirstHairline={!hasTopContent} highlight={highlight} />}
      {hiddenParts.length > 0 && (
        <div {...stylex.props(styles.changesFooter)}>
          <span>Showing changes only · {hiddenParts.join(' and ')} hidden</span>
          <button type="button" onClick={onExpand} {...stylex.props(styles.changesExpandBtn)}>
            show full step ›
          </button>
        </div>
      )}
    </div>
  )
}

export function Policies({
  process,
  before,
  onlyChanges = false,
  noFirstHairline = false,
  highlight,
}: {
  process: StepProcess
  before: StepProcess | null
  onlyChanges?: boolean
  noFirstHairline?: boolean
  highlight?: string
}) {
  const allEntries = ruleEntriesOf(process, before)
  const entries = onlyChanges ? allEntries.filter((entry) => entry.kind === 'removed' || entry.mark !== null) : allEntries

  if (entries.length === 0) return null
  const policies = [...new Set(entries.map((entry) => entry.rule.policy))]
  return (
    <div {...stylex.props(styles.policiesBlock)} data-testid="step-policies" aria-label="policies its work must meet">
      {policies.map((policy, policyIndex) => (
        <section
          key={policy}
          {...stylex.props(styles.policySection, noFirstHairline && policyIndex === 0 && styles.policySectionFirst)}
          aria-label={`policy ${policy}`}
        >
          <p {...stylex.props(styles.blockLabel)} data-testid="policy-name">
            Policy: <HighlightText text={policy} query={highlight} />
          </p>
          <ol {...stylex.props(styles.rules)} aria-label={`${policy} rules`}>
            {entries
              .filter((entry) => entry.rule.policy === policy)
              .map((entry) => {
                const { rule } = entry
                if (entry.kind === 'removed') {
                  return (
                    <li key={`gone-${rule.ref}`} {...stylex.props(styles.rule, styles.ruleRemoved)} data-testid="rule">
                      <span {...stylex.props(styles.ruleNumber)} data-testid="rule-number">
                        §<HighlightText text={rule.id} query={highlight} />
                      </span>
                      <div {...stylex.props(styles.ruleBody)}>
                        <div {...stylex.props(styles.ruleMarkRow)}>
                          <span {...stylex.props(styles.mark, styles.markRemoved)}>removed</span>
                        </div>
                        <div {...stylex.props(styles.ruleRemovedText)}>
                          <Markdown text={rule.rule} highlight={highlight} />
                        </div>
                        <p {...stylex.props(styles.checkedBy)} data-testid="rule-checked-by">
                          ✓ <HighlightText text={rule.verified_by} query={highlight} />
                        </p>
                      </div>
                    </li>
                  )
                }
                const oldText = entry.was && entry.was.rule !== rule.rule ? entry.was.rule : null
                const oldChecked = entry.was && entry.was.verified_by !== rule.verified_by ? entry.was.verified_by : null
                return (
                  <li
                    key={`live-${rule.ref}`}
                    {...stylex.props(
                      styles.rule,
                      entry.mark === 'new' && styles.ruleNew,
                      entry.mark === 'changed' && styles.ruleChanged,
                    )}
                    data-testid="rule"
                  >
                    <span {...stylex.props(styles.ruleNumber)} data-testid="rule-number">
                      §<HighlightText text={rule.id} query={highlight} />
                    </span>
                    <div {...stylex.props(styles.ruleBody)}>
                      {entry.mark === 'new' && (
                        <div {...stylex.props(styles.ruleMarkRow)}>
                          <span {...stylex.props(styles.mark, markStyleOf(entry.mark))}>{entry.mark}</span>
                        </div>
                      )}
                      {oldText ? (
                        <TextDiff before={oldText} after={rule.rule} testId="rule-diff" highlight={highlight} />
                      ) : (
                        <Markdown text={rule.rule} emphasizeFirstSentence highlight={highlight} />
                      )}
                      {oldChecked ? (
                        <div {...stylex.props(styles.checkedByDiff)} data-testid="rule-checked-by">
                          <span aria-hidden>✓</span>
                          <TextDiff before={oldChecked} after={rule.verified_by} compact forceInline testId="rule-checked-by-diff" highlight={highlight} />
                        </div>
                      ) : (
                        <p {...stylex.props(styles.checkedBy)} data-testid="rule-checked-by">
                          ✓ <HighlightText text={rule.verified_by} query={highlight} />
                        </p>
                      )}
                    </div>
                  </li>
                )
              })}
          </ol>
        </section>
      ))}
    </div>
  )
}

export type StageRow =
  | { kind: 'step'; step: { alternative?: { input: string; value: string } | null; when?: string | null; process?: { when: string | null } } }
  | { kind: 'removed'; ref: string; name: string }

/** Describes how the left vertical train track enters, branches, and exits each step row. */
export interface TrackSpec {
  mode: 'main' | 'alt-first' | 'alt-mid' | 'alt-last' | 'siding' | 'removed'
  groupSize?: number
  /** True when a 2-step alternative group is exhaustive (e.g. `bug` and `not bug`), so no 3rd bypass rail is needed. */
  exhaustive?: boolean
  isFirst: boolean
  isLast: boolean
  branchLabel: string | null
}

function areLogicalComplements(a: string | null, b: string | null): boolean {
  if (!a || !b) return false
  const na = a.trim().toLowerCase()
  const nb = b.trim().toLowerCase()
  return na === `not ${nb}` || nb === `not ${na}`
}

export function trackSpecsOf(rows: readonly StageRow[]): TrackSpec[] {
  const specs: TrackSpec[] = []
  let i = 0
  while (i < rows.length) {
    const row = rows[i]!
    if (row.kind === 'removed') {
      specs.push({ mode: 'removed', isFirst: i === 0, isLast: i === rows.length - 1, branchLabel: null })
      i += 1
      continue
    }
    const alt = row.step.alternative
    if (alt) {
      // Group consecutive steps branching on the same input so the track splits ABOVE them and merges BELOW them.
      let end = i
      while (end + 1 < rows.length) {
        const next = rows[end + 1]!
        if (next.kind === 'step' && next.step.alternative?.input === alt.input) end += 1
        else break
      }
      if (end > i) {
        const groupSize = end - i + 1
        const firstRow = rows[i]
        const lastRow = rows[end]
        const firstVal = firstRow && firstRow.kind === 'step' ? firstRow.step.alternative?.value ?? null : null
        const lastVal = lastRow && lastRow.kind === 'step' ? lastRow.step.alternative?.value ?? null : null
        const exhaustive = groupSize === 2 && areLogicalComplements(firstVal, lastVal)
        for (let j = i; j <= end; j++) {
          const item = rows[j]!
          const value = item.kind === 'step' ? item.step.alternative?.value ?? null : null
          const mode = j === i ? 'alt-first' : j === end ? 'alt-last' : 'alt-mid'
          specs.push({ mode, groupSize, exhaustive, isFirst: j === 0, isLast: j === rows.length - 1, branchLabel: value })
        }
        i = end + 1
        continue
      }
    }
    const stepWhen = row.step.process ? row.step.process.when : (row.step.when ?? null)
    if (stepWhen) {
      specs.push({ mode: 'siding', isFirst: i === 0, isLast: i === rows.length - 1, branchLabel: `if ${stepWhen}` })
    } else {
      specs.push({ mode: 'main', isFirst: i === 0, isLast: i === rows.length - 1, branchLabel: null })
    }
    i += 1
  }
  return specs
}

/**
 * Continuous Swiss railway track running down the left margin.
 * Every fork, siding, and middle-lane switch keeps the exact same compact geometry whether a step
 * is folded in or opened out; only the continuing rails stretch down alongside the opened prose.
 */
export function TrackRail({
  spec,
  stop,
  testId = 'process-track',
  showLeader = true,
  compact = false,
  toneAbove = 'lit',
  toneBelow = 'lit',
  stepTone = 'lit',
  bypassRailLit,
  leftRailLit,
  rightRailLit,
}: {
  spec: TrackSpec
  stop: React.ReactNode
  testId?: string
  showLeader?: boolean
  compact?: boolean
  toneAbove?: 'lit' | 'ahead'
  toneBelow?: 'lit' | 'ahead'
  stepTone?: 'lit' | 'faded' | 'ahead'
  bypassRailLit?: boolean
  leftRailLit?: boolean
  rightRailLit?: boolean
}) {
  const { mode, groupSize = 2, exhaustive = false } = spec
  const isMulti = groupSize >= 3
  const isAlt = mode === 'alt-first' || mode === 'alt-mid' || mode === 'alt-last'
  const isForkTop = mode === 'alt-first' || mode === 'siding'
  const isForkBottom = mode === 'alt-last' || mode === 'siding'
  const isMid = mode === 'alt-mid'
  const hasBypass = !(isAlt && exhaustive)

  // Siding (1 conditional step): left bypass (22), right step (50).
  // Exhaustive 2-way alternatives (e.g. bug / not bug): 2 symmetrical lanes (22 and 50), no 3rd bypass rail.
  // Non-exhaustive alternatives (e.g. feature / bug): left bypass (18 or 14), then alternative lanes to its right.
  const bypassX = mode === 'siding' ? LEFT_X : isMulti ? 14 : WIDE_LEFT_X
  const firstAltX = exhaustive ? LEFT_X : isMulti ? 30 : CENTER_X
  const midAltX = 44
  const lastAltX = exhaustive || mode === 'siding' ? RIGHT_X : isMulti ? 58 : WIDE_RIGHT_X

  const stopX =
    mode === 'alt-first'
      ? firstAltX
      : isMid
        ? midAltX
        : mode === 'alt-last' || mode === 'siding'
          ? lastAltX
          : CENTER_X
  const stopY = compact && mode === 'main' ? 24 : compact && mode === 'siding' ? 32 : isForkTop || isMid ? FORK_STOP_Y : STOP_Y
  const mergeTop = mode === 'alt-last' ? 36 : 42
  const compactStyle = compact
    ? mode === 'main' || mode === 'removed'
      ? styles.trackCellCompactMain
      : mode === 'siding'
        ? styles.trackCellCompactSiding
        : mode === 'alt-first'
          ? styles.trackCellCompactAltFirst
          : mode === 'alt-last'
            ? styles.trackCellCompactAltLast
            : styles.trackCellCompactSiding
    : undefined

  // Rail lighting: bypass rail is muted unless explicitly lit (or siding skipped); taken alternatives stay lit.
  const bypassLit = bypassRailLit ?? (mode === 'siding' ? stepTone === 'faded' && toneAbove === 'lit' : false)
  const firstLit = leftRailLit ?? (mode === 'siding' ? false : toneAbove === 'lit')
  const rightLit = rightRailLit ?? (mode === 'siding' ? stepTone === 'lit' : toneAbove === 'lit')
  const exitLit = toneBelow === 'lit'
  const midLit = stepTone === 'lit'

  // Draw muted SVG paths before lit paths so lit lines cleanly sit on top at joins.
  const orderedPaths = (items: { d: string; lit: boolean }[]) =>
    [...items].sort((a, b) => Number(a.lit) - Number(b.lit)).map((item, idx) => <path key={idx} d={item.d} {...stylex.props(item.lit ? styles.trackLine : styles.trackLineMuted)} />)

  return (
    <div {...stylex.props(styles.trackCell, compactStyle)} data-testid={testId} data-track-mode={mode}>
      {/* Single centered rail for normal & removed steps */}
      {mode === 'main' && (
        <>
          <span
            aria-hidden
            style={{ left: `${CENTER_X}px`, top: '0px', height: `${stopY}px` }}
            {...stylex.props(styles.railSegment, toneAbove === 'lit' ? styles.railLit : styles.railMuted)}
          />
          <span
            aria-hidden
            style={{ left: `${CENTER_X}px`, top: `${stopY}px`, bottom: '0px' }}
            {...stylex.props(styles.railSegment, exitLit ? styles.railLit : styles.railMuted)}
          />
        </>
      )}
      {mode === 'removed' && (
        <span aria-hidden style={{ left: `${CENTER_X}px`, top: '0px', bottom: '0px' }} {...stylex.props(styles.railSegment, styles.railDashed)} />
      )}

      {/* Continuing parallel rails for alt-first & alt-mid (optional bypass + first alt + right collector) */}
      {(mode === 'alt-first' || isMid) && (
        <>
          {hasBypass && (
            <span
              aria-hidden
              style={{ left: `${bypassX}px`, top: mode === 'alt-first' ? '22px' : '0px', bottom: '0px' }}
              {...stylex.props(styles.railSegment, bypassLit ? styles.railLit : styles.railMuted)}
            />
          )}
          <span
            aria-hidden
            style={{ left: `${firstAltX}px`, top: mode === 'alt-first' ? '22px' : '0px', bottom: '0px' }}
            {...stylex.props(styles.railSegment, firstLit ? styles.railLit : styles.railMuted)}
          />
          <span
            aria-hidden
            style={{ left: `${lastAltX}px`, top: mode === 'alt-first' ? '22px' : '0px', bottom: '0px' }}
            {...stylex.props(styles.railSegment, rightLit ? styles.railLit : styles.railMuted)}
          />
        </>
      )}

      {/* Compact fixed-height platform for alt-mid */}
      {isMid && (
        <span
          aria-hidden
          style={{ left: `${midAltX}px`, top: '22px', height: `${mergeTop - 20}px` }}
          {...stylex.props(styles.railSegment, midLit ? styles.railLit : styles.railMuted)}
        />
      )}

      {/* Parallel section for siding & alt-last, plus center exit rail */}
      {isForkBottom && (
        <>
          {hasBypass && (
            <span
              aria-hidden
              style={{
                left: `${bypassX}px`,
                top: mode === 'siding' ? '22px' : '0px',
                height: mode === 'siding' ? `${mergeTop - 20}px` : `${mergeTop + 2}px`,
              }}
              {...stylex.props(styles.railSegment, bypassLit ? styles.railLit : styles.railMuted)}
            />
          )}
          {isAlt && (
            <span
              aria-hidden
              style={{ left: `${firstAltX}px`, top: '0px', height: `${mergeTop + 2}px` }}
              {...stylex.props(styles.railSegment, firstLit ? styles.railLit : styles.railMuted)}
            />
          )}
          <span
            aria-hidden
            style={{
              left: `${lastAltX}px`,
              top: mode === 'siding' ? '22px' : '0px',
              height: mode === 'siding' ? `${mergeTop - 20}px` : `${mergeTop + 2}px`,
            }}
            {...stylex.props(styles.railSegment, rightLit ? styles.railLit : styles.railMuted)}
          />
          <span
            aria-hidden
            style={{ left: `${CENTER_X}px`, top: `${mergeTop + 24}px`, bottom: '0px' }}
            {...stylex.props(styles.railSegment, exitLit ? styles.railLit : styles.railMuted)}
          />
        </>
      )}

      {/* Top fork ABOVE the first alternative / conditional step */}
      {isForkTop && (
        <svg viewBox={`0 0 ${RAIL_WIDTH} 40`} aria-hidden {...stylex.props(styles.trackTopSvg)}>
          {orderedPaths([
            ...(hasBypass ? [{ d: `M ${CENTER_X} 0 V 6 C ${CENTER_X} 14, ${bypassX} 12, ${bypassX} 22`, lit: bypassLit }] : []),
            ...(isAlt
              ? [
                  {
                    d: firstAltX === CENTER_X ? `M ${CENTER_X} 0 V 22` : `M ${CENTER_X} 0 V 6 C ${CENTER_X} 14, ${firstAltX} 12, ${firstAltX} 22`,
                    lit: firstLit,
                  },
                ]
              : []),
            { d: `M ${CENTER_X} 0 V 6 C ${CENTER_X} 14, ${lastAltX} 12, ${lastAltX} 22`, lit: rightLit },
          ])}
        </svg>
      )}

      {/* Middle alternative switches from right entry rail onto its lane ABOVE its stop */}
      {isMid && (
        <svg viewBox={`0 0 ${RAIL_WIDTH} 40`} aria-hidden {...stylex.props(styles.trackTopSvg)}>
          <path d={`M ${lastAltX} 2 C ${lastAltX} 12, ${midAltX} 10, ${midAltX} 22`} {...stylex.props(midLit ? styles.trackLine : styles.trackLineMuted)} />
        </svg>
      )}

      {/* Middle alternative merges immediately below its stop into firstAltX collector */}
      {isMid && (
        <svg viewBox={`0 0 ${RAIL_WIDTH} 28`} aria-hidden style={{ top: `${mergeTop}px` }} {...stylex.props(styles.trackBottomSvg)}>
          <path d={`M ${midAltX} 0 C ${midAltX} 14, ${firstAltX} 12, ${firstAltX} 26`} {...stylex.props(midLit ? styles.trackLine : styles.trackLineMuted)} />
        </svg>
      )}

      {/* Bottom merge right below siding / alt-last stop */}
      {isForkBottom && (
        <svg viewBox={`0 0 ${RAIL_WIDTH} 28`} aria-hidden style={{ top: `${mergeTop}px` }} {...stylex.props(styles.trackBottomSvg)}>
          {orderedPaths([
            ...(hasBypass ? [{ d: `M ${bypassX} 0 C ${bypassX} 10, ${CENTER_X} 8, ${CENTER_X} 20 V 28`, lit: bypassLit }] : []),
            ...(isAlt
              ? [
                  {
                    d: firstAltX === CENTER_X ? `M ${CENTER_X} 0 V 28` : `M ${firstAltX} 0 C ${firstAltX} 10, ${CENTER_X} 8, ${CENTER_X} 20 V 28`,
                    lit: firstLit,
                  },
                ]
              : []),
            { d: `M ${lastAltX} 0 C ${lastAltX} 10, ${CENTER_X} 8, ${CENTER_X} 20 V 28`, lit: rightLit },
          ])}
        </svg>
      )}

      {/* Subtle dotted leader connecting the station stop directly to its right-side content */}
      {showLeader && (
        <svg viewBox={`0 0 ${RAIL_WIDTH} 44`} aria-hidden {...stylex.props(styles.trackLeaderSvg)}>
          <line x1={stopX + 10} y1={stopY} x2={RAIL_WIDTH - 2} y2={stopY} {...stylex.props(styles.trackLeader)} />
        </svg>
      )}

      {/* Station stop anchored squarely on its lane */}
      <span style={{ left: `${stopX}px`, top: `${stopY}px` }} {...stylex.props(styles.stopAnchor)}>
        {stop}
      </span>
    </div>
  )
}

type ProcessStageRow = { kind: 'step'; step: ShownStep } | { kind: 'removed'; ref: string; name: string }

function inPlace(steps: ShownStep[], removed: { ref: string; name: string }[]): ProcessStageRow[] {
  const nOf = (ref: string) => Number(ref.split('.')[1])
  const oldNumberOf = (step: ShownStep) => (step.mark === 'new' ? null : step.was_at ? nOf(step.was_at) : step.n)
  const rows: ProcessStageRow[] = steps.map((step) => ({ kind: 'step', step }))
  for (const gone of [...removed].sort((a, b) => nOf(a.ref) - nOf(b.ref))) {
    const next = rows.findIndex((row) => row.kind === 'step' && (oldNumberOf(row.step) ?? 0) > nOf(gone.ref))
    rows.splice(next === -1 ? rows.length : next, 0, { kind: 'removed', ...gone })
  }
  return rows
}

/** A stage: the band with its name and what it does, then its steps along a continuous left train track. */
export function StageSteps({
  stage,
  steps,
  removed = [],
  openSteps,
  onToggleStep,
  onToggleStage,
  stepHref,
  onOpenHistory,
  hasStaged = false,
  isRemovedStage = false,
  showStageToggle = true,
  highlight,
  readingLineTop,
}: {
  stage: {
    n: number
    name: string
    purpose: string
    when: string | null
    mark?: 'new' | 'changed' | null
    was?: { name: string; purpose: string; when: string | null } | null
  }
  steps: ShownStep[]
  removed?: { ref: string; name: string }[]
  openSteps: ReadonlySet<string>
  onToggleStep: (guid: string) => void
  onToggleStage: (guids: string[], open: boolean) => void
  stepHref?: (guid: string) => string
  onOpenHistory?: (guid: string, label: string) => void
  hasStaged?: boolean
  isRemovedStage?: boolean
  showStageToggle?: boolean
  highlight?: string
  readingLineTop?: number
}) {
  const rows = inPlace(steps, removed)
  const trackSpecs = trackSpecsOf(rows)
  const stageGuids = steps.map((step) => step.guid)
  const allOpen = stageGuids.length > 0 && stageGuids.every((guid) => openSteps.has(guid))
  const stageWas = stage.mark === 'changed' ? stage.was ?? null : null
  // A step's labels include those its stage's condition reads.
  const stageLabels = steps.flatMap((step) => step.process.labels)
  const stageNameChanged = Boolean(stageWas && stageWas.name !== stage.name)
  const stagePurposeChanged = Boolean(stageWas && stageWas.purpose !== stage.purpose)
  const stageWhenChanged = Boolean(stageWas && stageWas.when !== stage.when)

  return (
    <section id={stageAnchorId(stage.n)} {...stylex.props(styles.stage)} data-testid="stage-steps" aria-label={`stage ${stage.n}, ${stage.name}`}>
      <header
        {...stylex.props(
          styles.stageTop,
          stage.mark === 'new' && styles.stageTopNew,
          stage.mark === 'changed' && styles.stageTopChanged,
          isRemovedStage && styles.stageTopRemoved,
        )}
      >
        <span {...stylex.props(styles.stageNumber, isRemovedStage && styles.removedName)} aria-hidden>
          {stage.n}
        </span>
        <div {...stylex.props(styles.stageText)}>
          <h2 {...stylex.props(styles.stageHead)}>
            {stageNameChanged && stageWas ? (
              <span {...stylex.props(styles.stageName)} data-testid="stage-diff">
                <TextDiff before={stageWas.name} after={stage.name} forceInline highlight={highlight} />
              </span>
            ) : (
              <span {...stylex.props(styles.stageName, isRemovedStage && styles.removedName)}>
                <HighlightText text={stage.name} query={highlight} />
              </span>
            )}
            {stage.mark && (
              <span {...stylex.props(styles.mark, markStyleOf(stage.mark))} data-testid="stage-mark">
                {stage.mark}
              </span>
            )}
            {isRemovedStage && (
              <span {...stylex.props(styles.mark, styles.markRemoved)} data-testid="stage-mark">
                removed
              </span>
            )}
          </h2>
          {stagePurposeChanged && stageWas ? (
            <div data-testid="stage-purpose">
              <TextDiff before={stageWas.purpose} after={stage.purpose} fullWidth testId="stage-diff" highlight={highlight} />
            </div>
          ) : (
            (stage.purpose || stage.when) && (
              <p {...stylex.props(styles.stagePurpose)} data-testid="stage-purpose">
                {stage.purpose && <InlineMarkdown text={stage.purpose} allowLinks highlight={highlight} />}
                {stage.when && !stageWhenChanged && <span {...stylex.props(styles.stageWhen)}> Only when {hashCondition(stage.when, stageLabels)}.</span>}
              </p>
            )
          )}
          {stageWhenChanged && stageWas && (
            <div {...stylex.props(styles.metaDiffRow)} data-testid="stage-diff">
              <span {...stylex.props(styles.metaDiffLabel)}>Condition</span>
              <span {...stylex.props(styles.metaDiffOld)}>{stageWas.when ? `only when ${hashCondition(stageWas.when, stageLabels)}` : 'always'}</span>
              <span {...stylex.props(styles.metaDiffArrow)} aria-hidden>
                →
              </span>
              <span {...stylex.props(styles.metaDiffNew)}>{stage.when ? `only when ${hashCondition(stage.when, stageLabels)}` : 'always'}</span>
            </div>
          )}
        </div>
        {showStageToggle && stageGuids.length > 0 && !isRemovedStage && (
          <button type="button" onClick={() => onToggleStage(stageGuids, !allOpen)} {...stylex.props(styles.toggleAll)}>
            {allOpen ? 'close all steps' : 'open all steps'}
          </button>
        )}
      </header>
      <ol {...stylex.props(styles.steps)}>
        {rows.map((row, index) => {
          const spec = trackSpecs[index]!
          if (row.kind === 'removed') {
            return (
              <li key={`removed-${row.ref}`} {...stylex.props(styles.step)} data-testid="step-removed">
                <TrackRail spec={spec} stop={<GateStop kind="removed" size={18} />} />
                <div {...stylex.props(styles.removedRow, !spec.isFirst && styles.stepContentDivider)}>
                  <span {...stylex.props(styles.stepNumber, styles.removedNumber)}>{row.ref}</span>
                  <span {...stylex.props(styles.stepName, styles.removedName)}>
                    <HighlightText text={row.name} query={highlight} />
                  </span>
                  <span {...stylex.props(styles.mark, styles.markRemoved)}>removed</span>
                </div>
              </li>
            )
          }
          return (
            <StepRow
              key={row.step.guid}
              stageN={stage.n}
              stageName={stage.name}
              step={row.step}
              trackSpec={spec}
              open={openSteps.has(row.step.guid)}
              onToggle={() => onToggleStep(row.step.guid)}
              linkHash={stepHref?.(row.step.guid)}
              onOpenHistory={onOpenHistory ? () => onOpenHistory(row.step.guid, `${stage.n}.${row.step.n} ${row.step.name}`) : undefined}
              hasStaged={hasStaged}
              highlight={highlight}
              readingLineTop={readingLineTop}
            />
          )
        })}
      </ol>
    </section>
  )
}

function StepRow({
  stageN,
  stageName,
  step,
  trackSpec,
  open,
  onToggle,
  linkHash,
  onOpenHistory,
  hasStaged,
  highlight,
  readingLineTop,
}: {
  stageN: number
  stageName: string
  step: ShownStep
  trackSpec: TrackSpec
  open: boolean
  onToggle: () => void
  linkHash?: string
  onOpenHistory?: () => void
  hasStaged: boolean
  highlight?: string
  readingLineTop?: number
}) {
  const headRef = useRef<HTMLDivElement>(null)
  const [headOutOfView, setHeadOutOfView] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!open) {
      setHeadOutOfView(false)
      return
    }
    const element = headRef.current
    if (!element) return
    const headerOffset = readingLineTop ?? (window.innerWidth <= 960 ? 52 : 0)
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (!entry) return
        setHeadOutOfView(!entry.isIntersecting && entry.boundingClientRect.bottom <= headerOffset)
      },
      { rootMargin: `-${headerOffset}px 0px 0px 0px`, threshold: 0 },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [open, readingLineTop])

  const marks = stepMarksOf(step)
  const before = step.was ?? null
  const kind = stopKindOf(step.gate, step.process.when)
  const gateBefore = before && (before.gate !== step.gate || before.when !== step.process.when) ? ` (was: ${STOP_TIPS[stopKindOf(before.gate, before.when)]})` : ''
  const nameBefore = before && before.name !== step.name ? before.name : null
  const metaDiffs = step.mark === 'changed' ? stepMetaDiffsOf(step) : []
  const instructionChanged = Boolean(before && before.instruction !== step.process.instruction)
  const showFoldedNew = !open && step.mark === 'new'
  const showFoldedChanges = !open && step.mark === 'changed'
  const instructionShownInline = open || showFoldedNew || (showFoldedChanges && instructionChanged)
  const caption = firstSentencePlain(step.process.instruction)
  const applies = policySummary(step.process.rules)
  const specTone = step.mark === 'new' ? 'new' : step.mark === 'changed' ? 'changed' : undefined

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    onToggle()
  }

  return (
    <li id={stepAnchorId(step.guid)} {...stylex.props(styles.step)} data-testid="step-line" aria-label={`step ${stageN}.${step.n}, ${step.name}`}>
      <TrackRail
        spec={trackSpec}
        stop={
          <GateStop
            kind={kind}
            size={18}
            tip={`${STOP_TIPS[kind]}${step.process.when ? `: only when ${hashCondition(step.process.when, step.process.labels)}` : ''}${gateBefore}`}
          />
        }
      />
      <div
        {...stylex.props(
          styles.stepContent,
          !trackSpec.isFirst && styles.stepContentDivider,
          step.mark === 'new' && styles.stepContentNew,
        )}
      >
        <div
          ref={headRef}
          role="button"
          tabIndex={0}
          aria-expanded={open}
          onClick={onToggle}
          onKeyDown={onKeyDown}
          {...stylex.props(styles.stepHeadButton, (trackSpec.mode === 'alt-first' || trackSpec.mode === 'alt-mid' || trackSpec.mode === 'siding') && styles.stepHeadForked, open && styles.stepHeadOpen)}
        >
          <div {...stylex.props(styles.line1)}>
            <div {...stylex.props(styles.line1Left)}>
              <span {...stylex.props(styles.stepNumber)}>
                {stageN}.{step.n}
              </span>
              {step.was_at && (
                <span {...stylex.props(styles.stepNumberWas)} data-testid="step-was-at">
                  {step.was_at}
                </span>
              )}
              <h3 {...stylex.props(styles.stepName)}>
                <HighlightText text={step.name} query={highlight} />
              </h3>
              {trackSpec.branchLabel && (
                <ConditionTags
                  tokens={tokenizeConditionString(hashCondition(trackSpec.branchLabel, step.process.labels))}
                  tip={step.process.labels.length ? readsLabelsTip(step.process.labels) : undefined}
                  highlight={highlight}
                  size="md"
                  testId="step-note"
                />
              )}
              {marks.map((label) => (
                <span key={label} {...stylex.props(styles.mark, markStyleOf(label))} data-testid="step-mark">
                  {label}
                </span>
              ))}
            </div>
            <div {...stylex.props(styles.line1Right)}>
              <Facts process={step.process} before={before} coveredCondition={trackSpec.branchLabel} />
              <span {...stylex.props(styles.chevron)} aria-hidden>
                <svg width="14" height="14" viewBox="0 0 14 14" {...stylex.props(styles.chevronSvg, open && styles.chevronOpen)}>
                  <path d="M5 3.5 L9 7 L5 10.5" />
                </svg>
              </span>
            </div>
          </div>
          {!instructionShownInline && (
            <p {...stylex.props(styles.caption)} data-testid="step-caption">
              <HighlightText text={caption} query={highlight} />
            </p>
          )}
          {applies && (
            <p {...stylex.props(styles.applies)} data-testid="step-applies">
              <HighlightText text={applies} query={highlight} />
            </p>
          )}
        </div>
        {showFoldedNew && (
          <div data-testid="step-changes-summary">
            <StepSpecBody process={step.process} tone="new" inset highlight={highlight} />
          </div>
        )}
        {showFoldedChanges && <StepChangesOnly step={step} metaDiffs={metaDiffs} onExpand={onToggle} highlight={highlight} />}
        {open && (
          <>
            {headOutOfView && (
              <div
                {...stylex.props(styles.readingLine, readingLineTop === undefined && hasStaged && styles.readingLineBelowStaged)}
                style={readingLineTop !== undefined ? { top: `${readingLineTop}px` } : undefined}
                data-testid="reading-line"
              >
                <span {...stylex.props(styles.readingStage)}>
                  {stageN} {stageName}
                </span>
                <span {...stylex.props(styles.readingSep)} aria-hidden>
                  &gt;
                </span>
                <span {...stylex.props(styles.readingStep)}>
                  {stageN}.{step.n} {step.name}
                </span>
              </div>
            )}
            <StepSpecBody
              process={step.process}
              before={before}
              nameBefore={nameBefore}
              metaDiffs={metaDiffs}
              tone={specTone}
              inset
              highlight={highlight}
              actions={
                (onOpenHistory || linkHash) && (
                  <>
                    {onOpenHistory && (
                      <button type="button" data-testid="step-history-button" onClick={onOpenHistory} {...stylex.props(styles.copyLink)}>
                        history ›
                      </button>
                    )}
                    {linkHash && (
                      <button
                        type="button"
                        data-testid="copy-step-link"
                        onClick={() => {
                          const url = `${window.location.origin}${window.location.pathname}${linkHash}`
                          void navigator.clipboard?.writeText(url).catch(() => undefined)
                          setCopied(true)
                          setTimeout(() => setCopied(false), 1800)
                        }}
                        {...stylex.props(styles.copyLink)}
                      >
                        {copied ? 'copied' : 'copy link'}
                      </button>
                    )}
                  </>
                )
              }
            />
          </>
        )}
      </div>
    </li>
  )
}

const EMPTY_OPEN = new Set<string>()
const noop = () => {}

/** The stages the staged change takes out, with their steps, struck through. */
export function RemovedStages({ stages }: { stages: RemovedStage[] }) {
  return stages.map((stage) => (
    <div key={`removed-${stage.n}`} data-testid="stage-removed">
      <StageSteps
        stage={{ n: stage.n, name: stage.name, purpose: 'Removed by the staged change, with its steps.', when: null, mark: null }}
        steps={[]}
        removed={stage.steps}
        openSteps={EMPTY_OPEN}
        onToggleStep={noop}
        onToggleStage={noop}
        isRemovedStage
      />
    </div>
  ))
}
