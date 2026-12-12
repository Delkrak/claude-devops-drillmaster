# Round 17: the API cleaned up; a work item is found by its key (issue #39)

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟧 not built, new or
changed since the version Owner last saw; 🟩 built.

## Context

Owner: "issue, agent used long name, like "new: CI runner speed switch" - we need to only use a
key like "KEE-2132" there must be a standard for this, lets fix it :)"

`work_start` and `work_resume` take one free-text `issue`, described only as `e.g. "#12"`. It
names the work item everywhere: commit subjects in the Drillmaster repository, result headings,
the viewer, the questions to Owner, the gate, post mortem and retrospective prompts, and
`work_resume`'s lookup. A copy of Keeper's Drillmaster repository holds six items named
`new: ...` next to `KEE-n` and one `#118`: Keeper's workflow creates the Linear ticket at its own
step 1.1, after `work_start`. Today `issue` is not unique.

Four reviews of the key-only plan were happy. Then Owner went through every tool with Agent, one
question at a time ("we are going though the entire api, cleaning it up"). This version is the
result: the key rule, and the API cleanup around it. All of it is new or changed.

## The API, as Owner agreed it

```
workflow_get({stage?, full?, version?})                                      unchanged
workflow_setup({objective, measures, define_measures?, drillmaster_repository, folder?})
workflow_retrospective({})
workflow_stage({action, n?, change?, purpose?, ops?, open_items?, patch?, changes?})
    action: add | patch | remove | show | hand_in | rebase | apply | drop

work_item_start({key, title, description, target_stage?})
work_item_resume({key | work_item_id, target_stage?})
work_item_update({token, patch: {key?, title?, description?, labels?}, why?})
work_item_skip({token, step, why})
work_item_report({token, kind, text, step?, why?, artifacts?})
work_item_gate({token, step, text, self_check_report?, append_labels?, artifacts?})
work_item_deliver({token, post_mortem: {keep, change, experiment_reflections}})
work_item_status({token, stage?, step?})
```

- 🟧 Gone: `work_input` (`work_item_update` does it), `work_post_mortem` (in `work_item_deliver`),
  `workflow_retrospective`'s `setup` action (now `workflow_setup`), and `workflow_stage`'s
  `amend` (now `patch`).
- 🟧 Gone fields: `issue`, `stages`, `inputs` (start, gate), `chosen`, `by`, `asked`, `answer`
  (report), `pr`, `summary`, `artifacts` (deliver), `last` (status).
- 🟧 Every work tool is `work_item_*`. No old name stays as an alias: the plugin ships the server,
  the skill and the hooks together.

## Decisions

### The key (issue #39)

- 🟧 **`key` is required at start** (Owner's word). Agent creates the ticket, or asks Owner for its
  key, before `work_item_start`. Never invents one. Keeper's step 1.1 becomes "check the ticket"
  (a workflow change for Keeper, not part of this round).
- 🟥 **Key formats**, matched whole after trimming: tracker `^[A-Z][A-Z0-9_]*-[1-9]\d*$`
  (stored uppercased, so `kee-12` is `KEE-12`), GitHub `^#[1-9]\d*$`, and
  `^[A-Za-z0-9][A-Za-z0-9-]{0,38}/[A-Za-z0-9._-]{1,100}#[1-9]\d*$`. `#12` and `owner/repo#12` are
  different keys; a URL is refused like any non-key.
- 🟥 **A project's own pattern:** the workflow's optional `key_pattern`, set with a new op
  `set_key_pattern {pattern}` (empty removes it, as `if: ""` does on `change_stage`). Patch level,
  no experiment (both lists in retro.ts; the "nothing to measure" texts name it). New keys must
  match `new RegExp('^(?:' + pattern + ')$')` after trimming, with no change of case, instead of
  the built-in formats; keys on items are never re-checked. The project's latest workflow's
  pattern counts. `WorkflowDocument` refuses a pattern that doesn't compile. `workflow_get`, the
  workflow page (now and staged), the staged change's parts (comparison and rebase), the version
  edits (`workflowEdits`, a new edit kind) and the viewer's workflow and changes pages show it.
- 🟥 **The refusal of a non-key** shows the formats (or the pattern), says the title goes in
  `title`, and says to create the ticket first or ask Owner for its key. Refusal texts live in
  `core/issueKey.ts`, pinned by tests.
- 🟧 **Title:** required, trimmed, one line, at most 80 characters, not containing
  `work_item_id:`. It may not be exactly a key, nor have the item's key as its first word (cut at
  whitespace or `:`, compared with `sameKey`); "UTF-8 handling" is a title. When an update sets
  the key, the resulting title is checked against it too. Titles folded from old events are never
  checked.
