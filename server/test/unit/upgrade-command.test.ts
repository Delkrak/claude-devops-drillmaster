import { describe, expect, it } from 'vitest'
import { isUpgradeCommand, pinNotice, UPGRADE_SKILL } from '../../src/pins.js'
import { OLD_UPGRADE_COMMAND } from '../oldNames.js'

describe('the upgrade command', () => {
  it('is /drillmaster:upgrade', () => {
    expect(UPGRADE_SKILL).toBe('/drillmaster:upgrade')
  })

  it('is recognised by the plugin name drillmaster only, first in the message', () => {
    expect(isUpgradeCommand('/drillmaster:upgrade')).toBe(true)
    expect(isUpgradeCommand('  /drillmaster:upgrade please ')).toBe(true)
    expect(isUpgradeCommand(OLD_UPGRADE_COMMAND)).toBe(false)
    expect(isUpgradeCommand('/upgrade')).toBe(false)
    expect(isUpgradeCommand('/drillmaster:upgrader')).toBe(false)
    expect(isUpgradeCommand('say /drillmaster:upgrade')).toBe(false)
  })

  it('is what the notice of a pin behind tells Owner to type', () => {
    expect(pinNotice('0.14.0')).toMatch(/pinned to Drillmaster 0\.14\.0.*Owner types \/drillmaster:upgrade\./s)
  })
})
