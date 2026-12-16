import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { OwnerWords } from '../../src/core/ownerWords.js'
import { namesSomething, placeOfQuote } from '../../src/core/stagingWords.js'

const LINE = 'add a lint step, tighten the review rules and run the tests twice'
const line = (used: OwnerWords['used'] = undefined): OwnerWords => ({ event_id: 'w1', at: 't', by: 'owner', words: LINE, ...(used ? { used } : {}) })
const LINT = { change: 'lint', quote: 'add a lint step', at: 0 }
const REVIEW = { change: 'review', quote: 'tighten the review rules', at: LINE.indexOf('tighten') }

describe('a quote on an Owner line a staged edit already used', () => {
  it('stands where it is on a fresh line, or nowhere (-1, using the whole line up) when it is not word for word', () => {
    expect(placeOfQuote(line(), 'tighten the review rules', true)).toEqual({ at: REVIEW.at })
    expect(placeOfQuote(line(), LINE, false)).toEqual({ at: -1 })
  })

  it('stages each change a line names, one by one', () => {
    expect(placeOfQuote(line([LINT]), 'tighten the review rules', true)).toEqual({ at: REVIEW.at })
    expect(placeOfQuote(line([LINT, REVIEW]), 'run the tests twice', true)).toEqual({ at: LINE.indexOf('run') })
  })

  it("refuses an earlier edit's words, or them with a word more, on the line", () => {
    expect(placeOfQuote(line([LINT, REVIEW]), 'add a lint step', true)).toMatchObject({ why: expect.stringContaining('count for no other change') })
    expect(placeOfQuote(line([LINT, REVIEW]), 'add a lint step,', true)).toMatchObject({ why: expect.stringContaining('count for no other change') })
    expect(placeOfQuote(line([LINT]), 'the review rules and run', true)).toEqual({ at: LINE.indexOf('the review') })
    expect(placeOfQuote(line([LINT, REVIEW]), 'the review rules and run', true)).toMatchObject({ why: expect.any(String) })
  })

  it('refuses words that are not in the line word for word, and a bare yes', () => {
    expect(placeOfQuote(line([LINT]), 'tighten review', false)).toMatchObject({ why: expect.stringContaining('not in it word for word') })
    const yes: OwnerWords = { event_id: 'w2', at: 't', by: 'owner', words: 'yes please, go ahead', used: [{ change: 'lint', quote: 'yes', at: 0 }] }
    expect(placeOfQuote(yes, 'please, go ahead', true)).toMatchObject({ why: expect.stringContaining('a yes stages one change') })
  })

  it('blocks the whole line when where an earlier quote stands is not known', () => {
    expect(placeOfQuote(line([{ ...LINT, at: -1 }]), 'tighten the review rules', true)).toMatchObject({ why: expect.any(String) })
  })

  it('tells a yes from words that name something', () => {
    for (const bare of ['yes', 'sounds good', 'yes please, go ahead', 'ok do it', 'and the other one too', 'both of them']) expect(namesSomething(bare)).toBe(false)
    for (const named of ['tighten the review rules', 'yes, the lint step', 'add B']) expect(namesSomething(named)).toBe(true)
  })
})

describe('a yes already spent', () => {
  it('counts on a line read for an earlier edit, though not cited, only where it names this change', () => {
    const read = { event_id: 'w0', at: 't', by: 'owner' as const, words: 'sure, add the lint step', used: [] }
    expect(placeOfQuote(read, 'sure', true)).toHaveProperty('why')
    expect(placeOfQuote(read, 'add the lint step', true)).toEqual({ at: 6 })
  })

  it('takes words any change could be said with for no name', () => {
    for (const quote of ['make that change', 'yes, stage it with the workflow', 'I love that idea', 'sounds like a good change to make']) expect([quote, namesSomething(quote)]).toEqual([quote, false])
    expect(namesSomething('run the tests twice')).toBe(true)
  })
})

describe('the texts that tell Agent to stage', () => {
  // Owner's decision for #27: "stage" alone is git's word too, so every text that tells Agent to
  // stage or change something names the Drillmaster workflow (Owner need not say "Drillmaster").
  const SPEAKS_OF_STAGING = /\b(stage[ds]?|staging|change[ds]?)\b/i
  const unnamed = (items: string[]) => items.filter((item) => SPEAKS_OF_STAGING.test(item) && !item.includes('Drillmaster'))

  it("names the Drillmaster workflow in each item of workflow_stage's description", async () => {
    const { TOOLS } = await import('../../src/app.js')
    const tool = TOOLS.find((t) => t.name === 'workflow_stage')!
    const own = tool.description.split('\n\n')[0]!
    // An item is a line, with the indented lines that go on from it.
    const items = own.split('\n').reduce<string[]>((all, line) => (line.startsWith('  ') && all.length ? [...all.slice(0, -1), `${all.at(-1)}\n${line}`] : [...all, line]), [])
    expect(items.length).toBeGreaterThan(5)
    expect(unnamed(items)).toEqual([])
    const props = (tool.inputSchema as { properties: Record<string, { description?: string }> }).properties
    expect(unnamed([props.change!.description!])).toEqual([])
  })

  it('names it in the staging skill, its description and each of its steps about staging (issue #64)', () => {
    const skill = readFileSync(new URL('../../../skills/stage-workflow-change/SKILL.md', import.meta.url), 'utf8')
    const description = /^description: (.*)$/m.exec(skill)![1]!
    const steps = skill.split(/\n(?=\d+\. \*\*)/).slice(1).map((step) => step.split('\n## ')[0]!)
    expect(steps.length).toBeGreaterThanOrEqual(4)
    expect(unnamed([description, ...steps.filter((step) => /workflow_stage\(\{action: "(add|patch|remove|rebase)"|\*\*Stage|\*\*Keep shaping/.test(step))])).toEqual([])
  })

  it('keeps the three flows apart: the retrospective stages nothing, staging hands nothing in, committing asks Owner (issue #64)', () => {
    const skill = (name: string) => readFileSync(new URL(`../../../skills/${name}/SKILL.md`, import.meta.url), 'utf8')
    const retrospective = skill('retrospective')
    const staging = skill('stage-workflow-change')
    const committing = skill('commit-workflow-changes')
    expect(retrospective).not.toMatch(/workflow_stage\(/)
    expect(retrospective).toContain('/drillmaster:stage-workflow-change')
    expect(retrospective).toContain('"Shall I open staging?"')
    for (const action of ['add', 'patch', 'remove', 'show']) expect(staging).toMatch(new RegExp(`workflow_stage\\(\\{action: "${action}"|\`${action}`))
    expect(staging).not.toMatch(/workflow_stage\(\{action: "(hand_in|apply)"/)
    expect(staging).toContain('/drillmaster:commit-workflow-changes')
    expect(committing).toContain('workflow_stage({action: "hand_in"})')
    expect(committing).toContain('workflow_stage({action: "apply"})')
    expect(committing).toContain('Approve workflow x.y.z (hand-in N)')
    expect(committing).toContain("don't fill in `answers`")
    for (const text of [staging, committing]) {
      expect(/^description: (.*)$/m.exec(text)![1]).toContain('Not for git')
      expect(text).not.toMatch(/disable-model-invocation/)
    }
  })
})
