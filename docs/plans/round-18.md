# Round 18: talk with Drillmaster in the viewer to change the workflow (issue #41)

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟧 not built, new or
changed since the version Owner last saw; 🟩 built.

## Context

Owner: "we need support for talking with drillmaster directly in the tracker to refine the
workflow and refine it". Owner then settled:
- the tracker is Drillmaster's own viewer: a chat on the process page;
- "refine" is a workflow change only ("lets focus only on workflow modifications for now");
- Drillmaster answers the way Keeper's chat does ("it uses a npm package for guiding claude
  process (it basically automates claude -p)");
- "this is just extra support, so it can now go though the server as well. thats the whole
  concept": sessions keep working as today;
- "for the viewer, we are going to use buttons (with confirmation) for staging and release";
- no tripwire against Agent ("this sounds like going nuclear.."); no push of its own per reply;
- what the chat's `claude` loads of Owner's own (`~/.claude/CLAUDE.md`, memory) is accepted and
  documented.

So in the viewer, talking and deciding are apart. Owner talks with Drillmaster in the chat, and
Drillmaster proposes changes there. Owner decides with buttons: a confirmed click stages a
proposed change, and a confirmed click releases a handed-in change (approves it and applies it).
Owner's chat words never stage or approve anything, so Drillmaster never has to judge which
question a chat line answers. In a session, everything stays as rounds 10 and 14 made it.

