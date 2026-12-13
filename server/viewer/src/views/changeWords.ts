// A workflow change's edits in words: a step or rule by its ref, the key pattern as code (issue #39).
import type { WorkflowEdit } from '../types.js'

export function editWords(edit: WorkflowEdit): { what: string; ref: string; name: string; code: boolean } {
  const was = edit.was === null ? null : edit.kind === 'key_pattern' ? edit.was : edit.was.replace(/^step /, '')
  return { what: edit.what, ref: was === null ? edit.ref : `${edit.ref} (was ${was})`, name: edit.name, code: edit.kind === 'key_pattern' }
}