- 🟧 **Unique among open items** (open now means: not delivered), as far as this server knows,
  compared with `sameKey` (trimmed, without case). Start and update refuse a key another open item
  holds, naming each such item and saying to resume it. Old data and two machines can still hold
  duplicates, so nothing assumes uniqueness.
- 🟧 **`work_item_resume`** takes exactly one of `key` and `work_item_id` (both optional in the
  schema, no `oneOf`; the server checks). A key is compared with `sameKey` and never format-checked,
  so `#118` resumes after a project sets `^KEE-\d+$`. A key matching several open items is refused
  with each one's id, title and step; one matching nothing with the list of open items. By id
  works for any open item; a delivered item's id is refused. A call that still passes `issue` or
  `stages` (or calls an old tool name) gets a refusal naming the new call.
- 🟧 **Starting is a publish moment:** the server publishes once after the whole start.
  `work_item_update` is one too.
- 🟥 **A key Owner supplies in chat counts as Owner friction**, as any step-in does.

### Session target

- 🟧 **`target_stage`** (number or name) replaces the `stages` list on start and resume: the
  session works from where the item is through the end of that stage, then Drillmaster stops it
  (the result says so, and work tools refuse steps past it). Left out, the whole item. Starting at
  a step past `target_stage` is refused. Stored as today's `stage_guids` (every stage up to the
  target), so the stop logic stays.

### Labels (were inputs)

- 🟧 **Labels are plain names:** an item has `bug`, `ui`, `build`. The workflow lists its labels
  (`labels: [{guid, name, description, set_at, by}]`, `set_at` "start" or a step, `by` agent,
  drillmaster or owner), as it lists inputs today.
- 🟧 **Conditions** read names joined by `and`, `or`, `not` and parentheses: `if: "ui and not
  build"`. A name is true when the item has the label.
- 🟧 **Deciding due labels:** at start, Agent's start labels are due before the first step; the
  start result lists them and Agent sets them with `work_item_update({patch: {labels}})` (the item
  waits before its first step, as it does for Owner's start inputs today). At a step, Agent's due
  labels come with that step's hand-in: `append_labels` names the due labels that apply, and a due
  label left out doesn't apply. Either way the item records that each due label was decided, so
  absent never means forgotten. Drillmaster's and Owner's labels are decided as their inputs are
  today.
- 🟧 **`work_item_update`'s `labels`** is the item's whole list: it replaces the labels, and every
  label added or removed is recorded with `why` (required when labels change). When passed steps
  depended on a changed label, the item moves back as `work_input` moves it today.
- 🟧 **Old workflows and events convert on read:**
  - an input whose options are exactly `yes`/`no` becomes a label of its name; any other input
    becomes one label per option (`kind: bug | feature` gives `bug` and `feature`);
  - `input_set` folds to the label (`ui: yes` adds `ui`, `ui: no` adds nothing but marks it
    decided, `kind: bug` adds `bug`);
  - conditions: `x == 'yes'` is `x`, `x == 'no'` is `not x`, `kind == 'bug'` is `bug`,
    `kind != 'bug'` is `not bug`, `kind in ['a', 'b']` is `a or b`, `&&`, `||`, `!` are `and`,
    `or`, `not`;
  - input ops (`add_input`, `change_input`, `remove_input`) in staged changes become label ops,
    as the metric ops became input ops before (retro.ts:86).
  A workflow version written from now on is in labels. Conversion is one function, tested on
  Keeper's shape (`ui`, `build`, `build == 'no'`).

### Reports, gates, delivery

- 🟧 **`work_item_report`:** `chosen`, `by`, `asked`, `answer` are gone; a decision's text says
  what was chosen and by whom, a question's what was asked and answered. `why` stays for decision
  and added_step. Old events keep their fields.
- 🟧 **Artifacts** (files from the work folder: screenshots, diffs, reports) go on any report and
  any gate hand-in, kept with that report or hand-in and its step; the viewer shows them there.
  Same limits as today.
- 🟧 **`self_check_report`** is `self_check` renamed; nothing else changes.
- 🟧 **Delivery:** when the last gate passes, its text is the item's summary and its result says
  to deliver with the post mortem. `work_item_deliver({token, post_mortem})` delivers the item and
  records Agent's post mortem in one event pair, and the item is closed: its branch merges, the
  measures count it, Drillmaster's post mortem and the retrospective check run, as at today's
  delivery. It refuses before the last gate passed, and an item without a key (old items).
  Owner's corrections after delivery still go in as `added_step` reports. A workflow with no
  stages yet has one built-in step, "do the work", handed in with `work_item_gate`.
- 🟧 **Old items delivered without a post mortem** (today's "delivered, waiting for the post
  mortem") can still be resumed by key or id to write it with `work_item_deliver`.

### The rest

- 🟧 **`work_item_status({token, stage?, step?})`:** `last` is gone.
- 🟧 **`workflow_setup`** is today's setup action; **`workflow_retrospective({})`** today's run.
- 🟧 **`workflow_stage`'s `patch`:** `{action: "patch", n, patch: {change?, purpose?, ops?,
  open_items?}}` changes only the fields given, with Owner's words as `amend` needs today.
- 🟥 **One name, in one function.** `nameOf(item)` gives key and title; the state's display name
  keeps the places that print `${id} (${name})`. Old events: an `issue` that is exactly a
  built-in key (tracker keys in capitals only) is the key; one starting with `#n` and then
  whitespace or `:` is key and title; any other is the title with no key. New events carry
  `title` and `key`, and `issue` too, so a 0.14 server that imports them still works.
