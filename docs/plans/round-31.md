# Round 31: everything Drillmaster records can be queried by Agent, for the retrospective (issue #74)

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟧 not built, new or
changed since the version Owner last saw; 🟩 built.

## Summary: what changes for you

- 🟧 **One new read-only tool, `drillmaster_log`**, lets Agent read the project's whole record:
  every gate hand-in and verdict, skip, report, label check, Owner's chat words, Agent's end-of-turn
  messages, tool calls and their failures, post mortems, judged measures, tokens, reviewer calls,
  workflow versions and their staged changes and hand-ins, and past retrospectives. It filters by
  kind, work item, step, rule, workflow version, session, time and words; it pages; it counts.
- 🟧 **Answers stay small.** Every answer is at most about 40,000 characters (about 10,000 tokens):
  long texts are cut and say so, pages carry a cursor, and counting answers carry no texts.
- 🟧 **`work_item_status` says more about one item**: its tokens and cost, its measure values and
  judged occurrences, and Agent's post mortem in full.
- 🟧 **The retrospective digs with evidence.** `workflow_retrospective({})` names the window to
  query, and the retrospective skill gives Agent the query for each question it must answer.
- 🟧 Nothing changes in the viewer, in what is recorded, or in how it is stored.

## Background

- Since #59 (round 25) a project's events and folded state are held in memory (`ProjectLog`), and
  views of them are cached per log version (`ProjectLog.page`, `App.pageOf`).
- Since #68 (round 28, 0.25.0) the Drillmaster repository is the only lasting store. `ProjectLog`
  loads every event the clone has, on main and on every item branch, local and fetched
  (`RepositoryPublisher.localEvents`, `readJsonlEntries`), plus the local buffer. A project whose
  log did not load answers every call with the not-loaded refusal (503). So **every recorded
  event is in memory whenever a tool can answer at all**: there are no "items that are not
  loaded". The only recorded things that are not events are the artifact files (bytes under
  `items/<id>/artifacts/`) and the workflow version files, whose content is in the events too.
- Since #66 (round 27, 0.24.0) the retrospective only analyses and proposes, from a summary built
  by code (`retroSummary.ts`), capped at 30 lines per list. Amendment A of round 27: nothing
  shows legacy records (experiments, old findings, plans and proposals, Drillmaster post mortems'
  keep and change, complaint groups, friction from before 0.4).
- Since #69 (round 29, 0.26.0) tokens are recorded per transcript read (`tokens_used`) and per
  reviewer call (`reviewer_used`), and four token measures are on every scoreboard.
- Round 30 (server stop and git, another session, not merged) touches `projectServer.ts`,
  `gitRepository.ts`, `app.ts` `pinNoticeOf` and `hook.mjs`: no overlap with this round beyond
  `app.ts` in other places.
- Gemini is reworking the viewer: this round does not touch `server/viewer`.

## Inventory: what is recorded, and whether Agent can query it today

"Status" is `work_item_status`, "find" `work_item_find`, "get" `workflow_get`, "wfind"
`workflow_find`, "retro" `workflow_retrospective`, "stage" `workflow_stage {show}`. The folder is
where `eventFolder` puts it in the repository.

