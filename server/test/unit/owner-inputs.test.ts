import { describe, expect, it } from 'vitest'
import type { DrillmasterEvent, WorkTrace } from '../../src/core/events.js'
import { measureDeliveredItems } from '../../src/core/measures.js'
import { ownerInputsOf, ownerKeyCandidates, ownerKeyCandidatesOf } from '../../src/core/ownerInputs.js'
import { WORKFLOW_3 } from '../helpers.js'

const at = (n: number) => `2026-11-09T10:${String(n).padStart(2, '0')}:00Z`
let clock = 0
const event = (fields: Record<string, unknown>) => ({ id: `e${clock}`, at: at(clock++), ...fields }) as DrillmasterEvent
const prompt = (text: string, workItemId: string | null) => event({ type: 'work_trace', session_id: 's1', work_item_id: workItemId, stage: null, step: null, hook: 'UserPromptSubmit', prompt: text })
const tool = (name: string, workItemId: string | null) => event({ type: 'work_trace', session_id: 's1', work_item_id: workItemId, stage: null, step: null, hook: 'PostToolUse', tool: name })
const start = (workItemId: string, issue: string) => [
  tool('mcp__plugin_drillmaster_drillmaster__work_start', null),
  event({ type: 'work_item_started', work_item_id: workItemId, issue, workflow_version: '3.0.0', token_hash: workItemId, stage: 1, step: 1 }),
  event({ type: 'session_bound', session_id: 's1', work_item_id: workItemId }),
]
const deliver = (workItemId: string) => event({ type: 'work_item_delivered', work_item_id: workItemId, pr: 'local' })

/** One session: #1 started and delivered, a fix after delivery, #2 started on the same session, then a retrospective. */
function session() {
  clock = 0
  return [
    event({ type: 'project_initialized', dir: '/p', workflow: WORKFLOW_3 }),
    prompt('do issue #1', null),
    tool('Read', null),
    tool('mcp__plugin_drillmaster_drillmaster__workflow_get', null),
    ...start('wi_1', '#1'),
    tool('Edit', 'wi_1'),
    deliver('wi_1'),
    prompt('you forgot the CHANGES.md line', 'wi_1'),
    tool('Edit', 'wi_1'),
    prompt('now do issue #2', 'wi_1'),
    ...start('wi_2', '#2'),
    prompt('keep it short', 'wi_2'),
    tool('Bash', 'wi_2'),
    deliver('wi_2'),
    prompt('thanks, that was it', 'wi_2'),
    prompt("let's do a retrospective", 'wi_2'),
    tool('mcp__plugin_drillmaster_drillmaster__workflow_retrospective', 'wi_2'),
    prompt('yes, lint before the PR', 'wi_2'),
    tool('mcp__plugin_drillmaster_drillmaster__workflow_stage', 'wi_2'),
  ]
}

describe("Owner's inputs, each where it belongs", () => {
  it('takes a find or a status read after Owner\'s words as no action they led to (issue #46)', () => {
    const strip = (events: DrillmasterEvent[]) => ownerInputsOf(events).map(({ prompt: text, role, work_item_id: workItemId, after_delivery: afterDelivery }) => [text, role, workItemId, afterDelivery])
    const plain = strip(session())
    const withReads = session().flatMap((candidate) =>
      candidate.type === 'work_trace' && candidate.hook === 'UserPromptSubmit'
        ? [candidate, tool('mcp__plugin_drillmaster_drillmaster__work_item_find', candidate.work_item_id), tool('mcp__drillmaster__workflow_find', candidate.work_item_id), tool('work_item_status', candidate.work_item_id)]
        : [candidate],
    )
    expect(strip(withReads)).toEqual(plain)
  })

  it('gives the input that starts a work item to that one, not to the one the session was on', () => {
    expect(ownerInputsOf(session()).map(({ prompt: text, role, work_item_id: workItemId, after_delivery: afterDelivery }) => [text, role, workItemId, afterDelivery])).toEqual([
      ['do issue #1', 'start', 'wi_1', false],
      ['you forgot the CHANGES.md line', 'input', 'wi_1', true],
      ['now do issue #2', 'start', 'wi_2', false],
      ['keep it short', 'input', 'wi_2', false],
      ['thanks, that was it', 'input', 'wi_2', true],
      ["let's do a retrospective", 'retrospective', null, false],
      ['yes, lint before the PR', 'retrospective', null, false],
    ])
  })

  it('gives an input before setup to the dialogue about the workflow, by the old call and the new (issue #39)', () => {
    for (const setupTool of ['workflow_setup', 'workflow_retrospective']) {
      clock = 0
      const events = [prompt('set Drillmaster up for this project', 'wi_1'), tool(`mcp__plugin_drillmaster_drillmaster__${setupTool}`, 'wi_1')]
      expect(ownerInputsOf(events).map(({ role, work_item_id: workItemId }) => [role, workItemId]), setupTool).toEqual([['retrospective', null]])
    }
  })

  it("takes an input Drillmaster read as Owner accepting a question as a decision, not friction", () => {
    clock = 0
    const events = [
      event({ type: 'project_initialized', dir: '/p', workflow: WORKFLOW_3 }),
      prompt('do issue #1', null),
      ...start('wi_1', '#1'),
      prompt('A is good to go', 'wi_1'),
      tool('mcp__plugin_drillmaster_drillmaster__work_gate', 'wi_1'),
    ]
    const accepted = event({ type: 'gate_verdict', work_item_id: 'wi_1', stage: 2, step: 1, accepted: true, by: 'owner', via: 'chat', owner_words: events.at(-2)!.id, why: 'w', rule: null, next: { stage: null, step: null }, done: true })
    const all = [...events, accepted, deliver('wi_1')]
    expect(ownerInputsOf(all).map(({ prompt: text, role }) => [text, role])).toEqual([
      ['do issue #1', 'start'],
      ['A is good to go', 'decision'],
    ])
    expect(measureDeliveredItems(all)[0]!.values.owner_friction_per_item).toBe(0)
  })

  it("counts owner friction on a work item Drillmaster 0.3 delivered as its friction judge decided, and until then by what an input led to", () => {
    const events = session()
    const unjudged = measureDeliveredItems(events)
    // wi_1: the fix after delivery, which Agent then made. wi_2: the input during the work; the thanks changed nothing.
    expect(unjudged.map((item) => item.values.owner_friction_per_item)).toEqual([1, 1])
    const inputs = ownerInputsOf(events)
    const judged = measureDeliveredItems([
      ...events,
      event({ type: 'owner_inputs_judged', work_item_id: 'wi_2', inputs: [{ event: inputs[3]!.event_id, friction: false, why: 'a wish, not a correction' }] }),
    ])
    expect(judged.map((item) => item.values.owner_friction_per_item)).toEqual([1, 0])
  })
})

