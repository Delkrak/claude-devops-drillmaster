// How the viewer finds a work item by its key or id, and words for the key formats (issue #39).
import type { WorkItemsEntry } from '../types.js'

/** The key formats a work item's key must match when the project has no pattern of its own. */
export const BUILT_IN_KEYS = 'a tracker key such as KEE-12, or a GitHub issue: #12 or owner/repo#12'

/** Keys are compared as the server compares them: trimmed, without case. */
export const sameKey = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** What the find box looks for: a work item id or a key, a bare number being a GitHub key (`2` is `#2`); null for nothing. */
export function soughtOf(typed: string): string | null {
  const text = typed.trim()
  if (!text) return null
  return /^\d+$/.test(text) ? `#${text}` : text
}

/**
 * The work item the find box names, by its id or its key. Several items can hold one key (old data,
 * or two machines): the open one is taken, else the latest; `items` come latest first.
 */
export function findWorkItem<Item extends Pick<WorkItemsEntry, 'work_item_id' | 'key' | 'status'>>(items: readonly Item[], typed: string): Item | null {
  const sought = soughtOf(typed)
  if (sought === null) return null
  const byId = items.find((item) => sameKey(item.work_item_id, sought))
  if (byId) return byId
  const byKey = items.filter((item) => item.key !== null && sameKey(item.key, sought))
  return byKey.find((item) => item.status === 'active') ?? byKey[0] ?? null
}

/** How a staged change makes the key pattern: new, changed or removed; null when it leaves it as it is. */
export function keyPatternMark(now: string | null, after: string | null): 'new' | 'changed' | 'removed' | null {
  if (now === after) return null
  if (now === null) return 'new'
  return after === null ? 'removed' : 'changed'
}
