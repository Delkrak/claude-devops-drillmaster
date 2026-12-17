import * as stylex from '@stylexjs/stylex'
import { useState } from 'react'
import { api, usePolled } from '../api'
import { href } from '../router'
import { colors, font, shape, space } from '../styles/tokens.stylex'
import type { ChangeRow, Scoreboard } from '../types'
import { ChangeItem, ChangeList, DetailLabel, DetailPara, EditLine, Edits, StagedChanges, VersionLink } from '../ui/change/List'
import { Empty } from '../ui/Empty'
import { Loading } from '../ui/Loading'
import { Shell } from '../ui/Shell'
import { Tip } from '../ui/workflow/Tip'
import { ProjectNav } from './ProjectNav'
import { RetrospectivesView } from './RetrospectivesView'
import { editWords } from './changeWords'
import { measureValueInWords } from './tokenWords'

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
  agent_tokens_per_item: "Agent's tokens per work item",
  agent_cost_per_item: "what Agent's tokens cost per work item",
  drillmaster_tokens_per_item: "Drillmaster's tokens per work item",
  drillmaster_cost_per_item: "what Drillmaster's tokens cost per work item",
}

const formatNumber = (value: number | null) => (value === null ? '–' : String(Math.round(value * 100) / 100))

// A version's row says how many items its scoreboard rests on (issue #66).
const verdictWord = (change: ChangeRow) => (change.counted > 0 ? `${change.counted} item${change.counted === 1 ? '' : 's'} so far` : 'no items yet')

function verdictTip(change: ChangeRow) {
  if (change.measure === null || change.after === null) return 'no work item delivered on it yet'
  const before = change.scoreboard?.measures.find((measure) => measure.name === change.measure)?.before
  return `${change.measure}: ${formatNumber(change.after)} over ${change.counted} item${change.counted === 1 ? '' : 's'}${before ? ` · ${formatNumber(before.average)} on ${before.version}, over ${before.items} item${before.items === 1 ? '' : 's'}` : ' · no version before to compare'}`
}

function measureHeader(changes: readonly ChangeRow[]) {
  const measureNames = [...new Set(changes.flatMap((change) => (change.measure ? [change.measure] : [])))]
  const measureInWords = measureNames.length === 1 ? (MEASURE_IN_WORDS[measureNames[0]!] ?? measureNames[0]!) : 'the measure'
  // Every measure Drillmaster has is lower-is-better.
  return `${measureInWords} · lower is better`
}

/** How work went on a version: each measure against the version before, and the steps where rejections and occurrences fell (issue #66). */
function ScoreboardLines({ scoreboard }: { scoreboard: Scoreboard }) {
  if (scoreboard.delivered.length === 0) return <DetailPara dim>No work item delivered on it yet{scoreboard.abandoned ? `; ${scoreboard.abandoned} abandoned` : ''}.</DetailPara>
  return (
    <StagedChanges>
      {scoreboard.measures.map((measure) => (
        <li key={measure.name} data-testid="scoreboard-measure">
          {MEASURE_IN_WORDS[measure.name] ?? measure.name}: {measure.average === null ? 'no items yet' : `${measureValueInWords(measure.name, measure.average)} over ${measure.items}`}
          {measure.before ? ` (v${measure.before.version}: ${measureValueInWords(measure.name, measure.before.average)} over ${measure.before.items}${measure.definition_changed ? ', defined differently' : ''})` : ''}
          {Object.entries(measure.left_out ?? {}).length > 0 && `; left out: ${Object.entries(measure.left_out ?? {}).map(([why, count]) => `${count} ${why}`).join(', ')}`}
        </li>
      ))}
      {scoreboard.steps.map((step) => (
        <li key={step.step}>
          {step.step}: {step.rejections} sent back
          {Object.entries(step.occurrences)
            .map(([measure, count]) => `, ${measure} ${count}`)
            .join('')}
        </li>
      ))}
      {scoreboard.abandoned > 0 && <li>{scoreboard.abandoned} abandoned, in no measure</li>}
    </StagedChanges>
  )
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
                    tone="tooEarly"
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
                    {change.note && (
                      <>
                        <DetailLabel>note on the version</DetailLabel>
                        <DetailPara>{change.note}</DetailPara>
                      </>
                    )}
                    {change.scoreboard && (
                      <>
                        <DetailLabel>scoreboard</DetailLabel>
                        <ScoreboardLines scoreboard={change.scoreboard} />
                      </>
                    )}
                    {change.staged && (
                      <>
                        <DetailLabel>
                          staged hand-in {change.staged.hand_in}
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
