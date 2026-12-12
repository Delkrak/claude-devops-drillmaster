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
plugin docs; its findings that held are folded in below, and so are Owner's answers. A second
review read that version; its findings are folded in too.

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
- 🟧 **The marketplace becomes `claude-drillmaster`** (Owner's answer 1), matching the repository,
  so the install id is `drillmaster@claude-drillmaster`. Claude Code documents a `renames` map
  that moves installs within one marketplace, but no way to rename a marketplace, so every install
  moves by hand, once (the migration below). The old registration can't update after the merge
  (its marketplace has no `devops-drillmaster` any more), so a project moves before its next
  upgrade; and the two plugins can be enabled side by side by mistake (below).
- 🟧 **The npm package in `server/package.json` (and its lock) becomes `drillmaster`** (Owner's
  answer 2), the name of its CLI (`bin`) and of the plugin; its description names the
  `drillmaster` plugin. It was never published (round 1, phase 7), nothing reads the name, and
  `drillmaster` is free on npm (checked 2026-12-12).
- 🟧 **The README's title is `claude-drillmaster`**; its lines use the new plugin name, the new
  repository `Delkrak/claude-drillmaster`, and the marketplace `claude-drillmaster`.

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
  `marketplace-install.test.ts` lists them: tracked, and new files not ignored, so a stray scratch
  file can fail it too) for `devops-drillmaster`. Allowed:
  - `docs/plans/**` (history, and plans that discuss the rename);
  - `server/bundle/**` (built from `src`, which is scanned);
  - the recorded hook fixtures and `server/test/viewer/fixtures/reviewed-run.json`;
  - one source constant, `OLD_PLUGIN_NAME = 'devops-drillmaster'` in `server/src/oldPlugin.ts`
    (the warning's only need; the readers need no old prefix), and one test helper
    `server/test/oldNames.ts` that every test needing the old strings imports (the refused
    `/devops-drillmaster:upgrade`, the old-prefix traces, the warning);
  - the README between the headings `## Moving from devops-drillmaster` and the next `## `. The
    pointer at the top of "Upgrading" doesn't name the old plugin ("Installed before 0.16.0? Move
    first, as the next section says"), and links no anchor.
  Anything else that names the old plugin fails the suite.

### The upgrade command and the pin

- 🟧 **`isUpgradeCommand` recognises only `/drillmaster:upgrade`.** The server that moves the pin is
  always the one the session runs, so after the move it is a `drillmaster` server reading the new
  command. The old command can't reach it: with the old plugin gone, `/devops-drillmaster:upgrade`
  is no command; while it is still enabled, it runs the old plugin's own skill and server. A bare
  `/upgrade` stays refused. (Owner's answer 3.)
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
  servers replace each other. The same holds across folders: a worktree not yet moved (0.14.0) and
  the moved main checkout (0.16.0) share the project's server and replace it in turn. So the
  migration closes every session first and moves every install before any new session starts.
- 🟧 **The new plugin warns at session start while the old one is enabled** (part of Owner's
  answer 1).
  - **What counts:** any `devops-drillmaster@<any marketplace>` key (the four Keeper worktrees
    hold `devops-drillmaster@claude-coach`), whose effective value is `true` with Claude Code's
    precedence: local (`.claude/settings.local.json`) over project (`.claude/settings.json`) over
    user (`settings.json` under `CLAUDE_CONFIG_DIR`, or `~/.claude`). A local `false` over a
    project `true` doesn't warn. Managed settings are not read: Owner has none, and an admin's
    setting is no session's to fix.
  - **What it says**, to Owner (`systemMessage`) and Agent (`additionalContext`): which key, in
    which file; that two plugins mean two sets of skills and tools, every trace twice, and two
    servers replacing each other; and the README section. It changes no file and stops nothing.
  - **Where:** `scripts/hook.mjs` at `SessionStart`, which runs with the session's own environment
    (not the shared project server, whose environment is whichever session started it). Only in
    Drillmaster projects: it runs after the `projectToServe` check (`hook.mjs:37-38`), as a folder
    without `.drillmaster` is never traced. It is added on both paths, the fast one
    (`hook.mjs:50`) and the one that starts a server, and next to a pin notice when there is one:
    `withNotice` takes a list of notices and joins them, each its own paragraph.
  - **The check** is `oldPluginEnabled(projectDir, env)` in `server/src/oldPlugin.ts`, exported
    from `projectLocator.ts`, which is already a bundle entry (`server/scripts/bundle.mjs:51`) that
    `hook.mjs` loads, so no new entry is needed.
  - **Tests:** unit tests of `oldPluginEnabled`, and a hook-level case in `session-notice.test.ts`
    that runs `hook.mjs` with a temporary `CLAUDE_CONFIG_DIR`. Every hook test that spawns
    `hook.mjs` sets `CLAUDE_CONFIG_DIR` to an empty temporary folder, so a developer's own settings
    can't add the warning to their output.

### The one-time migration (README)

- 🟧 **A new README section, "Moving from devops-drillmaster"**, after "Upgrading". "Upgrading"
  opens with one line: still on `devops-drillmaster`? Move first, with that section.
- 🟧 **Its steps** (the rehearsal may change the details, not the order):
  1. Close every session of the project, in every folder.
  2. Note every install: `claude plugin list --json`, each entry of `devops-drillmaster@...` with
     its `scope` and `projectPath`. Read this first: the next step uninstalls them all.
  3. Uninstall each (`claude plugin uninstall <id> --scope <its scope>`, in its `projectPath`).
     The marketplace removal does it too (documented); doing it first is harmless and leaves no
     doubt.
  4. `claude plugin marketplace remove claude-devops-drillmaster`. Without `--scope` this removes
     its declaration from every scope, including `extraKnownMarketplaces` in the project's
     committed `.claude/settings.json`, where Keeper declares it.
  5. `claude plugin marketplace add Delkrak/claude-drillmaster --scope project` from the project's
     root, so the project declares the new marketplace as it declared the old (and other machines
     and worktrees are offered it).
  6. `claude plugin install drillmaster@claude-drillmaster --scope <the same scope>` in each folder
     noted in step 2.
  7. Read the `.claude/settings.json` diff: `extraKnownMarketplaces` names `claude-drillmaster`
     (repository `Delkrak/claude-drillmaster`), `enabledPlugins` holds
     `drillmaster@claude-drillmaster: true`, and no `devops-drillmaster@...` is left. Commit it on
     the main branch; each worktree gets it by merging main, or runs steps 2 to 6 itself.
  8. Every other machine runs steps 1 to 6 (its own installs are its own).
  9. Search the project for `devops-drillmaster` (its CLAUDE.md, docs, scripts) and the workflow's
     texts for `/devops-drillmaster:`; change them to the new names (the workflow's through a
     staged workflow change).
  10. Start a session; Owner types `/drillmaster:upgrade`.
- 🟧 **It also says:** Drillmaster's data lives in `~/.drillmaster`, which no `claude plugin` command
  touches, so events kept while the pin was behind survive; the old project server runs until the
  first new session replaces it; traces from before the rename carry the old prefix and read the
  same; and round 17's rule: every machine moves before the pin does. The section names the old
  plugin and marketplace freely (it is the allow-listed span).
- 🟧 **The commands are proven before the README is written**, in a rehearsal with the real
  `claude plugin` CLI (Claude Code 2.1.346 here), with a throwaway `CLAUDE_CONFIG_DIR`, project and
  worktree of it, all in the scratchpad:
  - **The marketplace** is a local git repository, so it is cloned and cached as a GitHub one is
    (a plain folder is read in place, which would hide what an update does). It is registered as
    Keeper registers its marketplace: a project-scope `extraKnownMarketplaces` git entry, here
    with a `file://` URL. If Claude Code won't clone `file://`, the repository is served over
    HTTP by `git http-backend` on localhost; if neither works, the rehearsal uses a plain folder,
    and the README says which steps that leaves unproven until the GitHub check.
  - **It starts** from round 17's build as `devops-drillmaster@claude-devops-drillmaster`,
    installed at project scope in the project and in its worktree; then the repository is moved
    in place to this build, and the section's steps run.
  - **It settles:** what `marketplace update` of the old registration says after the move (the
    README tells what to expect); that `marketplace remove` uninstalls and removes the project
    declaration; whether a worktree whose settings still declare the old marketplace registers it
    again; what an `enabledPlugins` key without an install says; what `enabledPlugins` and
    `extraKnownMarketplaces` hold after each step; and whether `claude plugin` works without a
    login there.
  - The README says what the rehearsal showed. A last check runs the same against the real GitHub
    repository with an isolated `CLAUDE_CONFIG_DIR`, right after Owner renames it and before Keeper
    moves; the README is corrected if it differs.

### History

- 🟧 **Readers of old traces need no change, and none is made.** They already ignore the prefix:
  `isDrillmasterTool` (`core/hooks.ts:103`) matches `__<name>` at the end, the `ownerInputs.ts`
  patterns `(?:^|__)<name>$`, `workItemPage.ts:54` strips any `mcp__...__` prefix, and the
  Drillmaster page finds a tool name on its own in Agent's text. No reader reads the Skill tool's
  `devops-drillmaster:work`. A test pins this with both prefixes, and the README says it in one
  line. (Owner's answer 5.)
- 🟧 **The recorded hook fixtures stay as they were recorded**, with the old prefix and the old
  skill name: real payloads, now the proof that old traces read. `reviewed-run.json` stays too, as
  round 17 keeps it. Tests that build their own payloads use the new prefix. `record.md` records
  with the new prefix next time. (Owner's answer 6.)
- 🟧 **Old plans stay as they are.**

### Tests that run real Claude Code

- 🟧 `test/plugin/plugin.test.ts` (run only with `DRILLMASTER_PLUGIN_TESTS=1`) and `test/sim/run.ts`
  allow the tools by prefix; they move to the new prefix. The plugin test is run once before the
  PR, as the one automated check that real Claude Code accepts `mcp__plugin_drillmaster_drillmaster`.
  It also runs `claude plugin validate .` on the repository. CI has no `claude` CLI
  (`.github/workflows/ci.yml`), so both stay behind `DRILLMASTER_PLUGIN_TESTS=1`.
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
- 🟧 **4. Right after, Owner renames the GitHub repository** to `claude-drillmaster` (Settings, or
  `gh repo rename`): until then main's README names a repository that doesn't exist yet. GitHub
  redirects the old URL, so registrations by the old URL still fetch. No session runs
  `gh repo rename`. Then the last rehearsal against GitHub.
- 🟧 **5. Owner moves Keeper** with the README section, then types `/drillmaster:upgrade`.
- 🟧 Owner agreed this order (answer 7).

## Not in this round (Owner's own steps, listed in the test guide)

- 🟧 The local clone `C:\repo\claude-devops-drillmaster` keeps its folder name: running sessions'
  worktrees live inside it. Owner may move it once no session works there (`git worktree repair`
  after), and point `origin` at the new URL (`git remote set-url`). Nothing needs either.
  (Owner's answer 8.)
- 🟧 Owner's `~/.claude/skills/sandbox-test/SKILL.md` names the old name at line 3 (the repository)
  and line 57 (`/devops-drillmaster:setup`). This session doesn't edit it.
- 🟧 The stale `devops-drillmaster@claude-coach` installs in four Keeper worktrees: the guide gives
  the uninstall lines; this session runs none.
- 🟧 Keeper's own texts: a review agent found `/devops-drillmaster:retrospective` in Keeper's
  `CLAUDE.md` (line 376) and the old marketplace in its `.claude/settings.json`; its workflow's
  texts may name old commands too. The migration's step 9 covers them; this session changes
  nothing in Keeper.
- 🟧 The texts of open issues #39, #41 and #42 stay as written; branches in flight get the new
  names when this round is merged up into them.

## Owner's answers

1. 🟧 **Marketplace:** renamed to `claude-drillmaster`, installs moved by hand, with the warning
   while the old plugin is still enabled. (Recommended was keeping the name with a `renames` map;
   Owner chose the clean name.)
2. 🟧 **npm package:** `drillmaster`. (Owner asked whether it could be `drillmaster`; it can.)
3. 🟧 **Upgrade command:** only `/drillmaster:upgrade` moves the pin.
4. 🟧 **Warning:** yes, as part of answer 1.
5. 🟧 **History readers:** no code change, a test with both prefixes, a README line.
6. 🟧 **Recorded hook fixtures:** stay as recorded.
7. 🟧 **Order:** build on round 17, test, merge both, rename the repository, move Keeper.
8. 🟧 **Local clone folder:** keeps its name for now.

## Build order

Tests first, then the code.

1. 🟧 Tests:
   - 🟧 Manifests: `plugin.json` names `drillmaster`; `marketplace.json` names `claude-drillmaster`
     and holds one plugin `drillmaster`; the versions in both manifests,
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
   - 🟧 The warning: shown when `devops-drillmaster@<any>` is effectively `true` from the
     project's settings, its local settings or the user's (`CLAUDE_CONFIG_DIR` honoured); not when
     absent, `false`, or `true` in project but `false` in local; names the key and file; changes
     no file; at hook level, on the fast path and next to a pin notice; not in a folder that is no
     Drillmaster project.
   - 🟧 `sandbox.mjs start --plugin <dir>` passes that folder to `--plugin-dir`.
2. 🟧 Manifests, `server/package.json` and its lock.
3. 🟧 `pins.ts`, `app.ts`, `cli.ts`, `viewer.ts`, `core/hooks.ts`, whatever round 17 added that names
   a command; `oldPlugin.ts`, its export from `projectLocator.ts`, and the warning in `hook.mjs`
   with `withNotice` taking a list.
4. 🟧 Skills; the tests and files the grep lists; `sandbox.mjs --plugin`.
5. 🟧 The rehearsal, then the README: title, Install, the pointer at the top of "Upgrading", the new
   section, the command table and every command line.
6. 🟧 `docs/plans/README.md`: this round's row.
7. 🟧 Version 0.16.0 (all five places); typecheck, full suite, viewer tests, the plugin test with
   `DRILLMASTER_PLUGIN_TESTS=1`, `npm run bundle` so `server/bundle/SOURCES.sha256` matches. PR
   stacked on round 17's with `gh stack link`, "Closes #43".
8. 🟧 Sandbox (`--reviewer claude`) and a test guide for Owner:
   - 🟧 Made with main's build (pinned 0.14.0, from a `git archive` of main in the scratchpad,
     `create` without `--seed`, since the archive has no `node_modules`), and started with this
     build (`start --plugin`): session start says the pin is behind and names
     `/drillmaster:upgrade`; Owner types it and the pin moves to 0.16.0; on workflow 0.0.0, which
     has no stages, `/drillmaster:work` starts a work item and delivers it, and its traces show
     the new prefix.
   - 🟧 The rehearsal's commands, for Owner to repeat.
   - 🟧 With the old id enabled in the sandbox's settings, session start warns.

## Done when

- 🟧 The plugin is `drillmaster`, its commands are `/drillmaster:*`, and no shipped file outside the
  allow-list names `devops-drillmaster`.
- 🟧 A project pinned to 0.14.0 moves to the new version with `/drillmaster:upgrade`, and its
  history reads as before.
- 🟧 The README's migration steps are the ones the rehearsal ran.
- 🟧 Typecheck, the suite, the viewer tests, the plugin test and the bundle pass.
