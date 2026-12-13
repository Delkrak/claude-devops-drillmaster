import type { Position } from './events.js'
import type { WorkItemState } from './state.js'
import { FEEDBACK_REFS_HELP } from './feedback.js'
import { stepName } from './refs.js'
import type { DescribedWait } from './work.js'
import { findRule, type WorkflowDocument } from './workflow.js'

const quoteBlock = (text: string) => text.split('\n').map((line) => `> ${line}`).join('\n')

export function renderStep(workflow: WorkflowDocument, stageNumber: number, stepNumber: number) {
  const stage = workflow.stages.find((candidate) => candidate.n === stageNumber)
  const step = stage?.steps.find((candidate) => candidate.n === stepNumber)
  if (!stage || !step) return `Work step ${stageNumber}.${stepNumber} does not exist in workflow ${workflow.version}.`
  const rules = step.rules.map((ruleRef) => {
    const rule = findRule(workflow, ruleRef)!
    return `- \`${ruleRef}\`: ${rule.rule}. Verified by: ${rule.verified_by}.`
  })
  const gateArgs = {
    token: '<your agent_token>',
    step: stepName(stageNumber, stepNumber),
    ...(step.gate === 'owner' ? {} : { self_check: step.rules.map((ruleRef) => ({ rule: ruleRef, accepted: true, evidence: '<what shows it, e.g. a command and its output>' })) }),
    text: step.gate === 'owner' ? `<what Owner should look at${step.report.length ? `: ${step.report.join('; ')}` : ''}>` : step.report.length ? `<${step.report.join('; ')}>` : '<what you did>',
  }
  const gateWho = {
    self: 'you judge it yourself',
    drillmaster: 'Drillmaster judges it from your report and the work traces',
    owner: "Owner judges it, in Owner's own words, on your report and the assumptions you reported; no self check",
  }[step.gate]
  const skipWho = { self: 'you decide', drillmaster: 'Drillmaster decides', owner: 'Owner decides' }
  return [
    `## Work step ${stageNumber}.${stepNumber}: ${step.name}`,
    '',
    `Stage ${stage.n} "${stage.name}"${stage.purpose ? `: ${stage.purpose}` : ''}`,
    '',
    ...(stage.if || step.if ? [`Applies only when ${[stage.if, step.if].filter(Boolean).map((condition) => (/ or /.test(condition!) ? `(${condition})` : condition)).join(' and ')}.`, ''] : []),
    '**Do this:**',
    quoteBlock(step.instruction || 'No instruction yet. Do what the step name says, and report what was missing.'),
    '',
    `**Gate:** ${step.gate} (${gateWho}).`,
    '',
    '**Rules the gate checks:**',
    ...(rules.length ? rules : ['- none']),
    '',
    `**Report with the gate:** ${step.report.length ? step.report.join('; ') : 'what you did'}.`,
    ...(step.skippable
      ? ['', `**Skippable** (${skipWho[step.skippable]}): if this work item doesn't need the step, call \`work_skip\` with \`{"token": "<your agent_token>", "step": "${stepName(stageNumber, stepNumber)}", "why": "<why this work item doesn't need it>"}\`.`]
      : []),
    ...(workflow.experiments.length
      ? ['', '**Running experiments:**', ...workflow.experiments.map((experiment) => `- #${experiment.id} ${experiment.change}: ${experiment.hypothesis || experiment.purpose}`)]
      : []),
    '',
    step.gate === 'owner' ? 'When the work is done, hand in the gate with `work_gate`:' : 'When the work is done, hand in the gate with `work_gate`, one self check per rule:',
    '```json',
    JSON.stringify(gateArgs, null, 2),
    '```',
  ].join('\n')
}

/** Where a work item moved to, as the tools tell it. */
export interface Move {
  next: Position
  done: boolean
  session_done?: boolean
  skipped_by_condition?: { step: string; why: string }[]
  waiting_for_inputs?: DescribedWait[]
}

/** The steps skipped on the way, and what comes next for this session: the next step, or a stop where the session's stages end. */
export function renderMove(workflow: WorkflowDocument, move: Move) {
  const skipped = (move.skipped_by_condition ?? []).map((skip) => `- Skipped step ${skip.step}: ${skip.why}`)
  const next = renderNextInSession(workflow, move)
  return skipped.length ? ['**Skipped, as the workflow says for this work item:**', ...skipped, '', next].join('\n') : next
}

