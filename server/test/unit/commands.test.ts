import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { NOT_A_PROJECT } from '../../src/app.js'
import { NOT_A_PROJECT_TO_VIEW } from '../../src/viewer.js'
import { literalsOf, sourceFiles } from '../sourceLiterals.js'

// Every command a Drillmaster text names is the plugin's own, /drillmaster:<skill>, of a skill it
// ships (round 19, issue #43).

const REPOSITORY = fileURLToPath(new URL('../../..', import.meta.url))
const SKILLS = readdirSync(path.join(REPOSITORY, 'skills'))
/** A slash command with a plugin's name: `/<plugin>:<skill>`, not part of a path or a URL. */
const COMMAND = /(?<![\w/:.])\/([a-z][a-z-]*):([a-z][a-z-]*)/g

const commandsIn = (text: string) => [...text.matchAll(COMMAND)].map(([command, plugin, skill]) => ({ command: command!, plugin: plugin!, skill: skill! }))

describe('the commands Drillmaster names', () => {
  const named = [
    ...sourceFiles().flatMap((file) => literalsOf(file).flatMap(({ line, text }) => commandsIn(text).map((found) => ({ where: `server/src/${file}:${line}`, ...found })))),
    ...['README.md', ...SKILLS.map((skill) => `skills/${skill}/SKILL.md`)].flatMap((file) =>
      readFileSync(path.join(REPOSITORY, file), 'utf8')
        .split(/\r?\n/)
        .flatMap((text, index) => commandsIn(text).map((found) => ({ where: `${file}:${index + 1}`, ...found }))),
    ),
  ]

  it('are found in the source, the skills and the README', () => {
    expect(named.length).toBeGreaterThan(10)
  })

  it('are /drillmaster:<skill>, of a skill the plugin ships', () => {
    // The README's migration section names the old commands on purpose.
    const readme = readFileSync(path.join(REPOSITORY, 'README.md'), 'utf8').split(/\r?\n/)
    const migrationStart = readme.findIndex((line) => line.startsWith('## Moving from '))
    const migrationEnd = migrationStart < 0 ? -1 : readme.findIndex((line, index) => index > migrationStart && line.startsWith('## '))
    const inMigration = (where: string) => {
      const [file, line] = where.split(':')
      return file === 'README.md' && migrationStart >= 0 && Number(line) - 1 > migrationStart && (migrationEnd < 0 || Number(line) - 1 < migrationEnd)
    }
    const wrong = named.filter(({ where, plugin, skill }) => !inMigration(where) && (plugin !== 'drillmaster' || !SKILLS.includes(skill)))
    expect(wrong).toEqual([])
  })

  it('include setup where a folder is not a project yet', () => {
    expect(NOT_A_PROJECT).toMatch(/\/drillmaster:setup/)
    expect(NOT_A_PROJECT_TO_VIEW).toMatch(/\/drillmaster:setup/)
  })
})
