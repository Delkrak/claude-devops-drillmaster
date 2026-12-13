import { useEffect, useState } from 'react'
import { api } from '../../api'
import { timeOfDay } from '../../time'
import type { ItemMark, ShownMeasure, StepProcess, WorkItemArtifact, WorkItemPage, WorkItemPageStep } from '../../types'
import { ActionRow, ArtifactList, BulletList, CallLine, CallList, DeeperButton, DeeperLink, DetailSection, KeptOutput, Label, Level, MarkCard, Para, PrBadge, ProcessHead, Quote, ReportBox, UnderStep } from '../../ui/item/route'
import { toneOfMeasure } from '../measures'
import { StepSpecBody } from '../workflow/StepProcess'
import { asSentence, hasEvidence, keptOutputName, markLabel, whoDecided } from './words'

export type DetailDepth = 1 | 2 | 3

function StepProcessSummary({ process, processHref }: { process: StepProcess; processHref?: string }) {
  return (
    <StepSpecBody
      process={process}
      actions={
        processHref ? (
          <DeeperLink to={processHref} testId="step-rules-link">
            go to step rules ›
          </DeeperLink>
        ) : undefined
      }
    />
  )
}

function MarkText({ mark, measures, placed }: { mark: ItemMark; measures: readonly ShownMeasure[]; placed: boolean }) {
  const tone = toneOfMeasure(measures, mark.measure)
  return (
    <MarkCard tone={tone}>
      <Label tone={tone}>
        {markLabel(mark)} · {timeOfDay(mark.at)}
      </Label>
      {mark.prompts.map((prompt) => (
        <Quote key={prompt}>{prompt}</Quote>
      ))}
      <DetailSection>
        <Label>why it counts</Label>
        <Para>{mark.why}</Para>
      </DetailSection>
      {mark.placed_why && (
        <DetailSection>
          <Label>{placed ? 'why this step should have caught it' : 'why no step covers it'}</Label>
          <Para>{mark.placed_why}</Para>
        </DetailSection>
      )}
    </MarkCard>
  )
}

function WhatHappened({ step, measures }: { step: WorkItemPageStep; measures: readonly ShownMeasure[] }) {
  const { happened } = step
  const nothingHappened = !happened.skip && happened.verdicts.length === 0 && !happened.submitted && happened.reports.length === 0 && step.marks.length === 0
  return (
    <>
      {step.marks.map((mark, index) => (
        <MarkText key={index} mark={mark} measures={measures} placed />
      ))}
      {happened.skip && (
        <DetailSection>
          <Label>skipped</Label>
          <Para>{asSentence(happened.skip.why)}</Para>
        </DetailSection>
      )}
      {happened.verdicts.map((verdict) => (
        <DetailSection key={verdict.at}>
          <Label tone={verdict.accepted ? undefined : 'sand'}>
            {verdict.accepted ? 'passed' : 'sent back'} · {whoDecided(verdict.by)} · {timeOfDay(verdict.at)}
          </Label>
          {verdict.by !== 'agent' && <Para>{verdict.why}</Para>}
        </DetailSection>
      ))}
      {step.status === 'here' && (
        <Label tone="sand">{happened.waiting_for === 'drillmaster' ? "waiting for Drillmaster's review" : happened.waiting_for === 'owner' ? 'waiting for you' : 'Agent is working on this step'}</Label>
      )}
      {happened.submitted && (
        <ReportBox>
          <Label>Agent reported</Label>
          <Para>{happened.submitted}</Para>
        </ReportBox>
      )}
      {nothingHappened && <Para quiet>{step.status === 'here' ? 'Nothing reported here yet.' : 'Not reached yet.'}</Para>}
    </>
  )
}

function Evidence({ step }: { step: WorkItemPageStep }) {
  return (
    <>
      {step.evidence.self_check.map((check) => (
        <ReportBox key={check.rule}>
          <Label>
            {check.accepted ? '✓' : '✗'} Agent checked rule {check.rule}
          </Label>
          <Para>{check.evidence}</Para>
        </ReportBox>
      ))}
      {step.evidence.kept_output.map((output, index) => (
        <DetailSection key={index}>
          <Label>{keptOutputName(output.name)}, as the tool printed them</Label>
          <KeptOutput lines={output.lines} />
        </DetailSection>
      ))}
    </>
  )
}

