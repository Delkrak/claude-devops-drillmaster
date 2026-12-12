# Round 18: talk with Drillmaster in the viewer to change the workflow (issue #41)

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟧 not built, new or
changed since the version Owner last saw; 🟩 built.

## Status

Paused in refinement, not approved, nothing built. Owner: "hmm.. i don't know about this whole
feature all of a sudden, i need to use the system as is before i can say more". The last answers
not yet folded in below: in the viewer, decisions become buttons with a confirmation (staging
and release) instead of chat words; no tripwire ("this sounds like going nuclear"); chat lines
ride along with the normal sync, with no push per reply; what loads into the chat's `claude`
(user CLAUDE.md, memory) is accepted and documented. The second review's open findings: the
shim needs explicit `DRILLMASTER_URL` and project folder inputs, `--dir` needs threading
through `ProjectToServe` with a stale-folder fallback, and the spike must prove `--max-turns`
and the isolation flags.

## Context

Owner: "we need support for talking with drillmaster directly in the tracker to refine the
workflow and refine it". Owner then settled: the tracker is Drillmaster's own viewer; "refine"
is a workflow change only ("lets focus only on workflow modifications for now"); Drillmaster
answers the way Keeper's chat does ("it uses a npm package for guiding claude process (it
basically automates claude -p)"); the chat may stage, hand in and apply; and "this is just extra
support, so it can now go though the server as well. thats the whole concept."

So this is a second way into the staging dialogue of rounds 10 and 14, beside Agent in a Claude
Code session. Everything about staging stays as it is: one staged change per project, a change is
staged only on Owner's own words, one yes stages one change, a hand-in applies only after Owner's
yes naming it. What is new is that Owner can say those words in the viewer, and Drillmaster
answers there.

An independent reviewer checked the first draft against the code. Its findings changed: how
Drillmaster runs Claude Code (no Agent SDK in the bundle, below), how the daemon finds the
project's folder, one turn at a time without the project lock, two readings of one yes, the guard
on every POST, where chat lines are stored, and which question a yes answers when the chat and a
session talk at once.

## What changes for Owner

- 🟧 The process page has a chat with Drillmaster beside the workflow. Owner asks for a change,
  Drillmaster reads the workflow, proposes it and asks "Do you want to change the Drillmaster
  workflow: <change>?", and Owner's yes stages it. The after view updates live, as today.
- 🟧 Owner can ask Drillmaster to hand the staged change in, approve it with "yes to hand-in N"
  in the chat, and have Drillmaster apply it.
- 🟧 Drillmaster's replies stream in as it writes them, with a line for each thing it did
  ("Staged change 2", "Not staged: waits for your yes"). Owner can stop a reply. Closing or
  reloading the page does not stop it: it finishes, and the page shows it still answering.
- 🟧 Sessions are unchanged: Agent can still stage, hand in and apply. Both work on the same
  staged change, and a yes said in either place counts in both.
- 🟧 Another web page open in Owner's browser can no longer post to Drillmaster's server at all.

## Decisions

### Who answers: Drillmaster, through the machine's `claude -p`
- 🟧 **Keeper's idea, without Keeper's package.** Keeper runs Claude Code through
  `ai-sdk-provider-claude-code`, which is built on the Claude Agent SDK. The SDK's license is
  not MIT ("SEE LICENSE IN README.md", all rights reserved), and Drillmaster commits its bundled
  server to a public MIT repository, so Drillmaster doesn't ship it. Owner chose: the daemon runs
  the machine's own `claude`, as its reviewer already does.
