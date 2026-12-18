# Round 31: everything Drillmaster records can be queried by Agent, for the retrospective (issue #74)

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟧 not built, new or
changed since the version Owner last saw; 🟩 built.

## Summary: what changes for you

- 🟩 **One new read-only tool, `query_logs`**, lets Agent read the project's whole record:
  every gate hand-in and verdict, skip, report, label check, Owner's chat words, Agent's end-of-turn
  messages, tool calls and their failures, post mortems, judged measures, tokens, reviewer calls,
  workflow versions and their staged changes and hand-ins, and past retrospectives. It filters by
  kind, work item, step, rule, workflow version, session, time and words; it pages; it counts.
- 🟩 **Answers come in pages.** Query answers are at most 40,000 characters: long texts are cut
  and say so, pages carry a cursor, and counting answers carry no texts. An artifact read, when
  the project allows it, gives the file whole.
- 🟩 **`work_item_status` says more about one item**: its tokens and cost, its measure values and
  judged occurrences, and Agent's post mortem in full.
- 🟩 **The retrospective digs with evidence.** `workflow_retrospective({})` names the window to
  query, and the retrospective skill gives Agent the query for each question it must answer.
- 🟩 **Working time and token cost per stage and step** (Gemini's request, folded in by Owner):
  on the work item's page data for the viewer, and for Agent in `work_item_status`. Tokens per
  step are recorded from 0.27.0 on; older items show their item total only.
- 🟩 Nothing changes in `server/viewer`'s code (Gemini's), or in how events are stored. The data
  it shows changes with D34, D40 and D41: rejections by rule, working time and marks.
- 🟩 **Agent's pressure test in the sandbox, folded in** (Owner: "fold gaps and clarifications into
  77"): Drillmaster's questions find their work item; a filter or sum that no asked kind carries
  is refused instead of answering zero; and the answers say what was cut when it was recorded, including the capture that found nothing on
  a green run that Drillmaster's stage review warned of.
- 🟩 **Agent's second pressure test, folded in** (Owner: "Yes, fold them in"): `count_by: "tool"`
  or `"rule"` on its own counts the kinds that carry it, so no tool call is left out; a
  text search says which fields its words were found in, also the ones shown only with `full`;
  and a `by` filter tells automatic skips from Agent's, Drillmaster's and Owner's.
