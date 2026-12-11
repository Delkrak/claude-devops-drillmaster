# Round 11: a slash command that opens this project's viewer (issue #18)

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟧 not built, new or
changed since the version Owner last saw; 🟩 built.

Round 10 is #11 and #12, planned in another session; this is the next free number.

## Context

Owner's words: "a skill that /drillmaster-url or /drillmaster-open (so i don't have to hunt for
it)". Each project's server serves the viewer on a port that changes from run to run, and only
`drillmaster open` finds it. In the Claude desktop app's Code tab Owner has no CLI, so Owner hunts
for the address in `daemon.json`.

## Decisions (Owner's answers)

- 🟥 **One command, `/devops-drillmaster:open`.** It opens the viewer in the default browser and
  shows its address as a link in chat.
- 🟥 **Server not running:** it starts the project's server (pinned version, as the tools do), says
  it started it, then opens.
- 🟥 **Not a Drillmaster project:** it says so and that `/devops-drillmaster:setup` makes it one.
  Nothing opens.
- 🟥 **How:** the skill calls a new MCP tool, `viewer_open`, that the plugin's own MCP shim answers
  itself (not the project's server). So it works whatever version a project pins, from the Code tab
  and the CLI, in the work folder or any worktree of it (the committed `.drillmaster` names the
  project). No Bash permission is needed.
- 🟥 `DRILLMASTER_BROWSER=none` gives the link without opening a browser (tests, remote machines).
- 🟥 **Version 0.8.0** (a new tool and skill). If round 10 lands first with 0.8.0, this moves on.

## Build steps (one commit each; `npm run typecheck` and `npm test` green in `server/`)

### 0. 🟩 Plan
- 🟩 `docs/plans/round-11.md`, its row in `docs/plans/README.md`.

### 1. 🟩 The `viewer_open` tool in the MCP shim
- 🟩 `server/src/viewer.ts`: `openViewer(projectDir, env)` returns the text for Agent: not a
  project; or found / started the server, the address `http://127.0.0.1:<port>/`, and whether the
  browser was opened. `openInBrowser` moves here from `cli.ts`, which uses it too.
- 🟩 `server/src/mcp/shim.ts`: lists `viewer_open` with the other tools (also in a folder that is no
  project yet) and answers it locally.
- 🟩 Tests: `test/mcp/shim.test.ts`: not a project says so and opens nothing; in a project it gives
  the address of the running server, which serves the viewer; after the server stopped it starts
  it and says so.

### 2. 🟩 The `open` skill, docs, version, bundle
- 🟩 `skills/open/SKILL.md`: call `viewer_open`, show the address as a link, relay what it said.
- 🟩 `README.md`: the Skills table, "The viewer", the CLI section.
- 🟩 0.8.0 in `.claude-plugin/{marketplace,plugin}.json`, `server/package.json`,
  `server/package-lock.json`, `server/src/version.ts`; the pin test moves on.
- 🟩 `npm run bundle`.

## Verification

- 🟩 `npm run typecheck` and `npm test` in `server/` green; name any flaky test (none seen).
- 🟩 `/code-review` on the PR's diff; real findings fixed: a server restarted at the pinned version is said so, and `drillmaster open` keeps its `drillmaster init` hint.
- 🟩 PR against `main` with `Closes #18`: Delkrak/claude-devops-drillmaster#19, CI green; Owner's
  test guide: install from the branch, type `/devops-drillmaster:open` in a project, in a
  worktree, after stopping the server, and in a folder that is no project.
- 🟩 Tested by Owner in a sandbox on this build: "works".
