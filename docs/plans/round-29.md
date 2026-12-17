# Round 29: token usage and cost per work item, for Agent and for Drillmaster (issue #69)

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟧 not built, new or
changed since the version Owner last saw; 🟩 built.

## Summary: what changes for you

- 🟩 **Drillmaster counts what the work costs.** It reads the tokens Agent's sessions and their
  subagents used from Claude Code's own transcripts, and the tokens of its own reviewer calls from
  the `claude` CLI, and books them on the work item the session was on. Tokens spent outside a
  work item are not counted (Owner).
- 🟩 **Four new counted measures** on every workflow version's scoreboard: Agent's tokens and cost
  per item, and Drillmaster's tokens and cost per item.
- 🟩 **A work item's page shows its total**, split into Agent and Drillmaster, by model and by
  kind of token; the project shows a running total over its work items.
- 🟩 **Cost is the list price** of the tokens (what the API would charge), also on a subscription.

## Background

Builds on round 27 (issue #66, PR #67, 0.24.0, open): per-version scoreboards built from
`measureDeliveredItems` and its `COUNTED_MEASURES`. Round 24 (#54): a session holds one work item
at a time, and its traces go on the item in `state.sessions[id].work_item_id` (also after the item
is delivered: "what Owner asks for on it still counts on it"). Round 28 (#68, in refinement)
changes how events are stored; this round adds ordinary events and does not depend on it.

## What Claude Code really writes (checked)

Checked on Claude Code 2.1.350 with a throwaway project in this session's scratchpad (`claude -p`,
project hooks that dump every payload): a haiku run with one Bash call and one general-purpose
subagent; the same session resumed; the same session forked (`--resume --fork-session`); and a
sonnet run. Never Owner's real transcripts or `~/.drillmaster`.

- 🟩 **`transcript_path`** is in every hook payload (SessionStart, UserPromptSubmit, Pre/PostToolUse,
  Stop, SubagentStart, SubagentStop, SessionEnd): the session's own file,
  `~/.claude/projects/<folder slug>/<session_id>.jsonl`. Tool hooks inside a subagent carry the
  parent's `session_id` and `transcript_path`, plus `agent_id` and `agent_type`.
- 🟩 **Subagents write their own transcript**: `<dir of transcript_path>/<session_id>/subagents/
  agent-<agent_id>.jsonl` (next to a `.meta.json` and a `.prefix.json`). `SubagentStop` gives it as
  `agent_transcript_path`. The main transcript holds none of the subagent's replies. A subagent
  launched in the background ended after the main `Stop`, so its tokens were not there at `Stop`.
- 🟩 **Usage per reply:** each `type: "assistant"` line has `message.id`, `message.model`,
  `requestId`, `timestamp`, `isSidechain` (and `agentId` in a subagent file) and `message.usage`:
  `input_tokens`, `output_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens`,
  `cache_creation: {ephemeral_5m_input_tokens, ephemeral_1h_input_tokens}`,
  `server_tool_use: {web_search_requests, web_fetch_requests}`, `speed` (`standard` or `fast`),
  `service_tier`, and `iterations` (one entry each in the probe). Cache tokens are reported apart,
  and cache writes are split by lifetime (5 min and 1 h are priced differently).
- 🟩 **One reply, several lines:** Claude Code writes one line per content block (thinking, text,
  tool_use), each with the same `message.id` and the same usage, with timestamps that can straddle
  the tool's PreToolUse hook. Counting lines counts a reply two or three times; counting once per
  `message.id` is right.
- 🟩 **The sums match Claude Code's own:** main file plus subagent file, once per `message.id`,
  give exactly the run's `modelUsage` (input 10, output 719, cache read 150,869, cache write
  61,105 split 41,064 5m / 20,041 1h).
- 🟩 **Prices follow per model and kind:** Claude Code's `costUSD` is reproduced exactly from list
  prices: Haiku 5.5 ($0.10 / M input, output 5x, cache read 0.1x, 5m write 1.25x, 1h write 2x)
  gives 0.01101039; Sonnet 5.5 ($2 / M input, $10 output, cache read $0.10, i.e. 0.05x, 1h write
  2x) gives 0.053985. So the cache-read factor differs per model: the table must hold each price.
- 🟩 **Claude Code's own cost** is written to the transcript as a `type: "cost-state"` line
  (`totalCostUSD`, `modelUsage` per model with `costUSD`), seen at the end of each `-p` run,
  covering the subagents, and cumulative over a resume. It is per session, not per reply.
- 🟩 **Resume keeps the session:** `--resume` keeps the `session_id` and appends to the same file.
- 🟩 **A fork copies history:** `--fork-session` makes a new `session_id` and a new file that holds
  copies of the earlier replies, with the same `message.id`, usage and original timestamps (and a
  `derived-from` line naming the parent `via: "fork"`). Its `cost-state` and `modelUsage` include
  the copied history.
- 🟩 **Transcripts are big:** 436 KB for that tiny session, 95% of it `attachment` and
  `api-request-*` lines; the assistant lines are 14 KB. Reading must start where the last read
  stopped and only parse the lines it needs.
- 🟩 **The reviewer's JSON:** `claude -p --output-format json` returns `total_cost_usd`,
  `modelUsage` (per model: tokens by kind, `costUSD`, `costBasis: "list"`) and a top-level `usage`
  that is only the last reply's (not the call's total). The reviewer runs with
  `--no-session-persistence` and `CLAUDE_PROJECT_DIR` set to the temp folder
  (claudeReviewer.ts:36-55), so it writes no transcript and the plugin's hooks never trace it: its
  tokens are not counted twice.
