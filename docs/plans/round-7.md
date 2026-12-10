# Plan: Drillmaster round 7 - a retrospective discussed first, measured as one

🟥 not built, already in an earlier version of this plan | 🟧 not built, new or changed since then | 🟩 built

## Context

Keeper's Owner, after retrospective retro_b8766d72 (on 0.3.1): "you are too quick to accept this, it
should be like a plan mode. We discuss it and then we propose it in one go. We have made 6 versions
that don't even make sense this way." Today `workflow_retrospective run` goes straight from
Drillmaster's findings to at most 4 proposals, and `apply` makes each approved proposal its own
version with its own experiment. Keeper ended with 6 versions in two days and 6 experiments on one
measure over the same 3 work items, so no verdict could be told apart (Dispatcher's bugs 2 and 4).
Round 6 (custom measures, 0.4.0) is merged; its plan is in `docs/plans/round-6.md`.

Owner's decisions (grilled, and changed where they pulled apart):
- 🟩 **Discuss, then one plan.** `run` gives Drillmaster's findings only. Owner and Agent discuss them
  in chat as long as needed. Then Drillmaster writes one plan from the findings and what Owner agreed,
  in Owner's words: every change, and one experiment for them all. Owner approves or declines the
  plan as a whole, in one AskUserQuestion. To leave a change out, Owner says so in the discussion and
  Drillmaster plans again.
- 🟩 **One experiment per plan,** applied as one workflow version: one measure, one baseline, one
  target, one verdict. Set-level is enough: if a plan doesn't help, the next retrospective discusses
  what to undo.
- 🟩 **Overlap across retrospectives is allowed and flagged,** as today: an experiment opened while
  another runs on the same measure says that their effects mix.
- 🟩 **No limit** on how many changes a plan holds: Owner decides in the discussion.
- 🟩 **Drillmaster writes the changes:** Agent passes what Owner agreed in words; Drillmaster turns
  it into workflow operations.
- 🟩 **Owner approves an Owner gate once.** When a workflow update sends a work item back through an
  Owner gate Owner already approved, Drillmaster judges it for Owner, with what Owner approved and
  what the update changed. An Owner gate Owner hasn't approved yet still goes to Owner.

Defaults I chose (say if not):
- 🟩 A note on the plan decides nothing (0.4.0): Agent talks it through with Owner, calls `propose`
  again, and asks about the new plan. Decline leaves the workflow as it is.
- 🟩 `propose` can be called again until the plan is approved; each call replaces the plan.
- 🟩 Old retrospectives (a proposal per version, an experiment per proposal) stay readable as they
  were; nothing is re-written.
- 🟩 Version 0.5.0: the tool's contract changes (`run` no longer returns proposals).
- 🟧 Not in this round: setup writing `.drillmaster` into the worktree instead of the start folder.

## Build order

Each step ends in one local commit with typecheck and tests green. Nothing is pushed without Owner's OK.

### 0. 🟩 The plan in the repository
`docs/plans/round-7.md` and its row in `docs/plans/README.md`.

### 1. 🟩 `run` gives findings only (core and app)
- `core/retro.ts`: `buildRetroPrompt` asks for findings and the opening only; its JSON contract loses
  `proposals`. `readRetroAnswer` reads findings only.
- `app.ts` `runRetrospective`: appends `retrospective_ran` with `proposals: []`, returns the findings
  and a note: discuss the findings with Owner; when Owner has agreed what to change, call
  `workflow_retrospective({action: 'propose', agreed: '<what Owner agreed, in Owner's words>'})`.
- Tests: `test/unit/retro.test.ts`, `test/api/retro.test.ts` updated.

### 2. 🟩 `propose` writes one plan (core and app)
- New action `propose { agreed: string }` in `RetroArgs` (`app.ts` :151), the tool description
  (:345) and its schema (:352).
- `core/retro.ts` `buildProposePrompt`: the findings, Owner's agreed points, the workflow, the
  measures, the op reference; every change Owner agreed (`change`, `purpose`, `relies_on`, `ops`), in
  order, and one experiment for the plan (`measure`, `purpose`, `hypothesis`, `null_hypothesis`,
  `target`, `judge_after`). No cap on changes.
- `readProposeAnswer`: the changes checked in order against the workflow, as `readRetroAnswer` checks
  proposals today; a change that doesn't apply is dropped with why; `cannotShowImprovement` checks the
  plan's measure once.
- New event `retrospective_planned { retro_id, agreed, changes, experiment, dropped }`; the fold keeps
  the latest plan of the retrospective, undecided.
- Tests: a plan from agreed points, more than four changes kept, a second `propose` replacing the plan,
  the plan's measure checked.

### 3. 🟩 Owner decides the plan once
- `core/questions.ts`: a new question kind `retro_plan`, "Plan of retro_x: N changes. Approve it?",
  Approve or Decline, the preview listing every change with its purpose, then the experiment (measure,
  target, judged after how many items, the baseline and how many items it comes from).
- `owner_decided` records the plan approved or declined; a note leaves it undecided, as in 0.4.0.
- Tests in `test/unit/questions.test.ts`: the plan's question and preview; approve, decline, a note.

### 4. 🟩 `apply` makes one version and one experiment
- `app.ts` `applyApprovedProposals` (renamed for the plan): refuses unless the latest plan is approved;
  applies its changes' ops in order as one `applyWorkflowOps` (one version, the highest level), pushes
  once, appends one `workflow_changed` with `retro_id` and `plan: true`.
- `core/retro.ts` `applyProposals`: one experiment from the retrospective's experiment plan, with the
  baseline as today (`measureBaseline`, `baseline_items`) and `affects` the steps any of them changed;
  none when only experiments end or measures change.
- `state.ts` marks the plan applied; `views.ts`, `lastRetrospectiveLines` and `changesPage.ts` read a
  plan's change (its changes and its experiment's purpose) as well as the old per-proposal changes.
