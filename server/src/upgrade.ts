import { NOT_A_PROJECT, type ToolDefinition } from './app.js'
import { requestJson } from './client.js'
import { pinStanding, UPGRADE_SKILL } from './pins.js'
import { projectToServe, type ProjectToServe } from './projectLocator.js'
import { cannotServeReason, pinnedVersion } from './projectServer.js'
import { VERSION } from './version.js'

export const UPGRADE_TOOL: ToolDefinition = {
  name: 'drillmaster_upgrade',
  description: `Moves this project's Drillmaster pin (drillmaster.json in its Drillmaster repository) to this plugin's version, ${VERSION}: only when Owner's latest message is the command ${UPGRADE_SKILL}, as only Owner moves it. Says what moved, or what stands in the way. Call it only from the ${UPGRADE_SKILL} skill.`,
  inputSchema: { type: 'object', properties: {} },
}

interface PinMove {
  from: string | null
  to: string
  moved: boolean
  published: boolean
}

/**
 * The upgrade tool, answered by the plugin's own MCP server, so it answers whatever the pin: a pin
 * this build can't serve is said at once, without starting anything; a pin behind it is moved by
 * this build's server, which holds Owner's words.
 */
export async function upgradeInSession(projectDir: string, env: NodeJS.ProcessEnv, serverUrlOf: (project: ProjectToServe) => Promise<string>): Promise<{ text: string; isError?: boolean }> {
  const project = projectToServe(projectDir)
  if (!project) return { text: NOT_A_PROJECT, isError: true }
  let pin: string
  try {
    // From a fetch that worked: never "already pinned" from an old view (round 30, D5e).
    pin = await pinnedVersion(project.key, project.place, env, { strict: true })
  } catch (error) {
    return { text: `Drillmaster could not read the pin in ${project.place.url}: ${error instanceof Error ? error.message : String(error)}. Nothing moved.`, isError: true }
  }
  const cannotServe = cannotServeReason(pin)
  if (cannotServe) return { text: `Nothing moved. ${cannotServe}`, isError: true }
  if (pinStanding(pin) === 'current') return { text: `This project is already pinned to Drillmaster ${VERSION}, this plugin's version. Nothing to move.` }
  try {
    const move = await requestJson<PinMove>(await serverUrlOf(project), 'POST', '/projects/pin', { project: projectDir })
    const where = `${project.place.url} (${project.place.folder}/drillmaster.json)`
    if (!move.moved) return { text: `This project is already pinned to Drillmaster ${move.to} in ${where}. Nothing to move.` }
    return {
      text: [
        `Moved this project's pin from Drillmaster ${move.from ?? '(none)'} to ${move.to}, in ${where}. Drillmaster ${move.to} serves it; no restart is needed.`,
        move.published
          ? 'What Drillmaster kept on this machine while the pin was behind is now in the Drillmaster repository.'
          : 'What Drillmaster kept on this machine while the pin was behind could not be pushed yet; it tries again at the next stage end.',
        'Sessions and machines still on an older plugin can no longer serve this project: update the plugin there (Drillmaster README, "Upgrading").',
      ].join(' '),
    }
  } catch (error) {
    return { text: error instanceof Error ? error.message : String(error), isError: true }
  }
}
