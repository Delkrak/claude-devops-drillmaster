import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { VERSION } from '../../src/version.js'

// The plugin's names and version, the same in every file that states them (round 19, issue #43).

const REPOSITORY = path.resolve(import.meta.dirname, '../../..')
const json = (file: string) => JSON.parse(readFileSync(path.join(REPOSITORY, file), 'utf8'))
const plugin = json('.claude-plugin/plugin.json')
const marketplace = json('.claude-plugin/marketplace.json')
const pkg = json('server/package.json')
const lock = json('server/package-lock.json')
const readme = readFileSync(path.join(REPOSITORY, 'README.md'), 'utf8')

describe("the plugin's manifests", () => {
  it('name the plugin drillmaster, in the marketplace claude-drillmaster', () => {
    expect(plugin.name).toBe('drillmaster')
    expect(marketplace.name).toBe('claude-drillmaster')
    expect(marketplace.plugins.map((entry: { name: string }) => entry.name)).toEqual(['drillmaster'])
    expect(Object.keys(plugin.mcpServers)).toEqual(['drillmaster'])
  })

  it('name the npm package drillmaster, in its lock too', () => {
    expect(pkg.name).toBe('drillmaster')
    expect(lock.name).toBe('drillmaster')
    expect(lock.packages[''].name).toBe('drillmaster')
  })

  it("state the server's version everywhere", () => {
    expect([plugin.version, marketplace.plugins[0].version, pkg.version, lock.version, lock.packages[''].version]).toEqual([VERSION, VERSION, VERSION, VERSION, VERSION])
  })

  it("are what the README's Install adds and installs", () => {
    const install = readme.split(/^## /m).find((section) => section.startsWith('Install'))!
    expect(install).toContain('/plugin marketplace add Delkrak/claude-drillmaster')
    expect(install).toContain('/plugin install drillmaster@claude-drillmaster')
    expect(readme.split(/\r?\n/)[0]).toBe('# claude-drillmaster')
  })
})