- 🟧 **Hooks and texts:** every place that names a tool (hooks binding a session by
  `work_item_id:`, skipping results that are errors; render and question texts; tool captures'
  refs; the "go on later" lines, which say "by key X, or by the work item id wi_...") uses the
  new names. No refusal text contains `work_item_id:`; a test checks them all.

## Build order

Tests first in each phase.

1. 🟧 Core: `core/issueKey.ts` (formats, pattern, `sameKey`, title check, old-issue split,
   `nameOf`, refusal texts); state and measures folding of old and new start events and of updates.
2. 🟧 Labels: the workflow document's `labels`, the condition grammar, the conversion of old
   workflows, events, conditions and ops, label ops, due labels at start and at a step, and the
   viewer's tag/label display.
3. 🟧 Workflow: `key_pattern` and `set_key_pattern`; `workflow_setup`, `workflow_retrospective({})`,
   `workflow_stage`'s `patch`.
4. 🟧 Work tools: the `work_item_*` tools as above, `target_stage`, reports and gates with
   artifacts, delivery with the post mortem, status; refusals for old names and fields; hooks;
   publish moments.
5. 🟧 Viewer: key and title, labels, artifacts on reports and hand-ins, the key pattern on the
   workflow and changes pages, the find box (keys and `wi_` ids); the API types; fixtures and
   specs.
6. 🟧 Tests: a helper that starts items with a key and title; every test on the new names; a
   committed Keeper-shaped fixture (open items `KEE-n`, `#118`, `new: ...`, `#1 CSV export`, one
   delivered without a post mortem, two open with the same old issue, Keeper's `ui`/`build`
   inputs and conditions); the tool lists and the markdown field lists.
7. 🟧 Skill, concept and README: `skills/work/SKILL.md` rewritten for the new calls, the concept's
   tool names, the README's work loop, diagrams and tools table.
8. 🟧 Version 0.15.0 (Drillmaster is below 1.0, so a breaking API is a minor bump), typecheck,
   full suite, viewer tests, `npm run bundle`.
9. 🟧 Sandbox with `--reviewer claude` and a test guide: "work on the CI runner speed switch" with
   no ticket doesn't start, and Agent asks Owner for the key; starting with `KEE-2132` works; a
   second start with `KEE-2132` is refused; labels at start and at a gate; delivery with the post
   mortem.

## Done when

- 🟧 No work item starts without a key, and Keeper-shaped history (old issues, inputs, conditions)
  reads as keys, titles and labels.
- 🟧 Agent's tools are exactly the list above, and the skill teaches them.
- 🟧 The suite, viewer tests, typecheck and bundle pass, and the sandbox shows the guide's steps.