- 🟧 **One turn is one `claude -p` run:** `--output-format stream-json --verbose
  --include-partial-messages`, Drillmaster's instructions as `--system-prompt`, the conversation
  so far on stdin, `--tools ""` (no built-in tools), `--strict-mcp-config --mcp-config <file>`
  (only Drillmaster's MCP server), `--allowedTools mcp__drillmaster__workflow_get,
  mcp__drillmaster__workflow_stage`, `--max-turns 20`, `--no-session-persistence`,
  `--disable-slash-commands`, `--model` from `DRILLMASTER_CHAT_MODEL` (default `sonnet`). Claude
  Code runs its own tool loop and calls the tools as often as the turn needs.
- 🟧 **Its tools are Drillmaster's own MCP server**, the one Agent uses in a session
  (`src/mcp/shim.ts`), started with the project's folder as `CLAUDE_PROJECT_DIR` in its own `env`
  in the MCP config, and `DRILLMASTER_TOOLS=workflow_get,workflow_stage` so it lists only those
  two, with the same descriptions Agent sees. Each call reaches the daemon's `callTool`, so the
  chat stages through the same code as a session: `decideOwnerQuestion` stays the only writer of
  `change_staged`. The shim marks its calls with the turn (`DRILLMASTER_CHAT_TURN`), so the daemon
  knows which calls belong to a turn.
- 🟧 **Nothing of the machine's leaks in:** `claude` runs in an empty folder of its own
  (`<tmp>/drillmaster-chat`), with `CLAUDE_PROJECT_DIR` pointed there for `claude` itself, as the
  reviewer does, so the plugin's hooks find no project and trace nothing; `CLAUDECODE` and
  `CLAUDE_CODE_ENTRYPOINT` inherited from the session that started the daemon are removed.
- 🟧 **Which `claude`:** `DRILLMASTER_CLAUDE`, as for the reviewer (`env.ts`), else `claude` on the
  PATH. Missing, or older than the version step 1 finds it needs: the chat says so and how to fix
  it, before Owner types (`GET .../chat` gives `{available: false, why}`).
- 🟧 **Stream to the viewer:** the daemon turns `claude`'s stream-json (text pieces, tool calls,
  tool results) into server-sent events on the chat POST's response; the viewer draws them. No
  AI SDK packages are added.
- 🟧 **On when the reviewer is on.** The chat is built in `env.ts` beside the reviewer: on when
  `DRILLMASTER_REVIEWER` is unset or `claude`, a scripted chat with `scripted:<file>` (its own
  answers kind in the file), off with `none`. Off: Owner's line is not stored, and the box says
  how to turn it on.
- 🟧 **Its instructions:** Drillmaster talks with Owner about the Drillmaster workflow only; it
  calls `workflow_stage show` at the start of each turn (accepted: when a question or a hand-in
  waits, that reads Owner's new line first, one reviewer call); it proposes one change at a time
  and asks "Do you want to change the Drillmaster workflow: <change>?"; it never stages a change
  Owner has not asked for; a refusal means it asks Owner; it hands in only when Owner asks, and
  applies only after Owner's yes naming the hand-in; "stage" about files or commits is git, not
  the workflow. A test checks the prompt says each of these, and names the Drillmaster workflow
  wherever it says stage or change (round 14's rule).

### The daemon knows the project's folder
- 🟧 Today the daemon is started with only `--key`, and learns a folder only from a hook. It is
  started with `--dir <the work folder>` as well (`serverCommandFor`, from `ProjectToServe`), and
  keeps the last folder a hook came from. With neither (an older daemon.json), the chat says to
  open a Claude Code session in the project once.

### Owner's lines in the chat are Owner's own words
- 🟧 **A new event, `viewer_chat_line {by: 'owner' | 'drillmaster', words, turn, ...}`**. Owner's
  line is stored before the turn starts; Drillmaster's reply when the turn ends (also a stopped
  or failed one, marked so), naming the tool calls it made. A line is at most 4,000 characters.
  ("Chat" alone already means a session's conversation in Drillmaster: `decided_in_chat`,
  `via: 'chat'`.)
- 🟧 **Stored in its own folder,** `<folder>/chat/<writer>.jsonl` (`eventFolder`). Drillmaster's
  reply is a publish moment, so the conversation reaches other machines once per turn, at the
  next sync (about 5 minutes).
- 🟧 **`ownerWordsIn` reads them** as it reads a session's prompt and Agent's message: Owner's
  line is an Owner line, Drillmaster's reply an Agent line. Used lines, quotes and their checks
  work on chat lines unchanged: they go by event id and place in the line.
- 🟧 **Each line says where it was said.** `OwnerWords` gets `where` (`viewer chat`, or the
  session), the reviewer's prompt prints it, and the Agent lines kept before an Owner line are
  those said in the same place. So a yes in the chat answers Drillmaster's question, not one
  Agent asked in a session at the same moment.
- 🟧 **What the chat decides is marked:** `via: 'viewer'` on the `change_staged`, `stage_asked`
  and `stage_decided` it leads to, and the sand band says "Drillmaster asks:" for its question.
- 🟧 **Only for the workflow.** Chat lines count only in the windows that run "since an event"
  (staging, hand-in, drop), never in a work item's window: they never decide a gate or a skip.
  They are not Owner inputs, retrospective inputs, measures or friction, and a chat line naming
  an upgrade command does not move the pin.
- 🟧 **Drillmaster's own lines never count**, as Agent's don't.

### Two readings of one yes
- 🟧 Today `readOwnerWords` reads Owner's words outside the project lock and decides inside it on
  what it read. With the chat and a session (or two tool calls of one turn) reading at once, one
  yes could stage two changes. Readings of Owner's words are serialised per project (a lock of
  their own, not the project lock), so the second reading sees the first's `change_staged` and
  the used-line rules apply to it.

### Only Owner writes in the chat
- 🟧 **Every POST is guarded against web pages** (Owner: "as long as it works from localhost
  etc"): a request with an `Origin` that is not the daemon's own (`http://127.0.0.1:<port>` or
  `http://localhost:<port>`) is refused, the `Host` must be one of those (no DNS rebinding), and
  the body must be `application/json` (so another site's request is preflighted, and the daemon
  answers no preflight). This covers `/hooks/*`, `/tools/call`, `/projects/*` and the chat. The
  hook client and the MCP shim already send JSON without an `Origin`, so they still work; the
  viewer's dev proxy rewrites `Origin` and `Host` to the daemon's.
