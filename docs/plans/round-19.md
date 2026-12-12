# Round 19: the repository is claude-drillmaster, the plugin is drillmaster (issue #43)

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟧 not built, new or
changed since the version Owner last saw; 🟩 built.

## Context

Owner: "i would also like to change the repo name to claude-drillmaster and the plugin to
drillmaster"

Today the repository is `Delkrak/claude-devops-drillmaster`, which is also the marketplace's name
(`.claude-plugin/marketplace.json`). The plugin is `devops-drillmaster` (`plugin.json`,
`marketplace.json`). Owner types its commands as `/devops-drillmaster:<skill>`; it is installed
as `devops-drillmaster@claude-devops-drillmaster`. Its MCP server is `drillmaster`, so Agent sees
its tools as `mcp__plugin_devops-drillmaster_drillmaster__<tool>`.

On this machine, `claude plugin list --json` shows Keeper's installs: project scope, in
`C:\repo\Keeper` and its worktree `drillmaster-upgrade`, both at 0.14.0. Four older Keeper
worktrees still hold `devops-drillmaster@claude-coach` 0.4.1, from the marketplace's name before
this one: what a marketplace rename leaves behind when nothing cleans it up.

Round 17 (issue #39, branch `claude/issue-key-only-112464`, to be 0.15.0) renames every work tool
to `work_item_*` and touches most of the same texts and tests. This round is built on top of it,
as a stacked PR. Round 18 (#41) is paused.

A review agent read the first draft against the issue, main, round 17's branch and Claude Code's
plugin docs; its findings that held are folded in below.

## What changes for Owner

- 🟧 Owner types `/drillmaster:setup`, `/drillmaster:work`, `/drillmaster:upgrade`, and so on.
  Every hint Drillmaster gives names the new commands.
- 🟧 Agent sees the tools as `mcp__plugin_drillmaster_drillmaster__<tool>`.
- 🟧 Once per project (Keeper first) and machine, Owner moves the installs across as the README's
  new section "Moving from devops-drillmaster" says, then types `/drillmaster:upgrade`.
- 🟧 Work traces, measures, friction and item pages of work done before the rename read exactly as
  before.

## Decisions

### Names

- 🟧 **Plugin `drillmaster`** in `plugin.json` and in the marketplace's plugin entry.
- 🟧 **The MCP server stays `drillmaster`.** The tool prefix becomes
  `mcp__plugin_drillmaster_drillmaster__`.
- 🟧 **The marketplace: one of two ways (question 1).** Claude Code documents a `renames` map in
  `marketplace.json` (`"renames": {"devops-drillmaster": "drillmaster"}`): users who have the old
  plugin enabled get it loaded under the new name, and Claude Code rewrites the old key to the new
  one in `enabledPlugins` in user, project and local settings. It renames plugins within one
  marketplace only; there is no documented way to rename a marketplace.
  - **(a) Recommended: the marketplace keeps its name `claude-devops-drillmaster` and gets the
    `renames` map.** The install id is `drillmaster@claude-devops-drillmaster`. The move is
    `claude plugin marketplace update` and a new session; settings are rewritten by Claude Code,
    in every folder and on every machine. The old and new plugin can't both be enabled, since the
    old key is rewritten. The cost: "devops" stays in the install id, for good.
  - **(b) The marketplace becomes `claude-drillmaster`.** The install id is
    `drillmaster@claude-drillmaster`, clean. The move is by hand: uninstall the old plugin in
    every folder, remove the old marketplace, add the new one, install again, commit the settings.
    The old registration can't update after the merge (its marketplace has no `devops-drillmaster`
    any more), so the move must happen before the next upgrade; and the two plugins can be enabled
    side by side by mistake (below).
  - The rest of this plan holds for both; where they differ it says (a) or (b).
- 🟧 **The npm package in `server/package.json` (and its lock) becomes `claude-drillmaster`**, and
  its description names the `drillmaster` plugin. It was never published (round 1, phase 7).
  (Question 2.)
- 🟧 **The README's title is `claude-drillmaster`**; its lines use the new plugin name, the new
  repository `Delkrak/claude-drillmaster`, and the marketplace name of (a) or (b).

### Commands in Drillmaster's texts

- 🟧 Every text that names a command names the new one: `NOT_A_PROJECT` and the retrospective hint
  (`app.ts`), the CLI's help and its "not a project" error (`cli.ts`), the viewer's "not a
  project" text (`viewer.ts`), the session-start lines and the retrospective hint
  (`core/hooks.ts`), `UPGRADE_SKILL` (`pins.ts`, which feeds `app.ts`, `upgrade.ts`,
  `projectServer.ts` and the pin notices), and the skills (`open`, `setup`, `upgrade`, `work`).
- 🟧 **Which files change is found, not listed by hand:** every file `git grep -l
  devops-drillmaster` lists on round 17's branch (as it stands at build time), outside the
  allow-list below. On round 17's branch today that includes the tests `pin-hold`, `shim`,
  `session-notice`, `session`, `worktrees`, `hooks`, `owner-inputs`, `retro`, `measures`,
  `phases`, `tool-capture`, `plugin`, `marketplace-install`, `sim/run.ts`, `record.md`, and
  round 17's `issue-key.test.ts` (which uses `Delkrak/claude-devops-drillmaster#39` as a sample
  key and moves to the new repository name).