- 🟩 **Not checked:** Opus prices (from Anthropic's price list, not reproduced), Sonnet's 5m cache
  write price (the probe wrote only 1h), the Haiku long-prompt
  tier (no reply went over 100K), when an interactive session writes `cost-state` (likely at exit
  only; a crashed session writes none), and what `usage` holds when `iterations` has several
  entries.

## Decisions

### Agent's tokens, from the transcripts

- 🟩 **D1. When Drillmaster reads.** After the hook has answered (in the background, never delaying
  the hook): on `Stop`, `SubagentStop` and `SessionEnd` (a new entry in hooks.json and
  `HOOK_EVENTS`; it records a `work_trace` like the others). Each read covers the session's own
  transcript and every `agent-*.jsonl` in its `subagents` folder (one `stat` each, compared with
  its mark; only grown files are read), so a background subagent that never sent `SubagentStop` is
  still counted at the next read. On `SessionStart`, Drillmaster also reads every transcript it
  knows (D3) whose file grew since its last read, so a session that crashed is counted at the next
  session start in the project, also after a restart.
- 🟩 **D2. Only what was added.** Each transcript has a read mark: the byte offset after the last
  whole line read, the id of the last reply counted and the usage counted for it.
  - A read starts at the mark, stops at the last newline (a half-written line waits for the next
    read) and reads in chunks of at most 8 MB, looping chunk by chunk until it reaches the last
    newline; each chunk is committed on its own mark (D4), so the lock is held only briefly and a
    long file is still read to its end in one trigger. It parses only lines that contain
    `"type":"assistant"`, checking the parsed `type`.
  - A reply is counted once per `message.id`, at the timestamp of its first line. When more lines
    of the last counted reply follow, only the increase over the usage counted for it is added.
  - Skipped: replies with model `<synthetic>` or no usage (Claude Code's error and interrupt
    lines); `isSidechain: true` lines in a session's own transcript (Claude Code 2.1 writes
    subagents apart; older versions put them in the main file); and replies dated before the
    session's `session_registered` (a fork's copied history, as checked above; a session registered only at a later hook, because
    no server ran at its start, loses its replies before that).
  - Replies while the session was on no work item (D5) are read past and not counted (Q5).
  - The first read of a transcript without a mark starts at 0. A file shorter than its mark
    (rewritten) restarts the mark at its end and counts nothing.
  - The mark is kept in the events (D4), so it holds across restarts.
