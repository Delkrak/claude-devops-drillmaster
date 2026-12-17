# Round 27: measures per workflow version, a lighter retrospective and short post mortems (issue #66)

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟧 not built, new or
changed since the version Owner last saw; 🟩 built.

## Summary: what changes for you

- 🟩 **No experiments.** Committing a change plans no hypothesis, target or verdict. Instead each
  version gets a scoreboard (items, measure averages vs the version before), plus an optional note.
- 🟩 **Retrospective is instant.** No Drillmaster call: you get a summary of what happened since the
  last one. Agent analyses it with you, proposes changes, and they are kept with the retrospective.
- 🟩 **Post mortems are 2-3 lines,** written by Agent only. Drillmaster writes none; it makes one
  small call per delivered item that just judges your workflow's measures.
- 🟩 **No legacy (amendment A).** Drillmaster only shows and supports what works now. Old logs still
  load, but old experiments, old retrospectives, Drillmaster's post mortems, complaint groups and
  "friction (old)" are gone from every page and tool. Upgrade to 0.24.0.

## Background

Builds on round 26 (issue #64, PR #65, 0.23.0, merged): three commands, no link between a
retrospective and a change, Owner approves a change by its workflow version.

## Context

Owner: mandatory experiments are "good, but bad in practice - at least how we implemented it", and
"we need measures still, but they should be evaluated on per workflow version. If there should be
an experiment, then it should be notes perhaps." The retrospective is advisory; Owner still signs
off on every workflow version. Less ceremony in the change flow is a later issue.

Today, on the branch of #64:

- 🟩 **Measures** are taken per delivered item by `measureDeliveredItems` (measures.ts:92-190): the
  four `COUNTED_MEASURES` by code, and the workflow's own measures from Drillmaster's judgement
  (`judgedMeasuresOf`, measures.ts:78-90, reading `post_mortem_written` by `drillmaster` with
  `measured`, plus `late_measures_judged`). Each item carries `workflow_version`: the version it
  started on, moved by `work_item_updated` (measures.ts:116-120), so the version it was delivered
  on. `rejections_by_rule` exists; rejections by step do not (only `passed_step_guids`).
- 🟩 **Judged occurrences on the pages** come from `marksOf` (marks.ts:50-71), which reads the
  same two event types itself, not through `judgedMeasuresOf`, and feeds the process and step pages
  (workflowPage.ts:429), the item page (workItemPage.ts:126, 272) and the "uncovered" complaints
  (drillmasterPage.ts:86).
- 🟩 **Experiments:** `withExperiment` (retro.ts:465-489) adds one to the workflow document at
  `applyStaged` (app.ts:2029) from the hand-in's planned `experiment`; `buildStageReviewPrompt`
  (retro.ts:702-740) asks Drillmaster to plan it; `readStageReviewAnswer` (retro.ts:815-833) reads
  it and `experiment_problem`. `judgeExperiments` (experiments.ts) is used by `retrospectiveDue`
  (retro.ts:528-535), `buildRetroPrompt`, `buildStageReviewPrompt`, `describeWorkflow`
  (app.ts:1189, `experiment_verdicts`), `projectView` (views.ts:123) and `changesView`
  (changesPage.ts:89-104, the before/after bars and verdict). Experiments also show in Agent's step
  briefing (render.ts:48-49), `workflow_find` (find.ts:334-336), the `workflow_get` overview
  (`experiments`, state.ts:765, 874), every prompt holding `workflowForReading` (workflow.ts:254),
  the post mortem prompt (retro.ts:842-871), the hand-in question (questions.ts:231-247), the
  staged band (StagedBand.tsx, workflowPage.ts:97, 298), `stage_handed_in.experiment` (required,
  events.ts:187-196), `HandIn` and `RetroPlan` (state.ts:102, 120-132), `apply`'s result
  (`experiment`, app.ts:2053) and `workflow_changed.staged.experiment_purpose`. Validation
  (workflow.ts:194) refuses a document whose experiment measures something the workflow no longer
  measures. `levelOfOps` makes any change to what Agent does at least minor, by way of
  `opensWorkflowExperiment` (retro.ts:182-188).
- 🟩 **Retrospective** (`runRetrospective`, app.ts:1770-1798): waits for idle, writes a Drillmaster
  post mortem for every closed item without one (`'record it'`), judges late measures
  (`itemsToJudgeLate`, judgedMeasures.ts:62-79), starts `groupComplaints` in the background
  (app.ts:1700-1716), then one `RETRO_REVIEW_KIND` call with `buildRetroPrompt` (retro.ts:575-700),
  which has no size cap. It records `retrospective_ran` with Drillmaster's `findings`, which
  `migrateEvent` (feedback.ts:65, 79-80), `feedbackOnDrillmaster` (feedback.ts:100), step history
  (history.ts:75), `toRetroView` and views.ts:64 all read without a guard.
- 🟩 **Post mortems:** `work_item_deliver` and `work_item_abandon` take `post_mortem: {keep, change,
  experiment_reflections}` (app.ts:168-171, strict; the abandon question writes it at
  questions.ts:345). After either, `writeDrillmasterPostMortem` (app.ts:1723-1753) runs in the
  background: `buildPostMortemPrompt` with up to 200 item events and the whole workflow, asking for
  keep, change, experiment reflections and `measured`; on failure it is retried at the
  retrospective.
- 🟩 **Drillmaster's post mortem is load-bearing:** `isComplete` (repositoryLayout.ts:80) merges an
  item's branch in the Drillmaster repository only with both post mortems, and
  `post_mortem_written` is a publish moment (`isPublishMoment`, repositoryLayout.ts:158-180); the
  sim checks "both post mortems for every delivered item" (sim/assertions.ts:65-67, 160); the
  complaints page reads both authors (drillmasterPage.ts:47).

## Decisions

### Measures per workflow version, in place of experiments

- 🟩 **D1. No new experiment.** `withExperiment` goes. `applyWorkflowOps` (retro.ts:288-457) empties
  `experiments` in the document it makes, before it validates it, so staging, `show`, the hand-in
  and `apply` all see the same document, and experiments from before end with the version that
  follows them; their own version files keep them. The staged diff (stage.ts:166) leaves
  `experiments` out, so the process page does not show "experiment N removed" on every staged
  change. The stage review prompt no longer asks
  for an experiment, its answer format is `{"review": "..."}`, and `readStageReviewAnswer` returns
  `{review}` only. `stage_handed_in.experiment` becomes optional in the event, `HandIn` and the
  viewer type; it is written no more, and old hand-ins keep theirs. `apply` returns no
  `experiment`; `workflow_changed.staged.experiment_purpose` is written no more. `PlanExperiment`,
  `RetrospectivePlanned` and the other old types stay for old logs. `opensWorkflowExperiment` is
  renamed `changesWhatAgentDoes` and keeps its part in `levelOfOps`, so a hand-in names the same
  version it does today.
- 🟩 **D2. Old experiments are history.** Nothing judges an experiment as running any more:
  `retrospectiveDue` keeps only "N work items were delivered since the last retrospective";
  `workflow_get` drops `experiments` and `experiment_verdicts`; `workflowForReading` leaves
  `experiments` out; Agent's step briefing (render.ts:48-49) and `workflow_find` (find.ts:334-336)
  drop them; `projectView` drops `experiment_verdicts`. Until the next version is applied the
  current document may still hold them, which is harmless. The changes page keeps showing, for a
  version that opened one, its experiment and its verdict from the log (`changesView` reads
  `to.experiments` of that version, changesPage.ts:89), headed "experiment (before 0.24)".
  `end_experiment` stays parseable (an old staged change may hold one) but leaves the op
  reference Agent is given (retro.ts:496-520), and does nothing when the experiment is absent
  (retro.ts:448-449 refuses today), so an old staged change whose later change ends one still
  applies after an earlier change emptied `experiments`. Since the ops empty `experiments`, the first
  staged change after the upgrade can already `remove_measure` a measure an old experiment used
  (validation, workflow.ts:194, no longer meets it).
- 🟩 **D3. The scoreboard of a workflow version** is built by code, in a new `scoreboards.ts`, from
  `measureDeliveredItems` and the state, on the events up to the page's `at` where there is one:
  - **items:** the delivered items whose `workflow_version` is that version, by key; and how many
    items were abandoned on it (`state.workItems` with status `abandoned` and that
    `workflow_version`; they count in no measure).
  - **measures:** the four counted measures, and the measures that version's workflow defines (a
    judged measure counts only the items Drillmaster judged it on; `owner_friction_per_item` from
    old logs shows where items have it). For each: the average and the number of items it rests
    on.
  - **the change from the version before:** against the nearest earlier version (by semver) with
    at least one item with that measure, named ("0.5.0: 2.4, 3 items"); none when there is none.
    When a judged measure's definition differs between the two versions, it says "definition
    changed" next to the change. A version with no items has no averages ("no work items
    delivered on it yet").
  - **per step:** gate rejections per step (new `rejections_by_step` on `ItemMeasures`, from the
    rejected `gate_verdict`'s `step_guid`, counted like `rejections_by_rule`; an old verdict without
    `step_guid` under "step not recorded") and judged occurrences per step and measure (an
    occurrence with no step under "no step covers it"). A step is named as it is in the version
    the scoreboard is for, else in the item's own version, else "a step no longer in the
    workflow".
  - **no significance:** no verdict, no standard deviation, no target; the wording is "N items so
    far".