- 🟧 **A test keeps the old name out.** It scans every file git ships (listed as
  `marketplace-install.test.ts` lists them) for `devops-drillmaster`. Allowed:
  - `docs/plans/**` (history, and plans that discuss the rename);
  - `server/bundle/**` (built from `src`, which is scanned);
  - the recorded hook fixtures and `server/test/viewer/fixtures/reviewed-run.json`;
  - one source constant of the old names (the old prefix, and with (b) the old install id) and one
    test helper `server/test/oldNames.ts` that every test needing the old strings imports (the
    refused `/devops-drillmaster:upgrade`, the old-prefix readers, the warning);
  - the README between the headings `## Moving from devops-drillmaster` and the next `## `;
  - with (a), the marketplace's name and its `renames` key in `marketplace.json`, and the README's
    install lines that name the marketplace.
  Anything else that names the old plugin fails the suite.

### The upgrade command and the pin

- 🟧 **`isUpgradeCommand` recognises only `/drillmaster:upgrade`.** The server that moves the pin is
  always the one the session runs, so after the move it is a `drillmaster` server reading the new
  command. The old command can't reach it: with the old plugin gone, `/devops-drillmaster:upgrade`
  is no command; while it is still enabled, it runs the old plugin's own skill and server. A bare
  `/upgrade` stays refused. (Question 3.)
- 🟧 **Moving the pin across the rename needs nothing new.** The pin (`drillmaster.json` in the
  Drillmaster repository) is data. Keeper is pinned to 0.14.0 today (its installs are 0.14.0);
  if Owner merges round 17 and this round before moving it, the new 0.16.0 plugin finds a 0.14.0
  pin "behind": session start says Drillmaster writes nothing to the repository until the pin
  moves, and to type `/drillmaster:upgrade`. Owner types it, and the pin moves to 0.16.0 in one
  step, skipping 0.15.0; round 17's own rule ("Owner upgrades every machine first") is part of
  the same move. A session still on an older plugin then sees a newer pin and says to update the
  plugin as the README's "Upgrading" says, which opens with a line pointing to the migration
  section.
- 🟧 **The version is 0.16.0**, a minor bump above round 17's 0.15.0, in `server/src/version.ts`
  (what pins, the shim and the hooks compare), `plugin.json`, `marketplace.json`,
  `server/package.json` and its lock. It stays major 0, so the new plugin serves every pin the old
  one could (`ownBuildServes`, `projectServer.ts:27`). A major bump would refuse Keeper's pin.

### Both plugins at once