- 🟩 **D3. Where the transcript is** (Q4: in the events). When a hook payload names a
  `transcript_path` the log does not yet hold for its session, the hook's own lock turn records
  `session_transcript {session_id, path}` with its trace (it goes to `sessions/` in the Drillmaster
  repository, as `session_registered` does). Subagent files are found from it. The session-start
  sweep takes every session with a path that exists on this machine, that was active in the last
  7 days, and whose last read did not already reach the end of its files after its `SessionEnd`; a
  path from another machine is simply not there. A path is accepted only as
  `<dir>/<session_id>.jsonl` for the payload's own `session_id`, and a subagent file only as
  `<dir>/<session_id>/subagents/agent-<id>.jsonl`; each must stat as a regular file.
- 🟩 **D4. One event per read, committed only on its own mark.** Reading and parsing happen
  outside the project lock (hooks wait on it with a 4 s timeout, scripts/hook.mjs). Then, in one
  lock turn, Drillmaster checks that the transcript's latest mark in the log is still the offset
  the read started from; if not (another read, or another server during a handover, got there
  first), the result is dropped and the read runs again from the new mark. Otherwise it appends
  one event:
  `tokens_used {session_id, transcript: "session" | "agent-<agent_id>", read: {from, to,
  last_message_id, last_usage}, parts: [{work_item_id, closed, first_at, last_at, usage}],
  work_item_id?}`
  - `usage`: per `model` and `speed` (and `tier: "long"` for Haiku 5.5 replies whose prompt went
    over 100K), `{input, output, cache_write_5m, cache_write_1h, cache_read, web_search_requests,
    replies}`.
  - One part per `(work_item_id, closed)` the read found, usually one.
  - Top-level `work_item_id` is the part's item when every part has the same one, else null; so it
    goes to that item's events in the Drillmaster repository, otherwise to `drillmaster/`. Not a
    publish moment: it goes with the next one. A read that counted no reply on an item writes an
    event with no parts only to move its mark, when it read past more than 1 MB (so a long stretch
    outside items is not re-read).
  - Per transcript the fold keeps the latest mark: per `(session_id, transcript)`.
- 🟩 **D5. Which item a reply goes to.** The item the session was on at the reply's timestamp, as
  its traces go. The fold keeps per session a history `[{at, work_item_id}]`, appended wherever
  `session.work_item_id` changes (take-up in a call or by `session_bound`, stop, taken over), and
  per item its first closing time (closing.ts: the first closing wins). A reply before any entry,
  or while the session is on none, is not counted. A subagent's replies go where its parent
  session was. `closed` says the item was delivered or abandoned before the reply. A reply is
  booked by what the log knows at the time of the read: a take-over that arrives later by import
  from another machine does not move it.
- 🟩 **D6. No comparison with Claude Code's own figure.** Claude Code's `cost-state` is per session
  and holds the work outside items that Drillmaster does not count (Q5), so it is not recorded or
  shown. The price table is checked against Claude Code's figures in tests instead (D9).

### Drillmaster's own tokens, from the reviewer

