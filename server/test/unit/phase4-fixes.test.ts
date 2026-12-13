import { readFileSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { describe, expect, it, onTestFinished } from 'vitest'
import { readArtifactFromWorkFolder } from '../../src/adapters/artifacts.js'
import type { DrillmasterEvent } from '../../src/core/events.js'
import * as hooks from '../../src/core/hooks.js'
import { parseTitle } from '../../src/core/issueKey.js'
import { ownerKeyCandidatesOf, takeUpsOf } from '../../src/core/ownerInputs.js'
import { workItemPageView, workItemsListView } from '../../src/core/workItemPage.js'
import { tempDir } from '../helpers.js'

// The review findings of round 17's phase 4 (issue #39).

describe('a take-up of a work item, for the key Owner may have supplied', () => {
  let clock = 0
  const event = (fields: Record<string, unknown>) => ({ id: `e${clock}`, at: `2026-11-09T10:${String(clock++).padStart(2, '0')}:00Z`, ...fields }) as DrillmasterEvent
  const trace = (fields: Record<string, unknown>) => event({ type: 'work_trace', session_id: 's1', work_item_id: null, stage: null, step: null, ...fields })
  const bound = (workItemId: string) => event({ type: 'session_bound', session_id: 's1', work_item_id: workItemId })
  const start = (workItemId: string) => trace({ hook: 'PostToolUse', tool: 'mcp__x__work_item_start', work_item_id: workItemId })

  it('is a call that bound the session to the work item, not a refused one that carries the item the session was on', () => {
    clock = 0
    const events = [
      bound('wi_a'),
      start('wi_a'),
      trace({ hook: 'UserPromptSubmit', prompt: 'now start the CSV export', work_item_id: 'wi_a' }),
      // Refused for having no key, without an error the hook could see: it bound nothing.
      start('wi_a'),
      trace({ hook: 'Stop', agent_message: 'Which ticket is the CSV export? I need its key.', work_item_id: 'wi_a' }),
      trace({ hook: 'UserPromptSubmit', prompt: 'KEE-9', work_item_id: 'wi_a' }),
      bound('wi_b'),
      start('wi_b'),
    ]
    expect(takeUpsOf(events, 'wi_a').map((takeUp) => takeUp.id)).toEqual(['e1'])
    expect(ownerKeyCandidatesOf(events, 'wi_a')).toEqual([])
    expect(ownerKeyCandidatesOf(events, 'wi_b').map((candidate) => candidate.event.prompt)).toEqual(['KEE-9'])
  })

  it('is bound in its own session, whatever other sessions record in between', () => {
    clock = 0
    const other = event({ type: 'work_trace', session_id: 's2', work_item_id: 'wi_c', stage: null, step: null, hook: 'PostToolUse', tool: 'Bash' })
    const events = [bound('wi_a'), other, start('wi_a')]
    expect(takeUpsOf(events, 'wi_a').map((takeUp) => takeUp.id)).toEqual([events[2]!.id])
  })
})

describe("the item page's calls and kept output", () => {
  const fixture = JSON.parse(readFileSync(new URL('../viewer/fixtures/reviewed-run.json', import.meta.url), 'utf8')) as DrillmasterEvent[]

  it('names each tool by its name now: an old name maps to its new one', () => {
    const id = workItemsListView(fixture).items.find((item) => item.issue === '#2')!.work_item_id
    const page = workItemPageView(fixture, id)!
    const step = page.stages.find((stage) => stage.n === 3)!.steps.find((candidate) => candidate.n === 1)!
    expect(step.calls.map((call) => call.tool)).toEqual(['Write', 'Bash', 'work_item_gate'])
    const tools = page.stages.flatMap((stage) => stage.steps.flatMap((candidate) => [...candidate.calls.map((call) => call.tool), ...candidate.evidence.kept_output.map((output) => output.tool)]))
    expect(tools.filter((tool) => /^work_(start|resume|skip|report|gate|deliver|post_mortem|status)$/.test(tool))).toEqual([])
  })
})

describe('a title that starts with the key', () => {
  it('is refused in words that fit a start and an update that sets the key alike', () => {
    expect(() => parseTitle('KEE-3 export', 'KEE-3')).toThrow('The title starts with the key KEE-3: a title says what the work item is, without its key.')
  })
})

describe('an artifact of a kind Drillmaster does not keep', () => {
  it('is refused without a word of delivery, which takes no artifacts', async () => {
    const work = await tempDir('phase4-artifact')
    onTestFinished(work.remove)
    await writeFile(path.join(work.dir, 'tool.exe'), 'MZ')
    const refused = await readArtifactFromWorkFolder(work.dir, 'tool.exe').catch((error: Error) => error.message)
    expect(refused).toMatch(/^Artifact tool\.exe is none of the files Drillmaster keeps: /)
    expect(refused).not.toMatch(/deliver/i)
    expect(refused).toMatch(/Leave it out, or hand it in as one of those\.$/)
  })
})

describe('hooks.ts', () => {
  it('has no unused isDrillmasterTool', () => {
    expect(Object.keys(hooks)).not.toContain('isDrillmasterTool')
  })
})