- 🟧 **Both enabled in one folder is the real hazard.** Each plugin's hooks fire, so every trace is
  recorded twice, and at session start each replaces a project server of another version
  (`scripts/hook.mjs:49`, `findOrStartProjectServer` in `projectServer.ts:71-77`), so the two
  servers replace each other. With (a) Claude Code's key rewrite prevents it. With (b) the
  migration uninstalls the old plugin before installing the new one, everywhere.
- 🟧 **With (b), the new plugin warns at session start while the old one is enabled.** In
  `scripts/hook.mjs` at `SessionStart`, which runs with the session's own environment (not the
  shared project server, whose environment is whichever session started it): it reads
  `enabledPlugins` in the project's `.claude/settings.json` and `.claude/settings.local.json`, and
  in the user's `settings.json` under `CLAUDE_CONFIG_DIR` or `~/.claude`. When the old id is
  `true` in any, Owner and Agent are told (through `withNotice`, as the pin notice is): which file,
  that two plugins means two sets of skills and tools and every trace twice, and the README
  section. It changes no file and stops nothing. The check is a function in a bundled module that
  `hook.mjs` loads (as it loads `projectLocator.js`), so it is unit-tested in TypeScript. With (a)
  there is no warning. (Question 4.)

### The one-time migration (README)

- 🟧 **A new README section, "Moving from devops-drillmaster"**, after "Upgrading". "Upgrading"
  opens with one line: still on `devops-drillmaster`? Move first, with that section.
- 🟧 **Its steps, with (a):** close every session of the project; on each machine,
  `claude plugin marketplace update claude-devops-drillmaster`, then in every folder with an
  install the usual uninstall and install of `drillmaster@claude-devops-drillmaster` at the scope
  `claude plugin list --json` shows (the rename itself may already have done it; the rehearsal
  says); read the diff of `.claude/settings.json` (`drillmaster@claude-devops-drillmaster: true`,
  the old key gone) and commit it; start a session; Owner types `/drillmaster:upgrade`.
- 🟧 **Its steps, with (b):** close every session; on each machine, for every entry of the old id
  in `claude plugin list --json`, `claude plugin uninstall
  devops-drillmaster@claude-devops-drillmaster --scope <its scope>` in its `projectPath` (or
  anywhere for user scope); `claude plugin marketplace remove claude-devops-drillmaster`;
  `claude plugin marketplace add Delkrak/claude-drillmaster`; `claude plugin install
  drillmaster@claude-drillmaster --scope <the same scope>` in the same folders; read and commit
  the `.claude/settings.json` diff (each other machine runs the marketplace and install steps
  itself: a committed key without the marketplace says "not installed"); start a session; Owner
  types `/drillmaster:upgrade`.
- 🟧 **Both say:** Drillmaster's data lives in `~/.drillmaster`, which no `claude plugin` command
  touches, so events kept while the pin was behind survive; the old project server runs until the
  first new session replaces it; traces from before the rename carry the old prefix and read the
  same; and round 17's rule: every machine moves before the pin does.
- 🟧 **The commands are proven before the README is written**, in a rehearsal with the real
  `claude plugin` CLI (Claude Code 2.1.346 here), in a throwaway `CLAUDE_CONFIG_DIR` and project:
  - The marketplace is a local git repository registered by its clone URL (so it is fetched and
    cached as a GitHub one is, not loaded in place as a local folder is). It starts as round 17's
    build, installed at project scope; then the same repository is moved, in place, to this
    build, and the steps of (a) or (b) run against the old registration.
  - It settles: what `marketplace update` does with the new manifest, whether the `renames`
    rewrite happens on update or on the next session, whether `marketplace remove` uninstalls by
    itself (the docs say it does), what `enabledPlugins` holds after each step, and whether
    `claude plugin` works without a login there.
  - The README says what the rehearsal showed. A last check runs the same against the real GitHub
    repository with an isolated `CLAUDE_CONFIG_DIR`, after Owner renames it and before Keeper
    moves; the README is corrected if it differs.

### History

