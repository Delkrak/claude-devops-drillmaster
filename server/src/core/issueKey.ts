/**
 * A work item's key: how Owner and Agent find it, such as `KEE-2132`, `#12` or `owner/repo#12`
 * (issue #39). Its title says what it is; its description, what it is about.
 */

const TRACKER_KEY = /^[A-Z][A-Z0-9_]*-[1-9]\d*$/
const GITHUB_KEY = /^#[1-9]\d*$/
const REPO_KEY = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9._-]{1,100}#[1-9]\d*$/

/** The longest title, in characters. */
export const MAX_TITLE_LENGTH = 80

/** The key formats as Agent reads them in a refusal. */
export const KEY_FORMATS = 'a tracker key such as `KEE-2132` (Linear, Jira), a GitHub issue `#12`, or `owner/repo#12`'

/** The hook's pattern for the work item a result names (hooks.ts): no title or refusal text may match it. */
export const WORK_ITEM_ID_PATTERN = /work_item_id\\?"?\s*:/

/** A refusal as Agent reads it: where it quotes what Agent gave, it never matches the hook's work item pattern. */
export const withoutWorkItemId = (text: string) => text.replace(new RegExp(WORK_ITEM_ID_PATTERN.source, 'g'), (found) => found.replace('work_item_id', 'work item id'))

export class InvalidKey extends Error {}

/** A key in one of the built-in formats, trimmed, and a tracker key uppercased; undefined if it is none. */
export function builtInKey(text: string): string | undefined {
  const trimmed = text.trim()
  if (TRACKER_KEY.test(trimmed.toUpperCase()) && !trimmed.includes('#')) return trimmed.toUpperCase()
  if (GITHUB_KEY.test(trimmed) || REPO_KEY.test(trimmed)) return trimmed
  return undefined
}

/** Whether a project's own pattern compiles, and its whole-match form. */
export const keyPatternRegExp = (pattern: string) => new RegExp(`^(?:${pattern})$`)

/**
 * The key Agent gave, as it is stored: in the project's own pattern when it has one (matched whole,
 * case kept), else in a built-in format. Refuses anything else, saying what a key is and what to
 * do without a ticket.
 */
export function parseKey(text: string, keyPattern?: string): string {
  const trimmed = text.trim()
  if (keyPattern !== undefined) {
    if (keyPatternRegExp(keyPattern).test(trimmed)) return trimmed
    throw new InvalidKey(refusalOfKey(text, `a key matching this project's pattern \`${keyPattern}\``))
  }
  const key = builtInKey(trimmed)
  if (key !== undefined) return key
  throw new InvalidKey(refusalOfKey(text, KEY_FORMATS))
}

const refusalOfKey = (text: string, formats: string) =>
  [
    `"${text}" is not a key. A work item's key is ${formats}.`,
    'What the work item is goes in `title`, and what it is about in `description`.',
    "When there is no ticket yet, create it first, or ask Owner for its key, then start with that key. Never make a key up.",
  ].join(' ')

/** Whether two keys name the same ticket: trimmed, without case. Never a format check. */
export const sameKey = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** A title as it is stored: trimmed. Refuses one that is empty, too long, more than a line, or a key. */
export function parseTitle(text: string, key: string | undefined): string {
  const title = text.trim()
  if (!title) throw new InvalidKey('A work item needs a title: a short name of what it is, such as "CI runner speed switch".')
  if (/[\r\n]/.test(title)) throw new InvalidKey('A title is one line; what the work item is about goes in `description`.')
  if (title.length > MAX_TITLE_LENGTH) throw new InvalidKey(`A title is at most ${MAX_TITLE_LENGTH} characters; this one has ${title.length}. Say more in \`description\`.`)
  if (WORK_ITEM_ID_PATTERN.test(title)) throw new InvalidKey('A title may not hold work_item_id and a colon: that is how a result names a work item.')
  if (builtInKey(title) !== undefined || (key !== undefined && sameKey(title, key))) throw new InvalidKey(`"${title}" is a key: it goes in \`key\`, and the title says what the work item is.`)
  const firstWord = title.split(/[\s:]/)[0] ?? ''
  if (key !== undefined && sameKey(firstWord, key)) throw new InvalidKey(`The title starts with the key ${key}: a title says what the work item is, without its key.`)
  return title
}

export interface Named {
  key: string | null
  title: string
}

/** How a work item is named everywhere: `KEE-12: CI runner speed switch`, the key alone, or the title alone. */
export const nameOf = (item: Named) => (item.key && item.title ? `${item.key}: ${item.title}` : item.key || item.title)

/** A work item's key and title as it was started: given from 0.15, split from the issue before. */
export const namedOf = (event: { issue: string; key?: string; title?: string }): Named =>
  event.title !== undefined ? { key: event.key ?? null, title: event.title } : splitOldIssue(event.issue)

/**
 * Splits the `issue` of a work item started before keys (0.14 and earlier): exactly a built-in key
 * (a tracker key in capitals only) is the key; `#n` followed by whitespace or `:`, or a tracker key
 * followed by `:`, starts a key and title; anything else is the title, with no key.
 */
export function splitOldIssue(issue: string): Named {
  const text = issue.trim()
  if (TRACKER_KEY.test(text) || GITHUB_KEY.test(text) || REPO_KEY.test(text)) return { key: text, title: '' }
  const github = /^(#[1-9]\d*)(?:\s*:\s*|\s+)(\S.*)$/.exec(text)
  if (github) return { key: github[1]!, title: github[2]!.trim() }
  const tracker = /^([A-Z][A-Z0-9_]*-[1-9]\d*)\s*:\s*(\S.*)$/.exec(text)
  if (tracker) return { key: tracker[1]!, title: tracker[2]!.trim() }
  return { key: null, title: text }
}

/**
 * The key a start's records name, before the work item exists (issue #39): its key, or for a start
 * whose issue holds none (phase 2 of round 17, before `key` is asked for), the issue as given. The
 * records of a start join the item whose `work_item_started` gives the same.
 */
export const startKeyOf = (start: { issue: string; key?: string; title?: string }) => namedOf(start).key ?? start.issue.trim()