- 🟩 **D7. The reviewer reports usage.** `ReviewResult` gains `usage?: ReviewerUsage` (per model:
  the same token kinds as D4, plus Claude Code's `costUSD`; and `total_cost_usd`), read from
  `modelUsage`, never the top-level `usage`. A failed attempt whose output still parses keeps its
  usage; a timeout or a crash has none (`unknown_attempts` counts them). `ClaudeReviewer.review`
  throws a `ReviewerFailure` carrying the usage of the failed attempts. The scripted and
  unavailable reviewers report none (`ScriptedReviewer` may be given usage per answer in tests).
- 🟩 **D8. The event, on every path.** Right after `review()` settles, before its answer is parsed,
  Drillmaster records `reviewer_used {kind, work_item_ids, key?, usage, unknown_attempts,
  failed}` in its own lock turn (with no single `work_item_id`, every `reviewer_used` goes to
  `drillmaster/` in the Drillmaster repository; readers go by `work_item_ids`), whatever the call then does with the answer: also for a gate or
  skip decided meanwhile, an abandoned item, an answer that does not parse, and a stage review
  that fails (today it throws before any lock, app.ts:2025-2030). One helper wraps
  `ports.reviewer.review` for all six call sites. The item:
  - gate, skip and measures calls name their item; measures judging after delivery counts on it;
  - labels: on the item at a gate or skip. At `work_item_start` the item does not exist yet
    (app.ts:2137-2160): the start's `reviewer_used` carries `key` and empty `work_item_ids`, exactly
    like its `labels_checked`, and is booked by the join `labelRecordsOf` already makes for a
    start's label records (review.ts:330-345: the item whose start gives that key, started next
    after them, after the previous start with that key), factored into one helper both use. So the
    calls of a start that was refused and then retried go on the item it finally made, as its label
    records do; a start no item joins (`recordsOfNoItem`) is not counted;
  - Owner's words: `work_item_ids` names the items whose questions it read; the event keeps the
    whole usage once, and readers book an equal share on each item named. A reading only about the
    staged change names none and is not counted; a mixed one is shared by its items alone;
  - the stage review: outside work items, so recorded but not counted (Q5).

### Cost

- 🟩 **D9. Prices.** A price table in code (`core/prices.ts`): per model id, $ per million input,
  output, cache read, cache write 5m and 1h tokens, and per thousand web searches; the fast-mode
  factor; Haiku 5.5's long-prompt prices. The list prices of the models Claude Code uses (the
  Opus, Sonnet, Haiku and Fable lines of 4.x and 5.x). Cost is computed when it is shown, from the
  stored tokens, so a corrected price applies to the past too. A model not in the table keeps its
  tokens and shows "cost not known for <model>". The prices are checked in tests against Claude
  Code's own `costUSD` (Q3).

### What Owner sees

- 🟩 **D10. Four counted measures** in `COUNTED_MEASURES`: `agent_tokens_per_item`,
  `agent_cost_per_item` (USD), `drillmaster_tokens_per_item`, `drillmaster_cost_per_item`.
  - They are summed apart from `zeroCounts`, by each `tokens_used`'s `parts` (not its top-level
    `work_item_id`, which is null when a read spans two items), and ahead of both the
    no-work-item skip (measures.ts ~159) and the `deliveredAt` guard (~162), since both events
    arrive after the delivery: the
    delivering turn's `tokens_used` at that turn's `Stop`, the measures call after delivery.
    Agent's sum takes the parts with `closed: false` (Q1); Drillmaster's takes every
    `reviewer_used` booked on the item, also after delivery.
  - An item has no value (not 0) for a measure, so it is left out of that average, when: it was
    started by a Drillmaster before this round (its `work_item_started.drillmaster_version` is
    below this release's version, fixed in D12); for Agent, no `tokens_used` was booked on it; for
    a cost, one of its replies or calls has a model not in the table; for Drillmaster, one of its
    calls has `unknown_attempts` (a reviewer timeout). An item with no reviewer call at all has a
    true 0 for Drillmaster. The scoreboard says how many items each rule left out.
  - The scoreboard says on how many items each rests, as for judged measures. Cost averages keep 4
    decimals (`averageMeasure` rounds to 2, which shows cheap items as $0.00); shown as dollars
    with 2 decimals, or cents under a dollar; tokens in thousands.
  - `workflow.ts:189` already refuses a workflow defining a measure under a counted name; a test
    checks the four names.
  - Tokens are all tokens: input, output, cache writes and cache reads (Q2). The events keep them
    by kind and model, so cost is priced per kind.
- 🟩 **D11. Pages and tools.**
  - Every reader of `tokens_used` (item page, project total, measures) goes by its `parts`. The
    item's folder in the Drillmaster repository does not hold a read that spanned two items (it
    goes to `drillmaster/`); the figures do not depend on the folder.
  - The item page (`workItemPage.ts`, viewer `WorkItemPage`): the item's tokens and cost, Agent and
    Drillmaster, by model and by kind (input, output, cache write 5m and 1h, cache read); the part
    after delivery apart; and
    "partial: started before Drillmaster counted tokens" for such items. The existing estimate in
    the gathered timeline ("~k tok", timeline.ts `formatTokens`) is labelled "estimated from the
    text" so it is not taken for the counted figure.
  - The project: a running total over its work items, Agent and Drillmaster, after-delivery parts
    included (as on the item pages). Shown on the viewer's
    work items page header and in `workflow_get`'s overview.
  - Scoreboards (changes page, its label map in ChangesPage.tsx, `workflow_get`, the retrospective
    summary) show the four measures like the others.
  - The item timeline (server views.ts and viewer timeline.ts, whose default case shows unknown
    events) shows neither `tokens_used` nor `reviewer_used` nor `session_transcript`.

