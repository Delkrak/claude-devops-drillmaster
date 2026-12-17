import { describe, expect, it } from 'vitest'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { handleHook } from '../../src/core/hooks.js'
import { measureDeliveredItems } from '../../src/core/measures.js'
import { ownerInputsOf } from '../../src/core/ownerInputs.js'
import { deliveredBeforeJudgingOf, isComplete, isPublishMoment, mergeMessage } from '../../src/core/repositoryLayout.js'
import { retroSummary } from '../../src/core/retroSummary.js'
import { summarizeProject } from '../../src/core/views.js'
import { workflowPageView } from '../../src/core/workflowPage.js'
import { foldState } from '../../src/core/state.js'
import { firstClosingOf, isOpen, ITEM_MOVES, keyHolders, lastMoveOf, openItemsWithKey } from '../../src/core/work.js'
import { workflowZero } from '../../src/core/workflow.js'
import { OBJECTIVE, WORKFLOW_3 } from '../helpers.js'

// Issue #44: a work item Owner abandons ends early, with Agent's reason and post mortem.
const at = (minute: number) => `2026-11-09T10:${String(minute).padStart(2, '0')}:00Z`
const w0 = workflowZero(OBJECTIVE as never)
let n = 0
const event = (fields: Record<string, unknown>, minute = 1) => ({ id: `x${n++}`, at: at(minute), ...fields }) as DrillmasterEvent
const seed = (): DrillmasterEvent[] => [
  { id: 'e0', at: at(0), type: 'project_initialized', dir: '/p', workflow: w0 },
  { id: 'e1', at: at(0), type: 'workflow_changed', workflow: WORKFLOW_3, reason: 'r' },
]
const started = (id = 'wi_1', key: string | null = 'KEE-12') =>
  event({ type: 'work_item_started', work_item_id: id, issue: key ? `${key}: export` : 'new: export', key, title: 'export', workflow_version: WORKFLOW_3.version, token_hash: `h_${id}`, stage: 1, step: 1 })
const abandoned = (id = 'wi_1', minute = 5) =>
  event({ type: 'work_item_abandoned', work_item_id: id, why: 'went another way', quote: 'abandon KEE-12', owner_words: 'ow1', stage: 1, step: 1 }, minute)
const agentPostMortem = (id = 'wi_1') => event({ type: 'post_mortem_written', work_item_id: id, author: 'agent', keep: [], change: [], experiment_reflections: [] })
const drillmasterPostMortem = (id = 'wi_1') => event({ type: 'post_mortem_written', work_item_id: id, author: 'drillmaster', keep: [], change: [], experiment_reflections: [] })
const delivered = (id = 'wi_1', minute = 9) => event({ type: 'work_item_delivered', work_item_id: id, summary: 's' }, minute)

