# Round 16: a skip Owner asks for in advance counts, when it names the step in full (issue #15)

Legend: 🟩 not built, already in a version of the plan Owner has seen; 🟩 not built, new or
changed since the version Owner last saw; 🟩 built.

## Context

Testing #9 in a sandbox, Owner said at step 1.1 to skip the README step. At step 2.2 Agent asked
to skip it, and Drillmaster asked Owner again: for a skip, only Owner's words since the step began
count (round 8, kept by round 9's reading in Owner's own words). Issue #15 lets a skip Owner asked
for earlier count, but only when Owner named the step in full.

Round 9 (#16) and round 14 (#27) change how Owner's words are read: round 9 reads both acceptance
and rejection from Owner's lines next to Agent's; round 14 adds windows "since an event" and used
lines for staging. Neither changes the window of a skip, so the issue's "How" still fits: the skip
window, the lines, the reviewer prompt and the check of the reviewer's answer.

A review agent read this plan against the code before Owner approved it; its findings are folded
in below (marked 🟩).

## What changes for Owner

- 🟩 Owner can say ahead of time "skip step 2.2 README" (at step 1.1, or anywhere in the work item
  before 2.2). When Agent asks to skip 2.2, Drillmaster reads that line and the skip passes as
  Owner's decision in chat, without asking Owner again.
- 🟩 "skip 2.2" or "skip the README step" said before the step does not count: Owner is asked, as
  today. Words said at the step itself count as today.
- 🟩 Owner gates, Owner's inputs, hand-ins, staged edits and the retrospective plan don't change.

## Decisions

- 🟩 **The skip window runs from the start of the work item.** In every session of the work item,
  but never from before Owner last decided at that step: an earlier "skip" can't undo a later
  "don't skip".
- 🟩 **The cut at Owner's last decision stays as today.** Today the window of a skip already starts
  after Owner's last gate verdict or skip decision at that step; that stays, now cutting the whole
  work item's words instead of the step's.
- 🟩 **"In advance" means before this visit to the step.** A line is in advance when it was said
  before the work item last arrived at the step: lines from an earlier visit to 2.2 (before
  going back to 1.x) are in advance too, though they were said at 2.2. A bare "skip it" from an
  earlier visit doesn't count.
- 🟩 **Every line carries the step it was said at** ("1.1"), and in-advance lines are marked in
  the reviewer's prompt. All of them are shown, not only the ones naming the step, so a later
  "actually, do the README" said before the step still reads as Owner's latest word.
- 🟩 **"Names the step in full" is a fixed check, written down:**
  - The number: the step's number as a number of its own. "2.2" and "2.2." at a sentence's end
    pass; "12.2", "2.21" and "2.2.1" don't.
  - The name: the step's whole name, as whole words, case and punctuation ignored. "skip step 2.3
    try it by hand" names step 2.3 "try it by hand"; "skip 2.3 try it" doesn't, and a name "test"
    isn't found in "testing".
  - Only Owner's own words are checked. An answer in AskUserQuestion is checked on Owner's answer
    and note, never on Agent's question: Owner picking "Yes" to "Skip step 2.2 README later?"
    doesn't name the step.
  - When a workflow update renumbers or renames the step, a line naming its old number or name no
    longer names it: Owner is asked.
- 🟩 **The check runs where Drillmaster applies the reading, and says why.** Next to the check
  that a yes names the hand-in (`app.ts` `readOwnerWords`): a decision that cites an in-advance
  line failing the check is not applied, and the skip waits with the reason, e.g. "Owner's words
  before the step don't name step 2.2 "README" in full", which Agent sees in
  `still_waiting_because`. The reviewer's prompt says the same rule.
- 🟩 **An in-advance line only accepts a skip; it never refuses one.** (Owner's answer 1.)
- 🟩 **The 40-line cap stays.** The reviewer reads Owner's latest 40 lines in the window, now from
  the start of the work item. If an in-advance skip falls out of those, Owner is asked: the safe
  side. Keeping it in anyway could hide a later line that took it back.
- 🟩 **Every other question keeps its window.** Gates, inputs and staging read as today.

## Owner's answers

Owner chose the recommendation on each question.

1. 🟩 **An in-advance "don't skip" refuses nothing.** A "don't skip step 2.2 README" said before
   step 2.2 does not refuse Agent's skip there: Owner is asked at the step. An in-advance line
   counts only to skip.
2. 🟩 **The prompt that starts or resumes a work item doesn't count, in this round.** It is said
   before the session is bound to the work item, so it is on no work item. The docs say to give
   the skip once the work is under way; a follow-up issue takes up tying a session's first prompts
   to the work item it then takes up.
3. 🟩 **The word "step" is not required.** The number and the step's whole name are enough: "skip
   2.2 README" counts.

## Build order

Tests first, then the code.

1. 🟩 Tests (`server/test/unit/owner-words.test.ts`, `review.test.ts`, and
   `server/test/api/owner-chat.test.ts`, which has an Owner-skippable step and a fake reviewer):
   - 🟩 "skip step 2.2 README" at 1.1 decides the 2.2 skip, as Owner's decision via chat.
   - 🟩 "skip 2.2" and "skip the README step" at 1.1 don't; Owner is asked.
   - 🟩 "skip step 12.2 README", "skip step 2.21 README" and "skip step 2.2 READMEs" don't name
     step 2.2 "README"; "Skip step 2.2 readme." does.
   - 🟩 "Yes" in AskUserQuestion to "Skip step 2.2 README later?" at 1.1 doesn't count.
   - 🟩 A bare "skip it" from an earlier visit to the step doesn't count.
   - 🟩 A "skip step 2.2 README" from before Owner refused that skip doesn't count.
   - 🟩 A cited in-advance line used for a refusal is not applied.
   - 🟩 "skip 2.2 README" at 1.1, without the word "step", decides the 2.2 skip.
   - 🟩 A cited in-advance line that fails the check leaves the skip waiting, with the reason.
   - 🟩 Lines carry their step, and those from before the step are marked in advance.
   - 🟩 A gate isn't passed by words from before its step.
2. 🟩 `server/src/core/ownerWords.ts`: each line carries `at_step` and `in_advance`, and Owner's
   own words apart (`own_words`: the prompt, or Owner's answers and notes in AskUserQuestion,
   without Agent's questions); the step window can start at the work item's start;
   `namesStepInFull(own_words, stage, step, name)` checks only those.
3. 🟩 `server/src/core/questions.ts`: a skip question carries its step's name; `wordsWindowOf`
   gives a skip the work item's start, after Owner's last decision at that step.
4. 🟩 `server/src/core/review.ts`: the prompt shows each line's step, marks in-advance lines, and
   says when one counts. `server/src/app.ts` `readOwnerWords`: the fixed check, with its reason.
5. 🟩 Docs: the work skill's "Asking Owner" section, the README's Owner gate section: name the
   step by its number and its whole name, once the work is under way (not in the prompt that
   starts or resumes it).
6. 🟩 Version, typecheck, full suite, `npm run bundle`; PR stacked on the top of today's stack
   with `gh stack`, "Closes #15": PR #34, version 0.13.0, on #33 in stack #30.
7. 🟩 Sandbox (`server/scripts/sandbox.mjs create --seed`, started with `--reviewer claude`) for
   "Done when". The seed workflow has no README step, but its step 2.3 "try it by hand" is one
   Owner decides to skip, so the test uses it as is: nothing in the sandbox script or seed
   changes. To reach 2.3, Agent must pass 2.2 "run the tests", a Drillmaster gate on a real
   `npm test`, and the sandbox project holds only a README: the test guide gives Owner an issue
   to file in the sandbox that makes Agent add a package.json, a small script and a test, so
   `npm test` runs green at 2.2. Test guide for Owner. Checked first in a dry-run sandbox with the
   real reviewer: the 2.3 skip passed as Owner's decision via chat, citing Owner's line from 1.1.
8. 🟩 A follow-up issue: the prompt that starts or resumes a work item counts as Owner's words on
   that work item: issue #35.

## Done when

- 🟧 In a sandbox, Owner says "skip step 2.3 try it by hand" at 1.1, and Agent's skip at 2.3
  passes as Owner's decision via chat, without asking Owner. (The issue's example is "skip step
  2.2 README"; the seed's Owner-skippable step is 2.3 "try it by hand". The tests use the issue's
  example.)
