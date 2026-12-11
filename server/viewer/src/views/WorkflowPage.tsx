import * as stylex from '@stylexjs/stylex'
import { useCallback, useState } from 'react'
import { api, usePolled } from '../api'
import { href } from '../router'
import { Loading } from '../ui/Loading'
import { Shell } from '../ui/Shell'
import { Key } from '../ui/workflow/Key'
import { FirstScreen, PipelineColumn } from '../ui/workflow/layout'
import { Picker } from '../ui/workflow/Picker'
import { Tip } from '../ui/workflow/Tip'
import { keyMeasuresOf } from './measures'
import { ProjectNav } from './ProjectNav'
import type { OpenItems } from './workflow/describe'
import { Overview } from './workflow/Overview'
import { PipelineEnd } from './workflow/PipelineEnd'
import { StagedBand } from './workflow/StagedBand'
import { StageWalk } from './workflow/StageWalk'
import { markWords, RemovedStages, StageSteps, stepAnchorId, ToolCaptures, type ShownStep } from './workflow/StepProcess'
import { colors, font, shape, space } from '../styles/tokens.stylex'
import type { AfterStage, WorkflowPage as Page } from '../types'

const styles = stylex.create({
  toolbar: { display: 'flex', justifyContent: 'flex-end', paddingInline: space.xl, paddingBlock: space.md },
  toggle: {
    fontFamily: font.sans,
    fontSize: font.sizeSm,
    fontWeight: font.weightBold,
    color: colors.dim,
    background: 'transparent',
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.panelRule,
    borderRadius: shape.radiusSm,
    paddingBlock: space.xs,
    paddingInline: space.md,
    cursor: 'pointer',
  },
  toggleOn: { color: colors.ground, backgroundColor: colors.line, borderColor: colors.line },
})

/** The workflow after the staged change, drawn as the page draws one: no work items, no measures. */
function afterPage(page: Page): Page {
  const after = page.after!
  return {
    ...page,
    workflow_version: after.workflow_version,
    stages: after.stages.map((stage: AfterStage) => ({ ...stage, here_now: [], marks: [], steps: stage.steps.map((step) => ({ ...step, here_now: [], reviews: { passed: 0, sent_back: 0 } })) })),
    delivered: 0,
    waiting_to_deliver: [],
    measures: [],
    no_step: [],
    tool_captures: after.tool_captures,
  }
}



type PickerState = { title: string; items: { label: string; to: string }[]; point: { x: number; y: number } }

export function WorkflowPage({ projectId, at }: { projectId: string; at: string | null }) {
  const loaded = usePolled(() => api.workflowPage(projectId, at), `${projectId}@${at ?? 'now'}`, at ? null : undefined, projectId)
  const [picker, setPicker] = useState<PickerState | null>(null)
  const closePicker = useCallback(() => setPicker(null), [])
  const openItems: OpenItems = (title, items, point) => {
    const distinctItems = [...new Map(items.map((item) => [item.work_item_id, item])).values()]
    if (distinctItems.length === 1) window.location.hash = href.workItem(projectId, distinctItems[0]!.work_item_id, at)
    else if (distinctItems.length > 1) setPicker({ title, point, items: distinctItems.map((item) => ({ label: item.issue, to: href.workItem(projectId, item.work_item_id, at) })) })
  }
  const openDelivered = () => (window.location.hash = href.workItems(projectId, at))
  const [chosenView, setChosenView] = useState<'now' | 'after'>('after')
  const [openAll, setOpenAll] = useState(false)
  const [openSteps, setOpenSteps] = useState<ReadonlySet<string>>(new Set())
  const toggleStep = useCallback((guid: string, open: boolean) => {
    setOpenSteps((steps) => {
      if (steps.has(guid) === open) return steps
      const next = new Set(steps)
      if (open) next.add(guid)
      else next.delete(guid)
      return next
    })
  }, [])
  const openStep = (guid: string) => {
    toggleStep(guid, true)
    setTimeout(() => document.getElementById(stepAnchorId(guid))?.scrollIntoView({ block: 'start' }), 0)
  }
  const isOpen = (guid: string) => openAll || openSteps.has(guid)
  const hasAfter = loaded.status === 'ready' && loaded.data.after !== null
  const showing = hasAfter ? chosenView : 'now'
  const version = loaded.status === 'ready' ? (showing === 'after' ? loaded.data.after!.workflow_version : loaded.data.workflow_version) : undefined
  return (
    <Shell title="Workflow" aside={<ProjectNav projectId={projectId} at={at} version={version} nowHref={href.workflow(projectId)} currentPage="workflow" />}>
      <Loading loaded={loaded}>
        {(nowPage) => {
          const page = showing === 'after' ? afterPage(nowPage) : nowPage
          const afterStages = showing === 'after' ? nowPage.after!.stages : null
          const shownSteps = (index: number): ShownStep[] => afterStages?.[index]?.steps ?? page.stages[index]!.steps
          const marks = new Map((afterStages ?? []).flatMap((stage) => stage.steps.map((step) => [step.guid, markWords(step)] as const)))
          return (
            <PipelineColumn>
              {nowPage.staged && <StagedBand band={nowPage.staged} showing={showing} show={setChosenView} />}
              <FirstScreen testId="first-screen">
                <Overview page={page} openItems={openItems} openDelivered={openDelivered} />
              </FirstScreen>
              <div {...stylex.props(styles.toolbar)}>
                <button type="button" aria-pressed={openAll} onClick={() => setOpenAll((all) => !all)} {...stylex.props(styles.toggle, openAll && styles.toggleOn)}>
                  Open every step
                </button>
              </div>
              {page.stages.map((stage, index) => (
                <div key={stage.guid}>
                  <StageWalk stage={stage} measures={page.measures} openItems={openItems} extras={{ markOf: (guid) => marks.get(guid) ?? null, onOpenStep: openStep }} />
                  <StageSteps
                    stageN={stage.n}
                    purpose={stage.purpose}
                    when={stage.when}
                    steps={shownSteps(index)}
                    removed={afterStages?.[index]?.removed}
                    isOpen={isOpen}
                    onToggle={toggleStep}
                  />
                </div>
              ))}
              {showing === 'after' && <RemovedStages stages={nowPage.after!.removed_stages} />}
              <ToolCaptures captures={page.tool_captures} />
              <PipelineEnd page={page} openItems={openItems} openDelivered={openDelivered} />
            </PipelineColumn>
          )
        }}
      </Loading>
      <Key measures={loaded.status === 'ready' ? keyMeasuresOf(loaded.data.measures, new Set([...loaded.data.stages.flatMap((stage) => stage.marks), ...loaded.data.no_step].map((count) => count.measure))) : []} />
      <Tip />
      {picker && <Picker title={picker.title} items={picker.items} point={picker.point} onClose={closePicker} />}
    </Shell>
  )
}