- 🟩 **Agent's test on a copy of Keeper's history, folded in** (Owner: "fold those into this
  issue"): an Owner verdict no longer counts as failing every rule of its step, in the records,
  the measures and the retrospective summary; working time drops gaps of over 30 minutes; old
  "late" measure judgements no longer count; and a few small faults go.

## Background

- Since #59 (round 25) a project's events and folded state are held in memory (`ProjectLog`), and
  views of them are cached per log version (`ProjectLog.page`, `App.pageOf`).
- Since #68 (round 28, 0.25.0) the Drillmaster repository is the only lasting store. `ProjectLog`
  loads every event the clone has, on main and on every item branch, local and fetched
  (`RepositoryPublisher.localEvents`, `readJsonlEntries`), plus the local buffer. A project whose
  log did not load answers every call with the not-loaded refusal (503). So **every event this
  machine has is in memory whenever a tool can answer at all**: there are no "items that are not
  loaded". What this machine has is what its clone fetched plus its own buffer: another machine's
  events that were not pushed, or not fetched yet, are not there, as for every other tool. The
  only recorded things that are not events are the artifact files (bytes under
  `items/<id>/artifacts/`) and the workflow version files, whose content is in the events too.
- `ProjectLog.setEvents` clears every cached page on each append (`projectLog.ts` 374-377), and the
  hook appends a `work_trace` for every PreToolUse and PostToolUse, a query's own included. So in
  a live session a cache per log version never survives from one call to the next (D8).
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
| Artifact bytes | items/*/artifacts | none (names in status) | read one at a time when the project turns it on (D19, Q4) |

## The retrospective's questions, and the data each needs

The retrospective looks at what happened since the last one and proposes changes. The summary
answers "how much"; these questions need "what, where, why". Two scopes (D5): `retro: X` is the
time window X's summary covers, and `retro_items: X` is the work items X's summary counts (its
`work_items`, delivered in the window), with all their records whatever their time. The
summary's per-item numbers (rejections, measures) use the item scope.

| # | Question | Data | Query (see D5, D6) |
|---|---|---|---|
| R1 | What came in, what got done, abandoned, stopped, and on which versions? | item records, scoreboards | summary; `query_logs({retro, kinds: ["item"]})` |
| R2 | Did each version applied since do what Owner expected? | version note, scoreboard, per-item measure values | `workflow_get({version})`; `{view: "measures", versions: [v]}` |
| R3 | Where are gates rejected, by which rule, and why? | verdicts with why and rule | `{retro_items, kinds: ["gate_verdict"], accepted: false, view: "counts", count_by: "rule"}`, then the records |
| R4 | What did Agent hand in before a rejection: the self check and evidence? | hand-ins | `{kinds: ["gate_submitted"], items: [k], steps: ["1.2"]}` |
| R5 | Which steps are skipped or asked to be skipped, and why; which skips were declined? | skip requests and decisions | `{retro, kinds: ["skip"]}` |
| R6 | Where did Owner have to step in, correct after delivery, repeat words, or answer Agent's questions? | Owner's words with their role, answers, undecided whys | `{retro, kinds: ["owner_words"], roles: ["input"], after_delivery: false, view: "counts", count_by: "item"}` plus the same with `roles: ["answer"]` and no `after_delivery` (the summary's two counts), then the words, and the corrections after delivery with `after_delivery: true`; `{retro, kinds: ["owner_question"]}` |
| R7 | What did the judged measures count, where, and on which events? | occurrences with event ids and why | `{retro_items, kinds: ["measures_judged"]}`, then `{ids: [...]}` |
| R8 | What impediments, better ways, assumptions and decisions did Agent report? | reports | `{retro, kinds: ["report"], report_kinds: ["impediment", "better_way"]}` |
| R9 | What did Agent's post mortems say, in full? | post mortems | `{retro, kinds: ["post_mortem"], full: true}` |
| R10 | What did the work cost, which items cost most, and what did the reviewer cost and fail? | per-item tokens, reviewer calls | `{view: "measures", retro_items, sort_by: "agent_cost_per_item"}`; `{retro, kinds: ["reviewer_call"], view: "counts", count_by: "review_kind", sum: "cost"}`; `{kinds: ["reviewer_call"], failed: true}` |
| R11 | Which tools fail or get refused, and how often (Drillmaster's own and others)? | tool calls with failure, refusals, complaints | `{retro, kinds: ["tool_call"], failed: true, view: "counts", count_by: "tool"}`; `{retro, kinds: ["complaint", "take_up_refused", "labels_needed"]}` |
| R12 | Where did the time go: which steps took long, where did work wait for Owner? | the item's records with their times, minutes per item | `{view: "measures", retro_items}` for minutes per item (already counted); then one item's records in time order, whose `at` show where time went |
| R13 | What changed in the workflow since, why, what Drillmaster's review said, and what Owner sent back? | versions, staging history | `{retro, kinds: ["workflow_version", "staging"]}` |
| R14 | What did the last retrospectives conclude and propose, and was it staged? | retrospectives, versions | `{kinds: ["retrospective"], newest_first: true, limit: 2}` |
| R15 | Do label reports agree with Drillmaster, and where do calls wait for labels? | label checks and refusals | `{retro, kinds: ["labels"], accepted: false}` |
| R16 | How did sessions hand work on: stops, take-overs, switches, refused take-ups? | holding records | `{retro, kinds: ["holding"]}` |
| R17 | What did Owner and Agent say around a moment (to read a conversation)? | Owner's words and Agent's messages of one session | `{sessions: [s], kinds: ["owner_words", "agent_message"], from, to}` |

## Decisions

Sub-bullets and table rows are part of the item they sit under, and carry its square.

### The query surface

- 🟩 **D1. One new tool, `query_logs`, plus small additions to `work_item_status`.**
  A general tool covers every question above with one set of filters, where extending each
  existing tool would add a filter set to each and still leave the cross-item questions (R3, R6,
  R8, R11) without a home. `work_item_find`, `work_item_status`, `workflow_get` and
  `workflow_find` keep what they do; `query_logs` is for history. The name is Owner's (Q1): a
  verb and a noun, and it says the tool queries rather than reads one thing.
- 🟩 **D2. It is read-only and Drillmaster's own.** It takes no token, as `work_item_find` takes
  none, and works in any session, on or off a work item. It writes no event, never reads Owner's
  words, and never calls the reviewer.
  - Its name goes into `DRILLMASTER_TOOL` (`find.ts` 68), so a call to it is not counted as
    activity on the session's work item in `work_item_find`'s last activity, as no other
    Drillmaster tool call is.
  - It goes into `READ_ONLY_TOOLS` (`toolNames.ts`) too, to keep that list whole. This changes no
    behaviour today: `ownerInputs.ts` reads the list only for `work_*` and `workflow_*` names.
- 🟩 **D3. It returns records, not raw events.** A record is a stable projection of one event, or
  of one part of it, named by a record kind. Each record has the same head:
  `{id, at, kind, items: ["KEY (wi_...)"], step?: "1.2 Name", version?, session?}`, then the
  kind's own fields.
  - `id`: the event's id when one event gives one record. When one event gives several records,
    or two kinds read the same event, each gets `<event id>#<kind>:<n>` (a tokens read's parts, a
    report's complaints per tool, a post mortem's complaints, a trace's Owner answers). The
    event's primary kind keeps the bare id (`report`, `post_mortem`, `tool_call`, `agent_question`;
    a tokens read's first part); the others take the suffix. Ids are unique in the whole record
    list; a test checks it.
  - `items`: every work item the record is about. `reviewer_call` names each item it was booked
    to; a start's `labels_checked` and `labels_needed` (which name a key, no item) join the item
    that start made, as `labelRecordsOf` (`app.ts`) does; a record of no item has `[]`.
  - `version`: the event envelope's `workflow_version` (`toSemver`), the version the item was on
    when the event was made; an item moved by `work_item_updated` changes version mid-life, and
    its records say so.
  - `step`: named in the record's own `version`: the step's number and name in that version,
    found by its GUID. An event without `step_guid` (before GUIDs) or at the built-in step 0.1 is
    named by its stage and step numbers (`"0.1"`, `"2.3"`), without a name. A gate call's
    `tool_call` is placed at the step its input names, as the item page does
    (`workItemPage.ts` 134-143), not where the item moved after it.
- 🟩 **D4. The record kinds** (a kind filter names one or more; a group name stands for its kinds):

  | Kind | From | Fields |
  |---|---|---|
  | `item_started`, `item_resumed`, `item_edited`, `item_updated`, `item_stopped`, `item_abandoned`, `item_delivered` (group `item`) | the work item events | title, key, description; target stage; took_over_from; edit from/to and why; version move and kept steps; why, quote; summary, artifacts |
  | `take_up_refused` | `take_up_refused` | the refused tool, the key or item it named, the item the session held |
  | `holding` (group: `item_stopped`, `item_resumed`, `take_up_refused`) | as their kinds | as their kinds; a resume says whether it took over |
  | `gate_submitted` | `gate_submitted` | gate kind, text, self check (rule, accepted, evidence), artifacts, capture trace ids |
  | `gate_verdict` | `gate_verdict` | accepted, by, via, rules (the recorded `rule` split on ", "), why, next, done |
  | `review_failed` | `review_failed` | error |
  | `skip` (group: `skip_requested`, `skip_decided`) | the skip events | decided_by or by, accepted, why |
  | `input_set` | `input_set` | name, value, explanation, by, goes_back |
  | `labels` (group: `labels_reported`, `labels_checked`, `labels_needed`) | the label events | labels by name, accepted, why, error, needed_by |
  | `report` | `work_reported` | report kind, text, why (and the pre-0.15 fields), artifacts |
  | `post_mortem` | `post_mortem_written`, author agent only | keep and change, each with refs and text |
  | `measures_judged` | `measures_judged`, `late_measures_judged`, and the `measured` part of a Drillmaster `post_mortem_written` (counted, as round 27 AQ1 kept) | per measure: occurrences with step, event ids and why; error |
  | `owner_words` | `ownerInputsOf` over the prompts, and Owner's `answers` in AskUserQuestion traces | the words, role (start, resume, retrospective, decision, stop, input; `answer` to Agent's question; `drillmaster_answer` to one of Drillmaster's own questions, `state.ownerAsked`, which the summary leaves out of its counts), after_delivery, changed_work_after; for an answer, the question |
  | `agent_question` | AskUserQuestion traces | the questions with options; the answers Agent filled in itself (`agent_answers`, read from the PreToolUse trace, where the hook puts them, and once only: when the PostToolUse trace repeats them they are not read again), marked as Agent's |
  | `agent_message` | Stop traces | the message |
  | `tool_call` | PostToolUse and PostToolUseFailure traces | tool (MCP prefix cut, old names mapped), what it did (`whatCallDid`, moved from `workItemPage.ts` to a shared module), failed, exit code; output tail or captures only with `full` |
  | `owner_question` | `owner_asked`, `owner_commented`, `owner_words_judged` | Drillmaster's questions; Owner's comment; what the judge read and the undecided why; error |
  | `tokens` | each part of `tokens_used` | transcript (session or agent), closed, first and last reply, tokens and cost by model (`totalsOf`) |
  | `reviewer_call` | `reviewer_used` | review kind, items, tokens and cost, unknown attempts, failed |
  | `workflow_version` | `project_initialized`, `workflow_changed` | version, level, reason, note, staged changes (change, purpose, open items), go_through, the edits from the version before (`workflowEdits`, `changesPage.ts`); never the workflow document (`workflow_get({version})` has it) |
  | `staging` (group: `change_staged`, `stage_rebased`, `stage_handed_in`, `stage_decided`, `stage_dropped`, `stage_noted`, `stage_asked`, `stage_ask_answered`) | the staging events | edit and change; Owner's quote; the hand-in, its version and Drillmaster's review; approved or sent back, with the quote; ops only with `full`; `ignored: why` for an event the fold ignored because it was made on an older staged change (`state.ignoredStaging`) |
  | `retrospective` | `retrospective_ran` (from 0.24, with a summary), with its latest `retrospective_noted` | its window (`from`, `at`), `work_items`, the summary, the analysis and proposals |
  | `complaint` | `complaintsByTool` | tool, source, text |
  | `session` | `session_registered`, `session_bound` | source; the item bound |

  `tool_call` records come from PostToolUse traces only (a PreToolUse trace repeats the call); a
  call whose PostToolUse never came (a crash) does not show. See Q3.

  "artifacts" in a record lists each as `{name, path, media_type, bytes}`, as recorded when it was
  attached, so Agent knows what a read would cost before it reads (D19).
- 🟩 **D5. Filters.** Every filter narrows; within one filter a record passes when it matches any
  entry, as in `work_item_find`.
  - `kinds`: record kinds or groups. Left out: every kind but `tool_call` and `tokens`, the bulky
    ones, which are asked for by name (Owner's Q3). Agent learns of them four ways: the tool's
    description lists every kind and group and says these two come only when named; an answer
    that left them out says how many matched (`left_out: {tool_call: 412, tokens: 9}`); the
    retrospective skill uses `tool_call` for R11 and R12; and `tools` is checked as below.
  - `ids`: records by id, or by event id (every record of that event). With `ids`, `kinds` left out
    means every kind, so an occurrence's trace ids find their `tool_call`. The answer lists
    `not_records`: each id that gives no record, and why ("a PreToolUse trace", "a legacy
    record", "no such event").
  - `items`: work items by key or id (a key names every item with it, as `work_item_find keys`
    does); a record passes when any of its `items` is named. `item_less: true`: only records of
    no work item (Owner's words outside items, retrospectives, staging).
  - `steps`: `"1.2"` or a step's exact name, matched against each record's own step (D3), so
    `"1.2"` means step 1.2 as each record's version numbered it. A step known in no version is
    refused, naming the latest version's steps.
  - `rules`: `"pr 1.1"`, matched against a verdict's rules and a self check's rules, by name as
    recorded (verdicts store rule names, not GUIDs, so a rule renamed between versions shows
    under each name). Label checks name no rule.
  - `versions`: the record's `version` (D3). In `view: "measures"`, the version the item was
    delivered on.
  - `sessions`: Claude Code session ids.
  - `retro: X`: the records after the retrospective before X, up to and with X itself: the time
    window X's summary covers, `(previous.at, X.at]` (`retroSummary.ts` 51). The retrospective's
    own talk after X is outside it; `from: X.at` reads that. X must be a retrospective from 0.24
    on (one with a summary), as `workflow_retrospective({retro_id})` requires; an older one is
    refused as unknown. The lower bound is any earlier `retrospective_ran`, old ones included, as
    `retroSummary` takes it.
  - `retro_items: X`: the records of the work items X's summary counts (`retrospective_ran.
    work_items`, which `deliveredSinceLastRetro` fills), whatever their time. These are delivered
    items only: an item abandoned in the window is reached with `retro` and
    `kinds: ["item_abandoned"]`. With `retro`, both apply.
  - `roles` and `after_delivery` (for `owner_words`): so the summary's count of Owner's words
    per item (role `input` not after delivery, plus every `answer`, after delivery too) can be
    found again.
  - `from`, `to`: ISO times, `from` exclusive and `to` inclusive. `retro` with `from` or `to` is
    refused.
  - `text`: words that must each appear, without case, in the record's full texts (not the cut
    ones).
  - `accepted` (verdicts, skips, label checks), `failed` (tool calls, reviewer calls),
    `report_kinds`, `tools` (tool calls, complaints). `count_by: "tool"` lists the tools that were
    called; a name in `tools` that no record has is refused, naming the tools that were called
    (MCP prefixes cut, old names mapped).
  - An unknown kind, key, id format, step, rule, version, session or retrospective is refused,
    naming what is known, as `work_item_find` refuses an unknown label.
- 🟩 **D6. Three views.**
  - `view: "records"` (default): the matching records, oldest first (`newest_first` turns it).
    The order is the record's `at`, then its `id`: one fixed order, independent of file order
    and of the fold's staging order.
  - `view: "counts"` with `count_by`: `kind`, `item`, `step`, `rule`, `version`, `session`,
    `tool`, `day` (UTC), `report_kind`, `review_kind`: how many matching records fall in each,
    most first, at most 200 rows and then how many more. A record of several items or rules
    counts once under each, so such rows can add up to more than `total`, and the answer says so.
    `sum: "tokens"` or `"cost"` adds the sum per row, for `tokens` and `reviewer_call` records;
    a cost sum is the known part, with how many records had a model of unknown price. No texts.
  - `view: "measures"`: one row per delivered work item whose delivery counts (from
    `measureDeliveredItems`; a delivery after an abandon counts in no measure and is no row): its
    version, delivered at, every measure's value (counted, token and judged), rejections by step
    (named with `stepLabel` in the version it was delivered on) and by rule: what
    `measureDeliveredItems` already computes, nothing new.
    Filters `items`, `versions`, `retro_items`, `retro`, `from`, `to` apply (`retro`, `from`, `to`
    on the delivery time); `sort_by` a measure, most first (`delivered_at` by default); `limit`
    and `next` (D9). Abandoned items are no rows: they count in no measure.

### Where it reads from

- 🟩 **D7. From the project's log in memory, and nothing else.** Every event this machine has is
  there whenever a tool can answer (see Background); a log that did not load gets the same
  not-loaded refusal as `work_item_find`, and a folder that is no project the same refusal as
  there. Version files hold nothing the events don't. The tool reads no transcript, and no git
  object except one artifact when asked for it (D19).
- 🟩 **D8. Records are made once per event, the derived lists only when asked for.** The cache per
  log version is cleared by every append (Background), so it cannot carry records from call to
  call.
  - The event-local part of a record (id, at, kind, work item ids, step GUID or numbers, version,
    its own fields, its cut texts) is cached per event object in a `WeakMap`: events never change
    once in memory (they are frozen in check mode), and a dropped event's part goes with it. When
    the log is re-read whole (a write by another writer without a repository source,
    `projectLog.ts` 430-437) the objects are new and the cache fills again once; a sync from the
    repository keeps the old objects (423-428).
  - What depends on other events is added at query time, from the query's snapshot: the items'
    `KEY (wi_...)` labels (a key can change later), step names, the item a start's label check
    joins, and a staging event's `ignored`.
  - The records that need the whole log (`owner_words` from `ownerInputsOf`, `complaint` from
    `complaintsByTool`, the rows of `view: "measures"` from `measureDeliveredItems`) are made only
    when the query's kinds or view need them, from the query's own snapshot, and cached per
    `snapshot.version` in a cache of the tool's own (not `App.pageOf`, which takes a snapshot of
    its own), so plain and derived records always come from the same log.
  - Plain kinds keyed on the event's own `work_item_id` are filtered by type, item and time before
    projection, so a query on one item does not project the log. Kinds whose items are found
    otherwise (`owner_words`, whose item `ownerInputsOf` decides; `reviewer_call` and its
    `work_item_ids`; a start's label checks; `tokens` parts) are filtered by item after
    projection.
  - Targets, measured on round 28's 108 MB bench log: a query right after one appended trace
    answers in under 500 ms for `{retro, kinds: ["gate_verdict"]}` and under 2 s for
    `{retro, kinds: ["owner_words"]}`; the peak heap grows by under 100 MB over the load. A
    target missed is fixed before the PR (by making the derived list incremental), not left.
  - The query runs outside the project lock, on one snapshot of the events
    (`ProjectLog.snapshot`): an append during it is not seen, and does not wait for it.

### Bounded answers

- 🟩 **D9. Every query answer (records, counts, measures) is at most 40,000 characters of JSON**: Drillmaster's own page
  size, so a query over a long log comes back in pages, as the issue asks. It is not tied to any
  client's limits. An artifact read is no query answer: it gives the file whole (D19).
  - `limit`: records (or measure rows) per page, 30 by default, at most 200, as
    `work_item_find`.
  - Each text field is cut to 500 characters, and the record says `"cut": {field: full length}`.
    `full: true` lifts that to 8,000 characters per field. Recorded texts are not short by
    themselves: Owner's prompts are not capped, Agent's messages are capped at 4,000
    (`hooks.ts` 254), tool input and output at 2,000, and gate texts, reports, descriptions and
    post mortems are not capped.
  - A page stops before the record that would pass 40,000 characters, and says so. A page always
    carries at least its first record: when that record alone passes the bound, its longest
    fields are cut further until it fits, and `cut` says so.
  - `next`: a cursor when there are more. It holds where the last row was (for records its `at`
    and `id`; for measure rows the sort value and the work item id), the snapshot bound, and a
    hash of the filters. The bound is the time of the newest event when the first page was made,
    with the ids of the events at exactly that time (rarely more than one): a later page reads
    only records before that time or among those ids, so events appended during the walk
    (Agent's own tool calls among them) never enter it, and `total` stays the same. A cursor with
    other filters is refused. An event imported from another machine during the walk, with a time
    inside it, can be missed; the answer's `as_of` (the bound) says what the walk covers. A
    prompt's role is worked out from the events up to the bound, so a later take-up does not
    move it in or out of a `roles` match during the walk.
  - Every answer starts with `total` and, for records, `counts_by_kind` of the whole match, so
    Agent sees the shape before reading it.

### What stays out, and why

- 🟩 **D10. Out:**
  - `token_hash`: made from Agent's token; it is the key to a work item.
  - `work_trace.raw`: whole hook payloads, kept only with the debug option
    `recordRawHookPayloads`; bulky, and payloads can carry what redaction missed.
  - `session_transcript.path`, `writer`, `drillmaster_version`, the repository layout: paths of
    one machine and internals; they tell the retrospective nothing about the work.
  - Artifact bytes in records: binary or large. Records give each artifact's name, type and size;
    its content is read on its own, when the project allows it (D19).
  - The workflow document inside version events: `workflow_get({version})` and
    `workflow_find({version})` read it.
  - Legacy records, as round 27 Amendment A decided: experiments and their reflections
    (`experiment_reflections`, `staged.experiment_purpose`, `stage_handed_in.experiment` and
    `.experiment_problem`, the `end_experiment` op, a hand-in withdrawn for its experiment), old
    retrospectives' findings, proposals and plans (`retrospective_planned`, `plan_decided`,
    `owner_decided`), `complaints_grouped`, `owner_inputs_judged`, `friction_placed`, and the
    keep and change of Drillmaster post mortems. A retrospective from before 0.24 (no summary) is
    no `retrospective` record.
  - PreToolUse, PermissionRequest, SessionStart and other traces as records of their own: a tool
    call is one record (D4), and an AskUserQuestion's answers Agent filled in are read from its
    PreToolUse trace into `agent_question`.
- 🟩 **D11. Redaction.** The tool returns only what was recorded and adds no reading of files.
  Traces went through the hook's redaction when recorded (`redactSecretText` for prompts and
  Agent's messages, `redactTokens` for tool input and output). Texts Agent passed to Drillmaster's
  own tools (reports, hand-ins, inputs, post mortems) are stored as given, unredacted, as Agent
  wrote them; `input_set` values, which no tool shows today, show in `input_set` records. That
  is Agent reading back what Agent wrote.

### Artifact contents, behind a project setting (Owner's Q4)

- 🟩 **D19. Agent can read one artifact's content, when the project turns it on.**
  - The setting: `"read_artifacts": true` in the project's `.drillmaster` file, committed with the
    code, so everyone on the project has the same. Missing, false or not a boolean: off, the
    default. Only the committed value counts (Owner): each artifact read runs
    `git show HEAD:./.drillmaster` in the call's own work folder (`./`: relative to that folder,
    which can be a subfolder of its repository), so an edit not committed turns
    nothing on, and a turn-on shows in git history. It is no guard (Agent can commit), and the
    refusal says Owner decides it. Not a git folder, no commit, or no `.drillmaster` at HEAD: off.
    It is read per call from the call's folder, never from a cache by project key: two worktrees
    of one project can differ. `link` (setup) keeps any field `.drillmaster` already has instead
    of writing only its two. Tests set it by committing the file in a test work folder.
  - The call: `query_logs({artifact: {item: "KEY or wi_...", name: "<name>"}})`, alone:
    with any other argument it is refused. One artifact per call, never inlined into records.
  - Off: refused, saying that `"read_artifacts": true` in `.drillmaster` turns it on and that
    Owner decides it; the tool's description says the same, and that records always show each
    artifact's name, type and size.
  - An unknown item or name is refused, naming the item's artifacts with their sizes; a key that
    several items share is refused as `work_item_status` refuses it, listing them.
  - The bytes are read as the viewer reads them (`App.artifact`, `App.artifactBytes`): the name
    is checked against the item's recorded artifacts, then this machine's own copy is read
    (one attached but not pushed yet lives only there), else the clone (`RepositoryPublisher.
    readArtifact`: main, the remote's, the item's branch). One this machine has neither of says
    so; no fetch is made. The type is the recorded `media_type`.
  - The file is returned as it was uploaded, whole (Owner: "uploaded file is uploaded file"): no
    cut, no paging, no size limit of its own beyond the 5 MB every artifact already has at upload
    (`MAX_ARTIFACT_BYTES`). Agent knows the size from the record before it asks.
  - Text (the text and source types of `artifacts.ts`, SVG included): a text content block with
    the file's text, decoded as UTF-8. A file that is not valid UTF-8 (a Latin-1 log, say) comes
    back whole as an embedded resource, `{type: "resource", resource: {uri:
    "drillmaster-artifact://<item>/<name>", mimeType, blob}}`, its bytes in base64. Validity is
    checked with `new TextDecoder('utf-8', {fatal: true})` (`Buffer.toString` never fails), and
    `ToolResult` widens for this block as for the image block.
  - Images (PNG, JPEG, GIF, WebP): returned as an MCP image content block
    (`{type: "image", data, mimeType}`) beside a short text block naming it and its size.
    `ToolResult` (`app.ts`) widens to allow it; the shim already passes results through as they
    are. SVG (`image/svg+xml`) is returned as text. Drillmaster sets no limit tied to a client
    (Owner): what a client does with a large result is the client's matter.

### Additions to the existing tools

- 🟩 **D12. `work_item_status` adds three fields:** `tokens` (the item's `itemTokensView`, its
  lines per model shortened to model, tokens and cost), `measures` (for a delivered item, its row
  as in `view: "measures"`, with the judged occurrences per measure: step, why, event ids; none
  for an open or abandoned item), and `post_mortem` (Agent's keep and change in full, as
  recorded). Its `{step}` / `{stage}` captured traces stay as they are; the description points to
  `query_logs` for history across steps and items.
- 🟩 **D13. `workflow_retrospective({})`** returns, beside its summary, `query: {retro: "<id>",
  retro_items: "<id>"}`, and its note says to read the evidence behind a line with
  `query_logs` and those filters. The tool description says the same. The summary's lines
  keep their item ids.
- 🟩 **D14. No change** to `workflow_get`, `workflow_find`, `work_item_find` (beyond D2's
  `DRILLMASTER_TOOL`), `workflow_stage`: they already answer what they are for.

### The retrospective skill

- 🟩 **D15. The retrospective skill only learns where the data is.** This round exposes data; it
  does not redesign the retrospective (Owner, Q5). `skills/retrospective/SKILL.md` step 3, which
  today says to dig with `work_item_find` and `work_item_status`, also names `query_logs` with
  `retro` and `retro_items`, and lists R1 to R17 as the queries that answer them. The steps, what
  Agent records and how, and "changes nothing" stay as they are.
- 🟩 **D16. Nothing changes in what a retrospective records** (Owner, Q5): no evidence field, and
  no rule on how proposals cite the data.
- 🟩 **D17. The skill's description, the README's tool table, and `docs/` concept text** name the
  new tool where they list tools.

### Working time and cost per stage and step (Gemini's request; Owner: "Fold it into #74")

Gemini built viewer UI that reads these fields, so their names are kept as given. Unlike the rest
of this round, this adds data: a working time derived from the recorded events, and the step
tokens were spent on, which is not recorded today. Owner asked for it after "only expose what we
already have", so this section is the exception Owner made. It adds: `step_guid` on token parts
and reviewer calls (recorded), and `working_seconds` per item, stage and step (derived), also in
`work_item_status` and in `view: "measures"` rows.

- 🟩 **D20. Working time, derived from the recorded events.** An item's clock runs only while a
  session holds it:
  - A holding opens at `work_item_started` or `work_item_resumed`; a resume by the session that
    already holds the item opens no second one. The holder is the take-up's `session_id`, else
    the session the hook's `session_bound` bound for that take-up; failing both, the holding has
    no session, and its time runs to the item's next own event.
  - It closes at the first of: `work_item_stopped` (an explicit stop, or `implicit: 'switched'`
    when the session took up another item), `work_item_delivered`, `work_item_abandoned`, or the
    holding session's `SessionEnd` trace.
  - When another take-up comes first (a resume with `took_over_from`, after a crash or a closed
    terminal with no SessionEnd), the holding closes at the holder session's last own event on
    the item: its traces and its calls of Drillmaster's tools. Background records never stretch
    it: `tokens_used`, `reviewer_used`, `measures_judged`, `late_measures_judged` and Owner-words
    judgements are not the session's own (Q9).
  - An item still open and held counts up to the holder's last own event on it.
  - A session that stays open but idle still holds the item, so waiting on an Owner gate or an
    Owner skip overnight counts as working time (Gemini; Q8). A stop or a switch pauses it.
  - Time is given to the step the item is at. Its position changes at a passing `gate_verdict`
    and an accepted `step_skip_decided` (their `next`), at an `input_set` with `goes_back`, and
    at `work_item_updated` (`resumes_at`); it starts at `work_item_started`'s `stage`/`step`.
    Events that give numbers only are mapped to the step's GUID in the item's workflow version
    at that moment (the start's `workflow_version`, changed by each `work_item_updated`), so
    the time survives renumbering. A step without a GUID (before GUIDs, the built-in 0.1) is
    counted under its stage and step numbers. A step the item sits on for the moment before its
    condition skip is recorded gets those seconds.
  - Past the last step (`done`, `next.stage` null) until delivery: counted on the item's last
    step (Owner, Q10). The last step is the one whose passing verdict or skip ended the route;
    for an abandoned item, the step it stopped at, or its last passed or skipped step when it was
    abandoned past the last step (`stage` and `step` null).
  - Rolled up per step (revisits included), per stage (the sum of its steps), and for the item,
    in whole seconds: `working_seconds`. Computed from the events alone, so it holds for every
    item, old ones included.
- 🟩 **D21. Tokens per step: recorded from now on.** Today a `tokens_used` part is one item's
  replies over a read, so the step they were spent on is lost.
  - `partsOfReplies` (`tokenBooking.ts`) splits parts by the step the item was at when each
    reply was made (the reply's `at` against the item's positions, D20), and each part gets
    `step_guid?: string | null` (null: on the item, at no step, such as before delivery after the
    last gate). The fold keeps each item's positions over time in `WorkItemState` for this, made
    by the same rules as D20. Subagents' replies are booked by their parent session
    (`sessionItemAt`), so they split by step too.
  - `reviewer_used` gets `step_guid?` for the reviews of one step: a gate review
    (`GATE_REVIEW_KIND`) and a skip review (`SKIP_REVIEW_KIND`), from the step they judge; and a
    labels check made at a gate or skip, at that step. Owner-words, measures and stage reviews get
    `step_guid: null`, written out (0.27 writes the field on every part and reviewer call). What is
    recorded stays as it happened; Q10 places it when the page and the status roll it up.
  - No migration. An item with any `tokens_used` part or `reviewer_used` written by a
    Drillmaster before 0.27.0 (by the event's `drillmaster_version`) gets `cost: null` and
    `tokens: null` on all its stages and steps, never guessed; its item total stays as it is. So
    an item that a second machine still on 0.26 worked on also comes out null, as it should. On
    0.27 events a missing `step_guid` is an error in the build, and `null` means "no step".
  - A step's `tokens` and `cost`: Agent's replies at the step plus Drillmaster's reviews of that
    step (gate, skip, and labels checks at it). The item's last step (D20) also takes what came
    past the last step and after delivery or abandon (Owner, Q10): Agent's replies then
    (`step_guid: null`, or `closed`) and Drillmaster's measures judgement. What stays on no step,
    in the item total only: a start's labels check, and Owner-words reviews (one booked to two
    items stays unplaced on both). The item total is the sum over its steps plus those. That total
    includes Agent's replies after delivery, which the measures (`agent_tokens_per_item`) and
    `itemTokensView.agent` leave out (#69, Owner's Q1 there): a page's sum over steps can exceed
    the measure's value. Both are right; neither is changed to match the other. `tokens` is the sum of every kind of token (`totalsOf`);
    `cost` the list-price cost as #69 defines it, null when any model's price is unknown.
- 🟩 **D22. The `WorkItemPage` contract, additive** (`server/src/core/workItemPage.ts`, the server
  side of the viewer's page; Gemini's viewer reads these exact names):
  - The item: `working_seconds: number`, `measures_judged: boolean`: true when Drillmaster judged
    the item's measures with a result (a `measures_judged` event with `measured`, or an older
    judgement); a judgement that failed is false (`WorkItemState.measures_judged` is also true
    for one that was tried and failed, and keeps that meaning).
  - Each stage and each step: `working_seconds: number`, `cost: number | null`,
    `tokens: number | null`.
  - This round does not touch `server/viewer`: the viewer's `types.ts` and the UI that shows these
    fields come with Gemini's work. If this lands first, today's viewer ignores the new fields.
- 🟩 **D23. Queryable for Agent too.** `work_item_status` adds `working_seconds` and `steps`: one
  entry per step the item went through, `{step, working_seconds, tokens, cost}`, and the same per
  stage; `query_logs` `tokens` and `reviewer_call` records carry the step (D3) when recorded, and
  `view: "measures"` rows add `working_seconds`. `steps` filters `tokens` records by it.
- 🟩 **D24. Files touched by this section:** `core/events.ts` (`step_guid` on parts and
  `reviewer_used`), `core/state.ts` (positions over time), `core/tokenBooking.ts`
  (`partsOfReplies`, `tokensByItem` by step), `core/tokenViews.ts`, a new `core/workingTime.ts`,
  `core/workItemPage.ts`, `app.ts` (the `review` booking with the step at the gate, skip and
  labels call sites; `work_item_status`). Nothing in `server/viewer`.

### Agent's pressure test in the sandbox (Owner: fold the gaps and clarifications into #77)

Agent ran about 50 read-only calls against the sandbox and reported where valid-looking queries
answer empty or zero without saying why. Each finding was checked in the code. These are folded
in; still out of this round: counting repeated texts, finer measures than whole seconds, a seed
with rejections and artifacts (a sandbox script fix of its own), and review warnings in the
retrospective summary (a change to `retroSummary`, its own issue).

- 🟩 **D25. Owner's questions name their work item.** The 26 `owner_question` records Agent saw
  are `owner_words_judged` (written at `app.ts` 2201); each `judged[].question` is a question
  key, and the record has `items: []`, so `{items: ["#3"], kinds: ["owner_question"]}` finds none.
  - Its `items` become the work items its keys name. Keys are read by their prefix
    (`questionKeyOf`, `state.ts` 10-24): `owner_gate <wi> <stage>.<step>`, `step_skip <wi>
    <stage>.<step>` and `item_abandon <wi> <move>` name the item; staging, proposal and retro-plan
    keys name none. `owner_commented` keeps the `work_item_id` its event already has
    (`events.ts` 756-762, `records.ts` 185) and reads its `question` key the same way.
    `owner_asked` (legacy, before 0.7; nothing writes it now) holds question texts, not keys, and
    names no item.
  - The ids are read at projection (event-local, so the per-event cache of D8 stays); an id the
    state doesn't know is dropped at query time, as a `join_key` is joined there
    (`logQuery.ts` 258).
  - A record whose keys name exactly one item and one step takes that step, resolved in the
    version that item was on when the question was read: its last `work_item_started` or
    `work_item_updated` at or before the event in the snapshot, read at query time as
    `joinedItemOf` reads the events. Not the event's own version (an item-less event is stamped
    with the project's version, `app.ts` 1002-1004), and not the item's version now (a later
    update may renumber its steps). So `steps` finds it by number or by name. The step label's
    cache key (`logQuery.ts` 470) takes that version. A record over several items or steps takes
    no step.
  - So `item_less: true` no longer returns these records; that is intended.
- 🟩 **D26. A filter that no asked kind can carry is refused.** Today it answers zero
  (`logQuery.ts` 222-228). The kinds each filter carries on are kept once, as a `FILTER_KINDS`
  table in `records.ts`, which the refusal, the tool's description (D30) and the tests all read:
  - `accepted`: `gate_verdict`, `skip_decided`, `labels_checked`;
  - `failed`: `tool_call`, `reviewer_call`;
  - `rules`: `gate_submitted`, `gate_verdict`;
  - `report_kinds`: `report`; `roles`, `after_delivery`: `owner_words`;
  - `tools`: `tool_call`, `complaint`;
  - `steps`: the kinds whose projection gives a step: `item_started`, `item_updated`,
    `item_stopped`, `item_abandoned`, `gate_submitted`, `gate_verdict`, `review_failed`, the skip
    kinds, the label kinds, `input_set`, `report`, `owner_words`, `agent_question`,
    `agent_message`, `tool_call`, `tokens`, `reviewer_call`, and `owner_question` (D25);
    written as the list that carries, checked against `project()`. Not
    `item_resumed`, `item_edited`, `item_delivered`, `take_up_refused`, `post_mortem`,
    `measures_judged`, `workflow_version`, the staging kinds, `session`, `retrospective`,
    `complaint`.
  - `count_by` values the same way: `rule` (`gate_submitted`, `gate_verdict`), `tool`
    (`tool_call`, `complaint`), `report_kind` (`report`), `review_kind` (`reviewer_call`), `step`
    (as `steps`).
  - With `kinds` given (groups expanded): when no asked kind carries every given facet filter and
    `steps` together, the query is refused, naming each one's kinds, as `view: "measures"`
    refuses the filters it doesn't take. So `{kinds: ["gate_verdict", "tool_call"],
    accepted: false, failed: true}` is refused too. When some kinds carry them all, it narrows to
    those, as today. `sum` and `count_by` are only checked, never narrow: each is refused when no
    kind left after that narrowing carries it (so `{kinds: ["gate_verdict", "tool_call"],
    failed: true, count_by: "rule"}` is refused), and otherwise the other kinds stay in the rows
    (D27's `null` sum, and today's "no rule" or "no tool" rows).
  - Without `kinds` (and without `ids`): the facet filters (`accepted`, `failed`, `rules`,
    `report_kinds`, `roles`, `after_delivery`, `tools`) and `sum` mean exactly the kinds that
    carry all of them, the named-only `tool_call` and `tokens` included; then nothing is in
    `left_out` (today it is added whenever `kinds` is missing, `logQuery.ts` 205, 280). So
    `{tools: ["Bash"]}` answers Bash's calls and complaints, `{failed: true}` the failed tool
    calls and reviewer calls, and `{view: "counts", sum: "tokens"}` sums tokens and reviewer
    calls. When no kind carries them all (`{roles, tools}`), it is refused, naming each one's
    kinds. `steps` and `count_by` do not widen: without `kinds` they narrow among the default
    kinds, the bulky ones stay out and in `left_out`, as today. (This replaces a special case for
    `tools` alone.) The cursor's hash covers the raw arguments (`logQuery.ts` 102-106), and the
    kinds are worked out from them the same way on every page.
  - Also refused, before the views branch so `view: "measures"` refuses them too: `items` with
    `item_less: true`; `retro_items` with `item_less: true`; `from` not before `to`. Only
    `item_less: true` counts; `item_less: false` is no filter, as today (`logQuery.ts` 219).
- 🟩 **D27. `sum` only where there is something to sum.** `sum: "tokens"` or `"cost"` carries on
  `tokens` and `reviewer_call` records (D6). With `kinds` given and neither in them, it is
  refused, naming the two. With them among other kinds, each row's sum is over those records
  only, and the answer always says `sum_over`: the kinds it summed. A row with no such record
  shows `null`; a row whose records all had a model of unknown price keeps today's `cost: 0` with
  `records_of_unknown_price` (`logQuery.ts` 614-628). The description says both.
- 🟩 **D28. What was cut when it was recorded says so.** Some texts are cut by the hook before
  they are stored, so the query's `cut` (D9) can't show it. Each such record says so, and the
  description lists the limits:
  - tool output: at most its last 20 lines and 2,000 characters (`hooks.ts` 38-39, 99-104). The
    trace already records `output_may_be_shortened` and `capture_found_nothing` (`events.ts`
    515-517, `hooks.ts` 197-198), which `traceRecords` drops today (`records.ts` 390-401): the
    `tool_call` record shows both, and its captures in full (with their `fields`). A capture that
    found nothing is the case the stage review warned of: the pipeline kept nothing on a green
    run, so the 20-line tail was kept instead (`hooks.ts` 199-202). The record adds
    `output_tail: true` when its output has 20 lines or begins with the hook's `...` mark: it may
    have been longer. Captures keep at most 50 entries of 300 characters (`toolCapture.ts` 6-7).
    `captures` stays a `full` field (`records.ts` 104); the flags (`output_tail`,
    `output_may_be_shortened`, `capture_found_nothing`, `input_cut`, `message_cut`) show on
    every page, `full` or not.
  - a tool call's input: cut at 2,000 characters with a trailing `...` (`hooks.ts` 37, 69-73):
    `input_cut: true` when it ends so at that length.
  - Agent's message: cut at 4,000 characters with `...` (`hooks.ts` 206, 254-256):
    `message_cut: true` likewise.
  - `did` is made at query time by `whatCallDid`, shortened to 110 characters with an ellipsis
    (`toolCalls.ts` 8-9). It takes an optional limit, so `query_logs` makes it whole and cuts it
    like any text, at 500 characters by default (`TEXT_LIMIT`, D9): `cut` gives its full length
    when longer, and `full: true` gives it whole. The viewer's page keeps 110. The description
    says so.
- 🟩 **D29. A version's edits as a count unless `full`.** A `workflow_version` record lists every
  edit (`logQuery.ts` 512), so the first page of a query with no arguments is mostly one setup
  version's 17 edits. Without `full`, `edits` is left out and `edit_count: n` given; with `full`,
  the list as today. (`cut` stays a map of texts to their lengths: no entry there.) The order
  stays oldest first (D6). The retrospective skill's workflow query gets `full: true`, and R2 of
  the R1-R17 test reads `full: true`.
- 🟩 **D30. The tool's description answers what Agent had to find out by trying:**
  - the kinds each filter and `count_by` value carries, read from `FILTER_KINDS` (D26), and that
    `sum` is for tokens and reviewer calls (D27);
  - rules: an accepted verdict passed every rule of its step, which `workflow_get({version})`
    lists; a verdict names only the rules that failed; a hand-in's self check is Agent's own
    check per rule, not the reviewer's;
  - the limits cut when recorded (D28);
  - start times are in `work_item_find`, and time per step in `work_item_status.steps`.

### Agent's second pressure test (Owner: "Yes, fold them in")

Agent ran 36 read-only calls on the D25-D30 build and confirmed those fixes. Of its five new
findings, three are folded in here, each checked in the code. The other two stay out:

- `changed_work_after` is true after any Bash or PowerShell call (`WORK_CHANGING_TOOLS`,
  `ownerInputs.ts` 38), so an `ls` counts as a change. That predates #74 (it came with #66).
  (Folded in later as D42; only `query_logs` shows the field, not the viewer.)
- Talk after a retrospective lands in the next one's window. That is what `(prev, X]` means:
  the next retrospective should see what was said after the last one. No change.

Also still out: finer durations than whole seconds, `count_by` on more than one field, a filter
by artifact, grouping identical texts, and the richer sandbox seed (a sandbox script fix of its
own).

- 🟩 **D31. `count_by` alone counts the kinds that carry it.** Today
  `{view: "counts", count_by: "tool"}` reads the default kinds, which leave tool calls out, so it
  answers one row, "no tool: 413", and puts the 686 calls under `left_out`; `count_by: "rule"`
  answers 389 under "no rule" (`logQuery.ts` 348-351). From now on, when a query has no `kinds`,
  no `ids`, no facet filter and no `sum`, a `count_by` value listed in `COUNT_BY_KINDS` other
  than `step` (`rule`, `tool`, `report_kind`, `review_kind`, and `by` from D33) reads exactly the
  kinds that carry it, the bulky ones included, with no `left_out`. This amends D26, where
  `count_by` never widened.
  - When a facet filter or `sum` is given, they set the kinds as D26 says and `count_by` only
    checks, as today: a record of those kinds without the field counts under "no <field>". So
    `{failed: true, count_by: "tool"}` still shows the failed reviewer calls under "no tool",
    and nothing drops out of `total` unseen. (Intersecting the two would silently change what
    `total` counts.)
  - With `kinds` or `ids`, nothing changes.
  - `count_by: "step"`, like `steps`, does not widen (nearly every kind carries it) and keeps
    `left_out`. `steps` given with a widening `count_by` doesn't stop it: `{steps: ["1.2"],
    count_by: "tool"}` reads the kinds that carry `tool`, and `steps` then narrows them as D26
    says, to tool calls (a complaint has no step).
  - A widened count can still show "no rule": an accepted verdict by Agent names no rule, an
    Owner verdict names its step's rules as `step_rules` and no `rules` (D34), and a hand-in of a
    step without rules names none.
  - The description's sentence on widening (`app.ts` 740) says that `count_by` alone widens too,
    except `step`, and that an accepted verdict counts under "no rule". The D26 test titled
    "without kinds, steps and count_by narrow among the default kinds" is renamed: only `steps`
    still does.
- 🟩 **D32. A text search says where it matched.** `text` searches every field of a record's
  event-made fields (`textOf`, `logQuery.ts` 374, applied at 239), including those shown only
  with `full` (`input`, `output`, `captures`, `ops`). So "Fix before approving" found a
  `change_staged` record whose visible fields hold none of the words: they are in its `ops`.
  - With `text`, each record gets `matched_in`: the record's top-level fields (no paths inside
    them) in which at least one of the words was found, in field order, by the names the record
    shows them under. `named` (`logQuery.ts` 548) renames some fields: `target_stage_guid` is
    shown as `target_stage`, `kept_step_guids` as `kept_steps`, `go_through_step_guids` as
    `go_through_steps`, and `work_item_ids` (a retrospective's) as `work_items`; `matched_in`
    uses the shown names. A field shown only with `full` is named all the same, so Agent knows
    to ask for `full`.
  - What a search covers is unchanged: every word must be found somewhere in the record's
    event-made fields. The texts `named` makes at query time (`did`, a version's edits) are not
    searched, as today.
  - The words are matched against whole fields, before the 500-character cut, so a named field
    may show the word only past its cut: `cut` says so, and `full` shows more.
  - `matched_in` is computed in `queryLog`'s match step and kept on the match, and `out` adds it
    after the cut and the removal of full-only fields, so it is never cut or removed itself.
  - The description says all of this in one sentence.
- 🟩 **D33. A `by` filter: who decided.** All 24 skips in the sandbox count under `skip`, and
  only `by: "condition"` in each record tells an automatic skip from one Owner approved.
  - A new filter `by` takes a list of `agent`, `drillmaster`, `owner` and `condition`, and keeps
    records whose `by` is among them.
  - It carries on the records that show a top-level `by`:
    - `gate_verdict` (`agent`, `drillmaster` or `owner`);
    - `skip_decided` (also `condition`);
    - `input_set` (`agent`, `drillmaster` or `owner`, `records.ts` 311).
    
    So `FILTER_KINDS.by` is those three, and their records get a `by` facet.
  - Not covered:
    - `skip_requested`'s `decided_by` says who is to decide, not who did.
    - `stage_decided` has a `by` in its event, but its record doesn't show it.
    - `agent_question`'s answers have `by` only inside a list.
  - The argument is an array of strings in zod, as `roles` and `report_kinds` are (`app.ts` 335,
    342), with the four values as an enum only in the JSON schema. `queryLog` refuses a value
    outside the four with the list, next to the `roles` check (`logQuery.ts` 202).
  - `by` joins `FILTER_KEYS` (`logQuery.ts` 109), so a cursor is tied to it, and `FACET_FILTERS`
    (321), so it narrows and widens like the other facet filters (D26). The measures view
    already refuses it, since it isn't among that view's filters.
  - `count_by: "by"` counts by it, carried on the same three kinds (`COUNT_BY_KINDS.by`). A
    record without one counts under "no by", the label `valuesOf` gives the other fields. It
    widens as D31 says.

### Agent's test on a copy of Keeper's history (Owner: "fold those into this issue")

Agent ran 86 read-only calls on a sandbox holding a copy of Keeper's Drillmaster repository (7,672
records and 33,665 tool calls). Each finding below was checked in that copy and in the code. Owner
chose to fold the fixes into #74, since a retrospective would draw wrong conclusions from them.
Left out: comparing workflow versions (a feature of its own), pre-0.24 retrospectives as records
(#66: no legacy features; Keeper's next retrospective starts a window, and `from` covers it until
then), and grouping by more than one field.

- 🟩 **D34. An Owner verdict names its step's rules, not failed ones.** `decideOwnerQuestion`
  (`questions.ts` 295-307) writes every rule of the step into an Owner verdict's `rule`, accepted
  or rejected: Owner judges the whole step. So in Keeper `concept 1.5` shows 81 verdicts against 24
  hand-ins, and D30's sentence "a verdict names only the rules that failed" is wrong for Owner's.
  Agent's verdict names the one rule its self check failed (`work.ts` 606); Drillmaster's cites
  the one rule its review names, accepted or not (`review.ts` 130-135).
  - The record of a verdict `by: "owner"` shows them as `step_rules` (`[]` for a step without
    rules), and has no `rules` field and no `rules` facet. So `rules` and `count_by: "rule"` find
    the rule Agent's or Drillmaster's verdict cites, never an Owner verdict. A hand-in keeps its
    self check's rules.
  - `measureDeliveredItems` (`measures.ts` 208) counts a rejection by rule only when the verdict
    is not Owner's; an Owner rejection still counts by step and in `gate_rejections_per_item`, so
    `rejections_by_rule` can add up to less. This reaches the measures view, `work_item_status`
    (`app.ts` 2899) and the retrospective summary's rule lines (`retroSummary.ts` 79).
  - A rule's history (`history.ts` 100-101) no longer lists an Owner verdict as "citing it".
  - The description: an Owner verdict judges the whole step and names its rules as `step_rules`;
    `rejections_by_rule` leaves Owner's rejections out. The retrospective skill's "per rule" line
    (`SKILL.md` 22) says the same.
- 🟩 **D35. Owner's words as recorded.** About half of Keeper's `owner_words` records are text
  Claude Code put into the prompt (task notifications, messages from other sessions, system
  reminders). Owner asked whether removing it is needed. It isn't for this round: no Owner gate
  or skip decision in Keeper quotes such text (0 of each), Agent reading the records tells it
  apart, and recognising every injected format is a nest of special cases. Accepted with it: the
  retrospective summary's count of Owner's inputs (`retroSummary.ts` 104) counts such prompts,
  and the measures judge reads them, so an Owner friction may cite one. The description says
  Owner's words hold such text too.
- 🟩 **D36. Days in date order.** `count_by: "day"` rows are ordered by count like the others
  (`countsOf`, `logQuery.ts` 682). They are ordered by day instead, oldest first, or newest first
  with `newest_first`. Past `MAX_COUNT_ROWS` (200) the last 200 days in date order are kept (not
  the first 200), `newest_first` reverses those same 200, and `more_rows` counts the older days
  left out.
- 🟩 **D37. Empty filters refused.** `kinds: []` answers "No asked kind carries . Asked: .", and
  a blank `text` matches everything (`logQuery.ts` 238). An empty list in any list filter
  (`kinds`, `ids`, `items`, `steps`, `rules`, `versions`, `sessions`, `roles`, `report_kinds`,
  `tools`, and `by` from D33, so built after it) is refused naming the filter, and a `text` with
  no words in it is refused. It is a `queryLog` refusal, not zod's, so the message names the
  filter, and it runs before the measures view returns (`logQuery.ts` 200), so every view
  refuses.
- 🟩 **D38. An empty sum says why.** When no matched record is of a summed kind, so every row's
  sum is `null` (D27), the answer's `note` says why it may be: tokens and costs are recorded from
  Drillmaster 0.26.0 (`FIRST_VERSION_COUNTING_TOKENS`, `measures.ts` 30), per step from 0.27.0,
  and a session's transcript may not have been read. When the count also has its "several" note
  (`logQuery.ts` 694), the two sentences share the `note`.
- 🟩 **D39. Measures cover delivered work.** The description already says the measures view has a
  row per delivered work item (`app.ts` 744); it adds that rejections on work not delivered are
  in the records and counts views.
- 🟩 **D40. Working time drops gaps over 30 minutes** (Owner: "a gap over 30 minutes should be
  dropped ... 15 minutes could be a really long test"; "both must be counted the same. both is
  dropped if above 30 minutes"). It counted every second a session held an item (D20), so KEE-68
  shows 502,330 seconds, 5.8 days. This supersedes Q8 and amends D20 and D22.
  - Within a holding, the times that mark activity are its start, its end, and the holding
    session's own events on the item (`isOwnEventOfItem`, as the holding's end uses today; any
    session's when the holding has none, as `lastOwn` does). Times outside the holding are
    ignored, and they are sorted, since log order is not time order across machines.
    Built: Drillmaster's own events (hand-ins, verdicts, reports) carry no session, so a
    session's activity is its traces, which wrap every call; the older working-time tests made
    of bare verdicts got the call's trace beside each verdict.
  - Between two neighbouring times, on whole seconds (`secondsAt`), a gap of 1,800 seconds or
    less counts whole and a longer one counts zero; so the steps' seconds still add up to the
    item's.
  - A running call counts whole, however long: a gap inside the span from a `PreToolUse` trace to
    the `PostToolUse` or `PostToolUseFailure` trace of the same `tool_use_id` and session counts,
    since both are recorded for every call (Owner: "wouldn't this require call time"; it needs
    nothing new). Not an `AskUserQuestion` or `ExitPlanMode` call: they wait on Owner, and a wait
    counts like any gap. A span without its end counts nothing beyond the gap rule. A call's span
    is cut at the holding's start and end: only the part inside the holding counts.
  - Accepted: a call that waits for Owner's permission before it runs counts whole, since the
    hook runs before the permission prompt and nothing recorded tells that wait from the run.
    Such waits are usually short; telling them apart would need a new hook.
  - Owner's waits count like any gap: a gate or a question left waiting over 30 minutes counts
    zero.
  - This changes `working_seconds` wherever it shows: the page data, `work_item_status`, the
    measures view and its `sort_by`. The holdings themselves are unchanged. The doc comments
    saying the seconds are the holdings' sum (`workingTime.ts` 5-16 and 26, `workItemPage.ts` 44)
    are rewritten, and the description says gaps over 30 minutes don't count.
- 🟩 **D41. Old late measure judgements no longer count** (Owner: ignore them). Builds before 0.24
  judged an item's measures again after delivery (`late_measures_judged`), and
  `judgedMeasuresOf` (`measures.ts` 128-140) adds their occurrences to the judgement at delivery,
  and measures only they judged (`newlyJudged`, 138). In Keeper two late runs over the same
  events count twice, and a long-lived session's later words count against a delivered item:
  KEE-55 shows 37 Owner frictions, 22 distinct, 36 judged after delivery. Since 0.24 measures are
  judged once, at delivery (`itemsWaitingForMeasures`, `judgedMeasures.ts` 64).
  - Late judgements are left out of `measureJudgementEventsOf` and `judgedMeasuresOf`, for old
    and new items alike. This amends round 27's A6/D11, which kept adding them.
  - What changes with it: the measures, the scoreboards (`scoreboards.ts` 72) and so the
    retrospective summary, the changes page and the stage review's prompt; and the marks
    (`marks.ts` 40, 57) on the work item, workflow and Drillmaster pages (`workItemPage.ts` 122 and
    311, `workflowPage.ts` 432, `drillmasterPage.ts` 65). The stale comment at `marks.ts` 56 goes.
  - What stays: the item's timeline still shows a late judgement as what was recorded
    (`views.ts` 148, `no-legacy.test.ts` 84), and `query_logs` lists it as `measures_judged` with
    `late: true`; the description says late judgements count in no measure.
- 🟩 **D42. `changed_work_after` counts file edits only** (Owner: no preference). It was true after
  any Bash or PowerShell call (`WORK_CHANGING_TOOLS`, `ownerInputs.ts` 38), so an `ls` counted.
  Telling a changing shell command from a reading one is guesswork, so it now means a Write, Edit,
  MultiEdit or NotebookEdit call followed Owner's words; the description says so. Only
  `query_logs` shows this field (`records.ts` 544).

### Release

- 🟩 **D18. 0.27.0**, stacked on round 30's PR #75 (0.26.1): the two touch the same files after all
  (`app.ts`, the version, the manifests, README, the plans index and the bundle), so the
  Dispatcher stacked them. #75's branch is merged in, never rebased; the bundle is rebuilt after
  the merge and committed.

## Open questions for Owner

- 🟩 **Q1. The tool's name.** Owner: `query_logs`, "it looks like its a query tool you are
  creating, not a reading tool".
- 🟩 **Q2. Records or raw events?** Owner: records (D3), stable and readable, which leave out
  internals; no raw events.
- 🟩 **Q3. Tool calls of every tool, or only failures and Drillmaster's?** Owner: every tool's
  calls, only when asked for by name (`kinds: ["tool_call"]`). Owner asked how Agent then knows
  of them; Owner agreed to the four ways in D5 ("its an agent first tool, so agents should have
  the biggest say").
- 🟩 **Q4. Artifacts' content.** Owner: yes, as a setting per project in `.drillmaster`, off by
  default, as long as Agent knows the size before it reads (D19); only the committed value
  counts (Owner, after the review found Agent can edit the file). Weighed with Owner: a
  retrospective is mostly about the workflow, not the product; context cost; code has a better
  source in git; the clone read path; unredacted content. None forbids it; the cost ones are why
  it is one artifact per call, and sizes show first. Owner: no limits tied to Claude; an artifact
  comes back whole, as uploaded.
- 🟩 **Q5. Should a recorded analysis name the records it rests on?** Owner: out of scope, "we are
  not designing the retrospective. only exposing data for potential retrospective". D15 and D16
  are trimmed to that.
- 🟩 **Q6. Should Owner's words outside any work item show** (said in a session on no item, such as
  the retrospective's own talk)? Owner: yes; they come with `items: []`, and `item_less: true`
  reads just them.
- 🟩 **Q7. Time per step?** Owner: no; "stop adding new data. we only want to expose what we
  allready have". The step minutes and Owner waits are out of the plan; time shows as the
  records' own `at`, and minutes per item as already counted.

- 🟩 **Q8. Does a gate left waiting overnight count as working time?** Owner: yes, while a session
  holds the item; a stop, a switch or closing the session pauses it. Superseded by D40 (Owner:
  "both must be counted the same. both is dropped if above 30 minutes"): a wait over 30 minutes
  counts zero.
- 🟩 **Q9. Where does the clock end after a crash with no stop?** Owner: at the holding session's
  SessionEnd when there is one, else at its last own event on the item, not at the next take-up.
- 🟩 **Q10. Where do replies and time go that are on no step?** Owner: on the item's last step,
  both past the last step before delivery and after delivery. Before the item's start nothing
  counts, as #69 decided.

## Build order

1. 🟩 Tests first: the new fixture and the failing tests below, committed before the code. Built: the fixture and the tests were written alongside the code of steps 3 to 5, not committed before it.
2. 🟩 Move `whatCallDid` from `workItemPage.ts` to a shared module (no change in what it does);
   the viewer page keeps its output.
3. 🟩 `core/records.ts`: the record kinds, the projection of each event kind (D3, D4, D10), the
   per-event cache and the derived lists (D8), the text cut (D9).
4. 🟩 `core/logQuery.ts`: filters (D5), views (D6), paging, the cursor and the size bound (D9),
   refusals.
5. 🟩 `app.ts`: the `query_logs` tool definition, its zod arguments, its case;
   `DRILLMASTER_TOOL` and `READ_ONLY_TOOLS` (D2); `work_item_status` additions (D12);
   `workflow_retrospective` `query` and note (D13); the artifact read, `ToolResult` images, and
   the `.drillmaster` setting in `projects.ts` (D19).
6. 🟩 The retrospective skill (D15), README and concept text (D17).
7. 🟩 Working time and tokens per step (D20 to D24): the fold's positions, `workingTime.ts`,
   `step_guid` on parts and reviewer calls, the page fields, `work_item_status`.
8. 🟩 The bench measurements (D8), version 0.27.0, bundle, plans index.
9. 🟩 Tests first for D25 to D29, committed failing; then `records.ts` (D25, `FILTER_KINDS`,
   D28), `toolCalls.ts` (`whatCallDid`'s optional limit), `logQuery.ts` (D25's join, D26, D27,
   D29), `app.ts` (the description, D30), the retrospective skill (D29); bundle, still 0.27.0.
10. 🟩 Tests first for D31 to D33, committed failing; then `records.ts` (the `by` facet,
   `FILTER_KINDS.by`, `COUNT_BY_KINDS.by`), `logQuery.ts` (`by` in the query and `COUNT_BY`,
   `kindsOf` widening for `count_by` alone, `by` in `FILTER_KEYS` and `FACET_FILTERS` and its
   refusal, `valuesOf` for "by", `matched_in` on the match and in `out`), `app.ts` (the `by`
   argument, its zod schema and the description); bundle, still 0.27.0.
11. 🟩 Tests first for D34 and D36 to D42, committed failing, with the existing tests that flip
   changed with them; then `records.ts` (D34), `measures.ts` (D34, D41), `history.ts` (D34),
   `marks.ts` (D41's comment), `logQuery.ts` (D36, D37, D38), `workingTime.ts` and
   `workItemPage.ts` (D40), `ownerInputs.ts` (D42), `app.ts` (the description: D34, D35, D38 to
   D42), the retrospective skill (D34); bundle, still 0.27.0. After step 10 (D37 takes `by`).

## Tests

- 🟩 **A new fixture, `test/fixtures/fullLog.ts`**, built through the real app as `syntheticLog.ts`'s
  `oneLife` is, holding every record kind of D4: rejections with one and two rules, a review
  failure, skips asked, approved, declined and by condition, an Owner gate and its wait, inputs,
  labels reported, refused and needed (one at a start), reports of each kind, AskUserQuestion
  answered by Owner and filled in by Agent, an answer to Drillmaster's question, Stop messages,
  failed and passing tool calls, tokens and reviewer calls (one booked to two items, one failed),
  a stop, a take-over and a refused take-up, an abandon, an item moved to a newer version and a
  step renumbered there, staging with a hand-in sent back, an ignored staging event and an
  applied version, Owner's words outside any item, and two retrospectives with items delivered
  before and after the first. `reviewed-run.json` (used by `api/no-legacy.test.ts`) stays the
  source of legacy events.
- 🟩 **Unit, `records.test.ts`:** each kind's record from the fixture, with its head (D3); ids
  unique over the whole list; steps named in the record's own version after the renumbering, by
  numbers without a GUID and at 0.1; a gate call's `tool_call` at the step its input names; old
  tool names mapped; a start's label check under the item it made; a reviewer call under both
  items; no record carries `token_hash`, `raw`, `writer`, a transcript path, a workflow document
  or an experiment field (searched in the JSON); legacy events give no record but a Drillmaster
  post mortem's `measured` does; the ignored staging event says why; an Owner answer to
  Drillmaster's question has role `drillmaster_answer`.
- 🟩 **Unit, `log-query.test.ts`:** each filter alone and two together; `retro: X` gives exactly the
  window `(previous.at, X.at]`, for the latest and for the earlier retrospective; `retro_items`
  gives every record of X's items, also those before the window; `retro` with `from` or `to`
  refused; unknown kind, key, step, rule, version, session and retrospective refused, naming what
  is known; `ids` with no `kinds` finds a `tool_call`, and lists a PreToolUse trace id and a
  legacy id in `not_records`; `counts` with `count_by: "rule"` counts a two-rule verdict under
  both; `sum: "cost"` equals the sum of the records' costs; `measures` rows equal
  `measureDeliveredItems` (no row for a delivery after an abandon), sort, page by their own
  cursor; paging walks every record once with no repeat and no gap, also when events are appended between pages,
  one of them at the same millisecond as the bound (they stay out, `total` stays); `items: [k]`
  finds the prompt that started k, and a reviewer call booked to k and another item; `retro`
  with a pre-0.24 retrospective refused, which still bounds the next window; `roles: ["input"],
  after_delivery: false` plus `roles: ["answer"]` (any delivery) count per item as the summary's Owner's words
  do; a cursor with other filters refused; the
  40,000 character bound holds for 200 long records, and a single record of five 8,000-character
  fields with `full: true` comes back alone, cut further, with `cut` saying so; default kinds
  leave out `tool_call` and `tokens` and count them in `left_out`; an unknown name in `tools` is
  refused, naming the tools called; `text` finds words past the 500-character cut.
- 🟩 **Unit, `records-cache.test.ts`:** a second query after one appended trace projects no plain
  event again (a projection counter, added for the test), and a query for `gate_verdict` does not
  run `ownerInputsOf` (a call counter); after a `work_item_edited` changes a key, the next query
  names the item by its new key (labels are added at query time); a query's derived and plain
  records come from one snapshot when an event is appended between them.
- 🟩 **API, `log-tool.test.ts`:** through the MCP call path: the tool is listed and takes no token;
  works off any work item; a not-loaded log is refused with 503, and a folder that is no project
  as `work_item_find` refuses it; the summary's numbers can each be found again with the tool:
  rejections per rule of the summary equal `{retro_items, kinds: ["gate_verdict"], accepted:
  false, view: "counts", count_by: "rule"}`, and the delivered items equal the rows of
  `{view: "measures", retro_items}`.
- 🟩 **API, `find-tools.test.ts`:** a `query_logs` call in a session on a work item does not
  change that item's last activity in `work_item_find`.
- 🟩 **API, `work-item-tools.test.ts`:** `work_item_status` has `tokens`, `measures` and
  `post_mortem` for a delivered item, and no `measures` for an open one.
- 🟩 **API, `retro-light.test.ts`:** `workflow_retrospective({})` returns `query` with its id; the
  note names `query_logs`.
- 🟩 **API, `log-artifacts.test.ts`:** with the setting off, an artifact read is refused naming
  the setting, and records still show name, type and size; with it on, a text artifact comes back
  whole, also one over 40,000 characters, a file that is not valid UTF-8 comes back whole as a
  base64 resource, an image comes back whole as an image
  block with its media type, also one near 5 MB, an unknown name is refused listing the item's
  artifacts, and `artifact` with any other argument is refused; the artifact is read from an item
  branch before its merge, from main after it, and from this machine's own copy before its first
  push; an SVG comes back as text; a key shared by two items is refused, listing them.
- 🟩 **Unit, `projects.test.ts`:** committed `.drillmaster` with `read_artifacts` true, false,
  missing and not a boolean (off); true in the working file but not committed (off); a folder that
  is no git repository or has no commit (off); a work folder in a subfolder of its repository
  reads its own committed `.drillmaster`, not the root's; two worktrees of one project with different
  committed values each answer by their own; setup's `link` keeps a `read_artifacts` field
  already in the file.
- 🟩 **Unit, `working-time.test.ts`:** on the fixture's times: a start to delivery with no stop; a
  stop and a resume (the gap left out); a switch to another item (`implicit: 'switched'`) pauses
  it; a SessionEnd closes it; a crash, then a take-over by another session the next day: the gap
  is not counted, the holding ends at the holder's last own event, and a `tokens_used` or
  `measures_judged` after it does not stretch it; an Owner gate waiting overnight with the
  session still open counts; a resume by the holding session opens no second interval; positions
  from numbers-only events map to GUIDs in the item's version, before and after an update; a revisited step
  (rejection, `goes_back`) sums; a step renumbered by `work_item_updated` keeps its time by GUID;
  time after the last gate passed counts on the last step, and on the step it stopped at for an
  abandoned item; stages sum their steps; the item total
  equals the held intervals.
- 🟩 **Unit, `token-booking.test.ts`:** replies before, at and after a gate verdict split into parts
  of the right steps; a reply after the last gate and before delivery gets `step_guid: null` and
  counts on the last step, as do replies after delivery and the measures review; a start's labels
  check and an Owner-words review stay on no step; a gate review and a skip review record their
  step; a subagent's replies
  split by step; an item with any token event written by a Drillmaster before 0.27.0 (also by a
  second machine) gives `cost: null` and `tokens: null` per stage and step and keeps its item
  total; the item total equals the sum over steps plus what stays on no step; `measures_judged` is false after a failed judgement.
- 🟩 **Unit, `test/unit/work-item-page.test.ts`, and API `viewer-api.test.ts`:** the page JSON has `working_seconds`
  and `measures_judged` on the item, and `working_seconds`, `cost`, `tokens` on every stage and
  step, with these exact names; `work_item_status` has `working_seconds` and `steps`.
- 🟩 **Contract tests:** `markdown-descriptions.test.ts` and the tool-list tests include the new
  tool; the shim lists it.
- 🟩 **The issue's "done when":** a test on the fixture, after its second retrospective, answers
  each of R1 to R17 with the queries in the table alone, asserting each answer holds the records
  the question needs.

- 🟩 **Agent's pressure test, as tests** (`log-query-pressure.test.ts`; D28's long
  output, input and message in a small log of their own, so the fixture's counts stay):
  - D25: the fixture's second Owner gate reading (one key) is found by `items` with its key and by
    `steps` with its step's number and name; an abandon reading by the abandoned item; a reading
    over two items names both and no step; a staging key names no item; a key of an unknown
    item names none; `owner_asked` names none; a reading made before an update renumbered its
    item's steps (in a small log of its own, as the fixture's moved item is asked after its
    move) is named in the numbering it was read in; `item_less: true` no longer lists these
    readings.
  - D26: refused, naming the kinds: `gate_submitted` with `failed`, `session` with `accepted`,
    `workflow_version` and `item_delivered` with `steps`, `tool_call` with `count_by: "rule"`,
    `{kinds: ["gate_verdict", "tool_call"], accepted: false, failed: true}`, `{roles, tools}`
    without kinds, `items` with `item_less: true`, `from` after `to` and equal to it (in records
    and in measures); not refused: `kinds: ["skip"]` with `accepted` (answers decisions only).
    Without `kinds`: `{tools: ["Bash"]}` answers the Bash calls; `{failed: true}` the failed tool
    calls and reviewer calls; `{view: "counts", sum: "tokens", count_by: "kind"}` rows for
    `tokens` and `reviewer_call`; none of them leaves those in `left_out`; `{items: [k], steps:
    ["1.1"]}` gives no tool call and keeps them in `left_out`. `FILTER_KINDS` agrees with the
    facets each kind's records carry, checked over the fixture, and every record of a kind not
    listed under `steps` has no step.
  - D27: `sum: "cost"` with `kinds: ["gate_verdict"]` is refused; with `["gate_verdict",
    "reviewer_call"]`, `sum_over: ["reviewer_call"]` and a row with no reviewer call shows `null`.
  - D28: an output of 25 lines shows its last 20 and `output_tail: true`; 3 lines, none; a trace
    with `capture_found_nothing` and `output_may_be_shortened` shows both, without `full`; an input of 2,003
    characters ending in `...` shows `input_cut`; a message of 4,003 `message_cut`; a `did` over
    110 characters is in `cut` and whole with `full`; the viewer's page still shows 110.
  - D29: the fixture's 2.0.0 version shows `edit_count` without `full` and the edits with it; R2
    reads `full: true`.
  - The R1-R17 test passes; the description test names each filter's kinds (D30,
    `log-tool.test.ts` 23-29).
- 🟩 **Agent's second pressure test, as tests** (`log-query-pressure.test.ts`, on the fixture;
  one api test in `log-tool.test.ts`):
  - D31: `{view: "counts", count_by: "tool"}` alone has no "no tool" row and no `left_out`, and
    its total equals the tool call and complaint records; `count_by: "rule"` alone counts only
    hand-ins and verdicts; `{failed: true, count_by: "tool"}` still counts the failed reviewer
    call under "no tool"; `{kinds: ["gate_verdict", "tool_call"], count_by: "rule"}` still
    counts the tool calls under "no rule"; `count_by: "step"` alone keeps `left_out`;
    `{roles: ["input"], count_by: "tool"}` is still refused. (The first two fail today; the
    others pin what stays.)
  - D32: on `kinds: ["change_staged"]`, a word found only in `ops` names `ops` in `matched_in`
    though the record doesn't show `ops`; a word in a shown field names that one; two words in
    two fields name both; a retrospective found by a work item id that is no prefix of another has `work_items` among its
    `matched_in` (its `summary` names the item too); without
    `text`, no `matched_in`.
  - D33: `by: ["condition"]` gives only skip decisions by condition, at least one; `by:
    ["owner"]` gives the fixture's Owner gate verdicts, Owner-approved skips and the input
    Owner set, all three kinds; `{kinds: ["gate_submitted"], by: ["owner"]}` is refused;
    `by: ["nobody"]` is refused with the four values, in `queryLog` and through `callTool`;
    `{view: "measures", by: ["owner"]}` is refused; a cursor from `by: ["owner"]` is refused
    for `by: ["condition"]`; `{view: "counts", count_by: "by"}` alone counts only verdicts, skip
    decisions and inputs; `{kinds: ["skip"], count_by: "by"}` counts the requests under "no by"; `{steps: ["1.1"],
    count_by: "tool"}` counts only tool calls.
    The D26 test that checks `FILTER_KINDS` against the facets over the fixture gets `by`.

- 🟩 **Agent's test on Keeper's copy, as tests** (on the fixture unless said):
  - D34: the Owner gate verdicts of the fixture's `gated` item (#1, Owner gate 2.1 rejected)
    show `step_rules` and no `rules`; `rules: ["test 1.1"]` on `gate_verdict` finds no Owner
    verdict; that item's measures row has the rejection in `rejections_by_step` and not in
    `rejections_by_rule`; the retrospective summary's rule lines and the rule's history leave it
    out. Existing tests that change: `log-query.test.ts` 198-203 ("counts by rule counts a
    two-rule verdict under both") moves to a hand-in with two self check rules; 139 checks a
    verdict that names a rule; the fixture's description ("rejections with one and two rules")
    and `full-log-fixture.test.ts` 44 are reworded.
  - D36 (hand-made events over three days): the days come oldest first, and newest first with
    `newest_first`; over 201 hand-made days, the oldest is the one left out (`more_rows: 1`).
  - D37: `kinds: []`, `items: []` and `text: "  "` are each refused naming the filter, and
    `{view: "measures", items: []}` too.
  - D38: `{kinds: ["tokens", "reviewer_call"], view: "counts", count_by: "kind", sum: "tokens",
    to: <the fixture's first event>}` has the note and no rows; `{kinds: ["gate_verdict",
    "reviewer_call"], view: "counts", count_by: "kind", sum: "tokens"}` over a window with
    verdicts and no reviewer call has the note and a `null` row.
  - D40 (`working-time.test.ts`): activity 10, 20 and 50 minutes apart counts 30 minutes, the
    50-minute gap none, its step seconds adding up; a 30-minute gap counts; a 40-minute Bash call
    (PreToolUse to PostToolUse) counts whole; a 40-minute AskUserQuestion or ExitPlanMode counts
    zero; a call starting before the holding counts only from the holding's start. The
    existing "counts an Owner gate waiting overnight" (102-117) changes from 710 minutes to 21
    (step 1.1 12, step 1.2 9); the page and viewer-api sums (`work-item-page.test.ts` 122 and
    130, `viewer-api.test.ts` 66) still add up.
  - D41 (a late judgement injected, as `work-item-page.test.ts` 47 does): the item's measures,
    marks and scoreboard count only its delivery judgement; the late record is still listed by
    `query_logs` and the timeline. Existing tests that change: `judged-measures.test.ts` 142-146
    and `work-item-page.test.ts` 45-49.
  - D42: Owner's words followed by Bash or PowerShell only have `changed_work_after: false`;
    followed by Write, Edit, MultiEdit or NotebookEdit, `true`.

## Verification

- 🟩 `npm run typecheck`, `npm test`, `npm run bundle`, and the viewer tests too (the page JSON
  gained fields; the viewer's source is untouched): all pass on the merge with #75.
- 🟩 The bench figures of D8 on round 28's 108 MB log, recorded here against their targets.
  `node --expose-gc server/scripts/bench-query.mjs --items 1000 --traces 100` (112,002 events,
  108.2 MB, this Windows machine), median of 7 queries each right after one appended trace, with
  D20 to D24 merged in: `{retro, kinds: ["gate_verdict"]}` 64 ms (target 500 ms);
  `{retro, kinds: ["owner_words"]}` 201 ms (target 2 s); `{retro, kinds: ["tool_call"], view:
  "counts", count_by: "tool"}` over 49,000 calls 114 ms; `{view: "measures", retro_items}` 137 ms,
  and 155 ms sorted by `working_seconds` (each item's working time reads only its own events, indexed
  once per log). The heap grows by at most 95 MB over the loaded log (target 100 MB), most of it the
  appended traces' snapshot rather than the query. The first query after the load takes 110 ms.
- 🟩 After D25 to D30: `npm run typecheck`, `npm test`, the viewer tests and `npm run bundle`
  again, and Agent's queries from the pressure test rerun in the sandbox: the questions on #3
  are found, the four filter examples and the gate verdict cost sum are refused with the kinds
  named, `{tools: ["Bash"]}` answers the calls, `{items: ["#3"], kinds: ["owner_question"],
  steps: [...]}` finds the reading by its step, a default page of `{kinds: ["tool_call"]}` shows
  `capture_found_nothing` and `output_tail` (not `output_may_be_shortened`) on the stand-in test
  runs, and the retrospective skill's workflow query
  shows the edits. Result: typecheck clean; `npm test` 1,190 passed (two earlier full runs beside
  other sessions' load timed out in git-heavy files, each of which passed alone, `sandbox-script`
  3 of 3); viewer tests 56 passed; bundle rebuilt. In the sandbox each query answered or was
  refused as above; it has no `tokens` records, so a mixed `sum` shows only the `null` row there
  (the unit test covers both). The bench, back to back with the sources before D25 to D30, is as
  fast: 55 ms gate verdicts, 165 ms Owner's words, 108 ms tool call counts, 121 and 150 ms
  measures.
- 🟩 After D31 to D33: `npm run typecheck`, `npm test`, the viewer tests and `npm run bundle`
  again, and in the sandbox: `{view: "counts", count_by: "tool"}` counts the Bash calls with no
  "no tool" row; `count_by: "rule"` alone counts only hand-ins and verdicts; `{failed: true,
  count_by: "tool"}` keeps its "no tool" row; `text: "Fix before approving"` shows
  `matched_in`; and `{kinds: ["skip"], by: ["condition"]}` gives the automatic skips.
- 🟩 After D34 to D42, the same checks, and on the Keeper copy: KEE-55's Owner friction is 1 (its
  delivery judgement); KEE-68's working time matches a count by hand over its traces (no gap over
  30 minutes counted, its long calls whole); `concept 1.5` is no longer counted on Owner verdicts,
  and the retrospective summary's rule lines leave them out; KEE-55's page data has no late
  marks; `kinds: []` is refused; days come in date order. Then Agent reruns its test there.
  Done (bc1f369): `npm run typecheck` clean, `npm test` 1,213 passed (6 skipped), viewer tests 56
  passed, bundle rebuilt, still 0.27.0. On the Keeper copy: KEE-55's Owner friction is 1;
  KEE-68's working time is 6,551 s, against 6,549 s counted by hand over its traces (the 2 s are
  its holding's start and end); `concept 1.5` on gate verdicts went from 81 to 2 (the cited
  ones); `count_by: "tool"` alone counts 33,827 records with no "no tool" row; `kinds: []` is
  refused; `{kinds: ["skip"], by: ["condition"]}` gives 113 skip decisions; `text: "Fix before
  approving"` names `words`; days come in date order and newest first with `newest_first`. The
  copy has no retrospective with a summary, so the summary's rule lines and the page's marks
  are checked by the unit tests, which read the same code. Agent's rerun is Owner's to start.
- 🟩 A sandbox for Owner: `node server/scripts/sandbox.mjs create <dir> --seed --history 12
  --reviewer claude`. Owner runs `/drillmaster:retrospective` and checks that Agent can read the
  records behind the summary's numbers with `query_logs`.
