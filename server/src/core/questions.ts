import type { AskedEdit, NewEvent } from './events.js'
import { resolveRef, stepGuidAt, stepPosition } from './refs.js'
import type { WordsWindow } from './ownerWords.js'
import { handInName, handInVersion } from './stage.js'
import { questionKeyOf, type ProjectState, type WorkItemState } from './state.js'
import { atStep, decideSkip, DELIVER_LINE, describeMove, describeUpdate, moveOn, nextPosition, resumeLine, stepAt, whereItemIs, workflowOfWorkItem, type PostMortemArgs } from './work.js'
import { findRule, type WorkflowDocument } from './workflow.js'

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
  | { kind: 'staged_change'; hand_in: number }
  | { kind: 'staged_drop'; edit: string }
  /**
   * Whether Owner said to abandon the work item (issue #44): read only when Agent calls
   * work_item_abandon, since the item's last move. It carries the call's checked reason and post
   * mortem, which are stored when Owner's words accept it.
   */
  | { kind: 'item_abandon'; work_item_id: string; last_move: string; why: string; post_mortem: PostMortemArgs }
  | { kind: 'staged_edit'; edit: string; staging: StagedEdit; on_version: string }
  | { kind: 'step_skip'; work_item_id: string; stage: number; step: number; step_name: string }
)

/** One edit of the staged change, as Agent asks for it: a change added, amended or taken out. */
export type StagedEdit =
  | { action: 'add'; change: string; purpose: string; ops: unknown[]; open_items: 'redo' | 'go_through' }
  | { action: 'amend'; n: number; change?: string; purpose?: string; ops?: unknown[]; open_items?: 'redo' | 'go_through' }
  | { action: 'remove'; n: number }

/**
 * The edit a workflow_stage call asks for. A patch of one change (`{action: "patch", n, patch}`) is
 * stored as an amend was before 0.15, its fields at the top level (issue #39), so its key and its
 * events read as they always did.
 */
export function stagedEditOf(call: Record<string, unknown>): StagedEdit {
  if (call.action !== 'patch') return call as StagedEdit
  return { action: 'amend', n: call.n, ...(call.patch as object) } as StagedEdit
}

/** The call Agent makes for an edit: an amend stored is a patch made (issue #39). */
export function callOfEdit(edit: AskedEdit) {
  const { action, n, ...fields } = edit
  if (action === 'amend') return { edit: 'patch' as const, n, patch: fields }
  return { edit: action, ...(n !== undefined ? { n } : {}), ...fields }
}

/** A short, stable name for an edit, so Owner's words are read once for each edit and not for another. */
export function stagedEditKey(edit: StagedEdit) {
  let hash = 0x811c9dc5
  for (const char of JSON.stringify(edit)) hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193) >>> 0
  return `${edit.action}${'n' in edit ? `-${edit.n}` : ''}-${hash.toString(16).padStart(8, '0')}`
}

/** An edit whose operations are longer than this is refused, asking Agent to split it: the reader sees them whole. */
export const MAX_EDIT_OPS_LENGTH = 10_000

/** What an edit does to the staged change, in words Agent can ask Owner with. */
export function stagedEditWords(state: ProjectState, edit: StagedEdit) {
  const named = 'n' in edit ? state.staged?.changes[edit.n - 1]?.change : undefined
  if (edit.action === 'add') return `change the Drillmaster workflow: ${edit.change}`
  if (edit.action === 'remove') return `take the staged change "${named ?? `number ${edit.n}`}" out again`
  // An amend names everything it changes, so a yes to it is a yes to all of it.
  const parts = [
    ...(edit.change !== undefined && edit.change !== named ? [`its line to "${edit.change}"`] : []),
    ...(edit.purpose !== undefined ? [`its purpose to "${edit.purpose}"`] : []),
    ...(edit.ops !== undefined ? [`its workflow operations, to the ones below`] : []),
    ...(edit.open_items !== undefined ? [`what it means for open work items to ${edit.open_items === 'go_through' ? 'go through' : 'redo'}`] : []),
  ]
  return `change the staged change "${named ?? `number ${edit.n}`}": ${parts.join(', ') || 'nothing'}`
}

