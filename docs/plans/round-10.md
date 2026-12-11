# Round 10: stage a large workflow change as a dialogue; read every step's process and rules on the process page (issues #11, #12)

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟧 not built, new or
changed since the version Owner last saw; 🟩 built.

## Context

Today the workflow changes only in a retrospective: `run` gives findings, Owner and Agent discuss
them, `propose {agreed}` has Drillmaster plan everything Owner agreed in one go, and Owner approves
the plan once. A large change has to be agreed in one sitting. Owner wants to build it up over a
dialogue instead, and see what the workflow will look like before it applies (#11). Owner also
wants each step's process and the rules it checks readable in one place (#12).

Owner's direction: "viewer remains readonly, but it should show the after with changes (please
include live update as well)"; "process page should be an extension of what we have right now";
"retrospective is basically what kicks off the dialogue ending with staging in the end. I think
much of the power should be given to the agent that does the retrospective". Owner went through a
critical review of the plan point by point, and an independent reviewer checked the plan, and
Owner's answers, against the code.

## What changes for Owner

- 🟥 A retrospective opens a dialogue. As Owner and Agent agree changes, Agent stages them one by
  one. Owner can also stage a change without a retrospective.
- 🟥 The process page shows the workflow after the staged change, marked, live, while Owner
  talks; a switch shows it as it is now.
- 🟥 Every step on the process page shows its process and its rules in full.
- 🟥 Each change says whether open work items redo the steps it touched or let it go through.
- 🟥 When it's ready, Agent hands it in as "hand-in N". Drillmaster reviews it and plans the
  experiment. Owner approves with "yes to hand-in N", in any session; it then applies as one version
  with one experiment.
- 🟥 Owner drops it by saying so. `propose` is gone; a retrospective can run at any time.

## Decisions

### The dialogue
- 🟥 **A retrospective kicks off the dialogue; staging ends it.** `workflow_retrospective run` gives
  findings as today; Owner and Agent talk them through, and Agent stages what Owner agrees as they
  go. `propose` and the retrospective's `apply` go; `setup` and `run` stay.
- 🟥 **Staging can also start without a retrospective**, and is recorded so.
- 🟥 **A retrospective can run at any time.** Today `run` refuses while an approved plan is
  unapplied, because a plan belonged to its retrospective and a new one would strand it. The staged
  change belongs to the project: it survives a new retrospective, and the new findings join the
  dialogue. It records every retrospective whose findings were open while it was staged; findings
  are open from `run` until the staged change is applied or dropped, or the next `run`.