- 🟩 **D4. The note** (Owner: one per version). One optional note for the staged change as a whole:
  what Owner expects from the version or what to watch, in Owner's words as Agent passes them on.
  - A new `workflow_stage` action `note` (`{action: "note", text}`; empty text removes it) records
    `stage_noted`. It joins `STAGING_TYPES` (state.ts:606), the `StagingEventOf` union (events.ts)
    and gets its own branch in `foldStaging`, before the final `else` that drops the staged
    change (state.ts:669-671). Like every staging event it withdraws a hand-in.
  - Refused when nothing is staged. A rebase keeps it; a drop, an apply, or removing the last
    change clears it (the staged change is gone).
  - It is not checked against Owner's words as add, patch and remove are: it changes nothing in
    the workflow, and Owner approves the version with the note in front of Owner.
  - `show`, the stage review prompt (Drillmaster may comment on it) and the hand-in question show
    it; `apply` writes it into `workflow_changed.staged.note`; the scoreboard shows it. The staging
    skill says to set it only when Owner gives one, never to invent one.
- 🟩 **D5. Where scoreboards show:**
  - `workflow_get` (overview): `scoreboard` of the current version.
  - the retrospective summary (D6): the versions applied since the last retrospective, and the
    current one.
  - the viewer's changes page: each version row shows its scoreboard and note. The row's headline
    keeps its before/after bars, now the first objective measure's average on the version before
    and on this one, with "N items so far"; the details show the full scoreboard (every measure,
    per step) and the note. A version from before 0.24 with an experiment also shows the
    experiment as history (D2).
  - the hand-in question (questions.ts:231-247) and the staged band show the review and the note
    instead of the experiment; an old hand-in with an experiment still shows it.