/** Whether Owner asked for this edit of the staged change, or said yes to it: read when Agent stages it. */
export function stagedEditQuestion(state: ProjectState, edit: StagedEdit): OwnerQuestion | undefined {
  if (!state.workflow) return undefined
  const words = stagedEditWords(state, edit)
  const ops = 'ops' in edit && edit.ops ? JSON.stringify(edit.ops) : ''
  return {
    kind: 'staged_edit',
    edit: stagedEditKey(edit),
    staging: edit,
    on_version: state.staged?.base_version ?? state.workflow.version,
    question: `Did Owner ask to ${words}, or say yes when Agent asked whether to? Accepted only when Owner's own words ask for, or agree to, this change to the workflow itself: its stages, steps, gates, policies, rules or labels. Words about staging, adding or committing files or code (git) are not about the workflow: leave it undecided. Owner need not say "Drillmaster": "change the workflow" counts. Rejected only when Owner said no to this edit; when Owner just did not ask for it, leave it undecided and say so.`,
    header: 'Stage it',
    decides_on: [
      `## The edit: ${words}`,
      ...('purpose' in edit && edit.purpose ? ['', `Its purpose: ${edit.purpose}`] : []),
      ...('open_items' in edit && edit.open_items ? [`Open work items: ${edit.open_items === 'go_through' ? 'go through' : 'redo'}`] : []),
      ...(ops ? ['', '## Its workflow operations, whole', ops] : []),
    ].join('\n'),
  }
}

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
    step_name: step?.name ?? '',
    question: `Skip step ${skip.stage}.${skip.step} "${step?.name ?? ''}" of ${item.work_item_id} (${item.issue})? Agent says: ${quote(skip.why, MAX_QUOTED_JUSTIFICATION_LENGTH)}`,
    header: 'Skip step',
    decides_on: decidesOn,
  }
}

/**
 * The staged change's latest hand-in, while Owner has not decided it: Owner approves it by naming the
 * workflow version it makes, or its number (issue #64).
 */
function stagedChangeQuestion(state: ProjectState): OwnerQuestion | undefined {
  const handIn = state.staged?.hand_in
  if (!state.staged || !handIn || handIn.decided) return undefined
  const version = handInVersion(state)
  const names = version ? `workflow ${version} or hand-in ${handIn.n}` : `hand-in ${handIn.n}`
  return {
    kind: 'staged_change',
    hand_in: handIn.n,
    question: `Hand-in ${handIn.n} of the staged change${version ? `, which makes workflow ${version}` : ''}: ${state.staged.changes.length} change${state.staged.changes.length === 1 ? '' : 's'} to the workflow, applied together as one version. Does Owner approve ${handInName(state)}? Owner's yes counts only when it names ${names}; a no or a change request sends it back.`,
    header: version ? `Workflow ${version}` : `Hand-in ${handIn.n}`,
    decides_on: stagedPreview(state.staged, handIn, version),
  }
}

/** Whether Owner said to drop the staged change: read only when Agent calls drop. */
export function stagedDropQuestion(state: ProjectState): OwnerQuestion | undefined {
  if (!state.staged) return undefined
  return {
    kind: 'staged_drop',
    edit: state.staged.last_edit.event,
    question: `Did Owner say to drop the staged change, all ${state.staged.changes.length} of its changes, throwing it away? Accepted only when Owner said to drop or discard the staged change itself; a no, or a change to one of its changes, is rejected.`,
    header: 'Drop',
    decides_on: stagedPreview(state.staged, null),
  }
}

