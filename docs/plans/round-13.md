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

- 🟥 **Owner is prompted, then runs one skill.** When the project's pin or this session's plugin is
  behind, session start tells Owner (shown to Owner, and to Agent) and names
  `/devops-drillmaster:upgrade`. Nothing moves the pin without that skill being run.
- 🟧 **`/devops-drillmaster:upgrade` moves both, plugin first, then the pin.** It updates the
  marketplace and reinstalls (uninstall + install at the entry's scope, the sequence that worked)
  every entry of `devops-drillmaster@claude-devops-drillmaster` that belongs to this project: the
  root's, the one this session loaded, and each of its worktrees' (Keeper has a stale
  `drillmaster-upgrade` one; a worktree session would otherwise load 0.4.0 again). Then it moves the
  pin with the new build's own `node "<installPath>/server/bundle/cli.js" upgrade`, which stops the
  old server, and asks for a restart. It works from the desktop app: Agent runs the commands in
  Bash, each shown to Owner first.
- 🟧 **Claude Code's own CLI, not its files.** The skill and the session-start check read
  `claude plugin list --json` (id, version, scope, projectPath, installPath; about 0.7 s), matched
  by the full id (`devops-drillmaster@claude-coach` is another plugin). Anything unexpected says
  nothing rather than failing.
- 🟧 **Which newer plugin exists** is only known once the marketplace is refreshed: Claude Code
  doesn't refresh a third-party marketplace by itself (Owner's clone is still at 0.4.0 while main is
  0.9.0). See the open question below.
- 🟥 **Until the skill runs**, a running old server keeps serving (decided by its pin). When none
  runs, starting fails within seconds, not minutes, and says to run the skill. The MCP server still
  lists its tools then (a running server's, or at once the plugin's own; it never waits on an npx
  start), so the upgrade can run.
- 🟧 **A pin is never moved backwards**: `drillmaster upgrade` refuses an older version (in
  `pushPin`, where round 12 puts its own refusal). A pin newer than the plugin (another machine
  upgraded) asks for a plugin update, not a pin change.
- 🟧 **The MCP tool only reads.** `drillmaster_upgrade` has no `pin` action, so no Agent can move
  the pin by a tool call; only the skill's CLI command does.
- 🟥 **Version 0.10.0** (a new tool and skill). Round 12 also claims 0.10.0: whichever lands second
  moves on.

## Open question for Owner

- 🟧 **Checking for a newer plugin at session start.** Either (a) session start fetches the
  marketplace's `marketplace.json` from GitHub (short timeout, at most once a day, cached in the
  Drillmaster home) and says when a newer Drillmaster exists; or (b) no network: only the pin, the
  installed entries and a refreshed marketplace are checked, and Owner runs the skill to find out.

## Build steps (one commit each; `npm run typecheck` and `npm test` green in `server/`)

### 0. 🟧 Plan
- 🟥 `docs/plans/round-13.md`, its row in `docs/plans/README.md`.
- 🟧 Revised after an independent review: worktree entries, the CLI instead of Claude Code's
  files, no `pin` action, never backwards, a simpler first upgrade.

### 1. 🟧 Starting a server fails fast and says what to do (B)
- 🟥 Tests first, `test/unit/project-server.test.ts`: a start command that exits at once fails in
  seconds, naming `/devops-drillmaster:upgrade`; a `daemon.json` of a dead process at the current
  pin starts this build's server and takes the file over.
- 🟧 `server/src/projectServer.ts`: the spawned server's early exit, whatever its code, ends the
  wait (after one more look for a server that another start announced); the messages name the skill
  and, for the CLI, `node "<this build>/server/bundle/cli.js" upgrade` (no `drillmaster` is on PATH
  for a plugin install).
- 🟧 `upgradeProject` refuses a version older than the pin; test.

### 2. 🟧 What is behind: `upgradeStatus` (A, C)
- 🟧 Tests first, `test/unit/upgrade-status.test.ts`, with a stand-in `claude plugin list --json`:
  pin older than the plugin; pin newer; old server running; this project's root, session and
  worktree entries at different versions (Keeper's case); a plugin not loaded from Claude Code's
  cache (dev, `--plugin-dir`) skips the entries; a failing or odd CLI says nothing.
- 🟧 `server/src/upgrade.ts`: the facts (plugin loaded, entries of this project, marketplace version
  when known, pin, running server) and the steps, in order: the plugin commands; then, once the new
  build is installed, its exact `upgrade` command from its `installPath`; then restart. Or only the
  pin move, or nothing.

### 3. 🟥 Session start tells Owner (A)
- 🟥 Tests first, `test/hooks/`: the session-start hook's output carries the notice (a
  `systemMessage` for Owner, the same in `additionalContext` for Agent) when the pin or the plugin
  is behind, also when the server couldn't start; none when all is current.
- 🟥 `scripts/hook.mjs`: adds the notice from `upgradeStatus`; a failed start says so instead of
  failing silently.

### 4. 🟧 The read-only `drillmaster_upgrade` tool and `/devops-drillmaster:upgrade` skill
- 🟧 Tests first, `test/mcp/shim.test.ts`: `drillmaster_upgrade` is listed and answered by the shim
  itself, also when the project's server can't start (Keeper's case), and gives the steps; tools
  (with `viewer_open` and `drillmaster_upgrade`) are listed when the server can't start.
- 🟧 `server/src/mcp/shim.ts`: the tool, answered locally like `viewer_open`; `ListTools` falls back
  at once to the plugin's own tool list when no server runs and the pin needs npx.
- 🟧 `skills/upgrade/SKILL.md`: `claude plugin marketplace update claude-devops-drillmaster`, call
  `drillmaster_upgrade`, run its plugin commands (each shown first), call it again for the new
  build's `upgrade` command and run that, then tell Owner to restart; call no other Drillmaster
  tool between the pin move and the restart.

### 5. 🟧 Docs, version, bundle
- 🟧 `README.md`: an "Upgrading" section. The first time, from a plugin older than 0.10.0 (no skill
  yet): only the plugin reinstall (exact commands for the root and each worktree entry, which Agent
  can run from the desktop app) and a restart; the 0.10.0 session then prompts for the skill, which
  moves the pin. From then on, the skill. The server section's replace and pin text corrected; the
  Skills table.
- 🟥 0.10.0 in `.claude-plugin/{marketplace,plugin}.json`, `server/package.json`,
  `server/package-lock.json`, `server/src/version.ts`.
- 🟥 `npm run bundle`.

## Verification

- 🟥 `npm run typecheck` and `npm test` in `server/` green; name any flaky test.
- 🟧 The real upgrade, scripted in a scratch home: a project set up by the 0.4.0 build with its
  server running, then this PR's build; the notice, the skill's steps, and the 0.10.0 server serving
  the 0.4.0 project's events. Then the same with a copy of Keeper's Drillmaster data in a scratch
  home (never Keeper or Owner's `~/.drillmaster`), on the merged build if round 12 landed first.
  Events the old server had not published survive its stop (`process.kill` is a hard stop on
  Windows).
- 🟧 Uninstall + install leaves the project's tracked `.claude/settings.json` unchanged (checked in
  a sandbox).
- 🟥 `/code-review` on the PR's diff; real findings fixed.
- 🟧 PR against `main` with `Closes #7`, and Owner's test guide: a sandbox on plugin 0.4.0, upgraded
  to this PR's build with the README's steps, from the desktop app, also from a session in a
  worktree (restart, then check which version loaded).
- 🟥 Round 12 changes `drillmaster.json` (adds `"layout": 2`): whichever lands second merges main
  and keeps both.
