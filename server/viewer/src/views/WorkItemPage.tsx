import { useEffect, useMemo, useState } from 'react'
import { api, usePolled } from '../api'
import { href } from '../router'
import { dayAndTime } from '../time'
import type { StepProcess, WorkflowPageStage, WorkItemPage as Page } from '../types'
import { DeeperButton, RouteColumn } from '../ui/item/route'
import { ItemTitle, Strong } from '../ui/item/Title'
import { Loading } from '../ui/Loading'
import { Shell } from '../ui/Shell'
import { Key, type KeyMark } from '../ui/workflow/Key'
import { stopKindOf } from '../ui/workflow/marks'
import { Tip } from '../ui/workflow/Tip'
import { ItemLabels } from './item/Labels'
import { ItemTokens } from './item/Tokens'
import { Route, type OpenedDepths } from './item/Route'
import type { DetailDepth } from './item/StepDetail'
import { WorkItemTimelineModal } from './item/TimelineModal'
import { keyMeasuresOf } from './measures'
import { ProjectNav, stagedIndicatorOf } from './ProjectNav'

export function ItemState({ page }: { page: Page }) {
  if (page.stopped) {
    return (
      <>
        stopped <Strong>{dayAndTime(page.stopped.at)}</Strong>
        {page.stopped.step ? <> at step {page.stopped.step}</> : null}: {page.stopped.why.trim().split('\n')[0]}
      </>
    )
  }
  if (page.abandoned) {
    return (
      <>
        abandoned <Strong>{dayAndTime(page.abandoned.at)}</Strong>
        {page.abandoned.step ? <> at step {page.abandoned.step}</> : null}
      </>
    )
  }
  if (page.delivered) {
    return (
      <>
        delivered <Strong>{dayAndTime(page.delivered.at)}</Strong>
      </>
    )
  }
  const currentStep = page.stages.flatMap((stage) => stage.steps).find((step) => step.status === 'here')
  return currentStep ? (
    <>
      in progress at <Strong>{currentStep.name}</Strong>
    </>
  ) : (
    <>waiting to be delivered</>
  )
}

/** Each stop and take-over of the work item (issue #54): who held it, as it changed. */
function ItemHolding({ holding }: { holding: Page['holding'] }) {
  if (holding.length === 0) return null
  const at = (step: string | null) => (step ? ` at ${step}` : '')
  return (
    <ul data-testid="item-holding" style={{ margin: 0, paddingInlineStart: '18px', fontSize: '13px', lineHeight: 1.6 }}>
      {holding.map((entry) => (
        <li key={`${entry.at}-${entry.kind}`}>
          {dayAndTime(entry.at)}:{' '}
          {entry.kind === 'stopped' ? `stopped${at(entry.step)}: ${entry.why}` : entry.kind === 'left' ? `left without a stop${at(entry.step)}: ${entry.why}` : `taken over by another session${at(entry.step)}`}
        </li>
      ))}
    </ul>
  )
}

function keyMarksOf(page: Page): KeyMark[] {
  const steps = page.stages.flatMap((stage) => stage.steps)
  const verdicts = steps.flatMap((step) => step.happened.verdicts)
  const isDrawn: Record<KeyMark, boolean> = {
    always: steps.some((step) => stopKindOf(step) === 'always'),
    if: steps.some((step) => stopKindOf(step) === 'if'),
    approve: steps.some((step) => stopKindOf(step) === 'approve'),
    review: steps.some((step) => stopKindOf(step) === 'review'),
    passed: verdicts.some((verdict) => verdict.by === 'drillmaster' && verdict.accepted),
    sentBack: verdicts.some((verdict) => verdict.by !== 'agent' && !verdict.accepted),
    skipped: steps.some((step) => step.status === 'skipped'),
    ahead: steps.some((step) => step.status === 'ahead' || step.status === 'here'),
    workItem: false,
    waiting: false,
    here: steps.some((step) => step.status === 'here'),
    delivered: page.delivered !== null,
    afterDelivery: page.delivered !== null,
  }
  return (Object.keys(isDrawn) as KeyMark[]).filter((mark) => isDrawn[mark])
}

