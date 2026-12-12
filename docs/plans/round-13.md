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
- 🟧 **A build serving a pin behind it writes nothing to the Drillmaster repository.** The pin says
  which build may write there; older builds can't read what a newer one writes (round 12's
  layout 2, new event kinds). So while behind, this build serves and records locally, reads the
  repository, but publishes no events, moves no layout and pushes no workflow: a workflow change
  (retrospective, stage) answers "run `/devops-drillmaster:upgrade` first"; a publish moment while
  behind is skipped quietly, not reported as a repository failure. The move itself publishes what
  was held, right after the pin (a sync only imports; a publish sends the whole local log). The
  server knows its pin from its start (read then, the last fetched one offline) and reads it again
  at each sync: a pin moved past this build by another machine holds writes too, and says to
  update the plugin. A repository never fetched counts as behind; fetched with no pin file counts
  as current, as today.
- 🟧 **Old sessions and machines.** A session still on an older plugin (an unreinstalled worktree,
  another machine) may stop this build's server and start its own, and once the pin moves it can't
  start at all. Builds already released can't be changed, so the notice and the README say: update
  the plugin everywhere (every worktree, every machine) and close older sessions before running the
  skill.
- 🟧 **Only a different major is refused.** When the pin's major differs from the plugin's (or the pin
  is newer than the plugin: another machine upgraded), no old server is used and nothing waits on
  npx: every Drillmaster tool answers within seconds with what to do (`/devops-drillmaster:upgrade`
  for an older pin, the README's plugin update for a newer one). The tools stay listed, so the
  skill can run (B).
- 🟧 **Session start says so.** When the pin is behind the plugin (served anyway, or refused), Owner
  is told once, with `/devops-drillmaster:upgrade`: a `systemMessage` for Owner, the same in
  `additionalContext` for Agent. A server that couldn't start is said, not swallowed.
- 🟧 **The pin moves only on Owner's own words, checked where they are.** Owner's prompts reach the
  project's server (the `UserPromptSubmit` work traces), so the check runs there, and it is
  deterministic, not an LLM judgement: Owner's latest prompt for this work folder is the
  `/devops-drillmaster:upgrade` command (the form the hook carries for a typed skill command is
  confirmed in a sandbox first). The skill calls a new MCP tool, `drillmaster_upgrade`; the shim
  answers its report part itself (works whatever the pin) and asks this build's server, which
  serves any pin behind it, for the move. The server moves the pin in its repository chain without
  stopping itself, then serves on with the pin current (`drillmaster upgrade` on the CLI still
  stops the server first). Otherwise nothing moves, and it says to type the command (again, if the
  hook's post was lost). A pin is never moved backwards. A pin of another major can't be moved by the skill (no
  build of this major serves it, so nothing has Owner's words); the message says so (moot on 0.x).
- 🟧 **No network.** Session start does not look for newer releases; Claude Code's marketplace and
  the README's update commands are where a new plugin comes from.
- 🟧 **Version 0.11.0**: round 12 (PR #28) takes 0.10.0. If PR #28 is merged first, this merges main
  and builds on it: "never backwards" joins its `pushPin` refusal of pins older than layout 2,
  rather than a second check.

## Keeper's upgrade, as Owner will do it

1. In a terminal (or asking Agent in a Keeper session), from `C:\repo\Keeper`: `claude plugin
   marketplace update claude-devops-drillmaster`, `claude plugin uninstall
   devops-drillmaster@claude-devops-drillmaster --scope project`, `claude plugin install
   devops-drillmaster@claude-devops-drillmaster --scope project`; the same uninstall + install in
   each worktree that has its own install (`drillmaster-upgrade` today). Close older sessions.
   Restart.
2. The new session runs 0.11.0 on the 0.4.0 pin (local only, nothing written to the repository),
   replaces the 0.4.0 server, and says the pin is behind: run `/devops-drillmaster:upgrade`.
3. Owner types it; the pin moves to 0.11.0, and the held events are published.

## Build steps (one commit each; `npm run typecheck` and `npm test` green in `server/`)

### 0. 🟧 Plan
- 🟧 `docs/plans/round-13.md`, its row in `docs/plans/README.md`; revised after Owner's walk-through
  and four rounds of independent review (last verdict: happy).

### 1. 🟩 Which pins this build serves, and failing fast (A, B)
- 🟩 Tests first, `test/unit/project-server.test.ts`: this build serves a pin of its major that is
  behind (0.4.0 on 0.10.0) and replaces a running server of it; a pin of another major or a newer
  pin is refused within seconds, naming what to do, with no npx start; a `daemon.json` of a dead
  process starts this build's server and takes the file over.
- 🟩 `server/src/projectServer.ts`: `ownBuildServes` becomes same major and not newer; a refused pin
  throws at once; the spawned server's early exit ends the wait (after one more look for one that
  another start announced). The npx path goes, since nothing is published; the messages name the
  skill or the README's plugin update.

### 2. 🟩 No repository writes while the pin is behind
- 🟩 Tests first, `test/api/drillmaster-repository.test.ts`: a server whose pin is behind its build
  records events and reads the repository, but pushes no events and no workflow (a workflow change
  says to run the skill first; a publish moment is skipped without a repository problem); a
  server started with no clone counts as behind, one whose repository has no pin file as
  current; a pin moved past this build while it runs holds writes at the next sync; a new
  project's setup is never held.
- 🟩 `server/src/app.ts`: the server reads its pin at start, and `publish` and `pushWorkflow` wait
  while it is behind. With round 12 merged, the layout move waits too.

### 3. 🟩 Session start tells Owner
- 🟩 Tests first, `test/hooks/`: the notice when the pin is behind (served, with "update every
  worktree and machine, close older sessions, then run the skill") and when it is refused; none
  when the pin is this version.
- 🟩 `scripts/hook.mjs`: a refused or failed start said instead of failing silently. The notice for a
  pin behind comes from the server's own session-start brief (it knows its pin; a first read gets
  1.5 s), so no session start waits on a git fetch of its own.

### 4. 🟩 `drillmaster_upgrade` and `/devops-drillmaster:upgrade`
- 🟩 First, in a sandbox: whether `UserPromptSubmit` fires for a typed plugin skill command, and
  what `prompt` it carries for `/devops-drillmaster:upgrade`; the check is written to that. It
  fires, and `prompt` is the text as typed (`/probe:upgrade`, `/probe:upgrade please`).
- 🟩 Tests first, `test/mcp/shim.test.ts` and `test/api/`: the tool is listed and reports from the
  shim, also when the pin is refused; when Owner's latest prompt for the work folder is the skill
  command, the server moves the pin to its version, publishes the held events at once, and keeps
  serving; with any other latest prompt, or none, nothing moves;
  never backwards; with a refused pin the report starts no server and answers at once; the
  fallback tool list (with `viewer_open` and `drillmaster_upgrade`) when the
  server can't start.
- 🟩 `server/src/mcp/shim.ts`: the tool, the fallback list. `server/src/app.ts` (or
  `daemon/http.ts`): the move (`movePin`, `POST /projects/pin`), with the Owner's-words check.
  Never backwards in `movePin` and `drillmaster upgrade` (`refusesPinMove`); with round 12 merged
  it joins `pushPin`'s refusal.
- 🟩 `skills/upgrade/SKILL.md`: call the tool, tell Owner what moved.

### 5. 🟩 Docs, version, bundle
- 🟩 `README.md`: an "Upgrading" section (the plugin commands, every worktree and machine first,
  close older sessions, then the skill);
  the server section's pin and replace text; the Skills table; the CLI help.
- 🟩 0.11.0 (or the next free minor) in `.claude-plugin/{marketplace,plugin}.json`,
  `server/package.json`, `server/package-lock.json`, `server/src/version.ts`; `npm run bundle`.

## Verification

- 🟩 `npm run typecheck` and `npm test` in `server/` green (423 passed, 4 skipped as before); no
  flaky test seen. On the build with round 12 merged: 452 passed, 4 skipped.
- 🟩 The real upgrade, scripted in a scratch home: a project set up by the 0.4.0 build with its
  server running, then this PR's build serving it, the notice, and the skill's pin move. Then the
  same with a copy of Keeper's Drillmaster data in a scratch home (never Keeper or Owner's
  `~/.drillmaster`), on main with round 12 merged if it landed first. Events the old server had
  not published survive its stop. Done: the real 0.4.0 build's server was replaced by 0.11.0 at
  session start, the notice shown, the pin moved by the typed command. On the copy of Keeper's
  data (65,371 events, workflow 20.1.0): session start 1.4 s, nothing written while behind, the
  move pushed the pin, the project events and a delivered work item that Keeper's own clone had
  not pushed yet. Again on the build with round 12 merged in, on a fresh copy: session start
  1.7 s, nothing written while behind (Keeper's repository stays in layout 1), and the move
  pushed the pin, then moved the repository to layout 2 with this machine's events.
- 🟩 `/code-review` on the branch's diff; fixed: two starters at once stop only the server they
  saw; the session-start pin read runs in the repository chain; only `/devops-drillmaster:upgrade`
  counts (a bare `/upgrade` is Claude Code's own); the notice reaches Owner before the project is
  imported. The README no longer claims `.claude/settings.json` stays as it was (checked in the
  test guide instead).
- 🟩 PR against `main` with `Closes #7` (Delkrak/claude-devops-drillmaster#29), and Owner's test guide: a sandbox on plugin 0.4.0, upgraded
  with the README's steps and the skill, from the desktop app, also from a session in a worktree.
- 🟩 Stacked on round 12 (PR #28), as Owner asked: its branch merged in. Its layout move happens only
  in `publish` and `pushWorkflow`, which wait while the pin is behind, so a repository in layout 1
  stays as it is until the pin moves (tested). "Never back" joins its `checkPin`, the one rule for
  every pin, after its layout check. Session start reads the pin afresh. Tests pin old versions by
  hand (`pinByHand`), as `pushPin` rightly refuses them.
