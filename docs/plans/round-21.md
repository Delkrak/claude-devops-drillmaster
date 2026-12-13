# Round 21: MCP tools for agents to find work items and the parts of the workflow, and to read any work item (issue #46)

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟧 not built, new or
changed since the version Owner last saw; 🟩 built.

## Context

Owner: "we need a command to list/search work items and policies"

Refining it, Owner narrowed it to tools for agents:

- 🟥 "we are not convering skills in this, only mcp. create seperate issue for that": the slash
  command is issue #50.
- 🟥 "this is not for owner, its for agents", "its an agent first platform": the tools take plain
  arguments, as every Drillmaster tool does, not a search string for a person to type.
- 🟥 On a first agent API: "so nothing about stage or key for work_item find" (so `keys` and a
  position filter are in), and "stage/step can be merged" (so one `at`).

Round 17 (#39, 0.15.0) gives the work tools `work_item_*`; round 19 (#43, 0.16.0, merged) names
the plugin `drillmaster`; round 20 (#44, PR #51, 0.17.0, merged) adds the closed state
`abandoned`. Line numbers below are round 20's. Today:

- 🟥 **Work items:** an agent sees one item at a time. `work_item_status` needs the item's token
  (app.ts:556-568, 995-1001, `buildWorkStatus` 2028-2076), so reading another item's reports or
  pending gate means resuming it, which voids the token of the session working on it;
  `work_item_resume` finds one open item by key or id (`openItemOf`, app.ts:2124-2145, shared with
  `work_item_abandon`, app.ts:1333), and lists items only when it refuses. Nothing lists the
  project's items, or finds them by words, state, position, label or what they wait for. Only the
  viewer does (server/viewer/src/views/WorkItemsPage.tsx, fed by `workItemsListView`,
  workItemPage.ts:242, which places an item at `firstApplyingPosition` in its own workflow
  version).
- 🟥 **Keys:** a delivered item gives its key up; an abandoned item keeps it (Owner's answer to
  #44; `keyHolders`, work.ts:659-664), so a start with it is refused (app.ts:2103) and so is a
  resume (app.ts:2145).
- 🟥 **The workflow:** `workflow_get` (`viewWorkflow`, state.ts:730) returns the overview, one
  stage with its steps and the full text of their rules, or the whole workflow. It gives no links
  from a part to where it is used: which steps check a rule (a step names its rules as
  `"<policy> <rule id>"`, workflow.ts:30), which stages and steps read a label in their `if`,
  which experiments touch a step. Retrospective findings, feedback refs and refusals name parts by
  ref (`rule pr 1.1`, `label ui`, `capture tests`; refs.ts:11), and nothing returns the part a ref
  names.

## What changes for agents

- 🟥 `work_item_find` lists the project's work items and finds them by words, keys, state, where
  they are, labels and what they wait for, in any session of the project, without a token. For
  example: the item Owner names by words ("the login thing") before resuming it; whether a ticket
  already has an item before starting one; what is open or waits for Owner; which items are at a
  step a workflow change touches; earlier work.
- 🟥 `workflow_find` returns the parts of the workflow that refs name or words find, each with its
  full text and its links both ways: the rule behind Owner's feedback, what checks a rule or reads
  a label before a staged change, the part a finding's ref names.
- 🟥 `work_item_status` also takes a key or a work item id instead of a token, so an agent can read
  any item's status, its reports and traces at a step, and what waits for Owner, without resuming
  it and taking it over from the session working on it.
- 🟥 The two find tools only read; `work_item_status` reads Owner's words for the item it names,
  as it does by token today, and takes nothing up. The two new tools are listed in the README's
  tools table; Owner gets a command over them in #50.

## work_item_find

```
work_item_find({
  text?: string,
  keys?: string[],
  states?: ("active" | "delivered" | "abandoned")[],
  at?: string[],
  waiting?: ("owner" | "drillmaster" | "agent" | "labels" | "deliver" | "post_mortem" | "none")[],
  labels?: {[name: string]: true | false | null},
  limit?: number
})
```

Every argument narrows the list: an item is returned when it passes all of them. Within a list
argument (`keys`, `states`, `at`, `waiting`), an item passes when it matches any entry.

- 🟥 **`text`:** words, split at whitespace; each word must appear, without case, as part of the
  item's key, work item id, title or description. A word may appear in any of them. (An old item's
  `issue` is already split into key and title, `nameOf`, issueKey.ts:80.)
- 🟥 **`keys`:** exact keys, compared with `sameKey` (trimmed, without case) as resume compares
  them, never format-checked, so `#118` finds an old item after a project sets a key pattern.
- 🟥 **`states`:** left out, the open items: `isOpen` (work.ts:649), active, or an old item
  delivered without Agent's post mortem. With `keys` and no `states`, every state, so an agent
  checking a ticket before `work_item_start` sees all its items: an abandoned one keeps its key,
  so the key can be neither started nor resumed (ask Owner which key to use); delivered ones gave
  it up and show earlier work on the ticket. An old item delivered without Agent's post mortem is
  `delivered` here, so `states: ["delivered"]` includes it.
- 🟥 **`at`:** where the item is, each entry one of:
  - `"2"`: anywhere in stage 2 (an all-digit entry is a stage number);
  - `"2.1"`: at step 2.1;
  - `"Build"`: anywhere in the stage of that name, matched as `target_stage` matches a name
    (`targetStageOf`, app.ts:2080): exactly, with case; a name several stages share is refused,
    pointing to their numbers;
  - `"0.1"`: the built-in step of a workflow version without stages.
  Entries name stages and steps as the latest workflow version numbers and names them. An item
  matches by its step's GUID: `"2.1"` when its step is that step of the latest version, `"2"`
  when the latest version holds its step in stage 2 (a step moved to another stage follows it).
  An item on an older version at that same step matches though its version numbers it
  differently; an item at a step the latest version no longer has matches no entry. `"0.1"` and
  `"0"` match items at the built-in step in any version, by position (its GUID is empty,
  work.ts:42-59), and are accepted though the latest version has stages. A closed item, and an
  active one past its last step, is at nothing, so `at` leaves it out. An entry that names no
  stage or step of the latest version is refused, listing them and saying that `"0.1"` is always
  accepted.
- 🟥 **Where an item is** is the position the viewer shows: `firstApplyingPosition` (work.ts:240)
  from the fold's position in the item's own version (`workflowOfWorkItem`, work.ts:69), with its
  labels, so a step its condition skips is passed over. An item whose gate at a step is pending is
  at that step.
- 🟥 **`waiting`:** what the item waits for, one value per item, the first that applies:
  - `post_mortem`: an old item delivered without Agent's post mortem;
  - `owner`: an Owner gate or an Owner-decided skip is pending;
  - `agent`: a pending gate whose Drillmaster review failed (`pending_gate.review_failed`,
    state.ts:38): Agent hands it in again;
  - `drillmaster`: a Drillmaster review or skip decision is pending;
  - `labels`: the item waits for labels (`waitingForLabelsOf`, work.ts:408);
  - `deliver`: past its last step, ready to deliver;
  - `none`: the agent on it is doing its step.
  A closed item waits for nothing, so `waiting` leaves it out (`post_mortem` aside).
- 🟥 **`labels`:** the dictionary Agent reports with start, gate and skip; each entry must hold:
  `true` or `false` as reported, `null` not reported. For each item, a name means the label of
  that name in the item's own version, else in the latest version (new code: `namedLabelsOf`,
  state.ts:713, goes the other way, GUID to name), and the item is matched on what it reported for
  that label's GUID, so a renamed label still matches and a name two labels share means the item's
  own. A row's `labels` may show a clashing name with `namedLabelsOf`'s suffix ("ui (in workflow
  1.3.0)"); the filter takes that shown name too, for that GUID. A name no version defines is
  refused; one only an in-between version defines matches no item and is not refused.
- 🟥 **`limit`:** 1 to 200, default 30.
- 🟥 **Refusals:** only an unknown or ambiguous `at` entry, an unknown label name, or values the
  schema refuses (a state or `waiting` value not listed, a `limit` out of range). The schema lists
  the values, so an agent sees them before it calls.

The result:

```
{
  items: [{
    key: "KEE-12", title: "CI runner speed switch",
    summary: "First line of the description",
    work_item_id: "wi_...", state: "active",
    stage: "2 Build", step: "2.1 Review the PR", at: "2.1",
    waiting: "labels", waiting_for_labels: ["ui", "bug"],
    labels: {"bug": true, "ui": false},
    started_at: "...", last_activity: "...", workflow_version: "1.3.0"
  }],
  more: 4,
  not_shown: {delivered: 3, abandoned: 1},
  note: "waiting \"owner\" is as Drillmaster last knew it: Owner may have answered in chat
         since; work_item_status reads it."
}
```

- 🟥 **A row:** `key` is null for an old item without one. `summary` is the first line of the
  description, shortened as the viewer's list makes it (`oneLineSummaryOf`,
  workItemPage.ts:233). `stage` and `step` are named as the item's own version names them; `at`
  is the item's step as the latest version numbers it (`"0.1"` for the built-in step, null when
  the latest version no longer has it), the value `at` filters on. `waiting_for_labels` names the
  labels the item waits for, whatever its `waiting` (a pending gate whose review failed can wait
  for labels too, work.ts:413); left out when it waits for none. `labels` is the item's reported
  dictionary, named as the item page names them (`namedLabelsOf`).
