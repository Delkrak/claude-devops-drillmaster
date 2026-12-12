import * as stylex from '@stylexjs/stylex'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import type { AfterStep, RemovedStage, StepProcess } from '../../types'
import { firstSentencePlain, InlineMarkdown, Markdown } from '../../ui/Markdown'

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
    backgroundColor: colors.ground,
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.rule,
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
  stepName: {
    margin: 0,
    fontSize: font.sizeMd,
    fontWeight: font.weightHeavy,
    lineHeight: 1.35,
    color: colors.line,
  },
  branchBadge: {
    color: colors.dim,
    backgroundColor: colors.surfaceBand,
    fontFamily: font.mono,
    fontSize: '11px',
    fontWeight: font.weightBold,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: '4px',
    paddingInline: '6px',
    paddingBlock: '1px',
    whiteSpace: 'nowrap',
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
    top: { default: 0, [TOP_BAR]: shape.headerHeight },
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
    top: { default: '68px', [TOP_BAR]: `calc(${shape.headerHeight} + 68px)` },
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
  openedBody: {
    paddingTop: space.lg,
    paddingBottom: space.xl,
    paddingLeft: space.sm,
    paddingRight: space.xl,
    display: 'grid',
    rowGap: space.xl,
  },
  block: {
    display: 'grid',
    rowGap: space.md,
  },
  policiesBlock: {
    ...hairline,
    paddingTop: space.lg,
    display: 'grid',
    rowGap: space.lg,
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
    paddingTop: space.xs,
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
    gridTemplateColumns: 'minmax(72px, max-content) minmax(0, 65ch)',
    columnGap: space.md,
    alignItems: 'baseline',
  },
  ruleNumber: {
    color: colors.dim,
    fontSize: font.sizeSm,
    fontWeight: font.weightBold,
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
    fontSize: font.sizeSm,
    fontWeight: font.weightMedium,
    lineHeight: 1.4,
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
  stopRemoved: { fill: colors.surface, stroke: colors.dim, strokeWidth: '1.6px', strokeDasharray: '3 3' },
})

export const stepAnchorId = (guid: string) => `step-${guid}`
export const stageAnchorId = (n: number) => `stage-${n}`

const BY_WORDS: Record<string, string> = { self: 'Agent', agent: 'Agent', drillmaster: 'Drillmaster', owner: 'you' }
const UPDATE_WORDS: Record<NonNullable<StepProcess['update']>, string> = {
  patch: 'takes any newer workflow first',
  minor: 'takes a newer minor or major workflow first',
  major: 'takes a newer major workflow first',
  none: 'never takes a newer workflow',
}

export type StopKind = 'always' | 'if' | 'approve' | 'review' | 'removed'
export const stopKindOf = (gate: StepProcess['gate'], when: string | null): StopKind => (gate === 'owner' ? 'approve' : gate === 'drillmaster' ? 'review' : when ? 'if' : 'always')

const STOP_TIPS: Record<StopKind, string> = {
  always: 'Agent checks it',
  if: 'Agent checks it; it runs only when its condition holds',
  approve: 'you approve it',
  review: 'Drillmaster reviews it',
  removed: 'removed by the staged change',
}

