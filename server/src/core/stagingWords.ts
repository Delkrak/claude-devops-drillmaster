import type { OwnerWords } from './ownerWords.js'

/** Words that only say yes, or fill: a quote of nothing else names no change. */
const BARE_WORDS = new Set(
  (
    "yes yeah yep yup ya ok okay k sure fine good great nice perfect cool alright right correct agreed agree absolutely definitely " +
    "certainly indeed please pls thanks thank you go ahead on do it that this those these them both all too also and the a an " +
    "of to one ones other others same sounds looks seems like lets let's let us me we i please then now so well yes, sir"
  ).split(/\s+/),
)

/** Whether a quote says more than yes: at least one word that is not a yes or filler. */
export function namesSomething(quote: string) {
  const words = quote.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? []
  return words.some((word) => !BARE_WORDS.has(word))
}

/**
 * Where a staged edit's quote stands in the Owner line it cites. On a line no staged edit used, it
 * stands where it is found (0 when the quote is the line). On a used line it counts only when it is
 * word for word in the line, says more than yes, and overlaps no words an earlier edit quoted there:
 * a line that names more than one change stages each, and a yes stages one.
 */
export function placeOfQuote(line: OwnerWords, quote: string, verbatim: boolean): { at: number } | { why: string } {
  const used = line.used ?? []
  if (!used.length) return { at: verbatim ? Math.max(0, line.words.indexOf(quote)) : 0 }
  const staged = used.map((earlier) => `"${earlier.change}"`).join(', ')
  if (!verbatim) return { why: `Owner's line was already used to stage ${staged}, and the words given for this edit are not in it word for word.` }
  if (!namesSomething(quote)) return { why: `Owner's "${quote}" was already used to stage ${staged}; a yes stages one change, so Owner must name this one.` }
  const taken = (at: number) => used.some((earlier) => earlier.at < 0 || (at < earlier.at + earlier.quote.length && earlier.at < at + quote.length))
  for (let at = line.words.indexOf(quote); at >= 0; at = line.words.indexOf(quote, at + 1)) if (!taken(at)) return { at }
  return { why: `Owner's words "${quote}" already staged ${staged}; they count for no other change.` }
}