### A lighter retrospective

- 🟩 **D6. `workflow_retrospective({})` makes no reviewer call.** `runRetrospective` no longer
  waits for idle, writes post mortems, judges late measures or groups complaints. It builds a
  summary by code (new `retroSummary.ts`) of what happened since the last retrospective (by time,
  as round 26 D3), records `retrospective_ran` with `summary` and no `findings`, and returns the
  summary with a note on what Agent does next. Each list is capped, and says "and N more". The
  summary:
  - **items:** delivered (key, title, version, minutes, rejections), abandoned (key, at which step,
    why), stopped and still open (key, step, why), and open items held or idle (as `holdingNote`
    and `stoppedLine` do, retro.ts:743-754; they move to retroSummary.ts when the retro prompt
    goes);
  - **rejections** per step and per rule, over the items delivered since;
  - **skips:** asked, approved and declined, per step (`step_skip_requested`/`step_skip_decided`);
  - **Owner's words on work items:** per item, Owner's chat inputs while it was open
    (`ownerInputsOf` with role `input`), Owner's answers to Agent's own questions (the
    `work_trace` `answers` whose question is not one of Drillmaster's, `state.ownerAsked`, as
    `buildRetroPrompt` picks them today), and how many of Owner's words Drillmaster left undecided
    (`owner_words_judged` with `undecided_why`), all since the last retrospective; with the keys,
    so Agent can read the items;
  - **scoreboards and notes** of the versions applied since the last retrospective and the current
    version, plus what is staged and not applied (round 26's opening, by code);
  - **tool complaints:** per tool, how many entries in post mortems and impediments named it since
    the last retrospective (`complaintsByTool`), with the newest few texts;
  - **Agent's post mortems** since the last retrospective (Owner: include them), each with its
    item's key.
- 🟩 **D7. Agent analyses, proposes, and records** (Owner: keep the proposals). The retrospective
  skill: run it; give Owner the summary in brief; dig into what stands out with `work_item_find`
  and `work_item_status`; say what Agent sees and why, and propose changes; talk them through;
  then record them and offer staging as round 26 does ("Shall I open staging?").
  - `workflow_retrospective({retro_id, analysis, proposals})` records `retrospective_noted
    {retro_id, analysis, proposals}`: `analysis` is markdown, `proposals` a list of feedback entries
    that name what each is about (`FeedbackInput`, resolved as the findings' improve entries are,
    so they show in step history like those do). Recording again replaces the last record. Refused
    for an unknown `retro_id`.
  - `workflow_retrospective({retro_id})` returns that retrospective as recorded: its summary, and
    its analysis and proposals. The staging skill uses it when Owner takes up a proposal from an
    earlier session.
  - `retrospective_noted` joins `RETROSPECTIVE_TYPES` (repositoryLayout.ts:53), is a publish
    moment, and folds into `state.retros[retro_id]`; only the latest record per `retro_id` counts.
  - Its proposals reach the readers of the findings' improve entries: step history
    (history.ts:72-76) and `feedbackOnDrillmaster` (feedback.ts:96-101) get a `retrospective_noted`
    branch, reading the latest record only. Their type is `NotedProposal`, apart from the old
    `Proposal` (events.ts), and the project view exposes them as `noted_proposals`, apart from the
    old `proposals` with their `status` (views.ts:65).
  - `RetroArgs` and the tool's input schema (app.ts:407) take the two new forms;
    `refusalOfOldCall`'s text (app.ts:219-222) names them.
- 🟩 **D8. Gone:** the retrospective prompt and `RETRO_REVIEW_KIND` (`buildRetroPrompt`,
  `readRetroAnswer`), late-measure judging (`itemsToJudgeLate`, `buildLateMeasuresPrompt`,
  `judgeLateMeasures`, `LATE_MEASURES_REVIEW_KIND`), and complaint grouping (Owner: drop it;
  `groupComplaints`, `buildComplaintGroupingPrompt`, `readComplaintGroupingAnswer`). Owner's
  corrections after delivery are then no longer judged into the measures. Old
  `late_measures_judged` and `complaints_grouped` events still fold and show.
- 🟩 **D9. Old retrospectives show as before.** `RetrospectiveRan.findings` becomes optional, and
  `summary` is new and optional. Every reader guards it: `migrateEvent` and
  `feedbackOnDrillmaster` (feedback.ts), step history (history.ts), `toRetroView`, views.ts and the
  viewer's RetrospectivesView. The retrospectives view shows the findings of an old one, and the
  summary with Agent's analysis and proposals of a new one.

### Short post mortems, written by Agent

- 🟩 **D10. Agent's post mortem is short.** `post_mortem: {keep, change}`: two or three lines in
  all, on what got in the way and what helped, each entry naming what it is about as today (so the
  complaints page and step history keep working). `experiment_reflections` goes from the tool
  descriptions, `DELIVER_LINE`, render.ts:188 and 256-263, the old-field hints (app.ts:257) and the
  work skill. Sent anyway, it is accepted and dropped, so an Agent with the old skill in context is
  not refused at delivery. The stored event keeps `experiment_reflections: []` (its type, the
  abandon question at questions.ts:345 and the viewer's timeline read it).
- 🟩 **D11. Drillmaster judges measures only.** `writeDrillmasterPostMortem` becomes
  `judgeMeasures`, run in the background after a delivery (not an abandon: an abandoned item
  counts in no measure):
  - When the item's workflow defines measures: one small call (`MEASURES_REVIEW_KIND`) with the
    item's events (capped as today), Owner's key lines, and only the measure definitions and the
    steps (number, name, instruction) of the item's workflow version, not the whole workflow and
    no experiments; answer `{"measured": [...]}`, read by `readMeasuredAnswer`.
  - It records a new `measures_judged {work_item_id, measured, judged_through}` event. When the
    workflow defines no measures it records `measures_judged {measured: []}` with no call.
  - One helper reads every judgement (the old Drillmaster post mortem's `measured`,
    `late_measures_judged`, and `measures_judged`); `judgedMeasuresOf` and `marksOf` both use it,
    so the process, step and item pages and the complaints page show new occurrences.
- 🟩 **D12. When the call fails** it records `measures_judged {error}` with no `measured`.
  - A delivered item is waiting to be judged when its delivery was written by a Drillmaster that
    judges measures (`!writtenBeforeMeasuresWereJudged(drillmaster_version)`, measures.ts), it has
    no successful judgement (an old Drillmaster post mortem, written or failed, counts as one), and
    it has fewer than two failures. That includes items delivered on 0.4 to 0.23 that never got
    Drillmaster's post mortem. Items delivered before 0.4 are never judged: a judgement would put
    them in `judgedMeasuresOf` and wipe their old friction value (measures.ts:180) and marks
    (marks.ts:71-72); they count as complete without one (D13).
  - After every delivery, abandon and work item start, a background job judges the waiting items
    of the project, oldest first, at most 5 a time. It keeps a per-project set of items in flight
    and skips them, and under the lock it appends nothing when the item has meanwhile been judged
    (as app.ts:1749 does today).
  - The failures are in the log, so this holds across restarts and machines.
- 🟩 **D13. Complete without Drillmaster's prose.** `isComplete` (repositoryLayout.ts:80) stays per
  item: closed, with Agent's post mortem, and abandoned, or with a `measures_judged` (of any kind),
  or with an old Drillmaster post mortem, or delivered before 0.4 (D12). A failure therefore completes the item at once, and a
  later success is published at its own moment. The item state gets `measures_judged: boolean`
  next to `post_mortems`, which stays as it is.
- 🟩 **D14. The new events in the repository and publishing:** `stage_noted` with the staging
  events, `measures_judged` with its work item's events, `retrospective_noted` in its
  retrospective's folder; all three are publish moments (`isPublishMoment`).

### Release

- 🟩 **D15. One PR, one version** (Owner): 0.24.0, against main, where #65 (0.23.0) is merged.
  `origin/main` is merged into this branch before the build (no rebase).

## Open questions for Owner

- 🟩 **Q-split.** Owner: one PR (D15).
- 🟩 **Q-record.** Owner: keep Agent's analysis and proposals with the retrospective (D7).
- 🟩 **Q-complaints.** Owner: drop the grouping call (D8).
- 🟩 **Q-note.** Owner: one note per version (D4).
- 🟩 **Q-postmortems.** Owner: Agent's post mortems are in the summary (D6).

## Build order

Tests first in each step.

1. 🟩 **Scoreboards (D3).** `rejections_by_step` in `measureDeliveredItems`; `scoreboards.ts`.
2. 🟩 **No new experiment (D1, D2).** `applyStaged` without `withExperiment` and with
   `experiments: []`; the stage review prompt and answer; `stage_handed_in.experiment` optional;
   `changesWhatAgentDoes`; `retrospectiveDue`, `describeWorkflow`, `viewWorkflow`,
   `workflowForReading`, `projectView`, render.ts, find.ts, the op reference, `apply`'s result.
3. 🟩 **The note (D4).** `workflow_stage note`, `stage_noted` in events, `STAGING_TYPES`,
   `foldStaging`, layout and publish moments; `show`, the review prompt, the hand-in question and
   `apply`.
4. 🟩 **Measures only (D11, D12, D13).** The shared judgement helper for `judgedMeasuresOf` and
   `marksOf`; `judgeMeasures` and its prompt; `measures_judged`; the waiting list and its job;
   `isComplete`; the state flag; layout and publish moment.
5. 🟩 **Short post mortems (D10).** `PostMortemArg`, `PostMortemArgs`, descriptions, hints,
   render.ts, questions.ts.
6. 🟩 **The summary and the record (D6, D7, D8, D9).** `retroSummary.ts`; `runRetrospective`
   without reviewer calls; `retrospective_ran.summary`; `retrospective_noted` and the two new
   forms of `workflow_retrospective`; the guards on `findings`; remove the retro prompt, late
   judging and grouping.
7. 🟩 **Viewer (D5, D9).** Changes page rows with scoreboard and note, old experiments as history;
   the staged band with the note; the retrospectives view with summary, analysis and proposals;
   the complaints page without new groups; types and fixtures.
8. 🟩 **Skills.** The retrospective skill (D7); the work skill (D10); the staging skill (`note`,
   reading an earlier retrospective's proposals); the commit skill (review and note, no
   experiment, `apply`'s result); concept ("Workflow experiment" becomes "How a version does") and
   setup.
9. 🟩 **Sim and sandbox.** The sim persona and assertions ("Agent's post mortem and measures judged
   for every delivered item"; the experiment check removed; Drillmaster's judgements read from
   `measures_judged`); sandboxHistory.ts answers `MEASURES_REVIEW_KIND` when the seed workflow has
   measures. The test guide's old history is made on the 0.23.0 build (Verification).
10. 🟩 **Docs and release.** README, PRODUCT.md, `docs/plans/README.md` row 27; the version bump;
    `npm run bundle`.

## Tests

- 🟩 Scoreboards (unit): items counted on the version they were delivered on (one updated from
  0.2.0 to 0.3.0 counts on 0.3.0); averages and item counts per measure; a judged measure counts
  only judged items; the version before is the nearest earlier one with items, named; "definition
  changed"; a version with no items says so; rejections and occurrences per step, a verdict
  without `step_guid` under "step not recorded", an occurrence with no step under "no step covers
  it", a removed step named "a step no longer in the workflow"; abandoned items counted apart; the
  changes page's scoreboards follow `at`.
- 🟩 No experiment (api): a hand-in has no `experiment`; `apply` returns none and the new version
  has `experiments: []`; the stage review prompt asks for no experiment; the version level of a
  hand-in is as before (a rule change is still minor); an old `stage_handed_in` with an experiment
  still folds and shows in `show` and the staged band; after an apply, `remove_measure` of a
  measure an old experiment used is accepted.
- 🟩 Old experiments (unit): a log with a running experiment from before: `retrospectiveDue` gives
  no experiment reason; `workflow_get` has `scoreboard` and neither `experiments` nor
  `experiment_verdicts`; the step briefing and `workflow_find` name no experiment; the changes page
  still shows that version's experiment and verdict.
- 🟩 The note (unit and api): `note` stages it and withdraws a hand-in; refused with nothing staged;
  a `stage_noted` on a stale base is ignored like other staging events and never drops the staged
  change; a rebase keeps it, a drop and the removal of the last change clear it; `show`, the review
  prompt and the hand-in question show it; `apply` stores it; an empty note removes it.
- 🟩 Measures only (api, scripted reviewer): delivery records `measures_judged` and no Drillmaster
  `post_mortem_written`; the prompt holds the measure definitions and steps, no whole workflow and
  no "experiment"; no call, and `measured: []`, when the workflow defines no measures; abandon
  makes no call; a failure records `error`, the item is retried after the next delivery, abandon
  or start, and after two failures no more; an item already in flight is not judged twice; an
  item delivered before the upgrade without Drillmaster's post mortem is judged; an old
  Drillmaster post mortem still counts in the measures.
- 🟩 Marks (unit): an occurrence from `measures_judged` shows on the step page, the item page and,
  with no step, in the complaints page's uncovered list.
- 🟩 `isComplete` and `isPublishMoment` (unit): each case of D13; the three new events are publish
  moments.
- 🟩 Post mortems (api): `{keep, change}` delivers and abandons; `experiment_reflections` sent is
  dropped; the descriptions no longer name it.
- 🟩 Summary (unit and api): `workflow_retrospective({})` makes no reviewer call (the scripted
  reviewer fails on any call); each list of D6 on a fixture; caps hold, with "and N more"; a log of
  200 items gives a summary under 30 KB; versions and staged change by time as round 26.
- 🟩 Record (api): `{retro_id, analysis, proposals}` records them, a second record replaces the
  first, an unknown `retro_id` is refused, `{retro_id}` returns the record; the proposals' refs
  show in step history; `retrospective_noted` lands in the retrospective's folder.
- 🟩 Old retrospectives (unit): a log holding a `retrospective_ran` with findings and one without
  goes through `migrateEvent`, `feedbackOnDrillmaster`, step history and `projectView` without
  error; both show.
- 🟩 Viewer (Playwright): the changes page shows a scoreboard and note on a version, and an old
  experiment as history; the staged band shows the note; the retrospectives tab shows a new
  retrospective's summary and proposals and an old one's findings; fixtures updated.
- 🟩 The tests that assert experiments, Drillmaster's post mortem, late judging, grouping or the
  retro prompt (experiments.test.ts, retro.test.ts unit and api, judged-measures.test.ts,
  stage.test.ts, drillmaster-page.test.ts, changes-page.test.ts, retro-due.test.ts, the sim checks)
  are updated or removed with the code they test.
- 🟩 Test helpers: the scripted reviewer answers `MEASURES_REVIEW_KIND` with `{"measured": []}` by
  default, as it does for labels (test/helpers.ts:50), so the background judging job does not add
  `measures_judged {error}` to api tests that do not script it; tests that assert exact event lists
  are updated where they now see `measures_judged`.
- 🟩 Pre-0.4 items (unit): a delivered item written before 0.4 with no Drillmaster post mortem is
  not waiting, causes no call, keeps its old friction value and marks, and is complete.
- 🟩 Old experiment and `remove_measure` (api): on a log whose current workflow holds a running
  old experiment, stage, hand in and apply a `remove_measure` of its measure; the staged diff
  shows no "experiment removed".
- 🟩 Old `end_experiment` (unit): a staged change from 0.23 whose second change is
  `end_experiment` still applies.
- 🟩 Noted proposals in readers (unit): step history and `feedbackOnDrillmaster` show the latest
  record's proposals only.
- 🟩 `npm run typecheck`, `npm test`, `npm run test:viewer`, `npm run bundle` before the push; a
  test that fails once is fixed at its cause and run repeatedly.

## Verification

- 🟥 Sandbox (`server/scripts/sandbox.mjs`, `--reviewer claude`) made first on the 0.23.0 build (main
  before this PR), seeded with history. Still on 0.23.0, the guide has Owner stage and approve one
  change (so a version with an experiment exists) and run `/drillmaster:retrospective` once (which
  writes Drillmaster's post mortems and a retrospective with findings). Then the sandbox switches
  to this PR's build, and the guide has Owner stage and approve an `add_measure` with `show: true`
  before delivering the item whose judged measures should appear (the seed workflow defines no
  measures). A test guide for Owner:
  - The changes page: the old experiment shows as history; each version has a scoreboard.
  - `/drillmaster:stage-workflow-change` a change with a note; `/drillmaster:commit-workflow-changes`
    shows Drillmaster's review and the note, and no experiment; approve; the new version's
    scoreboard says "no work items delivered on it yet" and shows the note.
  - Deliver an item: Agent's post mortem is two or three lines, Drillmaster writes none, the
    item's judged measures appear on it and the scoreboard counts it.
  - `/drillmaster:retrospective` returns at once with the summary; Agent digs into an item and
    proposes changes; the analysis and proposals show on the retrospectives tab; the old
    retrospective still shows its findings.
  - In a new session, `/drillmaster:stage-workflow-change` from one of those proposals: Agent reads
    it from the retrospective.

## Amendment A: no legacy features (Owner, after the Keeper migration test)

Owner, after seeing Keeper on 0.24: "I want one lean view on it, meaning its internally consistent
with its feature set right now." "No legacy features. It only supports or shows what works right
now." Old logs still have to load: Keeper's history (0.20 to 0.23) must fold, publish and upgrade
without error, and the measures it holds still count. Old events become data nothing shows.

This replaces, above: D2 (old experiments are history); D3's clause on `owner_friction_per_item`
from old friction; D5's old experiment as history and an old hand-in's experiment; D8's "still
show" for `late_measures_judged` and `complaints_grouped`; D9 (old retrospectives show as before);
D10's "accepted and dropped" `experiment_reflections` and the stored `experiment_reflections: []`;
D12's reason of protecting the old friction value; and the Verification guide's "old experiment
shows as history" and "old retrospective still shows its findings" (rewritten below).

### Decisions

- 🟩 **A1. One rule.** An event or field that only a feature gone in 0.24 writes is still parsed and
  folded (the one fold change is A2's withdrawn hand-in), so the log loads, but no page, API answer, tool answer, prompt or summary shows it, and
  nothing new writes it. Loading compatibility for older stored events (old ops such as
  `add_input`, old tool names, `metric_recorded`, old conditions) stays as it is: it is how a log
  loads, not a feature anyone sees.
- 🟩 **A2. Experiments are gone everywhere.**
  - `changesView`: every row is a scoreboard row. `ChangeRow` loses `experiment`, `hypothesis`,
    `outcome`, `judge_after`, `before_sd`, `before_items`; measure, before and after come from the
    scoreboard (the objective's first measure). `purpose` is the staged change's own purpose when
    it held one change, else null: no fallback to an old proposal, an experiment or
    `staged.experiment_purpose`; the `retrospectives` and proposal lookup go. `experiments.ts` and
    `judgeExperiment` go; the unit tests that import it (experiments.test.ts, feedback-fixes,
    judged-measures, review-findings) lose those cases.
  - A hand-in whose `stage_handed_in` has an `experiment` (from 0.23) and is not yet applied,
    whether pending or already approved by `stage_decided`, folds as withdrawn (`staged.hand_in`
    null): its review was written about an experiment, so Agent hands in again. A later
    `stage_decided` for it matches nothing and is ignored, as one for a withdrawn hand-in is today;
    `state.handIns` still counts it, so the next hand-in gets the next number; Owner's yes in chat
    finds no question. The staged band,
    `workflow_stage show`, the hand-in question and `workflowPage` lose `experiment` and
    `experiment_problem`.
  - `end_experiment` is refused in a new `workflow_stage add` (a schema for new edits without it);
    a stored `change_staged` holding it still parses and applies as a no-op.
  - `projectView.workflow` and `versions[].workflow` strip `experiments`, as `workflowForReading`
    does for the tools.
  - Viewer: `verdictWord`, the "experiment (before 0.24)" detail, the staged band's experiment and
    their types go.
- 🟩 **A3. Retrospectives are only the new kind.** A `retrospective_ran` without `summary` is
  skipped by `projectView.retrospectives`, step history and `feedbackOnDrillmaster`.
  `workflow_retrospective({retro_id})` and `{retro_id, analysis, proposals}` refuse it like an
  unknown id. `toRetroView` and the project view lose `findings`, `proposals` (old proposal
  statuses), `decisions` and `ProposalStatus`; the viewer loses the findings, old proposals and
  decisions rendering and those types. New `retrospective_ran` events stop writing
  `proposals: []` (the field becomes optional). `retroSummary` still starts at the last
  `retrospective_ran` of any kind, so Keeper's first new summary covers what happened since its last
  old one, but names it by its time only.
- 🟩 **A4. Post mortems are Agent's only.** A Drillmaster `post_mortem_written` is not shown as a
  post mortem anywhere: `workItemPage` (delivered and abandoned `post_mortems`), `views.ts` item
  data and timeline, `buildWorkStatus` (`work_item_status`), `feedbackOfEvents` (step history,
  `drillmaster_feedback`), the complaints page and the summary all keep `author === 'agent'` only.
  Its `measured` still counts and shows as measures judged (A6). Old Agent post mortems show `keep`
  and `change` only (an old `free_text` stays merged into `change`, as Agent's own words).
  `experiment_reflections` becomes optional in the event, is no longer written (also not by
  `migrateEvent`, which stops filling it on old post mortems), and the deliver and abandon tools
  refuse it with "post_mortem is {keep, change}; drop experiment_reflections" (its own hint, not the
  top-level "the post mortem goes in `post_mortem`").
- 🟩 **A5. Complaints are not grouped.** `complaints_grouped` is ignored. The complaints page's data
  becomes `{tool, heard, complaints}` per tool, newest first, on the server and in the viewer
  (`ProblemSection`, "new since Drillmaster last grouped them" and the problem types go);
  `retroSummary` uses the same `complaintsByTool`. Sources are Agent's post mortems and
  `work_reported` complaints only.
- 🟩 **A6. Judged measures, one kind.** An item's judged measures are what Drillmaster judged: from
  `measures_judged` and, for items judged before 0.24, the `measured` of a Drillmaster post mortem
  or a `late_measures_judged` (see AQ1). The server's item timeline (views.ts) turns a Drillmaster
  post mortem with `measured`, and a `late_measures_judged`, into `{type: 'measures_judged',
  work_item_id, measured, judged_through?}` with the event's own id and time, and drops a
  Drillmaster post mortem without `measured`; the viewer's timeline.ts has one "measures judged"
  case (and "measures not judged: <error>" for `{error}`) and no case for the old types.
- 🟩 **A7. No "friction (old)".** The pre-0.4 friction judge goes from every view: `OLD_FRICTION`
  marks and legend (marks.ts, drillmasterPage.ts), the timeline's `owner_inputs_judged` and
  `friction_placed` entries, the item's old friction value and `measureNamesOf`'s
  `owner_friction_per_item` for old items, the viewer's old tone and legend (views/measures.ts,
  ui/workflow/Key.tsx, ui/workflow/marks.tsx, ui/item/route.tsx, ui/item/List.tsx,
  views/item/Route.tsx), and the fields only it uses (`Mark.after_delivery`, `placed_why`,
  `ShownMeasure.old`, the "your step-in" source). Such items count in every counted measure and
  have no judged value; they stay complete and are not judged now. A workflow that defines
  `owner_friction_per_item` itself keeps it as an ordinary judged measure. The setup hint about the
  old built-in friction measure (app.ts, setup) goes.
- 🟩 **A8. Docs and skills** say nothing about old experiments, old retrospectives, Drillmaster's
  post mortems, grouping or old friction: README (the retrospective, upgrade and repository-table
  passages), PRODUCT.md, the concept skill (including its findings-and-proposals diagram), the
  retrospective, work, commit and setup skills. The upgrade note says what no longer shows.

### Open question for Owner

- 🟩 **AQ1. Keeper's judged measures from before 0.24.** Owner: keep counting them. Recommended: keep counting them (A6), so
  Keeper's scoreboards and marks keep their values and the upgrade makes no reviewer calls. The
  other way (only `measures_judged` counts) leaves 36 delivered Keeper items without judged
  values, or re-judges them with 36 reviewer calls.

### Build order

1. 🟩 Server: A2 (changesPage, experiments.ts, state.ts hand-in, retro.ts schema, views, questions,
   workflowPage); A3 (views, feedback, history, app.ts retrospective, retroSummary heading); A4
   (workItemPage, views, app.ts status and post mortem args, feedback); A5 (drillmasterPage,
   retroSummary); A6 and A7 (marks, measures, scoreboards, app.ts setup hint).
2. 🟩 Viewer: ChangesPage, StagedBand, RetrospectivesView, ComplaintsPage and ui/complaint/List,
   StepDetail, timeline, the old-friction files of A7, types.
3. 🟩 Demo and fixtures: global-setup.ts (no seeded experiment; a new-kind retrospective and
   `measures_judged` events, so marks and the retrospectives tab are still exercised),
   reviewed-run.json as it is (old data that must show nothing), scripts/viewer-dev.mjs.
4. 🟩 Docs and skills (A8).
5. 🟩 Tests, bundle, all checks; push to PR #67 (still 0.24.0).

### Tests

- 🟩 A unit fixture log from 0.20 to 0.23 (an experiment, a pending hand-in with an experiment, a
  staged `end_experiment`, retrospectives with findings, proposals and plan decisions, Drillmaster
  post mortems with and without `measured`, `complaints_grouped`, `late_measures_judged`,
  `owner_inputs_judged` and `friction_placed`, an Agent post mortem with `experiment_reflections`
  and `free_text`) folds, publishes and applies its staged change; then, by field: changes rows have
  no experiment fields; the hand-in is withdrawn; `projectView` has no old retrospective, no
  `findings`, `proposals` or `decisions`, and no `experiments` in its workflows; item data, status
  and timeline have no Drillmaster post mortem and no old friction, but do have measures judged;
  complaints have no problems; step history and `drillmaster_feedback` hold no old finding; the
  summary names no retrospective id. Its judged measures still count (A6).
- 🟩 The fixture's hand-in with an experiment, pending and (a second fixture) approved but not
  applied, folds as withdrawn; a later `stage_decided` for it is ignored; the next hand-in gets the
  next number. The timeline turns the Drillmaster post mortem with `measured` and the
  `late_measures_judged` into `measures_judged` entries and drops the one without `measured`.
- 🟩 Tools: `workflow_stage add` with `end_experiment` is refused; deliver with
  `experiment_reflections` is refused with its fix-naming text; `workflow_retrospective` with an
  old `retro_id`, to read or record, is refused like an unknown one; deliver and abandon refuse
  `experiment_reflections`; new `retrospective_ran` and post mortem events write no legacy field.
- 🟩 The tests that assert old experiments, old findings, grouped complaints, Drillmaster post
  mortems on pages or old friction are removed or turned around.
- 🟩 Viewer (Playwright): the demo shows scoreboards only; the retrospectives tab lists only the new
  retrospective; the complaints page has no groups; marks come from `measures_judged`; the
  recorded run's old data shows nothing old.
- 🟩 `npm run typecheck`, `npm test`, `npm run test:viewer`, `npm run bundle`.

### Verification

- 🟧 The Keeper copy (a clone of Keeper's Drillmaster repository in this session's scratchpad, never
  the real one) on the amended build: every page shows only 0.24 features, its scoreboards keep
  their judged values, and the upgrade makes no reviewer call.
- 🟧 The sandbox guide above becomes: on 0.23 stage, approve and run a retrospective; on 0.24 the
  changes page shows scoreboards only, the old retrospective is not listed, a new one is.