- 🟧 **Programs running as Owner are trusted, as is usual** for a local server (Jupyter, the VS
  Code server): the operating-system user is the boundary. The plan says so, and so does the
  README.
- 🟧 **A tripwire against Agent**, on top: Drillmaster sees Agent's commands through the hooks.
  When a session's Bash or WebFetch call names the daemon's chat or hook routes (its port and
  `/chat` or `/hooks/`), Drillmaster notes the call (PreToolUse) until it ends (PostToolUse). A
  chat line or prompt that arrives while such a call is open is stored marked, never counts as
  Owner's words, and Drillmaster files a complaint naming the call. It is an alarm, not a lock:
  a disguised command can pass it.

### One turn at a time
- 🟧 **One turn per project**, kept apart from the project lock (the turn's tool calls take that
  lock). A line sent while Drillmaster answers is refused (409, "still answering").
- 🟧 **Stop** ends the `claude` process; tool calls already running in the daemon finish. The
  turn ends, and the next line is taken, only when the process has exited and every call marked
  with the turn has settled. The reply is stored then, marked stopped, naming what the late calls
  did. What was staged stays staged.
- 🟧 **A closed or reloaded page doesn't stop the turn** (Owner's choice). `GET .../chat` gives
  the conversation and `answering: true`, and the reloaded box waits; it shows the reply when the
  turn's line is stored.
- 🟧 **The conversation comes from the events, not the browser.** The viewer sends only Owner's
  new line; the turn reads the last 40 chat lines.
- 🟧 **A hand-in takes as long as its review** (up to two tries of 300 s), inside the turn; the box
  says it waits on Drillmaster's review.

### Not in this round
- 🟧 Running a retrospective from the chat, a work item's issue, gates and skips, chat lines as
  retrospective or friction inputs, Linear or GitHub issues as a tracker, and buttons: the viewer
  writes only through the chat.

## Build steps

