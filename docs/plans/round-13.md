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

## Decisions (Owner's answers, walked through one by one)

- 🟧 **The skill moves only the pin.** `/devops-drillmaster:upgrade` moves the pin in the project's
  Drillmaster repository to the version of the plugin this session runs. That stops the old
  server and starts this build's; no restart. It runs no `claude plugin` command: updating the
  plugin itself is the README's job (marketplace update, uninstall + install, restart).
- 🟧 **A plugin build serves every pin of its own major version that is behind it.** Plugin 0.10.0
  runs Keeper's 0.4.0 pin itself, and replaces a running 0.4.0 server with its own (A). Today only
  a pin of the same minor is served, which is why Keeper's server stayed 0.3.1, then 0.4.0.
- 🟧 **Only a different major is refused.** When the pin's major differs from the plugin's (or the pin
  is newer than the plugin: another machine upgraded), no old server is used and nothing waits on
  npx: every Drillmaster tool answers within seconds with what to do (`/devops-drillmaster:upgrade`
  for an older pin, the README's plugin update for a newer one). The tools stay listed, so the
  skill can run (B).
- 🟧 **Session start says so.** When the pin is behind the plugin (served anyway, or refused), Owner
  is told once, with `/devops-drillmaster:upgrade`: a `systemMessage` for Owner, the same in
  `additionalContext` for Agent. A server that couldn't start is said, not swallowed.
- 🟧 **The pin moves only on Owner's own words.** The skill calls a new MCP tool,
  `drillmaster_upgrade`, answered by the plugin's own MCP server (like `viewer_open`, so it works
  whatever the pin). It moves the pin only when Owner's own message in this session asked for the
  upgrade, checked the way round 9 checks a decision; otherwise it reports and says to ask Owner.
  A pin is never moved backwards.
- 🟧 **No network.** Session start does not look for newer releases; Claude Code's marketplace and
  the README's update commands are where a new plugin comes from.
- 🟧 **Version 0.10.0**, or the next free minor if round 12 (PR #28) takes it first.

## Keeper's upgrade, as Owner will do it

1. In a terminal (or asking Agent in a Keeper session), from `C:\repo\Keeper`: `claude plugin
   marketplace update claude-devops-drillmaster`, `claude plugin uninstall
   devops-drillmaster@claude-devops-drillmaster --scope project`, `claude plugin install
   devops-drillmaster@claude-devops-drillmaster --scope project`; the same uninstall + install in
   each worktree that has its own install (`drillmaster-upgrade` today). Restart.
2. The new session runs 0.10.0 on the 0.4.0 pin, replaces the 0.4.0 server, and says the pin is
   behind: run `/devops-drillmaster:upgrade`.
3. Owner types it; the pin moves to 0.10.0.

## Build steps (one commit each; `npm run typecheck` and `npm test` green in `server/`)

### 0. 🟧 Plan
- 🟧 `docs/plans/round-13.md`, its row in `docs/plans/README.md`; revised after an independent review
  and Owner's walk-through.

### 1. 🟧 Which pins this build serves, and failing fast (A, B)
- 🟧 Tests first, `test/unit/project-server.test.ts`: this build serves a pin of its major that is
  behind (0.4.0 on 0.10.0) and replaces a running server of it; a pin of another major or a newer
  pin is refused within seconds, naming what to do, with no npx start; a `daemon.json` of a dead
  process starts this build's server and takes the file over.
- 🟧 `server/src/projectServer.ts`: `ownBuildServes` becomes same major and not newer; a refused pin
  throws at once; the spawned server's early exit ends the wait (after one more look for one that
  another start announced). The npx path goes, since nothing is published; the messages name the
  skill or the README's plugin update.

### 2. 🟧 Session start tells Owner
- 🟧 Tests first, `test/hooks/`: the notice when the pin is behind (served) and when it is refused;
  none when the pin is this version.
- 🟧 `scripts/hook.mjs`, and what it calls in `server/src/`: the notice, and a refused or failed
  start said instead of failing silently.

### 3. 🟧 `drillmaster_upgrade` and `/devops-drillmaster:upgrade`
- 🟧 Tests first, `test/mcp/shim.test.ts`: the tool is listed and answered by the shim, also when the
  pin is refused; it moves the pin to this version on Owner's words, stops the old server, and the
  next tool call is served by this build; without Owner's words it moves nothing; never
  backwards; the plugin's tools are listed when the server can't start.
- 🟧 `server/src/mcp/shim.ts`: the tool; `ListTools` falls back to the plugin's own tool list.
  `upgradeProject` refuses a version older than the pin.
- 🟧 `skills/upgrade/SKILL.md`: call the tool, tell Owner what moved.

### 4. 🟧 Docs, version, bundle
- 🟧 `README.md`: an "Upgrading" section (the plugin commands, the worktree installs, the skill);
  the server section's pin and replace text; the Skills table; the CLI help.
- 🟧 0.10.0 (or the next free minor) in `.claude-plugin/{marketplace,plugin}.json`,
  `server/package.json`, `server/package-lock.json`, `server/src/version.ts`; `npm run bundle`.

## Verification

- 🟥 `npm run typecheck` and `npm test` in `server/` green; name any flaky test.
- 🟧 The real upgrade, scripted in a scratch home: a project set up by the 0.4.0 build with its
  server running, then this PR's build serving it, the notice, and the skill's pin move. Then the
  same with a copy of Keeper's Drillmaster data in a scratch home (never Keeper or Owner's
  `~/.drillmaster`), on main with round 12 merged if it landed first. Events the old server had
  not published survive its stop.
- 🟥 `/code-review` on the PR's diff; real findings fixed.
- 🟧 PR against `main` with `Closes #7`, and Owner's test guide: a sandbox on plugin 0.4.0, upgraded
  with the README's steps and the skill, from the desktop app, also from a session in a worktree.