export function StepRunSection({
  step,
  measures,
  initialDepth = 1,
  onOpenDeeper,
}: {
  step: WorkItemPageStep
  measures: readonly ShownMeasure[]
  initialDepth?: DetailDepth
  onOpenDeeper?: (depth: DetailDepth) => void
}) {
  const isReached = step.status === 'passed' || step.status === 'here'
  const showsEvidence = isReached && hasEvidence(step)
  const hasCalls = isReached && step.calls.length > 0

  // Group additional reported artifacts (e.g. assumptions, impediments) by kind into clean toggle pills.
  const reportsByKind = new Map<string, string[]>()
  for (const report of step.happened.reports) {
    const list = reportsByKind.get(report.kind) ?? []
    list.push(report.text)
    reportsByKind.set(report.kind, list)
  }
  const reportGroups = [...reportsByKind.entries()]
  const hasSummaryReport = Boolean(step.happened.skip || step.happened.verdicts.length || step.happened.submitted || step.marks.length || step.status === 'here')

  const [showReport, setShowReport] = useState(true)
  const [openKinds, setOpenKinds] = useState<Set<string>>(() => new Set())
  const [showEvidence, setShowEvidence] = useState(initialDepth >= 2)
  const [showCalls, setShowCalls] = useState(initialDepth >= 3)

  const evidenceOpen = showsEvidence && showEvidence
  const callsOpen = hasCalls && showCalls
  const hasToggles = hasSummaryReport || reportGroups.length > 0 || showsEvidence || hasCalls

  const toggleKind = (kind: string) =>
    setOpenKinds((current) => {
      const next = new Set(current)
      if (next.has(kind)) next.delete(kind)
      else next.add(kind)
      return next
    })

  return (
    <div data-testid="step-detail">
      <Level>
        {hasToggles && (
          <ActionRow>
            {hasSummaryReport && (
              <DeeperButton active={showReport} onOpen={() => setShowReport((v) => !v)}>
                report
              </DeeperButton>
            )}
            {reportGroups.map(([kind, texts]) => (
              <DeeperButton key={kind} active={openKinds.has(kind)} onOpen={() => toggleKind(kind)}>
                {kind}
                {texts.length > 1 ? ` · ${texts.length}` : ''} ›
              </DeeperButton>
            ))}
            {showsEvidence && (
              <DeeperButton
                active={evidenceOpen}
                onOpen={() => {
                  const next = !evidenceOpen
                  setShowEvidence(next)
                  onOpenDeeper?.(next ? 2 : 1)
                }}
              >
                the evidence ›
              </DeeperButton>
            )}
            {hasCalls && (
              <DeeperButton
                active={callsOpen}
                onOpen={() => {
                  const next = !callsOpen
                  setShowCalls(next)
                  onOpenDeeper?.(next ? 3 : evidenceOpen ? 2 : 1)
                }}
              >
                every tool call · {step.calls.length} ›
              </DeeperButton>
            )}
          </ActionRow>
        )}

        {showReport && <WhatHappened step={step} measures={measures} />}
      </Level>

      {reportGroups
        .filter(([kind]) => openKinds.has(kind))
        .map(([kind, texts]) => (
          <Level key={kind} deeper>
            {texts.map((text, index) => (
              <ReportBox key={index}>
                <Label>{kind}</Label>
                <Para>{text}</Para>
              </ReportBox>
            ))}
          </Level>
        ))}

      {evidenceOpen && (
        <Level deeper>
          <Evidence step={step} />
        </Level>
      )}

      {callsOpen && (
        <Level deeper>
          <CallList>
            {step.calls.map((call, index) => (
              <CallLine key={index} time={timeOfDay(call.at)} tool={call.tool} failed={call.failed} did={call.did} />
            ))}
          </CallList>
        </Level>
      )}
    </div>
  )
}

