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
question at a time ("we are going though the entire api, cleaning it up"). A fifth review read
that version against the code; its findings and Owner's three answers are folded in (🟧).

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

- 🟥 Gone: `work_input` (`work_item_update` does it), `work_post_mortem` (in `work_item_deliver`),
  `workflow_retrospective`'s `setup` action (now `workflow_setup`), and `workflow_stage`'s
  `amend` (now `patch`).
- 🟥 Gone fields: `issue`, `stages`, `inputs` (start, gate), `chosen`, `by`, `asked`, `answer`
  (report), `pr`, `summary`, `artifacts` (deliver), `last` (status).
- 🟥 Every work tool is `work_item_*`. No old name stays as an alias: the plugin ships the server,
  the skill and the hooks together. A call to an old name or with an old field is refused with
  the new call.

## Decisions

### The key (issue #39)

- 🟥 **`key` is required at start** (Owner's word). Agent creates the ticket, or asks Owner for its
  key, before `work_item_start`; never invents one. Keeper's step 1.1 becomes "check the ticket"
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
- 🟧 **Title:** required, trimmed, one line, at most 80 characters, and no match for the hook's
  own `work_item_id` pattern (hooks.ts:109). It may not be exactly a key, nor have the item's key
  as its first word (cut at whitespace or `:`, compared with `sameKey`); "UTF-8 handling" is a
  title. When an update sets the key, the resulting title is checked against it too. Titles
  folded from old events are never checked.
- 🟧 **"Open" means: active, or delivered without Agent's post mortem.** The second exists only in
  old data, since new delivery writes both at once. Resume by key, resume by id and the
  uniqueness check all use this one meaning.
- 🟥 **Unique among open items**, as far as this server knows, compared with `sameKey` (trimmed,
  without case). Start and update refuse a key another open item holds, naming each such item and
  saying to resume it. Old data and two machines can still hold duplicates, so nothing assumes
  uniqueness.
- 🟧 **`work_item_resume`** takes exactly one of `key` and `work_item_id` (both optional in the
  schema, no `oneOf`; the server checks). A key is compared with `sameKey` and never
  format-checked, so `#118` resumes after a project sets `^KEE-\d+$`. A key matching several open
  items is refused with each one's id, title and step; one matching nothing with the list of open
  items. A closed item's id is refused.
- 🟧 **Starting is a publish moment:** the server publishes explicitly once the whole start is
  stored (after the start's lock), not through the per-event `isPublishMoment`.
  `work_item_update` is a publish moment.
- 🟧 **A key Owner supplies in chat counts as Owner friction** (Owner's word). Today the Owner
  input right before a take-up call has the role `start`, which is never friction, and its trace
  carries no work item id, so Drillmaster's post mortem never sees it. The item's start-role
  Owner inputs go into the post mortem prompt and the late-measures prompt, so the owner-friction
  judge decides them. Tested.

### Session target

- 🟧 **`target_stage`** (number, or a name that matches exactly one stage) replaces the `stages`
  list on start and resume: the session works from where the item is through the end of that
  stage, then Drillmaster stops it. Left out, the whole item. Stored as `target_stage_guid`;
  "outside the session" is "a stage after the target in the item's workflow", so a stage a
  workflow update inserts before the target is still done. `stage_guids` (every stage up to the
  target) is written as well, for 0.14 servers.
- 🟧 At start, the "starts past the target" refusal runs once the start position is known; while
  the item waits for its start labels, the session stops on the update that places it. On resume,
  a target before the item's current stage is refused ("the item is already at stage N").

### Labels (were inputs)

- 🟥 **Labels are plain names:** an item has `bug`, `ui`, `build`. The workflow lists its labels
  (`labels: [{guid, name, description, set_at, by}]`, `set_at` "start" or a step, `by` agent,
  drillmaster or owner). A label the workflow doesn't list is refused (Owner's word). `and`, `or`
  and `not` are reserved; a name matches `^[A-Za-z_][\w-]*$`.
- 🟥 **Conditions** read names joined by `and`, `or`, `not` and parentheses: `if: "ui and not
  build"`. A name is true when the item has the label; a condition on a label not yet decided
  waits, as today.
- 🟧 **Deciding due labels.**
  - Agent's labels due at start are listed by the start result. Until they are decided with
    `work_item_update({patch: {labels}})`, gates and skips are refused; reports are not.
  - Agent's labels due at a step come with that step's hand-in: `append_labels` names the due
    labels that apply, and a due label left out doesn't apply. A hand-in after a rejection decides
    that step's due labels again, exactly.
  - Labels due at a step that is skipped are set with `work_item_update` once the step is past.
  - Every decision is recorded per label, including "doesn't apply", so absent never means
    forgotten. Drillmaster's and Owner's labels are decided as their inputs are today.
- 🟧 **`work_item_update`'s `labels`** is the whole list of Agent's labels. Owner's and Drillmaster's
  labels aren't in it and stay as they are; naming one is refused, as is an unlisted label or a
  label before its step (as `work_input` refuses today, work.ts:267-273). An update with `labels`
  records a decision for every Agent label due by then, even when nothing changes; `why` is
  required when the list changes. When passed steps depended on a changed label, the item moves
  back as `work_input` moves it today.
- 🟧 **Old data converts in the read models only:** `migrateWorkflow`, `foldState`,
  `measureDeliveredItems`, the views and the prompts. Events are stored and published exactly as
  written; a test publishes an old-format history and gets byte-identical event files.
- 🟧 **The conversion, per input definition** (the input as the item's workflow version holds it):
  - a yes/no input `x` becomes the label `x`; its value is `x` or `not x`;
  - any other input becomes one label per option. The label is the option if it is a valid name
    and collides with no other label or keyword, else `<input>-<option>` made valid. The name is
    fixed per input GUID and option, and kept across versions;
  - GUIDs: a yes/no label keeps the input's GUID, an option label gets
    `guidFromSeed('label:<inputGuid>:<option>')`, so feedback refs and component history still
    resolve. `refs.ts` gets the kind `label`, with `input` as an alias, and `history.ts` follows
    labels;
  - descriptions: a yes/no label gets the input's instruction; an option label gets its option's
    description, the input's instruction, and "one of: a, b, c" (Owner's word: the "exactly one"
    rule is not kept);
  - `input_set` decides every label made from that input (`kind: bug` sets `bug` and decides
    `feature`, `chore` as not applying);
  - conditions: `==` is the literal, `!=` its negation, `in [...]` an `or` of the literals, `&&`,
    `||`, `!` are `and`, `or`, `not`. Tested on Keeper's `ui == 'yes'`, `build == 'yes'`,
    `build == 'no'`.
- 🟧 **Label ops:** `add_label {label: {name, description, set_at, by}}`,
  `change_label {label, name?, description?, set_at?, by?}`, `remove_label {label}`, in
  `WORKFLOW_OP_REFERENCE`. Input ops in a staged change stay parseable and are converted inside
  `applyWorkflowOps`, against the workflow as the ops before them leave it, conditions inside ops
  included. Stored ops are never rewritten, so staged-edit keys stay stable.

### Reports, gates, delivery

- 🟥 **`work_item_report`:** `chosen`, `by`, `asked`, `answer` are gone; a decision's text says
  what was chosen and by whom, a question's what was asked and answered. `why` stays for decision
  and added_step. Old events keep their fields.
- 🟧 **Artifacts** go on any report and any gate hand-in. Each is stored under its event
  (`<event id>-<name>`), collected from report and gate events in the fold, shown with that report
  or hand-in and its step, and published with this writer's events. Old delivery artifacts show
  with the delivery. Same limits as today.
- 🟥 **`self_check_report`** is `self_check` renamed in the tool; the event keeps `self_check`.
- 🟧 **Delivery:** `work_item_deliver({token, post_mortem})` writes `work_item_delivered` and
  `post_mortem_written` together, and the item is closed: its branch merges, the measures count it,
  Drillmaster's post mortem and the retrospective check run, as at today's delivery. It refuses
  before every gate passed, and an item without a key, except an old item already delivered,
  where it writes only the post mortem.
- 🟧 **The summary** is the text of the item's last accepted gate hand-in, whatever its step. When
  there is none (every stage was skipped), Drillmaster writes that nothing was done, with the
  reasons it skipped (Owner's word: no API change for this rare case).
- 🟧 **The "deliver with your post mortem" line** appears wherever the item becomes deliverable:
  the gate result, the Drillmaster gate judgement, an Owner gate decided in chat
  (questions.ts `nextLine`), skip results and `renderNext`.
- 🟧 **A workflow with no stages yet** gives each item one built-in step, `0.1 "do the work"`, a
  self gate with no rules, handed in with `work_item_gate({step: "0.1"})`; its events carry stage
  0 and step 1 and no `step_guid`, and the viewer shows it by that name. Old items already at
  `gates_done` stay deliverable.

### Events

- 🟧 Changed types keep their old fields, so a 0.14 server folds them; new types are ignored by a
  0.14 fold.
  - `work_item_started`: adds `title`, `key`, `target_stage_guid`; `issue` is `nameOf`;
    `stage_guids` kept.
  - `work_item_resumed`: adds `target_stage_guid`; `stage_guids` kept.
  - `work_item_updated` (new): `{changes: {key?, title?, description?} each {from, to}, why?}`.
  - `labels_decided` (new): `{stage, step, by, decided: [{label, applies}], why?}`. Old `input_set`
    folds into the same state.
  - `work_reported`: `artifacts?` added; old fields kept for old events.
  - `gate_submitted`: `labels?` (the step's decisions) and `artifacts?` added; `self_check` kept.
  - `work_item_delivered`: `summary` as above; `pr` and `artifacts` only on old events.
  - `change_staged` for `patch` is stored as today's amend, fields at the top level.
  - Workflow events hold labels-form documents from now on.
- 🟧 **What 0.14 can do:** a 0.15 pin stops new 0.14 servers. One already running folds labels-form
  workflows but can't evaluate their conditions; Owner upgrades every machine first, as the
  README's "Upgrading" says.

### History stays as it was

- 🟧 **Trace readers match old and new tool names:** take-up is `work_start`, `work_resume`,
  `work_item_start`, `work_item_resume`; read-only is `workflow_get`, `work_status`,
  `work_item_status`; the retrospective adds `workflow_setup` (ownerInputs.ts:30-34); the item
  page's gate tool (workItemPage.ts:55) and the Drillmaster page's tool names
  (drillmasterPage.ts:55). Old names map to new for display and grouping (`work_deliver` and
  `work_post_mortem` to `work_item_deliver`, `work_input` to `work_item_update`, ...), feedback
  refs like `tool work_deliver` included. A fixture with old traces checks that old measures and
  experiment verdicts don't change.
- 🟧 **One name, in one function.** `nameOf(item)` gives key and title, or the key alone for an
  old key-only item. An old `issue` that is exactly a built-in key (tracker keys in capitals only)
  is the key; one that starts with `#n` followed by whitespace or `:`, or with a tracker key
  followed by `:` (`KEE-53: fix login`), is key and title, the separator stripped; any other is
  the title with no key.

### Also changing

- 🟧 `mcp/shim.ts:17` intercepts `workflow_setup` (today setup through `workflow_retrospective`).
- 🟧 Skills: `work`, `setup`, `retrospective` (setup, run, `patch`), `concept`, and the README.
- 🟧 Labels reach: the workflow page's alternatives (workflowPage.ts:245-249) and the viewer's
  StepProcess; the measure splits (`by_input` becomes `by_label`, measures.ts:113-115,197-204,
  views.ts:87); the item page's `kind` (workItemPage.ts:162,205); the reviewer's prompts and
  readers (review.ts:65, 86-123); the retrospective's open items (retro.ts:643); the staged
  change's parts (stage.ts:38,156); refs and `FEEDBACK_REFS_HELP`.
- 🟧 Names reach: `mergeMessage` (repositoryLayout.ts:181) reads "delivered on workflow X";
  `whatCallDid` (workItemPage.ts) labels a call by `key`, `title`, `work_item_id`, then the old
  `issue`; the "go on later" lines say "by key X, or by the work item id wi_...". No refusal text
  matches the hook's `work_item_id` pattern; the hook also skips results it can see are errors.

## Build order

Tests first in each phase; each phase leaves the suite green.

1. 🟧 Fixtures and the key: a committed Keeper-shaped history (open items `KEE-n`, `#118`,
   `new: ...`, `#1 CSV export`, `KEE-53: fix login`; one delivered without a post mortem; two open
   with the same old issue; `ui`/`build` inputs and their conditions; old traces; an old staged
   change with input ops). `core/issueKey.ts`, `nameOf`, the old-issue split, state and measures
   folding of start and update events. `test/viewer/fixtures/reviewed-run.json` stays unchanged as
   the old-format regression.
2. 🟧 Labels everywhere: the document, conditions, conversion, label ops, due labels, and every
   reader of inputs moved onto labels, the current tools included, so it compiles and passes
   before any tool is renamed.
3. 🟧 Workflow: `key_pattern` and `set_key_pattern`; `workflow_setup` with the shim;
   `workflow_retrospective({})`; `workflow_stage`'s `patch`.
4. 🟧 Work tools in one go: the `work_item_*` tools, `target_stage`, artifacts on reports and
   gates, delivery with the post mortem and the summary, the built-in step, status; refusals for
   old names and fields; hooks and trace readers with old and new names; publish moments;
   friction of a start-role Owner input.
5. 🟧 Viewer: key and title, labels, artifacts on reports and hand-ins, the key pattern on the
   workflow and changes pages, the find box (keys and `wi_` ids); the API types; fixtures and
   specs.
6. 🟧 Tests across: the start helper, the tool lists, the markdown field lists, the refusal texts
   against the hook pattern, byte-identical publishing of old history.
7. 🟧 Skills and README.
8. 🟥 Version 0.15.0 (below 1.0 a breaking API is a minor bump), typecheck, full suite, viewer
   tests, `npm run bundle`.
9. 🟧 Sandbox with `--reviewer claude` and a test guide: "work on the CI runner speed switch" with
   no ticket doesn't start, and Agent asks Owner for the key; starting with `KEE-2132` works; a
   second start with `KEE-2132` is refused; labels at start and at a gate; delivery with the post
   mortem; a refused start's hook payload recorded as a fixture.

## Done when

- 🟥 No work item starts without a key, and Keeper-shaped history (old issues, inputs, conditions,
  traces) reads as keys, titles and labels, with its measures unchanged.
- 🟥 Agent's tools are exactly the list above, and the skills teach them.
- 🟥 The suite, viewer tests, typecheck and bundle pass, and the sandbox shows the guide's steps.
