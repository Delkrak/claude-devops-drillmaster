import { useCallback, useMemo, useState } from 'react'
import { api, usePolled } from '../api'
import { href } from '../router'
import { Loading } from '../ui/Loading'
import { Shell } from '../ui/Shell'
import { Key } from '../ui/workflow/Key'
import { FirstScreen, PipelineColumn, WalkSheet, type KpiStat } from '../ui/workflow/layout'
import { Picker, type PickerItem } from '../ui/workflow/Picker'
import { Tip } from '../ui/workflow/Tip'
import { keyMeasuresOf } from './measures'
import { ProjectNav, stagedIndicatorOf } from './ProjectNav'
import { stageAnchorId, type OpenItems } from './workflow/describe'
import { KeyFormat } from './workflow/KeyFormat'
import { MeasureTrends } from './workflow/MeasureTrends'
import { Overview } from './workflow/Overview'
import { PipelineEnd } from './workflow/PipelineEnd'
import { StageWalk } from './workflow/StageWalk'
import { StepModal } from './workflow/StepModal'
import { WorkItemModal } from './workflow/WorkItemModal'
import type { StepProcess, WorkflowPageStage, WorkflowPageStep } from '../types'

type PickerState = { title: string; items: PickerItem[]; point: { x: number; y: number } }
type OpenStepState = { stage: WorkflowPageStage; step: WorkflowPageStep }

export function WorkflowPage({ projectId, at }: { projectId: string; at: string | null }) {
  const loaded = usePolled(() => api.workflowPage(projectId, at), `${projectId}@${at ?? 'now'}`, at ? null : undefined, projectId)
  const loadedProject = usePolled(() => api.project(projectId), `${projectId}:project`, at ? null : undefined, projectId)
  const [picker, setPicker] = useState<PickerState | null>(null)
  const [openStep, setOpenStep] = useState<OpenStepState | null>(null)
  const [openWorkItemId, setOpenWorkItemId] = useState<string | null>(null)
  const closePicker = useCallback(() => setPicker(null), [])
  const closeStep = useCallback(() => setOpenStep(null), [])
  const closeWorkItem = useCallback(() => setOpenWorkItemId(null), [])
  const openItems: OpenItems = (title, items, point) => {
    const distinctItems = [...new Map(items.map((item) => [item.work_item_id, item])).values()]
    if (distinctItems.length === 1) setOpenWorkItemId(distinctItems[0]!.work_item_id)
    else if (distinctItems.length > 1) {
      setPicker({
        title,
        point,
        items: distinctItems.map((item) => ({
          label: item.issue,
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
  const primaryTrend = projectData?.measures[0] ?? null
  const stepProcesses = useMemo(() => {
    const map = new Map<string, StepProcess>()
    if (loaded.status === 'ready') {
      for (const stage of loaded.data.stages) {
        for (const step of stage.steps) map.set(step.guid, step.process)
      }
    }
    return map
  }, [loaded])
  return (
    <Shell title="Workflow" version={version} aside={<ProjectNav projectId={projectId} at={at} version={version} nowHref={href.workflow(projectId)} currentPage="workflow" staged={staged} />}>
      <Loading loaded={loaded}>
        {(page) => {
          const stepCount = page.stages.reduce((sum, stage) => sum + stage.steps.length, 0)
          const activeCount = new Set([...page.stages.flatMap((stage) => stage.here_now), ...page.waiting_to_deliver, ...page.at_built_in_step].map((item) => item.work_item_id)).size
          const totalMarks = [...page.stages.flatMap((stage) => stage.marks), ...page.no_step].reduce((sum, count) => sum + count.count, 0)
          const firstStage = page.stages[0]
          const summary = `Workflow ${page.workflow_version} · ${page.stages.length} ${page.stages.length === 1 ? 'stage' : 'stages'} · ${stepCount} ${stepCount === 1 ? 'step' : 'steps'} · ${activeCount} active · ${page.delivered} delivered`
          const waitsOwner = page.staged?.hand_in !== null && page.staged?.hand_in?.decided === null
          const kpis: KpiStat[] = [
            { label: 'Workflow', value: `v${page.workflow_version}`, note: `${page.stages.length} stages · ${stepCount} steps` },
            { label: 'In Flight', value: String(activeCount), note: activeCount === 1 ? '1 active work item' : `${activeCount} active work items` },
            { label: 'Delivered', value: String(page.delivered), note: page.waiting_to_deliver.length ? `${page.waiting_to_deliver.length} ready to deliver` : 'completed items' },
            waitsOwner
              ? { label: '◆ Owner Gate', value: `Hand-in ${page.staged!.hand_in!.n}`, note: 'staged change waits for yes', sand: true }
              : {
                  label: 'Recorded Measures',
                  value: String(totalMarks),
                  note:
                    primaryTrend && primaryTrend.last_5 !== null && primaryTrend.all !== null
                      ? `last 5: ${Math.round(primaryTrend.last_5 * 100) / 100} (all ${Math.round(primaryTrend.all * 100) / 100})`
                      : totalMarks === 0
                        ? 'clear · no occurrences'
                        : 'occurrences on pipeline',
                },
          ]
          return (
            <PipelineColumn>
              <FirstScreen
                testId="first-screen"
                objective={projectData?.summary.objective}
                summary={summary}
                keyFormat={<KeyFormat pattern={page.key_pattern} />}
                kpis={kpis}
                onScrollToSteps={firstStage ? () => document.getElementById(stageAnchorId(firstStage.n))?.scrollIntoView({ behavior: 'smooth', block: 'start' }) : undefined}
              >
                <Overview page={page} openItems={openItems} openDelivered={openDelivered} />
              </FirstScreen>
              <WalkSheet>
                <Key measures={keyMeasuresOf(page.measures, new Set([...page.stages.flatMap((stage) => stage.marks), ...page.no_step].map((count) => count.measure)))} />
                {!at && projectData && projectData.measures.length > 0 && (
                  <MeasureTrends measures={projectData.measures} onOpenItem={(id) => setOpenWorkItemId(id)} />
                )}
                {page.stages.map((stage) => (
                  <StageWalk
                    key={stage.guid}
                    stage={stage}
                    measures={page.measures}
                    openItems={openItems}
                    onOpenStep={(step) => setOpenStep({ stage, step })}
                    processHref={href.process(projectId, at)}
                  />
                ))}
                <PipelineEnd page={page} openItems={openItems} openDelivered={openDelivered} />
              </WalkSheet>
            </PipelineColumn>
          )
        }}
      </Loading>
      <Tip />
      {picker && <Picker title={picker.title} items={picker.items} point={picker.point} onClose={closePicker} />}
      {openStep && <StepModal stage={openStep.stage} step={openStep.step} processHref={href.process(projectId, at, openStep.step.guid)} onClose={closeStep} />}
      {openWorkItemId && <WorkItemModal projectId={projectId} workItemId={openWorkItemId} at={at} stepProcesses={stepProcesses} onClose={closeWorkItem} />}
    </Shell>
  )
}