/**
 * Whether Owner said to abandon the work item (issue #44): read only when Agent calls
 * work_item_abandon, and only while the item is open, so a delivery that lands meanwhile wins. The
 * question asks only whether Owner said it: Drillmaster can't dispute an abandon Owner approved,
 * so Agent's reason is shown to say which work it is, never to be weighed.
 */
export function itemAbandonQuestion(state: ProjectState, args: { work_item_id: string; last_move: string; why: string; post_mortem: PostMortemArgs }): OwnerQuestion | undefined {
  const item = state.workItems[args.work_item_id]
  if (!item || item.status !== 'active') return undefined
  const names = [item.key, item.work_item_id, item.title ? `"${item.title}"` : undefined].filter(Boolean).join(', ')
  return {
    kind: 'item_abandon',
    ...args,
    question: [
      `Did Owner say to abandon work item ${item.issue} (${item.work_item_id}), so it ends early without being delivered?`,
      'Accepted when Owner said to abandon, drop, close out or stop that work item, whatever Agent\'s reason says; a no, a pause, or a change to the work is rejected.',
      "Don't weigh Agent's reason or whether abandoning is wise: it is Owner's call, and the reason is shown only so you know which work this is.",
      `A line said in a session on this work item may mean it without naming it ("drop it"). A line said in any other session counts only when it shows it means this item: it names it (${names}), or it answers Agent's question just before it that named the item. A "drop it" that shows no item may be about another item or the staged change.`,
    ].join(' '),
    header: 'Abandon',
    decides_on: [`Work item ${item.work_item_id}${item.key ? ` ${item.key}` : ''}${item.title ? ` "${item.title}"` : ''}, ${whereItemIs(item)}.`, '', "Agent's reason:", args.why].join('\n'),
  }
}

/** What Owner approves in a hand-in: each change, what it means for open work items, Owner's note, and Drillmaster's review (and before 0.24, its experiment). */
export function stagedPreview(staged: NonNullable<ProjectState['staged']>, handIn: NonNullable<NonNullable<ProjectState['staged']>['hand_in']> | null, version?: string) {
  return [
    `## The changes (${staged.changes.length})${version ? `, making workflow ${version}` : ''}`,
    ...staged.changes.map((change, index) => `${index + 1}. ${change.change}: ${change.purpose || 'no purpose given'} (open work items: ${change.open_items === 'go_through' ? 'go through' : 'redo'})`),
    ...(staged.note ? ['', '## Your note', staged.note] : []),
    ...(handIn ? ['', "## Drillmaster's review", handIn.review || 'Nothing to add.'] : []),
    // A hand-in from before 0.24 planned an experiment (issue #66).
    ...(handIn?.experiment
      ? [
          '',
          '## How it is judged',
          handIn.experiment_problem
            ? `Not measured: ${handIn.experiment_problem}`
            : `On ${handIn.experiment.measure}${handIn.experiment.target !== undefined && handIn.experiment.target !== null ? `, aiming for ${handIn.experiment.target}` : ''}, after ${handIn.experiment.judge_after ?? 3} delivered work items.`,
          ...(handIn.experiment.hypothesis ? ['', '## What should happen', handIn.experiment.hypothesis] : []),
        ]
      : []),
  ].join('\n')
}

export function pendingOwnerQuestions(state: ProjectState): OwnerQuestion[] {
  const items = Object.values(state.workItems)
  return [
    ...items.flatMap((item) => ownerGateQuestion(state, item) ?? []),
    ...items.flatMap((item) => stepSkipQuestion(state, item) ?? []),
    ...[stagedChangeQuestion(state)].filter((question) => question !== undefined),
    ...[stageAskQuestion(state)].filter((question) => question !== undefined),
  ]
}

/** Agent's question that waits for Owner: the edit Agent wanted to stage, which Owner's yes stages. */
function stageAskQuestion(state: ProjectState): OwnerQuestion | undefined {
  const ask = state.stageAsk
  if (!ask) return undefined
  const question = stagedEditQuestion(state, ask.staging as StagedEdit)
  return question?.kind === 'staged_edit' ? { ...question, on_version: ask.on_version, header: 'Agent asks to stage' } : undefined
}

