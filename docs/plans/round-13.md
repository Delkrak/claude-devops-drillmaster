# Round 13: upgrading a project to a newer Drillmaster in one go (issue #7)

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟧 not built, new or
changed since the version Owner last saw; 🟩 built.

Round 12 is #22 (the repository layout), planned in another session; this is the next free number.

## Context

Two things have a version, and an upgrade has to move both:

1. **The plugin**: what Claude Code loads in a session (the MCP server, the hooks, the skills).
   Claude Code keeps one install entry per scope and folder; `claude plugin ...` moves it.
2. **The pin**: `<folder>/drillmaster.json` in the project's Drillmaster repository, the
   Drillmaster version the project's server runs on. `drillmaster upgrade` moves it.

A plugin build runs the project's server itself only for a pin of its own minor version (0.9.x
for 0.9.0). For any other pin it runs `npx claude-devops-drillmaster@<pin>`, and nothing is on
npm. So Keeper (pin 0.4.0) can't start on plugin 0.9.0, and nothing tells Owner to move the pin.

Reproduced in a scratch home with the real 0.4.0 build (`git archive 3828312`) and today's 0.9.0
bundle:

- **A. The old server keeps serving.** With 0.4.0's server running, 0.9.0 uses it, silently.
  0.4.0's "a server left by an earlier plugin is replaced" only ever covered a patch upgrade.
- **B. A dead server blocks for 3 minutes.** With that server killed (its `daemon.json` left), 0.9.0
  waits the full 180 s for an `npx` start that failed within seconds, then names
  `drillmaster upgrade`, which a plugin install doesn't put on PATH. In the MCP server that wait is
  "listing their tools failed"; in the session-start hook (60 s limit) it fails silently.
  The stale `daemon.json` is not the cause: a dead one is already taken over. The pin is the cause.
- **C. The wrong install entry** (`claude plugin update` updated the `drillmaster-upgrade`
  worktree's entry, not `C:\repo\Keeper`'s) is Claude Code's. Owner's registry today still holds
  both entries. `uninstall` + `install --scope project` from the project root is what worked.

## Decisions (Owner's answers)

- 🟧 **Owner is prompted, then runs one skill.** When the project's pin or this session's plugin is
  behind, session start tells Owner (shown to Owner, and to Agent) and names
  `/devops-drillmaster:upgrade`. Nothing moves the pin without that skill being run.
- 🟧 **`/devops-drillmaster:upgrade` moves both, plugin first, then the pin.** It updates the
  marketplace, reinstalls this project's plugin entry from the project root (uninstall + install
  at the entry's scope, the sequence that worked), moves the pin to the new build with the new
  build's own `upgrade`, which stops the old server, and says when a restart is needed. It works
  from the desktop app: Agent runs the commands in Bash.
- 🟧 **Session start checks Claude Code's plugin registry**, read only: this project's entry, other
  entries of the plugin under the same project (worktrees), and the marketplace's version, and
  says when this session's plugin is older than the marketplace's.
- 🟧 **Until the skill runs**, a running old server keeps serving (decided by its pin). When none
  runs, starting fails within seconds, not minutes, and says to run the skill. The MCP server still
  lists its tools then, so the upgrade can run.
- 🟧 **A pin is never moved backwards**, and a pin of a newer version than the plugin (another
  machine upgraded) asks for a plugin update, not a pin change.
- 🟧 **Version 0.10.0** (a new tool and skill). If round 12 lands first with 0.10.0, this moves on.

## Build steps (one commit each; `npm run typecheck` and `npm test` green in `server/`)

### 0. 🟧 Plan
- 🟧 `docs/plans/round-13.md`, its row in `docs/plans/README.md`.

### 1. 🟧 Starting a server fails fast and says what to do (B)
- 🟧 Tests first, `test/unit/project-server.test.ts`: a start command that exits at once fails in
  seconds, naming `/devops-drillmaster:upgrade`; a `daemon.json` of a dead process at the current
  pin starts this build's server and takes the file over.
- 🟧 `server/src/projectServer.ts`: the spawned server's early exit ends the wait (after one more
  look for a server that another start announced); the messages name the skill and, for the CLI,
  `drillmaster upgrade`.

### 2. 🟧 What is behind: `upgradeStatus` (A, C)
- 🟧 Tests first, `test/unit/upgrade-status.test.ts`, with a scratch Claude config folder
  (`CLAUDE_CONFIG_DIR`): pin older than the plugin; pin newer; old server running; marketplace
  newer than the loaded plugin; this project's entry older than a worktree's (Keeper's case); a
  plugin not loaded from Claude Code's cache (dev, `--plugin-dir`) skips the registry; an
  unreadable registry says nothing rather than failing.
- 🟧 `server/src/upgrade.ts`: the facts (plugin loaded, marketplace version, install entries for
  the project root and its worktrees, pin, running server) and the steps, in order, with exact
  commands and paths: reinstall the entry from the root, then
  `node "<new build>/server/bundle/cli.js" upgrade --project "<root>"`, then restart; or only the
  pin move; or nothing.

### 3. 🟧 Session start tells Owner (A)
- 🟧 Tests first, `test/hooks/`: the session-start hook's output carries the notice (a
  `systemMessage` for Owner, the same in `additionalContext` for Agent) when the pin or the plugin
  is behind, also when the server couldn't start; none when all is current.
- 🟧 `scripts/hook.mjs`: adds the notice from `upgradeStatus`; a failed start says so instead of
  failing silently.

### 4. 🟧 The `drillmaster_upgrade` tool and `/devops-drillmaster:upgrade` skill
- 🟧 Tests first, `test/mcp/shim.test.ts`: `drillmaster_upgrade` is listed and answered by the shim
  itself, also when the project's server can't start (Keeper's case); `check` gives the steps;
  `pin` moves the pin to this build's version, stops the old server, and the next tool call starts
  this build's; tools are still listed when the server can't start.
- 🟧 `server/src/mcp/shim.ts`: the tool (`check` | `pin`), answered locally like `viewer_open`;
  `ListTools` falls back to the plugin's own tool list when the server can't start.
- 🟧 `skills/upgrade/SKILL.md`: `claude plugin marketplace update`, `check`, run its commands in
  order (each shown to Owner first), `check` again, tell Owner whether to restart.

### 5. 🟧 Docs, version, bundle
- 🟧 `README.md`: an "Upgrading" section with the steps that work, the first time from a plugin
  older than 0.10.0 (no skill yet: the exact CLI commands, which Agent can run from the desktop
  app), and with the skill from then on; the server section's replace and pin text corrected; the
  Skills table.
- 🟧 0.10.0 in `.claude-plugin/{marketplace,plugin}.json`, `server/package.json`,
  `server/package-lock.json`, `server/src/version.ts`.
- 🟧 `npm run bundle`.

## Verification

- 🟧 `npm run typecheck` and `npm test` in `server/` green; name any flaky test.
- 🟧 The real upgrade, scripted in a scratch home: a project set up by the 0.4.0 build with its
  server running, then this PR's build; the notice, the skill's `check` steps and `pin`, and the
  0.10.0 server serving the 0.4.0 project's events. Then the same with a copy of Keeper's Drillmaster
  data in a scratch home (never Keeper or Owner's `~/.drillmaster`).
- 🟧 `/code-review` on the PR's diff; real findings fixed.
- 🟧 PR against `main` with `Closes #7`, and Owner's test guide: a sandbox on plugin 0.4.0, upgraded
  to this PR's build with the README's steps, from the desktop app.
- 🟧 Round 12 changes `drillmaster.json` (adds `"layout": 2`): whichever lands second merges main
  and keeps both.
