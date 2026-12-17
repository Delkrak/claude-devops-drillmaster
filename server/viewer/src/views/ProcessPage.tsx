import * as stylex from '@stylexjs/stylex'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { api, usePolled } from '../api'
import { href } from '../router'
import { colors, font, shape, space } from '../styles/tokens.stylex'
import { Loading } from '../ui/Loading'
import { InlineMarkdown } from '../ui/Markdown'
import { Shell } from '../ui/Shell'
import { Tip } from '../ui/workflow/Tip'
import { ProjectNav, stagedIndicatorOf } from './ProjectNav'
import { AskedBand } from './workflow/AskedBand'
import { KeyFormat } from './workflow/KeyFormat'
import { MeasuresCard, type ShownMeasureDef } from './workflow/MeasuresCard'
import { StagedBand } from './workflow/StagedBand'
import { StepHistoryModal } from './workflow/StepHistoryModal'
import { RemovedStages, stageAnchorId, StageSteps, stepAnchorId, stopKindOf, type ShownStep } from './workflow/StepProcess'

const TOP_BAR = '@media (max-width: 960px)'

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
    backgroundColor: colors.surface,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    borderRadius: shape.radiusLg,
    boxShadow: shape.shadow,
    paddingBlock: space.md,
    paddingInline: space.lg,
  },
  stagesHeader: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.md,
  },
  stagesHeading: {
    margin: 0,
    color: colors.dim,
    fontSize: '11.5px',
    fontWeight: font.weightHeavy,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
  },
  filterWrap: {
    marginLeft: 'auto',
    display: 'inline-flex',
    alignItems: 'center',
    gap: space.sm,
  },
  filterInput: {
    width: '252px',
    height: '28px',
    paddingInline: space.md,
    borderRadius: '14px',
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: { default: colors.rule, ':hover': colors.panelRule, ':focus-visible': colors.line },
    outline: 'none',
    backgroundColor: 'transparent',
    color: colors.line,
    fontFamily: font.sans,
    fontSize: font.sizeXs,
    fontWeight: font.weightMedium,
    '::placeholder': { color: colors.dim },
  },
  filterStatus: {
    margin: 0,
    color: colors.dim,
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    fontVariantNumeric: 'tabular-nums',
  },
  clearButton: {
    fontFamily: font.sans,
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
    color: { default: colors.dim, ':hover': colors.line },
    backgroundColor: 'transparent',
    borderWidth: 0,
    borderStyle: 'none',
    padding: 0,
    cursor: 'pointer',
    textDecoration: 'underline',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.line}` },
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
    gridTemplateColumns: '28px minmax(0, 1fr) auto',
    columnGap: space.sm,
    alignItems: 'baseline',
    width: '100%',
    textAlign: 'start',
    backgroundColor: { default: 'transparent', ':hover': colors.surfaceBand },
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
  stageMeta: {
    color: colors.dim,
    fontSize: font.sizeXs,
    fontWeight: font.weightMedium,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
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
  stageChangeNote: {
    color: colors.line,
    fontSize: '11px',
    fontWeight: font.weightBold,
    backgroundColor: colors.surfaceBand,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.panelRule,
    borderRadius: '4px',
    paddingInline: '6px',
    paddingBlock: '1px',
    whiteSpace: 'nowrap',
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
    position: 'sticky',
    top: { default: space.md, [TOP_BAR]: `calc(${shape.headerHeight} + ${space.md})` },
    zIndex: 6,
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: space.lg,
    rowGap: '7px',
    paddingBlock: space.md,
    paddingInline: space.lg,
    borderRadius: shape.radiusLg,
    backgroundColor: colors.keyGround,
    backdropFilter: 'blur(8px)',
    boxShadow: '0 4px 16px rgb(24 23 21 / 0.08)',
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.panelRule,
    color: colors.dim,
    fontFamily: font.sans,
    fontSize: font.sizeXs,
    fontWeight: font.weightBold,
  },
  keyBelowStaged: {
    top: { default: '98px', [TOP_BAR]: `calc(${shape.headerHeight} + 98px)` },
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
  was?: { name: string; purpose: string; when: string | null } | null
  steps: ShownStep[]
  removed?: { ref: string; name: string }[]
}

type KeySymbol = 'always' | 'if' | 'approve' | 'review'

const KEY_ORDER: readonly KeySymbol[] = ['always', 'if', 'approve', 'review']

function keyEntryFor(symbol: KeySymbol): { swatch: ReactNode; word: string; sand?: boolean } {
  switch (symbol) {
    case 'always':
      return { swatch: <rect x="4" y="4" width="10" height="10" rx="2.5" {...stylex.props(styles.lineFill)} />, word: 'always' }
    case 'if':
      return { swatch: <rect x="4" y="4" width="10" height="10" rx="2.5" {...stylex.props(styles.lineStroke)} />, word: 'if' }
    case 'approve':
      return { swatch: <path d="M9 2 L16 9 L9 16 L2 9 Z" {...stylex.props(styles.sandStroke)} />, word: 'Owner approves', sand: true }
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
  }
}

function drawnSymbolsOf(stages: readonly ShownStage[]): KeySymbol[] {
  const present = new Set<KeySymbol>()
  for (const stage of stages) {
    for (const step of stage.steps) {
      const gateKind = stopKindOf(step.gate, step.process.when)
      if (gateKind !== 'removed') present.add(gateKind)
    }
  }
  return KEY_ORDER.filter((symbol) => present.has(symbol))
}

function ProcessKey({ symbols, hasStaged }: { symbols: readonly KeySymbol[]; hasStaged: boolean }) {
  if (symbols.length === 0) return null
  return (
    <aside aria-label="key" data-testid="process-key" {...stylex.props(styles.key, hasStaged && styles.keyBelowStaged)}>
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
  const [changesOnly, setChangesOnly] = useState(false)
  const [openSteps, setOpenSteps] = useState<Set<string>>(() => (step ? new Set([step]) : new Set()))
  const [query, setQuery] = useState('')
  const [historyTarget, setHistoryTarget] = useState<{ guid: string; label: string } | null>(null)
  const scrolledStep = useRef<string | null>(null)
  const needle = query.trim().toLowerCase()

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
  const staged = loaded.status === 'ready' ? stagedIndicatorOf(loaded.data.staged) : null
  return (
    <Shell title="Process" version={version} aside={<ProjectNav projectId={projectId} at={at} version={version} nowHref={href.process(projectId)} currentPage="process" staged={staged} />}>
      <Loading loaded={loaded}>
        {(page) => {
          const showing = page.after ? chosenView : 'now'
          const after = showing === 'after' ? page.after : null
          const onlyChanges = Boolean(after && changesOnly)
          const stages: ShownStage[] = after ? after.stages : page.stages
          const removedStages = after?.removed_stages ?? []
          const rawMeasures: readonly ShownMeasureDef[] = after
            ? (after.workflow_measures ?? [])
            : (page.workflow_measures ?? page.measures.map((measure) => ({ ...measure, show: true })))
          const rawRemovedMeasures = after?.removed_measures ?? []
          const stepMatches = (candidate: ShownStep) => {
            if (!needle) return true
            if (candidate.name.toLowerCase().includes(needle) || candidate.process.instruction.toLowerCase().includes(needle)) return true
            return candidate.process.rules.some(
              (rule) => rule.policy.toLowerCase().includes(needle) || rule.id.toLowerCase().includes(needle) || rule.rule.toLowerCase().includes(needle),
            )
          }
          const measureMatches = (candidate: { name: string; short: string; definition: string }) => {
            if (!needle) return true
            return (
              candidate.name.toLowerCase().includes(needle) ||
              candidate.short.toLowerCase().includes(needle) ||
              candidate.definition.toLowerCase().includes(needle)
            )
          }
          const visibleMeasures = rawMeasures.filter(measureMatches)
          const visibleRemovedMeasures = rawRemovedMeasures.filter(measureMatches)
          const hasVisibleMeasures =
            (onlyChanges ? visibleMeasures.some((measure) => Boolean(measure.mark)) : visibleMeasures.length > 0) || visibleRemovedMeasures.length > 0

          const stagesAfterChangesFilter: ShownStage[] = onlyChanges
            ? stages
                .map((stage) => ({
                  ...stage,
                  steps: stage.mark === 'new' ? stage.steps : stage.steps.filter((candidate) => Boolean(candidate.mark)),
                }))
                .filter((stage) => Boolean(stage.mark) || stage.steps.length > 0 || (stage.removed?.length ?? 0) > 0)
            : stages

          const visibleStages: ShownStage[] = needle
            ? stagesAfterChangesFilter
                .map((stage) => ({
                  ...stage,
                  steps: stage.steps.filter(stepMatches),
                  removed: (stage.removed ?? []).filter((removedStep) => removedStep.name.toLowerCase().includes(needle)),
                }))
                .filter((stage) => stage.steps.length > 0 || (stage.removed?.length ?? 0) > 0)
            : stagesAfterChangesFilter
          const matchCount = visibleStages.reduce((sum, stage) => sum + stage.steps.length, 0)
          const symbols = drawnSymbolsOf(visibleStages)
          const navStages = onlyChanges ? stagesAfterChangesFilter : stages
          const showKeyFormat = !onlyChanges || Boolean(after && after.key_pattern !== page.key_pattern)
          const stageCounts = (stage: ShownStage) => {
            const ruleCount = stage.steps.reduce((sum, candidate) => sum + candidate.process.rules.length, 0)
            const stepsPart = `${stage.steps.length} ${stage.steps.length === 1 ? 'step' : 'steps'}`
            return ruleCount > 0 ? `${stepsPart} · ${ruleCount} ${ruleCount === 1 ? 'rule' : 'rules'}` : stepsPart
          }
          return (
            <div {...stylex.props(styles.page)} data-testid="process-body">
              {page.asked && <AskedBand band={page.asked} />}
              {page.staged ? (
                <StagedBand
                  band={page.staged}
                  showing={showing}
                  show={setChosenView}
                  changesOnly={onlyChanges}
                  onToggleChangesOnly={() => setChangesOnly((was) => !was)}
                />
              ) : (
                <p {...stylex.props(styles.version)}>Workflow {page.workflow_version}</p>
              )}
              {showKeyFormat && (after ? <KeyFormat pattern={after.key_pattern} before={page.key_pattern} /> : <KeyFormat pattern={page.key_pattern} />)}
              {(navStages.length > 0 || removedStages.length > 0) && (
                <nav {...stylex.props(styles.stagesNav)} aria-label="stages" data-testid="stages-list">
                  <div {...stylex.props(styles.stagesHeader)}>
                    <h2 {...stylex.props(styles.stagesHeading)}>Stages</h2>
                    <div {...stylex.props(styles.filterWrap)}>
                      {needle && (
                        <>
                          <span {...stylex.props(styles.filterStatus)}>
                            {matchCount} {matchCount === 1 ? 'step' : 'steps'}
                          </span>
                          <button type="button" onClick={() => setQuery('')} {...stylex.props(styles.clearButton)}>
                            clear
                          </button>
                        </>
                      )}
                      <input
                        type="search"
                        value={query}
                        onChange={(event) => setQuery(event.currentTarget.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Escape') {
                            setQuery('')
                            event.currentTarget.blur()
                          }
                        }}
                        placeholder="filter steps, policies, or measures…"
                        aria-label="filter process"
                        data-testid="process-filter"
                        {...stylex.props(styles.filterInput)}
                      />
                    </div>
                  </div>
                  <ol {...stylex.props(styles.stagesList)}>
                    {navStages.map((stage) => {
                      const innerChanges = stage.steps.filter((candidate) => Boolean(candidate.mark)).length + (stage.removed?.length ?? 0)
                      return (
                        <li key={stage.guid} {...stylex.props(styles.stageItem)}>
                          <button type="button" onClick={() => scrollTo(stageAnchorId(stage.n))} {...stylex.props(styles.stageButton)}>
                            <span {...stylex.props(styles.stageNumber)}>{stage.n}</span>
                            <span {...stylex.props(styles.stageSummary)}>
                              <span {...stylex.props(styles.stageName)}>{stage.name}</span>
                              {stage.mark && (
                                <span
                                  {...stylex.props(
                                    styles.mark,
                                    stage.mark === 'new' && styles.markNew,
                                    stage.mark === 'changed' && styles.markChanged,
                                  )}
                                >
                                  {stage.mark}
                                </span>
                              )}
                              {!stage.mark && innerChanges > 0 && (
                                <span {...stylex.props(styles.stageChangeNote)}>
                                  {innerChanges} {innerChanges === 1 ? 'change' : 'changes'}
                                </span>
                              )}
                              {stage.purpose && (
                                <span {...stylex.props(styles.stagePurpose)}>
                                  <InlineMarkdown text={stage.purpose} />
                                </span>
                              )}
                            </span>
                            <span {...stylex.props(styles.stageMeta)}>{stageCounts(stage)}</span>
                          </button>
                        </li>
                      )
                    })}
                    {removedStages.map((stage) => (
                      <li key={`removed-${stage.n}`} {...stylex.props(styles.stageRemoved)}>
                        <span>{stage.n}</span>
                        <span>{stage.name}</span>
                      </li>
                    ))}
                  </ol>
                </nav>
              )}
              <ProcessKey symbols={symbols} hasStaged={Boolean(page.staged)} />
              <MeasuresCard measures={visibleMeasures} removed={visibleRemovedMeasures} changesOnly={onlyChanges} />
              {stages.length === 0 && removedStages.length === 0 && <p {...stylex.props(styles.version)}>The workflow has no stages yet.</p>}
              {onlyChanges && !needle && visibleStages.length === 0 && removedStages.length === 0 && !hasVisibleMeasures && (
                <p {...stylex.props(styles.version)}>No stage, step, or measure changes in the staged edit.</p>
              )}
              {needle && visibleStages.length === 0 && !hasVisibleMeasures && (
                <p {...stylex.props(styles.version)}>No steps, rules, or measures match “{query.trim()}”.</p>
              )}
              <div {...stylex.props(styles.stagesStack)}>
                {visibleStages.map((stage) => (
                  <StageSteps
                    key={stage.guid}
                    stage={stage}
                    steps={stage.steps}
                    removed={stage.removed}
                    openSteps={openSteps}
                    onToggleStep={toggleStep}
                    onToggleStage={toggleStage}
                    stepHref={(guid) => href.process(projectId, at, guid)}
                    onOpenHistory={(guid, label) => setHistoryTarget({ guid, label })}
                    hasStaged={Boolean(page.staged)}
                  />
                ))}
                {!needle && <RemovedStages stages={removedStages} />}
              </div>
            </div>
          )
        }}
      </Loading>
      <Tip />
      {historyTarget && <StepHistoryModal projectId={projectId} guid={historyTarget.guid} label={historyTarget.label} onClose={() => setHistoryTarget(null)} />}
    </Shell>
  )
}