- 🟧 **Readers of old traces need no change, and none is made.** They already ignore the prefix:
  `isDrillmasterTool` (`core/hooks.ts:103`) matches `__<name>` at the end, the `ownerInputs.ts`
  patterns `(?:^|__)<name>$`, `workItemPage.ts:54` strips any `mcp__...__` prefix, and the
  Drillmaster page finds a tool name on its own in Agent's text. No reader reads the Skill tool's
  `devops-drillmaster:work`. A test pins this with both prefixes. (Question 5.)
- 🟧 **The recorded hook fixtures stay as they were recorded**, with the old prefix and the old
  skill name: real payloads, now the proof that old traces read. `reviewed-run.json` stays too, as
  round 17 keeps it. Tests that build their own payloads use the new prefix. `record.md` records
  with the new prefix next time. (Question 6.)
- 🟧 **Old plans stay as they are.**

### Tests that run real Claude Code

- 🟧 `test/plugin/plugin.test.ts` (run only with `DRILLMASTER_PLUGIN_TESTS=1`) and `test/sim/run.ts`
  allow the tools by prefix; they move to the new prefix. The plugin test is run once before the
  PR, as the one automated check that real Claude Code accepts `mcp__plugin_drillmaster_drillmaster`.
  `marketplace-install.test.ts` installs into a folder named `drillmaster`.

### The sandbox

- 🟧 **`sandbox.mjs start` gets `--plugin <dir>`**, which overrides the build `create` recorded.
  Today `start` always uses that build (`sandbox.mjs:165-171`), so a sandbox made by round 17's
  build couldn't be started on this one. The default doesn't change.

## Order of the steps

- 🟧 **1. Build** after Owner approves this plan and round 17 is built with its PR open: on a branch
  off `claude/issue-key-only-112464`, its PR stacked on round 17's with `gh stack link`. When round
  17 changes, it is merged up here (never rebased).
- 🟧 **2. Owner tests** the sandbox and the rehearsal (test guide).
- 🟧 **3. Owner merges** round 17's PR, then this one.
- 🟧 **4. Owner renames the GitHub repository** to `claude-drillmaster` (Settings, or
  `gh repo rename`). GitHub redirects the old URL, so registrations by the old URL still fetch. No
  session runs `gh repo rename`. Then the last rehearsal against GitHub.
- 🟧 **5. Owner moves Keeper** with the README section, then types `/drillmaster:upgrade`.
- 🟧 (Question 7: is this the order Owner wants?)

## Not in this round (Owner's own steps, listed in the test guide)

- 🟧 The local clone `C:\repo\claude-devops-drillmaster` keeps its folder name: running sessions'
  worktrees live inside it. Owner may move it once no session works there (`git worktree repair`
  after), and point `origin` at the new URL (`git remote set-url`). Nothing needs either.
  (Question 8.)
- 🟧 Owner's `~/.claude/skills/sandbox-test/SKILL.md` names the old name at line 3 (the repository)
  and line 57 (`/devops-drillmaster:setup`). This session doesn't edit it.
- 🟧 The stale `devops-drillmaster@claude-coach` installs in four Keeper worktrees: the guide gives
  the uninstall lines; this session runs none.
- 🟧 The texts of open issues #39, #41 and #42 stay as written; branches in flight get the new
  names when this round is merged up into them.

## Open questions for Owner, each with a recommendation

1. 🟧 Marketplace: (a) keep `claude-devops-drillmaster` with a `renames` map, so Claude Code moves
   every install itself, or (b) rename it to `claude-drillmaster` and move installs by hand?
   Recommended: (a).
2. 🟧 Does the npm package in `server/` become `claude-drillmaster`? Recommended: yes.
3. 🟧 Does `/drillmaster:upgrade` alone move the pin? Recommended: yes.
4. 🟧 With (b): does the new plugin warn while the old one is enabled? Recommended: yes.
5. 🟧 Readers of history: no code change, a test with both prefixes, a README line? Recommended:
   yes.
