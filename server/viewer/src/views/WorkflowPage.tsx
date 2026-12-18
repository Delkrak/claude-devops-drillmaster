import { useCallback, useMemo, useState } from 'react'
import { api, usePolled } from '../api'
import { href } from '../router'
import { Loading } from '../ui/Loading'
import { Shell } from '../ui/Shell'
import { Key, type KeyMark } from '../ui/workflow/Key'
import { FirstScreen, PipelineColumn, WalkSheet, type KpiStat } from '../ui/workflow/layout'
import { stopKindOf } from '../ui/workflow/marks'
import { Picker, type PickerItem } from '../ui/workflow/Picker'
import { Tip } from '../ui/workflow/Tip'
import { keyMeasuresOf } from './measures'
import { formatCompactCost, formatDuration, overviewMetricsOf } from './item/stepMetrics'
import { ProjectNav, stagedIndicatorOf } from './ProjectNav'
import { type OpenItems } from './workflow/describe'
import { MeasureTrends } from './workflow/MeasureTrends'
import { Overview } from './workflow/Overview'
import { StageModal } from './workflow/StageModal'
import { StepModal } from './workflow/StepModal'
import { WorkItemModal } from './workflow/WorkItemModal'
import type { StepProcess, WorkflowPageStage, WorkflowPageStep } from '../types'

type PickerState = { title: string; items: PickerItem[]; point: { x: number; y: number } }
type OpenStepState = { stage: WorkflowPageStage; step: WorkflowPageStep }

