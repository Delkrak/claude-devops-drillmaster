import type { NewEvent } from './events.js'
import { resolveRef, stepGuidAt, stepPosition } from './refs.js'
import type { WordsWindow } from './ownerWords.js'
import { questionKeyOf, type ProjectState, type WorkItemState } from './state.js'
import { atStep, decideSkip, describeMove, describeUpdate, inputEventsWithMove, moveOn, nextPosition, stepAt, workflowOfWorkItem } from './work.js'
import { AT_START, findRule, type WorkflowDocument, type WorkItemInput } from './workflow.js'

const MAX_HEADER_LENGTH = 12
const MAX_QUOTED_ANSWER_LENGTH = 300

export interface QuestionOption {
  label: string
  description: string
}

/**
 * Something that waits for Owner's decision, as information: Agent asks Owner in its own words, and
 * Drillmaster reads Owner's answer. `decides_on` is what Owner decides on.
 */
export type OwnerQuestion = {
  question: string
  header: string
  decides_on: string
} & (
  | { kind: 'owner_gate'; work_item_id: string; stage: number; step: number }
  | { kind: 'retro_plan'; retro_id: string; plan: number }
  | { kind: 'owner_input'; work_item_id: string; stage: number | null; step: number | null; input: string; options: QuestionOption[] }
  | { kind: 'step_skip'; work_item_id: string; stage: number; step: number }
)

const header = (text: string) => text.slice(0, MAX_HEADER_LENGTH)

const bulletsOr = (lines: readonly string[], none: string) => (lines.length ? lines.map((line) => `- ${line}`) : [`- ${none}`])

/** What Owner approves at an Owner gate: Agent's report, the assumptions on the work item, and the rules. */
function ownerGatePreview(workflow: WorkflowDocument, item: WorkItemState, stage: number, stepNumber: number, report: string) {
  const step = stepAt(workflow, stage, stepNumber)
  const rules = (step?.rules ?? []).map((ruleRef) => {
    const rule = findRule(workflow, ruleRef)
    return rule ? `${ruleRef}: ${rule.rule} (verified by ${rule.verified_by})` : ruleRef
  })
  return [
    `## ${item.issue}: step ${stage}.${stepNumber} "${step?.name ?? ''}"`,
    ...(item.description ? ['', item.description] : []),
    '',
    '## What Agent reports',
    report.trim() || 'Nothing.',
    '',
    '## Assumptions Agent made',
    ...bulletsOr(item.assumptions.map((assumption) => assumption.text), 'none'),
    '',
    '## The rules it must meet',
    ...bulletsOr(rules, 'none: judge it by what you want'),
  ].join('\n')
}

function ownerGateQuestion(state: ProjectState, item: WorkItemState): OwnerQuestion | undefined {
  const gate = item.pending_gate
  if (gate?.gate !== 'owner') return undefined
  const workflow = workflowOfWorkItem(state, item)
  const step = stepAt(workflow, gate.stage, gate.step)
  return {
    kind: 'owner_gate',
    work_item_id: item.work_item_id,
    stage: gate.stage,
    step: gate.step,
    question: `Owner gate of ${item.work_item_id} (${item.issue}), step ${gate.stage}.${gate.step} "${step?.name ?? ''}": is this what Owner wants?`,
    header: 'Owner gate',
    decides_on: ownerGatePreview(workflow, item, gate.stage, gate.step, gate.text),
  }
}

const MAX_QUOTED_JUSTIFICATION_LENGTH = 200

function stepSkipQuestion(state: ProjectState, item: WorkItemState): OwnerQuestion | undefined {
  const skip = item.pending_skip
  if (skip?.decided_by !== 'owner') return undefined
  const step = stepAt(workflowOfWorkItem(state, item), skip.stage, skip.step)
  const decidesOn = [
    `## ${item.issue}: skip step ${skip.stage}.${skip.step} "${step?.name ?? ''}"?`,
    '',
    '## Why Agent wants to skip it',
    skip.why,
    '',
    '## What the step asks for',
    step?.instruction || 'No instruction.',
  ].join('\n')
  return {
    kind: 'step_skip',
    work_item_id: item.work_item_id,
    stage: skip.stage,
    step: skip.step,
    question: `Skip step ${skip.stage}.${skip.step} "${step?.name ?? ''}" of ${item.work_item_id} (${item.issue})? Agent says: ${quote(skip.why, MAX_QUOTED_JUSTIFICATION_LENGTH)}`,
    header: 'Skip step',
    decides_on: decidesOn,
  }
}

