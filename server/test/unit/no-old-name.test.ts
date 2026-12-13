import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { OLD_PLUGIN } from '../oldNames.js'

// No file the plugin ships names the plugin as it was before round 19 (issue #43), outside the
// places that keep it on purpose.

const REPOSITORY = path.resolve(import.meta.dirname, '../../..')
/** The files git would ship (tracked, or new and not ignored), as marketplace-install.test.ts lists them. */
const shipped = () =>
  execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: REPOSITORY })
    .toString()
    .split('\0')
    .filter((file) => file && existsSync(path.join(REPOSITORY, file)) && statSync(path.join(REPOSITORY, file)).isFile())

/** Allowed whole: history, the build of the scanned source, and traces recorded under the old name. */
const ALLOWED = [/^docs\/plans\//, /^server\/bundle\//, /^server\/test\/hooks\/fixtures\/recorded-[^/]*\.json$/, /^server\/test\/viewer\/fixtures\/reviewed-run\.json$/, /^server\/test\/oldNames\.ts$/]
/** Allowed once: the constant the warning about the old plugin is built from. */
const ONCE = { 'server/src/oldPlugin.ts': `OLD_PLUGIN_NAME = '${OLD_PLUGIN}'` }

/** The README with its migration section taken out: from "## Moving from ..." up to the next "## " line. */
function readmeOutsideMigration(text: string) {
  const lines = text.split(/\r?\n/)
  const start = lines.findIndex((line) => line === `## Moving from ${OLD_PLUGIN}`)
  if (start < 0) return text
  const end = lines.findIndex((line, index) => index > start && line.startsWith('## '))
  return [...lines.slice(0, start), ...(end < 0 ? [] : lines.slice(end))].join('\n')
}

describe(`the name ${OLD_PLUGIN}`, () => {
  it('is in no shipped file outside the allowed places', () => {
    const found = shipped().flatMap((file) => {
      if (ALLOWED.some((pattern) => pattern.test(file))) return []
      let text = readFileSync(path.join(REPOSITORY, file), 'latin1')
      if (file === 'README.md') text = readmeOutsideMigration(text)
      const once = ONCE[file as keyof typeof ONCE]
      if (once && text.split(once).length === 2) text = text.replace(once, '')
      return text
        .split(/\r?\n/)
        .flatMap((line, index) => (line.includes(OLD_PLUGIN) ? [`${file}:${index + 1}: ${line.trim()}`] : []))
    })
    expect(found).toEqual([])
  })

  it("is the README's migration section's own, which ends at the next section", () => {
    const readme = readFileSync(path.join(REPOSITORY, 'README.md'), 'utf8')
    expect(readme).toContain(`## Moving from ${OLD_PLUGIN}`)
    expect(readmeOutsideMigration(readme)).not.toContain(OLD_PLUGIN)
    expect(readmeOutsideMigration(readme)).toContain('## Upgrading')
  })
})