- 🟥 **Agent holds the pen.** A new tool `workflow_stage` lets Agent edit one staged change per
  project, kept between sessions: `add`, `amend`, `remove` (one change at a time; changes Agent
  doesn't touch stay exactly as they were), `show`, `hand_in`, `rebase`, `apply` and `drop`. Agent
  writes the workflow operations itself, from the operation reference in the tool's description.
- 🟥 **Drillmaster reviews at hand-in**: what it sees wrong or missing (as information), the open
  work items a change will make wait for an input, and the one experiment it plans.
- 🟥 **Approval works as an Owner gate, by hand-in number.** Each hand-in has a number, shown
  everywhere it is (`show`, the workflow page's band, the hooks). Owner's yes must name it ("yes to
  hand-in 3"); a yes that doesn't name it doesn't count. A no or a change request after the hand-in
  sends it back whether it names the number or not, as at an Owner gate. Owner's words count from the
  hand-in on, in any session on any machine. Any edit or `rebase` after the hand-in withdraws it,
  also after Owner approved; Agent hands it in again. The server refuses to apply what Owner has not
  approved.
- 🟥 **Drop needs Owner's words.** It is not a waiting question: when Agent calls `drop`, Drillmaster
  reads Owner's words since the staged change's last edit, in any session, and drops it only if Owner
  said to drop the staged change. (Owner skipped this question; this is Agent's choice, open to
  change.)
- 🟥 **One staged change, shared between machines** through the Drillmaster repository; every
  machine and its viewer see the same one. Machines import each other's events about every 5
  minutes, so another machine's viewer can lag by that much.
- 🟥 **The staged change lives apart from the version.** In the Drillmaster repository, staging
  events go to `<folder>/staged/<writer>.jsonl`, not to `workflow.json` (the version) or to
  `project/<writer>.jsonl`. Each writer has its own file, so machines don't clash with each other,
  and applying writes only `workflow.json` (and the `workflow_changed` event in `project/`), so a
  confirmed staged change doesn't clash with what is staged. The staged files stay as the record of
  the dialogue; the fold reads them with the project's events.
- 🟥 **References are checked against the version staged on.** If the workflow changed under the
  staged change (another machine applied first), `hand_in` and `apply` refuse until Agent fixes the
  references and calls `rebase`.
- 🟥 **No backwards compatibility** (Owner: "its only us right now"). Old plan events still load but
  are ignored: an old plan waits for no one and blocks nothing.

### Open work items: redo or go through
- 🟥 **Each change carries one of two answers**, settled in the dialogue:
  - **redo** (as today): open items update at their next step whose update level allows it, and go
    back through the steps this change touched that they had passed;
  - **go through**: open items take the change at their next step, whatever its update level,
    except a step marked `update: none`; they keep the steps they had passed, and only steps still
    ahead of them follow the new version.
- 🟥 **The strictest wins**, per step and on timing: a step touched by any redo change is redone; if
  any version since the item's own is redo, the item waits for a step whose level allows it, then
  takes every version at once, in one update.
- 🟥 **Edge cases**: a step a go-through change adds behind the item isn't done by it (the item
  doesn't go back); a step it changes where the item stands applies as changed from there; a step it
  removes where the item stands moves the item to the step that now follows. A missing input waits,
  as today.
- 🟥 **Experiments**: open items that took a go-through change count in its experiment, as they
  already do. Owner takes the lost transparency for the speed.

### Agent's session knows the state
- 🟥 **The hooks inform**: once a retrospective or staging is under way, the SessionStart brief and
  the UserPromptSubmit reminder say that findings are open, how many changes are staged on which
  version, and the hand-in waiting for Owner. Information only.
- 🟥 **Staging talk isn't friction**: Owner's words followed by a `workflow_stage` call belong to the
  dialogue, as words before `workflow_retrospective` do today, not to a work item.

### The process page
Owner's sandbox test changed this: the workflow page is for the overview, not for drilling down, so
it stays as it was, and the process and the after view have a page of their own.
- 🟩 **A menu at the top** names every page (workflow, process, work items, changes, complaints)
  and marks the one shown.
- 🟩 **The workflow page is the overview we had**, untouched: no steps in full, no staged change.
- 🟩 **What each stage and step does, and its policies, on the process page.** On the left, a
  sticky index of the stages, each with what it does, and their steps; it scrolls to one. On the
  right, a sheet per stage, where a thing's place says what it is: the band on top is the stage
  (its number, name and what it does), each row is a step, the row's left column is what the step
  does and its right column, a shade darker, is the policies its work must meet: its rules,
  ticked, under their policy's name. The rest is glyphs whose words show on hover, as the
  overview's symbols do: the gate, how a rule is checked, and what the step reports, the inputs it
  sets, who may skip it and when it updates. The workflow's tool captures follow the last stage.
- 🟩 **The after, marked, on the process page.** When something is staged, the page shows the
  workflow after the staged change: new and changed steps marked, moved steps marked with where they
  were, a changed instruction struck through above the new, removed rules, steps and stages struck
  through where they were (in the index too), and a changed icon lit, with what it was in its tip. A band at the top names the changes (purpose, redo or go through), the
  level, the retrospectives it spans, the hand-in and Drillmaster's review and experiment once handed
  in, and where Owner's approval stands. A switch in the band shows the workflow now.
- 🟧 **The process page follows what others have settled** (see "The process page, from research"
  below): no tool captures, the left is a short list of the stages only, and a stage's band stays
  in view while its steps scroll. The sheet per stage stays.
- 🟥 **Pushed live** (server-sent events) the moment an event is stored, falling back to the
  4-second refresh; with `?at=` the page shows the moment, unrefreshed.
- 🟥 **The rest of Drillmaster knows staged versions**: the changes page, the history views, and the
  next retrospective's "last retrospective's actions".
- 🟥 **Version 0.9.0.**

### The process page, from research
Owner, after five rounds of the page: "A smart AI would look at what other have done in situations
where one wants to present information from two levels", and "The left makes no sense, especially
tool capture, because i've never asked for that". The sheet per stage Owner liked better.

What the page must make easy to answer (Owner's words):
1. What does this stage do, and how?
2. What do the related stages do?
3. What does the step do?
4. What policies must the work live up to?
5. Is a stage easy to tell from a step?

What others have settled, and what it means here:
- 🟩 **Two levels of rows are a grouped table.** Carbon: a flat two-column list suits simple
  read-only content; nested content belongs in a table with group rows. Here: the stage is the
  group header (the band), a step is a row, "what it does" and "policies its work must meet" are
  the two columns. Built (2db1817); it stays.
- 🟧 **A group header stays in view while its rows scroll** (Kendo and Wijmo grids pin it, "so the
  reader knows which group the rows belong to"). Here: a stage's band is pinned under the page
  header until its last step has scrolled past. Answers 1 and 5 anywhere on the page.
- 🟧 **A side list of contents lists the page's sections, says what it is, and marks the one in
  view** (Nielsen Norman Group: many readers miss a sticky contents list unless it does; the US Web
  Design System: it helps from three sections and three screens up). Here: the left is headed
  "Stages" and lists only the stages, each with its number, name and what it does; the stage in
  view is marked; a click scrolls to it. No steps in it: they are in the sheets. Answers 2.
- 🟧 **A page shows what was asked for.** Tool captures leave the process page (the band, the list
  and the section). The data stays in the API; nothing else shows it for now.
- 🟧 **Group by distance first, boxes second** (Nielsen Norman Group and Thoughtbot on Gestalt
  grouping: proximity outweighs other cues, enclosures stay subtle, the same gap everywhere
  flattens the levels). Here: one box per stage and none per step; rows are set apart by a
  hairline; the gap between two stages is at least three times the gap between two rows.
- 🟩 **A process reads top to bottom, numbered** (GOV.UK's step by step pattern, eight rounds of
  testing). Here: stages 1, 2, 3 down the page, steps 1.1, 1.2 inside them. Built.
- 🟧 **With a change staged**, the "Stages" list marks a new or changed stage and strikes a removed
  one; the steps' marks stay in the sheets only.

Sources: carbondesignsystem.com/components/structured-list/usage; nngroup.com/articles/table-of-contents;
nngroup.com/articles/in-page-links-content-navigation; designsystem.digital.gov/components/in-page-navigation;
telerik.com (Kendo grid, sticky group headers); developer.mescius.com (Wijmo, sticky group headers);
nngroup.com/articles/gestalt-proximity; thoughtbot.com/blog/form-and-space;
design-system.service.gov.uk/patterns/step-by-step-navigation.

## Build steps

🟥 Each step ends in one commit, with `npm run typecheck` and `npm test` green in `server/`, and
`npm run test:viewer` green from step 2a on.

### 0. 🟩 Plan
- 🟩 `docs/plans/round-10.md`, row in `docs/plans/README.md`.

### 1. 🟩 The staged change
- 🟩 `server/src/core/events.ts`. Every staging event records `base`, the staging event it was made
  on.
  - `change_staged {edit: 'add' | 'amend' | 'remove', n?, change?, purpose?, ops?, open_items?}`
    (`open_items: 'redo' | 'go_through'`);
  - `stage_rebased {version}`;
  - `stage_handed_in {hand_in, review, experiment, experiment_problem?}` (`hand_in`: its number);
  - `stage_decided {hand_in, approved, by, via, quote}`;
  - `stage_dropped {quote}`;
  - `workflow_changed` gains `go_through` (the step guids that go through) and `staged {hand_in,
    retro_ids}`.
- 🟩 `server/src/core/state.ts`: `ProjectState.staged` (changes, base workflow version, retro ids
  spanned, latest hand-in and its decision); the fold ignores, and lists for `show`, any staging
  event (edit, hand-in, decision) whose `base` is no longer the latest; `ProjectState.versions` keeps
  each version's go-through steps.
- 🟩 `server/src/core/stage.ts`: the edits, checked in order against the base version. After each
  edit, every change is re-applied and the stages, steps and rules each later change touches (by
  guid) are compared with before the edit; if any differ, the edit is refused, naming the changes
  whose references to fix. New guids come from the change's original `add` event and the operation's
  position (`applyWorkflowOps`' `makeGuid`), so the after view, `go_through` and `apply` agree.
- 🟩 Tests: `test/unit/stage.test.ts`, `test/unit/state.test.ts`. Nothing reads the new state yet,
  so existing tests stay as they are.

### 2a. 🟩 The `workflow_stage` tool, approval and drop; `propose` goes
- 🟩 `server/src/app.ts`: the tool and its actions, its description with the operation reference
  (moved from `WORKFLOW_OP_REFERENCE` in `retro.ts`); `hand_in` runs Drillmaster's review
  (`buildStageReviewPrompt`, `readStageReviewAnswer`, with the checks `readPlanAnswer` made: an
  experiment whose measure could never show an improvement is dropped, saying why; a change that only
  ends experiments or changes measures opens none); `apply` reuses `applyPlan` and
  `pushWorkflowFirst`, titled by the retrospectives it spans or "outside a retrospective";
  `workflow_retrospective` loses `propose` and `apply` (its action enum says so), and `run` loses the
  refusal for an approved plan. Old plan events are ignored here, with `propose`'s removal.
- 🟩 `server/src/core/questions.ts`, `review.ts`, `ownerWords.ts`: the `staged_change` question,
  keyed by hand-in number, decided as an Owner gate with a yes that names the number; a `hand_in`
  words window from the hand-in, in any session; drop reads words since the last edit. The test
  reviewer answers the new review kinds.
- 🟩 Tests: `test/api/stage.test.ts` (run, stage over several edits, amend, hand in, "yes to
  hand-in 1" approves and a bare "yes" doesn't, apply as one version and one experiment; a no sends
  it back; an edit after hand-in withdraws it; an imported `workflow_changed` makes apply refuse until
  rebase; a stale imported edit is ignored; staging outside a retrospective; drop needs Owner's words;
  a retrospective runs while something is staged). Every `propose` caller moves over:
  `test/api/{retro,conditions,drillmaster-repository,phases,updates,owner-chat}.test.ts`,
  `test/unit/{questions,owner-words}.test.ts`; the sim harness (`test/sim/run.ts`,
  `scenarios/phases-update.json`).

### 2b. 🟩 The rest of Drillmaster knows the staged change
- 🟩 `ownerInputs.ts`, `ownerWords.ts`: `workflow_stage` belongs to the dialogue (not friction).
- 🟩 `hooks.ts`, `render.ts`: the brief and the reminder say the retrospective and staging state and
  the hand-in waiting; the old "plan waits for Owner" lines go.
- 🟩 `retro.ts`: the retrospective prompt's "last retrospective's actions" reads applied staged
  changes by the retrospectives they span, and no longer says Drillmaster plans afterwards.
- 🟩 `repositoryLayout.ts`: `stagedFile(folder, writer)` = `<folder>/staged/<writer>.jsonl`;
  `filesOfWriter` puts staging events there, apart from the project's events, and the import reads
  them back; staging events are publish moments. Tests: `test/unit/stores.test.ts` or
  `test/api/drillmaster-repository.test.ts` (staging events land in `staged/`, applying changes only
  `workflow.json` and `project/`, and two writers' staged files import together).
- 🟩 `changesPage.ts`, `views.ts`: staged versions with their changes, purposes and redo / go
  through.
- 🟩 Tests: `test/unit/{owner-inputs,hooks,changes-page}.test.ts`.

### 3. 🟩 Go through
- 🟩 `server/src/core/updates.ts`: `updateOnReaching` reads the go-through steps of every version since
  the item's own, with the rules above (strictest per step and on timing, `update: none`, a step added
  behind, changed or removed where the item stands). What a change touches is found by applying the
  changes in order and comparing before and after each (`stepUnchanged`, so a changed rule touches
  every step that cites its policy). Until this step, go-through versions behave as redo.
- 🟩 Tests: `test/unit/updates.test.ts`, `test/api/updates.test.ts`, one per rule.

### 4. 🟩 The workflow page's data
- 🟩 `server/src/core/workflowPage.ts`: each stage's purpose; each step's process and rules in full;
  `tool_captures`; when something is staged, `staged` (the band) and `after`, marked by
  `workflowEdits` (new, changed with the old values, moved, removed).
- 🟩 Tests: `test/unit/workflow-page.test.ts`, `test/api/viewer-api.test.ts`.

### 5. 🟩 Pushed live
- 🟩 `server/src/daemon/http.ts`: `GET /api/projects/:id/stream` (server-sent events). Drillmaster
  tells it from `appendEvent` and from the repository import; stopping the server ends open streams.
- 🟩 `server/viewer/src/api.ts`: `usePolled` reloads on a pushed event, and falls back to the timer.
- 🟩 Tests: `test/api/viewer-api.test.ts` (a stored event reaches the stream; stop ends it).

### 6. 🟩 The workflow page in the viewer
- 🟩 `server/viewer/src/types.ts`; `views/workflow/StepProcess.tsx`, `StagedBand.tsx`;
  `StageWalk.tsx` shows them and opens a step from its stop; marks in `ui/workflow/marks.tsx`;
  removed steps listed; "open every step" and now/after switches.
- 🟩 Tests: `test/viewer/viewer.spec.ts` (a step opens to its process and rules; a staged change
  shows marked; an edit staged while the page is open shows without reloading, waited for, not
  slept for; the switch shows now), a fixture with a staged change; `test/viewer/screens.spec.ts`,
  `test/viewer/blind-read.md` (a staged screen and its truth). `docs/design/workflow.html` is the
  mock Owner accepted and stays as it is: Owner sees the after view in the sandbox first.

### 6b. 🟩 The process page, after Owner's sandbox test
- 🟩 `server/viewer/src/views/WorkflowPage.tsx` and `views/workflow/StageWalk.tsx` back to `main`'s
  (only the live stream stays).
- 🟩 `router.ts`, `App.tsx`: the `process` page; `views/ProjectNav.tsx`, `ui/Shell.tsx`: the menu,
  every page named and the shown one marked.
- 🟩 `views/ProcessPage.tsx`: the index, the route of stages and steps, the band (the review folded)
  and the now/after switch; `views/workflow/StepProcess.tsx`: a step's stop, what it does, its
  policies and its icons.
- 🟩 The tools, the hooks, the skills and the README point Owner to the process page.
- 🟩 Tests: `test/viewer/viewer.spec.ts` (the menu; the process page and its index; a staged change
  on it, live, and the switch; the overview shows no staged change), `screens.spec.ts` and
  `blind-read.md` (three process screens).

### 6c. 🟧 The process page, from research
- 🟧 `views/ProcessPage.tsx`: the left becomes the "Stages" list (stages only, the one in view
  marked with `aria-current`, found from the scroll position); tool captures leave the list and
  the body.
- 🟧 `views/workflow/StepProcess.tsx`: the stage's band pinned under the page header (an opaque
  ground, the sheet no longer clips it); `ToolCaptures` and its styles removed; a step's anchor
  clears the pinned band.
- 🟧 `README.md` (the Process bullet), `test/viewer/blind-read.md` and this plan's "The process
  page" say the page as built.
- 🟧 Tests: `test/viewer/viewer.spec.ts`: the "Stages" list holds the stages with what each does
  and no steps; the stage in view is marked after scrolling; a stage's band is in the viewport
  while its last step is; the page shows no tool captures; a staged change marks a changed stage
  in the list. `screens.spec.ts` scrolls to a step itself, not through the list.
- 🟧 `npm run bundle`.

### 7. 🟩 Docs, version, bundle
- 🟩 `skills/retrospective/SKILL.md` rewritten (run, talk, stage, hand in, "yes to hand-in N",
  apply; staging outside a retrospective; the process page; the operation reference);
  `skills/concept/SKILL.md`, `skills/work/SKILL.md`.
- 🟩 `README.md`: the dialogue, `workflow_stage`, redo / go through, the process page, the stream.
- 🟩 0.9.0 in `.claude-plugin/{marketplace,plugin}.json`, `server/package.json`,
  `server/package-lock.json`, `server/src/version.ts`.
- 🟩 `npm run bundle`, and `test/mcp/marketplace-install.test.ts` lists `workflow_stage` (it runs
  the committed bundle, so it changes with it).

## Verification

- 🟩 `npm run typecheck`, `npm test` and `npm run test:viewer` in `server/` green; name any flaky test (none seen).
- 🟩 `/code-review` on the diff; real findings fixed (six, in d8ed48a).
- 🟩 PR #24 against `main` with `Closes #11` and `Closes #12`.
- 🟩 Agent's own sandbox run first: a few turns of staging, a hand-in, "yes to hand-in N" in chat,
  apply, with the workflow page open and updating live; what it finds is fixed on the PR. Run through
  the plugin's MCP server and hooks with the real reviewer; staged outside a retrospective, as the
  sandbox has no work items for one to read. It found nothing more to fix.
- 🟧 The process page against Owner's five questions, on Owner's sandbox at the pane's width and at
  1440: each answered without scrolling back; screenshots looked at before Owner is told.
- 🟥 Then Owner's sandbox test, from the test guide at the end.
