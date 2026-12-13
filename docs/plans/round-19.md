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

Line numbers are main's; round 17 will move some of them.

A review agent read the first draft against the issue, main, round 17's branch and Claude Code's
plugin docs; its findings that held are folded in below, and so are Owner's answers. A second
review read that version, and a third to a seventh the next ones; their findings are folded
in too.

## What changes for Owner

- 🟩 Owner types `/drillmaster:setup`, `/drillmaster:work`, `/drillmaster:upgrade`, and so on.
  Every hint Drillmaster gives names the new commands.
- 🟩 Agent sees the tools as `mcp__plugin_drillmaster_drillmaster__<tool>`.
- 🟥 Once per project (Keeper first) and machine, Owner moves the installs across as the README's
  new section "Moving from devops-drillmaster" says, then types `/drillmaster:upgrade`.
- 🟩 Work traces, measures, friction and item pages of work done before the rename read exactly as
  before.

## Decisions

### Names

- 🟩 **Plugin `drillmaster`** in `plugin.json` and in the marketplace's plugin entry.
- 🟩 **The MCP server stays `drillmaster`.** The tool prefix becomes
  `mcp__plugin_drillmaster_drillmaster__`.
- 🟩 **The marketplace becomes `claude-drillmaster`** (Owner's answer 1), matching the repository,
  so the install id is `drillmaster@claude-drillmaster`. Claude Code documents a `renames` map
  that moves installs within one marketplace, but no way to rename a marketplace, so every install
  moves by hand, once (the migration below). The old registration can't update after the merge
  (its marketplace has no `devops-drillmaster` any more), so a project moves before its next
  upgrade; and the two plugins can be enabled side by side by mistake (below).
- 🟩 **The npm package in `server/package.json` (and its lock) becomes `drillmaster`** (Owner's
  answer 2), the name of its CLI (`bin`) and of the plugin; its description names the
  `drillmaster` plugin. It was never published (round 1, phase 7), nothing reads the name, and
  `drillmaster` is free on npm (checked 2026-12-12).
- 🟩 **The README's title is `claude-drillmaster`**; its lines use the new plugin name, the new
  repository `Delkrak/claude-drillmaster`, and the marketplace `claude-drillmaster`.

### Commands in Drillmaster's texts

- 🟩 Every text that names a command names the new one: `NOT_A_PROJECT` and the retrospective hint
  (`app.ts`), the CLI's help and its "not a project" error (`cli.ts`), the viewer's "not a
  project" text (`viewer.ts`), the session-start lines and the retrospective hint
  (`core/hooks.ts`), `UPGRADE_SKILL` (`pins.ts`, which feeds `app.ts`, `upgrade.ts`,
  `projectServer.ts` and the pin notices), and the skills (`open`, `setup`, `upgrade`, `work`).
- 🟩 **Which files change is found, not listed by hand:** every file `git grep -l
  devops-drillmaster` lists on round 17's branch (as it stands at build time), outside the
  allow-list below. On round 17's branch today that includes the tests `pin-hold`, `shim`,
  `session-notice`, `session`, `worktrees`, `hooks`, `owner-inputs`, `retro`, `measures`,
  `phases`, `tool-capture`, `plugin`, `marketplace-install`, `sim/run.ts`, `record.md`, and
  round 17's `issue-key.test.ts` (which uses `Delkrak/claude-devops-drillmaster#39` as a sample
  key and moves to the new repository name).
