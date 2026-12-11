import * as stylex from '@stylexjs/stylex'
import type { ReactNode } from 'react'
import { colors, font, shape, space } from '../../styles/tokens.stylex'
import type { AfterStep, RemovedStage, StepProcess, ToolCaptureLine } from '../../types'

const styles = stylex.create({
  stage: { paddingBottom: space.xl, fontFamily: font.sans, color: colors.line, scrollMarginTop: `calc(${shape.headerHeight} + 16px)` },
  purpose: { color: colors.dim, fontSize: font.sizeMd, margin: 0, paddingBottom: space.md },
  step: { borderTopWidth: shape.borderWidth, borderTopStyle: 'solid', borderTopColor: colors.rule, scrollMarginTop: `calc(${shape.headerHeight} + 16px)` },
  summary: { margin: 0, paddingBlock: space.sm, fontSize: font.sizeMd, fontWeight: font.weightBold, display: 'flex', gap: space.md, alignItems: 'baseline' },
  stageName: { margin: 0, paddingTop: space.lg, paddingBottom: space.sm, fontSize: font.sizeLg, fontWeight: font.weightHeavy, display: 'flex', gap: space.md, alignItems: 'baseline', scrollMarginTop: `calc(${shape.headerHeight} + 16px)` },
  number: { color: colors.dim, fontVariantNumeric: 'tabular-nums', minWidth: '2.5em' },
  gate: { color: colors.dim, fontWeight: font.weightMedium, fontSize: font.sizeSm, marginLeft: 'auto' },
  mark: { color: colors.sand, fontSize: font.sizeSm, fontWeight: font.weightHeavy, textTransform: 'uppercase', letterSpacing: '1px' },
  body: { paddingLeft: 'calc(2.5em + 12px)', paddingBottom: space.md, fontSize: font.sizeMd, display: 'grid', gridTemplateColumns: 'max-content 1fr', columnGap: space.lg, rowGap: space.sm },
  label: { color: colors.dim, fontSize: font.sizeSm },
  value: { margin: 0, whiteSpace: 'pre-wrap' },
  list: { margin: 0, paddingLeft: space.lg },
  old: { color: colors.dim, textDecoration: 'line-through', marginRight: space.sm },
  removed: { color: colors.dim, textDecoration: 'line-through', paddingBlock: space.sm, borderTopWidth: shape.borderWidth, borderTopStyle: 'solid', borderTopColor: colors.rule, fontSize: font.sizeMd },
  captures: { paddingBlock: space.xl, fontFamily: font.sans, color: colors.line, scrollMarginTop: `calc(${shape.headerHeight} + 16px)` },
  heading: { color: colors.dim, fontSize: font.sizeSm, fontWeight: font.weightBold, letterSpacing: '2px', textTransform: 'uppercase', margin: 0, paddingBottom: space.sm },
  code: { fontFamily: 'ui-monospace, monospace', fontSize: font.sizeSm },
})

export const stepAnchorId = (guid: string) => `step-${guid}`
export const stageAnchorId = (n: number) => `stage-${n}`

const GATE_WORDS: Record<StepProcess['gate'], string> = { self: 'Agent checks it', drillmaster: 'Drillmaster reviews it', owner: 'Owner approves it' }
const BY_WORDS: Record<string, string> = { self: 'Agent', agent: 'Agent', drillmaster: 'Drillmaster', owner: 'Owner' }
const UPDATE_WORDS: Record<NonNullable<StepProcess['update']> | 'unset', string> = {
  patch: 'any newer version',
  minor: 'a minor or major version',
  major: 'a major version only',
  unset: 'only a version open work items go through',
  none: 'never: work items stay on their version here',
}

/** A field of a step, with what it was struck through beside it when the staged change changes it. */
function Field({ label, now, was }: { label: string; now: ReactNode; was?: ReactNode }) {
  return (
    <>
      <dt {...stylex.props(styles.label)}>{label}</dt>
      <dd {...stylex.props(styles.value)}>
        {was !== undefined && <del {...stylex.props(styles.old)}>{was}</del>}
        {now}
      </dd>
    </>
  )
}

const ruleText = (rule: StepProcess['rules'][number]) => `${rule.ref}: ${rule.rule} (verified by ${rule.verified_by})`
const inputText = (input: StepProcess['inputs'][number]) => `${input.name}, set by ${BY_WORDS[input.by] ?? input.by}: ${input.instruction} ${input.options.map((option) => `${option.value} (${option.description})`).join('; ')}`
const listOf = (lines: string[]) =>
  lines.length ? (
    <ul {...stylex.props(styles.list)}>
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  ) : (
    'nothing'
  )
/** The old value of a field when it changed, for striking through. */
const changed = (now: string, was: string | undefined) => (was !== undefined && was !== now ? was || '(none)' : undefined)