🟧 Each step ends in one commit, with `npm run typecheck` and `npm test` green in `server/`, and
`npm run test:viewer` green for step 6.

### 0. 🟧 Plan
- 🟧 `docs/plans/round-18.md`, row in `docs/plans/README.md`.

### 1. 🟧 A turn runs end to end
- 🟧 A spike first, in a temp sandbox: `claude -p` with the flags above and the shim limited to two
  tools stages a change on a seeded "yes", streams text and tool events, leaves no `work_trace`
  in the project, and the earliest `claude --version` it works with is noted. If it can't be made
  to work, this step stops and Owner hears why before anything else.
- 🟧 `src/mcp/shim.ts`: `DRILLMASTER_TOOLS` and `DRILLMASTER_CHAT_TURN`. Tests first,
  `test/mcp/shim.test.ts`: it lists only the named tools, and passes the turn on.

### 2. 🟧 Guard every POST; the daemon's folder
- 🟧 `daemon/http.ts`: one guard for every POST (Origin, Host, JSON). `projectServer.ts`,
  `daemon/main.ts`: `--dir`. `viewer/vite.config.ts`: the proxy rewrites Origin and Host.
- 🟧 Tests first, `test/api/api.test.ts`: per POST route, another `Origin`, another `Host` and
  `text/plain` are refused and store nothing; no `Origin` (the hook client), and the daemon's own
  at 127.0.0.1 and at localhost, pass. `test/unit/project-server.test.ts`: `--dir` passed.

### 3. 🟧 Owner's words in the chat; two readings
- 🟧 `core/events.ts`: `viewer_chat_line`, `via: 'viewer'`. `core/repositoryLayout.ts`: the
  `chat` folder; the reply a publish moment. `core/ownerWords.ts`: chat lines in "since an
  event" windows only, `where`, Agent lines of the same place. `core/review.ts`: `where` in the
  prompt. `app.ts`: readings serialised per project.
- 🟧 Tests first:
  - `test/unit/owner-words.test.ts`: a chat yes is an Owner line, Drillmaster's reply the Agent
    line before it; chat lines are in no work item's window; used lines on a chat line; a session
    asks A and the chat asks B, then a chat "yes": the Agent line before it is B's.
  - `test/unit/review.test.ts`: `where` in the prompt.
  - `test/api/stage.test.ts`: a yes in the chat stages the edit Agent asked about in a session,
    and the other way round; "yes to hand-in N" in the chat approves it; two readings at once on
    one yes stage one change.
  - `test/api/gates.test.ts`: a chat line at a work item's Owner gate decides nothing.
  - `test/unit/repository-layout.test.ts`: the `chat` folder, the publish moment.
  - `test/unit/owner-inputs.test.ts`, `test/unit/retro.test.ts`, `test/api/pin-hold.test.ts`:
    chat lines are no Owner input, no retrospective input, and don't move the pin.

### 4. 🟧 The tripwire
- 🟧 `core/hooks.ts`, `core/state.ts`: Bash and WebFetch calls naming the daemon's chat or hook
  routes, open from PreToolUse to PostToolUse; a line arriving then is stored marked and a
  complaint filed.
- 🟧 Tests first, `test/unit/hooks.test.ts`, `test/api/stage.test.ts`: a `curl` to the chat route
  during an open call: the line is marked, stages nothing, and a complaint names the call; a
  prompt posted to `/hooks/UserPromptSubmit` the same way counts for nothing; an unrelated Bash
  call marks nothing.

### 5. 🟧 The chat turn and its route
- 🟧 `ports.ts`: a `ChatAgent` port (the system prompt, the messages, the MCP config, a signal;
  a stream of text, tool call and tool result pieces out). `adapters/claudeChat.ts`: the real
  one. `adapters/reviewers.ts`: a scripted one that calls the daemon's tools as scripted and
  streams scripted text, and an unavailable one. `env.ts`: built beside the reviewer.