- 🟥 **A closed row** has no `stage`, `step`, `at` or `waiting` (`post_mortem` aside), and says when
  it closed: `delivered_at`; or `abandoned_at`, `abandoned_at_step` ("2.1 Review the PR") and
  `abandoned_why` (its first line), from round 20's `abandoned`.
- 🟥 **`waiting: "owner"` can be stale:** finding reads the fold only and does not run
  `decideFromOwnerWords`, which `work_item_status` does (app.ts:998), so Owner may have answered in
  chat since. The result's `note` says so when a row waits for Owner, and so does the description.
- 🟥 **Order:** with `text`, an item whose key or id equals a word comes first, then those whose
  title holds every word, then the rest; within each, and without `text`, the most recent
  `last_activity` first.
- 🟥 **`last_activity`:** the time of the item's latest event among these:
  - the moves of `ITEM_MOVES` (closing.ts);
  - decisions on it: `gate_verdict`, `step_skip_decided`, `work_item_updated`,
    `work_item_delivered`, `work_item_abandoned`;
  - `work_trace`s of its sessions: Owner's prompts, Agent's stops, and tool calls other than
    Drillmaster's own (`workflow_*`, `work_item_*`, `viewer_open`, `drillmaster_upgrade`), matched
    with `tracedToolPattern`, so with an MCP prefix and under old names too.
  Drillmaster's background records don't count (`post_mortem_written`, `labels_checked`,
  `labels_needed`, `owner_words_judged`, `owner_inputs_judged`, `friction_placed`,
  `late_measures_judged`, the measures): they are Drillmaster's reading, not work on the item.
