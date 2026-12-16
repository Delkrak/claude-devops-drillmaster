import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { OLD_TOOL_NAMES } from '../../src/core/toolNames.js'
import { literalsOf, sourceFiles } from '../sourceLiterals.js'

// No text Drillmaster writes names a tool or a condition operator of before 0.15 (issue #39). Only
// the files that read old data, or refuse old calls, hold them. The skills teach the tools as they
// are now.

/** The only file that may name the tools of before 0.15: the old-name map, from which the trace readers' patterns are built. */
const OLD_TOOL_FILES = new Set(['core/toolNames.ts'])
/** The only files that may write the condition operators of before labels: they read old conditions, or refuse them. */
const OLD_OPERATOR_FILES = new Set(['core/oldConditions.ts', 'core/labels.ts', 'core/conditions.ts'])

/**
 * Where these operators are no condition: LogQL's, which a tool capture's pipeline is written in,
 * and a shell's. `literals` are whole string literals, exactly; `within` are exact passages of a
 * longer text, taken out before the rest of it is checked.
 */
const NOT_CONDITIONS: Record<string, { literals?: string[]; within?: string[] }> = {
  'core/logPipeline.ts': { literals: ['!=', '=='], within: ['(|=, !=, |~, !~)'] },
  'core/retro.ts': { within: ['"cd <folder> && npm test"', 'line filters |= != |~ !~'] },
}

const SKILLS = fileURLToPath(new URL('../../../skills', import.meta.url))
const skillFiles = () => readdirSync(SKILLS).map((skill) => path.join(SKILLS, skill, 'SKILL.md'))
/** Each line of each skill, by where it is. */
const skillLines = () => skillFiles().flatMap((file) => readFileSync(file, 'utf8').split(/\r?\n/).map((text, index) => ({ where: `skills/${path.basename(path.dirname(file))}:${index + 1}`, text })))

const OLD_TOOL = new RegExp(`(?<![A-Za-z0-9])(${Object.keys(OLD_TOOL_NAMES).join('|')})(?![A-Za-z0-9_])`)
/** The operators of the conditions before labels: ==, !=, &&, ||, and ! directly before a name or a parenthesis. */
const OLD_OPERATOR = /==|!=|&&|\|\||!(?=[A-Za-z_(])/
/** The calls and fields of before 0.15 a skill could still teach: setup and run through workflow_retrospective, amend, a work item's issue, stages, inputs, a report's chosen and asked. */
const OLD_CALL = /action: "(setup|run|amend)"|\bamend|\b(issue|stages|inputs|chosen|asked|self_check|pr|summary|last): (?!\/\/)|\{issue\b|`(issue|stages|inputs|self_check|chosen|asked|by)`/

const offenders = (pattern: RegExp, allowedFiles: ReadonlySet<string>, exceptions: Record<string, { literals?: string[]; within?: string[] }> = {}) =>
  sourceFiles()
    .filter((file) => !allowedFiles.has(file))
    .flatMap((file) =>
      literalsOf(file).flatMap(({ line, text }) => {
        const { literals = [], within = [] } = exceptions[file] ?? {}
        const kept = literals.includes(text) ? '' : within.reduce((rest, passage) => rest.split(passage).join(' '), text)
        return pattern.test(kept) ? [`${file}:${line}: ${text.slice(0, 120)}`] : []
      }),
    )

const skillOffenders = (pattern: RegExp) => skillLines().flatMap(({ where, text }) => (pattern.test(text) ? [`${where}: ${text.slice(0, 120)}`] : []))

describe('the names and operators before 0.15, in the source', () => {
  it('names no work tool by its name before 0.15 outside the old-name map', () => {
    expect(offenders(OLD_TOOL, OLD_TOOL_FILES)).toEqual([])
  })

  it('writes no condition operator of before labels outside the files that read old conditions', () => {
    expect(offenders(OLD_OPERATOR, OLD_OPERATOR_FILES, NOT_CONDITIONS)).toEqual([])
  })

  it('excepts only LogQL and shell passages that are there, exactly', () => {
    for (const [file, { literals = [], within = [] }] of Object.entries(NOT_CONDITIONS)) {
      const texts = literalsOf(file).map(({ text }) => text)
      for (const literal of literals) expect([file, literal, texts.includes(literal)]).toEqual([file, literal, true])
      for (const passage of within) expect([file, passage, texts.some((text) => text.includes(passage))]).toEqual([file, passage, true])
    }
  })

  it('finds what it looks for', () => {
    expect(OLD_TOOL.test('call work_gate now')).toBe(true)
    expect(OLD_TOOL.test('mcp__drillmaster__work_start')).toBe(true)
    expect(OLD_TOOL.test('work_reported, work_item_gate')).toBe(false)
    for (const text of ["kind == 'bug'", 'a != b', 'a && b', 'a || b', '!ui', '!(a)']) expect(OLD_OPERATOR.test(text)).toBe(true)
    for (const text of ['not ui', 'Done!', 'bug and feature', '![a screenshot](shot.png)']) expect(OLD_OPERATOR.test(text)).toBe(false)
  })
})

describe('the names, calls and operators before 0.15, in the skills', () => {
  it('reads every skill', () => {
    expect(skillFiles().map((file) => path.basename(path.dirname(file))).sort()).toEqual(['commit-workflow-changes', 'concept', 'open-viewer', 'retrospective', 'setup', 'stage-workflow-change', 'upgrade', 'work'])
  })

  it('names no work tool by its name before 0.15', () => {
    expect(skillOffenders(OLD_TOOL)).toEqual([])
  })

  it('writes no condition operator of before labels', () => {
    expect(skillOffenders(OLD_OPERATOR)).toEqual([])
  })

  it("teaches no call or field of before 0.15: setup and run as workflow_retrospective's actions, amend, issue, stages, inputs", () => {
    expect(skillOffenders(OLD_CALL)).toEqual([])
  })

  it('finds what it looks for', () => {
    for (const text of ['workflow_retrospective({action: "setup", objective})', 'workflow_stage({action: "amend", n})', 'work_item_start({issue, description})', 'with `stages`', 'inputs: [{name, value}]']) expect([text, OLD_CALL.test(text)]).toEqual([text, true])
    for (const text of ['workflow_setup({objective})', 'workflow_stage({action: "patch", n, patch})', 'work_item_start({key, title, description})', 'the issue Owner hands you', 'its stages, steps and gates']) expect([text, OLD_CALL.test(text)]).toEqual([text, false])
  })
})