export function WorkItemPage({ projectId, workItemId, at }: { projectId: string; workItemId: string; at: string | null }) {
  const loaded = usePolled(() => api.workItemPage(projectId, workItemId, at), `${projectId}/${workItemId}@${at ?? 'now'}`, at ? null : undefined, projectId)
  const loadedWorkflow = usePolled(() => api.workflowPage(projectId, at), `${projectId}@${at ?? 'now'}:wf`, at ? null : undefined, projectId)
  const stepProcesses = useMemo(() => {
    const map = new Map<string, StepProcess>()
    if (loadedWorkflow.status === 'ready') {
      for (const stage of loadedWorkflow.data.stages) {
        for (const step of stage.steps) map.set(step.guid, step.process)
      }
    }
    return map
  }, [loadedWorkflow])
  const workflowStages = useMemo(() => {
    const map = new Map<string, WorkflowPageStage>()
    if (loadedWorkflow.status === 'ready') {
      for (const stage of loadedWorkflow.data.stages) map.set(stage.guid, stage)
    }
    return map
  }, [loadedWorkflow])
  const [opened, setOpened] = useState<OpenedDepths>(new Map())
  const [timelineOpen, setTimelineOpen] = useState(false)

  useEffect(() => {
    setOpened(new Map())
    setTimelineOpen(false)
  }, [workItemId])

  const onOpen = (key: string, depth: DetailDepth | null) =>
    setOpened((current) => {
      if (depth === null) {
        const next = new Map(current)
        next.delete(key)
        return next
      }
      return new Map([[key, depth]])
    })

  const page = loaded.status === 'ready' ? loaded.data : null
  const staged = loadedWorkflow.status === 'ready' ? stagedIndicatorOf(loadedWorkflow.data.staged) : null
  return (
    <Shell
      title={page ? `Work item ${page.issue}` : 'Work item'}
      version={page?.workflow_version}
      aside={<ProjectNav projectId={projectId} at={at} version={page?.workflow_version} nowHref={href.workItem(projectId, workItemId)} currentPage="workItem" staged={staged} />}
    >
      <Loading loaded={loaded}>
        {(loadedPage) => (
          <RouteColumn>
            <ItemTitle
              itemKey={loadedPage.key}
              title={loadedPage.title}
              issue={loadedPage.issue}
              state={<ItemState page={loadedPage} />}
              actions={
                <DeeperButton
                  testId="open-timeline-btn"
                  tip="See all gathered information in a timeline with approximate token usage"
                  active={timelineOpen}
                  onOpen={() => setTimelineOpen(true)}
                >
                  gathered timeline ›
                </DeeperButton>
              }
              labels={<ItemLabels labels={loadedPage.labels} records={loadedPage.label_records} />}
              notes={
                <>
                  <ItemHolding holding={loadedPage.holding} />
                  <ItemTokens tokens={loadedPage.tokens} />
                </>
              }
              description={loadedPage.description}
            />
            {timelineOpen && <WorkItemTimelineModal projectId={projectId} page={loadedPage} at={at} onClose={() => setTimelineOpen(false)} />}
            <Route
              projectId={projectId}
              page={loadedPage}
              opened={opened}
              onOpen={onOpen}
              processHref={href.process(projectId, at)}
              stepHref={(guid) => href.process(projectId, at, guid)}
              stepProcesses={stepProcesses}
              workflowStages={workflowStages}
            />
            <div style={{ height: '16px' }} />
            <Key
              placement="sticky-bottom"
              marks={keyMarksOf(loadedPage)}
              measures={keyMeasuresOf(
                loadedPage.measures,
                new Set([...loadedPage.stages.flatMap((stage) => stage.steps.flatMap((step) => step.marks)), ...loadedPage.marks_no_step].map((mark) => mark.measure)),
              )}
            />
          </RouteColumn>
        )}
      </Loading>
      <Tip />
    </Shell>
  )
}