/** The latest retrospective's plan, while Owner has not decided it: one question for all its changes. */
function planQuestion(state: ProjectState): OwnerQuestion | undefined {
  const retro = state.latestRetroId ? state.retros[state.latestRetroId] : undefined
  const plan = retro?.plan
  if (!retro || !plan || plan.decided || plan.applied) return undefined
  return {
    kind: 'retro_plan',
    retro_id: retro.retro_id,
    plan: plan.n,
    question: `Plan ${plan.n} of ${retro.retro_id}: ${plan.changes.length} change${plan.changes.length === 1 ? '' : 's'} to the workflow, applied together. Does Owner approve it?`,
    header: 'Plan',
    decides_on: planPreview(plan),
  }
}

/** What Owner approves in a plan: each change and why, then how the plan as a whole is measured. */
function planPreview(plan: NonNullable<ProjectState['retros'][string]['plan']>) {
  const { experiment } = plan
  return [
    `## The changes (${plan.changes.length})`,
    ...plan.changes.map((planned) => `${planned.id}. ${planned.change}: ${planned.purpose || 'no purpose given'}`),
    '',
    '## How the plan is judged',
    plan.experiment_problem
      ? `Not measured: ${plan.experiment_problem}`
      : `On ${experiment.measure}${experiment.target !== undefined && experiment.target !== null ? `, aiming for ${experiment.target}` : ''}, after ${experiment.judge_after ?? 3} delivered work items.`,
    ...(experiment.hypothesis ? ['', '## What should happen', experiment.hypothesis] : []),
    ...(plan.dropped.length ? ['', '## Left out, as they could not apply', ...plan.dropped.map((left) => `- ${left.change}: ${left.error}`)] : []),
  ].join('\n')
}

function ownerInputQuestions(state: ProjectState, item: WorkItemState): OwnerQuestion[] {
  const workflow = workflowOfWorkItem(state, item)
  const done = new Set([...item.passed_step_guids, ...item.skipped_step_guids])
  const isDue = (input: WorkItemInput) => input.set_at === AT_START || done.has(resolveRef(workflow, input.set_at, { impliedKind: 'step' }).guid!)
  return workflow.inputs
    .filter((input) => input.by === 'owner' && !item.inputs[input.name] && isDue(input))
    .map((input) => ({
      kind: 'owner_input' as const,
      work_item_id: item.work_item_id,
      ...(input.set_at === AT_START ? { stage: null, step: null } : stepPosition(input.set_at)!),
      input: input.name,
      question: `Input "${input.name}" for ${item.work_item_id} (${item.issue}): ${input.instruction}`,
      header: header(input.name),
      options: input.options.map((option) => ({ label: option.value, description: option.description })),
      decides_on: [`## ${item.issue}: ${input.name}`, ...(item.description ? ['', item.description] : []), '', `## The question`, input.instruction].join('\n'),
    }))
}

export function pendingOwnerQuestions(state: ProjectState): OwnerQuestion[] {
  const items = Object.values(state.workItems)
  return [
    ...items.flatMap((item) => ownerGateQuestion(state, item) ?? []),
    ...items.flatMap((item) => stepSkipQuestion(state, item) ?? []),
    ...items.flatMap((item) => (item.status === 'active' ? ownerInputQuestions(state, item) : [])),
    ...[planQuestion(state)].filter((question) => question !== undefined),
  ]
}

const quote = (text: string, maxLength = MAX_QUOTED_ANSWER_LENGTH) => (text.length > maxLength ? `${text.slice(0, maxLength)}...` : text)

/** Owner's decision that Drillmaster's judge read in Owner's own words: an acceptance or a rejection. */
export interface ChatDecision {
  decision: 'accepted' | 'rejected'
  /** The event of Owner's words. */
  owner_words: string
  /** Owner's words, short. */
  quote: string
  /** For an input: the option Owner chose. */
  value?: string
}

export interface AnswerOutcome {
  events: NewEvent[]
  lines: string[]
}

const decidedVia = (chat: ChatDecision) => ({ via: 'chat' as const, owner_words: chat.owner_words })
const chatWhy = (chat: ChatDecision) => `Owner ${chat.decision} in chat: "${quote(chat.quote)}"`
const inChat = (chat: ChatDecision) => ` in chat ("${quote(chat.quote)}")`

/**
 * Decides a question by a decision Drillmaster's judge read in Owner's own words: an acceptance
 * approves, or sets the input to the option Owner chose; a rejection sends a gate back, refuses a
 * skip, or declines a plan.
 */