export function StepDetail({
  step,
  measures,
  depth,
  onOpenDeeper,
  processHref,
  stepProcess,
}: {
  step: WorkItemPageStep
  measures: readonly ShownMeasure[]
  depth: DetailDepth
  onOpenDeeper: (depth: DetailDepth) => void
  processHref?: string
  stepProcess?: StepProcess
}) {
  const isReached = step.status === 'passed' || step.status === 'here'
  const showsEvidence = isReached && hasEvidence(step)
  const hasCalls = isReached && step.calls.length > 0

  // Group additional reported artifacts (e.g. assumptions, impediments) by kind into clean toggle pills.
  const reportsByKind = new Map<string, string[]>()
  for (const report of step.happened.reports) {
    const list = reportsByKind.get(report.kind) ?? []
    list.push(report.text)
    reportsByKind.set(report.kind, list)
  }
  const reportGroups = [...reportsByKind.entries()]
  const hasSummaryReport = Boolean(step.happened.skip || step.happened.verdicts.length || step.happened.submitted || step.marks.length || step.status === 'here')

  const [showReport, setShowReport] = useState(true)
  const [openKinds, setOpenKinds] = useState<Set<string>>(() => new Set())
  const [showEvidence, setShowEvidence] = useState(depth >= 2)
  const [showCalls, setShowCalls] = useState(depth >= 3)

  const evidenceOpen = showsEvidence && showEvidence
  const callsOpen = hasCalls && showCalls
  const hasToggles = hasSummaryReport || reportGroups.length > 0 || showsEvidence || hasCalls || (!stepProcess && Boolean(processHref))

  const toggleKind = (kind: string) =>
    setOpenKinds((current) => {
      const next = new Set(current)
      if (next.has(kind)) next.delete(kind)
      else next.add(kind)
      return next
    })

  return (
    <UnderStep testId="step-detail">
      <Level>
        {stepProcess && <StepProcessSummary process={stepProcess} processHref={processHref} />}

        {hasToggles && (
          <ActionRow>
            {hasSummaryReport && (
              <DeeperButton active={showReport} onOpen={() => setShowReport((v) => !v)}>
                report
              </DeeperButton>
            )}
            {reportGroups.map(([kind, texts]) => (
              <DeeperButton key={kind} active={openKinds.has(kind)} onOpen={() => toggleKind(kind)}>
                {kind}
                {texts.length > 1 ? ` · ${texts.length}` : ''} ›
              </DeeperButton>
            ))}
            {showsEvidence && (
              <DeeperButton
                active={evidenceOpen}
                onOpen={() => {
                  const next = !evidenceOpen
                  setShowEvidence(next)
                  onOpenDeeper(next ? 2 : 1)
                }}
              >
                the evidence ›
              </DeeperButton>
            )}
            {hasCalls && (
              <DeeperButton
                active={callsOpen}
                onOpen={() => {
                  const next = !callsOpen
                  setShowCalls(next)
                  onOpenDeeper(next ? 3 : evidenceOpen ? 2 : 1)
                }}
              >
                every tool call · {step.calls.length} ›
              </DeeperButton>
            )}
            {!stepProcess && processHref && (
              <DeeperLink to={processHref} testId="step-rules-link">
                go to step rules ›
              </DeeperLink>
            )}
          </ActionRow>
        )}

        {showReport && <WhatHappened step={step} measures={measures} />}
      </Level>

      {reportGroups
        .filter(([kind]) => openKinds.has(kind))
        .map(([kind, texts]) => (
          <Level key={kind} deeper>
            {texts.map((text, index) => (
              <ReportBox key={index}>
                <Label>{kind}</Label>
                <Para>{text}</Para>
              </ReportBox>
            ))}
          </Level>
        ))}

      {evidenceOpen && (
        <Level deeper>
          <Evidence step={step} />
        </Level>
      )}

      {callsOpen && (
        <Level deeper>
          <CallList>
            {step.calls.map((call, index) => (
              <CallLine key={index} time={timeOfDay(call.at)} tool={call.tool} failed={call.failed} did={call.did} />
            ))}
          </CallList>
        </Level>
      )}
    </UnderStep>
  )
}