function renderNextInSession(workflow: WorkflowDocument, { next, done, session_done: sessionDone, waiting_for_inputs: waitingFor }: Move) {
  if (sessionDone && !done && next.stage !== null) {
    const stage = workflow.stages.find((candidate) => candidate.n === next.stage)
    return [
      "**This session's stages are done.**",
      `The work item is at step ${next.stage}.${next.step}, in stage ${next.stage} "${stage?.name ?? ''}", which this session doesn't work on. Stop here, and tell Owner where the work item is and what comes next.`,
      'A later session takes it up with `work_resume` (the issue, and the stages that session works on).',
    ].join('\n')
  }
  if (waitingFor?.length && next.stage !== null) {
    return [
      `**Step ${next.stage}.${next.step} waits for labels that are not reported**: work can't go on until they are.`,
      renderWaitList(waitingFor),
      '',
      renderNext(workflow, next, done),
    ].join('\n')
  }
  return renderNext(workflow, next, done)
}

export function renderNext(workflow: WorkflowDocument, next: Position, done: boolean) {
  if (done || next.stage === null || next.step === null) {
    return 'Every work gate has passed. Deliver with `work_deliver` (pr, summary, and any artifacts such as screenshots).'
  }
  return renderStep(workflow, next.stage, next.step)
}

/**
 * Every step of the stages a session works on, in one line each, so Agent sees what is ahead and
 * doesn't take a step that comes later for a missing one.
 */
export function renderSessionOutline(workflow: WorkflowDocument, stageGuids: readonly string[] | null, at: Position) {
  const gateWords = { self: 'self gate', drillmaster: 'Drillmaster gate', owner: 'Owner gate' }
  const stages = workflow.stages.filter((stage) => stageGuids === null || stageGuids.includes(stage.guid))
  return [
    "**This session's work stages** (each step's instruction comes when you reach it):",
    ...stages.flatMap((stage) => [
      `- Stage ${stage.n} "${stage.name}"${stage.if ? `, only when ${stage.if}` : ''}`,
      ...stage.steps.map((step) => {
        const details = [gateWords[step.gate], ...(step.if ? [`only when ${step.if}`] : []), ...(step.skippable ? [`skippable (${step.skippable === 'self' ? 'you decide' : `${step.skippable === 'owner' ? 'Owner' : 'Drillmaster'} decides`})`] : [])]
        const here = at.stage === stage.n && at.step === step.n ? ' <- you are here' : ''
        return `  - ${stage.n}.${step.n} ${step.name} (${details.join(', ')})${here}`
      }),
    ]),
  ].join('\n')
}

export function renderStarted(args: { workItemId: string; agentToken: string; issue: string; workflow: WorkflowDocument; move: Move; sessionStages?: string; stageGuids?: readonly string[] }) {
  const lines = [
    `# Work item ${args.workItemId} started: ${args.issue}`,
    '',
    `work_item_id: ${args.workItemId}`,
    `agent_token: ${args.agentToken}`,
    '',
    'Keep the token to yourself, and pass it to every work tool. Report as you go with `work_report`.',
    `Workflow version ${args.workflow.version}.${args.sessionStages ? ` This session works on ${args.sessionStages}, and stops when the last of them is done.` : ''}`,
    '',
  ]
  if (args.workflow.stages.length === 0) {
    lines.push('The workflow has no work stages yet: do your best, and Owner will step in where needed. Deliver with `work_deliver` when the work is done.')
  } else {
    lines.push(renderSessionOutline(args.workflow, args.stageGuids ?? null, args.move.next), '', renderMove(args.workflow, args.move))
  }
  return lines.join('\n')
}

const renderWaitList = (waits: readonly DescribedWait[]) => waits.map((wait) => `- \`${wait.label}\`${wait.description ? `: ${wait.description}` : ''} (${wait.needed_by} needs it)`).join('\n')

/**
 * The labels a work item waits for, as a result shows them after its step: which ones, what each
 * means, what needs it, and how to report them (phase 2 of round 17: `inputs`, or work_input).
 */