6. 🟧 Recorded hook fixtures stay as recorded? Recommended: yes.
7. 🟧 Order: build on round 17, test, merge both, rename the repository, move Keeper?
   Recommended: yes.
8. 🟧 Local clone folder keeps its name for now? Recommended: yes.

## Owner's answers

(None yet.)

## Build order

Tests first, then the code.

1. 🟧 Tests:
   - 🟧 Manifests: `plugin.json` names `drillmaster`; `marketplace.json` has the marketplace name
     of (a) or (b), one plugin `drillmaster`, and with (a) `renames {"devops-drillmaster":
     "drillmaster"}`; `claude plugin validate .` passes; the versions in both manifests,
     `server/package.json`, its lock and `VERSION` agree.
   - 🟧 `isUpgradeCommand`: `/drillmaster:upgrade` and `/drillmaster:upgrade please` pass;
     `/devops-drillmaster:upgrade`, `/upgrade`, `/drillmaster:upgrader` and
     `say /drillmaster:upgrade` don't. `UPGRADE_SKILL` is `/drillmaster:upgrade`.
   - 🟧 The pin moves from a 0.14.0 pin and from a 0.15.0 pin to this build's version on
     `/drillmaster:upgrade`, and not on `/devops-drillmaster:upgrade` (`pin-hold`, `shim`).
   - 🟧 Hints name the new commands: the not-a-project texts (app, CLI, viewer, shim), the pin
     notices, the session-start lines and the retrospective hint.
   - 🟧 Both prefixes: take-up, friction and decisions (`ownerInputsOf`), the item page's calls and
     captures, and the Drillmaster page read a trace the same with either prefix.
   - 🟧 The scan for `devops-drillmaster` outside the allow-list.
   - 🟧 With (b), the warning: shown when the old id is `true` in the project's settings, its local
     settings or the user's (`CLAUDE_CONFIG_DIR` honoured); not when `false` or absent; names the
     file; changes no file.
   - 🟧 `sandbox.mjs start --plugin <dir>` passes that folder to `--plugin-dir`.
2. 🟧 Manifests, `server/package.json` and its lock.
3. 🟧 `pins.ts`, `app.ts`, `cli.ts`, `viewer.ts`, `core/hooks.ts`, whatever round 17 added that names
   a command; with (b), the warning in `hook.mjs` and its module.
4. 🟧 Skills; the tests and files the grep lists; `sandbox.mjs --plugin`.
5. 🟧 The rehearsal, then the README: title, Install, the pointer at the top of "Upgrading", the new
   section, the command table and every command line.
6. 🟧 `docs/plans/README.md`: this round's row.
7. 🟧 Version 0.16.0 (all five places); typecheck, full suite, viewer tests, the plugin test with
   `DRILLMASTER_PLUGIN_TESTS=1`, `npm run bundle` so `server/bundle/SOURCES.sha256` matches. PR
   stacked on round 17's with `gh stack link`, "Closes #43".
8. 🟧 Sandbox (`--reviewer claude`) and a test guide for Owner:
   - 🟧 Made with main's build (pinned 0.14.0, from a `git archive` of main in the scratchpad), and
     started with this build (`start --plugin`): session start says the pin is behind and names
     `/drillmaster:upgrade`; Owner types it and the pin moves to 0.16.0; `/drillmaster:work` runs a
     work item to its first gate.
   - 🟧 The rehearsal's commands, for Owner to repeat.
   - 🟧 With (b), the old id enabled in the sandbox's settings: session start warns.

## Done when

- 🟧 The plugin is `drillmaster`, its commands are `/drillmaster:*`, and no shipped file outside the
  allow-list names `devops-drillmaster`.
- 🟧 A project pinned to 0.14.0 moves to the new version with `/drillmaster:upgrade`, and its
  history reads as before.
- 🟧 The README's migration steps are the ones the rehearsal ran.
- 🟧 Typecheck, the suite, the viewer tests, the plugin test and the bundle pass.