Two independent reviews checked earlier drafts against the code. They changed: how Drillmaster runs
Claude Code (the machine's `claude -p`, no Agent SDK in the bundle), how the chat's tools find the
project and the daemon, one turn at a time without the project lock, and the guard on every POST.

## What changes for Owner

- 🟧 The process page has a chat with Drillmaster beside the workflow. Owner asks for a change;
  Drillmaster reads the workflow and proposes it. The proposal waits on the page, in the sand
  band Agent's questions use today, with what it does.
- 🟧 **Stage** on a waiting proposal, after a confirmation, stages it. The after view updates
  live, as today. The button also stages a question Agent left waiting from a session.
- 🟧 When the staged change is handed in, **Release** on its band, after a confirmation, approves
  that hand-in and applies it as one workflow version.
- 🟧 Drillmaster's replies stream in as it writes them, with a line for each thing it did
  ("Proposed: ...", "Handed in as hand-in 2"). Owner can stop a reply. Closing or reloading the
  page does not stop it: it finishes, and the page shows it still answering.
- 🟧 Sessions are unchanged: Agent stages on Owner's words, Owner approves a hand-in by its number,
  and Agent applies. A session and the viewer work on the same staged change.
- 🟧 Another web page open in Owner's browser can no longer post to Drillmaster's server at all.

## Decisions

### Who answers: Drillmaster, through the machine's `claude -p`
- 🟧 **Keeper's idea, without Keeper's package.** Keeper runs Claude Code through
  `ai-sdk-provider-claude-code`, built on the Claude Agent SDK, whose license is not MIT. Drillmaster
  commits its bundle to a public MIT repository, so it doesn't ship the SDK: the daemon runs the
  machine's own `claude`, as its reviewer already does.
- 🟧 **One turn is one `claude -p` run:** `--output-format stream-json --verbose
  --include-partial-messages`; Drillmaster's instructions as `--system-prompt`; the conversation
  so far on stdin; `--tools ""` (no built-in tools); `--strict-mcp-config --mcp-config <file>`
  (only Drillmaster's MCP server); `--allowedTools mcp__drillmaster__workflow_get,
  mcp__drillmaster__workflow_stage`; `--no-session-persistence --disable-slash-commands`;
  `--model` from `DRILLMASTER_CHAT_MODEL` (default `sonnet`); and settings kept out (`--setting-sources
  ""`, or `--restricted`, whichever the spike shows keeps the plugin's hooks and MCP server out
  while the login still works). A turn is capped at 20 tool calls: by `--max-turns` if the spike
  shows it works, else the daemon counts the tool calls in the stream and ends the process.
- 🟧 **What still loads, accepted:** Owner's `~/.claude/CLAUDE.md` and memory, as for the reviewer
  today. The README says so. The environment is the daemon's, less `CLAUDECODE` and
  `CLAUDE_CODE_ENTRYPOINT` from the session that started it; an `ANTHROPIC_API_KEY` there is used,
  as the reviewer uses it.
- 🟧 **Which `claude`:** `DRILLMASTER_CLAUDE`, as for the reviewer (`env.ts`), else `claude` on the
  PATH. Missing, or older than the version the spike needs: the chat says so and how to fix it
  before Owner types (`GET .../chat` gives `{available: false, why}`).
- 🟧 **On when the reviewer is on.** The chat is built in `env.ts` beside the reviewer: on when
  `DRILLMASTER_REVIEWER` is unset or `claude`, scripted with `scripted:<file>` (its own kind in the
  file), off with `none`. Off: Owner's line is not stored, and the box says how to turn it on. The
  buttons work either way, except that a hand-in needs the reviewer.
- 🟧 **The stream:** the daemon turns `claude`'s stream-json (text pieces, tool calls, tool results,
  the result, errors) into server-sent events on the chat POST's response; the viewer draws them.
  No AI SDK packages are added.

### The chat's tools
- 🟧 **Drillmaster's own MCP server**, the one Agent uses in a session (`src/mcp/shim.ts`), run as the
  daemon's own build (`process.execPath`, the daemon's `cli.js`, `mcp`), from an MCP config file
  written per turn and removed after it. It gets explicit inputs and discovers nothing:
  `DRILLMASTER_URL` (the daemon's own URL, used as is; the shim starts and stops no server),
  `DRILLMASTER_PROJECT_DIR` (the project's folder), `DRILLMASTER_TOOLS=workflow_get,workflow_stage`
  (it lists and takes only those, without its own `viewer_open` and `upgrade`), and
  `DRILLMASTER_CHAT_TURN` (sent with every call, so the daemon knows a call is the chat's).
- 🟧 **In the chat, `workflow_stage` proposes and never decides.** On a call marked with a chat
  turn: `add`, `amend` and `remove` read no Owner words and stage nothing; they check the edit as
  today (`checkEdit`, the 10,000-character limit) and record it as the waiting question
  (`stage_asked`, `via: 'viewer'`), replacing any question that waited. `show`, `hand_in` and
  `rebase` work as in a session, except that `show` reads no Owner words. `apply` and `drop` are
  refused: Owner releases with the button, and drops in a session (or see the open questions).
- 🟧 **Its instructions** (the system prompt): it talks with Owner about the Drillmaster workflow
  only; it calls `workflow_stage show` at the start of each turn; it proposes one change at a time
  and tells Owner to press Stage on the process page when Owner agrees; Owner's words in the chat
  decide nothing; it hands in when Owner asks and tells Owner to press Release; "stage" about
  files or commits is git, not the workflow. A test checks the prompt says each of these and names
  the Drillmaster workflow wherever it says stage or change (round 14's rule).

### The buttons decide
- 🟧 **Stage**, on the waiting question's band, after a confirmation that shows the change, its
  purpose and what it does. `POST /api/projects/<id>/decide {stage: <question key>}` stages the
  question that waits, through `decideOwnerQuestion`, so it stays the only writer of
  `change_staged`; the event records `via: 'viewer'` and no `owner_words`. The click is refused
  (409, and the page says why) when the question shown is no longer the one that waits, or when the
  edit no longer fits the staged change (`checkEdit` again, under the project lock).
- 🟧 **Release**, on a handed-in change's band, after a confirmation that shows the hand-in's
  number, its changes, Drillmaster's review and the experiment. `POST .../decide {release: <n>}`
  records Owner's approval of hand-in n (`stage_decided`, `via: 'viewer'`) and applies it, as
  `workflow_stage apply` does after Owner's yes. Refused when hand-in n is not the one that waits
  (withdrawn by an edit, already decided) or the workflow changed under it (rebase first).
- 🟧 **The same rules as a session, by another way.** A click is Owner's decision in place of
  Owner's words: one click stages one change; Release names its hand-in. A yes said in a session
  still counts there; the page shows the decision whichever way it was made.
- 🟧 **Sessions see it.** Agent's `workflow_stage show` and the hooks' brief already show what is
  staged and decided; a change staged by the button shows there as staged in the viewer.

### The daemon knows the project's folder
- 🟧 Today the daemon is started with only `--key`, and learns a folder only from a hook.
  `ProjectToServe` gets the work folder (`projectToServe(projectDir)` has it), and
  `findOrStartProjectServer`, `serverCommandFor`, `StartCommand`, `scripts/hook.mjs`,
  `viewer.ts` and `upgrade` pass it on as `--dir`. The chat uses the last folder a hook came from,
  else `--dir`, and only a folder that still resolves to the daemon's project. With neither, the
  chat says to open a Claude Code session in the project once.

### The conversation
- 🟧 **A new event, `viewer_chat_line {by: 'owner' | 'drillmaster', words, turn, ...}`.** Owner's
  line is stored before the turn starts; Drillmaster's reply when the turn ends (also a stopped or
  failed one, marked so), naming the tool calls it made. A line is at most 4,000 characters. ("Chat"
  alone already means a session's conversation in Drillmaster: `decided_in_chat`, `via: 'chat'`.)
- 🟧 **Stored in its own folder,** `<folder>/chat/<writer>.jsonl` (`eventFolder`). Not a publish
  moment: the conversation reaches other machines with the next publish or sync. An older server
  that imports the folder ignores the event type.
- 🟧 **Chat lines are nobody's decision.** They are not Owner's words in any reading
  (`ownerWordsIn` never sees them), not Owner inputs, retrospective inputs, measures or friction,
  and a chat line naming an upgrade command does not move the pin.
- 🟧 **From the events, not the browser.** The viewer sends only Owner's new line; the turn reads
  the last 40 chat lines. Reloading, or another machine, shows the same conversation.

### Only Owner clicks and writes
- 🟧 **Every POST is guarded against web pages** (Owner: "as long as it works from localhost
  etc"): a request with an `Origin` that is not the daemon's own (`http://127.0.0.1:<port>` or
  `http://localhost:<port>`) is refused, and the body must be `application/json` (another site's
  request is then preflighted, and the daemon answers no preflight). This covers `/hooks/*`,
  `/tools/call`, `/projects/*`, the chat and the buttons. Every request, GET too, must have a `Host`
  of those two (no DNS rebinding: today `GET /state` gives every event to any page that rebinds a
  name). The hook client and the MCP shim already send JSON without an `Origin` and with `Host:
  127.0.0.1:<port>`, so they still work; the viewer's dev proxy sets `Origin` and `Host` to the
  daemon's. The guard learns the port once the server listens.
- 🟧 **Programs running as Owner are trusted, as is usual** for a local server (Jupyter, the VS Code
  server): the operating-system user is the boundary, as it is for the hook route today. The README
  says so. No tripwire (Owner's choice).

### One turn at a time
- 🟧 **One turn per project**, kept apart from the project lock (the turn's tool calls take that
  lock). A line sent while Drillmaster answers is refused (409, "still answering").
- 🟧 **Stop** ends the `claude` process and its MCP server (the process tree, also on Windows);
  tool calls already running in the daemon finish. The turn ends, and the next line is taken, only
  when the process has exited and every call marked with the turn has settled. The reply is stored
  then, marked stopped, naming what the late calls did.
- 🟧 **A closed or reloaded page doesn't stop the turn** (Owner's choice). `GET .../chat` gives the
  conversation and `answering: true`, and the reloaded box waits; it shows the reply when the
  turn's line is stored.
- 🟧 **A hand-in takes as long as its review** (up to two tries of 300 s), inside the turn; the box
  says it waits on Drillmaster's review.

### Not in this round
- 🟧 Running a retrospective from the chat, a work item's issue, gates and skips, chat lines as
  retrospective or friction inputs, Linear or GitHub issues as a tracker.
- 🟧 Two readings of Owner's words at the same moment in sessions (two tool calls at once) can
  still both stage on one yes, as today; the viewer adds no readings. Filed as its own issue.

## Open questions for Owner
- 🟧 Hand in and Drop as buttons too (each with a confirmation), and a "No" on a waiting proposal?
  Recommendation: Drop and No as buttons, so Owner can do everything in the viewer; Hand in stays
  with Drillmaster in the chat (and Agent in a session), as it is no decision of Owner's.

## Build steps

🟧 Each step ends in one commit, with `npm run typecheck` and `npm test` green in `server/`, and
`npm run test:viewer` green for step 6.

### 0. 🟧 Plan
- 🟧 `docs/plans/round-18.md`, row in `docs/plans/README.md`.

### 1. 🟧 A turn runs end to end
- 🟧 A spike first, in a temp sandbox, with the real `claude`: the flags above and the shim with
  explicit inputs. It proposes a change (the waiting question appears), streams text and tool
  events, leaves no `work_trace` in the project, loads neither the plugin's hooks nor its own MCP
  server, keeps the login, and leaves no shim running after a stop. It records which settings flag
  works, whether `--max-turns` caps a turn, the earliest `claude --version` it works with, and a
  stream-json transcript for the tests. If it can't be made to work, this step stops and Owner
  hears why before anything else.
- 🟧 `src/mcp/shim.ts`: `DRILLMASTER_URL`, `DRILLMASTER_PROJECT_DIR`, `DRILLMASTER_TOOLS`,
  `DRILLMASTER_CHAT_TURN`. Tests first, `test/mcp/shim.test.ts`: only the named tools are listed and
  callable, `viewer_open` and `upgrade` included; with `DRILLMASTER_URL` no server is started or
  stopped; the turn reaches `/tools/call`'s body.

### 2. 🟧 Guard every request; the daemon's folder
- 🟧 `daemon/http.ts`: the guard (Origin and JSON on POST, Host on all). `projectLocator.ts`,
  `projectServer.ts`, `daemon/main.ts`, `scripts/hook.mjs`, `viewer.ts`, `upgrade.ts`: the folder
  and `--dir`. `viewer/vite.config.ts`: the proxy sets Origin and Host.
- 🟧 Tests first: `test/api/api.test.ts`, per POST route: another `Origin`, another `Host` and
  `text/plain` are refused and store nothing; no `Origin` (the hook client), and the daemon's own
  at 127.0.0.1 and at localhost, pass; `GET /state` with another `Host` is refused.
  `test/unit/project-server.test.ts`: `--dir` passed; a folder whose `.drillmaster` is gone, or
  of another project, is not used.

### 3. 🟧 The chat's `workflow_stage`; the buttons
- 🟧 `core/events.ts`: `viewer_chat_line`; `via: 'viewer'` on `stage_asked`, `change_staged`,
  `stage_decided`. `core/repositoryLayout.ts`: the `chat` folder. `core/questions.ts`:
  `decideOwnerQuestion` takes a button's decision. `app.ts`: chat-marked `workflow_stage` calls
  propose (add, amend, remove), read no words (show), are refused (apply, drop); `decide` for Stage
  and Release.
- 🟧 Tests first, `test/api/viewer-decide.test.ts`:
  - a chat-marked add records the waiting question and stages nothing, even with a session "yes"
    that names it; apply and drop from the chat are refused;
  - Stage stages the waiting question, also one Agent asked in a session; on a question that no
    longer waits, or an edit that no longer fits, it is refused and nothing changes;
  - Release approves hand-in n and applies it; on a withdrawn or decided hand-in, or with the
    workflow changed under it, it is refused;
  - after Stage, a session's `workflow_stage show` shows the change staged; after Release, the
    workflow version moved and Agent's `apply` has nothing to apply.
- 🟧 `test/unit/repository-layout.test.ts`: the `chat` folder. `test/unit/owner-words.test.ts`,
  `test/unit/owner-inputs.test.ts`, `test/unit/retro.test.ts`, `test/api/pin-hold.test.ts`: chat
  lines are no Owner words, no Owner input, no retrospective input, and don't move the pin.

### 4. 🟧 The chat turn and its route
- 🟧 `ports.ts`: a `ChatAgent` port (the system prompt, the messages, the MCP config, a signal; a
  stream of text, tool call and tool result pieces out). `adapters/claudeChat.ts`: the real one
  (stream-json to pieces). `adapters/chats.ts`: a scripted one that calls the daemon's tools as
  scripted and streams scripted text, and an unavailable one. `env.ts`: built beside the reviewer.
- 🟧 `core/chat.ts`: the system prompt and the turn's messages from the chat lines.
- 🟧 `app.ts`: `viewerChat(projectKey, words)`: stores Owner's line, runs the turn, one turn per
  project, stop, the reply stored when the process and its calls have settled.
- 🟧 `daemon/http.ts`: `GET /api/projects/<id>/chat` (the conversation, `answering`, `available`),
  `POST` (a line; the turn streamed back), `POST .../chat/stop`.
- 🟧 Tests first:
  - `test/api/viewer-chat.test.ts` (scripted chat, scripted reviewer): Drillmaster proposes and the
    proposal waits; "yes" in the chat stages nothing; hand in from the chat; a second line while
    answering is refused; stop during a hand-in review that resolves later keeps the turn until it
    settles, and the reply names it; a closed response leaves the turn running; the reviewer off:
    nothing stored, and the answer says how to turn it on; a line over 4,000 characters is refused;
    the chat right after the daemon starts, with no hook yet, uses `--dir`.
  - `test/unit/claude-chat.test.ts`: the spike's recorded stream-json (text, tool call, tool
    result, result, error) becomes the right pieces; the tool-call cap ends the process.
  - `test/unit/chat.test.ts`: the system prompt says each rule and names the Drillmaster workflow.

