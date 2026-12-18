import * as stylex from '@stylexjs/stylex'
import { useEffect, useRef, useState } from 'react'
import { api, usePolled } from '../api'
import { href } from '../router'
import { colors, font, shape, space } from '../styles/tokens.stylex'
import { ActionBar, type ActionBarJumpItem } from '../ui/ActionBar'
import { Loading } from '../ui/Loading'
import { Shell } from '../ui/Shell'
import { Key, type KeyMark } from '../ui/workflow/Key'
import { Tip } from '../ui/workflow/Tip'
import { ProjectNav, stagedIndicatorOf } from './ProjectNav'
import { AskedBand } from './workflow/AskedBand'
import { KeyFormat } from './workflow/KeyFormat'
import { MeasuresCard, type ShownMeasureDef } from './workflow/MeasuresCard'
import { StagedBand } from './workflow/StagedBand'
import { StepHistoryModal } from './workflow/StepHistoryModal'
import { RemovedStages, stageAnchorId, StageSteps, stepAnchorId, stopKindOf, type ShownStep } from './workflow/StepProcess'
import { ToolCapturesCard } from './workflow/ToolCapturesCard'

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
  stagesStack: {
    display: 'grid',
    rowGap: '48px',
    alignContent: 'start',
  },
  stagedDock: {
    position: 'sticky',
    top: { default: 0, [TOP_BAR]: shape.headerHeight },
    zIndex: 8,
    backgroundColor: colors.ground,
    paddingTop: space.sm,
    paddingBottom: space.xs,
    paddingInline: '4px',
    marginTop: `-${space.sm}`,
    marginBottom: `-${space.xs}`,
    marginInline: '-4px',
  },
})

const scrollToBelow = (id: string, topOffsetPx: number) => {
  const el = document.getElementById(id)
  if (!el) return
  const y = el.getBoundingClientRect().top + window.scrollY - topOffsetPx
  window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' })
}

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

const KEY_ORDER: readonly KeyMark[] = ['always', 'if', 'approve', 'review']

function drawnSymbolsOf(stages: readonly ShownStage[]): KeyMark[] {
  const present = new Set<KeyMark>()
  for (const stage of stages) {
    for (const step of stage.steps) {
      const gateKind = stopKindOf(step.gate, step.process.when)
      if (gateKind !== 'removed') present.add(gateKind)
    }
  }
  return KEY_ORDER.filter((symbol) => present.has(symbol))
}