describe('an abandoned work item (issue #44)', () => {
  it('folds as abandoned at the step it stopped, its pending gate and skip cleared', () => {
    const state = foldState([
      ...seed(),
      started(),
      event({ type: 'gate_submitted', work_item_id: 'wi_1', stage: 1, step: 1, gate: 'owner', text: 'done' }),
      abandoned(),
      agentPostMortem(),
    ])
    const item = state.workItems.wi_1!
    expect(item.status).toBe('abandoned')
    expect(item.abandoned).toEqual({ at: at(5), why: 'went another way', quote: 'abandon KEE-12', owner_words: 'ow1', stage: 1, step: 1 })
    expect(item.pending_gate).toBeNull()
    expect(item.pending_skip).toBeNull()
  })

  it('is closed, not open, so resume and the open lists leave it out', () => {
    const state = foldState([...seed(), started(), abandoned(), agentPostMortem()])
    expect(isOpen(state.workItems.wi_1!)).toBe(false)
    expect(openItemsWithKey(state, 'KEE-12')).toEqual([])
  })

  it('keeps its key: an abandoned item holds it, a delivered one does not (Q4)', () => {
    const state = foldState([...seed(), started('wi_1'), abandoned('wi_1'), agentPostMortem('wi_1'), started('wi_2', 'KEE-13'), delivered('wi_2'), agentPostMortem('wi_2')])
    expect(keyHolders(state, 'kee-12').map((item) => item.work_item_id)).toEqual(['wi_1'])
    expect(keyHolders(state, 'KEE-13')).toEqual([])
  })

  it('an item without a key holds none', () => {
    const state = foldState([...seed(), started('wi_1', null), abandoned('wi_1'), agentPostMortem('wi_1')])
    expect(keyHolders(state, 'new: export')).toEqual([])
  })

  it('keeps open the old item delivered without Agent\'s post mortem', () => {
    const state = foldState([...seed(), started(), delivered()])
    expect(isOpen(state.workItems.wi_1!)).toBe(true)
  })

  describe('the first closing event wins', () => {
    it('a delivery after an abandon is kept but neither delivers nor reopens the item', () => {
      const events = [...seed(), started(), abandoned('wi_1', 5), agentPostMortem(), delivered('wi_1', 9)]
      const item = foldState(events).workItems.wi_1!
      expect(item.status).toBe('abandoned')
      expect(item.summary).toBeNull()
      expect(firstClosingOf(events).get('wi_1')?.type).toBe('work_item_abandoned')
      expect(measureDeliveredItems(events)).toEqual([])
    })

    it('an abandon after a delivery is kept but doesn\'t turn the item abandoned', () => {
      const events = [...seed(), started(), delivered('wi_1', 5), agentPostMortem(), abandoned('wi_1', 9)]
      const item = foldState(events).workItems.wi_1!
      expect(item.status).toBe('delivered')
      expect(item.abandoned).toBeNull()
      expect(measureDeliveredItems(events).map((measured) => measured.work_item_id)).toEqual(['wi_1'])
    })

    it('words after a delivery that lost to an abandon are not "after delivery"', () => {
      const prompt = event({ type: 'work_trace', session_id: 's1', work_item_id: 'wi_1', stage: null, step: null, hook: 'UserPromptSubmit', prompt: 'fix the label' }, 7)
      const bound = event({ type: 'session_bound', session_id: 's1', work_item_id: 'wi_1' }, 8)
      const events = [...seed(), started(), abandoned('wi_1', 5), agentPostMortem(), delivered('wi_1', 6), prompt, bound]
      expect(ownerInputsOf(events).every((input) => !input.after_delivery)).toBe(true)
    })
  })

  it('counts in no measure (Q6)', () => {
    const events = [...seed(), started('wi_1'), abandoned('wi_1'), agentPostMortem('wi_1'), drillmasterPostMortem('wi_1'), started('wi_2', 'KEE-13'), delivered('wi_2'), agentPostMortem('wi_2')]
    expect(measureDeliveredItems(events).map((measured) => measured.work_item_id)).toEqual(['wi_2'])
  })

  describe('the Drillmaster repository', () => {
    it("is complete once Agent's post mortem is written: nothing is judged on an abandoned item (issue #66)", () => {
      expect(isComplete(foldState([...seed(), started(), abandoned()]).workItems.wi_1!)).toBe(false)
      expect(isComplete(foldState([...seed(), started(), abandoned(), agentPostMortem()]).workItems.wi_1!)).toBe(true)
    })

    it("is complete, delivered, once Agent's post mortem is written and its measures judged or tried, or an old Drillmaster post mortem written (issue #66)", () => {
      const deliveredItem = [...seed(), started(), event({ type: 'work_item_delivered', work_item_id: 'wi_1', summary: 's', drillmaster_version: '0.24.0' }, 9), agentPostMortem()]
      expect(isComplete(foldState(deliveredItem).workItems.wi_1!)).toBe(false)
      expect(isComplete(foldState([...deliveredItem, event({ type: 'measures_judged', work_item_id: 'wi_1', measured: [] }, 10)]).workItems.wi_1!)).toBe(true)
      expect(isComplete(foldState([...deliveredItem, event({ type: 'measures_judged', work_item_id: 'wi_1', error: 'down' }, 10)]).workItems.wi_1!)).toBe(true)
      expect(isComplete(foldState([...deliveredItem, drillmasterPostMortem()]).workItems.wi_1!)).toBe(true)
      // Delivered before 0.4: nothing judges it now, so it never waits.
      const old = [...seed(), started(), delivered(), agentPostMortem()]
      expect(isComplete(foldState(old).workItems.wi_1!, deliveredBeforeJudgingOf(old))).toBe(true)
    })

    it('merges with a message that says where it was abandoned, and why', () => {
      const item = foldState([...seed(), started(), abandoned(), agentPostMortem(), drillmasterPostMortem()]).workItems.wi_1!
      expect(mergeMessage(item)).toBe(`wi_1 (KEE-12: export): abandoned at step 1.1 on workflow ${WORKFLOW_3.version}: went another way`)
    })

    it('uses the first line of the reason in the merge message', () => {
      const multiline = event({ type: 'work_item_abandoned', work_item_id: 'wi_1', why: 'merged in PR 12\n\nnever closed out', quote: 'q', owner_words: 'ow', stage: null, step: null })
      const item = foldState([...seed(), started(), multiline, agentPostMortem(), drillmasterPostMortem()]).workItems.wi_1!
      expect(mergeMessage(item)).toBe(`wi_1 (KEE-12: export): abandoned past its last step on workflow ${WORKFLOW_3.version}: merged in PR 12`)
    })

    it('publishes the abandon at once', () => {
      expect(isPublishMoment(abandoned())).toBe(true)
    })
  })

  describe("the item's last move, where Owner's words for an abandon start counting", () => {
    it('is the latest event of Agent\'s own calls, not a trace, a verdict, an update or a record', () => {
      const report = event({ type: 'work_reported', work_item_id: 'wi_1', stage: 1, step: 1, kind: 'assumption', text: 't' })
      const later = [
        event({ type: 'work_trace', session_id: 's1', work_item_id: 'wi_1', stage: 1, step: 1, hook: 'UserPromptSubmit', prompt: 'drop it' }),
        event({ type: 'gate_verdict', work_item_id: 'wi_1', stage: 1, step: 1, accepted: false, by: 'drillmaster', why: 'w', rule: null, next: { stage: 1, step: 1 }, done: false }),
        event({ type: 'review_failed', work_item_id: 'wi_1', stage: 1, step: 1, error: 'timeout' }),
        event({ type: 'work_item_updated', work_item_id: 'wi_1', from_version: '1', to_version: '2' }),
        event({ type: 'owner_words_judged', judged: [] }),
      ]
      expect(lastMoveOf([...seed(), started(), report, ...later], 'wi_1')).toBe(report.id)
    })

    it('names the moves in one list', () => {
      expect([...ITEM_MOVES].sort()).toEqual(
        ['input_set', 'labels_reported', 'step_skip_requested', 'gate_submitted', 'work_item_edited', 'work_item_resumed', 'work_item_started', 'work_reported'].sort(),
      )
    })
  })

  it("tells a session on it that it was abandoned, before anything else about it", () => {
    const events = [...seed(), event({ type: "session_registered", session_id: "s1", source: "startup" }), started(), event({ type: "session_bound", session_id: "s1", work_item_id: "wi_1" }), abandoned()]
    const brief = (handleHook(foldState(events), "SessionStart", { session_id: "s1", source: "resume" }, false).output as any).hookSpecificOutput.additionalContext as string
    expect(brief).toMatch(/Your last work item, wi_1 \(KEE-12: export\), was abandoned, as Owner said: it is closed\. Start new work with work_item_start/)
    expect(brief).not.toMatch(/You are on work item/)
  })

  it("leaves the active count and the process page, and is counted on its own", () => {
    const events = [...seed(), started("wi_1"), started("wi_2", "KEE-13"), abandoned("wi_1")]
    expect(summarizeProject("p", events)).toMatchObject({ work_items: 2, active: 1, abandoned: 1 })
    const page = workflowPageView(events)!
    expect(page).toMatchObject({ delivered: 0, abandoned: 1 })
    expect(JSON.stringify(page.stages)).not.toContain("wi_1")
  })

  it("is in the retrospective's summary with where it stopped and why", () => {
    const events = [...seed(), started(), abandoned(), agentPostMortem()]
    const summary = retroSummary(foldState(events), events, [])
    expect(summary).toContain("## Work items abandoned (1)\n- KEE-12: export (wi_1) at step 1.1: went another way")
    expect(summary).toContain("## Open work items (0)\n- none")
  })

  it("reads the line in which Owner said to abandon as a decision, also in a session bound to another work item", () => {
    const events = [
      ...seed(),
      started("wi_1"),
      started("wi_2", "KEE-13"),
      event({ type: "session_registered", session_id: "s2", source: "startup" }),
      event({ type: "session_bound", session_id: "s2", work_item_id: "wi_2" }),
      { id: "ow1", at: at(4), type: "work_trace", session_id: "s2", work_item_id: "wi_2", stage: 1, step: 1, hook: "UserPromptSubmit", prompt: "abandon KEE-12" } as DrillmasterEvent,
      abandoned("wi_1"),
    ]
    expect(ownerInputsOf(events).find((input) => input.event_id === "ow1")).toMatchObject({ role: "decision" })
  })
})
