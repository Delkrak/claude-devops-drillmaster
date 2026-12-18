import { describe, expect, it } from 'vitest'
import { Drillmaster, TOOLS } from '../../src/app.js'
import type { DrillmasterEvent } from '../../src/core/events.js'
import { feedbackOnDrillmaster } from '../../src/core/feedback.js'
import { componentHistory } from '../../src/core/history.js'
import { eventFolder, isPublishMoment } from '../../src/core/repositoryLayout.js'
import { retroSummary } from '../../src/core/retroSummary.js'
import { foldState } from '../../src/core/state.js'
import { projectView } from '../../src/core/views.js'
import { ownerAsksToStage, reviewOf, seedWorkflow, testPorts, WORKFLOW_3 } from '../helpers.js'
import { syntheticEvents } from '../fixtures/syntheticLog.js'
import { folderKey } from '../../src/adapters/projects.js'

const DIR = '/projects/retro-light'
const [testsStep] = WORKFLOW_3.stages[0]!.steps

async function project() {
  const ports = testPorts()
  await seedWorkflow(ports, DIR, WORKFLOW_3)
  const app = new Drillmaster(ports)
  const stage = (args: Record<string, unknown>) => app.callTool(DIR, 'workflow_stage', args)
  const add = async (change: string) => {
    await ownerAsksToStage(app, DIR)
    const added = await stage({ action: 'add', change, purpose: 'p', ops: [{ op: 'change_step', step: '1.1', instruction: `Run npm test: ${change}.` }], open_items: 'redo' })
    if (added.isError) throw new Error(added.content[0]?.text)
  }
  const staged = async () => (await app.state(DIR)).staged
  return { app, ports, stage, add, staged }
}

describe("the note on a staged version (issue #66)", () => {
  it('is refused with nothing staged, stages and withdraws a hand-in, and an empty note removes it', async () => {
    const { app, ports, stage, add, staged } = await project()
    expect((await stage({ action: 'note', text: 'x' })).content[0]?.text).toMatch(/Nothing is staged/)
    await add('first')
    ports.reviewer.enqueue('stage_review', reviewOf())
    await stage({ action: 'hand_in' })
    expect((await staged())!.hand_in).not.toBeNull()
    const noted = await stage({ action: 'note', text: 'fewer test runs' })
    expect(noted.structuredContent).toMatchObject({ version_note: 'fewer test runs', hand_in: null })
    expect((await staged())!.note).toBe('fewer test runs')
    // show and the review prompt carry it.
    expect((await stage({ action: 'show' })).structuredContent).toMatchObject({ version_note: 'fewer test runs' })
    ports.reviewer.enqueue('stage_review', reviewOf())
    await stage({ action: 'hand_in' })
    expect(ports.reviewer.requests.filter((request) => request.kind === 'stage_review').at(-1)!.prompt).toContain('fewer test runs')
    await stage({ action: 'note', text: '' })
    expect((await staged())!).not.toHaveProperty('note')
    expect((await app.events(DIR)).filter((event) => event.type === 'stage_noted')).toHaveLength(2)
  })

  it('goes with the staged change: removing its last change and dropping it clear the note', async () => {
    const { app, stage, add, staged } = await project()
    await add('only')
    await stage({ action: 'note', text: 'n' })
    await add('second')
    expect((await staged())!.note).toBe('n')
    await ownerAsksToStage(app, DIR)
    await stage({ action: 'remove', n: 2 })
    expect((await staged())!.note).toBe('n')
    await ownerAsksToStage(app, DIR)
    await stage({ action: 'remove', n: 1 })
    expect(await staged()).toBeNull()
    await add('again')
    expect((await staged())!).not.toHaveProperty('note')
  })

  it('is ignored on a stale base, like any staging event, and never drops the staged change', () => {
    const at = (n: number) => `2026-12-01T10:0${n}:00Z`
    const events = [
      { id: 'i', at: at(0), type: 'project_initialized', dir: DIR, workflow: WORKFLOW_3 },
      { id: 'c1', at: at(1), type: 'change_staged', base: null, edit: 'add', change: 'c', purpose: 'p', ops: [], open_items: 'redo', on_version: WORKFLOW_3.version },
      { id: 'c2', at: at(2), type: 'change_staged', base: 'c1', edit: 'add', change: 'd', purpose: 'p', ops: [], open_items: 'redo', on_version: WORKFLOW_3.version },
      // Made on c1 by another machine, after c2 moved the staged change on.
      { id: 'n', at: at(3), type: 'stage_noted', base: 'c1', note: 'stale' },
    ] as DrillmasterEvent[]
    const state = foldState(events)
    expect(state.staged!.changes).toHaveLength(2)
    expect(state.staged).not.toHaveProperty('note')
    expect(state.ignoredStaging.map((ignored) => ignored.event)).toEqual(['n'])
  })
})

describe('the new events in the repository (issue #66)', () => {
  it('are publish moments, each in its folder', () => {
    const noted = { id: 'n', at: 'x', type: 'stage_noted', base: 'c', note: 'n' } as DrillmasterEvent
    const judged = { id: 'j', at: 'x', type: 'measures_judged', work_item_id: 'wi_1', measured: [] } as DrillmasterEvent
    const recorded = { id: 'r', at: 'x', type: 'retrospective_noted', retro_id: 'retro_1', analysis: 'a', proposals: [] } as DrillmasterEvent
    expect([noted, judged, recorded].map(isPublishMoment)).toEqual([true, true, true])
    expect([noted, judged, recorded].map(eventFolder)).toEqual(['staged', 'items/wi_1/events', 'retrospectives/retro_1'])
  })
})

