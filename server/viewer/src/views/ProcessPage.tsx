import * as stylex from '@stylexjs/stylex'
import { InlineMarkdown } from '../ui/Markdown'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { api, usePolled } from '../api'
import { href } from '../router'
import { colors, font, shape, space } from '../styles/tokens.stylex'
import { Loading } from '../ui/Loading'
import { Shell } from '../ui/Shell'
import { Tip } from '../ui/workflow/Tip'
import { ProjectNav } from './ProjectNav'
import { AskedBand } from './workflow/AskedBand'
import { StagedBand } from './workflow/StagedBand'
import { RemovedStages, stageAnchorId, StageSteps, stepAnchorId, stopKindOf, type ShownStep } from './workflow/StepProcess'

const INLINE_KEY = '@media (max-width: 1320px)'

const styles = stylex.create({
  page: {
    maxWidth: shape.pipelineWidth,
    marginInline: 'auto',
    paddingInline: space.xxl,
    paddingBlock: space.xl,
    display: 'grid',
    rowGap: space.xl,
    alignContent: 'start',
    fontFamily: font.sans,
    color: colors.line,
  },
  version: {
    color: colors.dim,
    fontFamily: font.sans,
    fontSize: font.sizeSm,
    margin: 0,
  },
  stagesNav: {
    display: 'grid',
    rowGap: space.sm,
    borderTopWidth: shape.borderWidth,
    borderTopStyle: 'solid',
    borderTopColor: colors.rule,
    borderBottomWidth: shape.borderWidth,
    borderBottomStyle: 'solid',
    borderBottomColor: colors.rule,
    paddingBlock: space.md,
  },
  stagesHeading: {
    margin: 0,
    color: colors.dim,
    fontSize: '11.5px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
  },
  stagesList: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
    display: 'grid',
    rowGap: '2px',
  },
  stageItem: {
    margin: 0,
  },
  stageButton: {
    display: 'grid',
    gridTemplateColumns: '28px minmax(0, 1fr)',
    columnGap: space.sm,
    alignItems: 'baseline',
    width: '100%',
    textAlign: 'start',
    backgroundColor: { default: 'transparent', ':hover': 'rgb(217 222 214 / 0.04)' },
    borderWidth: 0,
    borderStyle: 'none',
    borderRadius: shape.radiusSm,
    paddingBlock: space.xs,
    paddingInline: space.sm,
    color: colors.line,
    fontFamily: font.sans,
    fontSize: font.sizeMd,
    cursor: 'pointer',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.line}` },
  },
  stageNumber: {
    color: colors.dim,
    fontWeight: font.weightBold,
    fontVariantNumeric: 'tabular-nums',
    fontSize: font.sizeSm,
  },
  stageSummary: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: space.sm,
    rowGap: '2px',
    minWidth: 0,
  },
  stageName: {
    fontWeight: font.weightHeavy,
    color: colors.line,
  },
  stagePurpose: {
    color: colors.dim,
    fontWeight: font.weightMedium,
    fontSize: font.sizeSm,
    lineHeight: 1.4,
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
  },
  stageRemoved: {
    display: 'grid',
    gridTemplateColumns: '28px minmax(0, 1fr)',
    columnGap: space.sm,
    alignItems: 'baseline',
    paddingBlock: space.xs,
    paddingInline: space.sm,
    color: colors.dim,
    fontSize: font.sizeMd,
    textDecoration: 'line-through',
    opacity: 0.55,
  },
  stagesStack: {
    display: 'grid',
    rowGap: '48px',
    alignContent: 'start',
  },
  key: {
    position: { default: 'fixed', [INLINE_KEY]: 'static' },
    right: { default: space.xl, [INLINE_KEY]: 'auto' },
    bottom: { default: space.lg, [INLINE_KEY]: 'auto' },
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
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    color: colors.dim,
    fontFamily: font.sans,
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
  },
  keyEntry: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: space.sm,
    whiteSpace: 'nowrap',
  },
  keySand: {
    color: colors.sand,
  },
  lineFill: { fill: colors.line },
  lineStroke: { fill: 'none', stroke: colors.line, strokeWidth: '1.6px' },
  sandStroke: { fill: 'none', stroke: colors.sand, strokeWidth: '1.8px' },
  factGlyph: { fill: 'none', stroke: 'currentColor', strokeWidth: '1.4px', strokeLinecap: 'round', strokeLinejoin: 'round' },
})

const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

/** One stage and its steps, as the process shows them: now, or after the staged change, marked. */
interface ShownStage {
  n: number
  guid: string
  name: string
  purpose: string
  when: string | null
  mark?: 'new' | 'changed' | null
  steps: ShownStep[]
  removed?: { ref: string; name: string }[]
}

type KeySymbol = 'always' | 'if' | 'approve' | 'review' | 'report' | 'input' | 'skip' | 'update'

const KEY_ORDER: readonly KeySymbol[] = ['always', 'if', 'approve', 'review', 'report', 'input', 'skip', 'update']

function keyEntryFor(symbol: KeySymbol): { swatch: ReactNode; word: string; sand?: boolean } {
  switch (symbol) {
    case 'always':
      return { swatch: <rect x="4" y="4" width="10" height="10" rx="2.5" {...stylex.props(styles.lineFill)} />, word: 'always' }
    case 'if':
      return { swatch: <rect x="4" y="4" width="10" height="10" rx="2.5" {...stylex.props(styles.lineStroke)} />, word: 'if' }
    case 'approve':
      return { swatch: <path d="M9 2 L16 9 L9 16 L2 9 Z" {...stylex.props(styles.sandStroke)} />, word: 'you approve', sand: true }
    case 'review':
      return {
        swatch: (
          <>
            <circle cx="9" cy="9" r="7" {...stylex.props(styles.lineStroke)} />
            <rect x="6" y="6" width="6" height="6" rx="1" {...stylex.props(styles.lineFill)} />
          </>
        ),
        word: 'Drillmaster reviews',
      }
    case 'report':
      return {
        swatch: (
          <g transform="translate(1 1)" {...stylex.props(styles.factGlyph)}>
            <rect x="3" y="1.5" width="10" height="13" rx="1.5" />
            <path d="M5.5 5.5 H10.5 M5.5 8 H10.5 M5.5 10.5 H8.5" />
          </g>
        ),
        word: 'reports',
      }
    case 'input':
      return {
        swatch: (
          <g transform="translate(1 1)" {...stylex.props(styles.factGlyph)}>
            <path d="M2.5 4.5 H13.5 M2.5 11.5 H13.5" />
            <circle cx="6" cy="4.5" r="1.8" />
            <circle cx="10.5" cy="11.5" r="1.8" />
          </g>
        ),
        word: 'sets an input',
      }
    case 'skip':
      return {
        swatch: (
          <g transform="translate(1 1)" {...stylex.props(styles.factGlyph)}>
            <path d="M2 11 C3 5 9 4 12 8 M12 8 L12.5 4.5 M12 8 L8.6 8.4 M13.5 13 H2" />
          </g>
        ),
        word: 'may be skipped',
      }
    case 'update':
      return {
        swatch: (
          <g transform="translate(1 1)" {...stylex.props(styles.factGlyph)}>
            <path d="M12.5 6 A5 5 0 1 0 13 9.5 M12.8 2.5 V6 H9.3" />
          </g>
        ),
        word: 'takes a newer workflow',
      }
  }
}

function drawnSymbolsOf(stages: readonly ShownStage[]): KeySymbol[] {
  const present = new Set<KeySymbol>()
  for (const stage of stages) {
    for (const step of stage.steps) {
      const gateKind = stopKindOf(step.gate, step.process.when)
      if (gateKind !== 'removed') present.add(gateKind)
      const procs = step.was ? [step.process, step.was] : [step.process]
      for (const proc of procs) {
        if (proc.report.length) present.add('report')
        if (proc.inputs.length) present.add('input')
        if (proc.skippable) present.add('skip')
        if (proc.update) present.add('update')
      }
    }
  }
  return KEY_ORDER.filter((symbol) => present.has(symbol))
}

function ProcessKey({ symbols }: { symbols: readonly KeySymbol[] }) {
  if (symbols.length === 0) return null
  return (
    <aside aria-label="key" data-testid="process-key" {...stylex.props(styles.key)}>
      {symbols.map((symbol) => {
        const entry = keyEntryFor(symbol)
        return (
          <span key={symbol} data-key-symbol={symbol} {...stylex.props(styles.keyEntry, entry.sand && styles.keySand)}>
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
              {entry.swatch}
            </svg>
            {entry.word}
          </span>
        )
      })}
    </aside>
  )
}

/** The process to read: one centred column with the stages list, each stage, and the key. */
export function ProcessPage({ projectId, at, step = null }: { projectId: string; at: string | null; step?: string | null }) {
  const loaded = usePolled(() => api.workflowPage(projectId, at), `${projectId}@${at ?? 'now'}`, at ? null : undefined, projectId)
  const [chosenView, setChosenView] = useState<'now' | 'after'>('after')
  const [openSteps, setOpenSteps] = useState<Set<string>>(() => (step ? new Set([step]) : new Set()))
  const scrolledStep = useRef<string | null>(null)

  useEffect(() => {
    if (!step) return
    setOpenSteps((current) => {
      if (current.has(step)) return current
      const next = new Set(current)
      next.add(step)
      return next
    })
  }, [step])

  useEffect(() => {
    if (!step || loaded.status !== 'ready' || scrolledStep.current === step) return
    const target = document.getElementById(stepAnchorId(step))
    if (!target) return
    scrolledStep.current = step
    target.scrollIntoView({ behavior: 'auto', block: 'start' })
  }, [step, loaded.status])

  const toggleStep = (guid: string) =>
    setOpenSteps((current) => {
      const next = new Set(current)
      if (next.has(guid)) next.delete(guid)
      else next.add(guid)
      return next
    })

  const toggleStage = (guids: string[], open: boolean) =>
    setOpenSteps((current) => {
      const next = new Set(current)
      for (const guid of guids) {
        if (open) next.add(guid)
        else next.delete(guid)
      }
      return next
    })

  const version = loaded.status === 'ready' ? loaded.data.workflow_version : undefined
  return (
    <Shell title="Process" aside={<ProjectNav projectId={projectId} at={at} version={version} nowHref={href.process(projectId)} currentPage="process" />}>
      <Loading loaded={loaded}>
        {(page) => {
          const showing = page.after ? chosenView : 'now'
          const after = showing === 'after' ? page.after : null
          const stages: ShownStage[] = after ? after.stages : page.stages
          const removedStages = after?.removed_stages ?? []
          const symbols = drawnSymbolsOf(stages)
          return (
            <div {...stylex.props(styles.page)} data-testid="process-body">
              {page.asked && <AskedBand band={page.asked} />}
              {page.staged ? (
                <StagedBand band={page.staged} showing={showing} show={setChosenView} />
              ) : (
                <p {...stylex.props(styles.version)}>Workflow {page.workflow_version}</p>
              )}
              {(stages.length > 0 || removedStages.length > 0) && (
                <nav {...stylex.props(styles.stagesNav)} aria-label="stages" data-testid="stages-list">
                  <h2 {...stylex.props(styles.stagesHeading)}>Stages</h2>
                  <ol {...stylex.props(styles.stagesList)}>
                    {stages.map((stage) => (
                      <li key={stage.guid} {...stylex.props(styles.stageItem)}>
                        <button type="button" onClick={() => scrollTo(stageAnchorId(stage.n))} {...stylex.props(styles.stageButton)}>
                          <span {...stylex.props(styles.stageNumber)}>{stage.n}</span>
                          <span {...stylex.props(styles.stageSummary)}>
                            <span {...stylex.props(styles.stageName)}>
                              <InlineMarkdown text={stage.name} />
                            </span>
                            {stage.mark && <span {...stylex.props(styles.mark)}>{stage.mark}</span>}
                            {stage.purpose && (
                              <span {...stylex.props(styles.stagePurpose)}>
                                <InlineMarkdown text={stage.purpose} />
                              </span>
                            )}
                          </span>
                        </button>
                      </li>
                    ))}
                    {removedStages.map((stage) => (
                      <li key={`removed-${stage.n}`} {...stylex.props(styles.stageRemoved)}>
                        <span>{stage.n}</span>
                        <span>{stage.name}</span>
                      </li>
                    ))}
                  </ol>
                </nav>
              )}
              <ProcessKey symbols={symbols} />
              {stages.length === 0 && removedStages.length === 0 && <p {...stylex.props(styles.version)}>The workflow has no stages yet.</p>}
              <div {...stylex.props(styles.stagesStack)}>
                {stages.map((stage) => (
                  <StageSteps
                    key={stage.guid}
                    stage={stage}
                    steps={stage.steps}
                    removed={stage.removed}
                    openSteps={openSteps}
                    onToggleStep={toggleStep}
                    onToggleStage={toggleStage}
                  />
                ))}
                <RemovedStages stages={removedStages} />
              </div>
            </div>
          )
        }}
      </Loading>
      <Tip />
    </Shell>
  )
}