- 🟩 **A test keeps the old name out.** It scans every file git ships (listed as
  `marketplace-install.test.ts` lists them: tracked, and new files not ignored, so a stray scratch
  file can fail it too) for `devops-drillmaster`. Allowed:
  - `docs/plans/**` (history, and plans that discuss the rename);
  - `server/bundle/**` (built from `src`, which is scanned);
  - the recorded hook fixtures (`server/test/hooks/fixtures/recorded-*.json`) and
    `server/test/viewer/fixtures/reviewed-run.json`;
  - exactly one occurrence in `server/src/oldPlugin.ts`: the constant
    `OLD_PLUGIN_NAME = 'devops-drillmaster'`
    (the warning's only need; the readers need no old prefix), and one test helper
    `server/test/oldNames.ts` that every test needing the old strings imports (the refused
    `/devops-drillmaster:upgrade`, the old-prefix traces, the warning);
  - the README from the line `## Moving from devops-drillmaster` up to the next line starting
    with `## ` (a `### ` doesn't end it). The
    pointer at the top of "Upgrading" doesn't name the old plugin ("Installed before 0.16.0? Move
    first, as the next section says"), and links no anchor.
  Anything else that names the old plugin fails the suite. The scan test takes the old string from
  `server/test/oldNames.ts` (it is itself in `server/test/`, not allow-listed, so it holds no
  literal of its own).

### The upgrade command and the pin

- 🟩 **`isUpgradeCommand` recognises only `/drillmaster:upgrade`.** The server that moves the pin is
  always the one the session runs, so after the move it is a `drillmaster` server reading the new
  command. The old command can't reach it: with the old plugin gone, `/devops-drillmaster:upgrade`
  is no command; while it is still enabled, it runs the old plugin's own skill and server. A bare
  `/upgrade` stays refused. (Owner's answer 3.)
- 🟩 **Moving the pin across the rename needs nothing new.** The pin (`drillmaster.json` in the
  Drillmaster repository) is data. Keeper is pinned to 0.14.0 today (its installs are 0.14.0);
  if Owner merges round 17 and this round before moving it, the new 0.16.0 plugin finds a 0.14.0
  pin "behind": session start says Drillmaster writes nothing to the repository until the pin
  moves, and to type `/drillmaster:upgrade`. Owner types it, and the pin moves to 0.16.0 in one
  step, skipping 0.15.0; round 17's own rule ("Owner upgrades every machine first") is part of
  the same move. A session still on an older plugin then sees a newer pin and says to update the
  plugin as the README's "Upgrading" says, which opens with a line pointing to the migration
  section.
- 🟩 **The version is 0.16.0**, a minor bump above round 17's 0.15.0, in `server/src/version.ts`
  (what pins, the shim and the hooks compare), `plugin.json`, `marketplace.json`,
  `server/package.json` and its lock. It stays major 0, so the new plugin serves every pin the old
  one could (`ownBuildServes`, `projectServer.ts:27`). A major bump would refuse Keeper's pin.

### Both plugins at once

- 🟩 **Both enabled in one folder is the real hazard.** Each plugin's hooks fire, so every trace is
  recorded twice, and at session start each replaces a project server of another version
  (`scripts/hook.mjs:49`, `findOrStartProjectServer` in `projectServer.ts:71-77`), so the two
  servers replace each other. The same holds across folders: a worktree not yet moved (0.14.0) and
  the moved main checkout (0.16.0) share the project's server and replace it in turn. So the
  migration closes every session first and moves every install before any new session starts.
- 🟩 **The new plugin warns at session start while the old one also runs here** (part of Owner's
  answer 1).
  - **What counts:** the old plugin runs in this folder when both hold:
    - *enabled:* some `devops-drillmaster@<any marketplace>` key (the four Keeper worktrees hold
      `devops-drillmaster@claude-coach`) is effectively `true`, with Claude Code's key-by-key
      precedence: local (`<projectDir>/.claude/settings.local.json`) over project
      (`<projectDir>/.claude/settings.json`) over user (`settings.json` in `CLAUDE_CONFIG_DIR`,
      else `<home>/.claude`, with `home` taken from `env` so tests never read the real one). A
      local `false` over a project `true` doesn't count.
    - *installed:* `installed_plugins.json` in the plugins folder (`CLAUDE_CODE_PLUGIN_CACHE_DIR`
      if set, else `<config>/plugins`) holds that id with scope `user`, or scope `project`/`local`
      and a `projectPath` that is `projectDir`, or scope `project` and the main checkout of
      `projectDir`'s repository: the docs say a project install at the main checkout also loads in
      its worktrees (they say it of project scope only, so a local one there doesn't count). The
      main checkout is the parent of `git -C <projectDir> rev-parse --path-format=absolute
      --git-common-dir`; if git is missing, fails, or the folder is no repository, only
      `projectDir` is compared. Paths compare after `path.resolve`, case-insensitively
      on Windows (`C:\repo\Keeper`, `c:/repo/Keeper/` are one). The docs say a plugin enabled only
      in project settings doesn't load until it is installed, so a key left in a committed
      `settings.json` on a machine or worktree without the install doesn't warn. The file's fields
      are partly documented (`plugin list --json` shows `scope` and `projectPath`); its shape here
      is version 2, `plugins` mapping each id to a list of `{scope, projectPath, version}`. If it is
      missing or not that shape, the check falls back to *enabled* alone and the warning says "if
      it is installed here".
    - *Folders:* `config` is `env.CLAUDE_CONFIG_DIR`, else `<home>/.claude` with `home` from
      `env.USERPROFILE ?? env.HOME`; both come from the `env` passed in, and tests set
      `CLAUDE_CONFIG_DIR` and `CLAUDE_CODE_PLUGIN_CACHE_DIR`. A settings file that is missing,
      unreadable or not JSON is skipped.
    - *Not seen, accepted:* a plugin loaded for one session by `/reload-plugins` without an install
      (the docs allow it for a relative-path plugin like this one); a comment in the code says so.
    - Not read: managed settings (Owner has none; no session can fix an admin's setting), the
      `--settings` flag and `--add-dir` folders. Not resolved: on macOS and Linux Claude Code keeps
      a worktree's local settings at the repository root; this reads `projectDir`'s own, which is
      right on Windows, where Owner works. A comment in the code says so.
  - **What it says**, to Owner (`systemMessage`) and Agent (`additionalContext`): which key, in
    which file; that two plugins mean two sets of skills and tools, every trace twice, and two
    servers replacing each other; and the README section. It changes no file and stops nothing.
    It shows at every `SessionStart` (start, resume, clear, compact), as the pin notice does.
  - **Where:** `scripts/hook.mjs` at `SessionStart`, which runs with the session's own environment
    (not the shared project server, whose environment is whichever session started it). Only in
    Drillmaster projects: after the `projectToServe` check (`hook.mjs:37-38`), as a folder without
    `.drillmaster` is never traced. On both paths: the fast one (`hook.mjs:50`) and the one that
    starts a server.
  - **Combining notices:** today the server sends the "pin behind" notice itself, as
    `systemMessage` (`core/hooks.ts:315`), and `withNotice` (`hook.mjs:67-75`) would replace that
    `systemMessage` with its own notice. `withNotice` changes to take a list of notices and append:
    `systemMessage` becomes the server's own (if any), then `hook.mjs`'s can't-serve notice (if
    any), then the warning, each its own paragraph; `additionalContext` gets the same notices
    appended after the server's context, as today.
  - **The check** is `oldPluginRuns(projectDir, env)` in `server/src/oldPlugin.ts`, exported from
    `projectLocator.ts`, which is already a bundle entry (`server/scripts/bundle.mjs:51`) that
    `hook.mjs` loads, so no new entry is needed. It returns the warning's whole text (built there
    from `OLD_PLUGIN_NAME`, so `hook.mjs` holds no old name) or nothing, and it never throws: it
    catches everything itself, and `hook.mjs` calls it in its own `try` as well, since any throw
    reaching `forwardHook().catch` (`hook.mjs:77-79`) would drop the whole session-start output.
  - **Tests:** unit tests of `oldPluginRuns`; hook-level cases in `session-notice.test.ts` with a
    temporary `CLAUDE_CONFIG_DIR`, one of them with a behind pin on the fast path, asserting that
    `systemMessage` holds both the pin notice and the warning. Every test that runs the hook sets
    `CLAUDE_CONFIG_DIR` (and the home `oldPluginRuns` reads) to an empty temporary folder and
    removes `CLAUDE_CODE_PLUGIN_CACHE_DIR` from its environment:
    `session-notice`, `worktrees`, `hook-client`, and `marketplace-install` (which runs it through
    `hooks.json`, `marketplace-install.test.ts:95-97`). The hook-level tests run `hook.mjs` on the
    committed bundle (`session-notice.test.ts:11-14`), so `npm run bundle` runs before them.
    `plugin.test.ts` and `sim/run.ts` run real Claude Code with the developer's own config and are
    exempt: there the warning shows only if the developer has the old plugin installed.

### The one-time migration (README)

- 🟩 **A new README section, "Moving from devops-drillmaster"**, after "Upgrading". "Upgrading"
  opens with one line that doesn't name the old plugin: "Installed before 0.16.0? Move first, as
  the next section says."
- 🟩 **Who and where:** the steps run in a terminal, in the folder each names. No session of the
  project may run while they do (in the desktop app, a session in an unrelated folder may run
  them, as today's "Upgrading" allows for its own steps).
- 🟩 **Its steps** (the rehearsal may change the details, not the order):
  - **First, on the machine that commits (Keeper's main checkout):**
    1. Close every session of the project, in every folder.
    2. Note every install: `claude plugin list --json`, each `devops-drillmaster@...` entry with
       its `scope` and `projectPath`, in every project on the machine, not only this one. Read
       this first: step 4 uninstalls every install from `claude-devops-drillmaster` on the
       machine (the plugin records are one per user), and this list is the only record of where
       they were.
    3. In the main checkout: `claude plugin uninstall devops-drillmaster@claude-devops-drillmaster
       --scope project`.
    4. From the project's root: `claude plugin marketplace remove claude-devops-drillmaster`.
       Without `--scope` it removes the declaration from every scope, including
       `extraKnownMarketplaces` in the committed `.claude/settings.json`, where Keeper declares it,
       and uninstalls what is left from it (documented).
    5. From the project's root: `claude plugin marketplace add Delkrak/claude-drillmaster --scope
       project`, so the project declares the new marketplace as it declared the old.
    6. In the main checkout: `claude plugin install drillmaster@claude-drillmaster --scope
       project`.
    7. Read the `.claude/settings.json` diff: `extraKnownMarketplaces` names `claude-drillmaster`
       (repository `Delkrak/claude-drillmaster`), `enabledPlugins` holds
       `drillmaster@claude-drillmaster: true`, and no `devops-drillmaster@...` is left. Commit it
       on the main branch.
  - **Any other project on the machine** that had an install in step 2 lost it in step 4, but its
    committed `.claude/settings.json` still declares the old marketplace and holds
    `devops-drillmaster@claude-devops-drillmaster: true` (step 4 only sees the settings of the
    folder it runs in, and the user's). In its root: step 4 again, to remove its own declaration;
    then the old `enabledPlugins` key goes, by the command the rehearsal shows works without an
    install, or else by deleting that line from `settings.json` by hand; then steps 5 to 7, whose
    check now passes. Its worktrees follow as below. The rehearsal proves this with a second
    throwaway project. Keeper is Owner's only project today.
  - **Then every worktree of the project merges the main branch before its next session** (if
    `.claude/settings.json` there shows a change, discard it first). A CLI session in a worktree
    reads that worktree's own settings, so one that hasn't merged has the new plugin disabled and
    declares the old marketplace, which a session start clones again (documented). A worktree
    session the desktop app starts reads settings and hooks from the main checkout's root
    (documented).
  - **And each other install noted in step 2,** in its `projectPath`:
    - one from another marketplace, such as the four `devops-drillmaster@claude-coach` in Keeper's
      worktrees, which step 4 doesn't touch: `claude plugin uninstall <its id> --scope <its
      scope>`;
    - one from `claude-devops-drillmaster` in a worktree (made from a terminal or a CLI session
      there): step 4 already removed it (an `uninstall` now would fail, and that is expected);
      after merging main, `claude plugin install drillmaster@claude-drillmaster --scope <its
      scope>` there.
  - **Then every other machine:** close its sessions; pull the main branch; note its installs as in
    step 2; `claude plugin marketplace remove claude-devops-drillmaster` (its installs go with it);
    `claude plugin marketplace add Delkrak/claude-drillmaster` (the committed settings already
    declare it; this registers it on the machine); uninstall any `devops-drillmaster@<other>` it
    noted; install as in step 6 in each folder that had a `claude-devops-drillmaster` install.
    Discard any `settings.json` change these make, as main already has the right one.
  - **Then:** change `devops-drillmaster` in the project's own files (its CLAUDE.md, docs,
    scripts) and commit. Start a session; Owner types `/drillmaster:upgrade`. Only then, with the
    pin moved (while it is behind, workflow changes wait, `pins.ts:23`), change the workflow's
    texts that name `/devops-drillmaster:` through a staged workflow change.
- 🟩 **It also says:** Drillmaster's data lives in `~/.drillmaster`, which no `claude plugin` command
  touches, so events kept while the pin was behind survive; the old project server runs until the
  first new session replaces it; traces from before the rename carry the old prefix and read the
  same; and round 17's rule: every machine moves before the pin does. The section names the old
  plugin and marketplace freely (it is the allow-listed span).
- 🟩 **The commands are proven before the README is written**, in a rehearsal with the real
  `claude plugin` CLI (Claude Code 2.1.346 here), with a throwaway `CLAUDE_CONFIG_DIR`, project and
  worktree of it, all in the scratchpad:
  - **The marketplace** is a local git repository, so it is cloned and cached as a GitHub one is
    (a plain folder is read in place, which would hide what an update does). It is registered as
    Keeper registers its marketplace, at project scope:
    `claude plugin marketplace add http://127.0.0.1:<port>/marketplace.git --scope project` from
    the project's root, which writes the `extraKnownMarketplaces` git entry (`file://` is not a
    documented source form). A five-minute probe comes first: a tiny marketplace served this way,
    `marketplace add` and `install`, before anything else. Served in this order of tries: git's
    smart HTTP (`git http-backend` behind a small Node CGI wrapper, in the scratchpad), which
    serves shallow clones; then dumb HTTP (`git update-server-info` and a static file server, run
    again after the repository moves), which can't if Claude Code clones shallow. If neither
    works, the rehearsal uses a plain folder, and the README says which steps that leaves unproven
    until the GitHub check. The rehearsal runs `claude plugin ...` commands only, which register and
    install directly, so no session, login or folder trust is needed.
  - **It starts** from round 17's build as `devops-drillmaster@claude-devops-drillmaster`,
    installed at project scope in the project and in its worktree; under a second
    `CLAUDE_CONFIG_DIR` ("another machine"), the same marketplace added and the old plugin
    installed at project scope in the same project; a second throwaway project with the old
    marketplace declared and the old plugin installed at project scope ("another project"); and a second marketplace of another name
    (standing in for `claude-coach`) with the old plugin installed from it in a second worktree
    (as Keeper's four are in worktrees of their own), then
    its catalog emptied, as `claude-coach`'s no longer lists it. Then the first repository is moved
    in place to this build, and the section's steps run, including the uninstall of the
    delisted install.
  - **It settles, with `claude plugin ...` alone:** what `marketplace update` of the old
    registration says after the move (the README tells what to expect); that `marketplace remove`
    uninstalls and removes the project declaration; the worktree's and a second config folder's
    ("another machine") path after the settings commit, as the steps give them; what
    `installed_plugins.json` looks like after each step (its shape, for the warning); what
    `enabledPlugins` and
    `extraKnownMarketplaces` hold after each step; and whether `claude plugin` works without a
    login there.
  - **Left to a session, in Owner's test guide** (it needs a logged-in session): what a session
    says for an `enabledPlugins` key without an install. The guide says what to look for when
    Owner moves Keeper.
  - The README says what the rehearsal showed.
  - **A last check against GitHub**, by this session (or one Owner names), with an isolated
    `CLAUDE_CONFIG_DIR` and a throwaway project and worktree:
    - *Before Owner merges,* while main still serves the old plugin: register
      `Delkrak/claude-devops-drillmaster` at project scope, as Keeper has it (no ref), and install
      `devops-drillmaster@claude-devops-drillmaster` 0.14.0 from it. Its config folder and project
      live outside the scratchpad (a reboot may clear that), in a folder named in the test guide.
      Should it be lost, the same can be made after the merge from
      `Delkrak/claude-devops-drillmaster#<sha of main before the merge>` (documented for full
      commit SHAs), which differs from Keeper's registration only by the ref.
    - *Right after Owner renames the repository:* run the section's steps against it.
    - If the README differs from what happens, the fix is a follow-up PR on main, and Keeper waits
      for it.

### History

- 🟩 **Readers of old traces need no change, and none is made.** They already ignore the prefix:
  `isDrillmasterTool` (`core/hooks.ts:103`) matches `__<name>` at the end, the `ownerInputs.ts`
  patterns `(?:^|__)<name>$`, `workItemPage.ts:54` strips any `mcp__...__` prefix, and the
  Drillmaster page finds a tool name on its own in Agent's text. No reader reads the Skill tool's
  `devops-drillmaster:work`. A test pins this with both prefixes, and the README says it in one
  line. (Owner's answer 5.)
- 🟩 **The recorded hook fixtures stay as they were recorded**, with the old prefix and the old
  skill name: real payloads, now the proof that old traces read. `reviewed-run.json` stays too, as
  round 17 keeps it. Tests that build their own payloads use the new prefix. `record.md` records
  with the new prefix next time. (Owner's answer 6.)
- 🟩 **Old plans stay as they are.**

### Tests that run real Claude Code

- 🟩 `test/plugin/plugin.test.ts` (run only with `DRILLMASTER_PLUGIN_TESTS=1`) and `test/sim/run.ts`
  allow the tools by prefix; they move to the new prefix. The plugin test is run once before the
  PR, as the one automated check that real Claude Code accepts `mcp__plugin_drillmaster_drillmaster`.
  It also runs `claude plugin validate .` on the repository, as a test case that passes on exit
  code 0 (warnings allowed; the manifests set `version` in both `plugin.json` and the marketplace
  entry, which the docs advise against, and which the manifest test keeps equal). CI has no `claude` CLI
  (`.github/workflows/ci.yml`), so both stay behind `DRILLMASTER_PLUGIN_TESTS=1`.
  `marketplace-install.test.ts` installs into a folder named `drillmaster`.

### The sandbox

- 🟩 **`sandbox.mjs start` gets `--plugin <dir>`**, which overrides the build `create` recorded.
  Today `start` always uses that build (`sandbox.mjs:165-171`), so a sandbox made by an older
  build couldn't be started on this one. The folder is resolved to an absolute path and must hold
  `.claude-plugin/plugin.json`, or `start` refuses with that reason. The default doesn't change.
  Main's `sandbox.mjs` has no `--plugin`, so `start` is run with this build's script. Tested with
  the stand-in `claude` of `sandbox-script.test.ts:81-90`, printing its arguments.

## Order of the steps

- 🟩 **1. Build** after Owner approves this plan and round 17 is built with its PR open: on a branch
  off `claude/issue-key-only-112464`, its PR stacked on round 17's with `gh stack link`. When round
  17 changes, it is merged up here (never rebased).
- 🟥 **2. Owner tests** the sandbox and the rehearsal (test guide). Then the GitHub check's
  starting state is made (above).
- 🟥 **3. Owner merges** round 17's PR, then this one.
- 🟥 **4. Right after, Owner renames the GitHub repository** to `claude-drillmaster` (Settings, or
  `gh repo rename`): until then main's README names a repository that doesn't exist yet. GitHub
  redirects the old URL, so registrations by the old URL still fetch. No session runs
  `gh repo rename`. Then the last rehearsal against GitHub.
- 🟥 **5. Owner moves Keeper** with the README section, then types `/drillmaster:upgrade`.
- 🟩 Owner agreed this order (answer 7).

## Not in this round (Owner's own steps, listed in the test guide)

- 🟥 The local clone `C:\repo\claude-devops-drillmaster` keeps its folder name: running sessions'
  worktrees live inside it. Owner may move it once no session works there (`git worktree repair`
  after), and point `origin` at the new URL (`git remote set-url`). Nothing needs either.
  (Owner's answer 8.)
- 🟥 Owner's `~/.claude/skills/sandbox-test/SKILL.md` names the old name at line 3 (the repository)
  and line 57 (`/devops-drillmaster:setup`). This session doesn't edit it.
- 🟥 The stale `devops-drillmaster@claude-coach` installs in four Keeper worktrees: the guide gives
  the uninstall lines; this session runs none.
- 🟥 Keeper's own texts: a review agent found `/devops-drillmaster:retrospective` in Keeper's
  `CLAUDE.md` (line 376) and the old marketplace in its `.claude/settings.json`; its workflow's
  texts may name old commands too. The migration's search step covers them; this session changes
  nothing in Keeper.
- 🟥 The texts of open issues #39, #41 and #42 stay as written; branches in flight get the new
  names when this round is merged up into them.

## Owner's answers

Owner approved this plan on 2026-12-13 ("approve round 19"), after seven reviews; the last
reviewer was happy.

1. 🟩 **Marketplace:** renamed to `claude-drillmaster`, installs moved by hand, with the warning
   while the old plugin is still enabled. (Recommended was keeping the name with a `renames` map;
   Owner chose the clean name.)
2. 🟩 **npm package:** `drillmaster`. (Owner asked whether it could be `drillmaster`; it can.)
3. 🟩 **Upgrade command:** only `/drillmaster:upgrade` moves the pin.
4. 🟩 **Warning:** yes, as part of answer 1.
5. 🟩 **History readers:** no code change, a test with both prefixes, a README line.
6. 🟩 **Recorded hook fixtures:** stay as recorded.
7. 🟩 **Order:** build on round 17, test, merge both, rename the repository, move Keeper.
8. 🟩 **Local clone folder:** keeps its name for now.

## Build order

Tests first, then the code.

1. 🟩 Tests:
   - 🟩 Manifests, in a new `server/test/plugin/manifests.test.ts`: `plugin.json` names
     `drillmaster`; `marketplace.json` names `claude-drillmaster` and holds one plugin
     `drillmaster`; the versions in both manifests, `server/package.json`, its lock and `VERSION`
     agree (both `name`/`version` pairs in the lock: `drillmaster`, the version); the README's
     Install names `Delkrak/claude-drillmaster` and
     `drillmaster@claude-drillmaster`.
   - 🟩 `isUpgradeCommand`: `/drillmaster:upgrade` and `/drillmaster:upgrade please` pass;
     `/devops-drillmaster:upgrade`, `/upgrade`, `/drillmaster:upgrader` and
     `say /drillmaster:upgrade` don't. `UPGRADE_SKILL` is `/drillmaster:upgrade`.
   - 🟩 The pin moves from a 0.14.0 pin and from a 0.15.0 pin to this build's version on
     `/drillmaster:upgrade`, and not on `/devops-drillmaster:upgrade` (`pin-hold`, `shim`).
   - 🟩 Hints name the new commands: the not-a-project texts (app, CLI, viewer, shim), the pin
     notices, the session-start lines and the retrospective hint.
   - 🟩 Both prefixes: take-up, friction and decisions (`ownerInputsOf`), the item page's calls and
     captures, and the Drillmaster page read a trace the same with either prefix.
   - 🟩 The scan for `devops-drillmaster` outside the allow-list.
   - 🟩 The warning: shown when `devops-drillmaster@<any>` is effectively `true` from the
     project's settings, its local settings or the user's (`CLAUDE_CONFIG_DIR` honoured) and
     installed for this folder, for its repository's main checkout, or at user scope (paths
     compared with a lower-case drive letter and forward slashes too); not when absent, `false`, `true` in project but
     `false` in local, or enabled but not installed here; with no readable install record, shown
     with "if it is installed here"; names the key and file; changes no file; at hook level, on
     the fast path, with a behind pin both notices in `systemMessage`; not in a folder that is no
     Drillmaster project; a folder that is no git repository compares only itself; with no git
     on the path (every case variant of `PATH` removed from the child's environment, as Windows
     also has `Path`, then a `PATH` of an empty temporary folder), the hook's output is whole and the check compares only the folder; at unit
     level, a settings path that is a folder and a forced throw (through an optional third
     parameter, `io = {readFile, runGit}`, that tests replace) both give "no warning", never an
     error. Its `installed_plugins.json`
     fixtures are templates built in the test code in the shape the rehearsal (step 2 below)
     showed, with the old id from `oldNames.ts` and every path the test's temporary folder (no
     rehearsal file is committed: they name the old plugin and the scratchpad's user path), so
     these tests are written right after it, still before their code in step 3.
   - 🟩 `sandbox.mjs start --plugin <dir>` passes that folder, absolute, to `--plugin-dir`, and
     refuses a folder without `.claude-plugin/plugin.json`.
2. 🟩 Manifests, `server/package.json` and its lock, with the version 0.16.0 in all of them and in
   `version.ts` (so the rehearsal shows 0.15.0 to 0.16.0, as Keeper will see 0.14.0 to 0.16.0);
   then the rehearsal (it needs only the renamed
   manifests), whose `installed_plugins.json` and settings files give the shape of the warning's
   fixtures (templates in the tests, not copies) before its tests are written.
3. 🟩 `pins.ts`, `app.ts`, `cli.ts`, `viewer.ts`, `core/hooks.ts`, whatever round 17 added that names
   a command; `oldPlugin.ts`, its export from `projectLocator.ts`, and the warning in `hook.mjs`
   with `withNotice` taking a list and appending to the server's own notice; `npm run bundle`, so
   the hook-level tests run on it.
4. 🟩 Skills; the tests and files the grep lists; `sandbox.mjs --plugin`.
5. 🟩 The README, as the rehearsal showed: title, Install, the pointer at the top of "Upgrading", the new
   section, the command table and every command line.
6. 🟩 `docs/plans/README.md`: this round's row.
7. 🟩 Check the version 0.16.0 from step 2 (`version.ts`, `plugin.json`, `marketplace.json`,
   `server/package.json`, and both `name`/`version` pairs in `package-lock.json`); typecheck, full suite, viewer tests, the plugin test with
   `DRILLMASTER_PLUGIN_TESTS=1`, `npm run bundle` so `server/bundle/SOURCES.sha256` matches. PR
   stacked on round 17's with `gh stack link`, "Closes #43".
8. 🟩 Sandbox (`--reviewer claude`) and a test guide for Owner:
   - 🟩 Made with main's build (pinned 0.14.0, from a `git archive` of main in the scratchpad,
     `create` without `--seed`, since the archive has no `node_modules`), and started with this
     build (`start --plugin`): session start says the pin is behind and names
     `/drillmaster:upgrade`; Owner types it and the pin moves to 0.16.0; on workflow 0.0.0, which
     has no stages, `/drillmaster:work` starts a work item with a key the guide gives (`KEE-1`, as
     round 17 requires one) and delivers it, and its traces show the new prefix.
   - 🟩 The rehearsal's commands, for Owner to repeat.
   - 🟥 The warning in real Claude Code (optional, Owner's choice, as it touches Owner's real plugin
     records): before the merge, Owner runs `claude plugin install
     devops-drillmaster@claude-devops-drillmaster --scope local` in the sandbox's project, starts
     it with this build, sees the warning, and runs `claude plugin uninstall ... --scope local`
     after. The hook-level tests prove the warning without it.

## Done when

- 🟩 The plugin is `drillmaster`, its commands are `/drillmaster:*`, and no shipped file outside the
  allow-list names `devops-drillmaster`.
- 🟩 A project pinned to 0.14.0 moves to the new version with `/drillmaster:upgrade`, and its
  history reads as before.
- 🟩 The README's migration steps are the ones the rehearsal ran.
- 🟩 Typecheck, the suite, the viewer tests and the bundle pass; the plugin test passes but for one
  case (an Owner gate with a tool capture), which fails the same way on round 17's branch.

## What the build found

- 🟩 **The rehearsal** (Claude Code 2.1.346, the marketplace a local git repository over smart
  HTTP, throwaway config folders) ran the steps for the main checkout, its worktrees, a delisted
  `claude-coach` install and another machine as the plan gives them, with no login.
  `installed_plugins.json` is version 2 as the plan assumed. After the move, `marketplace update`
  of the old registration reports success, and `plugin list --json` shows "Plugin
  devops-drillmaster not found in marketplace claude-devops-drillmaster". Step 3 also takes the
  key out of `enabledPlugins`.
- 🟩 **Another project on the same machine** needs another order than the plan's: `marketplace
  remove`, wherever it runs and also with `--scope project`, takes the marketplace off the whole
  machine and uninstalls every install from it; after that, `uninstall` and `marketplace remove`
  in another folder say "not found", and `disable` only sets the key to `false`. So the README has
  that project run step 3 before the main checkout's step 4, and delete its old
  `extraKnownMarketplaces` entry by hand after it.
- 🟩 **Out of order:** the warning's code was written before its unit tests, not after them.
- 🟩 **The sandbox** was made with main's build (0.14.0) and checked on this one: session start
  names `/drillmaster:upgrade`, the old command is refused, the pin moves to 0.16.0, `KEE-1`
  starts, and the warning shows for an old plugin enabled and installed in the folder.