export function WorkflowPage({ projectId, at }: { projectId: string; at: string | null }) {
  const loaded = usePolled(() => api.workflowPage(projectId, at), `${projectId}@${at ?? 'now'}`, at ? null : undefined, projectId)
  const loadedProject = usePolled(() => api.project(projectId), `${projectId}:project`, at ? null : undefined, projectId)
  const loadedItems = usePolled(() => api.workItems(projectId, at), `${projectId}:items@${at ?? 'now'}`, at ? null : undefined, projectId)
  const [picker, setPicker] = useState<PickerState | null>(null)
  const [openStages, setOpenStages] = useState<Set<string>>(() => new Set())
  const [openStageModal, setOpenStageModal] = useState<WorkflowPageStage | null>(null)
  const [openStep, setOpenStep] = useState<OpenStepState | null>(null)
  const [openWorkItemId, setOpenWorkItemId] = useState<string | null>(null)
  const closePicker = useCallback(() => setPicker(null), [])
  const closeStageModal = useCallback(() => setOpenStageModal(null), [])
  const closeStep = useCallback(() => setOpenStep(null), [])
  const closeWorkItem = useCallback(() => setOpenWorkItemId(null), [])
  const toggleStage = useCallback((guid: string) => {
    setOpenStages((prev) => {
      const next = new Set(prev)
      if (next.has(guid)) next.delete(guid)
      else next.add(guid)
      return next
    })
  }, [])
  const openItems: OpenItems = (title, items, point) => {
    const distinctItems = [...new Map(items.map((item) => [item.work_item_id, item])).values()]
    if (distinctItems.length === 1) setOpenWorkItemId(distinctItems[0]!.work_item_id)
    else if (distinctItems.length > 1) {
      setPicker({
        title,
        point,
        items: distinctItems.map((item) => ({
          label: item.stopped ? `${item.issue} (stopped)` : item.issue,
          to: href.workItem(projectId, item.work_item_id, at),
          onSelect: () => setOpenWorkItemId(item.work_item_id),
        })),
      })
    }
  }
  const openDelivered = () => (window.location.hash = href.workItems(projectId, at))
  const version = loaded.status === 'ready' ? loaded.data.workflow_version : undefined
  const staged = loaded.status === 'ready' ? stagedIndicatorOf(loaded.data.staged) : null
  const projectData = loadedProject.status === 'ready' ? loadedProject.data : null
  const workItemsData = loadedItems.status === 'ready' ? loadedItems.data : null
  const stepProcesses = useMemo(() => {
    const map = new Map<string, StepProcess>()
    if (loaded.status === 'ready') {
      for (const stage of loaded.data.stages) {
        for (const step of stage.steps) map.set(step.guid, step.process)
      }
    }
    return map
  }, [loaded])
  const workflowStages = useMemo(() => {
    const map = new Map<string, WorkflowPageStage>()
    if (loaded.status === 'ready') {
      for (const stage of loaded.data.stages) map.set(stage.guid, stage)
    }
    return map
  }, [loaded])
  return (
    <Shell title="Overview" version={version} aside={<ProjectNav projectId={projectId} at={at} version={version} nowHref={href.workflow(projectId)} currentPage="workflow" staged={staged} />}>
      <Loading loaded={loaded}>
        {(page) => {
          const activeCount = new Set([...page.stages.flatMap((stage) => stage.here_now), ...page.waiting_to_deliver, ...page.at_built_in_step].map((item) => item.work_item_id)).size
          const waitingCount = new Set(page.stages.flatMap((stage) => stage.waiting_here ?? []).map((item) => item.work_item_id)).size
          const inProgressCount = Math.max(0, activeCount - waitingCount)
          const fmt = (value: number | null) => (value === null ? '—' : String(Math.round(value * 100) / 100))
          const definitions = new Map(page.measures.map((measure) => [measure.name, measure.definition]))
          const overviewMetrics = overviewMetricsOf(page, workItemsData?.tokens ?? null)
          const kpis: KpiStat[] = [
            ...(!at && projectData
              ? projectData.measures.map((measure) => {
                  const measured = measure.per_item.filter((item) => item.value !== null).length
                  const improved = measure.last_5 !== null && measure.all !== null && measure.last_5 < measure.all
                  const label = measure.name.replace(/_/g, ' ')
                  return {
                    label,
                    value: fmt(measure.last_5 ?? measure.all),
                    unit: measure.last_5 !== null ? 'last 5' : undefined,
                    note: measured === 0 ? 'no measured items yet' : undefined,
                    tip: definitions.get(measure.name),
                    helped: improved,
                  }
                })
              : []),
            ...(overviewMetrics.avgCostPerItem !== null
              ? [
                  {
                    label: 'cost per item',
                    value: formatCompactCost(overviewMetrics.avgCostPerItem) ?? '—',
                    unit: `${overviewMetrics.itemCount} items`,
                    note: overviewMetrics.totalCost !== null ? `${formatCompactCost(overviewMetrics.totalCost)} total` : undefined,
                    tip: 'Average Agent + Drillmaster token cost per work item',
                  },
                ]
              : []),
            {
              label: 'time per item',
              value: overviewMetrics.avgTimePerItem !== null ? formatDuration(overviewMetrics.avgTimePerItem) : '—',
              note: overviewMetrics.avgTimePerItem !== null ? 'avg active work' : 'active work per item',
              tip: 'Average active working time per work item',
            },
          ]
          const visibleSteps = page.stages.filter((stage) => openStages.has(stage.guid)).flatMap((stage) => stage.steps)
          const visibleMarks: KeyMark[] = []
          if (visibleSteps.some((step) => stopKindOf(step) === 'always')) visibleMarks.push('always')
          if (visibleSteps.some((step) => stopKindOf(step) === 'if')) visibleMarks.push('if')
          if (visibleSteps.some((step) => stopKindOf(step) === 'approve')) visibleMarks.push('approve')
          if (visibleSteps.some((step) => stopKindOf(step) === 'review')) visibleMarks.push('review')
          if (visibleSteps.some((step) => step.reviews.passed > 0)) visibleMarks.push('passed')
          if (visibleSteps.some((step) => step.reviews.sent_back > 0)) visibleMarks.push('sentBack')
          if (inProgressCount > 0 || page.delivered > 0 || page.waiting_to_deliver.length > 0) visibleMarks.push('workItem')
          if (waitingCount > 0) visibleMarks.push('waiting')
          visibleMarks.push('delivered', 'afterDelivery')
          const allOpen = page.stages.length > 0 && page.stages.every((stage) => openStages.has(stage.guid))
          const toggleAllStages = () => setOpenStages(allOpen ? new Set() : new Set(page.stages.map((stage) => stage.guid)))
          return (
            <PipelineColumn>
              <FirstScreen testId="first-screen" objective={projectData?.summary.objective} kpis={kpis}>
                <Overview
                  page={page}
                  openStages={openStages}
                  onToggleStage={toggleStage}
                  onToggleAllStages={toggleAllStages}
                  openItems={openItems}
                  openDelivered={openDelivered}
                  onOpenStep={(stage, step) => setOpenStep({ stage, step })}
                  onShowStage={(stage) => setOpenStageModal(stage)}
                  metrics={overviewMetrics}
                />
                <Key
                  placement="sticky-bottom"
                  marks={visibleMarks}
                  measures={keyMeasuresOf(page.measures, new Set([...page.stages.flatMap((stage) => stage.marks), ...page.no_step].map((count) => count.measure)))}
                />
              </FirstScreen>
              {!at && projectData && projectData.measures.length > 0 && (
                <WalkSheet>
                  <MeasureTrends measures={projectData.measures} onOpenItem={(id) => setOpenWorkItemId(id)} />
                </WalkSheet>
              )}
            </PipelineColumn>
          )
        }}
      </Loading>
      <Tip />
      {picker && <Picker title={picker.title} items={picker.items} point={picker.point} onClose={closePicker} />}
      {openStageModal && loaded.status === 'ready' && (() => {
        const list = loaded.data.stages
        const idx = list.findIndex((s) => s.guid === openStageModal.guid)
        const prevStage = idx > 0 ? list[idx - 1]! : null
        const nextStage = idx >= 0 && idx + 1 < list.length ? list[idx + 1]! : null
        return (
          <StageModal
            stage={openStageModal}
            processHref={href.process(projectId, at)}
            stepHref={(guid) => href.process(projectId, at, guid)}
            prev={prevStage ? { label: `${String(prevStage.n).padStart(2, '0')} ${prevStage.name}`, onClick: () => setOpenStageModal(prevStage) } : null}
            next={nextStage ? { label: `${String(nextStage.n).padStart(2, '0')} ${nextStage.name}`, onClick: () => setOpenStageModal(nextStage) } : null}
            onClose={closeStageModal}
          />
        )
      })()}
      {openStep && loaded.status === 'ready' && (() => {
        const flat = loaded.data.stages.flatMap((stage) => stage.steps.map((step) => ({ stage, step })))
        const idx = flat.findIndex((entry) => entry.step.guid === openStep.step.guid)
        const prevEntry = idx > 0 ? flat[idx - 1]! : null
        const nextEntry = idx >= 0 && idx + 1 < flat.length ? flat[idx + 1]! : null
        return (
          <StepModal
            stage={openStep.stage}
            step={openStep.step}
            processHref={href.process(projectId, at, openStep.step.guid)}
            prev={prevEntry ? { label: `${prevEntry.stage.n}.${prevEntry.step.n} ${prevEntry.step.name}`, onClick: () => setOpenStep(prevEntry) } : null}
            next={nextEntry ? { label: `${nextEntry.stage.n}.${nextEntry.step.n} ${nextEntry.step.name}`, onClick: () => setOpenStep(nextEntry) } : null}
            onClose={closeStep}
          />
        )
      })()}
      {openWorkItemId && (
        <WorkItemModal
          projectId={projectId}
          workItemId={openWorkItemId}
          at={at}
          stepProcesses={stepProcesses}
          workflowStages={workflowStages}
          onClose={closeWorkItem}
        />
      )}
    </Shell>
  )
}
