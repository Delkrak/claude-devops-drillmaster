/**
 * The plugin's names before round 19 (issue #43), in one place: the scan test allows them here and
 * nowhere else in the tests. Old traces, the refused old command and the warning use them.
 */
export const OLD_PLUGIN = 'devops-drillmaster'
export const OLD_MARKETPLACE = `claude-${OLD_PLUGIN}`
export const OLD_PLUGIN_ID = `${OLD_PLUGIN}@${OLD_MARKETPLACE}`
export const OLD_TOOL_PREFIX = `mcp__plugin_${OLD_PLUGIN}_drillmaster__`
export const OLD_UPGRADE_COMMAND = `/${OLD_PLUGIN}:upgrade`
