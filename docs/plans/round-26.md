# Round 26: changing the workflow is its own flow, apart from the retrospective (issue #64)

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟧 not built, new or
changed since the version Owner last saw; 🟩 built.

## What changes for you

- **Three commands instead of one.**
  - `/drillmaster:retrospective` looks at what happened since the last retrospective, then gives
    you its findings and proposals and talks them through. It changes nothing.
  - `/drillmaster:stage-workflow-change` stages changes to the workflow, one by one, as you ask
    for them. It applies nothing.
  - `/drillmaster:commit-workflow-changes` hands the staged changes in, lists every change with
    Drillmaster's review and the planned experiment, and asks for your approval with a question
    (options such as "Approve workflow 0.4.0" or "Send it back"). Your yes applies them as one new
    workflow version with one experiment; a send-back returns you to staging.
- **Change the workflow whenever you like.** Staging needs no retrospective. Start it from a
  proposal you liked, or from your own idea, e.g. `/drillmaster:stage-workflow-change I don't like
  x in step 1.1`. Stage over as many sessions as you like before you commit.
- **The retrospective offers the next step.** At the end it asks "Shall I open staging?". Saying
  yes to that opens staging and agrees to no change.
- **Staging works as today.** Agent asks you about each change before it is staged. What of this
  to drop is a later issue.
- **You approve a workflow version, not a hand-in number.** Wherever Drillmaster asks for your
  sign-off it names the version the changes make: "Approve workflow 0.4.0", not "yes to hand-in
  3". Naming the hand-in number still counts.
- **These are not git.** "Stage" and "commit" here are about the Drillmaster workflow only; the
  skills say so, as the staging skill does today.
- **No link between the two.** A change no longer records which retrospective it came from. The
  viewer's "From retro_x" and "outside a retrospective" labels go. A retrospective run while a
  change is staged leaves the staged change alone.
- **The next retrospective opens with what changed since the last one:** the workflow versions
  applied since then and how their experiments are doing, plus anything staged but not applied.
- **The Claude Code session-start message** no longer says "the findings of retro_x are open".
- **Docs:** README, PRODUCT.md, the setup skill and the concept skill describe the two flows. The
  concept keeps its four parts and gets a separate "Changing the workflow" section.
- **Upgrade:** this is 0.23.0, so run `/drillmaster:upgrade` on each machine, as with every
  release. Old projects and their history keep working.

## Context

Owner finds the retrospective rigid. This round is the first part of simplifying it: split
changing the workflow out of it. Owner: "Retrospective is going to be used to analyze what has
happened since last and propose changes" and "I want changes to the pipeline to be its own
independent flow." In refinement, on how a change records where it came from: "i want it
completely seperate from retrospective".

Today the two are one flow:

- 🟥 `skills/retrospective/SKILL.md` runs both: `workflow_retrospective({})`, the dialogue, staging
  with `workflow_stage` (add, patch, remove, rebase), the hand-in, Owner's approval by hand-in
  number, apply, report. Its description triggers on "to improve the workflow, or to change the
  workflow" too.
- 🟥 The `workflow_retrospective` description (server/src/app.ts:404-408) says a retrospective
  "opens the dialogue in which Owner and Agent agree what to change" and tells Agent to stage what
  Owner agrees. `runRetrospective` (app.ts:1767-1796) returns a `note` that says the same.
- 🟥 The `workflow_stage` description (app.ts:410-420) says staging happens "usually after a
  retrospective's findings, but at any time".
- 🟥 The link between the two is implicit, in the fold: `retrospective_ran` sets
  `state.openRetroId` (state.ts:320) and adds its id to an open staged change's `retro_ids`
  (state.ts:321); the first edit of a new staged change takes `retro_ids` from `openRetroId`
  (state.ts:631). Applying or dropping clears `openRetroId` (state.ts:308, 677). `retro_ids` is not
  on `change_staged`; `applyStaged` writes it into `workflow_changed.staged` (app.ts:2035,
  events.ts:38).
