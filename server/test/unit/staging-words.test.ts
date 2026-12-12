import { describe, expect, it } from 'vitest'
import type { OwnerWords } from '../../src/core/ownerWords.js'
import { namesSomething, placeOfQuote } from '../../src/core/stagingWords.js'

const LINE = 'add a lint step, tighten the review rules and run the tests twice'
const line = (used: OwnerWords['used'] = undefined): OwnerWords => ({ event_id: 'w1', at: 't', by: 'owner', words: LINE, ...(used ? { used } : {}) })
const LINT = { change: 'lint', quote: 'add a lint step', at: 0 }
const REVIEW = { change: 'review', quote: 'tighten the review rules', at: LINE.indexOf('tighten') }

describe('a quote on an Owner line a staged edit already used', () => {
  it('stands where it is on a fresh line, or at 0 when it is not word for word', () => {
    expect(placeOfQuote(line(), 'tighten the review rules', true)).toEqual({ at: REVIEW.at })
    expect(placeOfQuote(line(), LINE, false)).toEqual({ at: 0 })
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
