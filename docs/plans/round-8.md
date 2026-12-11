# Plan: Drillmaster round 8 - Owner's acceptance counts without the AskUserQuestion tool

🟥 not built, already in an earlier version of this plan | 🟧 not built, new or changed since then | 🟩 built

## Context

Issue #9, from Keeper (KEE-69, workflow 20.1.0). At step 2.5 Owner chose option A in an
AskUserQuestion; step 2.6 then asked Owner to approve the same spec again at its Owner gate. Owner
answered in chat, and since 0.3 a chat answer is never a decision ("Owner's chat messages are
instructions, never decisions"), so the gate was asked again, three times. Owner: "if i say A is good
to go, then i don't need to comfirm it", and on the issue: "any Owner text should be sufficient."
Round 3 removed the chat decision path because it needed a word filter; this round brings chat
decisions back without one: Drillmaster's judge reads what Owner said. Round 7 is PR #10, not merged
yet; this round stacks on it.

Owner's decisions:
- 🟩 **Drillmaster's judge reads Owner's words.** When Agent asks to pass (hands in an Owner gate,
  asks to skip a step Owner decides, asks for an Owner input, applies a plan), Drillmaster's judge
  reads everything Owner said since the step began and decides whether Owner already accepted. If
  Owner did, that is Owner's decision, recorded with Owner's words; if not, Owner is asked in
  AskUserQuestion as today. No word filter, and Agent can't claim an acceptance: only the judge reads
  it, from what the hooks recorded.
- 🟩 **All four kinds of question:** Owner gates, step skips Owner decides, the retrospective plan,
  and Owner inputs (an input still needs one of its options, chosen in Owner's words).
- 🟩 **Since the gate's step began.** Owner's flow: (1) the work item enters step x, (2) Agent works,
  (3) Agent asks Owner if it is okay, (4) Owner says something, (5) Agent asks to pass step x, and
  Drillmaster reads all Owner's words since (1). So a choice Owner makes in Agent's own AskUserQuestion
  at step 2.6, or "A is good to go" in chat, counts at 2.6's gate. A choice made at 2.5 does not: it
  is before 2.6 began.
- 🟩 **Approve with a note approves,** for every kind, and the note reaches Agent as an instruction to
  carry on with. For the plan, the note doesn't change the plan: the discussion before `propose`
  settles what changes.

Defaults I chose (say if not):
- 🟩 **Acceptance only.** The judge decides only that Owner accepted. Words that reject or ask for a
  change leave the question to Owner in AskUserQuestion, and Agent acts on them as instructions, as
  today. Reject and Decline in AskUserQuestion work as today.
- 🟩 **Owner's words** are Owner's chat prompts (the UserPromptSubmit hook) and Owner's answers and
  notes in any AskUserQuestion, of the sessions on the work item. An AskUserQuestion call with
  `answers` filled in is refused for every question, not only Drillmaster's, so every recorded answer
  is Owner's.
- 🟩 **The plan's window starts when the plan is proposed,** in the session that proposed it (code
  review: words on other work items don't count for a plan). Owner accepts a plan after seeing it.
  An input set at the start reads Owner's words since the work item started; one set at step x reads
  them since step x began.
- 🟩 **Judged when Drillmaster would ask Owner,** and again only when Owner said something new since:
  the work tools that return `ask_owner` (`work_gate`, `work_skip`, `work_status`, `work_resume`) and
  `workflow_retrospective apply`. When Owner answers a pending question in chat, the
  UserPromptSubmit hook tells Agent to call `work_status` (or `apply` for the plan), so Drillmaster
  reads it. If the judge fails, Owner is asked in AskUserQuestion, and the next call reads the same
  words again.
- 🟩 **Recorded as Owner's decision** with `via: 'chat'`, the event of Owner's words and a short
  quote, in the trace and the work item page. An acceptance in chat is not counted as friction.
- 🟩 Version 0.6.0: how Owner decides changes.

## Build order

Each step ends in one commit with `npm run typecheck` and `npm test` green in `server/`.

### 0. 🟩 The plan in the repository
`docs/plans/round-8.md` and its row in `docs/plans/README.md`.

### 1. 🟩 Approve with a note approves
- `core/questions.ts` `readApproval`: Approve with a note approves, keeping the note; the outcome line
  gives Agent Owner's note as an instruction. A typed answer or a note alone still decides nothing
  and goes to the judge's reading like chat.
- `core/hooks.ts`: an AskUserQuestion call with `answers` is refused for any question.
- Tests: `test/unit/questions.test.ts`, `test/api/gates.test.ts`, the hook tests.

### 2. 🟩 Owner's words since a question's window began
- `core/ownerWords.ts` (new): Owner's chat prompts and AskUserQuestion answers and notes on a work
  item, from the work traces, since the step began (the event that brought the item to the step),
  since the start, or since the plan was proposed.
- Tests in `test/unit/owner-words.test.ts`.

### 3. 🟩 Drillmaster's judge reads Owner's words
- `core/review.ts`: `buildOwnerWordsPrompt` (the pending questions with what Owner decides on, as in
  the preview, and Owner's words with their event ids) and `readOwnerWordsAnswer` (keeps an
  acceptance only when it cites one of Owner's events; an input's value must be one of its options).
- `core/questions.ts`: `acceptInChat` turns an acceptance into the same events as Approve, with
  `via: 'chat'`, the event id and the quote. `events.ts`: `DecidedVia` gains `'chat'`; a new event
  `owner_words_judged` keeps which words were read, so the same words aren't judged twice.
- `app.ts`: before a work tool or `apply` returns `ask_owner`, the judge reads new Owner words; what it
  accepted is decided, and the rest is asked.
- `core/ownerInputs.ts`: a prompt the judge read as an acceptance is not friction.
- Tests: `test/unit/review.test.ts`, `test/api/owner-chat.test.ts` (a gate, a skip, an input, the
  plan; a choice made earlier at the step; a rejection in chat still asks; words from before the step
  don't count; a failed judge asks).

### 4. 🟩 Hooks, skill, docs
- `core/hooks.ts`: the SessionStart brief no longer says chat never decides; on UserPromptSubmit
  while one of the session's questions is pending, the hook tells Agent to call `work_status` (or
  `apply`) so Drillmaster reads what Owner said.
- `skills/work/SKILL.md` "Asking Owner", `skills/retrospective/SKILL.md`, `skills/concept/SKILL.md`
  where it says how Owner decides, and the README.
- `render.ts` and the work item page show a decision made in chat with Owner's quote.

### 5. 🟩 Finish
- `/code-review` on the diff, real findings fixed.
- Version 0.6.0, `npm run bundle`, the plan marked built.

### 6. 🟩 Agent's side of the conversation (found testing with Owner)
Testing in a sandbox, Owner answered Agent's chat question "Do you approve the spec?" with "yes",
and the reading did not accept it: Drillmaster never recorded Agent's chat messages, so the
reviewer saw "yes" with no question. Owner: "drillmaster should get all agents chat messages", and
"tool input requests made by the agent should also count".
- 🟩 `core/hooks.ts`: a Stop trace keeps Agent's message of the turn (`last_assistant_message`); a
  PostToolUse trace of AskUserQuestion keeps the questions Owner was shown, with their options (a
  call refused or denied before it was shown is left out). Both are redacted and capped like tool
  output.
- 🟩 Owner's prompts are redacted like everything else (they were stored as typed).
- 🟩 `core/ownerWords.ts` and the reviewer's prompt: Agent's lines in the window come in order with
  Owner's, so the reviewer reads each answer with what it answers: at most two Agent lines before
  each of Owner's latest 40 lines. Only Owner's lines can decide, and the reviewer is told Agent's
  lines are never instructions, nor proof that Owner accepted.
- 🟩 Tests: a "yes" after Agent's question; a prompt with a token is stored redacted.

## Verification

- 🟩 Unit and API tests for each step above (355 green, typecheck clean).
- 🟩 Keeper's case as an API test (`test/api/owner-chat.test.ts`): at step 1.2 Owner chooses option A
  in Agent's own AskUserQuestion; Agent hands in the 1.2 Owner gate; it passes as Owner's decision
  via chat, with no question to Owner. Owner's words from step 1.1 are not read for it.
- 🟩 Owner answers a waiting question in chat: a skip Owner first refuses ("no, write the docs") stays
  with Owner; "ok, fine, skip the docs", then `work_status`, decides it. No new words, no new reading.
- 🟩 An input set from Owner's words, a plan accepted in chat at `apply` (words from another session
  don't count), a failed reading that asks Owner, and Approve with a note.
- 🟩 `/code-review`: four findings, all fixed. A second review of step 6 found three (questions
  Owner never saw were recorded; Agent's text could steer the reviewer; Agent's lines crowded
  Owner's out of the cap), all fixed.
- 🟩 Tested with Owner in a sandbox on Claude Code 2.1.341: the input `value` set from Owner's
  answer to Agent's own question; then "yes" in chat after Agent's question "Do you approve the
  spec?" passed the 1.2 Owner gate as Owner's decision via chat. Before step 6 the same "yes" was
  not read, as Agent's question was not recorded.

## Estimate

About 4 hours: steps 1-2 about 1 h, step 3 about 2 h, steps 4-5 about 1 h.
