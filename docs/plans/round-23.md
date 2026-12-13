# Round 23: /drillmaster:open-viewer opens the viewer inside Claude when it can (issue #42)

Legend: 🟩 not built, already in a version of the plan Owner has seen; 🟩 not built, new or
changed since the version Owner last saw; 🟩 built.

Round 21 is #46 (being built), round 22 is left for #52 (being planned in another session);
this is the next number no one uses.

Built in PR #55 (stacked on #53, GitHub stack #56), version 0.19.0. The Code tab test waits for
Owner.

Four rounds of an independent review read this plan against the issue and the code; their
findings are folded in. Owner answered Q1 to Q5 and approved the plan for building on
2026-12-13.

## Context

Owner's words: "change request: /drillmaster:open should get agent to open the website inside
claude, if done from claude cli". In refinement: "i don't know the wording, but claude harness
has a web browser. I want it to open in that." and "also rename the command to open-viewer".

Today (round 11, #18) `/drillmaster:open` (`skills/open/SKILL.md`) calls `viewer_open({})`. The
plugin's own MCP shim answers that tool (`server/src/mcp/shim.ts:39`, `viewerOpen`), whatever
version the project pins. `openViewer` (`server/src/viewer.ts:27`) finds or starts the project's
server, then, unless `DRILLMASTER_BROWSER=none`, runs `openInBrowser(url)`, which spawns the
system opener (`cmd /c start`, `open`, `xdg-open`). The tool takes no arguments
(`VIEWER_OPEN_TOOL.inputSchema`, `viewer.ts:14`); the shim ignores any it gets. The agent then
gives the address as a markdown link. The CLI's `drillmaster open` (`cli.ts:85-90`) uses the same
`openViewer`.

In the Claude desktop app's Code tab the agent has a built-in browser pane, the
`mcp__Claude_Browser__*` tools. `preview_start({url})` opens a page in a new tab of that pane.
Checked in this session: the pane opens a page served on `http://127.0.0.1:<port>/` from this
machine at once, with no site approval asked. The pane can be closed or hidden behind another
panel; `preview_start` then says so, and the app's `mcp__ccd_view__show_pane({pane: "preview"})`
brings it forward. Claude Code also sets `CLAUDE_CODE_ENTRYPOINT=claude-desktop` in this
environment, but only the agent knows which tools it has; see "Who decides" below.

## What changes for Owner

- 🟩 The command is `/drillmaster:open-viewer` (Owner); `/drillmaster:open` is gone.
- 🟩 In the Claude desktop app's Code tab, `/drillmaster:open-viewer` opens the viewer in Claude's own
  browser pane, beside the chat, and brings the pane forward. No system browser window opens.
- 🟩 Everywhere else (a terminal CLI, an IDE extension, a cloud session) it does what it does
  today: the system browser, plus the link.
- 🟩 Either way the agent gives the address as a markdown link, and says when it started the
  project's server.

## Decisions (Owner answered Q1 to Q5)

### Which clients count as "inside Claude" (Q1, Q2, answered)

- 🟩 **Only the desktop app's built-in browser pane, with the `mcp__Claude_Browser__` prefix.**
  Owner: "claude harness has a web browser. I want it to open in that." That pane is part of
  Claude: Owner sees it beside the chat. The others don't count:
  - 🟩 `mcp__remote-devices__Claude_Browser__*` (a cloud session linked to Owner's computer): the
    project's server runs where the session runs, so `127.0.0.1` in the pane on Owner's computer
    is a different machine. Today's behaviour.
  - 🟩 **Claude in Chrome** (`mcp__claude-in-chrome__*`): it acts in Owner's own Chrome, a window
    outside Claude, so it is no better than the system browser, which may be the same Chrome.
    Today's behaviour (Q2).
  - 🟩 Other browser tools an agent may have (the Playwright MCP, say): a browser Claude drives,
    which Owner may not see at all. Today's behaviour.
- 🟩 "From claude cli" is read as "from Claude Code", the CLI Owner runs in the desktop app's Code
  tab. A **plain terminal CLI** has no pane: it keeps today's system browser plus link (Q1).

### The command's name (Owner)

- 🟩 `skills/open` becomes `skills/open-viewer`, its `name:` `open-viewer`: the command is
  `/drillmaster:open-viewer`. No alias is kept for `/drillmaster:open`: a plugin skill has one
  name, and the old one then says it is an unknown command.
- 🟩 The README names the new command; `old-names.test.ts`'s list of shipped skills says
  `open-viewer`; `commands.test.ts` then checks every `/drillmaster:<skill>` against it.
- 🟩 The CLI's `drillmaster open` becomes `drillmaster open-viewer` too (Q5), with its
  `--project <dir>`: `cli.ts` (the case and USAGE), the README's CLI section and "The viewer",
  PRODUCT.md:46, the comment at `viewer.ts:7`. `drillmaster open` then fails with
  `drillmaster open is now drillmaster open-viewer.` and the usage (`case 'open'` refuses
  before `parseArgs` and `requireProject`, so in any folder and with any flags), not just "Unknown command",
  so a habit or an old script finds the new name. A unit test runs both.
- 🟩 Round 21 (#46) adds `skills/find` and edits the same list in `old-names.test.ts`: whichever
  lands second merges the other in and keeps both names.

### Who decides: the skill, from the agent's tools

- 🟩 The skill decides, not the server: the agent knows whether it has `mcp__Claude_Browser__*`
  tools (loaded, or listed as deferred); the MCP server doesn't. `CLAUDE_CODE_ENTRYPOINT` is not
  used: it says which app runs Claude Code, not whether the pane's tools are on in this session.

### Not opening the viewer twice

- 🟩 `viewer_open` gets one optional argument, `system_browser` (boolean, default `true`). With
  `system_browser: false` it finds or starts the server and gives the address, and spawns no
  opener. `viewer_open({})` stays as today, so the CLI path, old skill texts and the tests that
  call it are unchanged.
- 🟩 Its text then says: `Not opened in the system browser (system_browser: false): open the
  address in Claude's browser pane.` `DRILLMASTER_BROWSER=none` still wins over
  `system_browser: true` and keeps its own text. With both `system_browser: false` and
  `DRILLMASTER_BROWSER=none`, the `system_browser: false` text wins: it is what the agent acts on.
- 🟩 The shim passes the call's arguments to `openViewer`; an argument other than a boolean
  `system_browser` is refused (`isError: true`) with a text that names the one argument the tool
  takes; the refusal starts no server and opens no browser. The project's server already refuses
  unknown arguments the same way (zod `.strict()`, `app.ts:148-164`), and every caller today
  passes `{}`.
- 🟩 The tool description's first sentence says "in Owner's default browser, unless
  system_browser is false", and it says what the argument is for: "Pass system_browser: false
  when you open the address in a browser inside Claude yourself."
- 🟩 `drillmaster open-viewer` (the CLI, renamed, Q5) still always uses the system browser unless
  `DRILLMASTER_BROWSER=none`.

### What the skill does

- 🟩 **Which tools count, in the skill's own words:** only tools named `mcp__Claude_Browser__*`.
  Not `mcp__remote-devices__Claude_Browser__*`, not Claude in Chrome (`mcp__claude-in-chrome__*`),
  not any other browser tool: with those, `viewer_open({})` as today.
- 🟩 **With the pane:** when the tools are only listed as deferred, load them in one ToolSearch
  call, whose query the skill writes as one unbroken string:
  `select:mcp__Claude_Browser__tabs_context,mcp__Claude_Browser__tabs_select,mcp__Claude_Browser__navigate,mcp__Claude_Browser__preview_start,mcp__ccd_view__show_pane`.
  Then:
  - 🟩 call `viewer_open({system_browser: false})`;
  - 🟩 when it gives an address, call `tabs_context`. When a tab is already at that address's
    origin, front it (`tabs_select`) and `navigate` it to the address, so a second
    `/drillmaster:open-viewer` doesn't pile up tabs (Q4); otherwise `preview_start({url})`;
  - 🟩 when `tabs_context`'s pane line or `preview_start`'s text says the pane is not displayed
    (closed, hidden or covered), call `show_pane({pane: "preview"})`, on both paths: Owner asked
    to see the viewer. `tabs_select` alone doesn't bring the pane on screen;
  - 🟩 if the pane can't open it (a tool error, a refused site): call `viewer_open({})`, which
    opens the system browser, and say the pane couldn't (Q3, Owner: "System browser").
- 🟩 **Without the pane:** `viewer_open({})`, as today.
- 🟩 **Either way:** give the address as a markdown link, say where it was opened (Claude's
  browser pane, or the system browser), say when the server was started, and point a folder that
  is no project at `/drillmaster:setup`. Nothing else: don't read the viewer or describe it. In
  a folder that is no project nothing is opened anywhere.

## Build order

Tests first in each step; each step leaves the suite green.

1. 🟩 Plan (this file) and its row in `docs/plans/README.md`.
2. 🟩 `viewer_open`'s argument:
   - 🟩 `server/src/viewer.ts`: `VIEWER_OPEN_TOOL.inputSchema` gets `system_browser`, the
     description changes as above;
     `openViewer(projectDir, env, { systemBrowser = true, open = openInBrowser, startCommand } = {})`:
     the opener injected so tests can see whether it ran, and `startCommand` passed to
     `findOrStartProjectServer` so a unit test can start this build's server from the sources
     (the `fromSources` command of `project-server.test.ts`, which moves to `test/helpers.ts`;
     vitest has no tsx loader); the new text.
   - 🟩 `server/src/mcp/shim.ts`: `viewerOpen(args)` passes `system_browser`, refuses other
     arguments.
   - 🟩 Unit tests (`server/test/unit/viewer-open.test.ts`, with a fake opener, a bare Drillmaster
     repository with a pin (`pinByHand`) and the server started from the sources): `{}` opens once with the address; `system_browser: false` opens
     nothing and gives its text; `DRILLMASTER_BROWSER=none` opens nothing, with its own text for
     `true` and the `system_browser: false` text for `false`; not a project opens nothing.
   - 🟩 `server/test/mcp/shim.test.ts`: the listed tool has the `system_browser` property;
     `viewer_open({system_browser: false})` gives the exact text; a wrong argument (an unknown
     one, and `system_browser: "no"`) is refused with `isError`, and starts no server: the
     refused calls go inside the test that stops the server (`shim.test.ts:123-134`), after the
     kill and the wait and before its own `viewer_open({})`; `daemon.json` still holds the killed
     pid after them.
3. 🟩 The skill and docs:
   - 🟩 `git mv skills/open skills/open-viewer`; `skills/open-viewer/SKILL.md` (`name: open-viewer`)
     as under "What the skill does"; its description says it opens the
     viewer inside Claude when it can.
   - 🟩 A unit test on the skill's text: it names `mcp__Claude_Browser__`, `system_browser: false`,
     `show_pane` and the link, and it excludes `mcp__remote-devices__` and Claude in Chrome by
     name.
   - 🟩 The CLI: `drillmaster open-viewer`, and `drillmaster open` refused naming it; a unit test
     (`server/test/unit/cli-open-viewer.test.ts`, the sources through tsx, its own temporary
     `DRILLMASTER_HOME`, a folder that is no project, so no server starts): `open-viewer` fails with "not a Drillmaster project", which
     shows the command exists; `open` exits non-zero with the refusal naming `open-viewer`.
   - 🟩 `PRODUCT.md:46`, the comment at `viewer.ts:7`, and the "How to see it" command in
     `docs/plans/process-page-spec.md:271` (`cli.js open-viewer`), a how-to still in use.
   - 🟩 `README.md`: the Skills table (`/drillmaster:open-viewer`), the CLI section's hint (README:502), the tools table (`viewer_open`), "The
     viewer".
4. 🟩 Version (given by the Dispatcher, see "Stacking"), typecheck, full suite, `npm run bundle`
   (`server/bundle/SOURCES.sha256` matches).
5. 🟥 Sandbox (`sandbox-test` skill) and a test guide for Owner. The sandbox script runs only the
   terminal `claude --plugin-dir`, with the sandbox's own `DRILLMASTER_HOME`; the Code tab has
   neither. So:
   - 🟩 **Terminal** (`sandbox.mjs start`, the sandbox's home): `/drillmaster:open-viewer` opens the
     system browser, as today, with the link; in the no-project folder nothing opens.
   - 🟥 **Desktop app's Code tab**: first `sandbox.mjs stop <dir>`, so no server of the sandbox's
     home serves the same project. Owner installs `drillmaster` from the PR's branch in the
     desktop app, and opens the sandbox's `project` and no-project folders as Code tab sessions.
     The project's server then uses Owner's real `~/.drillmaster` (a sandbox project only adds
     its own entry there). Owner checks: the viewer opens in the pane and the pane comes forward,
     with the link, and no system browser window; again with the pane closed; a second time
     reuses the tab; after stopping the server (the guide names the command: the pid in that
     project's `daemon.json` under `~/.drillmaster`) it starts it and says so; in the no-project
     folder nothing opens. Afterwards Owner installs the released plugin again. The guide gives
     each command.
   - 🟩 Before handing it over, the build session runs the pane steps itself in its own Code tab
     session against the sandbox's server: `viewer_open`'s text with `system_browser: false`
     through the sandbox's shim, then `tabs_context`, `preview_start`, the reused tab and
     `show_pane`.

## Risks

- 🟩 Tab reuse matches by origin, and the port changes when the server restarts: after a
  restart, an old tab stays at a dead address and a new tab opens. Accepted.
- 🟩 The pane showing a "can't connect" page is not a tool error, so the fallback doesn't fire;
  it would happen only if the server ran on another machine than the pane, for example a Code
  tab session over SSH (not checked). Then Owner sees the pane's error page and still has the
  link.
- 🟩 A desktop agent may first read the built-in browser skill, one extra step. Accepted.

## Stacking

- 🟩 Other PRs bump the version too: #46 (round 21), #52 (round 22) and a PR from Gemini. Before
  the PR is opened, the Dispatcher says where it goes in the stack and which version it gets; it
  is linked with `gh stack link`. The change is a new optional tool argument, a skill change and a
  renamed command: a minor bump (before 1.0).
- 🟩 Issue #42's title still says `/devops-drillmaster:open`; it is renamed to
  `/drillmaster:open-viewer` when the PR is opened, if Owner says so.

## Questions for Owner

Asked one at a time, each with a recommendation.

- 🟩 Q1 (answered): "i don't know the wording, but claude harness has a web browser. I want it
  to open in that." So: the desktop app's built-in browser pane; elsewhere, today's behaviour.
- 🟩 Q2 (answered by Q1): Claude in Chrome doesn't count; it is Owner's own Chrome, not the
  harness's browser.
- 🟩 Q3 (answered): "System browser": when the pane can't open the viewer, the system browser
  does, and the agent says the pane couldn't.
- 🟩 Q4 (answered): "Reuse that tab": a second `/drillmaster:open-viewer` fronts and reloads the
  viewer's tab.
- 🟩 Q5 (answered): asked whether the CLI's `drillmaster open` changes too: "Rename it too". So
  `drillmaster open-viewer`; the old name points at the new one.

## Done when

- 🟥 In the desktop app's Code tab, `/drillmaster:open-viewer` shows the viewer in Claude's
  browser pane, with the link, and opens no system browser window.
- 🟩 In a terminal CLI it does what it does today.
- 🟥 The suite, typecheck and bundle pass, and the sandbox shows the guide's steps.