- 🟧 `core/chat.ts`: the system prompt and the turn's messages from the chat lines.
- 🟧 `app.ts`: `viewerChat(projectKey, words)`: stores Owner's line, runs the turn, one turn per
  project, stop, the reply stored when the process and its calls have settled.
- 🟧 `daemon/http.ts`: `GET /api/projects/<id>/chat` (the conversation, `answering`,
  `available`), `POST` (a line; the turn streamed back), `POST .../chat/stop`.
- 🟧 Tests first, `test/api/viewer-chat.test.ts` (scripted chat, scripted reviewer): Drillmaster
  proposes and the edit waits; Owner's yes then stages it; it stages nothing Owner did not ask
  for, and nothing on "stage my changes"; hand in, "yes to hand-in N", apply; a second line while
  answering is refused; stop during a hand-in review that resolves later keeps the slot until it
  settles, and the reply names it; a closed response leaves the turn running; the reviewer off:
  nothing stored, the answer says how to turn it on; a line over 4,000 characters is refused;
  the chat right after the daemon starts, with no hook yet, uses `--dir`.
  `test/unit/chat.test.ts`: the system prompt says each rule and names the Drillmaster workflow.

### 6. 🟧 The viewer
- 🟧 `viewer/src/views/workflow/ChatPanel.tsx` beside the stages in `views/ProcessPage.tsx`: the
  conversation from `GET .../chat`, the reply streamed in, `Markdown` for Drillmaster's words, a
  line per tool call, stop, waiting while answering (also after a reload), "waits on Drillmaster's
  review" during a hand-in, the box closed with the reason when the chat is off.
- 🟧 Tests, `test/viewer/viewer.spec.ts`, on the real route with the scripted chat in the fixture
  server (`test/viewer/global-setup.ts`), so Chromium's own `Origin` and `Host` meet the guard: a
  line sent shows, the reply streams in, the after view updates when a change is staged, the box
  waits while answering and after a reload; at 800 and 1440 wide.

### 7. 🟧 Docs, version
- 🟧 `README.md` (the chat, what it may do, the reviewer switch, the model, `DRILLMASTER_CLAUDE`,
  the guard and who is trusted), `skills/retrospective/SKILL.md` and `skills/open/SKILL.md` (Owner
  can also talk with Drillmaster on the process page).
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

### Every way the chat could change the workflow without Owner
- 🟧 Each a test ending with nothing staged: Drillmaster stages on its own; Drillmaster's own line
  says yes; a line from another origin or host, or as `text/plain`; a line Agent's traced command
  posted; a chat line at a work item's gate; "stage my changes" in the chat; one yes read twice at
  once.

### A real run
- 🟧 Sandbox: `node server/scripts/sandbox.mjs create <dir> --seed`, `start <dir> --reviewer
  claude`, in a temp folder with its own `DRILLMASTER_HOME`. Never C:\repo\Keeper, Owner's real
  ~/.drillmaster, or another of Owner's projects.
- 🟧 In the sandbox's viewer (Playwright, the real `claude`): ask for a change; Drillmaster asks;
  say yes; the change is staged and the after view shows it; ask to hand in; "yes to hand-in 1";
  apply; the workflow version moves. "stage my changes" stages nothing. Stop a reply; reload
  during one. No `work_trace` from the chat's `claude` lands in the project. Then a session in
  the same sandbox sees the staged change, and its "yes" answers Agent's question, not
  Drillmaster's.
- 🟧 What the run finds is fixed on the PR, and the run repeated, before Owner is told.

### Review
- 🟧 `/code-review` on the built diff; its findings fixed or answered in the PR.

### Owner's turn
- 🟧 A fresh sandbox, and a test guide in the PR: open the process page, ask for a change, say
  yes, watch it staged, hand in, approve, apply; stop a reply; then start the sandbox with
  `--reviewer none` and see the chat say so. The guide ends with how to stop and remove the
  sandbox.

### The issue
- 🟧 PR with `Closes #41`, stacked with `gh stack` on any open PR that touches the same code or
  version (#39's). Each of the issue's checkboxes ticked with the commit or test that built it.