export function decideOwnerQuestion(state: ProjectState, question: OwnerQuestion, chat: ChatDecision): AnswerOutcome {
  const accepted = chat.decision === 'accepted'
  switch (question.kind) {
    case 'owner_gate': {
      const item = state.workItems[question.work_item_id]!
      const workflow = workflowOfWorkItem(state, item)
      const passed = accepted ? nextPosition(workflow, question.stage, question.step) : { next: { stage: question.stage, step: question.step }, done: false }
      const moved = accepted ? moveOn(state, item, workflow, passed, { doneNow: [stepGuidAt(workflow, question.stage, question.step)!] }) : undefined
      const rules = stepAt(workflow, question.stage, question.step)?.rules ?? []
      const stepLabel = `step ${question.stage}.${question.step}`
      return {
        events: [
          {
            type: 'gate_verdict',
            work_item_id: question.work_item_id,
            ...atStep(workflow, question.stage, question.step),
            accepted,
            by: 'owner',
            ...decidedVia(chat),
            why: chatWhy(chat),
            rule: rules.length ? rules.join(', ') : null,
            ...passed,
          },
          ...(moved?.events ?? []),
        ],
        lines: [
          moved
            ? `Owner approved the Owner gate of ${stepLabel}${inChat(chat)}. ${moved.update ? `${updateLine(describeUpdate(moved.update))} ` : ''}${nextLine(describeMove(moved))}`
            : `Owner rejected the Owner gate of ${stepLabel} in chat: "${quote(chat.quote)}". Do what Owner asks, and hand the gate in again.`,
        ],
      }
    }
    case 'retro_plan':
      return {
        events: [{ type: 'plan_decided', retro_id: question.retro_id, plan: question.plan, approved: accepted, prompt: chat.quote, ...decidedVia(chat) }],
        lines: [
          accepted
            ? `Owner approved plan ${question.plan}${inChat(chat)}.`
            : `Owner declined plan ${question.plan} in chat ("${quote(chat.quote)}"). The workflow stays as it is; talk it through with Owner, and plan again with workflow_retrospective({action: "propose"}) if Owner wants another plan.`,
        ],
      }
    case 'step_skip': {
      const item = state.workItems[question.work_item_id]!
      const decided = decideSkip(state, item, { accepted, by: 'owner', ...decidedVia(chat), why: chatWhy(chat) })
      const move = decided.answer as MoveAnswer
      return {
        events: decided.events,
        lines: [
          accepted
            ? `Owner approved skipping step ${question.stage}.${question.step}${inChat(chat)}. ${move.update ? `${updateLine(move.update)} ` : ''}${nextLine(move)}`
            : `Owner rejected skipping step ${question.stage}.${question.step} in chat: "${quote(chat.quote)}". Do the step.`,
        ],
      }
    }
    case 'owner_input': {
      const option = question.options.find((candidate) => candidate.label === chat.value)
      if (!accepted || !option) return { events: [], lines: [] }
      const at = question.stage === null || question.step === null ? null : { stage: question.stage, step: question.step }
      const events = inputEventsWithMove(state, state.workItems[question.work_item_id]!, at, [{ name: question.input, value: option.label, explanation: chatWhy(chat), by: 'owner', owner_words: chat.owner_words }])
      return { events, lines: [`Owner set input "${question.input}"${inChat(chat)}: ${option.label}.`] }
    }
  }
}

type MoveAnswer = ReturnType<typeof describeMove> & { update?: Parameters<typeof updateLine>[0] }

const nextLine = (move: Pick<MoveAnswer, 'next' | 'done' | 'session_done' | 'waiting_for_inputs'>) =>
  move.done
    ? 'Every work gate has passed: deliver the work item.'
    : move.session_done
      ? `This session's stages are done: the work item waits at step ${move.next.stage}.${move.next.step}. Stop, and tell Owner; a later session takes it up with work_resume.`
      : move.waiting_for_inputs
        ? `Next: step ${move.next.stage}.${move.next.step}, which waits for input ${move.waiting_for_inputs.join(', ')} (work_status shows who sets it).`
        : `Next: step ${move.next.stage}.${move.next.step} (work_status shows it).`

const updateLine = (update: { from_version: string; to_version: string; kept: string[] }) =>
  `The work item updated from workflow ${update.from_version} to ${update.to_version}, keeping ${update.kept.length ? `step ${update.kept.join(', ')}` : 'no step'} as done.`

/** A question's key for Drillmaster's reading of Owner's words: an input's key names the input too. */
export const wordsKeyOf = (question: OwnerQuestion) => (question.kind === 'owner_input' ? `${questionKeyOf(question)} ${question.input}` : questionKeyOf(question))

/**
 * Where Owner's words for a question start counting: since its step began, and for an Owner gate or
 * a skip since Owner last decided there; for an input set at the start, since the work item started;
 * for a plan, since it was proposed.
 */
export function wordsWindowOf(state: ProjectState, question: OwnerQuestion): WordsWindow {
  if (question.kind === 'retro_plan') return { since: 'plan', retro_id: question.retro_id }
  if (question.stage === null || question.step === null) return { since: 'start', work_item_id: question.work_item_id }
  const workflow = workflowOfWorkItem(state, state.workItems[question.work_item_id]!)
  const guid = stepGuidAt(workflow, question.stage, question.step)
  return {
    since: 'step',
    work_item_id: question.work_item_id,
    stage: question.stage,
    step: question.step,
    ...(guid ? { step_guid: guid } : {}),
    afterOwnerDecision: question.kind !== 'owner_input',
  }
}
