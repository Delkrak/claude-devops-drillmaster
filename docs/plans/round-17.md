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
question at a time ("we are going though the entire api, cleaning it up"). A fifth and a sixth
review read it against the code; their findings and Owner's answers are folded in. A seventh
review read the label check, an eighth and a ninth its revisions; a tenth was happy. Then Owner
made an item's labels one dictionary, reported as patches; an eleventh and a twelfth review read
that. After a thirteenth, Owner moved the patches onto start, gate and skip; a fourteenth and a
fifteenth review read that, and a sixteenth was happy. 🟧 marks everything changed since the
version Owner approved for building (after the fifth review).

## The API, as Owner agreed it

```
workflow_get({stage?, full?, version?})                                      unchanged
workflow_setup({objective, measures, define_measures?, drillmaster_repository, folder?})
workflow_retrospective({})
workflow_stage({action, n?, change?, purpose?, ops?, open_items?, patch?, changes?})
    action: add | patch | remove | show | hand_in | rebase | apply | drop

work_item_start({key, title, description, labels?, target_stage?})
work_item_resume({key | work_item_id, target_stage?})
work_item_update({token, patch: {key?, title?, description?}, why?})
work_item_skip({token, step, why, labels?})
work_item_report({token, kind, text, step?, why?, artifacts?})
work_item_gate({token, step, text, self_check_report?, labels?, artifacts?})
work_item_deliver({token, post_mortem: {keep, change, experiment_reflections}})
work_item_status({token, stage?, step?})
```

- 🟩 Gone: `work_input` (labels come with start, gate and skip), `work_post_mortem` (in `work_item_deliver`),
  `workflow_retrospective`'s `setup` action (now `workflow_setup`), and `workflow_stage`'s
  `amend` (now `patch`).
- 🟩 Gone fields: `issue`, `stages`, `inputs` (start, gate), `chosen`, `by`, `asked`, `answer`
  (report), `pr`, `summary`, `artifacts` (deliver), `last` (status).
- 🟩 Every work tool is `work_item_*`. No old name stays as an alias: the plugin ships the server,
  the skill and the hooks together. A call to an old name or with an old field is refused with
  the new call.

## Decisions

### The key (issue #39)

