import type { DrillmasterEvent } from './events.js'
import { eventFolder } from './repositoryLayout.js'

/**
 * Where an event sits in the Drillmaster repository, relative to the project's folder: what orders
 * events that happened in the same millisecond, so a running server and a restarted one agree
 * (issue #68). `line` is the event's line in its file; events not read from a file yet come after
 * every line read (APPENDED onwards), in the order they came.
 */
export interface OrderKey {
  writer: string
  path: string
  line: number
}

export const APPENDED = 1e12

/** The file of an event in the repository, relative to the project's folder: `<folder of its kind>/<writer>.jsonl`. */
export const relativeEventFile = (event: DrillmasterEvent, writer: string) => `${eventFolder(event)}/${writer}.jsonl`

export const keyOfNew = (event: DrillmasterEvent, ownWriter: string, line: number): OrderKey => {
  const writer = event.writer ?? ownWriter
  return { writer, path: relativeEventFile(event, writer), line }
}

/** By time, then writer, then file, then line. */
export function compareKeyed(a: DrillmasterEvent, aKey: OrderKey, b: DrillmasterEvent, bKey: OrderKey): number {
  if (a.at !== b.at) return a.at < b.at ? -1 : 1
  if (aKey.writer !== bKey.writer) return aKey.writer < bKey.writer ? -1 : 1
  if (aKey.path !== bKey.path) return aKey.path < bKey.path ? -1 : 1
  return aKey.line - bKey.line
}

/** A clock whose times never repeat and never go back: the last time plus 1 ms when the clock hasn't moved on. */
export function strictlyIncreasing(now: () => string): () => string {
  let last = Number.NEGATIVE_INFINITY
  return () => {
    const given = now()
    const time = Date.parse(given)
    if (!Number.isNaN(time) && time > last) {
      last = time
      return given
    }
    last = Number.isFinite(last) ? last + 1 : Date.now()
    return new Date(last).toISOString()
  }
}