/** A step's stop: the overview's symbol for its gate, explained on hover and keyboard focus. */
export function GateStop({ kind, size = 18, tip }: { kind: StopKind; size?: number; tip?: string }) {
  const explained = tip ?? STOP_TIPS[kind]
  return (
    <span data-tip={explained} aria-label={explained} role="img" tabIndex={0} data-kind={kind} {...stylex.props(styles.stopButton)}>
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

type FactKind = 'report' | 'skip' | 'update' | 'input'

/** Plain-word micro-tag for a fact about a step; full detail shows in its tip on hover or focus. */
function Fact({ kind, label, tip, changed }: { kind: FactKind; label: string; tip: string; changed: boolean }) {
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
  const marks: string[] = []
  if (step.mark === 'new') marks.push('new')
  else if (step.mark === 'changed') {
    marks.push('changed')
    if (step.was_at) marks.push(`moved from ${step.was_at}`)
  } else if (step.mark === 'moved' && step.was_at) {
    marks.push(`moved from ${step.was_at}`)
  }
  return marks
}

const setsOf = (process: StepProcess) =>
  process.inputs.map((input) => `Sets ${input.name} (${input.options.map((option) => option.value).join(' or ')}), by ${BY_WORDS[input.by] ?? input.by}: ${input.instruction}`).join(' ')

function factsOf(process: StepProcess): { kind: FactKind; label: string; tip: string }[] {
  const facts: { kind: FactKind; label: string; tip: string }[] = []
  if (process.report.length) facts.push({ kind: 'report', label: 'reports', tip: `Reports ${process.report.join(', ')}` })
  if (process.inputs.length) {
    const names = process.inputs.map((input) => input.name).join(', ')
    facts.push({ kind: 'input', label: `sets ${names}`, tip: setsOf(process) })
  }
  if (process.skippable) facts.push({ kind: 'skip', label: 'skippable', tip: process.skippable === 'owner' ? 'Skippable: you decide' : `Skippable: ${BY_WORDS[process.skippable]} decides` })
  if (process.update) facts.push({ kind: 'update', label: 'updates', tip: `Updates: ${UPDATE_WORDS[process.update]}` })
  return facts
}

export function Facts({ process, before }: { process: StepProcess; before: StepProcess | null }) {
  const now = factsOf(process)
  const was = before ? factsOf(before) : null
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

function policySummary(rules: StepProcess['rules']): string {
  if (rules.length === 0) return 'no policy'
  const counts = new Map<string, number>()
  for (const rule of rules) counts.set(rule.policy, (counts.get(rule.policy) ?? 0) + 1)
  return [...counts.entries()].map(([policy, count]) => `${policy}, ${count} ${count === 1 ? 'rule' : 'rules'}`).join('; ')
}

type RuleEntry =
  | { kind: 'live'; rule: StepProcess['rules'][number]; mark: 'new' | 'changed' | null; was: StepProcess['rules'][number] | null }
  | { kind: 'removed'; rule: StepProcess['rules'][number] }

export function Policies({ process, before }: { process: StepProcess; before: StepProcess | null }) {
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

  const policies = [...new Set(entries.map((entry) => entry.rule.policy))]
  return (
    <div {...stylex.props(styles.policiesBlock)} data-testid="step-policies" aria-label="policies its work must meet">
      <p {...stylex.props(styles.blockLabel)}>Policies its work must meet</p>
      {entries.length === 0 && <p {...stylex.props(styles.noPolicy)}>No policy: the gate alone decides.</p>}
      {policies.map((policy) => (
        <div key={policy} {...stylex.props(styles.policyGroup)}>
          <p {...stylex.props(styles.policyName)} data-testid="policy-name">
            {policy}
          </p>
          <ol {...stylex.props(styles.rules)} aria-label={`${policy} rules`}>
            {entries
              .filter((entry) => entry.rule.policy === policy)
              .map((entry) => {
                const { rule } = entry
                if (entry.kind === 'removed') {
                  return (
                    <li key={`gone-${rule.ref}`} {...stylex.props(styles.rule, styles.faded)} data-testid="rule">
                      <span {...stylex.props(styles.ruleNumber)} data-testid="rule-number">
                        {rule.policy} {rule.id}
                      </span>
                      <div {...stylex.props(styles.ruleBody)}>
                        <div {...stylex.props(styles.ruleMarkRow)}>
                          <span {...stylex.props(styles.mark)}>removed</span>
                        </div>
                        <Markdown text={rule.rule} dim struck />
                        <p {...stylex.props(styles.checkedBy)} data-testid="rule-checked-by">
                          Checked by {rule.verified_by}
                        </p>
                      </div>
                    </li>
                  )
                }
                const oldText = entry.was && entry.was.rule !== rule.rule ? entry.was.rule : null
                const oldChecked = entry.was && entry.was.verified_by !== rule.verified_by ? entry.was.verified_by : null
                return (
                  <li key={`live-${rule.ref}`} {...stylex.props(styles.rule)} data-testid="rule">
                    <span {...stylex.props(styles.ruleNumber)} data-testid="rule-number">
                      {rule.policy} {rule.id}
                    </span>
                    <div {...stylex.props(styles.ruleBody)}>
                      {entry.mark && (
                        <div {...stylex.props(styles.ruleMarkRow)}>
                          <span {...stylex.props(styles.mark)}>{entry.mark}</span>
                        </div>
                      )}
                      <Markdown text={rule.rule} emphasizeFirstSentence />
                      {oldText && (
                        <div {...stylex.props(styles.wasBlock)}>
                          <p {...stylex.props(styles.wasLabel)}>Was</p>
                          <Markdown text={oldText} dim struck />
                        </div>
                      )}
                      <p {...stylex.props(styles.checkedBy)} data-testid="rule-checked-by">
                        Checked by {rule.verified_by}
                        {oldChecked ? ` (was: ${oldChecked})` : ''}
                      </p>
                    </div>
                  </li>
                )
              })}
          </ol>
        </div>
      ))}
    </div>
  )
}

type StageRow = { kind: 'step'; step: ShownStep } | { kind: 'removed'; ref: string; name: string }

/** Describes how the left vertical train track enters, branches, and exits each step row. */
interface TrackSpec {
  mode: 'main' | 'alt-first' | 'alt-mid' | 'alt-last' | 'siding' | 'removed'
  groupSize?: number
  isFirst: boolean
  isLast: boolean
  branchLabel: string | null
}

function trackSpecsOf(rows: readonly StageRow[]): TrackSpec[] {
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
        for (let j = i; j <= end; j++) {
          const item = rows[j]!
          const value = item.kind === 'step' ? item.step.alternative?.value ?? null : null
          const mode = j === i ? 'alt-first' : j === end ? 'alt-last' : 'alt-mid'
          specs.push({ mode, groupSize, isFirst: j === 0, isLast: j === rows.length - 1, branchLabel: value })
        }
        i = end + 1
        continue
      }
    }
    if (row.step.process.when) {
      specs.push({ mode: 'siding', isFirst: i === 0, isLast: i === rows.length - 1, branchLabel: `if ${row.step.process.when}` })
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
function TrackRail({ spec, stop }: { spec: TrackSpec; stop: React.ReactNode }) {
  const { mode, groupSize = 2 } = spec
  const isMulti = groupSize >= 3
  const leftX = isMulti ? WIDE_LEFT_X : LEFT_X
  const rightX = isMulti ? WIDE_RIGHT_X : RIGHT_X
  const isForkTop = mode === 'alt-first' || mode === 'siding'
  const isForkBottom = mode === 'alt-last' || mode === 'siding'
  const isMid = mode === 'alt-mid'

  const stopX = mode === 'alt-first' ? leftX : isMid ? CENTER_X : mode === 'alt-last' || mode === 'siding' ? rightX : CENTER_X
  const stopY = isForkTop || isMid ? FORK_STOP_Y : STOP_Y
  const mergeTop = mode === 'alt-last' ? 36 : 42

  return (
    <div {...stylex.props(styles.trackCell)} data-testid="process-track" data-track-mode={mode}>
      {/* Single centered rail for normal & removed steps */}
      {mode === 'main' && (
        <span aria-hidden style={{ left: `${CENTER_X}px`, top: '0px', bottom: '0px' }} {...stylex.props(styles.railSegment, styles.railLit)} />
      )}
      {mode === 'removed' && (
        <span aria-hidden style={{ left: `${CENTER_X}px`, top: '0px', bottom: '0px' }} {...stylex.props(styles.railSegment, styles.railDashed)} />
      )}

      {/* Continuing outer rails for alt-first & alt-mid (stretch cleanly to the next alternative row) */}
      {(mode === 'alt-first' || isMid) && (
        <>
          <span
            aria-hidden
            style={{ left: `${leftX}px`, top: mode === 'alt-first' ? '22px' : '0px', bottom: '0px' }}
            {...stylex.props(styles.railSegment, styles.railLit)}
          />
          <span
            aria-hidden
            style={{ left: `${rightX}px`, top: mode === 'alt-first' ? '22px' : '0px', bottom: '0px' }}
            {...stylex.props(styles.railSegment, styles.railLit)}
          />
        </>
      )}

      {/* Compact fixed-height center platform for alt-mid (identical size folded in or out) */}
      {isMid && (
        <span
          aria-hidden
          style={{ left: `${CENTER_X}px`, top: '22px', height: `${mergeTop - 20}px` }}
          {...stylex.props(styles.railSegment, styles.railLit)}
        />
      )}

      {/* Compact fixed-height parallel section for alt-last & siding, plus stretched center exit rail */}
      {isForkBottom && (
        <>
          <span
            aria-hidden
            style={{
              left: `${leftX}px`,
              top: mode === 'siding' ? '22px' : '0px',
              height: mode === 'siding' ? `${mergeTop - 20}px` : `${mergeTop + 2}px`,
            }}
            {...stylex.props(styles.railSegment, mode === 'siding' ? styles.railMuted : styles.railLit)}
          />
          <span
            aria-hidden
            style={{
              left: `${rightX}px`,
              top: mode === 'siding' ? '22px' : '0px',
              height: mode === 'siding' ? `${mergeTop - 20}px` : `${mergeTop + 2}px`,
            }}
            {...stylex.props(styles.railSegment, styles.railLit)}
          />
          <span
            aria-hidden
            style={{ left: `${CENTER_X}px`, top: `${mergeTop + 24}px`, bottom: '0px' }}
            {...stylex.props(styles.railSegment, styles.railLit)}
          />
        </>
      )}

      {/* Fixed-height symmetric top fork ABOVE the first alternative / conditional step */}
      {isForkTop && (
        <svg viewBox={`0 0 ${RAIL_WIDTH} 40`} aria-hidden {...stylex.props(styles.trackTopSvg)}>
          <path d={`M ${CENTER_X} 0 V 6 C ${CENTER_X} 14, ${leftX} 12, ${leftX} 22`} {...stylex.props(mode === 'siding' ? styles.trackLineMuted : styles.trackLine)} />
          <path d={`M ${CENTER_X} 0 V 6 C ${CENTER_X} 14, ${rightX} 12, ${rightX} 22`} {...stylex.props(styles.trackLine)} />
        </svg>
      )}

      {/* Middle alternative switches from right entry rail onto center platform ABOVE its stop */}
      {isMid && (
        <svg viewBox={`0 0 ${RAIL_WIDTH} 40`} aria-hidden {...stylex.props(styles.trackTopSvg)}>
          <path d={`M ${rightX} 2 C ${rightX} 12, ${CENTER_X} 10, ${CENTER_X} 22`} {...stylex.props(styles.trackLine)} />
        </svg>
      )}

      {/* Middle alternative merges immediately below its stop into left exit collector (fixed y) */}
      {isMid && (
        <svg viewBox={`0 0 ${RAIL_WIDTH} 28`} aria-hidden style={{ top: `${mergeTop}px` }} {...stylex.props(styles.trackBottomSvg)}>
          <path d={`M ${CENTER_X} 0 C ${CENTER_X} 14, ${leftX} 12, ${leftX} 26`} {...stylex.props(styles.trackLine)} />
        </svg>
      )}

      {/* Compact bottom merge right below alt-last / siding stop (fixed y, identical folded in or out) */}
      {isForkBottom && (
        <svg viewBox={`0 0 ${RAIL_WIDTH} 28`} aria-hidden style={{ top: `${mergeTop}px` }} {...stylex.props(styles.trackBottomSvg)}>
          <path d={`M ${leftX} 0 C ${leftX} 10, ${CENTER_X} 8, ${CENTER_X} 20 V 28`} {...stylex.props(mode === 'siding' ? styles.trackLineMuted : styles.trackLine)} />
          <path d={`M ${rightX} 0 C ${rightX} 10, ${CENTER_X} 8, ${CENTER_X} 20 V 28`} {...stylex.props(styles.trackLine)} />
        </svg>
      )}

      {/* Subtle dotted leader connecting the station stop directly to its step header */}
      <svg viewBox={`0 0 ${RAIL_WIDTH} 44`} aria-hidden {...stylex.props(styles.trackLeaderSvg)}>
        <line x1={stopX + 10} y1={stopY} x2={RAIL_WIDTH - 2} y2={stopY} {...stylex.props(styles.trackLeader)} />
      </svg>

      {/* Station stop anchored squarely on its lane */}
      <span style={{ left: `${stopX}px`, top: `${stopY}px` }} {...stylex.props(styles.stopAnchor)}>
        {stop}
      </span>
    </div>
  )
}

function inPlace(steps: ShownStep[], removed: { ref: string; name: string }[]): StageRow[] {
  const nOf = (ref: string) => Number(ref.split('.')[1])
  const oldNumberOf = (step: ShownStep) => (step.mark === 'new' ? null : step.was_at ? nOf(step.was_at) : step.n)
  const rows: StageRow[] = steps.map((step) => ({ kind: 'step', step }))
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
}: {
  stage: { n: number; name: string; purpose: string; when: string | null; mark?: 'new' | 'changed' | null }
  steps: ShownStep[]
  removed?: { ref: string; name: string }[]
  openSteps: ReadonlySet<string>
  onToggleStep: (guid: string) => void
  onToggleStage: (guids: string[], open: boolean) => void
  stepHref?: (guid: string) => string
  onOpenHistory?: (guid: string, label: string) => void
  hasStaged?: boolean
  isRemovedStage?: boolean
}) {
  const rows = inPlace(steps, removed)
  const trackSpecs = trackSpecsOf(rows)
  const stageGuids = steps.map((step) => step.guid)
  const allOpen = stageGuids.length > 0 && stageGuids.every((guid) => openSteps.has(guid))

  return (
    <section id={stageAnchorId(stage.n)} {...stylex.props(styles.stage, isRemovedStage && styles.faded)} data-testid="stage-steps" aria-label={`stage ${stage.n}, ${stage.name}`}>
      <header {...stylex.props(styles.stageTop)}>
        <span {...stylex.props(styles.stageNumber, isRemovedStage && styles.struck)} aria-hidden>
          {stage.n}
        </span>
        <div {...stylex.props(styles.stageText)}>
          <h2 {...stylex.props(styles.stageHead)}>
            <span {...stylex.props(styles.stageName, isRemovedStage && styles.struck)}>{stage.name}</span>
            {stage.mark && (
              <span {...stylex.props(styles.mark)} data-testid="stage-mark">
                {stage.mark}
              </span>
            )}
            {isRemovedStage && (
              <span {...stylex.props(styles.mark)} data-testid="stage-mark">
                removed
              </span>
            )}
          </h2>
          {(stage.purpose || stage.when) && (
            <p {...stylex.props(styles.stagePurpose)} data-testid="stage-purpose">
              {stage.purpose && <InlineMarkdown text={stage.purpose} allowLinks />}
              {stage.when && <span {...stylex.props(styles.stageWhen)}> Only when {stage.when}.</span>}
            </p>
          )}
        </div>
        {stageGuids.length > 0 && !isRemovedStage && (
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
              <li key={`removed-${row.ref}`} {...stylex.props(styles.step, styles.faded)} data-testid="step-removed">
                <TrackRail spec={spec} stop={<GateStop kind="removed" size={18} />} />
                <div {...stylex.props(styles.removedRow, !spec.isFirst && styles.stepContentDivider)}>
                  <span {...stylex.props(styles.stepNumber)}>was {row.ref}</span>
                  <span {...stylex.props(styles.stepName, styles.struck)}>{row.name}</span>
                  <span {...stylex.props(styles.mark)}>removed</span>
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
    const headerOffset = window.innerWidth <= 960 ? 52 : 0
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
  }, [open])

  const marks = stepMarksOf(step)
  const before = step.was ?? null
  const kind = stopKindOf(step.gate, step.process.when)
  const gateBefore = before && (before.gate !== step.gate || before.when !== step.process.when) ? ` (was: ${STOP_TIPS[stopKindOf(before.gate, before.when)]})` : ''
  const instructionBefore = before && before.instruction !== step.process.instruction ? before.instruction : null
  const nameBefore = before && before.name !== step.name ? before.name : null
  const caption = firstSentencePlain(step.process.instruction)
  const applies = policySummary(step.process.rules)

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    onToggle()
  }

  return (
    <li id={stepAnchorId(step.guid)} {...stylex.props(styles.step)} data-testid="step-line" aria-label={`step ${stageN}.${step.n}, ${step.name}`}>
      <TrackRail
        spec={trackSpec}
        stop={<GateStop kind={kind} size={18} tip={`${STOP_TIPS[kind]}${step.process.when ? `: only when ${step.process.when}` : ''}${gateBefore}`} />}
      />
      <div {...stylex.props(styles.stepContent, !trackSpec.isFirst && styles.stepContentDivider)}>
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
              <h3 {...stylex.props(styles.stepName)}>{step.name}</h3>
              {trackSpec.branchLabel && <span {...stylex.props(styles.branchBadge)}>{trackSpec.branchLabel}</span>}
              {marks.map((label) => (
                <span key={label} {...stylex.props(styles.mark)} data-testid="step-mark">
                  {label}
                </span>
              ))}
            </div>
            <div {...stylex.props(styles.line1Right)}>
              <Facts process={step.process} before={before} />
              <span {...stylex.props(styles.chevron)} aria-hidden>
                <svg width="14" height="14" viewBox="0 0 14 14" {...stylex.props(styles.chevronSvg, open && styles.chevronOpen)}>
                  <path d="M5 3.5 L9 7 L5 10.5" />
                </svg>
              </span>
            </div>
          </div>
          <p {...stylex.props(styles.caption)} data-testid="step-caption">
            {caption}
          </p>
          <p {...stylex.props(styles.applies)} data-testid="step-applies">
            {applies}
          </p>
        </div>
        {open && (
          <>
            {headOutOfView && (
              <div {...stylex.props(styles.readingLine, hasStaged && styles.readingLineBelowStaged)} data-testid="reading-line">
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
            <div {...stylex.props(styles.openedBody)}>
              <div {...stylex.props(styles.block)} data-testid="step-process">
                <div {...stylex.props(styles.blockHeader)}>
                  <p {...stylex.props(styles.blockLabel)}>What it does</p>
                  <div {...stylex.props(styles.blockActions)}>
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
                  </div>
                </div>
                <Markdown text={step.process.instruction} />
                {(nameBefore || instructionBefore) && (
                  <div {...stylex.props(styles.wasBlock)}>
                    <p {...stylex.props(styles.wasLabel)}>Was</p>
                    {nameBefore && <p {...stylex.props(styles.wasName)}>{nameBefore}</p>}
                    {instructionBefore && <Markdown text={instructionBefore} dim struck />}
                  </div>
                )}
              </div>
              <Policies process={step.process} before={before} />
            </div>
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
