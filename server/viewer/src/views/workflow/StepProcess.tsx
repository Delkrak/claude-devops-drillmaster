import * as stylex from '@stylexjs/stylex'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import type { AfterStep, RemovedStage, StepProcess, ToolCaptureLine } from '../../types'

// The process as a sheet per stage. Where a thing sits says what it is: the stage is the band on top
// (its name and what it does), each step is a row, what the step does is the row's left column and the
// policies its work must meet are its right column. Everything else is a glyph with its words in a tip.

const anchored = `calc(${shape.headerHeight} + 16px)`
const NARROW = '@media (max-width: 720px)'
const COLUMNS = 'minmax(0, 1.25fr) minmax(0, 1fr)'
const hairline = { borderTopWidth: shape.borderWidth, borderTopStyle: 'solid', borderTopColor: colors.panelRule } as const

const styles = stylex.create({
  stage: { fontFamily: font.sans, color: colors.line, scrollMarginTop: anchored, borderWidth: shape.borderWidth, borderStyle: 'solid', borderColor: colors.panelRule, borderRadius: shape.radiusLg, overflow: 'hidden' },
  // The band: the only filled surface on the page, so a stage is never taken for a step.
  stageTop: { display: 'grid', gridTemplateColumns: 'max-content minmax(0, 1fr)', columnGap: space.lg, alignItems: 'start', paddingBlock: space.lg, paddingInline: space.xl, backgroundColor: 'rgb(217 222 214 / 0.07)' },
  stageNumber: { fontSize: '34px', fontWeight: font.weightHeavy, lineHeight: 1, color: colors.dim, fontVariantNumeric: 'tabular-nums' },
  stageText: { display: 'grid', rowGap: '2px' },
  stageHead: { display: 'flex', alignItems: 'baseline', gap: space.sm, margin: 0 },
  stageLabel: { color: colors.dim, fontSize: '11.5px', fontWeight: font.weightHeavy, letterSpacing: '0.08em', textTransform: 'uppercase' },
  stageName: { fontSize: '22px', fontWeight: font.weightHeavy, lineHeight: 1.2 },
  stagePurpose: { margin: 0, color: colors.line, fontSize: font.sizeMd, lineHeight: 1.45 },
  capturesNote: { margin: 0, color: colors.dim, fontSize: font.sizeSm },
  stageWhen: { color: colors.dim },
  columns: { ...hairline, display: { default: 'grid', [NARROW]: 'none' }, gridTemplateColumns: COLUMNS },
  columnName: { paddingBlock: space.sm, paddingInline: space.xl, color: colors.dim, fontSize: '11.5px', fontWeight: font.weightHeavy, letterSpacing: '0.08em', textTransform: 'uppercase' },
  steps: { margin: 0, padding: 0, listStyle: 'none' },
  step: { ...hairline, scrollMarginTop: anchored, display: 'grid', gridTemplateColumns: { default: COLUMNS, [NARROW]: 'minmax(0, 1fr)' } },
  does: { display: 'grid', gridTemplateColumns: '24px minmax(0, 1fr)', columnGap: space.md, rowGap: space.xs, alignContent: 'start', paddingBlock: space.lg, paddingInline: space.xl },
  stopCell: { display: 'flex', justifyContent: 'center', paddingTop: '1px' },
  head: { display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.sm, rowGap: '2px', margin: 0, fontSize: font.sizeMd, fontWeight: font.weightHeavy, lineHeight: 1.35 },
  number: { color: colors.dim, fontWeight: font.weightBold, fontVariantNumeric: 'tabular-nums' },
  mark: { color: colors.line, fontSize: '11px', fontWeight: font.weightHeavy, letterSpacing: '0.08em', textTransform: 'uppercase', borderWidth: shape.borderWidth, borderStyle: 'solid', borderColor: colors.dim, borderRadius: '4px', paddingInline: '5px', paddingBlock: '1px' },
  work: { margin: 0, gridColumnStart: 2, fontSize: '14px', lineHeight: 1.5, color: colors.line },
  factsRow: { gridColumnStart: 2, paddingTop: space.xs },
  old: { display: 'block', color: colors.dim, textDecoration: 'line-through', fontSize: font.sizeSm },
  oldInline: { color: colors.dim, textDecoration: 'line-through', fontSize: font.sizeSm, fontWeight: font.weightBold },
  facts: { display: 'inline-flex', gap: space.sm },
  fact: { display: 'inline-flex', color: colors.dim, cursor: 'help', borderRadius: '3px', outline: { default: 'none', ':focus-visible': `2px solid ${colors.line}` } },
  factChanged: { color: colors.line },
  factGlyph: { fill: 'none', stroke: 'currentColor', strokeWidth: '1.4px', strokeLinecap: 'round', strokeLinejoin: 'round' },
  // The policies lane: the right column of every step, a shade darker, its rules ticked.
  policies: {
    display: 'grid',
    rowGap: space.md,
    alignContent: 'start',
    paddingBlock: space.lg,
    paddingInline: space.xl,
    backgroundColor: 'rgb(0 0 0 / 0.25)',
    borderLeftWidth: { default: shape.borderWidth, [NARROW]: 0 },
    borderLeftStyle: 'solid',
    borderLeftColor: colors.panelRule,
    borderTopWidth: { default: 0, [NARROW]: shape.borderWidth },
    borderTopStyle: 'solid',
    borderTopColor: colors.panelRule,
  },
  policy: { display: 'grid', rowGap: space.xs },
  policyName: { margin: 0, color: colors.dim, fontSize: '11.5px', fontWeight: font.weightHeavy, letterSpacing: '0.08em', textTransform: 'uppercase' },
  rules: { margin: 0, padding: 0, listStyle: 'none', display: 'grid', rowGap: space.xs },
  rule: { display: 'grid', gridTemplateColumns: '16px minmax(0, 1fr)', columnGap: space.sm, alignItems: 'start', fontSize: '14px', lineHeight: 1.45, cursor: 'help', borderRadius: '3px', outline: { default: 'none', ':focus-visible': `2px solid ${colors.line}` } },
  tick: { marginTop: '3px', fill: 'none', stroke: colors.line, strokeWidth: '1.8px', strokeLinecap: 'round', strokeLinejoin: 'round' },
  noRules: { color: colors.notReached, fontSize: font.sizeMd, fontWeight: font.weightHeavy },
  faded: { opacity: 0.45 },
  struck: { textDecoration: 'line-through' },
  captures: { fontFamily: font.sans, color: colors.line, display: 'grid', rowGap: space.sm, paddingTop: space.lg, borderTopWidth: shape.borderWidth, borderTopStyle: 'solid', borderTopColor: colors.rule, scrollMarginTop: anchored },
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

/** The policies a step's work must meet: its rules, ticked, under their policy's name. How a rule is checked is in its tip. */
function Policies({ process, before }: { process: StepProcess; before: StepProcess | null }) {
  const removedRules = before ? before.rules.filter((rule) => !process.rules.some((now) => ruleKey(now) === ruleKey(rule))) : []
  const newRules = new Set(before ? process.rules.filter((rule) => !before.rules.some((old) => ruleKey(old) === ruleKey(rule))).map(ruleKey) : [])
  const rows = [...process.rules.map((rule) => ({ rule, gone: false })), ...removedRules.map((rule) => ({ rule, gone: true }))]
  const policies = [...new Set(rows.map((row) => row.rule.policy))]
  return (
    <div {...stylex.props(styles.policies)} data-testid="step-policies" aria-label="policies its work must meet">
      {rows.length === 0 && (
        <span {...stylex.props(styles.noRules)} data-tip="No policy: the gate alone decides" aria-label="No policy: the gate alone decides" role="img" tabIndex={0}>
          –
        </span>
      )}
      {policies.map((policy) => (
        <div key={policy} {...stylex.props(styles.policy)}>
          <p {...stylex.props(styles.policyName)} data-testid="policy-name">
            {policy}
          </p>
          <ul {...stylex.props(styles.rules)} aria-label={`${policy} rules`}>
            {rows
              .filter((row) => row.rule.policy === policy)
              .map(({ rule, gone }) => (
                <li key={`${gone ? 'gone' : 'now'}-${ruleKey(rule)}`} data-tip={`${rule.policy} ${rule.id}. Checked by ${rule.verified_by}`} tabIndex={0} {...stylex.props(styles.rule, gone && styles.faded)} data-testid="rule">
                  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden {...stylex.props(styles.tick)}>
                    {gone ? <path d="M3 7 H11" /> : <path d="M2.5 7.5 L5.8 10.5 L11.5 3.5" />}
                  </svg>
                  <span>
                    {gone ? <del>{rule.rule}</del> : rule.rule}
                    {newRules.has(ruleKey(rule)) && <> <span {...stylex.props(styles.mark)}>new</span></>}
                    {gone && <> <span {...stylex.props(styles.mark)}>removed</span></>}
                  </span>
                </li>
              ))}
          </ul>
        </div>
      ))}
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

/** A stage: the band with its name and what it does, then its steps as rows: what each does, and the policies its work must meet. */
export function StageSteps({ stage, steps, removed = [] }: { stage: { n: number; name: string; purpose: string; when: string | null; mark?: 'new' | 'changed' | null }; steps: ShownStep[]; removed?: { ref: string; name: string }[] }) {
  const rows = inPlace(steps, removed)
  return (
    <section id={stageAnchorId(stage.n)} {...stylex.props(styles.stage)} data-testid="stage-steps" aria-label={`stage ${stage.n}, ${stage.name}`}>
      <header {...stylex.props(styles.stageTop)}>
        <span {...stylex.props(styles.stageNumber)} aria-hidden>
          {stage.n}
        </span>
        <div {...stylex.props(styles.stageText)}>
          <h2 {...stylex.props(styles.stageHead)}>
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
        </div>
      </header>
      {rows.length > 0 && (
        <div {...stylex.props(styles.columns)} aria-hidden>
          <span {...stylex.props(styles.columnName)}>Step</span>
          <span {...stylex.props(styles.columnName)}>Policies its work must meet</span>
        </div>
      )}
      <ol {...stylex.props(styles.steps)}>
        {rows.map((row) =>
          row.kind === 'removed' ? (
            <li key={`removed-${row.ref}`} {...stylex.props(styles.step, styles.faded)} data-testid="step-removed">
              <div {...stylex.props(styles.does)}>
                <span {...stylex.props(styles.stopCell)}>
                  <GateStop kind="removed" size={20} />
                </span>
                <h3 {...stylex.props(styles.head)}>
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
    <li id={stepAnchorId(step.guid)} {...stylex.props(styles.step)} data-testid="step-line" aria-label={`step ${stageN}.${step.n}, ${step.name}`}>
      <div {...stylex.props(styles.does)}>
        <span {...stylex.props(styles.stopCell)}>
          <GateStop kind={kind} size={20} tip={`${STOP_TIPS[kind]}${step.process.when ? `: only when ${step.process.when}` : ''}${gateBefore}`} />
        </span>
        <h3 {...stylex.props(styles.head)}>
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
        </h3>
        <p {...stylex.props(styles.work)} data-testid="step-process">
          {instructionBefore && <del {...stylex.props(styles.old)}>{instructionBefore}</del>}
          {step.process.instruction}
        </p>
        <div {...stylex.props(styles.factsRow)}>
          <Facts process={step.process} before={before} />
        </div>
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
      <p {...stylex.props(styles.capturesNote)}>What a step's trace keeps of a command's output.</p>
      {captures.map((capture) => (
        <div key={capture.name} {...stylex.props(styles.capture)}>
          <span>{capture.name}</span>
          <span {...stylex.props(styles.code)}>{`${capture.command}  →  ${capture.keep}`}</span>
        </div>
      ))}
    </section>
  )
}