describe('a retrospective from before 0.24 shows nowhere (issue #66)', () => {
  const at = (n: number) => `2026-12-01T10:0${n}:00Z`
  const step = { ref: 'step 1.1', guid: testsStep!.guid }
  const events = [
    { id: 'i', at: at(0), type: 'project_initialized', dir: DIR, workflow: WORKFLOW_3 },
    { id: 'old', at: at(1), type: 'retrospective_ran', retro_id: 'retro_1', work_items: [], findings: { should: 's', did: 'd', why: 'w', keep: [], improve: [{ refs: [step, { ref: 'tool work_item_gate', guid: null }], text: 'old finding' }] }, proposals: [] },
    { id: 'new', at: at(2), type: 'retrospective_ran', retro_id: 'retro_2', work_items: [], summary: '# What happened', proposals: [] },
    { id: 'rec1', at: at(3), type: 'retrospective_noted', retro_id: 'retro_2', analysis: 'first', proposals: [{ refs: [step], text: 'first proposal' }] },
    { id: 'rec2', at: at(4), type: 'retrospective_noted', retro_id: 'retro_2', analysis: 'second', proposals: [{ refs: [step, { ref: 'tool work_item_deliver', guid: null }], text: 'second proposal' }] },
  ] as DrillmasterEvent[]

  it('the project view lists only the new one, with the latest record and nothing old', () => {
    const retros = projectView('p', events)!.retrospectives
    expect(retros.map((retro) => retro.retro_id)).toEqual(['retro_2'])
    expect(retros[0]).toEqual({ retro_id: 'retro_2', at: at(2), work_items: [], summary: '# What happened', analysis: 'second', noted_proposals: expect.arrayContaining([expect.objectContaining({ text: 'second proposal' })]), applied: [] })
  })

  it("step history and Drillmaster's feedback hold the latest record's proposals, and no old finding", () => {
    const history = JSON.stringify(componentHistory(events, testsStep!.guid))
    expect(history).not.toContain('old finding')
    expect(history).toContain('second proposal')
    expect(history).not.toContain('first proposal')
    expect(feedbackOnDrillmaster(events).map((feedback) => feedback.tool)).toEqual(['work_item_deliver'])
  })

  it('workflow_retrospective refuses to read or record the old one, like an unknown one', async () => {
    const { app, ports } = await project()
    await ports.store.append(folderKey(DIR), { id: 'old', at: '2026-11-02T00:00:00Z', type: 'retrospective_ran', retro_id: 'retro_old', work_items: [], findings: { should: 's', did: 'd', why: 'w', keep: [], improve: [] }, proposals: [] } as DrillmasterEvent)
    const read = await app.callTool(DIR, 'workflow_retrospective', { retro_id: 'retro_old' })
    expect(read).toMatchObject({ isError: true })
    expect(read.content[0]?.text).toMatch(/There is no retrospective retro_old/)
    const recorded = await app.callTool(DIR, 'workflow_retrospective', { retro_id: 'retro_old', analysis: 'a', proposals: [] })
    expect(recorded).toMatchObject({ isError: true })
    expect(recorded.content[0]?.text).toMatch(/There is no retrospective retro_old/)
    expect((await app.events(DIR)).some((event) => event.type === 'retrospective_noted')).toBe(false)
  })
})

describe("a retrospective's summary on a long log (issue #66)", () => {
  it('makes no reviewer call, and stays small on 200 delivered items', async () => {
    const events = await syntheticEvents(200, 5)
    const state = foldState(events)
    const summary = retroSummary(state, events, ['work_item_gate', 'work_item_deliver'])
    expect(summary.length).toBeLessThan(30_000)
    expect(summary).toMatch(/- and \d+ more/)
  })

  it('runs through the app with a reviewer that fails on any call', async () => {
    const { app, ports } = await project()
    const review = ports.reviewer.review.bind(ports.reviewer)
    ports.reviewer.review = async (request) => {
      if (request.kind === 'measures' || request.kind === 'owner_words' || request.kind === 'labels') return review(request)
      throw new Error(`no call expected, got ${request.kind}`)
    }
    const retro = await app.callTool(DIR, 'workflow_retrospective', {})
    expect(retro.isError).toBeUndefined()
    expect((retro.structuredContent as { summary: string }).summary).toMatch(/^# What happened/)
  })
})

describe('the retrospective names its query (issue #74)', () => {
  it('workflow_retrospective({}) returns query with its id, and its note and description name query_logs', async () => {
    const { app } = await project()
    const retro = await app.callTool(DIR, 'workflow_retrospective', {})
    const value = retro.structuredContent as { retro_id: string; query: { retro: string; retro_items: string }; note: string }
    expect(value.query).toEqual({ retro: value.retro_id, retro_items: value.retro_id })
    expect(value.note).toMatch(/query_logs \(with `retro: "retro_\w+"`/)
    expect(TOOLS.find((tool) => tool.name === 'workflow_retrospective')!.description).toMatch(/query_logs/)
  })
})
