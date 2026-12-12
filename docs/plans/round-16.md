# Round 16: a skip Owner asks for in advance counts, when it names the step in full (issue #15)

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟧 not built, new or
changed since the version Owner last saw; 🟩 built.

## Context

Testing #9 in a sandbox, Owner said at step 1.1 to skip the README step. At step 2.2 Agent asked
to skip it, and Drillmaster asked Owner again: for a skip, only Owner's words since the step began
count (round 8, kept by round 9's reading in Owner's own words). Issue #15 lets a skip Owner asked
for earlier count, but only when Owner named the step in full.

Round 9 (#16) and round 14 (#27) change how Owner's words are read: round 9 reads both acceptance
and rejection from Owner's lines next to Agent's; round 14 adds windows "since an event" and used
lines for staging. Neither changes the window of a skip, so the issue's "How" still fits: the skip
window, the lines, the reviewer prompt and `readOwnerWordsAnswer`.

## What changes for Owner

- 🟧 Owner can say ahead of time "skip step 2.2 README" (at step 1.1, or anywhere in the work item
  before 2.2). When Agent asks to skip 2.2, Drillmaster reads that line and the skip passes as
  Owner's decision in chat, without asking Owner again.
- 🟧 "skip 2.2" or "skip the README step" said before the step does not count: Owner is asked, as
  today. Words said at the step itself count as today.
- 🟧 Owner gates, Owner's inputs, hand-ins, staged edits and the retrospective plan don't change.

## Decisions

- 🟧 **The skip window runs from the start of the work item.** In every session of the work item,
  but never from before Owner last decided the same skip (refused or approved it at that step):
  an earlier "skip" can't undo a later "don't skip".
- 🟧 **Lines said before the step began are marked in advance.** Every line carries the step it
  was said at ("1.1"), and a line from before the step is marked "in advance" in the reviewer's
  prompt. All of them are shown, not only the ones naming the step, so a later "actually, do the
  README" said before the step still reads as Owner's latest word.
- 🟧 **"Names the step in full" is a fixed check, not left to the reviewer.** An in-advance line
  counts only when it contains the step's number as a number of its own ("2.2", not "12.2" or
  "2.21") and the step's name (case-insensitive). The reviewer's prompt says the same, and
  `readOwnerWordsAnswer` drops a decision that cites an in-advance line that fails the check:
  the skip keeps waiting and Agent asks Owner.
- 🟧 **An in-advance line only accepts a skip; it never refuses one.** (Question for Owner, below.)
  A "don't skip step 2.2 README" said before the step is not read as a refusal: Owner is asked at
  the step, as today. The issue speaks only of saying to skip.
- 🟧 **The 40-line cap stays.** The reviewer reads Owner's latest 40 lines in the window, now from
  the start of the work item. If an in-advance skip falls out of those, Owner is asked: the safe
  side. Keeping it in anyway could hide a later line that took it back.
- 🟧 **Every other question keeps its window.** Gates, inputs and staging read as today.

## Question for Owner

1. 🟧 A "don't skip step 2.2 README" said before step 2.2: should it refuse Agent's skip at 2.2
   by itself? Recommendation: no. It only means Owner is asked at the step, which costs one
   question and never refuses on old words; an in-advance line counts only to skip.

## Build order

Tests first, then the code.

1. 🟧 Tests (`server/test/unit/owner-words.test.ts`, `review.test.ts`, and the work API tests
   that read Owner's words for a skip):
   - 🟧 "skip step 2.2 README" at 1.1 decides the 2.2 skip, as Owner's decision via chat.
   - 🟧 "skip 2.2" and "skip the README step" at 1.1 don't; Owner is asked.
   - 🟧 "skip step 12.2 README" and "skip step 2.21 README" don't name step 2.2.
   - 🟧 A "skip step 2.2 README" from before Owner refused that skip doesn't count.
   - 🟧 A cited in-advance line used for a refusal is dropped.
   - 🟧 Lines carry their step, and those from before the step are marked in advance.
   - 🟧 A gate isn't passed by words from before its step.
2. 🟧 `server/src/core/ownerWords.ts`: each line carries `at_step` and `in_advance`; the step
   window can start at the work item's start (`inAdvance`); `namesStepInFull(words, stage, step,
   name)`.
3. 🟧 `server/src/core/questions.ts`: a skip question carries its step's name; `wordsWindowOf`
   gives a skip the work item's start, after Owner's last decision of that skip.
4. 🟧 `server/src/core/review.ts`: the prompt shows each line's step and marks in-advance lines,
   and says when an in-advance line counts; `readOwnerWordsAnswer` applies the fixed check.
5. 🟧 Docs: the work skill's "Asking Owner" section, the README's Owner gate section.
6. 🟧 Version, typecheck, full suite, `npm run bundle`; PR stacked on the top of today's stack
   with `gh stack`, "Closes #15".
7. 🟧 Sandbox (`server/scripts/sandbox.mjs --seed --reviewer claude`) for "Done when": the seed
   workflow has no README step (its 2.2 is "run the tests"), so the sandbox gets one more change
   staged and applied the way the seed is, a step 2.2 "README" that Owner decides to skip.
   Nothing in `sandbox-seed.json` changes. Test guide for Owner.

## Done when

- 🟧 In a sandbox, Owner says "skip step 2.2 README" at 1.1, and Agent's skip at 2.2 passes as
  Owner's decision via chat, without asking Owner.