- Tests: `test/api/retro.test.ts` (a plan of three changes: one version, one experiment),
  `test/api/drillmaster-repository.test.ts` (one push), `test/unit/changes-page.test.ts`.

### 5. 🟩 Skills, docs, simulator
- `skills/retrospective/SKILL.md`: run, show the findings, discuss them with Owner, propose with what
  Owner agreed, show the plan, ask Owner once, apply, report.
- README steps 10 to 13 and the sequence diagram; `skills/concept/SKILL.md` on experiments.
- `test/sim/run.ts`: the retrospective gets more turns and the Owner persona discusses before
  agreeing; the scenarios' scripted retrospective lines; `assertions.ts`: one experiment per
  retrospective version.

### 6. 🟩 Finish
- `/code-review` on the round's diff, findings fixed; a clean-code pass.
- Version 0.5.0, bundle rebuilt.
- Local CI on Windows and Linux in Docker; the simulated run `capture-refine-build-deliver` with an
  LLM Owner (about $3-6) shows a discussed retrospective applied as one version.
- The plans marked built.

### 7. 🟩 Owner gates after a workflow update
- `state.ts`: a work item keeps the steps whose Owner gate Owner approved, and, on
  `work_item_updated`, those of them it is sent back through (`owner_gates_for_drillmaster`).
- `work.ts` `workflowOfWorkItem`: the item's view of its version makes those steps Drillmaster gates,
  their instruction saying why; `updates.ts` compares versions as written.
- `review.ts` `buildGatePrompt`: at such a gate, what Owner approved and the updates since.
- README "Updates" and `skills/work/SKILL.md`; tests in `test/api/updates.test.ts`.

## Verification

- 🟩 Unit and API tests for each step above (302), and `/code-review`: ten findings, all fixed.
- 🟩 Step 7: an Owner gate approved, then sent back by an update, is judged by Drillmaster with no
  question to Owner; one never approved still asks Owner (338 tests).
- 🟩 The simulated run (2026-11-24T23-50-22, $3.98): findings only; the LLM Owner chose five changes of
  seven; one plan, approved once; workflow 2.0.0 with one experiment on policy friction.
- 🟩 A copy of Keeper's data still reads (now 13.0.0: 15 versions, 8 retrospectives, 9 experiments judged): the
  changes page, the pages and the retrospective's opening, with no question left stranded.

## Estimate

About 5 hours: steps 1-2 about 2 h, step 3 about 45 min, step 4 about 1.5 h, steps 5-6 about 1 h,
plus a few dollars for the simulated run.
