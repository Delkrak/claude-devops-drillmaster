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

### Staging needs Owner's yes
Owner, in the sandbox: "if only saying staging a change leads to suposed changes to the workflow,
then i'm getting scared"; "i haven't said anything about drillmaster, only that a change should be
staged"; "maybe we need a similar approval workflow as with approving applying a new stage";
"do you want to change <x>? <then owner answers>". "Stage" also means `git add`.
- 🟩 **A change is staged only on Owner's own words.** `workflow_stage` add, amend and remove are
  refused unless Drillmaster finds Owner asking for, or saying yes to, that change to the
  workflow, in Owner's own words since the workflow last changed (or the staged change was last
  dropped). Agent's lines never count. Drillmaster reads the words next to the change, as it reads
  a hand-in's approval; Owner does not say it twice: a yes given before Agent calls the tool counts.
- 🟩 **A refusal gives Agent the question.** "Not staged. Ask Owner: Do you want to change the
  workflow: <change>?" Agent asks, Owner answers, Agent stages it again, and Drillmaster reads the
  answer. A no is said back as a no.
- 🟩 **Words about files and commits are not about the workflow.** Drillmaster's reading, the tool's
  description and the skills say so: "stage my changes" stages nothing in Drillmaster.
- 🟩 **Nothing else moves.** A hand-in still needs Owner's yes naming it; apply still needs that
  approval; drop still needs Owner's words. Rebase needs no new yes: it changes no change's intent.
- 🟩 **Every staged edit records Owner's words** (the event's `owner_words` and `quote`).
- 🟩 Build: `core/questions.ts` (the `staged_edit` question and its key), `core/state.ts` (where
  the words start counting), `core/ownerWords.ts`, `core/review.ts` (the reading), `app.ts`
  (`editStaged`, the tool's description), `core/events.ts`, the skills, `scripts/sandbox.mjs` (the
  seed says it first), tests (`test/api/stage.test.ts`: staged on a yes, refused without one,
  refused on words about git, a no said back, Agent's own line doesn't count; the helpers).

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
- 🟩 **The process page is rebuilt for wordy content** (see "The process page, from research and
  review" below): one column, the stages listed at the top, each stage an outline of its steps,
  and a step opened to read what it does and its policies in full. The sheet with two columns, the
  left list and the tool captures go.
- 🟥 **Pushed live** (server-sent events) the moment an event is stored, falling back to the
  4-second refresh; with `?at=` the page shows the moment, unrefreshed.
- 🟥 **The rest of Drillmaster knows staged versions**: the changes page, the history views, and the
  next retrospective's "last retrospective's actions".
- 🟥 **Version 0.9.0.**

### The process page, from research and review
Owner, after five rounds of the page: "A smart AI would look at what other have done in situations
where one wants to present information from two levels"; "The left makes no sense, especially tool
capture, because i've never asked for that"; and, of the sheet with two columns: "you have given it
5 word policies and 5 word descriptions. complience are usually quite wordy, so it needs to be
rendered as markdown text blocks. And this UI would absolutely be destroyed by this".

An independent reviewer then used the live page in Owner's sandbox (scrolled it, clicked the list,
read the tips, switched now and after, 800 and 1440 wide) and put a 5-sentence instruction with a
list and 6 rules of 4 sentences each into it. Measured: one step row 1051px tall at 1440 and
2391px at 800; a rule about 20 characters a line at 800; up to 1900px of empty column beside the
rules; the step's name scrolled away from its own rules. Owner was right.

