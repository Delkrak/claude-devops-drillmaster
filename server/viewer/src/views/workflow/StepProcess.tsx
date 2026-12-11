import * as stylex from '@stylexjs/stylex'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import type { AfterStep, RemovedStage, StepProcess, ToolCaptureLine } from '../../types'

// The process, in three levels that never look alike: a stage is a chapter (its name and what it
// does), a step is a card (what it does), and a step's policies are the card's footer (what its work
// must meet). Everything else about a step is a glyph with its words in its tip.

const anchored = `calc(${shape.headerHeight} + 16px)`

const styles = stylex.create({
  // Three levels, each with a look nothing else uses. A stage is a chapter: a heading and a lead
  // paragraph on the page, never boxed. A step is a card. A step's policies are the card's footer.
  stage: { fontFamily: font.sans, color: colors.line, scrollMarginTop: anchored, display: 'grid', rowGap: space.lg, paddingTop: space.xxl, borderTopWidth: shape.borderWidth, borderTopStyle: 'solid', borderTopColor: colors.panelRule },
  stageTop: { display: 'grid', rowGap: space.sm },
  stageHead: { display: 'flex', alignItems: 'baseline', gap: space.md, margin: 0 },
  stageLabel: { color: colors.dim, fontSize: '11.5px', fontWeight: font.weightHeavy, letterSpacing: '0.08em', textTransform: 'uppercase' },
  stageName: { fontSize: '28px', fontWeight: font.weightHeavy, lineHeight: 1.1 },
  stagePurpose: { margin: 0, color: colors.line, fontSize: '19px', fontWeight: font.weightMedium, lineHeight: 1.4, maxWidth: '52ch' },
  stageWhen: { color: colors.dim },
  steps: { margin: 0, padding: 0, listStyle: 'none', display: 'grid', rowGap: space.md },
  card: {
    scrollMarginTop: anchored,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.panelRule,
    borderRadius: shape.radiusLg,
    backgroundColor: 'rgb(217 222 214 / 0.03)',
    overflow: 'hidden',
  },
  cardRemoved: { borderStyle: 'dashed', backgroundColor: 'transparent', opacity: 0.5 },
  cardBody: { display: 'grid', rowGap: space.xs, paddingBlock: space.lg, paddingInline: space.lg },
  head: { display: 'flex', alignItems: 'center', gap: space.sm, margin: 0, fontSize: font.sizeLg, fontWeight: font.weightHeavy, lineHeight: 1.3 },
  number: { color: colors.dim, fontWeight: font.weightBold, fontVariantNumeric: 'tabular-nums', fontSize: font.sizeMd },
  mark: { color: colors.line, fontSize: '11px', fontWeight: font.weightHeavy, letterSpacing: '0.08em', textTransform: 'uppercase', borderWidth: shape.borderWidth, borderStyle: 'solid', borderColor: colors.dim, borderRadius: '4px', paddingInline: '5px', paddingBlock: '1px', marginLeft: space.xs },
  work: { margin: 0, paddingLeft: '32px', fontSize: font.sizeMd, lineHeight: 1.5, maxWidth: '64ch', color: colors.line },
  old: { display: 'block', color: colors.dim, textDecoration: 'line-through', fontSize: font.sizeSm },
  oldInline: { color: colors.dim, textDecoration: 'line-through', fontSize: font.sizeSm, fontWeight: font.weightBold },
  facts: { display: 'inline-flex', gap: space.sm, marginLeft: 'auto', alignSelf: 'center' },
  fact: { display: 'inline-flex', color: colors.dim, cursor: 'help', borderRadius: '3px', outline: { default: 'none', ':focus-visible': `2px solid ${colors.line}` } },
  factChanged: { color: colors.line },
  factGlyph: { fill: 'none', stroke: 'currentColor', strokeWidth: '1.4px', strokeLinecap: 'round', strokeLinejoin: 'round' },
  // The policies: the card's footer, one rule a line, what it asks first and its policy after.
  policies: { borderTopWidth: shape.borderWidth, borderTopStyle: 'solid', borderTopColor: colors.panelRule, backgroundColor: 'rgb(0 0 0 / 0.22)', paddingBlock: space.md, paddingInline: space.lg, display: 'grid', rowGap: space.sm },
  policiesLabel: { margin: 0, color: colors.dim, fontSize: '11.5px', fontWeight: font.weightHeavy, letterSpacing: '0.08em', textTransform: 'uppercase' },
  rules: { margin: 0, padding: 0, listStyle: 'none', display: 'grid', rowGap: space.sm },
  rule: { display: 'grid', gridTemplateColumns: '16px minmax(0, 1fr) max-content', alignItems: 'baseline', columnGap: space.sm, fontSize: font.sizeMd, lineHeight: 1.4, cursor: 'help', borderRadius: '3px', outline: { default: 'none', ':focus-visible': `2px solid ${colors.line}` } },
  ruleBox: { width: '11px', height: '11px', borderWidth: '1.5px', borderStyle: 'solid', borderColor: colors.dim, borderRadius: '3px', alignSelf: 'center' },
  ruleText: { fontWeight: font.weightBold },
  rulePolicy: { color: colors.dim, fontSize: font.sizeSm, fontWeight: font.weightBold, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' },
  noRules: { color: colors.dim, fontSize: font.sizeSm },
  faded: { opacity: 0.45 },
  struck: { textDecoration: 'line-through' },
  captures: { fontFamily: font.sans, color: colors.line, display: 'grid', rowGap: space.sm, paddingTop: space.xxl, borderTopWidth: shape.borderWidth, borderTopStyle: 'solid', borderTopColor: colors.rule, scrollMarginTop: anchored },
  capture: { display: 'grid', gridTemplateColumns: 'max-content minmax(0, 1fr)', columnGap: space.md, fontSize: font.sizeSm },
  code: { fontFamily: 'ui-monospace, monospace', fontSize: font.sizeSm, color: colors.dim },
  // The overview's symbols.
  stopAlways: { fill: colors.line },
  stopIf: { fill: colors.ground, stroke: colors.line, strokeWidth: '2px' },
  stopApprove: { fill: colors.sand },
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

/** A step's stop: the overview's symbol for its gate, explained on hover. */
export function GateStop({ kind, size = 24, tip }: { kind: StopKind; size?: number; tip?: string }) {
  const explained = tip ?? STOP_TIPS[kind]
  return (
    <svg width={size} height={size} viewBox="-12 -12 24 24" data-tip={explained} aria-label={explained} role="img" data-kind={kind}>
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
  )
}

type FactKind = 'report' | 'skip' | 'update' | 'input'

/** The small glyph of a fact about a step; its words are in its tip. */
function Fact({ kind, tip, changed }: { kind: FactKind; tip: string; changed: boolean }) {
  return (
    <span data-tip={tip} aria-label={tip} role="img" tabIndex={0} data-testid="step-fact" data-fact={kind} {...stylex.props(styles.fact, changed && styles.factChanged)}>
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

export const markWords = (step: ShownStep) =>
  step.mark === 'new' ? 'new' : step.mark === 'changed' ? `changed${step.was_at ? `, was ${step.was_at}` : ''}` : step.mark === 'moved' ? `moved from ${step.was_at}` : null

const ruleKey = (rule: StepProcess['rules'][number]) => `${rule.ref}|${rule.rule}|${rule.verified_by}`

const setsOf = (process: StepProcess) =>
  process.inputs.map((input) => `Sets ${input.name} (${input.options.map((option) => option.value).join(' or ')}), by ${BY_WORDS[input.by] ?? input.by}: ${input.instruction}`).join(' ')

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

/** A step's policies, as the footer of its card: each rule it must meet, its policy after it, how it is checked in its tip. */
function Policies({ process, before }: { process: StepProcess; before: StepProcess | null }) {
  const removedRules = before ? before.rules.filter((rule) => !process.rules.some((now) => ruleKey(now) === ruleKey(rule))) : []
  const newRules = new Set(before ? process.rules.filter((rule) => !before.rules.some((old) => ruleKey(old) === ruleKey(rule))).map(ruleKey) : [])
  const rows = [...process.rules.map((rule) => ({ rule, gone: false })), ...removedRules.map((rule) => ({ rule, gone: true }))]
  return (
    <div {...stylex.props(styles.policies)} data-testid="step-policies">
      <p {...stylex.props(styles.policiesLabel)}>Must meet</p>
      {rows.length === 0 ? (
        <span {...stylex.props(styles.noRules)}>No policy: the gate alone decides.</span>
      ) : (
        <ul {...stylex.props(styles.rules)} aria-label="policies">
          {rows.map(({ rule, gone }) => (
            <li key={`${gone ? 'gone' : 'now'}-${ruleKey(rule)}`} data-tip={`Checked by ${rule.verified_by}`} tabIndex={0} {...stylex.props(styles.rule, gone && styles.faded)} data-testid="rule">
              <span aria-hidden {...stylex.props(styles.ruleBox)} />
              <span>
                {gone ? <del {...stylex.props(styles.ruleText)}>{rule.rule}</del> : <span {...stylex.props(styles.ruleText)}>{rule.rule}</span>}
                {newRules.has(ruleKey(rule)) && <span {...stylex.props(styles.mark)}>new</span>}
                {gone && <span {...stylex.props(styles.mark)}>removed</span>}
              </span>
              <span {...stylex.props(styles.rulePolicy)} data-testid="rule-policy">
                {rule.policy} {rule.id}
              </span>
            </li>
          ))}
        </ul>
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

/** A stage of the process: a chapter heading and what it does, then its steps as cards. */
export function StageSteps({ stage, steps, removed = [] }: { stage: { n: number; name: string; purpose: string; when: string | null; mark?: 'new' | 'changed' | null }; steps: ShownStep[]; removed?: { ref: string; name: string }[] }) {
  return (
    <section id={stageAnchorId(stage.n)} {...stylex.props(styles.stage)} data-testid="stage-steps" aria-label={`stage ${stage.n}, ${stage.name}`}>
      <header {...stylex.props(styles.stageTop)}>
        <h2 {...stylex.props(styles.stageHead)}>
          <span {...stylex.props(styles.stageLabel)}>Stage {stage.n}</span>
          <span {...stylex.props(styles.stageName)}>{stage.name}</span>
          {stage.mark && (
            <span {...stylex.props(styles.mark)} data-testid="stage-mark">
              {stage.mark}
            </span>
          )}
        </h2>
        {(stage.purpose || stage.when) && (
          <p {...stylex.props(styles.stagePurpose)} data-testid="stage-purpose">
            {stage.purpose}
            {stage.when && <span {...stylex.props(styles.stageWhen)}> Only when {stage.when}.</span>}
          </p>
        )}
      </header>
      <ol {...stylex.props(styles.steps)}>
        {inPlace(steps, removed).map((row) =>
          row.kind === 'removed' ? (
            <li key={`removed-${row.ref}`} {...stylex.props(styles.card, styles.cardRemoved)} data-testid="step-removed">
              <div {...stylex.props(styles.cardBody)}>
                <h3 {...stylex.props(styles.head)}>
                  <GateStop kind="removed" />
                  <span {...stylex.props(styles.number)}>{row.ref}</span>
                  <span {...stylex.props(styles.struck)}>{row.name}</span>
                  <span {...stylex.props(styles.mark)}>removed</span>
                </h3>
              </div>
            </li>
          ) : (
            <StepRow key={row.step.guid} stageN={stage.n} step={row.step} />
          ),
        )}
      </ol>
    </section>
  )
}

function StepRow({ stageN, step }: { stageN: number; step: ShownStep }) {
  const mark = markWords(step)
  const before = step.was ?? null
  const kind = stopKindOf(step.gate, step.process.when)
  const gateBefore = before && before.gate !== step.gate ? ` (was: ${STOP_TIPS[stopKindOf(before.gate, before.when)]})` : ''
  const instructionBefore = before && before.instruction !== step.process.instruction ? before.instruction : null
  return (
    <li id={stepAnchorId(step.guid)} {...stylex.props(styles.card)} data-testid="step-line" aria-label={`step ${stageN}.${step.n}, ${step.name}`}>
      <div {...stylex.props(styles.cardBody)}>
        <h3 {...stylex.props(styles.head)}>
          <GateStop kind={kind} tip={`${STOP_TIPS[kind]}${step.process.when ? `: only when ${step.process.when}` : ''}${gateBefore}`} />
          <span {...stylex.props(styles.number)}>
            {stageN}.{step.n}
          </span>
          {before && before.name !== step.name && <del {...stylex.props(styles.oldInline)}>{before.name}</del>}
          <span>{step.name}</span>
          {mark && (
            <span {...stylex.props(styles.mark)} data-testid="step-mark">
              {mark}
            </span>
          )}
          <Facts process={step.process} before={before} />
        </h3>
        <p {...stylex.props(styles.work)} data-testid="step-process">
          {instructionBefore && <del {...stylex.props(styles.old)}>{instructionBefore}</del>}
          {step.process.instruction}
        </p>
      </div>
      <Policies process={step.process} before={before} />
    </li>
  )
}

/** The stages the staged change takes out, with their steps, struck through. */
export function RemovedStages({ stages }: { stages: RemovedStage[] }) {
  return stages.map((stage) => (
    <div key={`removed-${stage.n}`} data-testid="stage-removed">
      <StageSteps stage={{ n: stage.n, name: stage.name, purpose: 'Removed by the staged change, with its steps.', when: null, mark: null }} steps={[]} removed={stage.steps} />
    </div>
  ))
}

/** The workflow's tool captures: what the traces keep of a command's output. */
export function ToolCaptures({ captures }: { captures: ToolCaptureLine[] }) {
  if (captures.length === 0) return null
  return (
    <section id="tool-captures" {...stylex.props(styles.captures)} data-testid="tool-captures" aria-label="tool captures">
      <h2 {...stylex.props(styles.stageHead)}>
        <span {...stylex.props(styles.stageLabel)}>Tool captures</span>
      </h2>
      <p {...stylex.props(styles.stagePurpose)}>What a step's trace keeps of a command's output.</p>
      {captures.map((capture) => (
        <div key={capture.name} {...stylex.props(styles.capture)}>
          <span>{capture.name}</span>
          <span {...stylex.props(styles.code)}>{`${capture.command}  →  ${capture.keep}`}</span>
        </div>
      ))}
    </section>
  )
}
