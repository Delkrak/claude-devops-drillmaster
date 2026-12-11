import * as stylex from '@stylexjs/stylex'
import { useState } from 'react'
import { api, usePolled } from '../api'
import { href } from '../router'
import { colors, font, shape, space } from '../styles/tokens.stylex'
import { Loading } from '../ui/Loading'
import { Shell } from '../ui/Shell'
import { ProjectNav } from './ProjectNav'
import { StagedBand } from './workflow/StagedBand'
import { markWords, RemovedStages, stageAnchorId, StageSteps, stepAnchorId, ToolCaptures, type ShownStep } from './workflow/StepProcess'

const styles = stylex.create({
  layout: {
    display: 'grid',
    gridTemplateColumns: 'minmax(200px, 260px) minmax(0, 1fr)',
    columnGap: space.xxl,
    maxWidth: '1180px',
    marginInline: 'auto',
    paddingInline: space.xxl,
    paddingBottom: '50vh',
  },
  index: {
    position: 'sticky',
    top: shape.headerHeight,
    alignSelf: 'start',
    maxHeight: `calc(100vh - ${shape.headerHeight})`,
    overflowY: 'auto',
    paddingBlock: space.xl,
    fontFamily: font.sans,
    fontSize: font.sizeSm,
  },
  indexHeading: { color: colors.dim, fontSize: font.sizeSm, fontWeight: font.weightBold, letterSpacing: '2px', textTransform: 'uppercase', margin: 0, paddingBottom: space.md },
  indexList: { listStyle: 'none', margin: 0, padding: 0 },
  indexStage: { paddingTop: space.md },
  indexEntry: {
    display: 'flex',
    gap: space.sm,
    alignItems: 'baseline',
    width: '100%',
    textAlign: 'start',
    backgroundColor: 'transparent',
    borderWidth: 0,
    borderStyle: 'none',
    paddingInline: 0,
    paddingBlock: '3px',
    color: { default: colors.line, ':hover': colors.sand },
    fontFamily: font.sans,
    fontSize: font.sizeSm,
    cursor: 'pointer',
  },
  indexStageEntry: { fontWeight: font.weightHeavy },
  indexStep: { paddingLeft: space.lg },
  indexNumber: { color: colors.dim, fontVariantNumeric: 'tabular-nums', minWidth: '2.2em' },
  indexMark: { color: colors.sand, fontSize: '11px', fontWeight: font.weightHeavy, textTransform: 'uppercase', letterSpacing: '1px' },
  indexRemoved: { color: colors.dim, textDecoration: 'line-through', paddingBlock: '3px', paddingLeft: space.lg },
  body: { paddingBlock: space.xl, minWidth: 0 },
  version: { color: colors.dim, fontFamily: font.sans, fontSize: font.sizeSm, margin: 0, paddingBottom: space.md },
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

/** The process to read: every stage and step with its rules, and the staged change after it. */
export function ProcessPage({ projectId, at }: { projectId: string; at: string | null }) {
  const loaded = usePolled(() => api.workflowPage(projectId, at), `${projectId}@${at ?? 'now'}`, at ? null : undefined, projectId)
  const [chosenView, setChosenView] = useState<'now' | 'after'>('after')
  const version = loaded.status === 'ready' ? loaded.data.workflow_version : undefined
  return (
    <Shell title="Process" aside={<ProjectNav projectId={projectId} at={at} version={version} nowHref={href.process(projectId)} currentPage="process" />}>
      <Loading loaded={loaded}>
        {(page) => {
          const showing = page.after ? chosenView : 'now'
          const after = showing === 'after' ? page.after : null
          const stages: ShownStage[] = after ? after.stages : page.stages
          const captures = after ? after.tool_captures : page.tool_captures
          const removedStages = after?.removed_stages ?? []
          return (
            <>
              {page.staged && <StagedBand band={page.staged} showing={showing} show={setChosenView} />}
              <div {...stylex.props(styles.layout)}>
                <nav {...stylex.props(styles.index)} aria-label="the process" data-testid="process-index">
                  <h2 {...stylex.props(styles.indexHeading)}>Process</h2>
                  <ul {...stylex.props(styles.indexList)}>
                    {stages.map((stage) => (
                      <li key={stage.guid} {...stylex.props(styles.indexStage)}>
                        <button type="button" onClick={() => scrollTo(stageAnchorId(stage.n))} {...stylex.props(styles.indexEntry, styles.indexStageEntry)}>
                          <span {...stylex.props(styles.indexNumber)}>{stage.n}</span>
                          <span>{stage.name}</span>
                          {stage.mark && <span {...stylex.props(styles.indexMark)}>{stage.mark}</span>}
                        </button>
                        <ul {...stylex.props(styles.indexList)}>
                          {stage.steps.map((step) => {
                            const mark = markWords(step)
                            return (
                              <li key={step.guid} {...stylex.props(styles.indexStep)}>
                                <button type="button" onClick={() => scrollTo(stepAnchorId(step.guid))} {...stylex.props(styles.indexEntry)}>
                                  <span {...stylex.props(styles.indexNumber)}>
                                    {stage.n}.{step.n}
                                  </span>
                                  <span>{step.name}</span>
                                  {mark && <span {...stylex.props(styles.indexMark)}>{mark}</span>}
                                </button>
                              </li>
                            )
                          })}
                          {(stage.removed ?? []).map((step) => (
                            <li key={step.ref} {...stylex.props(styles.indexRemoved)}>
                              {step.ref} {step.name}
                            </li>
                          ))}
                        </ul>
                      </li>
                    ))}
                    {removedStages.map((stage) => (
                      <li key={stage.n} {...stylex.props(styles.indexStage, styles.indexRemoved)}>
                        {stage.n} {stage.name}
                      </li>
                    ))}
                    {captures.length > 0 && (
                      <li {...stylex.props(styles.indexStage)}>
                        <button type="button" onClick={() => scrollTo('tool-captures')} {...stylex.props(styles.indexEntry, styles.indexStageEntry)}>
                          tool captures
                        </button>
                      </li>
                    )}
                  </ul>
                </nav>
                <div {...stylex.props(styles.body)} data-testid="process-body">
                  <p {...stylex.props(styles.version)}>
                    {after ? `Workflow ${after.workflow_version}, after the staged change` : `Workflow ${page.workflow_version}`}
                  </p>
                  {stages.length === 0 && <p {...stylex.props(styles.version)}>The workflow has no stages yet.</p>}
                  {stages.map((stage) => (
                    <StageSteps key={stage.guid} stage={stage} steps={stage.steps} removed={stage.removed} />
                  ))}
                  <RemovedStages stages={removedStages} />
                  <ToolCaptures captures={captures} />
                </div>
              </div>
            </>
          )
        }}
      </Loading>
    </Shell>
  )
}