### Release

- 🟩 **D12. Version and stack** (Owner: build after #66, stacked with #68; the Dispatcher's order).
  0.26.0, PR against #68's branch (0.25.0, itself against #67's, 0.24.0). The build starts only
  when #68's PR exists and its branch is merged into this one (a merge, never a rebase).

## Owner's answers

- 🟩 **Q1. Tokens after delivery.** Owner: Agent's measures count up to delivery, like minutes and
  tool calls; the item page shows the rest as "after delivery". Drillmaster's measures judging
  after delivery counts in its measure.
- 🟩 **Q2. What "tokens" counts.** Owner: all tokens, cache reads included, with the kinds kept so
  cost is exact (D4, D10, D11).
- 🟩 **Q3. Where prices come from.** Owner: the table in code (D9).
- 🟩 **Q4. Keeping the transcript paths.** Owner: in the events (D3), so a crashed session is
  counted after a restart too. The paths go into the Drillmaster repository, as
  `project_initialized.dir` already does.
- 🟩 **Q5. Work outside work items.** Owner: "stuff outside work items should not be counted". A
  session is on an item from its take-up until it takes up another or stops it; a delivered or
  abandoned item stays the session's item (so Q1's after-delivery replies are on it). The
  reply that calls `work_item_start`, research before it, replies after `work_item_stop`, and
  Drillmaster's calls outside items (the stage review) are not counted; there is no project share
  (D5, D6, D8, D11).

## Build order

Tests first in each step.

1. 🟩 **The transcript reader** (`core/transcripts.ts`, pure: bytes and mark in, replies and new
   mark out; an adapter port to stat and read a byte range): D2's offsets, cap, half lines, the
   per-id count and the increase, the prefilter, the skips.
2. 🟩 **The fold** (`state.ts`): the session history, each item's closing time, the latest mark per
   `(session, transcript)`, each session's transcript path; `tokens_used`, `session_transcript`
   and `reviewer_used` in
   `events.ts`, the fold and `repositoryLayout.ts`.
3. 🟩 **Reading after hooks** (D1, D3, D4): `SessionEnd` in hooks.json and `HOOK_EVENTS`; the path
   check and `session_transcript`; the background read per transcript outside the lock, the commit on its
   mark, the subagents folder, the session-start sweep.
4. 🟩 **The reviewer's usage** (D7, D8): `ClaudeReviewer` reads `modelUsage`, `ReviewerFailure`;
   the wrapping helper and `reviewer_used` at all six call sites in app.ts.
5. 🟩 **Prices and measures** (D9, D10): `prices.ts`; the four counted measures, their sums and
   when they have no value; scoreboard formatting.
6. 🟩 **Pages** (D11): item page and project total on the server and the viewer; `workflow_get`;
   timeline filters; the estimate's label.
7. 🟩 **Docs, skills and release:** README (measures, what is read, that cost is list price, that
   tokens outside work items are not counted), concept skill (the four measures), PRODUCT.md,
   `docs/plans/README.md` row 29, the version, the bundle.

## Tests