function ProcessFields({ process, was }: { process: StepProcess; was: StepProcess | null }) {
  const rules = process.rules.map(ruleText)
  const wasRules = was?.rules.map(ruleText)
  const inputs = process.inputs.map(inputText)
  const wasInputs = was?.inputs.map(inputText)
  return (
    <dl {...stylex.props(styles.body)} data-testid="step-process">
      <Field label="the work" now={process.instruction} was={changed(process.instruction, was?.instruction)} />
      <Field label="gate" now={GATE_WORDS[process.gate]} was={was && was.gate !== process.gate ? GATE_WORDS[was.gate] : undefined} />
      <Field label="report" now={process.report.join(', ') || 'nothing'} was={changed(process.report.join(', '), was?.report.join(', '))} />
      {(process.skippable || was?.skippable) && (
        <Field label="skippable" now={process.skippable ? `${BY_WORDS[process.skippable]} decides` : 'no'} was={was && was.skippable !== process.skippable ? (was.skippable ? `${BY_WORDS[was.skippable]} decides` : 'no') : undefined} />
      )}
      <Field label="updates to" now={UPDATE_WORDS[process.update ?? 'unset']} was={was && was.update !== process.update ? UPDATE_WORDS[was.update ?? 'unset'] : undefined} />
      {(process.when || was?.when) && <Field label="applies" now={process.when ? `only when ${process.when}` : 'always'} was={changed(process.when ?? '', was?.when ?? undefined)} />}
      {(inputs.length > 0 || (wasInputs?.length ?? 0) > 0) && <Field label="sets" now={listOf(inputs)} was={wasInputs && wasInputs.join() !== inputs.join() ? wasInputs.join('; ') || '(none)' : undefined} />}
      <Field label="rules" now={listOf(rules)} was={wasRules && wasRules.join() !== rules.join() ? wasRules.join('; ') || '(none)' : undefined} />
    </dl>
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

/** A stage of the process: its purpose, and every step in full with its rules. */
export function StageSteps({ stage, steps, removed = [] }: { stage: { n: number; name: string; purpose: string; when: string | null; mark?: 'new' | 'changed' | null }; steps: ShownStep[]; removed?: { ref: string; name: string }[] }) {
  return (
    <section id={stageAnchorId(stage.n)} {...stylex.props(styles.stage)} data-testid="stage-steps" aria-label={`stage ${stage.n}, ${stage.name}`}>
      <h2 {...stylex.props(styles.stageName)}>
        <span {...stylex.props(styles.number)}>{stage.n}</span>
        {stage.name}
        {stage.mark && (
          <span {...stylex.props(styles.mark)} data-testid="stage-mark">
            {stage.mark}
          </span>
        )}
      </h2>
      {(stage.purpose || stage.when) && (
        <p {...stylex.props(styles.purpose)}>
          {stage.purpose}
          {stage.when ? ` Only when ${stage.when}.` : ''}
        </p>
      )}
      {steps.map((step) => {
        const mark = markWords(step)
        return (
          <article key={step.guid} id={stepAnchorId(step.guid)} {...stylex.props(styles.step)} data-testid="step-line" aria-label={`step ${stage.n}.${step.n}, ${step.name}`}>
            <h3 {...stylex.props(styles.summary)}>
              <span {...stylex.props(styles.number)}>
                {stage.n}.{step.n}
              </span>
              <span>{step.name}</span>
              {step.was && step.was.name !== step.name && <del {...stylex.props(styles.old)}>{step.was.name}</del>}
              {mark && (
                <span {...stylex.props(styles.mark)} data-testid="step-mark">
                  {mark}
                </span>
              )}
              <span {...stylex.props(styles.gate)}>{GATE_WORDS[step.gate]}</span>
            </h3>
            <ProcessFields process={step.process} was={step.was ?? null} />
          </article>
        )
      })}
      {removed.map((step) => (
        <div key={step.ref} {...stylex.props(styles.removed)} data-testid="step-removed">
          {step.ref} {step.name}: removed
        </div>
      ))}
    </section>
  )
}

/** The stages the staged change takes out, struck through with their steps, after the stages it keeps. */
export function RemovedStages({ stages }: { stages: RemovedStage[] }) {
  return stages.map((stage) => (
    <section key={stage.n} {...stylex.props(styles.stage)} data-testid="stage-removed" aria-label={`stage ${stage.n}, removed`}>
      <div {...stylex.props(styles.removed)}>
        Stage {stage.n} {stage.name}: removed
      </div>
      {stage.steps.map((step) => (
        <div key={step.ref} {...stylex.props(styles.removed)} data-testid="step-removed">
          {step.ref} {step.name}: removed
        </div>
      ))}
    </section>
  ))
}

/** The workflow's tool captures: what the traces keep of a command's output. */
export function ToolCaptures({ captures }: { captures: ToolCaptureLine[] }) {
  if (captures.length === 0) return null
  return (
    <section id="tool-captures" {...stylex.props(styles.captures)} data-testid="tool-captures">
      <h3 {...stylex.props(styles.heading)}>Tool captures</h3>
      <dl {...stylex.props(styles.body)}>
        {captures.map((capture) => (
          <Field key={capture.name} label={capture.name} now={<span {...stylex.props(styles.code)}>{`${capture.command}  →  ${capture.keep}`}</span>} />
        ))}
      </dl>
    </section>
  )
}