### 5. 🟧 Docs, sandbox
- 🟧 `README.md` (the chat and the buttons, what each may do, the reviewer switch, the model,
  `DRILLMASTER_CLAUDE`, what the chat's `claude` loads, the guard and who is trusted),
  `skills/retrospective/SKILL.md` and `skills/open/SKILL.md` (Owner can also talk with Drillmaster,
  and stage and release, on the process page).

### 6. 🟧 The viewer
- 🟧 `viewer/src/views/workflow/ChatPanel.tsx` beside the stages in `views/ProcessPage.tsx`: the
  conversation from `GET .../chat`, the reply streamed in, `Markdown` for Drillmaster's words, a line
  per tool call, stop, waiting while answering (also after a reload), "waits on Drillmaster's
  review" during a hand-in, the box closed with the reason when the chat is off.
- 🟧 `views/workflow/AskedBand.tsx`: "Drillmaster proposes:" or "Agent asks:", and Stage with its
  confirmation. `views/workflow/StagedBand.tsx`: Release on a handed-in change, with its
  confirmation. The refusal shown when a click comes too late.
- 🟧 Tests, `test/viewer/viewer.spec.ts`, on the real routes with the scripted chat in the fixture
  server (`test/viewer/global-setup.ts`), so Chromium's own `Origin` and `Host` meet the guard: a
  line sent shows, the reply streams in, the proposal's band appears; Stage asks to confirm, then
  the after view shows the change; cancel stages nothing; Release asks to confirm, then the
  workflow version moves; the box waits while answering and after a reload; at 800 and 1440 wide.

### 7. 🟧 Version
- 🟧 Version bump (0.15.0, or the next after the PR below it in the stack) in
  `.claude-plugin/{marketplace,plugin}.json`, `server/package.json`,
  `server/package-lock.json`, `server/src/version.ts`; `npm run bundle`.

## Verification

### Automated checks
- 🟧 In `server/`: `npm run typecheck`, `npm test`, `npm run test:viewer` green on the last
  commit; `node scripts/bundle.mjs --check` passes.
- 🟧 A test that fails and then passes on a rerun is not rerun silently: the PR names it.
- 🟧 `decideOwnerQuestion` stays the only writer of `change_staged`: checked by grep, said in the
  PR.

### Every way the viewer could change the workflow without Owner
- 🟧 Each a test ending with nothing staged or applied: Drillmaster stages or applies on its own
  from the chat; "yes" or "yes to hand-in 1" typed in the chat; a click on a question or hand-in
  that no longer waits; a POST from another origin or host, or as `text/plain`.

### A real run
- 🟧 Sandbox: `node server/scripts/sandbox.mjs create <dir> --seed`, `start <dir> --reviewer
  claude`, in a temp folder with its own `DRILLMASTER_HOME`. Never Owner's real projects or
  Owner's real ~/.drillmaster.
- 🟧 In the sandbox's viewer (Playwright, the real `claude`): ask for a change; Drillmaster proposes
  it; "yes" in the chat stages nothing; Stage, confirm; the after view shows it; ask Drillmaster to
  hand in; Release, confirm; the workflow version moves. "stage my changes" proposes nothing. Stop
  a reply; reload during one. No `work_trace` from the chat's `claude` lands in the project. Then a
  session in the same sandbox sees what the viewer staged.
- 🟧 What the run finds is fixed on the PR, and the run repeated, before Owner is told.

### Review
- 🟧 `/code-review` on the built diff; its findings fixed or answered in the PR.

### Owner's turn
- 🟧 A fresh sandbox, and a test guide in the PR: open the process page, ask for a change, press
  Stage, hand in, press Release; stop a reply; then start the sandbox with `--reviewer none` and
  see the chat say so. The guide ends with how to stop and remove the sandbox.

### The issue
- 🟧 The issue updated to Owner's later answers (buttons, `claude -p`). PR with `Closes #41`,
  stacked with `gh stack` on any open PR that touches the same code or version (#39's). Each of
  the issue's checkboxes ticked with the commit or test that built it.