| What (event kind) | Folder | Agent today | Gap |
|---|---|---|---|
| Workflow document, objective, measures (`project_initialized`, `workflow_changed.workflow`) | workflow | get (any version), wfind (any version) | none |
| Version made: reason, level, note, staged changes, go_through (`workflow_changed`) | workflow | retro summary (versions since, note); get scoreboard has the note | reason, level, staged changes of past versions, the edits between versions (viewer Changes page only) |
| Scoreboard per version (derived) | - | get `{version}`; retro summary | none |
| Measure values per delivered item (derived, `measureDeliveredItems`) | - | retro summary: 3 counted values per delivered item | the other measures, items of earlier windows |
| Judged occurrences (`measures_judged`, `late_measures_judged`, old `post_mortem_written.measured`) | items/*/events | scoreboard counts per step only | which item, which events, and why |
| Work item identity, state, position (`work_item_started`, `_resumed`, `_edited`, `_updated`, `_stopped`, `_abandoned`, `_delivered`) | items/*/events | find, status | when it moved and who took it over (took_over_from), edit history, version moves |
| Take-ups refused (`take_up_refused`) | drillmaster | retro summary: a count | which session, which items |
| Gate hand-ins (`gate_submitted`: text, self check, evidence, artifacts' names) | items/*/events | status: the pending gate's text only | every earlier hand-in, its self check and evidence |
| Gate verdicts (`gate_verdict`: accepted, by, rule, why) | items/*/events | status: `last_verdict` only; summary: counts per step and rule | every verdict with its why |
| Review failures (`review_failed`) | items/*/events | status: the pending gate's `review_failed` | the history |
| Skips (`step_skip_requested`, `step_skip_decided`) | items/*/events | status: pending skip, skipped steps; summary: counts per step | the whys and decisions |
| Inputs (`input_set`) | items/*/events | status: no | all |
| Labels (`labels_reported`, `labels_checked`, `labels_needed`) | items/*/events, drillmaster | status: current labels, waiting labels | the checks Drillmaster refused, and why |
| Reports (`work_reported`: kind, text, why, artifacts) | items/*/events | status `{step}` or `{stage}`: the reports there | across items, by kind (all impediments since the last retro) |
| Delivery (`work_item_delivered`: summary, artifacts) | items/*/events | status: summary, artifact names | none for one item |
| Agent's post mortem (`post_mortem_written`, author agent) | items/*/events | retro summary: 300 characters each, since the last retro | the full text, earlier windows |
| Tool calls (`work_trace` Pre/PostToolUse: tool, input, error, exit code, output tail, captures) | items/*/traces, traces/<day> | status `{step}`: every trace at that step, unbounded | across items and steps, failures by tool, bounded |
| Owner's chat words (`work_trace` UserPromptSubmit `prompt`) | items/*/traces, traces/<day> | status `{step}`: the traces at the step; summary: counts per item | the words themselves across items, their role (`ownerInputsOf`: start, resume, decision, input, after delivery, changed work after), words outside any item |
| Questions Agent asked Owner and the answers (`work_trace` `asked`, `answers`, `agent_answers`) | traces | status `{step}` | across items |
| Agent's end-of-turn messages (`work_trace` Stop `agent_message`) | traces | status `{step}` | across items |
| Drillmaster's own questions (`owner_asked`), Owner's comments (`owner_commented`), Owner's words judged (`owner_words_judged`: undecided why) | owner | status `waiting_for_owner`; summary: undecided whys since | the history |
| Sessions (`session_registered`, `session_bound`, `session_transcript`) | sessions, items/*/events | status: session ids of the item | which session did what (needed to read one session's turns) |
| Tokens (`tokens_used`) | items/*/events, drillmaster | get: project total; scoreboard: token measures per version | one item's tokens and cost (viewer only), by model and kind |
| Reviewer calls (`reviewer_used`: kind, usage, failed, unknown attempts) | items/*/events, drillmaster | none | failures, cost per kind |
| Staging (`change_staged`, `stage_rebased`, `stage_handed_in` with review, `stage_decided`, `stage_dropped`, `stage_noted`, `stage_asked`, `stage_ask_answered`) | staged, owner | stage `{show}`: the current staged change | past hand-ins, Drillmaster's reviews, what Owner sent back and why, dropped changes |
| Retrospectives (`retrospective_ran` summary, `retrospective_noted` analysis and proposals) | retrospectives/<id> | retro `{retro_id}`: one, by id | the list of them, to read the last one's conclusions |
| Complaints about Drillmaster's tools (`work_reported` and post mortems naming a `tool`) | - | summary: 3 per tool | all of them |
| Legacy: `retrospective_ran.findings` and `.proposals`, `retrospective_planned`, `plan_decided`, `owner_decided`, `complaints_grouped`, `owner_inputs_judged`, `friction_placed`, Drillmaster post mortems' keep and change, `experiment_reflections`, `staged.experiment_purpose`, `stage_handed_in.experiment` | various | none (round 27 Amendment A) | stays out |
| Secrets and internals: `token_hash`, `work_trace.raw`, `writer`, `session_transcript.path`, the repository layout | various | none | stays out |
| Artifact bytes | items/*/artifacts | none (names in status) | stays out (see Q4) |

## The retrospective's questions, and the data each needs

The retrospective looks at what happened since the last one (its window) and proposes changes.
The summary answers "how much" (counts); these questions need "what, where, why":

| # | Question | Data | Query (see below) |
|---|---|---|---|
| R1 | What came in, what got done, abandoned, stopped, and on which versions? | item records, scoreboards | summary; `drillmaster_log({retro, kinds: ["item"]})` |
| R2 | Did each version applied since do what Owner expected? | version note, scoreboard, per-item measure values | `workflow_get({version})`; `drillmaster_log({view: "measures", versions: [v]})` |
| R3 | Where are gates rejected, by which rule, and why? | verdicts with why and rule | `{retro, kinds: ["gate_verdict"], accepted: false}`, `count_by: "rule"` or `"step"` |
| R4 | What did Agent hand in before a rejection: the self check and evidence? | hand-ins | `{kinds: ["gate_submitted"], items: [k], steps: ["1.2"]}` |
| R5 | Which steps are skipped or asked to be skipped, and why; which skips were declined? | skip requests and decisions | `{retro, kinds: ["skip"]}` |
| R6 | Where did Owner have to step in, correct after delivery, repeat words, or answer Agent's questions? | Owner's words with their role, answers, undecided whys | `{retro, kinds: ["owner_words"], count_by: "item"}`, then the words |
| R7 | What did the judged measures count, where, and on which events? | occurrences with event ids and why | `{retro, kinds: ["measures_judged"]}`, then `{ids: [...]}` |
| R8 | What impediments, better ways, assumptions and decisions did Agent report? | reports | `{retro, kinds: ["report"], report_kinds: ["impediment", "better_way"]}` |
| R9 | What did Agent's post mortems say, in full? | post mortems | `{retro, kinds: ["post_mortem"]}` |
| R10 | What did the work cost, which items cost most, and what did the reviewer cost and fail? | per-item tokens, reviewer calls | `{view: "measures"}` sorted by a token measure; `{kinds: ["reviewer_call"], failed: true}` |
| R11 | Which tools fail or get refused, and how often (Drillmaster's own and others)? | tool calls with failure, refusals, complaints | `{retro, kinds: ["tool_call"], failed: true, count_by: "tool"}`; `{kinds: ["complaint"]}` |
| R12 | Where did the time go: which steps took long, where did work wait for Owner? | item timelines | `{items: [k], kinds: [...]}` in time order; minutes per item in `view: "measures"` |
| R13 | What changed in the workflow since, why, what Drillmaster's review said, and what Owner sent back? | versions, staging history | `{retro, kinds: ["workflow_version", "staging"]}` |
| R14 | What did the last retrospectives conclude and propose, and was it staged? | retrospectives, versions | `{kinds: ["retrospective"], newest_first: true, limit: 2}` |
| R15 | Do label reports agree with Drillmaster, and where do calls wait for labels? | label checks and refusals | `{retro, kinds: ["labels"]}` |
| R16 | How did sessions hand work on: stops, take-overs, switches, refused take-ups? | holding records | `{retro, kinds: ["holding"]}` |
| R17 | What did Agent say at the end of its turns around a moment (to read a conversation)? | Owner's words and Agent's messages of one session | `{sessions: [s], kinds: ["owner_words", "agent_message"], from, to}` |

## Decisions

### The query surface

- 🟧 **D1. One new tool, `drillmaster_log`, plus small additions to `work_item_status`.**
  A general tool covers every question above with one set of filters, where extending each
  existing tool would add a filter set to each and still leave the cross-item questions (R3, R6,
  R8, R11) without a home. `work_item_find`, `work_item_status`, `workflow_get` and
  `workflow_find` keep what they do; `drillmaster_log` is for history. The name follows
  `drillmaster_upgrade` (Drillmaster-wide), and "log" is the word the tools already use for the
  record ("a summary built from the log"). See Q1.
- 🟧 **D2. It is read-only.** It is added to `READ_ONLY_TOOLS` (`toolNames.ts`), so
  `ownerInputsOf` does not read a call to it as what Owner's input led to, and the session notice
  and every place that lists read-only tools treat it like `work_item_find`. It takes no token,
  as `work_item_find` takes none, and works in any session, on or off a work item. It writes no
  event, and never reads Owner's words or calls the reviewer.
- 🟧 **D3. It returns records, not raw events.** A record is a stable projection of one event (or
  of one part of it), named by a record kind. Each record has the same head:
  `{id, at, kind, item?: "KEY (wi_...)", step?: "1.2 Name", version?, session?}` and then the
  kind's own fields. `id` is the event id (with `#n` for the nth part of an event that gives
  several records, such as a tokens read with several items), so a record can be named again
  with `ids`. `step` is the step's number and name in the work item's own workflow version, from
  its GUID (`stepLabel`), so a step renumbered later is still named as it was.
- 🟧 **D4. The record kinds** (a kind filter names one or more; a group name stands for its kinds):

  | Kind | From | Fields |
  |---|---|---|
  | `item_started`, `item_resumed`, `item_edited`, `item_updated`, `item_stopped`, `item_abandoned`, `item_delivered` (group `item`) | the work item events | title, key, description (cut); target stage; took_over_from; edit from/to and why; version move and kept steps; why, quote; summary, artifact names |
  | `holding` (group) | `item_stopped`, `item_resumed` with took_over_from, `take_up_refused` | as above; the refused tool, key and held item |
  | `gate_submitted` | `gate_submitted` | gate kind, text, self check (rule, accepted, evidence), artifact names, capture trace ids |
  | `gate_verdict` | `gate_verdict` | accepted, by, via, rule, why, next, done |
  | `review_failed` | `review_failed` | error |
  | `skip` (group: `skip_requested`, `skip_decided`) | the skip events | decided_by or by, accepted, why |
  | `input_set` | `input_set` | name, value, explanation, by, goes_back |
  | `labels` (group: `labels_reported`, `labels_checked`, `labels_needed`) | the label events | labels by name, accepted, why, error, needed_by |
  | `report` | `work_reported` | report kind, text, why (and the pre-0.15 fields), artifact names |
  | `post_mortem` | `post_mortem_written`, author agent only | keep and change, each with refs and text |
  | `measures_judged` | `measures_judged`, `late_measures_judged`, and the `measured` part of a Drillmaster `post_mortem_written` (counted, as round 27 AQ1 kept) | per measure: occurrences with step, event ids and why; error |
  | `owner_words` | `ownerInputsOf` over the prompts, and the `answers` of AskUserQuestion traces | the words, role (start, resume, retrospective, decision, stop, input, answer), after_delivery, changed_work_after; for an answer the question |
  | `agent_question` | AskUserQuestion traces | the questions with options; `agent_answers` (answers Agent filled in itself, marked as Agent's) |
  | `agent_message` | Stop traces | the message |
  | `tool_call` | PostToolUse and PostToolUseFailure traces | tool (MCP prefix cut, old names mapped), what it did (`whatCallDid`, from `workItemPage.ts`, moved to a shared module), failed, exit code, output tail or captures (only with `full`) |
  | `owner_question` | `owner_asked`, `owner_commented`, `owner_words_judged` | Drillmaster's questions; Owner's comment; what the judge read and the undecided why; error |
  | `tokens` | each part of `tokens_used` | transcript (session or agent), closed, first and last reply, tokens and cost by model (`totalsOf`) |
  | `reviewer_call` | `reviewer_used` | review kind, items, tokens and cost, unknown attempts, failed |
  | `workflow_version` | `project_initialized`, `workflow_changed` | version, level, reason, note, staged changes (change, purpose, open items), go_through, the edits from the version before (`workflowEdits`, from `changesPage.ts`); never the workflow document (`workflow_get({version})` has it) |
  | `staging` (group: `change_staged`, `stage_rebased`, `stage_handed_in`, `stage_decided`, `stage_dropped`, `stage_noted`, `stage_asked`, `stage_ask_answered`) | the staging events | edit and change; Owner's quote; the hand-in, its version and Drillmaster's review; approved or sent back, with the quote; ops only with `full` |
  | `retrospective` | `retrospective_ran` (from 0.24, with a summary), with its latest `retrospective_noted` | the summary (cut), analysis and proposals |
  | `complaint` | `complaintsByTool` | tool, source, text |
  | `session` | `session_registered`, `session_bound` | source; the item bound |

  `tool_call` records come from PostToolUse traces only (a PreToolUse trace repeats the call);
  a call whose PostToolUse never came (a crash) does not show. See Q3.
- 🟧 **D5. Filters.** Every filter narrows; within one filter a record passes when it matches any
  entry, as in `work_item_find`.
  - `kinds`: record kinds or groups. Left out: every kind but `tool_call` and `tokens`, the bulky
    ones, which are asked for by name.
  - `items`: work items by key or id (a key names every item with it, as `work_item_find keys`
    does). `item_less: true`: only records of no work item (Owner's words outside items, the
    retrospectives, staging).
  - `steps`: `"1.2"`, as numbered in each item's own version; or by name. `rules`: `"pr 1.1"`
    (gate verdicts, self checks, label checks name a rule).
  - `versions`: workflow versions the records were made on (`workflow_version` of the envelope).
  - `sessions`: Claude Code session ids.
  - `retro`: a retrospective id: the records after the retrospective before it, which is the window
    that retrospective's summary covers, up to now. `from`, `to`: ISO times. `retro` with `from`
    is refused.
  - `text`: words that must each appear, without case, in the record's texts.
  - `ids`: records by id: the events a judged occurrence or a hand-in names.
  - `accepted` (verdicts, skips, label checks), `failed` (tool calls, reviewer calls),
    `report_kinds`, `tools` (tool calls, complaints).
  - An unknown kind, key, step, rule or version is refused, naming what is known, as
    `work_item_find` refuses an unknown label.
- 🟧 **D6. Three views.**
  - `view: "records"` (default): the matching records in time order (`newest_first` turns it).
  - `view: "counts"` with `count_by`: `kind`, `item`, `step`, `rule`, `version`, `session`,
    `tool`, `day`, `report_kind`: how many matching records fall in each, most first, at most 200
    rows and then how many more. No texts, so it never pages. The first call of a question.
  - `view: "measures"`: one row per delivered work item (from `measureDeliveredItems`): its
    version, delivered at, every measure's value (counted, token and judged), rejections by step
    and rule. Filters `items`, `versions`, `retro`, `from`, `to` apply; `sort_by` a measure, most
    first. Abandoned items are not rows: they count in no measure.

### Where it reads from

- 🟧 **D7. From the project's log in memory, and nothing else.** Every recorded event is there
  whenever a tool can answer (see Background); a log that did not load gets the same not-loaded
  refusal as `work_item_find`. Version files hold nothing the events don't. The tool reads no
  artifact, no transcript and no git object.
- 🟧 **D8. The projection is cached per log version.** The records of the whole log, and
  `ownerInputsOf`, `complaintsByTool` and `measureDeliveredItems`, are made once per log version
  through `App.pageOf` (key `log-records`), as the viewer's pages are; a query filters and pages
  the cached list. On the 108 MB bench log of round 28 the first call after a change makes the
  list once; the build measures it and the verification records the time. Should it be slow (over
  a second), records are made lazily per event instead, with the derived lists still cached.

### Bounded answers

- 🟧 **D9. Every answer is at most 40,000 characters of JSON** (about 10,000 tokens), well under
  Claude Code's 25,000-token warning for one MCP result, so Agent can make several calls in one
  turn.
  - `limit`: records per page, 30 by default, at most 200, as `work_item_find`.
  - Each text field is cut to 500 characters, marked `"cut": [fields]` with the full lengths;
    `full: true` lifts that to 8,000 characters per field (Owner's words, Agent's messages and
    hand-ins are seldom longer; traces were already cut at 2,000 when recorded).
  - A page stops early when the next record would pass the 40,000 characters, and says so.
  - `next`: a cursor (the last record's time and id) when there are more; passing it with the same
    filters gives the next page. Records that arrive later with an earlier time (another machine's
    events, imported) can be missed by a cursor in flight: the answer's `total` (matching records
    when the page was made) lets Agent see that the count changed.
  - Every answer starts with `total` and, for records, `counts_by_kind` of the whole match, so
    Agent sees the shape before reading it.

### What stays out, and why

- 🟧 **D10. Out:**
  - `token_hash`: made from Agent's token; it is the key to a work item.
  - `work_trace.raw`: whole hook payloads, kept only with the debug option
    `recordRawHookPayloads`; bulky, and payloads can carry what redaction missed.
  - `session_transcript.path`, `writer`, `drillmaster_version`, the repository layout: paths of
    one machine and internals; they tell the retrospective nothing about the work.
  - Artifact bytes: binary or large; the names show in the records and the viewer shows the files
    (Q4).
  - The workflow document inside version events: `workflow_get({version})` and
    `workflow_find({version})` read it.
  - Legacy records, as round 27 Amendment A decided: experiments and their reflections, old
    retrospectives' findings, proposals and plans, `owner_decided`, `plan_decided`,
    `complaints_grouped`, `owner_inputs_judged`, `friction_placed`, and the keep and change of
    Drillmaster post mortems. A retrospective from before 0.24 (no summary) is no `retrospective`
    record.
  - Pre-PostToolUse traces (PreToolUse, PermissionRequest and the like) as records of their own: a
    tool call is one record (D4).
- 🟧 **D11. No new redaction is needed**: the tool returns only what was recorded, and what was
  recorded went through the hook's redaction (`redactSecretText` for prompts and messages,
  `redactTokens` for tool output). The tool reads no file.

### Additions to the existing tools

- 🟧 **D12. `work_item_status` adds three fields:** `tokens` (the item's `itemTokensView`, with the
  lines per model shortened to model, tokens, cost), `measures` (for a delivered item, its row as
  in `view: "measures"`; for others, none) with the judged occurrences per measure (step and why,
  event ids), and `post_mortem` (Agent's keep and change in full, as recorded). Each is small. Its
  `{step}` / `{stage}` captured traces stay as they are; the description points to
  `drillmaster_log` for history across steps.
- 🟧 **D13. `workflow_retrospective({})`** returns, beside its summary, `query: {retro: "<id>"}`,
  and its note says: "Read the evidence behind a line with drillmaster_log({retro: "<id>", ...})".
  The summary's lines keep their item ids. The tool description says the same.
- 🟧 **D14. No change** to `workflow_get`, `workflow_find`, `work_item_find`, `workflow_stage`:
  they already answer what they are for (a version's scoreboard and document, a part's links,
  current items, the staged change).

### The retrospective skill

- 🟧 **D15. `skills/retrospective/SKILL.md` step 3 becomes "Read the evidence"**: before Agent
  explains a number of the summary or proposes a change, it reads the records behind it with
  `drillmaster_log({retro})`, starting with `view: "counts"`, then the records. The skill lists
  the questions R1 to R17 as a short checklist, each with its query, and says: every proposal
  names the records it rests on (ids or items), and says when the evidence is thin (few items).
  It keeps "changes nothing" and "stage nothing here".
- 🟧 **D16. The recorded analysis can name its evidence**: a proposal's `refs` may name items
  (`KEE-12`) as today; no new field. (Recording record ids is left for later; see Q5.)
- 🟧 **D17. The skill's description, the README's tool table, and `docs/` concept text** name the
  new tool where they list tools.

### Release

- 🟧 **D18. 0.27.0**, a PR against main. If round 30 (0.26.1) lands first, this merges main and
  stays 0.27.0. No stack: the two touch different code. The bundle is rebuilt and committed.

## Open questions for Owner

- 🟧 **Q1. The tool's name.** Recommendation: `drillmaster_log`. Alternatives: `workflow_history`,
  `work_item_history` (but it covers more than items), `drillmaster_query`.
- 🟧 **Q2. Records or raw events?** Recommendation: records (D3), stable and readable, which
  leave out internals. Raw events would show everything as stored, but their shapes changed
  across versions and carry legacy and secret fields.
- 🟧 **Q3. Tool calls of every tool, or only failures and Drillmaster's?** Recommendation: every
  tool's calls, but only when asked for by name (`kinds: ["tool_call"]`), so a plain query is not
  flooded. They show how the work was done (R11, R12).
- 🟧 **Q4. Artifacts' content.** Recommendation: out this round; Agent sees the names and Owner
  the files on the viewer. A later round could read a text artifact (a diff, a test log) bounded.
- 🟧 **Q5. Should a recorded analysis name the records it rests on** (a new `evidence` field of
  ids per proposal, shown on the viewer)? Recommendation: not now; it needs the viewer, which
  Gemini is reworking. The skill asks Agent to name items in the text.
- 🟧 **Q6. Should Owner's words outside any work item show** (said in a session on no item, such as
  the retrospective's own talk)? Recommendation: yes; they are Owner's feedback on the workflow,
  and `item_less: true` reads just them.

## Build order

1. 🟧 Move `whatCallDid` from `workItemPage.ts` to a shared module (no change in what it does);
   the viewer page keeps its output.
2. 🟧 `core/records.ts`: the record kinds, the projection of each event kind (D3, D4, D10), the
   text cut (D9), and `recordsOf(events, state)`, cached through `App.pageOf`.
3. 🟧 `core/logQuery.ts`: filters (D5), views (D6), paging and the size bound (D9), refusals.
4. 🟧 `app.ts`: the `drillmaster_log` tool definition, its zod arguments, its case, and
   `READ_ONLY_TOOLS`; `work_item_status` additions (D12); `workflow_retrospective` `query` and
   note (D13).
5. 🟧 The retrospective skill (D15), README and concept text (D17).
6. 🟧 Version 0.27.0, bundle, plans index.

## Tests

- 🟧 **Unit, `records.test.ts`:** one record per event kind from a synthetic log
  (`test/fixtures/syntheticLog.ts`), with the head (D3) and each kind's fields; steps named in
  the item's own version after a renumbering; old tool names mapped; no record carries
  `token_hash`, `raw`, `writer`, a transcript path or a workflow document (searched in the JSON);
  legacy events give no record (the `no-legacy.test.ts` fixture) but a Drillmaster post mortem's
  `measured` does.
- 🟧 **Unit, `log-query.test.ts`:** each filter alone and two together; `retro` gives the window of
  the summary (the same delivered items as `deliveredSinceLastRetro`); `retro` with `from`
  refused; unknown kind, key, step, rule and version refused; `counts` sums equal the record
  total; `measures` rows equal `measureDeliveredItems` and sort; paging walks every record once
  with no repeat; the 40,000 character bound holds on a log of long texts (a record with 8,000
  characters in five fields, `full: true`); `cut` names the fields and lengths; default kinds
  leave out `tool_call` and `tokens`.
- 🟧 **Unit, `owner-inputs.test.ts`:** a call to `drillmaster_log` between Owner's words and a
  take-up changes no role (read-only).
- 🟧 **API, `log-tool.test.ts`:** through the MCP call path: the tool is listed, read-only, takes no
  token; works off any work item; a not-loaded log is refused with 503; the cache is reused
  until an event is appended (`readCounter` and a page counter); the summary's numbers can each
  be traced to records (rejections per rule equal `count_by: "rule"` on rejected verdicts of the
  delivered items).
- 🟧 **API, `work-item-tools.test.ts`:** `work_item_status` has `tokens`, `measures` and
  `post_mortem` for a delivered item, and no `measures` for an open one.
- 🟧 **API, `retro-light.test.ts`:** `workflow_retrospective({})` returns `query.retro` with its id;
  the note names `drillmaster_log`.
- 🟧 **Contract tests:** `markdown-descriptions.test.ts` and the tool-list tests include the new
  tool; the shim lists it.
- 🟧 **Answer to the issue's "done when":** a test that, on the synthetic log after a
  retrospective, answers each of R1 to R17 with tool calls alone, asserting each answer holds the
  records the question needs.

## Verification

- 🟧 `npm run typecheck`, `npm test`, `npm run bundle`; no viewer tests (the viewer is untouched).
- 🟧 The first-call time on the 108 MB bench log of round 28 (D8), recorded here.
- 🟧 A sandbox for Owner (`server/scripts/sandbox.mjs --seed --history 12 --reviewer claude`):
  Owner runs `/drillmaster:retrospective`, and checks that Agent reads records behind the
  summary's numbers and names them in its proposals.
