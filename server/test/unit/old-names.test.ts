import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { OLD_TOOL_NAMES } from '../../src/core/toolNames.js'

// No text Drillmaster writes names a tool or a condition operator of before 0.15 (issue #39). Only
// the files that read old data, or refuse old calls, hold them.

const SRC = fileURLToPath(new URL('../../src', import.meta.url))
const ALLOWED = new Set(['core/toolNames.ts', 'core/oldConditions.ts', 'core/labels.ts', 'core/conditions.ts'])
/** Where these operators are no condition: LogQL's, which a tool capture's pipeline is written in, and a shell's. */
const NOT_CONDITIONS: Record<string, string[]> = {
  'core/logPipeline.ts': ['!=', '==', '|= != |~ !~', '(|=, !=, |~, !~)'],
  'core/retro.ts': ['"cd <folder> && npm test"', 'line filters |= != |~ !~'],
}

const filesUnder = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? filesUnder(path.join(dir, entry.name)) : entry.name.endsWith('.ts') ? [path.join(dir, entry.name)] : []))

/** Every string a source file holds: its string literals, and the literal parts of its templates. */
function literalsOf(file: string): { line: number; text: string }[] {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
  const found: { line: number; text: string }[] = []
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      found.push({ line: source.getLineAndCharacterOfPosition(node.getStart()).line + 1, text: node.text })
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}

const OLD_TOOL = new RegExp(`(?<![A-Za-z0-9])(${Object.keys(OLD_TOOL_NAMES).join('|')})(?![A-Za-z0-9_])`)
/** The operators of the conditions before labels: ==, !=, &&, ||, and ! directly before a name or a parenthesis. */
const OLD_OPERATOR = /==|!=|&&|\|\||!(?=[A-Za-z_(])/

const offenders = (pattern: RegExp, exceptions: Record<string, string[]> = {}) =>
  filesUnder(SRC)
    .map((file) => path.relative(SRC, file).split(path.sep).join('/'))
    .filter((file) => !ALLOWED.has(file))
    .flatMap((file) =>
      literalsOf(path.join(SRC, file)).flatMap(({ line, text }) => {
        const kept = exceptions[file]?.includes(text) ? '' : (exceptions[file] ?? []).reduce((rest, allowed) => rest.split(allowed).join(' '), text)
        return pattern.test(kept) ? [`${file}:${line}: ${text.slice(0, 120)}`] : []
      }),
    )

describe('the names and operators before 0.15, in the source', () => {
  it('names no work tool by its name before 0.15 outside the old-name map', () => {
    expect(offenders(OLD_TOOL)).toEqual([])
  })

  it('writes no condition operator of before labels outside the files that read old conditions', () => {
    expect(offenders(OLD_OPERATOR, NOT_CONDITIONS)).toEqual([])
  })

  it('finds what it looks for', () => {
    expect(OLD_TOOL.test('call work_gate now')).toBe(true)
    expect(OLD_TOOL.test('mcp__drillmaster__work_start')).toBe(true)
    expect(OLD_TOOL.test('work_reported, work_item_gate')).toBe(false)
    for (const text of ["kind == 'bug'", 'a != b', 'a && b', 'a || b', '!ui', '!(a)']) expect(OLD_OPERATOR.test(text)).toBe(true)
    for (const text of ['not ui', 'Done!', 'bug and feature']) expect(OLD_OPERATOR.test(text)).toBe(false)
  })
})