- 🟩 **`key` is required at start** (Owner's word). Agent creates the ticket, or asks Owner for its
  key, before `work_item_start`; never invents one. Keeper's step 1.1 becomes "check the ticket"
  (a workflow change for Keeper, not part of this round).
- 🟩 **Key formats**, matched whole after trimming: tracker `^[A-Z][A-Z0-9_]*-[1-9]\d*$`
  (stored uppercased, so `kee-12` is `KEE-12`), GitHub `^#[1-9]\d*$`, and
  `^[A-Za-z0-9][A-Za-z0-9-]{0,38}/[A-Za-z0-9._-]{1,100}#[1-9]\d*$`. `#12` and `owner/repo#12` are
  different keys; a URL is refused like any non-key.
- 🟩 **A project's own pattern:** the workflow's optional `key_pattern`, set with a new op
  `set_key_pattern {pattern}` (empty removes it, as `if: ""` does on `change_stage`). Patch level,
  no experiment (both lists in retro.ts; the "nothing to measure" texts name it). New keys must
  match `new RegExp('^(?:' + pattern + ')$')` after trimming, with no change of case, instead of
  the built-in formats; keys on items are never re-checked. The project's latest workflow's
  pattern counts. `WorkflowDocument` refuses a pattern that doesn't compile. `workflow_get`, the
  workflow page (now and staged), the staged change's parts (comparison and rebase), the version
  edits (`workflowEdits`, a new edit kind) and the viewer's workflow and changes pages show it.
- 🟩 **The refusal of a non-key** shows the formats (or the pattern), says the title goes in
  `title`, and says to create the ticket first or ask Owner for its key. Refusal texts live in
  `core/issueKey.ts`, pinned by tests.
- 🟩 **Title:** required, trimmed, one line, at most 80 characters, and no match for the hook's
  own `work_item_id` pattern (hooks.ts:109). It may not be exactly a key, nor have the item's key
  as its first word (cut at whitespace or `:`, compared with `sameKey`); "UTF-8 handling" is a
  title. When an update sets the key, the resulting title is checked against it too. Titles
  folded from old events are never checked.
- 🟩 **"Open" means: active, or delivered without Agent's post mortem.** The second exists only in
  old data, since new delivery writes both at once. Resume by key, resume by id and the
  uniqueness check all use this one meaning.
- 🟩 **Unique among open items**, as far as this server knows, compared with `sameKey` (trimmed,
  without case). Start and update refuse a key another open item holds, naming each such item and
  saying to resume it. Old data and two machines can still hold duplicates, so nothing assumes
  uniqueness.
- 🟩 **`work_item_resume`** takes exactly one of `key` and `work_item_id` (both optional in the
  schema, no `oneOf`; the server checks). A key is compared with `sameKey` and never
  format-checked, so `#118` resumes after a project sets `^KEE-\d+$`. A key matching several open
  items is refused with each one's id, title and step; one matching nothing with the list of open
  items. A closed item's id is refused.
- 🟩 **Starting is a publish moment:** the server publishes explicitly once the whole start is
  stored (after the last run of its refusals and the label test: the second lock when a check
  ran), not through the per-event `isPublishMoment`.
  `work_item_update` is a publish moment: its `work_item_edited` event is added to
  `isPublishMoment`.
- 🟩 **A key Owner supplies in chat counts as Owner friction** (Owner's word), when Agent had to ask
  for it, at start and at resume alike (Owner's word). The server only marks candidates, for the
  post mortem prompt and its reading of occurrences only (`eventsOfWorkItem` is unchanged). The
  prompt says that this counts toward a measure that counts Owner's friction when Agent had asked
  Owner for the key, and Drillmaster decides. Tested.
  - The candidates: Owner's start- or resume-role input right before the take-up call, and an
    AskUserQuestion answer right before it (Owner's word: an answer there counts the same), not one
    whose answers Agent filled in itself (hooks.ts:182, state.ts:136).
    `ownerKeyCandidates(events, takeUp)` returns them, each with where Agent asked (`asked_in`):
    the Stop trace with Agent's message for a chat input, the AskUserQuestion PreToolUse trace (or
    none) for an answer. Their ids join the `itemEventIds` the post mortem's reading of
    occurrences uses, and the candidate block quotes Agent's message itself.

### Session target

- 🟩 **`target_stage`** (number, or a name that matches exactly one stage) replaces the `stages`
  list on start and resume: the session works from where the item is through the end of that
  stage, then Drillmaster stops it. Left out, the whole item. Stored as `target_stage_guid`;
  "outside the session" is "a stage after the target in the item's workflow", so a stage a
  workflow update inserts before the target is still done. `stage_guids` (every stage up to the
  target) is written as well, for 0.14 servers.
- 🟩 When a workflow update removes the target stage, the session runs to the end of the item. Old
  start and resume events with `stage_guids` and no `target_stage_guid` keep today's rule (a stage
  not in the list is outside).
- 🟩 At start, the "starts past the target" refusal runs once the start position is known. On
  resume,
  a target before the item's current stage is refused ("the item is already at stage N").

### Labels (were inputs)

- 🟩 **An item's labels are a dictionary of what Agent reported** (Owner's word: "if we simply had a
  dictionary {"bug": false, "ui": true}, then we know what has been reported and what hasnt"). A
  key in it was reported, true or false; a missing key was not reported yet. Nothing else about
  labels is tracked: no labels "due" at a step, no `set_at`.
- 🟩 **Agent reports labels with the call that moves the item** (Owner's word: "it will be entirely
  done through work_item_gate", and the start likewise): `labels: {"ui": true}` on
  `work_item_start`, `work_item_gate` and `work_item_skip` is a patch that merges into the
  dictionary (Owner's word: "they are simply patches"). `work_item_update` has no `labels`.
  - A name is read in the item's own workflow version (`workflowOfWorkItem`, at start the latest),
    else in the project's latest version, so Agent can report a label a newer version adds before
    the item reaches it (Owner's word: "it can be done retroactively"); that version maps it to
    its GUID and gives the check its description. A name neither lists is refused (Owner's word);
    a value is true or false.
  - Entries the patch leaves unchanged are dropped, neither stored nor checked; `labels` that
    change nothing are fine, so a gate handed in again with the same labels goes through.
  - The labels count from the moment the call is stored, whatever the gate's verdict later: a
    rejected or failed gate doesn't take them back, and a hand-in after a rejection or after
    `review_failed` may carry labels like any.
  - A flip (a reported value changed) counts only for steps ahead (Owner's word), the step the item
    is at included until it is passed: passed steps stay passed and nothing moves back; a new
    `labels_reported` has no `goes_back`. Old `input_set.goes_back` folds as before (state.ts
    448-456, `condition_skipped_step_guids` kept), tested on the Keeper fixture. Agent says why in
    a decision report (`work_item_report`), so the hand-in, the gate's review and the summary stay
    free of labels (Owner's word); the label check reads it. At start there is no token yet, so
    Agent argues a start's labels in the start's `description` (Owner's word), which the check
    reads.
- 🟩 **The workflow lists its labels:** `labels: [{guid, name, description, from_input?}]`. `and`,
  `or` and `not` are reserved; a name matches `^[A-Za-z_][\w-]*$`.
- 🟩 **Every label is Agent's, and Drillmaster checks it; Owner is never asked** (Owner's word: "if
  drillmaster agrees with agent then its fine, owner should not be bothered by this"). Old inputs
  set by Owner or Drillmaster convert to Agent's labels; their old decisions fold as they were.
- 🟩 **Conditions** read names joined by `and`, `or`, `not` and parentheses: `if: "ui and not
  build"`. A name is the value the dictionary holds for it; a missing one is unknown. `and` and
  `or` decide when one side decides (`ui or build` is true once `ui` is), and `not` keeps unknown
  unknown, as `evaluateCondition` reads inputs today. A condition needs a label only while it
  can't be told without it (`evaluateCondition`'s `missing`). Its names resolve in the version the
  condition belongs to.
- 🟩 **A step or a stage that needs a label blocks until it is reported** (Owner's word: "if a gate
  needs to know a label, then it can block it if its missing", and a stage likewise). What needs
  a label comes from the conditions alone (Owner's word), nothing is declared. Every test below
  reads the dictionary with the call's own `labels` applied:
  - **the step the item is at** is judged first, one rule wherever its labels came from (this
    call, an earlier rejected call, phase 2's `work_input`, a workflow update, a verdict's later
    move, old data). True: the call goes on. Unknown: refused, `labels_needed`. False: the step is
    skipped as a step whose condition is false (Owner's word: "its skipped"), as `moveOn` skips one
    today: no skip reason, no skip review; the call stores only its labels, the item moves on with
    the walk starting at that step (`alreadyThere`), and the result says the step no longer
    applied (for a skip, also that its `why` was not kept: an argument goes in a decision
    report). This holds for a gate whose own labels turn its step false, too: its `text` and
    artifacts are neither stored nor saved, and the result says the hand-in was not kept. A gate of
    that step still pending after `review_failed` is closed by the move: the fold of the condition
    skip at the pending gate's position sets `pending_gate` to null. That walk gets the move test
    below: a stop it can't tell refuses the call (`labels_needed`) and nothing is stored.
    `refuseUnlessStepApplies` loses its "applies only when" refusal. The step's own refusals (a
    skip of a step that can't be skipped, self checks for its rules) and the move test from
    `nextPosition` run only once it applies. Tested: a gate turning its own step false, a gate
    still pending after `review_failed` turning its step false, a false step whose walk stops at a
    step it can't tell, a step left false by an earlier call, and resume;
  - a start is refused when its first step can't be told: the walk from the first step, past steps
    whose stage or step `if` is false, stops at a step whose stage `if` (read first) or step `if`
    can't be told (Owner's word: start takes labels too). Order at start: its own refusals, this
    test (which gives the start position), the "starts past the target" refusal, then the check;
  - a gate or skip is refused when the move past its step can't be told: the walk `moveOn` makes
    from `nextPosition`, past steps whose stage or step `if` is false, through `updateOnReaching`
    and the walk on the newer version (its conditions read in `update.to`), stopping as above. The
    test is `moveOn`'s result having a non-empty `waitingFor`, worked out at hand-in with that same
    `moveOn`, for every gate kind and for skips, though an Owner or Drillmaster verdict moves the
    item later; a stop the update then resolves doesn't refuse. A self gate whose self check
    failed is exempt from this move test only: it doesn't move the item, and refusing it would
    hide the rejection;
  - the same holds at the end of a session's target stage: a gate that would reach a later stage
    needing a missing label is refused, though that stage is another session's (Owner's word);
  - an item can still rest at a step it can't tell: an old open item that already rests there (as
    in Keeper's data), one a workflow update on resume places there, or one an Owner or
    Drillmaster verdict on a gate or a skip (an Owner decision in chat included) moves there
    later, against the version that is latest then (`updateOnReaching`), though the hand-in's test
    passed; that verdict's result carries `waiting_for_labels`, tested. The gate or skip at that
    step carries the labels and is judged by the current-step rule above. The refusal,
    `waiting_for_labels` and the work skill say which call: when the labels make the step not
    apply, send them with `work_item_skip` (the step need not be skippable for that); when they
    make it apply, do the step's work and send them with its gate. While a gate is pending after
    `review_failed`, a skip stays refused (no second exception) and its refusal says to send the
    labels with `work_item_gate`;
  - a refusal stores none of the call's events. It names the labels with their descriptions and
    the step or stage that needs them, and says to send them with the call. It is logged (Owner's
    word: "a stage needs to know for logging reasons") as a `labels_needed` event naming the
    labels and the stage or step whose `if` needs them; it changes nothing in the fold and counts
    in no measure. The item page's timeline, the retrospective's report lines (next to
    `labels_checked`) and Drillmaster's post mortem show it;
  - Agent learns what to report before it hands in (Owner's word: the last `work_item_gate` or
    `work_item_status` says which labels need reporting): `waiting_for_labels`, each label with
    its description and the step or stage that needs it, is in the results of start, resume,
    gate, skip, the verdict and the answer to an Owner question, status, and the rendered step.
    It lists the current step's own missing labels first (as `waitingForInputsOf` today), else
    those the hand-in walk can't be told without, from whichever version defines them;
  - delivery needs no label (Owner's word); the measure splits show an item that never reported a
    label as "not reported". A label converted from an option input is a label like any: the
    workflow defines them (Owner's word), so `not bug` waits until `bug` itself is reported.
- 🟩 **The label check** is treated as a Drillmaster gate (Owner's word: "this is nothing special.
  same treatment as a drillmaster gate"):
  - It runs on the entries a call's `labels` add or flip, every hand-in included (Owner's word).
    Order: the call's own refusals, the label test above, then the check outside the project lock
    (read state, release, ask the reviewer, lock again, fold again, run the refusals and the label
    test again, and refuse with "changed while Drillmaster checked; call again" when the token,
    the position, a pending gate or skip, or the dictionary moved), then the `labels_reported` and
    the call's own events are stored together. A start's labels are checked before the item
    exists, so no item is stored without its token.
  - It is a review call of its own, kind `labels`; the gate's review is never asked about labels,
    and the earlier hand-ins in its prompt leave `labels` out. Its prompt holds each label's
    description, the item's key, title and description (at start, the start's), its position, the
    hand-in text where there is one, the reports with their decision reports, recent traces (none
    at start: traces before take-up belong to no item), and earlier disagreements; each label is a `## Label <name>` section. Its answer is only
    `{"accepted": bool, "why"}`: whether Drillmaster agrees, and when it doesn't, which labels and
    why (Owner's word: "just that he did not agree and why is enough"). A disagreement with an
    empty `why` is unreadable.
  - Every check is recorded as a `labels_checked`, agreeing ones too, also one followed by the
    "changed while Drillmaster checked" refusal. When it disagrees, the whole call is refused with
    its why. Agent corrects the labels, or argues them in a decision report (at start, in the
    description) and sends them again,
    as many rounds as it takes, as with a rejected gate (Owner's word). The next check sees the
    earlier disagreements, and so do Drillmaster's post mortem and the retrospective (its report
    lines include `labels_checked`).
  - A rejection is not a gate rejection: it counts in neither `gate_rejections_per_item` nor
    `review_rounds_per_item` (Owner's word).
  - When the reviewer fails (off, a timeout, an unreadable answer), none of the call's events are
    stored (only the `labels_checked` record is) and the call is refused: Agent calls again, as a
    Drillmaster gate waits for its review (Owner's word). The failure is recorded as a
    `labels_checked` with `accepted: false`, `why` and `error` the error; the readers of earlier
    disagreements skip those or show them as failures. With the reviewer off, the refusal says to
    report the impediment and tell Owner (at start, with no item to report on, only to tell
    Owner).
  - A start's records (`labels_checked`, `labels_needed`) have `key` and no `work_item_id`. They
    join the item whose `work_item_started.key` is that key (`sameKey`, not the key after a later
    `work_item_update`), started next, after the previous start with that key:
    the item page's timeline, the next check's earlier disagreements, the post mortem and the
    retrospective read them through that join. `foldState`, `measureDeliveredItems` and a 0.14
    fold ignore records of no item. A start's `labels_checked` carries the start position, its
    `labels_needed` the step that can't be told; a gate's or skip's records carry the item's
    position, `needed_by` the blocker. `stage` and `step` are `number | null`; null happens only
    for phase 2's `work_input` once the gates are done, since a gate or skip is refused then
    before the label test. A start's records that no item ever joins (a start given up, or retried
    under another key) show in the retrospective's report lines as "start refused, no work
    item".
- 🟩 **Labels are followed by GUID.** The dictionary is shown by name, and stored and folded by
  label GUID, so a rename keeps an item's reports. Readers resolve a GUID in the item's version,
  else the latest, else the name stored on the event. When two versions give one name different
  GUIDs (a rename, a remove and re-add), the item's own version wins; that case is accepted.
  `change_label {name}` rewrites the conditions that name the label in the same op.
  `stepUnchanged` (updates.ts:40) compares conditions with their names resolved to GUIDs, so a
  rename, or a conversion that names an option differently in two versions, doesn't make a step
  look changed and redone; tested. The workflow
  checks that read `set_at` (an input "set at work step Y, not before", a `set_at` step that
  doesn't exist) go with it, not ported to labels.
- 🟩 **Old data converts in the read models only:** `migrateWorkflow`, `foldState`,
  `measureDeliveredItems`, the views and the prompts. Events are stored and published exactly as
  written; a test publishes an old-format history and gets byte-identical event files.
- 🟩 **The conversion, per input definition** (the input as the item's workflow version holds it;
  its `set_at` and `by` are dropped):
  - a yes/no input (its option values are exactly `yes` and `no`) `x` becomes the label `x`; its
    value is `x` or `not x`;
  - any other input becomes one label per option. The label is the option if it is a valid name
    and collides with no other label or keyword, else `<input>-<option>` made valid. The name is
    fixed per input GUID and option, and kept across versions;
  - GUIDs: a yes/no label keeps the input's GUID, an option label gets
    `guidFromSeed('label:<inputGuid>:<option>')`. Every converted label keeps where it came from:
    `from_input: {guid, name, option?}`. Through it, staged ops and conditions that name an option
    input convert, an old ref `input kind` resolves to its option labels, and the history of an
    option input's GUID shows its option labels. `refs.ts` gets the kind `label`, with `input` as
    an alias, and `history.ts` follows labels;
  - descriptions: a yes/no label gets the input's instruction; an option label gets its option's
    description, the input's instruction, and "one of: a, b, c" (Owner's word: the "exactly one"
    rule is not kept);
  - `input_set` reports every label made from that input (`kind: bug` is `{"bug": true,
    "feature": false, "chore": false}`, `ui: yes` is `{"ui": true}`);
  - conditions: `==` is the literal, `!=` its negation, `in [...]` an `or` of the literals, `&&`,
    `||`, `!` are `and`, `or`, `not`. Tested on Keeper's `ui == 'yes'`, `build == 'yes'`,
    `build == 'no'`.
- 🟩 **Label ops:** `add_label {label: {name, description}}`,
  `change_label {label, name?, description?}`, `remove_label {label}` (refused while a condition
  names it), in
  `WORKFLOW_OP_REFERENCE`. Input ops in a staged change stay parseable and are converted inside
  `applyWorkflowOps`, against the workflow as the ops before them leave it, conditions inside ops
  included. Stored ops are never rewritten, so staged-edit keys stay stable.

### Reports, gates, delivery

- 🟩 **`work_item_report`:** `chosen`, `by`, `asked`, `answer` are gone; a decision's text says
  what was chosen and by whom, a question's what was asked and answered. `why` stays for decision
  and added_step. Old events keep their fields.
- 🟩 **Artifacts** go on any report and any gate hand-in. Each is stored under its event
  (`<event id>-<name>`, the event id allocated before the files are saved, and saved only after
  the last run of the refusals and the label test (the second lock when a check ran), just
  before the events are stored, so a call refused by them or by the label check leaves no files), collected from report and gate
  events in the fold, shown with that report or hand-in and its step, and published with this
  writer's events. Old delivery artifacts show
  with the delivery. Same limits as today.
- 🟩 **`self_check_report`** is `self_check` renamed in the tool; the event keeps `self_check`.
- 🟩 **Delivery:** `work_item_deliver({token, post_mortem})` writes `work_item_delivered` and
  `post_mortem_written` together, and the item is closed: its branch merges, the measures count it,
  Drillmaster's post mortem and the retrospective check run, as at today's delivery. It refuses
  before every gate passed, and an item without a key, except an old item already delivered,
  where it writes only the post mortem.
- 🟩 **The summary** is the text of the item's last accepted gate hand-in, whatever its step. When
  there is none because every stage was skipped, Drillmaster writes that nothing was done, with the
  reasons it skipped (Owner's word: no API change for this rare case). An old item on a stageless
  workflow already at `gates_done` has no summary.
- 🟩 **The "deliver with your post mortem" line** appears wherever the item becomes deliverable:
  the gate result, the Drillmaster gate judgement, an Owner gate decided in chat
  (questions.ts `nextLine`), skip results and `renderNext`.
- 🟩 **A workflow with no stages yet** gives each item one built-in step, `0.1 "do the work"`, a
  self gate with no rules, handed in with `work_item_gate({step: "0.1"})`; its events carry stage
  0 and step 1 and no `step_guid`, and the viewer shows it by that name. It is defined once
  (`BUILT_IN_STEP`) and returned for the item's version when that has no stages, by `stepAt`,
  `applicabilityOf`, `nextPosition`, `stepOfRef`, the render functions, resume's `moveOn` and
  status. Old items already at `gates_done` stay deliverable. Tested: start, gate, status, resume
  and delivery on a stageless workflow.

### Events

- 🟩 Changed types keep their old fields, so a 0.14 server folds them; new types are ignored by a
  0.14 fold.
  - `work_item_started`: adds `title`, `key`, `target_stage_guid`; `issue` is `nameOf`;
    `stage_guids` kept.
  - `work_item_resumed`: adds `target_stage_guid`; `stage_guids` kept.
  - `work_item_edited` (new): `{work_item_id, changes: {key?, title?, description?} each {from,
    to}, why?}`. (`work_item_updated` is today's move to a newer workflow version and stays that;
    a test checks an old one still folds as such.)
  - `labels_reported` (new), a patch of the dictionary, written with the start, gate or skip that
    carries it (and in phase 2 by `work_input`): `{work_item_id, stage, step, step_guid?, labels:
    [{guid, name, value}]}` (`name` as the defining version gave it then), at the item's position
    when the call is made (a start's at the start position the label test gives). It is a publish moment only when stored alone (phase 2's
    `work_input`); with a call it is published with that call's events. Old `input_set` folds into the same dictionary. Every text says "reported" and
    "not reported".
  - `labels_checked` (new): `{work_item_id?, key?, stage, step, step_guid?, labels (as in
    `labels_reported`), accepted, why, error?}` at the item's position, written by each check, `error` when the reviewer failed; a start's check has `key` and
    no `work_item_id`; not a publish moment.
  - `labels_needed` (new): `{work_item_id?, key?, stage, step, step_guid?, labels: [{guid, name}],
    needed_by: {kind: stage|step, guid, name}}`, the logged refusal of a start,
    gate or skip (a start's with `key` and no `work_item_id`); not a publish moment.
  - `work_reported`: `artifacts?` added; old fields kept for old events.
  - `gate_submitted`: `artifacts?` added; `self_check` kept.
  - `work_item_delivered`: `summary` as above; `pr` and `artifacts` only on old events.
  - `change_staged` for `patch` is stored as today's amend, fields at the top level.
  - Workflow events hold labels-form documents from now on.
- 🟩 **What 0.14 can do:** a 0.15 pin stops new 0.14 servers. One already running folds labels-form
  workflows but can't evaluate their conditions, nor clears a pending gate on a condition skip;
  Owner upgrades every machine first, as the README's "Upgrading" says.

### History stays as it was

- 🟩 **Trace readers match old and new tool names:** take-up is `work_start`, `work_resume`,
  `work_item_start`, `work_item_resume`; read-only is `workflow_get`, `work_status`,
  `work_item_status`; the retrospective adds `workflow_setup` (ownerInputs.ts:30-34); the item
  page's gate tool (workItemPage.ts:55) and the Drillmaster page's tool names
  (drillmasterPage.ts:55). Old names map to new for display and grouping (`work_deliver` and
  `work_post_mortem` to `work_item_deliver`, ...; `work_input` keeps its name, as no tool took it
  over), feedback
  refs like `tool work_deliver` included. A fixture with old traces checks that old measures and
  experiment verdicts don't change.
- 🟩 **One name, in one function.** `nameOf(item)` gives `KEY: title` (`KEE-12: CI runner speed
  switch`), the key alone for an old key-only item, the title alone for an old item without a key;
  `work_item_started.issue` holds it for 0.14. An old `issue` that is exactly a built-in key (tracker keys in capitals only)
  is the key; one that starts with `#n` followed by whitespace or `:`, or with a tracker key
  followed by `:` (`KEE-53: fix login`), is key and title, the separator stripped; any other is
  the title with no key.

### Also changing

- 🟩 `mcp/shim.ts:17` intercepts `workflow_setup` (today setup through `workflow_retrospective`).
- 🟩 Skills: `work`, `setup`, `retrospective` (setup, run, `patch`), `concept`, the README and
  PRODUCT.md. Old tool names in texts: hooks.ts, app.ts, render.ts, work.ts, questions.ts,
  feedback.ts (`tool work_deliver`, `input kind`), retro.ts (the op reference's conditions), and
  the plugin test's prompts, hooks.ts:203 ("Owner decides Owner gates, skips, inputs and
  hand-ins"), questions.ts `nextLine`, render.ts and workflowPage.ts (`by`), the viewer's
  StepProcess (`BY_WORDS`). A test scans the string literals of `src` and the skills for old tool
  names and the old condition operators (`==`, `!=`, `&&`, `||`, and `!` directly before a name
  or `(`), with an allow-list: the old-name map, from which the trace readers' patterns are
  built, `oldConditions.ts` and `labels.ts`, which read the old conditions, and `conditions.ts`,
  whose refusal of the old form names them. Refusals and hook texts are covered too. The recorded hook fixtures
  (`test/hooks/fixtures/recorded-*-work_start.json`) stay as old-format regressions.
- 🟩 **The machinery for Owner- and Drillmaster-set inputs goes** (their definitions and old events
  convert, as above): the `owner_input` question kind and
  `ChatDecision.value` (questions.ts), the input review (`inputQuestionLines`, `INPUT_REVIEW_KIND`,
  `buildInputPrompt`, `readInputAnswers`) and inputs in the gate answer (review.ts), the input
  wording of the Owner's-words prompt, `takeDrillmasterInputsAfter` and its calls (app.ts), the
  `by` of inputs (work.ts, retro.ts, render.ts), `MAX_OWNER_CHOICES` and `InputSetter`
  (workflow.ts). Old `input_set` events by any setter still fold, with their `owner_words`, so
  `ownerInputsOf` still marks those prompts as decisions. Owner's words are still judged for gates
  and skips.
- 🟩 Labels reach: the workflow page's alternatives (workflowPage.ts:245-249) and the viewer's
  StepProcess; the measure splits (`by_input` becomes `by_label`, measures.ts:113-115,197-204,
  views.ts:87; `measureDeliveredItems` folds `labels_reported`); the item page's labels (workItemPage.ts:162,205); the retrospective's open
  items (retro.ts:643); the staged
  change's parts (stage.ts:38,156); refs and `FEEDBACK_REFS_HELP`.
- 🟩 Names reach: `mergeMessage` (repositoryLayout.ts:181) reads "delivered on workflow X";
  `whatCallDid` (workItemPage.ts) labels a call by `key`, `title`, `work_item_id`, then the old
  `issue`; the "go on later" lines say "by key X, or by the work item id wi_...". No refusal text
  matches the hook's `work_item_id` pattern; the hook also skips results it can see are errors.

## Build order

Tests first in each phase; each phase leaves the suite green.

1. 🟩 Fixtures and the key: a committed Keeper-shaped history (open items `KEE-n`, `#118`,
   `new: ...`, `#1 CSV export`, `KEE-53: fix login`; one delivered without a post mortem; two open
   with the same old issue; `ui`/`build` inputs and their conditions; old traces; an old staged
   change with input ops). `core/issueKey.ts`, `nameOf`, the old-issue split, state and measures
   folding of start and update events. `test/viewer/fixtures/reviewed-run.json` stays unchanged as
   the old-format regression.
2. 🟩 Labels everywhere: the document, conditions, conversion, label ops, the dictionary, the
   blocking gate and `labels_needed`, `waiting_for_labels` in every result, Drillmaster's label check, and every reader of inputs moved
   onto labels. The current tools keep their surface in this phase: app.ts translates `inputs
   [{name, value}]` into `labels` (a yes/no input's value to that label, an option to that
   option's label and false for its others, a label of its own name to yes or no) on `work_start`
   and `work_gate`, with their `explanation` put in the check's prompt (only there; it goes in
   phase 4); `MovedOn.waitingFor` gains each label's GUID, version and the stage or step that
   stops. `work_input({name, value, why})`, which goes in phase 4, writes a `labels_reported`
   alone, checked like any, counting only for steps ahead; it keeps today's refusals (an empty
   change, a pending gate or skip). It is never refused for the current step staying unknown and
   gets no move test, as it sets one name at a time; the item moves only when its step turns
   false, by the current-step rule, as `changeInput` moves it today. Results keep the field name
   `waiting_for_inputs`, holding labels, until phase 4 renames it `waiting_for_labels`. Tests that rest on Owner- or Drillmaster-set inputs are rewritten as
   Agent-label and check tests; `testPorts` and the viewer's global setup answer the label check
   "agrees" by default, as `withOwnerWordsJudge` does for Owner's words; the sim scenarios with
   inputs are updated.
3. 🟩 Workflow: `key_pattern` and `set_key_pattern`; `workflow_setup` with the shim and the trace
   readers' retrospective tools; `workflow_retrospective({})`; `workflow_stage`'s `patch`.
4. 🟩 Work tools in one go: the `work_item_*` tools, `target_stage`, artifacts on reports and
   gates, delivery with the post mortem and the summary, the built-in step, status; refusals for
   old names and fields; hooks and trace readers with old and new names; publish moments;
   friction of a start- or resume-role Owner input, or an AskUserQuestion answer.
5. 🟩 Viewer: key and title, labels, artifacts on reports and hand-ins, the key pattern on the
   workflow and changes pages, the find box (keys and `wi_` ids); the API types; fixtures and
   specs.
6. 🟩 Tests across: the start helper, the tool lists, the markdown field lists, the refusal texts
   against the hook pattern, byte-identical publishing of old history.
7. 🟩 Skills and README.
8. 🟩 Version 0.15.0 (below 1.0 a breaking API is a minor bump), typecheck, full suite, viewer
   tests, `npm run bundle`.
9. 🟧 Sandbox with `--reviewer claude` and a test guide: "work on the CI runner speed switch" with
   no ticket doesn't start, and Agent asks Owner for the key; starting with `KEE-2132` works; a
   second start with `KEE-2132` is refused; labels sent with start and gate, a start and a gate
   refused for a missing label (their `labels_needed` on the item page), a gate whose labels turn
   its own step false, a disagreement from the label check; delivery with the post
   mortem; a refused start's hook payload recorded as a fixture.

## Done when

- 🟩 No work item starts without a key, and Keeper-shaped history (old issues, inputs, conditions,
  traces) reads as keys, titles and labels, with its measures unchanged.
- 🟩 Agent's tools are exactly the list above, labels coming with start, gate and skip, and the
  skills teach them.
- 🟥 The suite, viewer tests, typecheck and bundle pass, and the sandbox shows the guide's steps.
