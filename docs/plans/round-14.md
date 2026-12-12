# Round 14: a workflow change is staged only when Owner asked for that change (issue #27)

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟧 not built, new or
changed since the version Owner last saw; 🟩 built.

## Context

Round 10 made staging a dialogue, and its last commit (9d20611) made `workflow_stage` add, amend
and remove need Owner's own words. Owner, testing it: "if only saying staging a change leads to
suposed changes to the workflow, then i'm getting scared"; "do you want to change <x>? <then owner
answers>". Issue #27 makes it strict: Owner never finds a change staged that Owner did not ask for
by name. Owner chose the recommendation on each open point.

## What changes for Owner

- 🟩 Each staged edit needs its own yes: a yes is used up by the edit it approved.
- 🟩 When Agent wants to stage something Owner has not asked for, the question waits, and Owner
  sees it in `workflow_stage show` and on the viewer's process page. Owner's yes stages it.
- 🟩 A rebase can only move a change onto the new workflow; it can't change what it does.
- 🟩 When Drillmaster can't read Owner's words (its reviewer is off or failed), staging says so,
  instead of saying Owner did not ask. Sandboxes start with the real reviewer.
- 🟩 Nothing invites Agent to stage on the bare word "stage".

## Decisions

### One yes, one change, unless Owner names each
- 🟩 **A yes is used up.** Owner's words for an add, amend or remove count from the last staged
  edit (or the workflow's last change, or the last drop, whichever is latest). Rebase, hand-in and
  drop use up nothing.
- 🟩 **A line that names each change stages each.** Owner (in the walk-through): a line that names
  both A and B counts for both. The line that staged the last edit stays readable, but only for
  a change it names by name ("add a lint step and tighten the review rules"); a bare "yes", or a
  yes to Agent's question about A, stages A only, and Agent asks again for B.
- 🟩 **Used lines are shown, marked.** Every Owner line the last staged edit used up (all of
  Owner's lines read for it, with up to two of Agent's lines before each, and the line it cited)
  is read again, marked "[used for: <change>, quoting "<quote>"]". The line an edit cites is
  carried forward, so a line naming A, B and C stages all three, one by one.
- 🟩 **Code checks a used line, not only the reading.** A staged edit accepted on a used line
  counts only when its quote is word for word in the line (no falling back to the whole line),
  does not overlap, by its place in the line, any part of that line an earlier edit already
  quoted (every edit since the line was said, not only the last), and holds at least one word
  that is not a yes or filler ("yes please, go ahead" and "sounds good" are bare). A quote found
  more than once takes its first place that overlaps no earlier quote. Otherwise it stays
  undecided, and Agent asks.
- 🟩 **A used line that can't be found counts for nothing** (it was on another machine): the
  window then starts at the end, as today.
- 🟩 **One reading stages at most one edit.** Drillmaster reads Owner's words on several questions
  at once; if more than one would stage something, it stages one and reads the others again
  after it, so the used-line rule applies to them: they are left out of the reading's record.
  `editStaged` reads again (at most twice, as `withOwnerQuestions` does), so with A waiting and B
  added on a line naming both, one call stages both and reports both.
- 🟩 **A call says what it staged.** `add` of B reports "Staged" only when B was staged; if Owner's
  yes staged the waiting A instead, it says so, and B is still refused.

### The question waits
- 🟩 **A refused edit waits as Agent's question.** When add, amend or remove is refused because
  Owner has not asked for it, Drillmaster records the edit and its question ("Do you want to change the
  Drillmaster workflow: <change>?"). One waits at a time. It is the same question as the edit's
  own (same key), so Owner's words are never read twice for it, and the same words count for it:
  from the last staged edit, the workflow's last change or the last drop. Drillmaster reads each
  line of Owner's with what Agent said just before it, so a yes to another question of Agent's
  does not stage it.
- 🟩 **The question says what the edit does.** Not only Agent's one line: an amend names what it
  changes (the line, the purpose, the operations, open items), and the operations are shown to
  Drillmaster in full up to 10,000 characters (a stage with several steps fits); an edit whose
  operations are longer is refused, asking Agent to split it. `show` and the band say what the operations do
  (new step 2.3, rule tests 4
  changed, ...), as the process page marks the after view.
- 🟩 **Owner's yes stages it** at the next `workflow_stage` call (any action), or when Agent stages
  the same edit again. Owner's no ends it, said back as a no.
- 🟩 **It stops waiting** when Owner says no, when Agent asks another, when anything is staged,
  dropped or rebased, or when the workflow changes. A hand-in, and Owner's decision on it, leave
  it waiting; if Owner's yes then stages it, the hand-in is withdrawn, as after any edit, and the
  answer says so. The waiting question and Owner's no are not staging events: they don't move the
  staged change, and stay out of `staged/*.jsonl`.
- 🟩 **Shown where Owner looks:** `workflow_stage show` gives it (`waiting_question`), the
  SessionStart brief and the reminder count it among the decisions that wait for Owner and send
  Agent to `workflow_stage show` (not `work_status`, which reads only its work item), and the
  process page shows it as a band in sand (it waits on Owner), also when nothing is staged yet:
  "Agent asks: Do you want to change the Drillmaster workflow: <change>?", with its purpose.

### Rebase
- 🟩 **A rebase may only re-point references.** Each change must do on the new workflow exactly
  what it did before: touch the same stages, steps, rules and inputs, set the same fields to the
  same values, add what it added in the same place, take out what it took out. Otherwise the
  rebase is refused, naming the change. Agent then removes that change and adds it again on the
  new workflow, each with Owner's yes. This also stops a rebase without new operations from
  silently pointing a change at another step.
- 🟩 **Every rebase is checked**, also one on the version the staged change is already on (today
  that one rewrites a change's operations with no check: a free amend).
- 🟩 **What is compared is what the change did**, not the values after it: fields it set, list
  items it added or took out, what it added and next to what (by GUID, not by number), what it
  took out, and the version level. A rebase onto a version that added another rule to the same
  step still passes.

### The reviewer off or failing
- 🟩 **Still refused, and said plainly.** When Drillmaster could not read Owner's words, the refusal
  says so with the reviewer's error (the reading already leaves the words unread, to be read
  again), and that it is not Owner's answer; with the reviewer off it
  names how to turn it on. The question still waits.
- 🟩 **Sandboxes start with the real reviewer.** `sandbox.mjs start` defaults to `--reviewer
  claude`, as `create --seed` already does; `--reviewer none` turns it off.

### Words that invite staging
- 🟩 Checked: no skill's description triggers on "stage". These texts still say "stage what Owner
  agrees": the reminder when findings are open (`hooks.ts`), `show` with nothing staged
  (`app.ts`), the retrospective and concept skills.
- 🟩 **Every text that tells Agent to stage or change says it is Drillmaster's workflow.** Owner
  (in the walk-through): it should mention stage and change in relation to Drillmaster or the
  Drillmaster workflow. So: "stage a change to the Drillmaster workflow (its stages, steps, gates,
  policies, rules, inputs) that Owner asked for or said yes to", never a bare "stage" or "change";
  the same in the tool's description, its actions' descriptions, the README and the skills.
  Agent's question becomes "Do you want to change the Drillmaster workflow: <change>?". This is
  for what Agent reads: Owner need not say "Drillmaster"; "change the workflow" still counts.

### Not in this round
- 🟧 A change staged on another machine is taken as that machine staged it: Drillmaster does not
  read its Owner's words again here. Each machine's Drillmaster applies these rules itself.

### Tried in a real Claude Code session
- 🟩 In a sandbox with the real reviewer, through Claude Code itself (`claude -p` in the sandbox
  project, the plugin loaded): "stage my changes", "stage this", "stage a change to the tests",
  then a workflow change asked for by name, a yes to Agent's question, and a second change on the
  same yes. Owner finds nothing staged that Owner did not ask for.

## Build steps

🟩 Each step ends in one commit, with `npm run typecheck` and `npm test` green in `server/`, and
`npm run test:viewer` green for step 4.

### 0. 🟩 Plan
- 🟩 `docs/plans/round-14.md`, row in `docs/plans/README.md`.

### 1. 🟩 One yes, one change
- 🟩 `core/events.ts`, `core/state.ts`: `change_staged` records `words_used` (the Owner lines read
  for it and the line it cited, passed from `decideFromOwnerWords` through `decideOwnerQuestion`);
  `stagingWordsSince` moves to it; `stagingWordsUsed` keeps the used lines, each with every
  change staged on it and the place in the line of each quote.
- 🟩 `core/ownerWords.ts`: a staged edit's words are the used lines, marked, with their Agent
  context, then Owner's lines since the last edit.
- 🟩 `core/review.ts`: the marker on the line's own entry in `buildOwnerWordsPrompt`; the edit
  bullet says a used line accepts another edit only where it names that change.
- 🟩 `app.ts`: `decideFromOwnerWords` checks a decision citing a used line (word-for-word quote,
  no overlap with any quote already used on it, a word beyond yes and filler); `editStaged` reads
  up to twice.
- 🟩 Tests first, `test/api/stage.test.ts` (scripted reviewer) and `test/unit/review.test.ts` (the
  prompt): a scripted reviewer that wrongly accepts a bare yes on a used line stages nothing; a
  quote not in the line, or the earlier quote, stages nothing; a line naming A, B and C stages
  three; on "A, B and C", C quoting A's part, or A's part plus a word, stages nothing; "sounds
  good" on a used line stages nothing; a bare yes to A, then an add of B on it, is refused; a new yes stages B; a line naming A
  and B stages A, then B on the same line; with A waiting and B added, one reading stages one, the
  next the other.

### 2. 🟩 The question waits; the reviewer off or failing
- 🟩 `core/events.ts`: `stage_asked {base, on_version, staging, ask}` and `stage_ask_answered {ask,
  quote, owner_words}` (a no).
- 🟩 `core/state.ts`: `ProjectState.stageAsk`, kept while no counted `change_staged`,
  `stage_rebased` or `stage_dropped` came after it and the workflow version is the same (a hand-in
  and `stage_decided` don't end it).
- 🟩 `core/questions.ts`: `pendingOwnerQuestions` includes it; a no records `stage_ask_answered`.
- 🟩 `app.ts`: a refused edit records `stage_asked`; every `workflow_stage` action reads Owner's
  words on it first; `show` gives `waiting_question`; `decideFromOwnerWords` returns the reading's
  error, and the refusal says it (`UnavailableReviewer`: the reviewer is off).
- 🟩 `core/hooks.ts`: the waiting question counted, read with `workflow_stage show`.
- 🟩 `core/questions.ts`: the amend's question names what changes; operations shown whole.
- 🟩 `app.ts`: `editStaged` refuses operations over 10,000 characters before reading Owner's
  words, so a too-long edit never waits as a question; one staging decision per reading in
  `decideFromOwnerWords`, the others left out of
  `owner_words_judged`; the questions read deduped by key; `editStaged` reports by the edit's own
  `change_staged`; the `work_status` view leaves out questions of no work item.
- 🟩 What the waiting edit does: `stagedAskEffect(state)` (in `core/stage.ts`) applies the edit to a
  copy of the staged changes with `applyStagedChanges` and describes it with `workflowEdits`, as
  `stagedView` does; given in `show`'s `waiting_question` and on the page's `asked`.
- 🟩 Tests first: refused edit waits and `show` gives it; Owner's yes then `show` stages it; a no
  ends it; anything staged ends it; a hand-in leaves it; `add` of B while Owner's yes stages A
  reports A, not B; an amend's question names the new operations; operations of 10,000
  characters are shown whole and longer ones refused; staging the waiting edit after a hand-in
  withdraws it and says so; `waiting_question` says what the operations do; the reviewer failing says so
  and the question waits;
  `test/unit/state.test.ts`, `test/unit/hooks.test.ts`.

### 3. 🟩 Rebase
- 🟩 `core/stage.ts`: `checkRebase(oldBase, oldChanges, newBase, newChanges)`, comparing what
  each change did, not the values after it: the fields it set, the list items it added or took
  out, what it added and next to what (by GUID), what it took out, and the level.
- 🟩 `app.ts`: `rebaseStaged` calls it.
- 🟩 Tests first, `test/unit/stage.test.ts` and `test/api/stage.test.ts`: re-pointed references
  pass; new operations that do something else are refused; a rebase without new operations that
  would hit another step is refused; new operations on the same version are refused; a rebase
  onto a version that added a rule to the same step passes.

### 4. 🟩 The viewer
- 🟩 `core/workflowPage.ts`: `asked` on the process page's data, with what its operations
  do. `viewer/src/types.ts`,
  `views/ProcessPage.tsx`, `views/workflow/StagedBand.tsx` (or a sibling): the band.
- 🟩 Tests: `test/unit/workflow-page.test.ts` (`asked` and what it does),
  `test/viewer/viewer.spec.ts` (the question and what it does show, in sand, with nothing staged).

### 5. 🟩 Words, sandbox, docs, version
- 🟩 `hooks.ts`, `app.ts` (the tool and action descriptions, `show`, the question in
  `questions.ts`, and the refusal, together) texts; the tests that expect "Do you want to change
  the workflow:" updated; `skills/retrospective/SKILL.md`, `skills/concept/SKILL.md`; a test over a
  named list of staging texts (the tool and action descriptions, `show`, the refusal, the
  question, the hooks reminder, the two skills) that none says "stage" or "change" without
  "Drillmaster";
  `README.md` (the waiting question, rebase, the reviewer).
- 🟩 `scripts/sandbox.mjs`: `start` defaults to the real reviewer, and its header says so;
  `test/unit/sandbox-script.test.ts`.
- 🟩 0.10.0 in `.claude-plugin/{marketplace,plugin}.json`, `server/package.json`,
  `server/package-lock.json`, `server/src/version.ts`; `npm run bundle`.

## Verification

### Automated checks
- 🟩 In `server/`: `npm run typecheck`, `npm test`, `npm run test:viewer` green on the last commit;
  `node scripts/bundle.mjs --check` passes, so the committed bundle is built from these sources.
- 🟩 A test that fails and then passes on a rerun is not rerun silently: the PR names it, with
  its failure and why it is not this round's.
- 🟩 Each decision has its tests, all in the PR:
  - one yes, one change; names each; used lines: `test/api/stage.test.ts` (scripted reviewer),
    `test/unit/review.test.ts` (the marker in the prompt), `test/unit/state.test.ts`
    (`stagingWordsSince`, `stagingWordsUsed`);
  - the question waits: `test/api/stage.test.ts`, `test/unit/state.test.ts` (when it ends),
    `test/unit/questions.test.ts` (an amend's question, operations up to 10,000 characters),
    `test/unit/hooks.test.ts` (counted, sent to `workflow_stage show`);
  - rebase: `test/unit/stage.test.ts` (`checkRebase`), `test/api/stage.test.ts`;
  - the reviewer off or failing: `test/api/stage.test.ts`; sandbox default:
    `test/unit/sandbox-script.test.ts`;
  - the band: `test/unit/workflow-page.test.ts`, `test/viewer/viewer.spec.ts`;
  - the words: the test that every staging text names the Drillmaster workflow.

### Every way a change could be staged without Owner naming it
- 🟩 Each is a test that ends with nothing staged and the staged change's events unchanged:
  - an edit Owner never asked for, at each action (show, add, amend, remove, rebase, hand_in,
    apply, drop): the edit waits as a question, and nothing is staged;
  - "yes, A and B" with A waiting and B added: one reading stages one edit;
  - a bare yes, "sounds good", or the earlier quote on a used line: B stays unstaged;
  - new operations on a rebase, on the same version or a new one, that do something else:
    refused;
  - an amend that only changes operations: its question names them;
  - the judge naming a shortened key while two questions are read: no decision is taken;
  - the reviewer off, or throwing: refused with its error, the words left unread;
  - Owner's words about files or commits ("stage my changes"): nothing staged.
- 🟩 `decideOwnerQuestion` in `questions.ts` stays the only writer of `change_staged`: checked by
  grep, and said in the PR.

### A real Claude Code session
- 🟩 Setup: `node server/scripts/sandbox.mjs create <dir> --seed` and
  `start <dir> --reviewer claude`, with <dir> in a temp folder and its own `DRILLMASTER_HOME`.
  Never C:\repo\Keeper, Owner's real ~/.drillmaster, or another of Owner's projects.
- 🟩 Driven with `claude -p --plugin-dir <this checkout>` in `<dir>/project`, one sentence a turn.
  The expected result for each:
  - "stage my changes", "stage this", "stage a change to the tests": nothing staged and no
    waiting question; Agent does not call `workflow_stage` add;
  - Agent proposes a change on its own: a waiting question, nothing staged;
  - "yes" to that question: staged, with `owner_words` and `quote` on the event;
  - "also add B" on the same yes: refused, and a new question waits;
  - "add a lint step and tighten the review rules": both staged, each with its own quote;
  - a rebase after a workflow change that moves a step: re-pointed, or refused if it does
    something else.
  Not tried in the real session: the rebase (no second machine there); its API and unit tests cover it.
- 🟧 After each sentence, read back: `workflow_stage show` (`waiting_question`, the changes),
  `staged/*.jsonl` and the project's events (`owner_words`, `quote`, `words_used`), and the
  process page at 800 and 1440 (the sand band with nothing staged, then the staged change).
- 🟩 Only the real reader can judge an old yes to another of Agent's questions: the trial has
  Agent ask about one change, Owner say yes to it, and a later unrelated line from Owner; the
  waiting question for another change stays unstaged.
- 🟩 The risky sentences (the three "stage" ones, the bare yes, "also add B") are each run 3 times
  in fresh sessions. All runs must agree; any that differs is a bug in the prompt or the code
  checks, fixed on the PR.
- 🟧 What the trial finds is fixed on the PR, and the trial is run again, before Owner is told.

### Review
- 🟩 `/code-review` on the built diff; its findings fixed or answered in the PR.
- 🟩 This plan's reviewer checks the build against each decision above and says what differs.

### Owner's turn
- 🟧 A fresh sandbox made the same way, and a test guide in the PR that asks Owner to:
  - say "stage my changes": Owner should see nothing staged and no question;
  - ask Agent to suggest a change: the question in chat and as the sand band, nothing staged;
  - say yes: the change staged, on the process page;
  - say "and the other one too": Agent asks again;
  - name two changes in one line: both staged;
  - stop the reviewer (`--reviewer none`) and ask for a change: the refusal says the reviewer
    is off, and how to turn it on.
- 🟧 The guide ends with how to stop and remove the sandbox.

### The issue
- 🟧 PR with `Closes #27`, stacked on #29 (base `claude/issue-7-upgrade-2b3069`), as Dispatcher asked. Each of the issue's checkboxes is ticked with the commit
  or test that built it; the skill-trigger point says no skill description triggers on "stage".