- 🟥 **`more`:** how many matched beyond `limit`. **`not_shown`:** of the items that pass every
  argument but `states`, how many each state left out, so an empty list of open items never hides
  delivered ones that match.
- 🟥 **Cost:** one read of the log and one fold, as every tool does, plus one pass over the events
  that keeps each item's last activity in a map; never a pass per item.

## work_item_status by token, key or id

```
work_item_status({token | key | work_item_id, stage?, step?})
```

- 🟥 **Exactly one of `token`, `key` and `work_item_id`,** each only naming the item, checked by the
  server as resume checks its two (the schema lists all three as optional, with no `oneOf`).
  Neither, or more than one, is refused, naming the three. In practice:
  `{"token": "..."}`, `{"key": "KEE-12"}`, `{"work_item_id": "wi_...", "step": "2.1"}`.
- 🟥 **With `token`:** the item the token holds, as today; a voided token is refused with
  `UNKNOWN_TOKEN`, which tells an agent another session took the item over.
- 🟥 **With `key`:** compared with `sameKey`, never format-checked. Looked up by rank: the
  open items with the key (`openItemsWithKey`, work.ts:654); when none, the abandoned ones, which
  keep their key (`abandonedItemsWithKey`, work.ts:657); when none, the delivered ones, which hold
  no key but are the ticket's earlier work. The first rank with a match answers: one match there
  answers; several (two open items with one key in old data, two abandoned ones, several
  delivered ones) are refused, each with its `itemLine` (work.ts:677), saying to give the
  `work_item_id`. None at all is refused, pointing to `work_item_find`.