- 🟥 `retro_ids` feeds: the stage review prompt (Drillmaster sees those retrospectives' findings,
  retro.ts:695), the next retrospective's opening ("how the last retrospective's actions did",
  retro.ts:537-551), the project view's retrospectives (views.ts:52, RetrospectivesView), the
  changes page (changesPage.ts:37, 106; ChangesPage.tsx:175), the process page's staged band
  (workflowPage.ts:95, 287; StagedBand.tsx:259), `workflow_stage show` (app.ts:1854), the
  SessionStart line (hooks.ts:271-290) and the applied version's commit title (`stagedTitle`,
  retro.ts:492).
- 🟥 The retrospective prompt tells Drillmaster to write "what to improve" as workflow changes
  Owner can agree to, and that Agent stages them (retro.ts:631-635). The event's `proposals` field
  (events.ts:77) is the pre-round-7 format, always `[]` now (app.ts:1790), still shown for old
  retrospectives (views.ts:59, RetrospectivesView.tsx:265, 310, 407).
- 🟥 Owner's chat lines before `workflow_setup`, `workflow_retrospective` or `workflow_stage` count
  as the dialogue about the workflow, not friction on a work item (ownerInputs.ts:35-56). That
  stays.
- 🟥 Words elsewhere say the workflow changes at a retrospective: app.ts:1039 ("It changes only at
  a workflow retrospective"), skills/setup/SKILL.md:56, 65 and its key-pattern line, README.md
  (lifecycle steps 10-15 at 211-232, sequence diagram near 280, skills table 312, measures and
  key pattern near 382-400, log capture near 461), PRODUCT.md, skills/concept (the four parts at
  55-61, section 4 at 204-235, both diagrams).
- 🟥 The sim harness (server/test/sim/run.ts:198, 232-241) has the Owner persona stage, hand in
  and approve inside the retrospective skill, and its assertions (sim/assertions.ts:179-192)
  check friction fell after it.

## Decisions

- 🟥 **D1. The retrospective ends at its proposals.** `workflow_retrospective` returns Drillmaster's
  findings, whose `improve` entries are its proposals, and says how to start the change flow. It
  stages nothing, applies nothing, and does not change the staged change (its opening may say what
  is staged and not applied yet, by time, D3). The skill shows the findings, talks them through
  with Owner, and ends by offering staging (Owner, Q1), worded so that it names no change and does
  not say "change the workflow": "Shall I open staging?". A yes loads
  `/drillmaster:stage-workflow-change` in the same session.
  - That yes stages nothing. The staging check (questions.ts:94) reads Owner's words since the last
    staged edit, workflow change or drop, so it sees the retrospective's dialogue too: a yes Owner
    gave there to one specific change still counts for that change, as today. Both skills say so,
    and say that every other change is asked on its own. The sandbox guide checks it.
- 🟥 **D2. The change flow is two skills of its own** (Owner: "I want staging phase, where I'm
  staging new changes. And an approval command", named by Owner):
  - `skills/stage-workflow-change/SKILL.md`, run as `/drillmaster:stage-workflow-change`. It starts
    from what Owner wants, a proposal Owner read in a retrospective or Owner's own idea, at any
    time, and stages, shapes and shows the staged change: today's steps 4 and 5 of the
    retrospective skill (add, patch, remove, show, rebase), plus "Dropping it". It never calls
    `hand_in` or `apply`: when Owner is happy with it, or says "hand it in" or "commit it", it loads
    `/drillmaster:commit-workflow-changes` instead.
  - `skills/commit-workflow-changes/SKILL.md`, run as `/drillmaster:commit-workflow-changes`.
    Owner chose (option A): it hands the staged change in, lists every change, Drillmaster's
    review and the planned experiment, and asks Owner with Agent's own AskUserQuestion, nothing
    filled in: "Approve workflow x.y.z (hand-in N)" first (the version the hand-in makes, D9), then "Send it
    back" (with a note). Typing the command is not the approval: the answer to that question is,
    and it names what is approved (hooks.ts:200-204 record the answer as Owner's; pre-filled
    answers are Agent's, hooks.ts:192-196). Its order:
    1. `workflow_stage show` first. Nothing staged: say so and stop. The workflow moved under it
       (`workflow_moved`): say so, and send Owner to staging to rebase.
    2. The hand-in is approved (e.g. a session ended before apply): `apply`, without asking again.
    3. A hand-in waits undecided: ask about that same hand-in N again, with the review and
       experiment `show` returns for it; no new hand-in.
    4. No hand-in, or it was sent back or withdrawn: `workflow_stage hand_in`, then list and ask.
    5. After Owner answers: `workflow_stage show`, which records the decision (only `show` and
       `apply` read it, app.ts:1812-1826). Approved: `apply` and report, as today's steps 8 and 9.
       Sent back: say what Owner asked for, and that it goes back to
       `/drillmaster:stage-workflow-change`.
  - The server also refuses `hand_in` while the current hand-in is approved and not applied
    ("Owner approved workflow x.y.z (hand-in N): apply it, as /drillmaster:commit-workflow-changes does"), checked
    before the reviewer is called (app.ts:1983), so an approval is never thrown away by a new hand-in
    (handInStaged, app.ts:1975, has no such guard today).
  - The ceremony is moved, not rewritten, and Owner signs off on every hand-in (Q2), naming its
    workflow version (D9).
    `workflow_stage` already has every action both skills need; what changes on the server for the
    split into two is the hand-in guard above and the notes that tell Agent what to do next
    (build step 3).
- 🟥 **D3. Completely separate: no link in the data** (Owner, on how a change names its origin).
  A staged change records no retrospective, and a retrospective records no change.
  - `openRetroId` goes from the state, and `retrospective_ran` no longer touches `state.staged`.
  - `StagedState.retro_ids` goes (with its comment, state.ts:138, and `openRetroId`'s, 181). New
    `workflow_changed` events still carry `staged.retro_ids: []`, required in events.ts:38 and read
    by nothing: an older machine imports other machines' events whatever the pin says
    (`importFromRepository`, app.ts:911-933), and its retro.ts:541 and views.ts:52 call
    `staged?.retro_ids.includes` and would throw without it. A comment says why, and a test checks
    it.
  - The stage review prompt (retro.ts:686-725) no longer includes retrospective findings: it
    reviews the staged changes on their own, with the measures, experiments and open work items as
    today.
  - The next retrospective's opening is by time, not by link: "the workflow versions applied since
    the last retrospective, and how their experiments do" (retro.ts:537-551), with "no workflow
    version since the last retrospective" when there is none, and a staged change that is open
    then as "staged, not applied yet". This keeps what Owner said a retrospective is: what has
    happened since the last one. The prompt's opening instruction (retro.ts:630), the answer
    format's `opening` (retro.ts:677) and the retrospective skill's step 2 say the same instead of
    "the last retrospective's actions".
  - "By time" is one rule everywhere: the log's order as folded (the store sorts events by `at`,
    stores.ts:7, as every fold sees them). A version belongs to the latest retrospective before
    it; versions before the first retrospective belong to none.
  - Versions without a `staged` block (the old flow's, which carry `retro_id` /
    `proposal` / `plan`, events.ts:32-36) are no longer excluded by the link, so the code that
    reads them must not assume `staged`: retro.ts:543-544 and views.ts:53 read `version.staged!`
    today and would throw or return `undefined`. The opening shows such a version by its `reason`.
    The project view's retrospectives leave out a version that carries `retro_id`, since its own
    retrospective already shows it in its old proposals list (views.ts:59), and the view type
    (viewer types.ts:328-333) makes `hand_in` and `changes` optional.
  - `stagedTitle` becomes the change, or "N changes", without "staged in" or "outside a
    retrospective".
  - The viewer shows no origin: the staged band's "From retro_x." / "Staged outside a
    retrospective." line goes, and so does the changes page's "retro_x" / "outside a
    retrospective" suffix, old versions included (their stored data stays as it is). The project view's
    retrospectives list the workflow versions applied between each retrospective and the next by
    time, instead of by `retro_ids`.
  - `workflow_stage show` drops `retrospectives`.
  - Old logs: a staged change in progress at the upgrade simply loses its link, which nothing
    reads any more. Applied versions keep their stored `retro_ids`, unread. Writes from machines on
    different versions are held apart by the pin (pins.ts:29-34): 0.23.0 needs
    `/drillmaster:upgrade`, as every release does; imports are not, hence the `retro_ids: []`
    above.
- 🟥 **D4. The tool keeps its name, `workflow_stage`.** Renaming it would touch recorded events,
  the owner-input routing, old-plugin notices and tests, for no gain here. Its description drops
  "usually after a retrospective's findings" and names `/drillmaster:stage-workflow-change` and `/drillmaster:commit-workflow-changes`.
- 🟥 **D5. Proposals stay the `improve` entries, in the stored findings and the tool result as they
  are.** The retrospective's tool description, note and skill call them proposals; the prompt
  (retro.ts:631-635) says they are proposals for changing the workflow that Owner may take up in
  the change flow, and drops "Agent stages each change Owner agrees; you review the staged change".
  No new `proposals` key, so nothing collides with the old-format `proposals`, and
  retro.test.ts:110 keeps asserting there is none. An entry about a `tool` stays feedback on
  Drillmaster itself, as today. A separate proposals list is for the lighter-retrospective issue,
  which rewrites the prompt anyway.
- 🟥 **D6. The SessionStart line** (hooks.ts:271-290): the "findings of retro_x are open: stage..."
  line goes (no state to keep, no scan, nothing to nag). The staged change's line stays, without
  "staged in retro_x" / "staged outside a retrospective".
- 🟥 **D7. "A retrospective is due"** (app.ts:1472-1473; skills/work step 2) still suggests
  `/drillmaster:retrospective`: that is about analysis, and is unchanged.
- 🟥 **D8. The concept keeps its four parts; changing the workflow is a section of its own**
  (Owner, Q3), "Changing the workflow", after the four parts: the staged change, its hand-in,
  Owner's sign-off, one version, one experiment, with "Workflow experiment" moved under it.
  "4. Workflow retrospective" ends at its findings and proposals. Both diagrams show the
  retrospective's proposals going to Owner, and the change flow apart from the four parts,
  starting from Owner (from a proposal or Owner's own idea) and changing the workflow.

- 🟥 **D9. Owner approves a hand-in by naming the workflow version it makes** (Owner: it should
  say "approve workflow x.y.z" instead of "hand in x" when it asks for confirmation).
  - `stage_handed_in` gets `version` (optional in `StageHandedIn`, events.ts:184-191, and in
    `HandIn`, state.ts:120-131; the fold copies it explicitly, state.ts:666-674): the version the staged change makes on its base
    (`applyStagedChanges`, as `stagedView` computes `after_version`, app.ts:1840-1848), stored at
    hand-in (`handInStaged` already computes it, app.ts:1980). It cannot change while the hand-in
    stands: every edit and rebase withdraws the hand-in (state.ts:647, 663-664). Old hand-ins
    without it compute it the same way when read; where that throws (`InvalidChange`), the
    question and the band name only the hand-in number. The stored version means something only
    while `staged_on` is the current workflow version: when the workflow moved, `apply` refuses
    (app.ts:2021) and the commit skill sends Owner to rebase, which makes a new hand-in.
  - The hand-in question (`stagedChangeQuestion`, questions.ts:176-187) asks "Does Owner approve
    workflow x.y.z (hand-in N)?", and its header is "Workflow x.y.z". The judge's prompt
    (review.ts:166-168): a hand-in is approved only when Owner names the workflow version it makes
    ("approve workflow 0.4.0") or its number ("yes to hand-in 3"), which still counts, so the
    sandbox seed ("Sandbox seed: yes to hand-in 1", README.md:651) and old habits keep working.
    Owner's words count only from the hand-in on (questions.ts:420), so a version an earlier,
    sent-back hand-in also made is not approved by words said before this one. The commit skill's
    option label names both, "Approve workflow x.y.z (hand-in N)", so even a late answer to an
    older question tells them apart.
  - The server's own check after the judge (`namesHandIn`, app.ts:1656-1658, 2462-2465) today
    overrides every approval whose line does not match the hand-in number. It also accepts the
    line when it names the version: the exact `x.y.z`, as `(?<![\d.])1\.1\.0(?!\.?\d)` (1.1.0
    does not match 11.1.0, 0.1.1.0, 1.1.01 or 1.1.0.1). It keeps checking the same text as today
    (`line.words`, which for an AskUserQuestion answer includes Agent's question), so a bare
    "Yes" to a question that names the version counts, as a bare "Yes" to one naming the number
    does today. Its undecided message: "did not name workflow x.y.z (or hand-in N)".
  - The hand-in's `decides_on` (`stagedPreview`, questions.ts:225) names the version, so the judge
    sees it. The decision is stored against the hand-in as today (`stage_decided.hand_in` comes
    from the question, questions.ts:326).
  - Everything that asks Owner or tells Agent what to ask says the version: the commit skill's
    question, `show`'s and `hand_in`'s results (the hand-in's `version` next to `n`), the
    SessionStart line (hooks.ts:284-287: "Owner approved workflow x.y.z (hand-in N): apply it"),
    the notes (app.ts:1996, 2014, 2015, questions.ts:183-184, 329-330), the `workflow_stage`
    description's `hand_in` item (app.ts:419), `show`'s `hand_in` object (app.ts:1865, plus
    `version`), the hand-in guard's refusal, the retrospective opening's "staged, not applied yet"
    (retro.ts:548), the process page's staged band (StagedBand.tsx:199-201, 278, with `version` in
    workflowPage.ts:97 and 299 and viewer types.ts), skills/work (151, 155), the concept (217,
    224), README (232, 296, 299) and the sim persona (run.ts:198). The hand-in number stays as the
    hand-in's id in events and results. Unchanged: the changes page's "staged hand-in N"
    (history), and the repository commit title, which already names the version (app.ts:2026).

## Open questions for Owner

- 🟥 **Q1. The change flow's name, and the hand-over.** Owner first chose one command,
  `/drillmaster:change-workflow`, then two: `/drillmaster:stage-workflow-change` and
  `/drillmaster:commit-workflow-changes` (D2). The retrospective offers staging (a yes loads it in
  the same session).
- 🟥 **Q-version. How Owner approves.** Owner: by "approve workflow x.y.z", not "hand-in x" (D9).
  Recommended detail: the hand-in number still counts, for the sandbox seed and old habits.
- 🟥 **Q-approve. What the approval command does.** Owner: option A, it hands in, lists the
  changes with the review, and gets Owner's approval with a question tool before applying (D2).
- 🟥 **Q-origin. How a change names its origin.** Owner: "i want it completely seperate from
  retrospective". So no `from`, no `retro_ids` (D3).
- 🟥 **Q2. The ceremony.** Owner: "owner still needs to sign off on it." Owner's sign-off on the
  change stays. Read with the issue (the rest is a later issue unless Owner says otherwise): the
  ceremony is moved into the change flow unchanged in this round, and what of it to drop is its
  own issue.
- 🟥 **Q3. The concept.** Owner: a separate section, not a fifth part (D8).

## Build order

Tests first in each step.

1. 🟥 **Server: the retrospective stops at its proposals.** The `workflow_retrospective`
   description and `runRetrospective`'s `note`; `buildRetroPrompt` wording (D5) and its opening by
   time (D3); `retrospective_ran` in the fold no longer touches the staged change.
2. 🟥 **Server: no link in the data (D3).** Remove `openRetroId` (state.ts:182, 268, 308, 320,
   677) and `StagedState.retro_ids` (state.ts:139, 321, 631); `applyStaged` writes no `retro_ids`
   and `stagedTitle` takes no `retro_ids` (app.ts:2023), but `applyStaged` keeps writing
   `retro_ids: []` (app.ts:2035, D3); `stagedTitle`,
   `stagedView` (app.ts:1854), `buildStageReviewPrompt` (retro.ts:695), `lastRetrospectiveLines`
   (retro.ts:537-551, 630, 677), views.ts:52 (versions between retrospectives by time),
   changesPage.ts:37 and
   106, workflowPage.ts:95 and 287.
3. 🟥 **Server: words.** `workflow_stage` description (app.ts:410-420); app.ts:1039 ("It changes
   only with /drillmaster:stage-workflow-change"); `stagingLine` (D6), naming
   `/drillmaster:commit-workflow-changes` where it says a staged change is not handed in;
   the notes that send Agent to hand in from staging say to run
   `/drillmaster:commit-workflow-changes` instead: `editStaged` (app.ts:1952, 1956), the
   send-back notes (app.ts:2014, questions.ts:330: "stage what Owner asks with
   /drillmaster:stage-workflow-change, then run /drillmaster:commit-workflow-changes again"), the
   `hand_in` and `apply` items of the `workflow_stage` description (app.ts:415-416), and the
   SessionStart instruction (hooks.ts:216); the hand-in guard (D2) in `handInStaged`; ownerInputs comments say "the
   dialogue about the workflow".
4. 🟥 **Skills.** `skills/retrospective/SKILL.md`: steps 1 to 3, then the hand-over (D1); its
   description no longer triggers on "change the workflow". New
   `skills/stage-workflow-change/SKILL.md` and `skills/commit-workflow-changes/SKILL.md` per D2.
   The staging skill opens with what Owner wants changed (a proposal Owner read in a retrospective,
   or Owner's own idea) and that loading it is no yes to any change; its description triggers on
   "change the workflow", "improve the workflow", "add a rule/step", "stage a workflow change".
   The commit skill's triggers on "commit the workflow changes", "approve the staged change",
   "hand it in". Both say they are about the Drillmaster workflow, not git. Neither sets
   `disable-model-invocation`, so Agent can load staging at the hand-over.
   `skills/setup/SKILL.md` (56, 65, key pattern line) names the change flow. `skills/concept`
   per D8.
5. 🟥 **Viewer.** StagedBand.tsx:259 and ChangesPage.tsx:175 lose the origin; RetrospectivesView's
   applied versions come by time; viewer types.ts (76, 274 and the retrospective view). Checked
   against open PR #63 (viewer timeline) for conflicts before pushing.
6. 🟥 **Sim harness.** `retrospective()` in test/sim/run.ts continues into
   `/drillmaster:stage-workflow-change` once the findings are discussed, then
   `/drillmaster:commit-workflow-changes`; the Owner persona (run.ts:196, 198) names both commands
   in order and approves in the question by the workflow version; the scripted `retro` turns in the scenarios get those turns. Assertions
   unchanged (they look at versions and friction, not at the link).
7. 🟥 **Docs.** README: lifecycle split into "When Owner calls for a retrospective" and "When Owner
   changes the workflow" (stage, then commit), the sequence diagram, the skills table (both new skills),
   the tools table, and every "at a retrospective" that means "by changing the workflow".
   PRODUCT.md likewise. `docs/plans/README.md` row 26.
8. 🟥 **Release.** 0.23.0 wherever the releases bump it (plugin.json, server/package.json, the
   marketplace entry), `npm run bundle`.

## Tests

- 🟥 test/api/retro.test.ts: the description and note name the change flow; a retrospective run
  while a change is staged leaves the staged change exactly as it was, and its prompt's opening
  shows it as staged, not applied yet; the opening lists the versions applied since the last
  retrospective by time, and says "no workflow version" when there is none (111, 121 updated).
- 🟥 Versions by time: two retrospectives with a version between them and one before the first;
  the project view lists it under the first, and the earlier one under none.
- 🟥 test/api/stage.test.ts: a change staged right after a retrospective records no retrospective
  (`show` has no `retrospectives`; the applied `workflow_changed.staged.retro_ids` is `[]`, for
  older machines that import it); the stage review prompt has no findings section; the api test
  at 38-41 ("stages outside a retrospective, and says so") loses that assertion.
- 🟥 test/unit/state.test.ts:37 (state shape), test/unit/stage.test.ts:54-56 ("spans retro_1,
  retro_2") and 98: no
  `openRetroId`, no `retro_ids`; an old log with a staged change in progress and a
  `retrospective_ran` folds without error.
- 🟥 test/unit/hooks.test.ts:43, 46: no "findings are open" line; the staged line without origin.
- 🟥 test/unit/changes-page.test.ts:52, 59 and test/api/drillmaster-repository.test.ts:131: the
  title without "staged in"; an old event with `retro_ids` still renders.
- 🟥 test/unit/old-names.test.ts:79: the skill list has `stage-workflow-change` and
  `commit-workflow-changes`.
- 🟥 test/unit/staging-words.test.ts:76-82: reads both new skills (staging has add, patch, remove,
  show; commit has hand_in, the AskUserQuestion naming the hand-in, and apply); the retrospective
  skill does not call `workflow_stage`, and the staging skill does not call `hand_in` or `apply`.
- 🟥 api tests, with a Pre/PostToolUse AskUserQuestion pair as in owner-chat.test.ts:122-123 and
  349-364: an answer "Approve workflow x.y.z" approves the hand-in that makes x.y.z at the next
  `show`, and so does "yes to hand-in N"; `apply` applies
  it; "Send it back" declines it at the next `show`; approved and not applied, the skill's order
  (`show`, then `apply`) applies the same hand-in, and `hand_in` is refused while it is approved.
  These prove the plumbing; the scripted reviewer does not test the real judge, which the sandbox
  does.
- 🟥 D9: `stage_handed_in` stores `version`, and `show` returns it; the hand-in question,
  `decides_on` and the judge's prompt name the version; an old hand-in without `version` reads it
  computed, and one whose computation throws names only its number; the scripted reviewer's api
  test approves by version and by number, and the sandbox seed's "yes to hand-in 1" still applies.
- 🟥 The version matcher in `namesHandIn` (unit): "approve workflow 1.1.0" names 1.1.0; "11.1.0",
  "0.1.1.0", "1.1.01", "1.1.0.1" and "1.1" do not; the hand-in number still does. owner-chat.test.ts:362's
  message updated.
- 🟥 The fold (unit): a `stage_handed_in` whose stored `version` differs from the computed one
  folds to the stored one.
- 🟥 The note texts: `editStaged`'s and the send-back's name the commit command, not `hand_in`.
- 🟥 staging-words.test.ts also checks that the staging skill names
  `/drillmaster:commit-workflow-changes`, and the commit skill says not to fill in `answers`.
- 🟥 Other api tests that stage after a retrospective (conditions, phases, updates): updated
  where they assert the link.
- 🟥 judged-measures.test.ts:106 builds a `StagedState` with `retro_ids`: the field is dropped
  there. retro-due.test.ts:133 builds a `workflow_changed` event: it keeps it, as events do.
- 🟥 Old-format versions: a unit test with an old-format `workflow_changed` (no `staged`, with
  `retro_id`) after the latest `retrospective_ran`: the retro prompt's opening shows it by its
  reason without throwing, and `projectView` leaves it out of that retrospective's applied
  versions.
- 🟥 Viewer (Playwright, test/viewer): the staged band and the changes page show no origin; the
  retrospectives tab's applied versions in the reviewed-run.json fixture, now grouped by time;
  blind-read.md:57 wording.
- 🟥 `npm run typecheck`, `npm test`, `npm run test:viewer`, `npm run bundle`; a test that fails
  once is fixed at its cause and run repeatedly.

## Verification

- 🟥 Sandbox (`server/scripts/sandbox.mjs`, `--reviewer claude`, seeded with history) and a test
  guide for Owner:
  - `/drillmaster:retrospective`: findings and proposals, nothing staged, and the offer of
    staging; say no, and nothing more happens.
  - Again, say yes to the offer: staging opens, and its first `add` is staged only for a change
    Owner said yes to; a change Owner did not name is asked first.
  - `/drillmaster:stage-workflow-change` with no retrospective, from Owner's own idea: stage two
    changes, nothing is handed in.
  - `/drillmaster:commit-workflow-changes`: it lists both changes with the review and the
    experiment, and asks in a question. "Send it back" applies nothing; run it again and "Yes to
    workflow x.y.z" applies the new version.
  - A retrospective while a change is staged: the staged change stays as it was.
  - A second retrospective: its opening names the version applied since the first, by time.
  - The process page and changes page show no retrospective origin.
  - `/drillmaster:commit-workflow-changes` with nothing staged says so and stops.
  - Type `/drillmaster:stage-workflow-change add a lint step before the PR`: that change is staged
    from that line (the git guard does not misread "stage").
  - Answer "Approve workflow x.y.z", then end the session before apply; run
    `/drillmaster:commit-workflow-changes` again: it applies the same hand-in without asking.