export function DeliveryDetail({
  delivered,
  projectId,
  workItemId,
}: {
  delivered: NonNullable<WorkItemPage['delivered']>
  projectId?: string
  workItemId?: string
}) {
  const [showSummary, setShowSummary] = useState(true)
  const [showAdded, setShowAdded] = useState(delivered.added_steps.length > 0)
  const [showArtifacts, setShowArtifacts] = useState(false)
  const [openAuthors, setOpenAuthors] = useState<Set<string>>(() => new Set())
  const [pr, setPr] = useState<string | null>(null)
  const [artifacts, setArtifacts] = useState<WorkItemArtifact[]>([])

  useEffect(() => {
    if (!projectId || !workItemId) return
    let active = true
    api
      .workItemDetail(projectId, workItemId)
      .then((detail) => {
        if (!active) return
        setPr(detail.item.pr ?? null)
        const list = (detail.item.artifacts ?? []).map((entry) => (typeof entry === 'string' ? { name: entry } : entry))
        setArtifacts(list)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [projectId, workItemId])

  const toggleAuthor = (author: string) =>
    setOpenAuthors((current) => {
      const next = new Set(current)
      if (next.has(author)) next.delete(author)
      else next.add(author)
      return next
    })

  return (
    <UnderStep testId="delivery-detail">
      <Level>
        <ActionRow>
          <DeeperButton active={showSummary} onOpen={() => setShowSummary((v) => !v)}>
            summary
          </DeeperButton>
          {artifacts.length > 0 && (
            <DeeperButton active={showArtifacts} onOpen={() => setShowArtifacts((v) => !v)}>
              artifacts · {artifacts.length} ›
            </DeeperButton>
          )}
          {delivered.added_steps.length > 0 && (
            <DeeperButton active={showAdded} onOpen={() => setShowAdded((v) => !v)}>
              added after delivery · {delivered.added_steps.length} ›
            </DeeperButton>
          )}
          {delivered.post_mortems.map((postMortem) => {
            const name = postMortem.author === 'drillmaster' ? 'Drillmaster' : 'Agent'
            const count = postMortem.keep.length + postMortem.change.length
            return (
              <DeeperButton key={postMortem.author} active={openAuthors.has(postMortem.author)} onOpen={() => toggleAuthor(postMortem.author)}>
                {name} post-mortem · {count} ›
              </DeeperButton>
            )
          })}
        </ActionRow>

        {showSummary && (
          <ReportBox>
            <ProcessHead>
              <Label>delivered · {timeOfDay(delivered.at)}</Label>
              {pr && <PrBadge pr={pr} />}
            </ProcessHead>
            {delivered.summary ? <Para>{delivered.summary}</Para> : <Para quiet>No delivery summary recorded.</Para>}
          </ReportBox>
        )}

        {showArtifacts && projectId && workItemId && artifacts.length > 0 && (
          <ArtifactList artifacts={artifacts} urlOf={(name) => api.artifactUrl(projectId, workItemId, name)} />
        )}

        {showAdded &&
          delivered.added_steps.map((addedStep) => (
            <ReportBox key={addedStep.at}>
              <Label tone="sand">added after delivery · {timeOfDay(addedStep.at)}</Label>
              <Para>{addedStep.text}</Para>
              {addedStep.why && <Para quiet>{addedStep.why}</Para>}
            </ReportBox>
          ))}
      </Level>

      {delivered.post_mortems
        .filter((postMortem) => openAuthors.has(postMortem.author))
        .map((postMortem) => {
          const name = postMortem.author === 'drillmaster' ? 'Drillmaster' : 'Agent'
          return (
            <Level key={postMortem.author} deeper>
              {postMortem.keep.length > 0 && (
                <ReportBox>
                  <Label>{name}: keep</Label>
                  <BulletList items={postMortem.keep} />
                </ReportBox>
              )}
              {postMortem.change.length > 0 && (
                <ReportBox>
                  <Label tone="sand">{name}: change</Label>
                  <BulletList items={postMortem.change} />
                </ReportBox>
              )}
            </Level>
          )
        })}
    </UnderStep>
  )
}

export const NoStepMarksDetail = ({ marks, measures }: { marks: readonly ItemMark[]; measures: readonly ShownMeasure[] }) => (
  <UnderStep testId="no-step-detail">
    <Level>
      {marks.map((mark, index) => (
        <MarkText key={index} mark={mark} measures={measures} placed={false} />
      ))}
    </Level>
  </UnderStep>
)