- 🟩 Reader (unit, fixtures cut from the probe's transcripts, ids changed): counts a reply once over
  its lines, at its first line's time; continues from a mark; a reply split over two reads is
  counted once, with a later usage increase added; a half line waits; a file over 8 MB is read to
  its end in one trigger, one commit per chunk; a shorter file counts nothing; non-assistant lines, `<synthetic>` replies and
  sidechain lines are skipped; a fork's copied replies (dated before the session registered) are
  not counted; cache 5m / 1h, web searches, fast speed and the long tier land in their keys.
- 🟩 Attribution (unit): replies before and after a take-up (in a call, and by `session_bound`) in
  one read go to the old and the new item; replies before the first take-up and after a stop are
  not counted; a take-over moves them off; a subagent's replies go to the parent's item; `closed` after the first closing.
- 🟩 Hooks (api, temp transcripts on disk): `Stop` records `tokens_used` with its mark; a second
  `Stop` reads only what was added; a subagent file is read at `SubagentStop` and at the next
  `Stop`, counted once; a session that never stopped is read at another session's start, also
  after a restart (from `session_transcript`); the sweep skips ended and old sessions and paths
  not on this machine; `session_transcript` is written once per session and path; the hook answers before the read ends; two reads of one
  transcript at once count once; two app instances on one store (a handover) count once; an
  append that lands between a read and its commit makes the read run again; a path outside the
  allowed shapes is not read.
- 🟩 Reviewer (unit, a fake `claude` command printing recorded JSON): usage from `modelUsage`, not
  `usage`; a failed attempt with JSON keeps its usage; a timeout counts as unknown;
  `ReviewerFailure` carries it. (api, scripted reviewer with usage): each kind records
  `reviewer_used` on the right items (an Owner's words reading over two items shares evenly; the
  stage review counts on none), also for a superseded gate, a skip decided
  meanwhile, an unparsable answer, a failed stage review, and labels at a start (booked on the new
  item), a refused start followed by an accepted one with the same key (both on that item, as its
  label records are), a start given up (counted nowhere); `startRecordsOf`, `recordsOfNoItem` and
  the item page's label records are unchanged by the new events.
- 🟩 Prices (unit): the probe's Haiku 5.5 and Sonnet 5.5 tokens give Claude Code's `costUSD` to
  1e-9; the fast factor; the long tier (from the table, marked as not checked against Claude
  Code); an unknown model has tokens and no cost.
- 🟩 Measures (unit): one `tokens_used` whose parts cover two items books each part on its item,
  on the item page and in the measures; tokens are all kinds summed; the four values per delivered item, with the delivering turn's
  `tokens_used` and the measures call both after `work_item_delivered`; after-delivery replies
  follow Q1; each no-value case of D10 leaves the item out; a true 0 for no reviewer call; items
  started before this round have none; cost averages keep 4 decimals; a workflow defining one of
  the four names is refused.
- 🟩 Pages (unit and Playwright): the item page's totals, its split by Agent and Drillmaster, model
  and kind, and "partial"; the project total is the sum of its items; the timeline shows none of the three
  events; the demo and fixtures carry them.
- 🟩 `npm run typecheck`, `npm test`, `npm run test:viewer`, `npm run bundle` before the push; a test
  that fails once is fixed at its cause and run repeatedly.

## Verification

- 🟥 A sandbox (`server/scripts/sandbox.mjs`, `--reviewer claude`) on this PR's build. Owner's
  guide: do some research, then start an item, let Agent run a subagent, pass a Drillmaster gate,
  deliver, ask for one correction, then end the session (`/exit`). The item page shows Agent's and Drillmaster's tokens
  and cost, by model and kind, with the correction under "after delivery"; the research before the
  start is counted nowhere; the project total is the item's; the scoreboard shows the four measures
  on one item. Then start a second item in a new session and close its window mid-turn; restart the
  sandbox's server (`node server/scripts/sandbox.mjs stop`, then `start`) and open a new session:
  the closed session's replies on its item appear.