describe("where Owner may have supplied a work item's key (issue #39)", () => {
  const trace = (fields: Record<string, unknown>) => event({ type: 'work_trace', session_id: 's1', work_item_id: null, stage: null, step: null, ...fields })
  const takeUp = (tool: string, workItemId: string, extra: Record<string, unknown> = {}) => trace({ hook: 'PostToolUse', tool, work_item_id: workItemId, ...extra })

  it("finds Owner's words right before a start, with Agent's message before them", () => {
    clock = 0
    const asked = trace({ hook: 'Stop', agent_message: 'Which ticket is this? I need its key.' })
    const said = trace({ hook: 'UserPromptSubmit', prompt: 'KEE-12' })
    const bound = event({ type: 'session_bound', session_id: 's1', work_item_id: 'wi_1' })
    const start = takeUp('mcp__plugin_drillmaster_drillmaster__work_item_start', 'wi_1')
    const events = [asked, said, bound, start]
    expect(ownerKeyCandidates(events, start as WorkTrace)).toEqual([{ event: said, kind: 'chat', asked_in: asked, take_up: 'start' }])
    expect(ownerKeyCandidatesOf(events, 'wi_1').map((candidate) => candidate.event.id)).toEqual([said.id])
  })

  it("finds Owner's answer in AskUserQuestion right before a resume, under the tool's name before 0.15 too, but not answers Agent filled in", () => {
    clock = 0
    const said = trace({ hook: 'UserPromptSubmit', prompt: 'go on with the export' })
    const question = trace({ hook: 'PreToolUse', tool: 'AskUserQuestion', tool_use_id: 'tu_1', asked: [{ question: 'Which ticket is the export?', options: ['KEE-12', 'KEE-13'] }] })
    const answer = trace({ hook: 'PostToolUse', tool: 'AskUserQuestion', tool_use_id: 'tu_1', answers: [{ question: 'Which ticket is the export?', answer: 'KEE-12' }] })
    const resume = takeUp('mcp__x__work_resume', 'wi_1')
    expect(ownerKeyCandidates([said, question, answer, resume], resume as WorkTrace)).toEqual([
      { event: said, kind: 'chat', asked_in: null, take_up: 'resume' },
      { event: answer, kind: 'answer', asked_in: question, take_up: 'resume' },
    ])
    const filledIn = trace({ hook: 'PostToolUse', tool: 'AskUserQuestion', tool_use_id: 'tu_2', agent_answers: [{ question: 'Which ticket?', answer: 'KEE-12' }] })
    const again = takeUp('mcp__x__work_item_resume', 'wi_1')
    expect(ownerKeyCandidates([said, filledIn, again], again as WorkTrace).map((candidate) => candidate.kind)).toEqual(['chat'])
  })

  it('takes a refused take-up for none, and an input that led elsewhere for no candidate', () => {
    clock = 0
    const said = trace({ hook: 'UserPromptSubmit', prompt: 'KEE-12' })
    const refused = takeUp('mcp__x__work_item_start', 'wi_1', { error: true })
    expect(ownerKeyCandidatesOf([said, refused], 'wi_1')).toEqual([])
    const retro = trace({ hook: 'UserPromptSubmit', prompt: "let's run a retrospective" })
    const ran = trace({ hook: 'PostToolUse', tool: 'mcp__x__workflow_retrospective' })
    const start = takeUp('mcp__x__work_item_start', 'wi_2')
    expect(ownerKeyCandidates([retro, ran, start], start as WorkTrace)).toEqual([])
  })
})
