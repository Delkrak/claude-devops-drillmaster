import * as stylex from '@stylexjs/stylex'
import { useState } from 'react'
import { api, usePolled } from '../api'
import { href } from '../router'
import { colors, font, shape, space } from '../styles/tokens.stylex'
import type { ChangeRow } from '../types'
import { ChangeItem, ChangeList, DetailLabel, DetailPara, EditLine, Edits, MeasureBars, StagedChanges, VersionLink } from '../ui/change/List'
import { Empty } from '../ui/Empty'
import { Loading } from '../ui/Loading'
import { Shell } from '../ui/Shell'
import { Tip } from '../ui/workflow/Tip'
import { ProjectNav } from './ProjectNav'
import { RetrospectivesView } from './RetrospectivesView'
import { editWords } from './changeWords'

const styles = stylex.create({
  tabsWrap: {
    width: '100%',
    maxWidth: shape.pipelineWidth,
    marginInline: 'auto',
    paddingInline: space.xxl,
    paddingTop: space.xl,
    fontFamily: font.sans,
  },
  retroWrap: {
    width: '100%',
    maxWidth: shape.pipelineWidth,
    marginInline: 'auto',
    paddingInline: space.xxl,
    paddingBlock: space.lg,
  },
  tabs: {
    display: 'inline-flex',
    padding: '3px',
    borderRadius: shape.radiusLg,
    backgroundColor: colors.surfaceBand,
    borderWidth: shape.borderWidth,
    borderStyle: 'solid',
    borderColor: colors.rule,
    gap: '2px',
  },
  tab: {
    paddingBlock: '5px',
    paddingInline: space.lg,
    borderRadius: shape.radiusSm,
    borderWidth: 0,
    borderStyle: 'none',
    backgroundColor: 'transparent',
    color: { default: colors.dim, ':hover': colors.line },
    fontFamily: font.sans,
    fontSize: font.sizeSm,
    fontWeight: font.weightBold,
    cursor: 'pointer',
    outline: { default: 'none', ':focus-visible': `2px solid ${colors.accent}` },
  },
  tabActive: {
    backgroundColor: colors.surface,
    color: colors.line,
    boxShadow: shape.shadow,
  },
})

const MEASURE_IN_WORDS: Record<string, string> = {
  owner_friction_per_item: 'your step-ins per work item',
  gate_rejections_per_item: 'gates sent back per work item',
  review_rounds_per_item: 'review rounds per work item',
  minutes_per_item: 'minutes per work item',
  tool_calls_per_item: 'tool calls per work item',
}

const formatNumber = (value: number | null) => (value === null ? '–' : String(Math.round(value * 100) / 100))

const verdictWord = (change: ChangeRow) => change.outcome ?? 'not measured'

function verdictTip(change: ChangeRow) {
  const baseline = `baseline ${formatNumber(change.before)} ± ${formatNumber(change.before_sd)} (SD)${change.before_items !== null ? `, from ${change.before_items} work item${change.before_items === 1 ? '' : 's'}` : ''}`
  if (change.outcome === 'insufficient data') return `n = ${change.counted} of ${change.judge_after} · ${baseline}`
  if (change.outcome === null) return 'no measure set for this change'
  return `n = ${change.counted} · ${baseline}${change.outcome === 'below target' ? ' · target not met' : ''}`
}

function measureHeader(changes: readonly ChangeRow[]) {
  const measureNames = [...new Set(changes.flatMap((change) => (change.measure ? [change.measure] : [])))]
  const measureInWords = measureNames.length === 1 ? (MEASURE_IN_WORDS[measureNames[0]!] ?? measureNames[0]!) : 'the measure'
  // Every measure Drillmaster has is lower-is-better.
  return `${measureInWords} · lower is better`
}