const quote = (text: string, maxLength = MAX_QUOTED_ANSWER_LENGTH) => (text.length > maxLength ? `${text.slice(0, maxLength)}...` : text)

/** Owner's decision that Drillmaster's judge read in Owner's own words: an acceptance or a rejection. */
export interface ChatDecision {
  decision: 'accepted' | 'rejected'
  /** The event of Owner's words. */
  owner_words: string
  /** Owner's words, short. */
  quote: string
  /** For a staged edit: where the quote starts in Owner's line, and Owner's lines read for it, which it uses up. */
  quote_at?: number
  words_used?: string[]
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
 * approves; a rejection sends a gate back, refuses a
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
            ? `Owner approved the Owner gate of ${stepLabel}${inChat(chat)}. ${moved.update ? `${updateLine(describeUpdate(moved.update))} ` : ''}${nextLine(describeMove(moved), item)}`
            : `Owner rejected the Owner gate of ${stepLabel} in chat: "${quote(chat.quote)}". Do what Owner asks, and hand the gate in again.`,
        ],
      }
    }
    case 'staged_change':
      return {
        events: [{ type: 'stage_decided', base: state.latestStagingEvent, hand_in: question.hand_in, approved: accepted, by: 'owner', via: 'chat', quote: chat.quote, owner_words: chat.owner_words }],
        lines: [
          accepted
            ? `Owner approved ${handInName(state)}${inChat(chat)}. Apply it: workflow_stage({action: "apply"}).`
            : `Owner sent ${handInName(state)} back in chat: "${quote(chat.quote)}". Talk it through with Owner: stage what Owner asks (/drillmaster:stage-workflow-change), then run /drillmaster:commit-workflow-changes again.`,
        ],
      }
    case 'item_abandon': {
      if (!accepted) return { events: [], lines: [] }
      const item = state.workItems[question.work_item_id]!
      return {
        events: [
          { type: 'work_item_abandoned', work_item_id: item.work_item_id, why: question.why, quote: chat.quote, owner_words: chat.owner_words, stage: item.stage, step: item.step },
          { type: 'post_mortem_written', work_item_id: item.work_item_id, author: 'agent', ...question.post_mortem },
        ],
        lines: [`Owner had work item ${item.issue} abandoned${inChat(chat)}. It is closed, with your post mortem.`],
      }
    }
    case 'staged_drop':
      return accepted
        ? { events: [{ type: 'stage_dropped', base: state.latestStagingEvent, quote: chat.quote, owner_words: chat.owner_words }], lines: [`Owner had the staged change dropped${inChat(chat)}. Nothing is staged now.`] }
        : { events: [], lines: [] }
    case 'staged_edit': {
      const { action, ...edit } = question.staging
      return accepted
        ? {
            events: [
              {
                type: 'change_staged',
                base: state.latestStagingEvent,
                edit: action,
                ...edit,
                on_version: question.on_version,
                owner_words: chat.owner_words,
                quote: chat.quote,
                key: question.edit,
                ...(chat.quote_at !== undefined ? { quote_at: chat.quote_at } : {}),
                ...(chat.words_used ? { words_used: chat.words_used } : {}),
              },
            ],
            lines: [
              `Owner agreed to ${stagedEditWords(state, question.staging)}${inChat(chat)}. ${action === 'remove' ? 'The change is taken out.' : 'It is staged.'}${state.staged?.hand_in ? ` Hand-in ${state.staged.hand_in.n} is withdrawn: hand it in again when Owner is happy with it.` : ''}`,
            ],
          }
        : {
            // A no ends Agent's waiting question, when this is it.
            events: state.stageAsk?.key === question.edit ? [{ type: 'stage_ask_answered', ask: state.stageAsk.event, quote: chat.quote, owner_words: chat.owner_words }] : [],
            lines: [`Owner said no to it in chat: "${quote(chat.quote)}". It is not staged.`],
          }
    }
    case 'step_skip': {
      const item = state.workItems[question.work_item_id]!
      const decided = decideSkip(state, item, { accepted, by: 'owner', ...decidedVia(chat), why: chatWhy(chat) })
      const move = decided.answer as MoveAnswer
      return {
        events: decided.events,
        lines: [
          accepted
            ? `Owner approved skipping step ${question.stage}.${question.step}${inChat(chat)}. ${move.update ? `${updateLine(move.update)} ` : ''}${nextLine(move, item)}`
            : `Owner rejected skipping step ${question.stage}.${question.step} in chat: "${quote(chat.quote)}". Do the step.`,
        ],
      }
    }
  }
}