export function renderWaitingForLabels(waits: readonly DescribedWait[]) {
  return [
    '**Labels to report, not reported yet:** work can\'t go on past this step without them.',
    renderWaitList(waits),
    'Report them with `inputs` on the gate (a label made from an input by that input: yes or no, or one of its options), or with `work_input`. When they make the step you are at not apply, the work item moves on.',
  ].join('\n')
}

/** A gate or skip whose step the labels it reports make not apply: the step is skipped by its condition. */
export interface NoLongerApplies extends Move {
  no_longer_applies: string
  note: string
}

export function renderNoLongerApplies(workflow: WorkflowDocument, outcome: NoLongerApplies) {
  return [`**Step no longer applies.** ${outcome.no_longer_applies}`, '', outcome.note, '', renderMove(workflow, outcome)].join('\n')
}

export interface LabelsChange extends Move {
  labels: { label: string; value: boolean }[]
}

export function renderLabelsChanged(workflow: WorkflowDocument, change: LabelsChange) {
  return [`**Labels reported:** ${change.labels.map((label) => `${label.label} ${label.value}`).join(', ')}. They count for the steps ahead; the steps passed stay passed.`, '', renderMove(workflow, change)].join('\n')
}

export function renderResumed(args: {
  workItemId: string
  agentToken: string
  issue: string
  workflow: WorkflowDocument
  item: WorkItemState
  sessionStages: string
  outsideSession: boolean
  update?: UpdateSummary
  move: Move
  /** The stages added to the session's, because the work item is in them. */
  addedStages?: string
}) {
  const { item } = args
  const where = item.pending_gate
    ? `The ${item.pending_gate.gate} gate of step ${item.pending_gate.stage}.${item.pending_gate.step} is pending. Check work_status for its verdict.`
    : item.pending_skip
      ? `The skip of step ${item.pending_skip.stage}.${item.pending_skip.step} waits for a decision. Check work_status.`
      : item.status === 'delivered'
        ? 'The work item is delivered. Only your workflow post mortem remains (work_post_mortem).'
        : args.outsideSession && item.stage !== null
          ? `The work item is at step ${item.stage}.${item.step}, which is not in the stages this session works on. Tell Owner, and don't go on.`
          : renderMove(args.workflow, args.move)
  return [
    `# Work item ${args.workItemId} resumed: ${args.issue}`,
    '',
    `work_item_id: ${args.workItemId}`,
    `agent_token: ${args.agentToken}`,
    '',
    'This token replaces the earlier one, which no longer works. Keep it to yourself, and pass it to every work tool.',
    `Workflow version ${args.workflow.version}. This session works on ${args.sessionStages}, and stops when the last of them is done.`,
    ...(args.addedStages ? [`${args.addedStages[0]!.toUpperCase()}${args.addedStages.slice(1)} is added to the stages you named: the work item is there, so this session works on it too.`] : []),
    '',
    renderSessionOutline(args.workflow, item.stage_guids, { stage: item.stage, step: item.step }),
    ...(args.update ? ['', renderUpdate(args.update)] : []),
    '',
    where,
  ].join('\n')
}

export interface GateOutcome extends Partial<Move> {
  update?: UpdateSummary
  verdict: 'accepted' | 'rejected' | 'pending' | 'superseded'
  by?: string
  rule?: string | null
  why?: string
  stage?: number
  step?: number
  note?: string
}

