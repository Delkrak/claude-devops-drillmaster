import * as stylex from '@stylexjs/stylex'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import type { AfterStep, RemovedStage, StepProcess } from '../../types'
import { InlineMarkdown, Markdown, plainText } from '../../ui/Markdown'

// One stage as a box: a filled band on top (its number, name, purpose, and "open all steps"),
// then an outline of its steps, closed by default (three short lines each). A step opens in place
// into two stacked blocks: "What it does" and "Policies its work must meet", with clause numbers
// hanging in the left margin and a pinned reading line while scrolled through.

const anchored = `calc(${shape.headerHeight} + 16px)`
const hairline = { borderTopWidth: shape.borderWidth, borderTopStyle: 'solid', borderTopColor: colors.panelRule } as const

const styles = stylex.create({
  stage: {
    fontFamily: font.sans,
    color: colors.line,
    scrollMarginTop: anchored,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.panelRule,
    borderRadius: shape.radiusLg,
  },
  // The band: the only filled surface on the page, so a stage is never taken for a step.
  stageTop: {
    display: 'grid',
    gridTemplateColumns: 'max-content minmax(0, 1fr) auto',
    columnGap: space.lg,
    alignItems: 'start',
    paddingBlock: space.lg,
    paddingInline: space.xl,
    backgroundColor: 'rgb(217 222 214 / 0.07)',
    borderTopLeftRadius: shape.radiusLg,
    borderTopRightRadius: shape.radiusLg,
  },
  stageNumber: {
    fontSize: '34px',
    fontWeight: font.weightHeavy,
    lineHeight: 1,
    color: colors.dim,
    fontVariantNumeric: 'tabular-nums',
  },
  stageText: {
    display: 'grid',
    rowGap: '4px',
    minWidth: 0,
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
    display: 'grid',
    rowGap: space.xs,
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
    backgroundColor: 'transparent',
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.panelRule, ':hover': colors.dim },
    borderRadius: '15px',
    paddingBlock: space.xs,
    paddingInline: space.md,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.line}` },
    outlineOffset: '2px',
  },
  steps: {
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  step: {
    ...hairline,
    scrollMarginTop: anchored,
  },
  stepHeadButton: {
    display: 'grid',
    gridTemplateColumns: '22px minmax(0, 1fr)',
    columnGap: space.md,
    rowGap: '3px',
    alignItems: 'start',
    paddingBlock: space.md,
    paddingInline: space.xl,
    cursor: 'pointer',
    backgroundColor: { default: 'transparent', ':hover': 'rgb(217 222 214 / 0.03)' },
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.line}` },
    outlineOffset: '-2px',
  },
  removedRow: {
    display: 'grid',
    gridTemplateColumns: '22px minmax(0, 1fr)',
    columnGap: space.md,
    alignItems: 'center',
    paddingBlock: space.md,
    paddingInline: space.xl,
  },
  stopCell: {
    display: 'flex',
    justifyContent: 'center',
    paddingTop: '2px',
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
    color: colors.dim,
    fontSize: font.sizeSm,
    fontWeight: font.weightBold,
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
    gridColumnStart: 2,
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
    gridColumnStart: 2,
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
  // Pinned reading line: takes 0 flow height (36px + -36px) so it never shifts scroll position,
  // and sticks under the 52px page header until this step's <li> ends.
  readingLine: {
    position: 'sticky',
    top: shape.headerHeight,
    zIndex: 3,
    height: '36px',
    marginBottom: '-36px',
    display: 'flex',
    alignItems: 'center',
    gap: space.sm,
    paddingInline: space.xl,
    backgroundColor: colors.ground,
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
  stepHeadOpen: {
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.rule,
  },
  openedBody: {
    paddingTop: space.lg,
    paddingBottom: space.xl,
    paddingLeft: '58px',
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
  blockLabel: {
    margin: 0,
    color: colors.dim,
    fontSize: '11.5px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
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
  checkedByLabel: {
    margin: 0,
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
    alignItems: 'center',
    gap: space.sm,
  },
  fact: {
    display: 'inline-flex',
    color: colors.dim,
    cursor: 'help',
    borderRadius: '3px',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.line}` },
    outlineOffset: '2px',
  },
  factChanged: {
    color: colors.line,
  },
  factGlyph: {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '1.4px',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  },
  stopButton: {
    display: 'inline-flex',
    cursor: 'help',
    borderRadius: '3px',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.line}` },
    outlineOffset: '2px',
  },
  faded: {
    opacity: 0.45,
  },
  struck: {
    textDecoration: 'line-through',
  },
  // The overview's symbols (matching ui/workflow/marks.tsx and ui/workflow/Key.tsx).
  stopAlways: { fill: colors.line },
  stopIf: { fill: colors.ground, stroke: colors.line, strokeWidth: '2px' },
  stopApprove: { fill: colors.ground, stroke: colors.sand, strokeWidth: '2.2px', strokeLinejoin: 'round' },
  reviewRing: { fill: colors.ground, stroke: colors.line, strokeWidth: '1.6px' },
  reviewCore: { fill: colors.line },
  stopRemoved: { fill: colors.ground, stroke: colors.dim, strokeWidth: '1.6px', strokeDasharray: '3 3' },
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
    <span data-tip={explained} aria-label={plainText(explained)} role="img" tabIndex={0} data-kind={kind} {...stylex.props(styles.stopButton)}>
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

/** The small glyph of a fact about a step; its words are in its tip. */
function Fact({ kind, tip, changed }: { kind: FactKind; tip: string; changed: boolean }) {
  return (
    <span data-tip={tip} aria-label={plainText(tip)} role="img" tabIndex={0} data-testid="step-fact" data-fact={kind} {...stylex.props(styles.fact, changed && styles.factChanged)}>
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden {...stylex.props(styles.factGlyph)}>
        {kind === 'report' && (
          <>
            <rect x="3" y="1.5" width="10" height="13" rx="1.5" />
            <path d="M5.5 5.5 H10.5 M5.5 8 H10.5 M5.5 10.5 H8.5" />
          </>
        )}
        {kind === 'skip' && <path d="M2 11 C3 5 9 4 12 8 M12 8 L12.5 4.5 M12 8 L8.6 8.4 M13.5 13 H2" />}
        {kind === 'update' && <path d="M12.5 6 A5 5 0 1 0 13 9.5 M12.8 2.5 V6 H9.3" />}
        {kind === 'input' && (
          <>
            <path d="M2.5 4.5 H13.5 M2.5 11.5 H13.5" />
            <circle cx="6" cy="4.5" r="1.8" />
            <circle cx="10.5" cy="11.5" r="1.8" />
          </>
        )}
      </svg>
    </span>
  )
}

export interface ShownStep {
  n: number
  guid: string
  name: string
  gate: StepProcess['gate']
  process: StepProcess
  mark?: AfterStep['mark']
  was_at?: string | null
  was?: AfterStep['was']
}

/** Staged change marks for a step; a step that changed and moved carries both as two marks. */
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

// A tip is inline markdown: the input's name and values are literal, so they go in code spans.
const setsOf = (process: StepProcess) =>
  process.inputs.map((input) => `Sets \`${input.name}\` (${input.options.map((option) => `\`${option.value}\``).join(' or ')}), by ${BY_WORDS[input.by] ?? input.by}: ${input.instruction}`).join(' ')

/** Everything about a step but what it does and its policies: glyphs, with their words in tips. */
function factsOf(process: StepProcess): { kind: FactKind; tip: string }[] {
  const facts: { kind: FactKind; tip: string }[] = []
  if (process.report.length) facts.push({ kind: 'report', tip: `Reports ${process.report.join(', ')}` })
  if (process.inputs.length) facts.push({ kind: 'input', tip: setsOf(process) })
  if (process.skippable) facts.push({ kind: 'skip', tip: process.skippable === 'owner' ? 'Skippable: you decide' : `Skippable: ${BY_WORDS[process.skippable]} decides` })
  if (process.update) facts.push({ kind: 'update', tip: `Updates: ${UPDATE_WORDS[process.update]}` })
  return facts
}

/** A step's facts, each marked when the staged change changed it, with what it was in its tip. */
function Facts({ process, before }: { process: StepProcess; before: StepProcess | null }) {
  const now = factsOf(process)
  const was = before ? factsOf(before) : null
  const shown = [...now, ...(was ?? []).filter((old) => !now.some((fact) => fact.kind === old.kind)).map((old) => ({ kind: old.kind, tip: `No longer: ${old.tip}`, gone: true }))]
  if (shown.length === 0) return null
  return (
    <span {...stylex.props(styles.facts)}>
      {shown.map((fact) => {
        const old = was?.find((candidate) => candidate.kind === fact.kind)
        const changed = was !== null && (!old || old.tip !== fact.tip)
        const tip = !changed || 'gone' in fact ? fact.tip : old ? `${fact.tip} (was: ${old.tip})` : `${fact.tip} (new in the staged change)`
        return <Fact key={fact.kind} kind={fact.kind} tip={tip} changed={changed} />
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

/** The policies a step's work must meet: numbered clauses under each policy's name, with "Checked by" under each rule. */
function Policies({ process, before }: { process: StepProcess; before: StepProcess | null }) {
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
                        <Markdown text={rule.rule} dim struck process />
                        <CheckedBy text={rule.verified_by} was={null} />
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
                      <Markdown text={rule.rule} emphasizeFirstSentence process />
                      {oldText && (
                        <div {...stylex.props(styles.wasBlock)}>
                          <p {...stylex.props(styles.wasLabel)}>Was</p>
                          <Markdown text={oldText} dim struck process />
                        </div>
                      )}
                      <CheckedBy text={rule.verified_by} was={oldChecked} />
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

/** How a rule is checked: on the line after "Checked by" when it is one line, else as a whole block under it. */
function CheckedBy({ text, was }: { text: string; was: string | null }) {
  const oneLine = !text.includes('\n') && (was === null || !was.includes('\n'))
  if (oneLine) {
    return (
      <p {...stylex.props(styles.checkedBy)} data-testid="rule-checked-by">
        Checked by <InlineMarkdown text={text} whole links />
        {was !== null && (
          <>
            {' (was: '}
            <InlineMarkdown text={was} whole links />)
          </>
        )}
      </p>
    )
  }
  return (
    <div {...stylex.props(styles.checkedBy)} data-testid="rule-checked-by">
      <p {...stylex.props(styles.checkedByLabel)}>Checked by</p>
      <Markdown text={text} />
      {was !== null && (
        <div {...stylex.props(styles.wasBlock)}>
          <p {...stylex.props(styles.wasLabel)}>Was</p>
          <Markdown text={was} dim struck />
        </div>
      )}
    </div>
  )
}

/** The steps after the change, with each removed step where it was on the workflow now. */
function inPlace(steps: ShownStep[], removed: { ref: string; name: string }[]) {
  const nOf = (ref: string) => Number(ref.split('.')[1])
  const oldNumberOf = (step: ShownStep) => (step.mark === 'new' ? null : step.was_at ? nOf(step.was_at) : step.n)
  type Row = { kind: 'step'; step: ShownStep } | { kind: 'removed'; ref: string; name: string }
  const rows: Row[] = steps.map((step) => ({ kind: 'step', step }))
  for (const gone of [...removed].sort((a, b) => nOf(a.ref) - nOf(b.ref))) {
    const next = rows.findIndex((row) => row.kind === 'step' && (oldNumberOf(row.step) ?? 0) > nOf(gone.ref))
    rows.splice(next === -1 ? rows.length : next, 0, { kind: 'removed', ...gone })
  }
  return rows
}

/** A stage: the band with its name and what it does, then an outline of its steps. */
export function StageSteps({
  stage,
  steps,
  removed = [],
  openSteps,
  onToggleStep,
  onToggleStage,
  isRemovedStage = false,
}: {
  stage: { n: number; name: string; purpose: string; when: string | null; mark?: 'new' | 'changed' | null }
  steps: ShownStep[]
  removed?: { ref: string; name: string }[]
  openSteps: ReadonlySet<string>
  onToggleStep: (guid: string) => void
  onToggleStage: (guids: string[], open: boolean) => void
  isRemovedStage?: boolean
}) {
  const rows = inPlace(steps, removed)
  const stageGuids = steps.map((step) => step.guid)
  const allOpen = stageGuids.length > 0 && stageGuids.every((guid) => openSteps.has(guid))

  return (
    <section id={stageAnchorId(stage.n)} {...stylex.props(styles.stage, isRemovedStage && styles.faded)} data-testid="stage-steps" aria-label={plainText(`stage ${stage.n}, ${stage.name}`)}>
      <header {...stylex.props(styles.stageTop)}>
        <span {...stylex.props(styles.stageNumber, isRemovedStage && styles.struck)} aria-hidden>
          {stage.n}
        </span>
        <div {...stylex.props(styles.stageText)}>
          <h2 {...stylex.props(styles.stageHead)}>
            <span {...stylex.props(styles.stageName, isRemovedStage && styles.struck)}>
              <InlineMarkdown text={stage.name} />
            </span>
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
            <div {...stylex.props(styles.stagePurpose)} data-testid="stage-purpose">
              {stage.purpose && <Markdown text={stage.purpose} />}
              {stage.when && <span {...stylex.props(styles.stageWhen)}>Only when {stage.when}.</span>}
            </div>
          )}
        </div>
        {stageGuids.length > 0 && !isRemovedStage && (
          <button type="button" onClick={() => onToggleStage(stageGuids, !allOpen)} {...stylex.props(styles.toggleAll)}>
            {allOpen ? 'close all steps' : 'open all steps'}
          </button>
        )}
      </header>
      <ol {...stylex.props(styles.steps)}>
        {rows.map((row) =>
          row.kind === 'removed' ? (
            <li key={`removed-${row.ref}`} {...stylex.props(styles.step, styles.faded)} data-testid="step-removed">
              <div {...stylex.props(styles.removedRow)}>
                <span {...stylex.props(styles.stopCell)}>
                  <GateStop kind="removed" size={18} />
                </span>
                <div {...stylex.props(styles.line1Left)}>
                  <span {...stylex.props(styles.stepNumber)}>was {row.ref}</span>
                  <span {...stylex.props(styles.stepName, styles.struck)}>
                    <InlineMarkdown text={row.name} />
                  </span>
                  <span {...stylex.props(styles.mark)}>removed</span>
                </div>
              </div>
            </li>
          ) : (
            <StepRow
              key={row.step.guid}
              stageN={stage.n}
              stageName={stage.name}
              step={row.step}
              open={openSteps.has(row.step.guid)}
              onToggle={() => onToggleStep(row.step.guid)}
            />
          ),
        )}
      </ol>
    </section>
  )
}

function StepRow({
  stageN,
  stageName,
  step,
  open,
  onToggle,
}: {
  stageN: number
  stageName: string
  step: ShownStep
  open: boolean
  onToggle: () => void
}) {
  const headRef = useRef<HTMLDivElement>(null)
  const [headOutOfView, setHeadOutOfView] = useState(false)

  useEffect(() => {
    if (!open) {
      setHeadOutOfView(false)
      return
    }
    const element = headRef.current
    if (!element) return
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (!entry) return
        setHeadOutOfView(!entry.isIntersecting && entry.boundingClientRect.bottom <= 52)
      },
      { rootMargin: '-52px 0px 0px 0px', threshold: 0 },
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
    const applies = policySummary(step.process.rules)

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    onToggle()
  }

  return (
    <li id={stepAnchorId(step.guid)} {...stylex.props(styles.step)} data-testid="step-line" aria-label={plainText(`step ${stageN}.${step.n}, ${step.name}`)}>
      <div ref={headRef} role="button" tabIndex={0} aria-expanded={open} onClick={onToggle} onKeyDown={onKeyDown} {...stylex.props(styles.stepHeadButton, open && styles.stepHeadOpen)}>
        <span {...stylex.props(styles.stopCell)}>
          <GateStop kind={kind} size={18} tip={`${STOP_TIPS[kind]}${step.process.when ? `: only when ${step.process.when}` : ''}${gateBefore}`} />
        </span>
        <div {...stylex.props(styles.line1)}>
          <div {...stylex.props(styles.line1Left)}>
            <span {...stylex.props(styles.stepNumber)}>
              {stageN}.{step.n}
            </span>
            <h3 {...stylex.props(styles.stepName)}>
              <InlineMarkdown text={step.name} />
            </h3>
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
          <InlineMarkdown text={step.process.instruction} />
        </p>
        <p {...stylex.props(styles.applies)} data-testid="step-applies">
          {applies}
        </p>
      </div>
      {open && (
        <>
          {headOutOfView && (
            <div {...stylex.props(styles.readingLine)} data-testid="reading-line">
              <span {...stylex.props(styles.readingStage)}>
                {stageN} <InlineMarkdown text={stageName} />
              </span>
              <span {...stylex.props(styles.readingSep)} aria-hidden>
                &gt;
              </span>
              <span {...stylex.props(styles.readingStep)}>
                {stageN}.{step.n} <InlineMarkdown text={step.name} />
              </span>
            </div>
          )}
          <div {...stylex.props(styles.openedBody)}>
            <div {...stylex.props(styles.block)} data-testid="step-process">
              <p {...stylex.props(styles.blockLabel)}>What it does</p>
              <Markdown text={step.process.instruction} process />
              {(nameBefore || instructionBefore) && (
                <div {...stylex.props(styles.wasBlock)}>
                  <p {...stylex.props(styles.wasLabel)}>Was</p>
                  {nameBefore && (
                    <p {...stylex.props(styles.wasName)}>
                      <InlineMarkdown text={nameBefore} />
                    </p>
                  )}
                  {instructionBefore && <Markdown text={instructionBefore} dim struck process />}
                </div>
              )}
            </div>
            <Policies process={step.process} before={before} />
          </div>
        </>
      )}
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