/** The process to read: one centred column with the stages list, each stage, and the shared floating key. */
export function ProcessPage({ projectId, at, step = null }: { projectId: string; at: string | null; step?: string | null }) {
  const loaded = usePolled(() => api.workflowPage(projectId, at), `${projectId}@${at ?? 'now'}`, at ? null : undefined, projectId)
  const [chosenView, setChosenView] = useState<'now' | 'after'>('after')
  const [changesOnly, setChangesOnly] = useState(false)
  const [openSteps, setOpenSteps] = useState<Set<string>>(() => (step ? new Set([step]) : new Set()))
  const [searchClosedSteps, setSearchClosedSteps] = useState<Set<string>>(() => new Set())
  const [query, setQuery] = useState('')
  const [historyTarget, setHistoryTarget] = useState<{ guid: string; label: string } | null>(null)
  const [stagedDockEl, setStagedDockEl] = useState<HTMLDivElement | null>(null)
  const [keyDockEl, setKeyDockEl] = useState<HTMLDivElement | null>(null)
  const [stagedHeight, setStagedHeight] = useState(0)
  const [keyHeight, setKeyHeight] = useState(0)
  const [mobileHeader, setMobileHeader] = useState(() => (typeof window !== 'undefined' ? window.innerWidth <= 960 : false))
  const scrolledStep = useRef<string | null>(null)
  const needle = query.trim().toLowerCase()

  useEffect(() => {
    setSearchClosedSteps(new Set())
  }, [needle])

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 960px)')
    const sync = () => setMobileHeader(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    if (!stagedDockEl) {
      setStagedHeight(0)
      return
    }
    const update = () => setStagedHeight(Math.round(stagedDockEl.getBoundingClientRect().height))
    update()
    const ro = new ResizeObserver(update)
    ro.observe(stagedDockEl)
    return () => ro.disconnect()
  }, [stagedDockEl])

  useEffect(() => {
    if (!keyDockEl) {
      setKeyHeight(0)
      return
    }
    const update = () => setKeyHeight(Math.round(keyDockEl.getBoundingClientRect().height))
    update()
    const ro = new ResizeObserver(update)
    ro.observe(keyDockEl)
    return () => ro.disconnect()
  }, [keyDockEl])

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

  const headerOffset = mobileHeader ? 52 : 0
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
          const stepMatchesBody = (candidate: ShownStep) => {
            if (!needle) return false
            if (candidate.process.instruction.toLowerCase().includes(needle)) return true
            if (candidate.was?.instruction.toLowerCase().includes(needle)) return true
            if (candidate.process.report.some((item) => item.toLowerCase().includes(needle))) return true
            if (candidate.was?.report.some((item) => item.toLowerCase().includes(needle))) return true
            return candidate.process.rules.some(
              (rule) =>
                rule.policy.toLowerCase().includes(needle) ||
                rule.id.toLowerCase().includes(needle) ||
                rule.rule.toLowerCase().includes(needle) ||
                rule.verified_by.toLowerCase().includes(needle),
            )
          }
          const stepMatches = (candidate: ShownStep) => {
            if (!needle) return true
            if (candidate.name.toLowerCase().includes(needle)) return true
            if (candidate.process.labels.some((label) => label.name.toLowerCase().includes(needle) || `#${label.name}`.toLowerCase().includes(needle))) return true
            return stepMatchesBody(candidate)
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
          const rawCaptures = after ? after.tool_captures : page.tool_captures
          const visibleCaptures = onlyChanges
            ? []
            : rawCaptures.filter(
                (cap) =>
                  !needle ||
                  cap.name.toLowerCase().includes(needle) ||
                  cap.command.toLowerCase().includes(needle) ||
                  cap.keep.toLowerCase().includes(needle),
              )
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

          const autoOpenedGuids = new Set<string>()
          if (needle) {
            for (const stage of visibleStages) {
              for (const candidate of stage.steps) {
                if (stepMatchesBody(candidate) && !searchClosedSteps.has(candidate.guid)) {
                  autoOpenedGuids.add(candidate.guid)
                }
              }
            }
          }
          const effectiveOpenSteps = needle ? new Set<string>([...openSteps, ...autoOpenedGuids]) : openSteps

          const toggleStep = (guid: string) => {
            if (needle && autoOpenedGuids.has(guid)) {
              setSearchClosedSteps((current) => {
                const next = new Set(current)
                next.add(guid)
                return next
              })
              setOpenSteps((current) => {
                if (!current.has(guid)) return current
                const next = new Set(current)
                next.delete(guid)
                return next
              })
              return
            }
            setOpenSteps((current) => {
              const next = new Set(current)
              if (next.has(guid)) next.delete(guid)
              else next.add(guid)
              return next
            })
            if (needle && searchClosedSteps.has(guid)) {
              setSearchClosedSteps((current) => {
                const next = new Set(current)
                next.delete(guid)
                return next
              })
            }
          }

          const toggleStage = (guids: string[], open: boolean) => {
            setOpenSteps((current) => {
              const next = new Set(current)
              for (const guid of guids) {
                if (open) next.add(guid)
                else next.delete(guid)
              }
              return next
            })
            if (needle) {
              setSearchClosedSteps((current) => {
                const next = new Set(current)
                for (const guid of guids) {
                  if (open) next.delete(guid)
                  else next.add(guid)
                }
                return next
              })
            }
          }

          const matchCount = visibleStages.reduce((sum, stage) => sum + stage.steps.length, 0)
          const matchedMeasuresCount =
            (onlyChanges ? visibleMeasures.filter((measure) => Boolean(measure.mark)).length : visibleMeasures.length) + visibleRemovedMeasures.length
          const filterMatchLabel = (() => {
            const parts: string[] = []
            if (matchCount > 0) parts.push(`${matchCount} ${matchCount === 1 ? 'step' : 'steps'}`)
            if (matchedMeasuresCount > 0) parts.push(`${matchedMeasuresCount} ${matchedMeasuresCount === 1 ? 'measure' : 'measures'}`)
            return parts.length > 0 ? parts.join(' · ') : '0 matches'
          })()
          const symbols = drawnSymbolsOf(visibleStages)
          const navStages = onlyChanges ? stagesAfterChangesFilter : stages
          const showKeyFormat = Boolean(after && after.key_pattern !== page.key_pattern)
          const allVisibleStepGuids = visibleStages.flatMap((stage) => stage.steps.map((candidate) => candidate.guid))
          const allStepsOpen = allVisibleStepGuids.length > 0 && allVisibleStepGuids.every((guid) => effectiveOpenSteps.has(guid))
          const hasStaged = Boolean(page.staged)
          const keyTopPx = headerOffset + (hasStaged ? stagedHeight : 0)
          const readingLineTop = keyTopPx + keyHeight
          const stageCounts = (stage: ShownStage) => {
            const ruleCount = stage.steps.reduce((sum, candidate) => sum + candidate.process.rules.length, 0)
            const stepsPart = `${stage.steps.length} ${stage.steps.length === 1 ? 'step' : 'steps'}`
            return ruleCount > 0 ? `${stepsPart} · ${ruleCount} ${ruleCount === 1 ? 'rule' : 'rules'}` : stepsPart
          }
          const jumpItems: ActionBarJumpItem[] = [
            ...(hasVisibleMeasures ? [{ id: 'process-measures-section', label: 'Measures', meta: `${visibleMeasures.length}` }] : []),
            ...navStages.map((stage): ActionBarJumpItem => {
              const innerChanges = stage.steps.filter((candidate) => Boolean(candidate.mark)).length + (stage.removed?.length ?? 0)
              return {
                id: stageAnchorId(stage.n),
                number: stage.n,
                label: stage.name,
                badge: stage.mark ?? (innerChanges > 0 ? `${innerChanges} ${innerChanges === 1 ? 'change' : 'changes'}` : undefined),
                badgeTone: stage.mark === 'new' ? 'new' : stage.mark === 'changed' ? 'changed' : innerChanges > 0 ? 'note' : undefined,
                meta: stageCounts(stage),
              }
            }),
            ...(visibleCaptures.length > 0 ? [{ id: 'process-tool-captures', label: 'Tool captures', meta: `${visibleCaptures.length}` }] : []),
          ]
          return (
            <div {...stylex.props(styles.page)} data-testid="process-body">
              {page.asked && <AskedBand band={page.asked} />}
              {page.staged && (
                <div ref={setStagedDockEl} {...stylex.props(styles.stagedDock)}>
                  <StagedBand
                    band={page.staged}
                    showing={showing}
                    show={setChosenView}
                    changesOnly={onlyChanges}
                    onToggleChangesOnly={() => setChangesOnly((was) => !was)}
                  />
                </div>
              )}
              {showKeyFormat && (after ? <KeyFormat pattern={after.key_pattern} before={page.key_pattern} /> : <KeyFormat pattern={page.key_pattern} />)}
              {(stages.length > 0 || rawMeasures.length > 0) && (
                <ActionBar
                  topPx={keyTopPx}
                  standalone={!hasStaged}
                  dockRef={setKeyDockEl}
                  ariaLabel="process controls"
                  testId="process-controls"
                  goTo={{
                    label: 'Go to',
                    items: jumpItems,
                    onSelect: (id) => {
                      if (needle && !document.getElementById(id)) setQuery('')
                      window.requestAnimationFrame(() => scrollToBelow(id, readingLineTop + 16))
                    },
                  }}
                  toggleAll={
                    allVisibleStepGuids.length > 0
                      ? {
                          label: allStepsOpen ? 'close all steps' : 'open all steps',
                          onClick: () => toggleStage(allVisibleStepGuids, !allStepsOpen),
                          testId: 'toggle-all-steps',
                        }
                      : undefined
                  }
                  filter={{
                    value: query,
                    onChange: setQuery,
                    placeholder: 'filter process… (Ctrl+F)',
                    ariaLabel: 'filter process',
                    status: filterMatchLabel,
                    testId: 'process-filter',
                  }}
                />
              )}
              <div id="process-measures-section">
                <MeasuresCard measures={visibleMeasures} removed={visibleRemovedMeasures} changesOnly={onlyChanges} highlight={needle} />
              </div>
              {stages.length === 0 && removedStages.length === 0 && <p {...stylex.props(styles.version)}>The workflow has no stages yet.</p>}
              {onlyChanges && !needle && visibleStages.length === 0 && removedStages.length === 0 && !hasVisibleMeasures && (
                <p {...stylex.props(styles.version)}>No stage, step, or measure changes in the staged edit.</p>
              )}
              {needle && visibleStages.length === 0 && !hasVisibleMeasures && visibleCaptures.length === 0 && (
                <p {...stylex.props(styles.version)}>No steps, rules, or measures match “{query.trim()}”.</p>
              )}
              <div {...stylex.props(styles.stagesStack)}>
                {visibleStages.map((stage) => (
                  <StageSteps
                    key={stage.guid}
                    stage={stage}
                    steps={stage.steps}
                    removed={stage.removed}
                    openSteps={effectiveOpenSteps}
                    onToggleStep={toggleStep}
                    onToggleStage={toggleStage}
                    stepHref={(guid) => href.process(projectId, at, guid)}
                    onOpenHistory={(guid, label) => setHistoryTarget({ guid, label })}
                    hasStaged={hasStaged}
                    showStageToggle={false}
                    highlight={needle}
                    readingLineTop={readingLineTop}
                  />
                ))}
                {!needle && <RemovedStages stages={removedStages} />}
                <ToolCapturesCard id="process-tool-captures" captures={visibleCaptures} highlight={needle} />
              </div>
              {symbols.length > 0 && <Key placement="sticky-bottom" marks={symbols} testId="process-key" />}
            </div>
          )
        }}
      </Loading>
      <Tip />
      {historyTarget && <StepHistoryModal projectId={projectId} guid={historyTarget.guid} label={historyTarget.label} onClose={() => setHistoryTarget(null)} />}
    </Shell>
  )
}