export function renderGateOutcome(workflow: WorkflowDocument, outcome: GateOutcome) {
  const at = outcome.stage !== undefined ? ` (work step ${outcome.stage}.${outcome.step})` : ''
  switch (outcome.verdict) {
    case 'accepted':
      return [
        `**Gate accepted** by ${outcome.by}${at}. ${outcome.why ?? ''}`.trim(),
        ...(outcome.update ? ['', renderUpdate(outcome.update)] : []),
        '',
        renderMove(workflow, { ...outcome, next: outcome.next!, done: outcome.done ?? false }),
      ].join('\n')
    case 'rejected':
      return [
        `**Gate rejected** by ${outcome.by}${at}${outcome.rule ? `, citing \`${outcome.rule}\`` : ''}: ${outcome.why ?? ''}`,
        '',
        'A rejection is an impediment: report what got in the way with `work_report` (kind impediment), fix it, and hand the gate in again.',
        '',
        renderNext(workflow, outcome.next!, false),
      ].join('\n')
    default:
      return `**Gate ${outcome.verdict}**${at}. ${outcome.note ?? ''}`.trim()
  }
}

export const renderReported = (kind: string, position: Position) =>
  `Recorded your ${kind} report${position.stage !== null ? ` at work step ${position.stage}.${position.step}` : ''}. Carry on.`

export function renderDelivered(workItemId: string, pr: string, artifacts: string[]) {
  return [
    `**Delivered** ${workItemId} as ${pr}.${artifacts.length ? ` Artifacts: ${artifacts.join(', ')}.` : ''}`,
    '',
    'Drillmaster writes its post mortem now. Write yours with `work_post_mortem`:',
    '```json',
    JSON.stringify(
      {
        token: '<your agent_token>',
        keep: [{ refs: ['step 1.1'], text: '<what in the workflow helped>' }],
        change: [{ refs: ['rule pr 1.1'], text: '<what got in the way, and how to change it>' }],
        experiment_reflections: [{ experiment: 1, text: '<how this running experiment did>' }],
      },
      null,
      2,
    ),
    `In each keep and change entry, ${FEEDBACK_REFS_HELP} Leave experiment_reflections empty when no experiment runs.`,
    '```',
  ].join('\n')
}

export const renderPostMortemRecorded = (workItemId: string) => `Recorded your workflow post mortem for ${workItemId}. The work item is done.`

/** What Owner already decided in Owner's own words, read by Drillmaster: supersedes anything above that still waits for Owner. */
export function renderDecidedInChat(lines: readonly string[]) {
  return ['**Owner already decided in chat**, as Drillmaster read it. This holds over anything above that still waits for Owner:', ...lines.map((line) => `- ${line}`)].join('\n')
}

/** What waits for Owner's decision, as information: Agent asks Owner in its own words. */
export function renderWaitingForOwner(waiting: readonly { header: string; question: string; still_waiting_because?: string }[]) {
  return [
    `**Waiting for Owner's decision.** Owner decides in Owner's own words, in chat or in your own question; Drillmaster reads Owner's answer when work_status is called (for a hand-in of the staged change, workflow_stage show).`,
    ...waiting.map(
      (question) => `- ${question.header}: ${question.question}${question.still_waiting_because ? `\n  Drillmaster read Owner's latest words and did not decide it: ${question.still_waiting_because}` : ''}`,
    ),
  ].join('\n')
}

export interface UpdateSummary {
  from_version: string
  to_version: string
  kept: string[]
  went_through?: string[]
  changes: string[]
}

export function renderUpdate(update: UpdateSummary) {
  return [
    `**The work item updated from workflow ${update.from_version} to ${update.to_version}** before this step, as the step allows.`,
    `Kept as done: ${update.kept.length ? `step ${update.kept.join(', ')}` : 'no step'}. It resumes at the first step that changed or is still to do.`,
    ...(update.went_through?.length ? [`Gone through, as Owner agreed for these changes: step ${update.went_through.join(', ')} (kept as done though changed, or added behind the work item).`] : []),
    '',
    'What changed:',
    ...update.changes,
  ].join('\n')
}

export interface SkipOutcome extends Partial<Move> {
  skip: 'accepted' | 'rejected' | 'pending'
  by?: string
  decided_by?: string
  why?: string
  stage: number
  step: number
  update?: UpdateSummary
  note?: string
}

export function renderSkipOutcome(workflow: WorkflowDocument, outcome: SkipOutcome) {
  const at = `step ${outcome.stage}.${outcome.step}`
  switch (outcome.skip) {
    case 'accepted':
      return [
        `**Skipped** ${at} (${outcome.by}): ${outcome.why}`,
        ...(outcome.update ? ['', renderUpdate(outcome.update)] : []),
        '',
        renderMove(workflow, { ...outcome, next: outcome.next!, done: outcome.done ?? false }),
      ].join('\n')
    case 'rejected':
      return [`**Skip rejected** by ${outcome.by}: ${outcome.why}`, '', 'Do the step.', '', renderNext(workflow, outcome.next!, false)].join('\n')
    default:
      return `**Skip of ${at} pending.** ${outcome.note ?? ''}`.trim()
  }
}
