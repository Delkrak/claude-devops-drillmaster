import * as stylex from '@stylexjs/stylex'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import type { AfterStep, RemovedStage, StepProcess, ToolCaptureLine } from '../../types'

// The process as a route: one line down through each stage, every step a stop on it with its gate's
// symbol (the overview's), then what the step asks and the rules it is checked by. Everything else
// about a step is one quiet line, and only when it says something.

const RAIL = '28px'
const anchored = `calc(${shape.headerHeight} + 16px)`

const styles = stylex.create({
  // A stage is a panel; its steps run inside it. A step is never boxed: the two never look alike.
  stage: {
    fontFamily: font.sans,
    color: colors.line,
    scrollMarginTop: anchored,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.panelRule,
    borderRadius: shape.radiusLg,
    overflow: 'hidden',
  },
  stageTop: { display: 'grid', rowGap: space.sm, paddingBlock: space.lg, paddingInline: space.xl, backgroundColor: colors.keyGround, borderBottomWidth: shape.borderWidth, borderBottomStyle: 'solid', borderBottomColor: colors.panelRule },
  stageHead: { display: 'flex', alignItems: 'baseline', gap: space.md, margin: 0 },
  stageLabel: { color: colors.dim, fontSize: '11.5px', fontWeight: font.weightHeavy, letterSpacing: '0.08em', textTransform: 'uppercase' },
  stageName: { fontSize: '24px', fontWeight: font.weightHeavy, lineHeight: 1.15 },
  stagePurpose: { margin: 0, color: colors.line, fontSize: font.sizeMd, lineHeight: 1.45, maxWidth: '62ch' },
  stageFacts: { margin: 0, display: 'grid', gridTemplateColumns: 'max-content minmax(0, 1fr)', columnGap: space.md, rowGap: space.xs, fontSize: font.sizeSm, paddingTop: space.xs },
  stageFactName: { color: colors.dim, fontWeight: font.weightBold, fontSize: '11.5px', letterSpacing: '0.08em', textTransform: 'uppercase', paddingTop: '2px' },
  stageFactValue: { margin: 0, display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm, rowGap: space.xs },
  how: { display: 'inline-flex', alignItems: 'center', gap: '5px', whiteSpace: 'nowrap' },
  arrow: { color: colors.dim },
  policyTag: { borderWidth: shape.borderWidth, borderStyle: 'solid', borderColor: colors.panelRule, borderRadius: '999px', paddingInline: space.sm, paddingBlock: '1px', cursor: 'help', fontWeight: font.weightBold },
  none: { color: colors.dim },
  stageSteps: { paddingInline: space.xl, paddingTop: space.xl, paddingBottom: space.xs },
  route: { position: 'relative', margin: 0, padding: 0, listStyle: 'none' },
  // The line through the steps, from the first stop to the last.
  rail: { position: 'absolute', left: `calc(${RAIL} / 2 - 1.5px)`, top: '14px', bottom: '14px', width: shape.lineWidth, backgroundColor: colors.line, borderRadius: '2px' },
  step: { position: 'relative', display: 'grid', gridTemplateColumns: `${RAIL} minmax(0, 1fr)`, columnGap: space.md, paddingBottom: space.xl, scrollMarginTop: anchored },
  stopCell: { display: 'flex', justifyContent: 'center', paddingTop: '1px', position: 'relative', zIndex: 1 },
  head: { display: 'flex', alignItems: 'baseline', gap: space.sm, margin: 0, fontSize: font.sizeLg, fontWeight: font.weightHeavy, lineHeight: 1.3 },
  number: { color: colors.dim, fontWeight: font.weightBold, fontVariantNumeric: 'tabular-nums', fontSize: font.sizeMd },
  mark: { color: colors.line, fontSize: '11px', fontWeight: font.weightHeavy, letterSpacing: '0.08em', textTransform: 'uppercase', borderWidth: shape.borderWidth, borderStyle: 'solid', borderColor: colors.dim, borderRadius: '4px', paddingInline: '5px', paddingBlock: '1px', marginLeft: space.xs },
  work: { margin: 0, paddingTop: '2px', fontSize: font.sizeMd, lineHeight: 1.45, maxWidth: '62ch', color: colors.line },
  old: { display: 'block', color: colors.dim, textDecoration: 'line-through', fontSize: font.sizeSm },
  oldInline: { color: colors.dim, textDecoration: 'line-through', fontSize: font.sizeSm, fontWeight: font.weightBold },
  facts: { display: 'inline-flex', gap: space.sm, marginLeft: 'auto', alignSelf: 'center' },
  fact: { display: 'inline-flex', color: colors.dim, cursor: 'help', borderRadius: '3px', outline: { default: 'none', ':focus-visible': `2px solid ${colors.line}` } },
  factChanged: { color: colors.line },
  factGlyph: { fill: 'none', stroke: 'currentColor', strokeWidth: '1.4px', strokeLinecap: 'round', strokeLinejoin: 'round' },
  policies: { margin: 0, paddingTop: space.md, display: 'grid', rowGap: space.sm, maxWidth: '62ch' },
  policy: { display: 'grid', gridTemplateColumns: 'minmax(3.5em, max-content) minmax(0, 1fr)', columnGap: space.md },
  policyName: { color: colors.dim, fontSize: font.sizeSm, fontWeight: font.weightHeavy, paddingTop: '2px' },
  policyRules: { margin: 0 },
  rules: { margin: 0, padding: 0, listStyle: 'none', display: 'grid', rowGap: space.xs },
  rule: { display: 'flex', alignItems: 'baseline', gap: space.sm, fontSize: font.sizeMd, lineHeight: 1.4, cursor: 'help', outline: { default: 'none', ':focus-visible': `2px solid ${colors.line}` } },
  ruleId: { color: colors.dim, fontSize: font.sizeSm, fontWeight: font.weightBold, fontVariantNumeric: 'tabular-nums', minWidth: '1.6em' },
  faded: { opacity: 0.45 },
  struck: { textDecoration: 'line-through' },
  captures: { fontFamily: font.sans, color: colors.line, paddingTop: space.lg, borderTopWidth: shape.borderWidth, borderTopStyle: 'solid', borderTopColor: colors.rule, scrollMarginTop: anchored },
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

/** A step's policies: its rules, grouped by policy; how a rule is checked is in its tip. */
function Policies({ process, before }: { process: StepProcess; before: StepProcess | null }) {
  const removedRules = before ? before.rules.filter((rule) => !process.rules.some((now) => ruleKey(now) === ruleKey(rule))) : []
  const newRules = new Set(before ? process.rules.filter((rule) => !before.rules.some((old) => ruleKey(old) === ruleKey(rule))).map(ruleKey) : [])
  const rows = [...process.rules.map((rule) => ({ rule, gone: false })), ...removedRules.map((rule) => ({ rule, gone: true }))]
  if (rows.length === 0) return null
  const policies = [...new Set(rows.map((row) => row.rule.policy))]
  return (
    <dl {...stylex.props(styles.policies)} aria-label="policies">
      {policies.map((policy) => (
        <div key={policy} {...stylex.props(styles.policy)}>
          <dt {...stylex.props(styles.policyName)}>{policy}</dt>
          <dd {...stylex.props(styles.policyRules)}>
            <ul {...stylex.props(styles.rules)} aria-label={`${policy} rules`}>
              {rows
                .filter((row) => row.rule.policy === policy)
                .map(({ rule, gone }) => (
                  <li key={`${gone ? 'gone' : 'now'}-${ruleKey(rule)}`} data-tip={`Checked by ${rule.verified_by}`} tabIndex={0} {...stylex.props(styles.rule, gone && styles.faded)} data-testid="rule">
                    <span {...stylex.props(styles.ruleId)}>{rule.id}</span>
                    {gone ? <del>{rule.rule}</del> : <span>{rule.rule}</span>}
                    {newRules.has(ruleKey(rule)) && <span {...stylex.props(styles.mark)}>new</span>}
                    {gone && <span {...stylex.props(styles.mark)}>removed</span>}
                  </li>
                ))}
            </ul>
          </dd>
        </div>
      ))}
    </dl>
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

/** A stage of the process: its purpose, then its steps as stops on the route, each with its rules. */
export function StageSteps({ stage, steps, removed = [] }: { stage: { n: number; name: string; purpose: string; when: string | null; mark?: 'new' | 'changed' | null }; steps: ShownStep[]; removed?: { ref: string; name: string }[] }) {
  const rules = steps.flatMap((step) => step.process.rules)
  const policies = [...new Set(rules.map((rule) => rule.policy))].map((policy) => {
    const ofPolicy = [...new Map(rules.filter((rule) => rule.policy === policy).map((rule) => [rule.ref, rule] as const)).values()]
    return { policy, tip: ofPolicy.map((rule) => `${rule.id}: ${rule.rule}`).join(' · ') }
  })
  return (
    <section id={stageAnchorId(stage.n)} {...stylex.props(styles.stage)} data-testid="stage-steps" aria-label={`stage ${stage.n}, ${stage.name}`}>
      <div {...stylex.props(styles.stageTop)}>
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
            {stage.when ? ` Only when ${stage.when}.` : ''}
          </p>
        )}
        {steps.length > 0 && (
          <dl {...stylex.props(styles.stageFacts)}>
            <dt {...stylex.props(styles.stageFactName)}>How</dt>
            <dd {...stylex.props(styles.stageFactValue)} data-testid="stage-how">
              {steps.map((step, index) => (
                <span key={step.guid} {...stylex.props(styles.how)}>
                  {index > 0 && <span {...stylex.props(styles.arrow)} aria-hidden>→</span>}
                  <GateStop kind={stopKindOf(step.gate, step.process.when)} size={14} />
                  {step.name}
                </span>
              ))}
            </dd>
            <dt {...stylex.props(styles.stageFactName)}>Policies</dt>
            <dd {...stylex.props(styles.stageFactValue)} data-testid="stage-policies">
              {policies.length === 0 ? (
                <span {...stylex.props(styles.none)}>none: the steps check their own work</span>
              ) : (
                policies.map(({ policy, tip }) => (
                  <span key={policy} data-tip={tip} tabIndex={0} {...stylex.props(styles.policyTag)}>
                    {policy}
                  </span>
                ))
              )}
            </dd>
          </dl>
        )}
      </div>
      <div {...stylex.props(styles.stageSteps)}>
        <ol {...stylex.props(styles.route)}>
          <li aria-hidden {...stylex.props(styles.rail)} />
          {inPlace(steps, removed).map((row) =>
            row.kind === 'removed' ? (
              <li key={`removed-${row.ref}`} {...stylex.props(styles.step, styles.faded)} data-testid="step-removed">
                <span {...stylex.props(styles.stopCell)}>
                  <GateStop kind="removed" />
                </span>
                <h3 {...stylex.props(styles.head)}>
                  <span {...stylex.props(styles.number)}>{row.ref}</span>
                  <span {...stylex.props(styles.struck)}>{row.name}</span>
                  <span {...stylex.props(styles.mark)}>removed</span>
                </h3>
              </li>
            ) : (
              <StepRow key={row.step.guid} stageN={stage.n} step={row.step} />
            ),
          )}
        </ol>
      </div>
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
      <span {...stylex.props(styles.stopCell)}>
        <GateStop kind={kind} tip={`${STOP_TIPS[kind]}${step.process.when ? `: only when ${step.process.when}` : ''}${gateBefore}`} />
      </span>
      <div>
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
          <Facts process={step.process} before={before} />
        </h3>
        <div data-testid="step-process">
          <p {...stylex.props(styles.work)}>
            {instructionBefore && <del {...stylex.props(styles.old)}>{instructionBefore}</del>}
            {step.process.instruction}
          </p>
          <Policies process={step.process} before={before} />
        </div>
      </div>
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