- 🟥 **With `work_item_id`:** that item, in any state. An unknown id is refused.
- 🟥 **One behaviour, whichever names the item** (Owner: "so what it actually need is token | key |
  work_item_id"): it reads Owner's words for that item (`decideFromOwnerWords`, app.ts:998) and
  returns `decided_in_chat` when they decided something, then the same status. So an agent that
  checks its own item by key sees Owner's decision as by token, and the texts that say "call
  work_item_status" (the gate and skip notes, the session brief) stay true as they are. A decision
  read in another session's call is Drillmaster reading Owner's words, right whoever triggers it:
  the session working on the item sees the gate no longer pending, the item moved and
  `last_verdict`, and the reading runs in the project lock as two status calls do today. The words
  read are the item's own window (`wordsWindowOf`, questions.ts:418-435), not the caller's
  session: an "approve KEE-2" said only in a Dispatcher's session decides nothing through a status
  call by key, as it decides nothing by token today.
- 🟥 **The same answer:** `buildWorkStatus` (app.ts:2028-2076) is split into finding the item and
  building its status, so every field is as today, `captured` with `stage` or `step` included,
  and a closed item answers as it does by token (round 20's `abandoned` block, a delivered item's
  summary). `session_stages` is the target of the session that last took the item up.
- 🟥 **Nothing is taken up:** the hook binds only on take-up calls (`takenUpWorkItemId`), so the
  session working on the item keeps its token. `work_item_status` is already in
  `READ_ONLY_TOOLS`. The trace of a call by key or id goes on the caller's own item, if any, with
  the other item's key in its `tool_input`; the Drillmaster tools page counts it as a
  `work_item_status` use there. The item read gains no session and no trace.
- 🟥 **The schema:** `WorkItemStatusArgs` (app.ts:264, strict) gets `token` optional, `key` and
  `work_item_id`, and the exactly-one check. The status tool's own `token` description says "or
  `key` / `work_item_id` instead"; the shared `tokenProperty` (app.ts:269) is unchanged. `key`
  and `work_item_id` get descriptions. `WORK_CALLS.work_item_status` (app.ts:235), which the old
  `work_status` refusal shows, becomes `work_item_status({token} or {key} or {work_item_id}, with
  stage? or step? beside it)`. The `work` skill's `work_item_status({token})` stays right.
- 🟥 **The description** says the item is named by any one of the three: your token for your own
  work item, or a key or work item id for any work item of the project, without taking it over
  (to see another session's work, or an item `work_item_find` listed). `work_item_find`'s
  description points to it for one item's details.

## workflow_find

```
workflow_find({
  refs?: string[],
  text?: string,
  version?: string
})
```

- 🟥 **`refs`:** parts by the refs feedback already uses, parsed and resolved by `refs.ts`
  (`parseRef`, `resolveRef`): `rule pr 1.1`, `step 2.1`, `stage 2`, `label ui`, `policy pr`,
  `capture tests`, and the old kind names `refs.ts` maps (`input bug`, `metric ...`). An unknown
  ref is refused with refs.ts's message. A `tool` ref names a Drillmaster tool, not a part of the
  workflow, and is refused, saying so. `step 0.1` (and `stage 0`) in a version without stages is
  the built-in step, built here from `BUILT_IN_STAGE` (work.ts:42), since `resolveRef` finds no
  stage 0; in a version with stages it is refused as an unknown step.
- 🟥 **`text`:** words, split at whitespace; each must appear, without case, as part of one part's
  text: a rule's text, `verified_by`, id and policy name; a step's name, instruction, report lines
  and gate kind; a stage's name and purpose; a label's name and description; a capture's name,
  command and keep.
- 🟥 **`version`:** an earlier workflow version, as `workflow_get` takes it; the latest by default.
  Refs and numbers are read in that version. An unknown version is refused as `workflow_get`
  refuses it.
- 🟥 With neither `refs` nor `text`, the call is refused, pointing to `workflow_get`. With both, the
  parts the refs name and those the words find, each once.
- 🟥 **The workflow read** is the fold's: `state.workflow` for the latest, `findVersion` for an
  earlier one, both already migrated (`migrateWorkflow`, workflow.ts:283), so an old version's
  inputs and conditions are labels, with their GUIDs. A staged change is not read
  (`workflow_stage({action: "show"})` shows it).

The result:

```
{
  version: "1.3.0",
  parts: [
    {kind: "rule", ref: "rule pr 1.1", policy: "policy pr", rule: "...", verified_by: "...",
     checked_by: [{ref: "step 2.1", name: "Review the PR", gate: "drillmaster"}]},
    {kind: "step", ref: "step 2.1", name: "Review the PR",
     stage: {ref: "stage 2", name: "Build"},
     instruction: "...", gate: "drillmaster", skippable: "owner", update: "minor", if: "not docs",
     report: ["..."],
     rules: [{ref: "rule pr 1.1", rule: "...", verified_by: "..."}],
     labels: ["label docs"],
     experiments: [{id: 3, change: "..."}]},
    {kind: "stage", ref: "stage 2", name: "Build", purpose: "...", if: "...",
     steps: [{ref: "step 2.1", name: "Review the PR", gate: "drillmaster"}],
     labels: ["label ui"]},
    {kind: "label", ref: "label ui", description: "...", used_by: ["stage 3", "step 2.4"]},
    {kind: "policy", ref: "policy pr",
     rules: [{ref: "rule pr 1.1", rule: "...", verified_by: "...",
              checked_by: [{ref: "step 2.1", name: "Review the PR", gate: "drillmaster"}]}]},
    {kind: "capture", ref: "capture tests", command: "...", keep: "..."}
  ]
}
```

- 🟥 **Full texts,** never shortened, and a step's rules inline with their texts, so a step's
  policies and their text need no second call (the issue: "the policies ... that apply to a given
  step"). A workflow is small, so there is no `limit`.
- 🟥 **Links are refs,** with a name where the agent needs one to read them, so an agent can pass
  them to `refs` again or put them in a feedback ref or a staged change. A rule no step checks has
  `checked_by: []`; a label no condition reads has `used_by: []`. A step's and a stage's `labels`,
  and a label's `used_by`, come from the label names their `if` reads (`labelsOf`,
  conditions.ts:88). A step's `experiments` are the running experiments whose `affects` holds its
  GUID, and those without `affects`, which touch every step (workflow.ts:101-102), marked
  `affects: "every step"`.
- 🟥 **Order:** the parts the refs name, in the refs' order; then the parts the words find, in the
  workflow's order (stages and their steps, policies and their rules, labels, captures).
- 🟥 Fields a part doesn't have (`if`, `skippable`, `update`) are left out. Gate and skip kinds are
  as the workflow writes them. The built-in step's part: name "do the work", gate `self`, no
  rules, in `{ref: "stage 0", name: "the work"}` as `BUILT_IN_STAGE` names it (work.ts:42-47).

## Decisions

### Scope (Q1, answered)

- 🟥 **MCP tools only, for agents** (Owner's words above). No skill is added or changed: each tool's
  description says what it does and when to use it. `work_item_find`'s: before resuming an item
  Owner names by words, before starting work that may already have an item, and that `owner` may
  be stale. `workflow_find`'s: to read the part a ref names, before a feedback ref, and before a
  staged change. A test checks that each description names every argument.

### The APIs (Q2)

- 🟥 **`work_item_find` and `workflow_find` as written above,** shaped in the dialogue with Owner:
  plain arguments, lists for any-of, `keys` and `at` in.

### Who calls them

- 🟥 **Any agent in any session of the project,** bound to another item or to none: the tools take
  no token and change nothing. A Dispatcher in another folder reaches them through this project's
  server, as every tool.
- 🟥 **Read-only in the traces:** both join `READ_ONLY_TOOLS` (toolNames.ts:39). Without this,
  `isActingDrillmasterTool` (ownerInputs.ts:39), which takes every `work_*` and `workflow_*` call
  as acting, would read a find right after Owner's words as what those words led to. Tested.
- 🟥 **No binding:** the hook binds a session only on a take-up call (`takenUpWorkItemId`,
  hooks.ts), so a find result full of `work_item_id`s binds nothing. Tested with a recorded
  payload.
- 🟥 **A project pinned to an older Drillmaster** has no such tools: the shim lists and calls the
  pinned server's tools (shim.ts:58-69, 76-85), and a call answers `Unknown tool` (app.ts:1016),
  as for any new tool.
- 🟥 **Pointers:** the refusals that list items say "work_item_find finds work items by words, in
  any state": `openItemOf`'s (app.ts:2124-2145), which resume and abandon share, so both get it;
  and the start's key refusals (app.ts:2103, 2110).

### work_item_status by token, key or id (Q3, Q5, answered)

- 🟥 **In this round** (Owner's word: "big yes on work_item_status, fold into this please"), as
  written under "work_item_status by token, key or id" above.
- 🟥 **The three only name the item** (Owner's word: "so what it actually need is token | key |
  work_item_id", then "then its all cool with me"): Owner's words are read whichever is given.

### Base (Q4, answered)

- 🟥 **On main, as 0.18.0** (Owner's word: "44 merged, you can build on top of that"). Rounds 19
  and 20 are merged to main (PR #51 at 6e644c8, 0.17.0). This branch, cut from round 19's, is
  already in main, so it takes main in (a fast-forward, never a rebase) and its PR's base is
  main: nothing is left to stack on.

## Also changing

- 🟥 Tests that list the tools: `test/api/api.test.ts:55-70` (`GET /tools`),
  `test/mcp/shim.test.ts:53-70`, `test/mcp/marketplace-install.test.ts:16`;
  `test/unit/markdown-descriptions.test.ts` (`text`, `keys`, `states`, `at`, `waiting`, `labels`,
  `limit`, `refs`, `version`, and `work_item_status`'s `key` and `work_item_id`, are not
  markdown: they go in `LITERAL`); `test/unit/work-item-tools.test.ts:35` (the old `work_status`
  refusal shows the new status call). Round 19's scan for the old plugin name and round 17's
  scan for old tool names cover the new texts.
- 🟥 README: the tools table (around README.md:351) gains the two tools with their arguments, and
  `work_item_status`'s row says it names the item by token, key or id; PRODUCT.md names them.

## Build order

Tests first in each phase; each phase leaves the suite green.

1. 🟥 Plan (this file), on main as it is after round 20.
2. 🟥 Core, `core/find.ts`: the work item rows (one fold and one pass: position by
   `firstApplyingPosition`, `at` in the latest version, `waiting` and `waiting_for_labels`, last
   activity, closed rows), the filters (`text`, `keys`, `states` and their defaults, `at` by GUID,
   stage names as `targetStageOf`, the built-in step by position, `waiting`, `labels` by the
   item's GUID), order, `more`, `not_shown` and the stale-owner note; the workflow parts (refs
   through `refs.ts`, `tool` refused, the built-in step, text, links both ways with rules inline,
   experiments, captures, an earlier version). Unit tests: each argument and their combinations;
   any-of within a list; `keys` reaching every state and an explicit `states` narrowing it; an
   abandoned item holding a key; an old key-less item and an old `new: ...` item found by words;
   an old item delivered without Agent's post mortem (open, `delivered`, `post_mortem`); an item
   past its last step (`deliver`, at nothing); an item at a step its condition skips; a pending
   gate, and one whose review failed while it waits for labels; an item on an older version at a
   step numbered differently there, at a step the latest version moved to another stage, and at a
   step it removed; the built-in step in an older version; a stage by name, and a name two stages
   share; a renamed label; two labels sharing a name; an old option input's label; `null` labels;
   last activity ignoring background records and Drillmaster-tool traces (prefixed and old names);
   order with an exact key; a rule no step checks; a label no condition reads; a step an
   experiment touches, and an experiment without `affects`; a capture by ref and by words; an
   old `input` ref; refs in their order; `refs` with `text`; `step 0.1` with and without stages;
   an unknown ref, a `tool` ref, an unknown `at` entry and label name refused.
3. 🟥 The tools in app.ts (schemas with their enums, descriptions, refusals), `READ_ONLY_TOOLS`,
   the refusals' pointer, and the tests under "Also changing". `work_item_status` by token, key
   or id: `buildWorkStatus` split into finding the item and building its status; the schema and
   `WORK_CALLS`. API tests: by key (an open item, an abandoned item
   holding the key, an abandoned item and delivered items with it (the abandoned one answers),
   only delivered items with it, two open items with one key in old data, no item), by id in each
   state, with `step` and `stage`, neither or two of token, key and id refused, a pending Owner
   gate whose approval Owner said in chat, decided alike by token, by key and by id
   (`decided_in_chat`, the item moved), and then by the holding session's token call (the gate no
   longer pending), a voided token refused, a by-key call from a session bound to item A leaving
   item B's sessions and traces unchanged, and a token call unchanged. API tests over the
   Keeper-shaped fixture from round 17 (open `KEE-n`, `#118`, `new: ...`, a delivered item
   without a post mortem) and an abandoned item; the friction test (a find after Owner's words is
   not what they led to); the hook test (a find binds nothing); a description test.
4. 🟥 README (tools table) and PRODUCT.md.
5. 🟥 Version 0.18.0, typecheck, full suite, viewer tests, `npm run bundle`
   (`server/bundle/SOURCES.sha256` matches).
6. 🟥 Sandbox (`sandbox-test` skill) and a test guide: a seed workflow (two policies, three stages,
   labels `bug` and `ui`) and items active, waiting for Owner, delivered and abandoned. Owner asks
   in plain words, naming no tool: "resume the login one" (passes when the agent calls
   `work_item_find` and resumes the right item by its key); "what is waiting for me"; "is there
   already an item for KEE-3"; "what happened on KEE-2" asked in a second session while the first
   works on KEE-2 (passes when the agent reads it with `work_item_status` by key, and the first
   session keeps its token); "which items are in stage 2"; "which steps check rule pr 1.1";
   "where does the workflow talk about tests".

## Questions for Owner

Owner's answers:

- 🟥 Q1: MCP only, for agents; the command is #50.
- 🟥 Q2: the APIs, shaped in the dialogue ("nothing about stage or key", "stage/step can be
  merged"). Owner to confirm them as written.
- 🟥 Q3: "big yes on work_item_status, fold into this please": `work_item_status` by key or id is
  in this round.
- 🟥 Q4: "44 merged, you can build on top of that": on main, as 0.18.0.
- 🟥 Q5: "so what it actually need is token | key | work_item_id", then "then its all cool with
  me": the three only name the item, and Owner's words are read whichever is given.

## Done when

- 🟥 An agent in any session of the project can list the work items and find them by words, keys,
  state, position, labels and what they wait for; and read the parts of the workflow that refs
  name or words find, with their full texts and their links both ways; and read any item's
  status by key or id without taking it over.
- 🟥 Finding changes nothing; a status call takes nothing up; both count as no action in the
  traces (`READ_ONLY_TOOLS`).
- 🟥 The suite, viewer tests, typecheck and bundle pass, and the sandbox shows the guide's steps.