type MoveAnswer = ReturnType<typeof describeMove> & { update?: Parameters<typeof updateLine>[0] }

const nextLine = (move: Pick<MoveAnswer, 'next' | 'done' | 'session_done' | 'waiting_for_labels'>, item: Pick<WorkItemState, 'key' | 'work_item_id'>) =>
  move.done
    ? DELIVER_LINE
    : move.session_done
      ? `This session's stages are done: the work item waits at step ${move.next.stage}.${move.next.step}. Stop, and tell Owner. ${resumeLine(item)}`
      : move.waiting_for_labels
        ? `Next: step ${move.next.stage}.${move.next.step}, which can't be told without label ${move.waiting_for_labels.map((wait) => wait.label).join(', ')} (${move.waiting_for_labels[0]!.needed_by} needs it), not reported yet: send it as \`labels\` with work_item_skip when it makes the step not apply, or with the step's gate (work_item_gate) when it makes it apply.`
        : `Next: step ${move.next.stage}.${move.next.step} (work_item_status shows it).`

const updateLine = (update: { from_version: string; to_version: string; kept: string[] }) =>
  `The work item updated from workflow ${update.from_version} to ${update.to_version}, keeping ${update.kept.length ? `step ${update.kept.join(', ')}` : 'no step'} as done.`

/** A question's key for Drillmaster's reading of Owner's words. */
export const wordsKeyOf = (question: OwnerQuestion) => questionKeyOf(question)

/**
 * Where Owner's words for a question start counting: since its step began, and for an Owner gate
 * since Owner last decided there; for a skip since the work item started, after Owner last decided
 * at the step, with the words from before the step marked in advance (issue #15);
 * for a hand-in, since it was handed in; for a drop, since the staged change's last edit; for an
 * edit of the staged change, since the workflow last changed or the staged change was last dropped;
 * for an abandon, since the work item's last move, in every session (issue #44), each line marked
 * with the work item its session was on.
 */
export function wordsWindowOf(state: ProjectState, question: OwnerQuestion): WordsWindow {
  if (question.kind === 'item_abandon') return { since: 'event', event: question.last_move, item: question.work_item_id }
  if (question.kind === 'staged_change') return { since: 'event', event: state.staged!.hand_in!.event }
  if (question.kind === 'staged_drop') return { since: 'event', event: question.edit }
  if (question.kind === 'staged_edit') return { since: 'event', event: state.stagingWordsSince, used: state.stagingWordsUsed }
  if (question.stage === null || question.step === null) return { since: 'start', work_item_id: question.work_item_id }
  const workflow = workflowOfWorkItem(state, state.workItems[question.work_item_id]!)
  const guid = stepGuidAt(workflow, question.stage, question.step)
  return {
    since: 'step',
    work_item_id: question.work_item_id,
    stage: question.stage,
    step: question.step,
    ...(guid ? { step_guid: guid } : {}),
    afterOwnerDecision: true,
    ...(question.kind === 'step_skip' ? { inAdvance: true } : {}),
  }
}