export function ChangesPage({ projectId, at }: { projectId: string; at: string | null }) {
  const loaded = usePolled(() => api.changes(projectId, at), `${projectId}@${at ?? 'now'}`, at ? null : undefined, projectId)
  const loadedProject = usePolled(() => api.project(projectId), `${projectId}:project`, at ? null : undefined, projectId)
  const [tab, setTab] = useState<'changes' | 'retros'>('changes')
  const [openVersions, setOpenVersions] = useState<ReadonlySet<string>>(new Set())
  const toggleVersion = (version: string) =>
    setOpenVersions((current) => {
      const next = new Set(current)
      if (!next.delete(version)) next.add(version)
      return next
    })
  const retros = loadedProject.status === 'ready' ? loadedProject.data.retrospectives : []
  const changeCount = loaded.status === 'ready' ? loaded.data.length : 0

  return (
    <Shell title="Changes" aside={<ProjectNav projectId={projectId} at={at} nowHref={href.changes(projectId)} currentPage="changes" />}>
      {!at && (
        <div {...stylex.props(styles.tabsWrap)}>
          <div role="tablist" aria-label="changes and retrospectives" data-testid="changes-tabs" {...stylex.props(styles.tabs)}>
            <button type="button" role="tab" aria-selected={tab === 'changes'} onClick={() => setTab('changes')} {...stylex.props(styles.tab, tab === 'changes' && styles.tabActive)}>
              workflow changes{changeCount > 0 ? ` · ${changeCount}` : ''}
            </button>
            <button type="button" role="tab" aria-selected={tab === 'retros'} onClick={() => setTab('retros')} {...stylex.props(styles.tab, tab === 'retros' && styles.tabActive)}>
              retrospectives{retros.length > 0 ? ` · ${retros.length}` : ''}
            </button>
          </div>
        </div>
      )}

      {tab === 'retros' && !at ? (
        <div {...stylex.props(styles.retroWrap)}>
          <Loading loaded={loadedProject}>
            {(project) => <RetrospectivesView projectId={projectId} retrospectives={project.retrospectives} workItems={project.work_items} />}
          </Loading>
        </div>
      ) : (
        <Loading loaded={loaded}>
          {(changes) =>
            changes.length === 0 ? (
              <Empty>No changes to the workflow yet.</Empty>
            ) : (
              <ChangeList measure={measureHeader(changes)}>
                {changes.map((change) => (
                  <ChangeItem
                    key={change.version}
                    version={change.version}
                    change={change.change}
                    before={formatNumber(change.before)}
                    after={formatNumber(change.after)}
                    verdict={verdictWord(change)}
                    tip={verdictTip(change)}
                    tone={change.outcome === 'significant' ? 'helped' : change.outcome === 'below target' || change.outcome === 'not significant' ? 'notProven' : 'tooEarly'}
                    open={openVersions.has(change.version)}
                    onToggle={() => toggleVersion(change.version)}
                  >
                    <DetailLabel>what changed</DetailLabel>
                    <DetailPara>{change.change}</DetailPara>
                    {change.purpose && (
                      <>
                        <DetailLabel>why it was made</DetailLabel>
                        <DetailPara>{change.purpose}</DetailPara>
                      </>
                    )}
                    {change.hypothesis && (
                      <>
                        <DetailLabel>hypothesis</DetailLabel>
                        <DetailPara>{change.hypothesis}</DetailPara>
                      </>
                    )}
                    {change.outcome && (
                      <>
                        <DetailLabel>measurement</DetailLabel>
                        {change.before !== null && change.after !== null && (
                          <MeasureBars
                            before={change.before}
                            after={change.after}
                            tone={change.outcome === 'significant' ? 'helped' : change.outcome === 'below target' || change.outcome === 'not significant' ? 'notProven' : 'tooEarly'}
                          />
                        )}
                        <DetailPara dim>{verdictTip(change)}</DetailPara>
                      </>
                    )}
                    {change.staged && (
                      <>
                        <DetailLabel>
                          staged hand-in {change.staged.hand_in}
                          {change.staged.retro_ids.length > 0 ? ` · ${change.staged.retro_ids.join(', ')}` : ' · outside a retrospective'}
                        </DetailLabel>
                        <StagedChanges>
                          {change.staged.changes.map((stagedChange, index) => (
                            <li key={index}>
                              {stagedChange.change}: {stagedChange.purpose} ({stagedChange.open_items === 'redo' ? 'open work items redo it' : 'open work items go through'})
                            </li>
                          ))}
                        </StagedChanges>
                      </>
                    )}
                    {change.edits.length > 0 && (
                      <>
                        <DetailLabel>in the workflow</DetailLabel>
                        <Edits>
                          {change.edits.map((edit) => {
                            const words = editWords(edit)
                            return <EditLine key={`${edit.what}-${edit.ref}`} what={words.what} refName={words.ref} name={words.name} code={words.code} />
                          })}
                        </Edits>
                      </>
                    )}
                    <VersionLink to={href.process(projectId, change.at)}>view workflow {change.version} ›</VersionLink>
                  </ChangeItem>
                ))}
              </ChangeList>
            )
          }
        </Loading>
      )}
      <Tip />
    </Shell>
  )
}