What the page must make easy to answer (Owner's words), with text of that length:
1. What does this stage do, and how?
2. What do the related stages do?
3. What does the step do?
4. What policies must the work live up to?
5. Is a stage easy to tell from a step?

Decisions, each with where it comes from:
- 🟧 **The content is wordy markdown, and the page is judged on it.** A step's instruction and a
  rule render as markdown (paragraphs, lists, code, emphasis; never raw HTML; a heading inside
  them is set at label size, below the step's name). The sandbox seed and the viewer tests' demo
  workflow get instructions of 3 to 6 sentences with a list, and 4 to 8 rules of 2 to 5 sentences
  on a step. Every screenshot is looked at with that text, at 800 and at 1440.
- 🟧 **One column, stacked, never side by side.** Control catalogues (NIST SP 800-53) set each
  control as a block: identifier and title, then the statement, then its labelled parts, one under
  the other. DESIGN.md already says one centred column of at most 900px. The two columns and the
  1180px layout go.
- 🟧 **"Stages" at the top, not a left column.** A numbered list of the stages, each with its name
  and what it does; a click goes to the stage. It is the page's contents (Nielsen Norman Group: a
  contents list names what it is and lists the page's sections). No steps in it, no tool captures
  anywhere on the page. Answers 2.
- 🟧 **A stage is its band and an outline of its steps.** The band: number, name, what it does.
  Under it one closed entry per step, which says what the step is about and which policies apply
  without opening it (Owner: "i would like to know the captions so i know what it is about and
  what policies must apply"): first line, the gate's symbol, "2.2", the name and its icons;
  second line, the caption, the first sentence of what it does; third line, each policy that
  applies by name with its number of rules ("tests, 6 rules; review, 2 rules"), or "no policy" in
  words. The outline is the stage's "how", and a stage stays about a screen tall however long its
  steps are (GOV.UK step by step: numbered, top to bottom). Answers 1, 4 at a glance, and 5.
- 🟧 **A step opens under its line, one level at a time** (DESIGN.md; Nielsen Norman Group on
  accordions: right when the reader needs a few sections of many). Opened, two labelled blocks,
  one under the other: "What it does", the instruction in full; "Policies its work must meet",
  its rules in full under their policy's name. All rules show at once; no second level to open. A
  stage has "open all steps". A link to a step opens it. Answers 3 and 4.
- 🟧 **Rules are numbered like clauses, not ticked.** "tests 1", "tests 2" hang in the margin left
  of the rule's text, so a rule can be pointed at. A rule's first sentence is its caption, set
  heavier than the rest, so the rules of an opened step can be skimmed before they are read. A
  tick already means "Drillmaster passed" in the overview's key. How a rule is checked is one dim
  line under it, not a tip (Nielsen Norman Group: a tip is not for what the reader needs).
- 🟧 **A line of text is at most about 65 characters** (Baymard: 50 to 75; DESIGN.md: about 60).
- 🟧 **While an open step is read, one line stays in view**: "2 build > 2.2 run the tests", under
  the page header. Not the whole band.
- 🟧 **The page has a key** for the symbols and icons it draws (DESIGN.md: every symbol has an
  entry in the key; Nielsen Norman Group: an icon needs a label that shows without hovering): the
  gates as the overview draws them, the approval diamond the same as there, and the four step
  icons (reports, sets an input, may be skipped, takes a newer workflow).
- 🟧 **The staged change's band is one line**, unlike a stage: what is staged and the level, where
  Owner's approval stands, the switch "now | after". The list of changes, Drillmaster's review and
  the experiment open from it. The line "Workflow 3.0.0, after the staged change" goes.
- 🟧 **Marks of a staged change sit on the closed line** (new, changed, moved from 2.3: "changed"
  and "moved" are two marks). A removed step keeps its place, struck, as "was 2.2", so no number
  shows twice. What a text was shows only in the opened step, after the new text. The "Stages"
  list marks a new or changed stage and strikes a removed one.
- 🟧 **Sand only for Owner.** The hover in a list is bone, not sand; the band's "doesn't apply" and
  "the workflow moved" are bone (DESIGN.md's Meaning-Only Colour Rule).
- 🟧 **No empty half screen at the end of the page.**

Not taken from the reviewer: nothing; where it and the earlier research differed (pinning the whole
band), its measurement decided.

Owner decided: steps are closed by default, with their caption and the policies that apply showing.

Later, not in this round: a caption of its own for a step and for a rule in the workflow (today the
first sentence stands in for it), so the caption does not depend on how the text happens to start.

Sources: pages.nist.gov/OSCAL (SP 800-53 catalogue example); nngroup.com/articles/table-of-contents;
nngroup.com/articles/accordions-on-desktop; nngroup.com/articles/icon-usability;
nngroup.com/articles/tooltip-guidelines; baymard.com/blog/line-length-readability;
design-system.service.gov.uk/patterns/step-by-step-navigation; carbondesignsystem.com (structured
list); nngroup.com/articles/gestalt-proximity.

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

### 6c. 🟩 The process page, from research and review
- 🟩 Wordy content first: `server/scripts/sandbox-seed.json` and the viewer tests' demo workflow
  (`test/viewer/global-setup.ts`) have long markdown instructions and rules; the seed test still
  applies it.
- 🟩 The rest of this step is specified for another agent in `docs/plans/process-page-spec.md`
  (Owner: the UI goes to Google Antigravity; Agent here keeps to what is not UI).
- 🟩 `viewer/src/ui/Markdown.tsx`: markdown to React, no raw HTML, headings at label size; a unit
  test for lists, code, emphasis, a heading and an HTML tag shown as text.
- 🟩 `views/ProcessPage.tsx`: one 900px column; the "Stages" list at the top; the key; no left
  column, no tool captures, no padding of half a screen.
- 🟩 `views/workflow/StepProcess.tsx`: the band, the outline of closed steps (symbol, number, name,
  icons; the caption; the policies that apply with their rule counts), the opened step (two blocks, clause numbers, "checked
  by" under a rule), "open all steps", the line that stays in view; `ToolCaptures` removed.
- 🟩 `views/workflow/StagedBand.tsx`: one line with a disclosure; "now | after"; no sand but for
  what waits on Owner.
- 🟩 `router.ts`: a step in the address opens it.
- 🟩 `DESIGN.md`: the process page's parts (stages list, outline line, opened step, clause
  numbers, the four step icons in the key).
- 🟩 `README.md` (the Process bullet), `test/viewer/blind-read.md` and "The process page" above
  say the page as built.
- 🟩 Tests, `test/viewer/viewer.spec.ts`: the "Stages" list holds the stages with what each does
  and no steps; a closed step shows its caption and the policies that apply with their rule counts; a step opens to both blocks,
  markdown rendered, rules numbered; "open all steps"; the line in view names the open step; no
  tool captures; the key; a staged change marks the closed line, a removed step shows no live
  number, the old text only when opened; no element is sand but an approval. `screens.spec.ts`
  takes the page closed, a step open, and staged, at 800 and 1440.
- 🟩 `npm run bundle`.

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
- 🟧 The process page against Owner's five questions with the wordy content, on Owner's sandbox at
  800 and at 1440: Agent looks at the screenshots, then the independent reviewer uses the live page
  again and its findings are fixed, before Owner is told.
- 🟥 Then Owner's sandbox test, from the test guide at the end.
