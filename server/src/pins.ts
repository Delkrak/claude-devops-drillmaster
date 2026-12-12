import { compareVersions, SEMVER } from './core/workflow.js'
import { VERSION } from './version.js'

/** What Owner types to move a project's pin to the plugin's version. */
export const UPGRADE_SKILL = '/devops-drillmaster:upgrade'

const majorOf = (version: string) => version.split('.')[0]

export type PinStanding = 'current' | 'behind' | 'newer' | 'other major'

/** Where a pin stands against this build's version. */
export function pinStanding(pinnedVersion: string): PinStanding {
  const order = compareVersions(pinnedVersion, VERSION)
  if (order === 0) return 'current'
  if (order > 0) return 'newer'
  return majorOf(pinnedVersion) === majorOf(VERSION) ? 'behind' : 'other major'
}

/** What Owner and Agent are told at session start when the project's pin is not this build's version. */
export function pinNotice(pinnedVersion: string) {
  if (pinStanding(pinnedVersion) !== 'behind') return `Drillmaster writes nothing to the Drillmaster repository: ${heldBecause(pinnedVersion)}.`
  return [
    `Drillmaster ${VERSION} serves this project, which is pinned to Drillmaster ${pinnedVersion}. Until the pin moves, Drillmaster keeps its events on this machine and writes nothing to the Drillmaster repository, and workflow changes wait.`,
    `To move it: first update the plugin in every worktree and on every machine that works on this project, and close sessions still on an older plugin (Drillmaster README, "Upgrading"). Then Owner types ${UPGRADE_SKILL}.`,
  ].join(' ')
}

/** Why a server of this build holds its writes to the Drillmaster repository under this pin. */
export function heldBecause(pinnedVersion: string) {
  const standing = pinStanding(pinnedVersion)
  if (standing === 'current') return undefined
  if (standing === 'newer') return `the project is pinned to Drillmaster ${pinnedVersion}, newer than this ${VERSION}: update the plugin as the Drillmaster README says ("Upgrading")`
  return `the project is pinned to Drillmaster ${pinnedVersion}, and this server is ${VERSION}: Owner moves the pin by typing ${UPGRADE_SKILL}`
}

/** A pin moves only forwards: never to a version older than the one pinned. */
export function refusesPinMove(from: string | undefined, to: string) {
  if (from && SEMVER.test(from) && compareVersions(to, from) < 0) return `The project is pinned to Drillmaster ${from}; a pin never moves back, so not to ${to}.`
  return undefined
}

/**
 * Whether Owner's words are the upgrade command, as Claude Code passes a typed skill command on:
 * the command first, maybe words after it. Only the plugin's own name: a bare /upgrade is Claude
 * Code's own command, about Owner's plan.
 */
export const isUpgradeCommand = (words: string) => /^\/devops-drillmaster:upgrade(\s|$)/.test(words.trim())
