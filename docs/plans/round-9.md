# Round 9: Drillmaster only informs and reminds; Owner decides in Owner's own words (issue #16)

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟧 not built, new or
changed since the version Owner last saw; 🟩 built.

## Context

Testing PR 13 in the sandbox (issue #3, step 1.2), Owner said "no, also print the file path".
Drillmaster read it but only reads acceptances, so the gate stayed pending on the old spec. The
Reject button, the only way to send a gate back, can't be shown: this Claude Code version refuses
the previews in Drillmaster's question, and Drillmaster's PreToolUse hook blocks it without them.
Agent could not hand in the revised spec, and Owner's "2" (choosing the new spec) was rightly not
read as accepting the old one. The work item is stuck.

Owner's direction: "The approve/reject buttons are horrible to work with. Drillmaster should not be
able to send anything to the agent, ever", and "only reminders and info is allowed". Owner chose fix
A (a "no" in chat sends the gate back) and a new PR stacked on PR 13.

Outcome: Agent asks Owner in its own words (chat, or its own AskUserQuestion). Drillmaster never
writes a question for Agent to pass on and never blocks a call. Its reviewer reads Owner's words
both ways: acceptance passes, rejection or a change request sends the question back. Hooks and
tool results only inform and remind. Drillmaster still refuses to pass a gate, skip, input or
plan Owner has not accepted: that is a gate, not a message.

## Decisions

- 🟥 **New stacked PR.** Branch from the tip of `claude/issue-9-acceptance-eb5d14`, a new GitHub
  issue, plan `docs/plans/round-9.md` (with its row in `docs/plans/README.md`), PR based on PR 13's
  branch, linked with `gh stack link 13 <PR>`. Never rebase, force-push or merge.
- 🟥 **Only information and reminders reach Agent.** Removed: `ask_owner`, "Ask Owner now", the
  Approve/Reject/Decline question, previews, "ask again", every PreToolUse deny of AskUserQuestion,
  and recording button answers as decisions. Kept, reworded as information: the SessionStart
  brief, the UserPromptSubmit reminder, the notes in tool results ("Owner decides this gate.
  Drillmaster reads Owner's words when work_status is called").
- 🟥 **The reviewer reads decisions both ways.** For each waiting question it answers accepted or
  rejected, with Owner's line and quote. Rejected means a clear no or a change request about this
  question ("no, also print the file path"). Unclear words or a question back leave it waiting.
  - Owner gate rejected: `gate_verdict accepted:false, by:owner, via:chat`, why = Owner's quote.
    The gate goes back to the step (existing fold), so Agent can hand in a revised version.
  - Skip rejected: `step_skip_decided accepted:false` ("Do the step").
  - Plan rejected: `plan_decided approved:false` (declined; Agent may `propose` again).
  - Input: no rejection; it stays open until Owner names one of its options.
  - This replaces round 8's "Acceptance only" default.
- 🟥 **What Owner decides on** stays as text on the question (today the option preview): the gate's
  report, the skip's reason, the plan, the input's options. The reviewer reads it; Agent shows it
  to Owner in its own words.
- 🟥 **Prefilled answers are Agent's words.** An AskUserQuestion that carries `answers` is no
  longer refused. Its answers are recorded as Agent's lines, never as Owner's, so Agent still can't
  answer for Owner.
- 🟥 **Old events still fold.** `owner_asked`, `owner_commented`, `via:'question'` and the
  `DecidedVia` type stay readable; nothing new produces them.
- 🟥 **Version 0.7.0** (tool results change shape).

## Build steps (one commit each; `npm run typecheck` and `npm test` green in `server/`)

### 0. 🟩 Issue, branch, plan
- 🟩 Issue #16 "Drillmaster only informs; Owner decides in Owner's own words, both ways".
- 🟩 `docs/plans/round-9.md` from this plan, row in `docs/plans/README.md`.

### 1. 🟩 The reviewer reads acceptances and rejections
- 🟩 `server/src/core/review.ts`: `buildOwnerWordsPrompt` asks for
  `{"decided":[{question,event,quote,decision:"accepted"|"rejected",value?,why}]}` and explains
  rejection; `readOwnerWordsAnswer` validates `decision` (an input can't be rejected) and reads the
  old `accepted` list too.
- 🟩 `server/src/core/questions.ts`: `ChatAcceptance` becomes `ChatDecision` with `decision`;
  `decideOwnerQuestion` records rejections for gate, skip and plan with Owner's quote as why.
- 🟩 `server/src/app.ts` `decideFromOwnerWords` / `withOwnerQuestions`: a chat rejection settles the
  pending gate or skip in the same answer (`verdict:'rejected', by:'owner', via:'chat'`).
- 🟩 Tests: `test/unit/review.test.ts`, `test/api/owner-chat.test.ts` ("no, also print the file
  path" sends 1.2 back; a revised hand-in then passes on "yes"; a question back leaves it waiting).

### 2. 🟩 Questions become information
- 🟩 `questions.ts`: `OwnerQuestion` keeps kind, key, header, question text and a `decides_on` text
  (from `ownerGatePreview`, `planPreview`, the skip reason, the input's options); remove
  `withPreview`, `withOwnerComment`, `askUserQuestionInput`, `MAX_QUESTIONS_PER_ASK`,
  `readApproval`, `APPROVE`/`REJECT`/`DECLINE`, `leftUndecided`, `decideOwnerAnswers`.
- 🟩 `review.ts`: "What Owner decides on" reads `decides_on`, not `options[0].preview`.
- 🟩 `app.ts`: `withOwnerQuestions`, `planRetrospective` and `buildWorkStatus` return
  `waiting_for_owner: [{header, question, decides_on}]` as information; no `ask_owner`.
  `apply` still refuses an unapproved plan, saying Owner decides it in Owner's own words.
- 🟩 `render.ts`: remove `renderAskOwner`; `gateWho.owner` and the work_status line reworded.
  `work.ts:383,436` notes reworded. Tool descriptions in `app.ts` (work_skip, propose) reworded.

### 3. 🟩 Hooks only record and remind (one commit with step 2: they share the code)
- 🟩 `server/src/core/hooks.ts`: remove `changesToPendingQuestions`, `denyAsk`, `owner_asked`
  production and the PostToolUse decision path of `handleAskUserQuestion`. A call whose
  `tool_input.answers` is filled in records them as Agent's lines.
- 🟩 `briefSession`, `OWNER_DECIDES` and `questionsWaiting` reworded as information: what waits
  for Owner, and that Drillmaster reads Owner's words when work_status (or apply) is called.
- 🟩 `server/src/core/ownerWords.ts`: Agent's prefilled answers shown as Agent's lines.
- 🟩 Tests: `test/unit/hooks.test.ts`, `test/unit/questions.test.ts` (the "decides through
  AskUserQuestion" describe goes; a no-deny test and a prefilled-answers test come in),
  `test/unit/review-findings.test.ts:48`, `test/unit/state.test.ts` (old events still fold).

### 4. 🟩 Tests and sim decide in chat
- 🟩 `server/test/helpers.ts`: replace `ownerAnswers()` (button answers) with `ownerSays()`: a
  UserPromptSubmit trace plus `work_status`, judged by a shared scripted Owner-words judge (the one
  in `test/api/owner-chat.test.ts`, moved to helpers).
- 🟩 Its callers move over: `test/api/{gates,conditions,deliver-inputs,drillmaster-repository,phases,retro,updates,owner-chat}.test.ts`, `test/viewer/global-setup.ts`.
- 🟩 `test/plugin/plugin.test.ts:98` rewritten for chat; `test/unit/sim-checks.test.ts` and
  `test/sim/{assertions,run,ownerAnswers}.ts`, `test/sim/ownerMcp.mjs`, `test/sim/README.md`:
  the preview and `owner_asked` checks become "Owner decided in Owner's own words".
- 🟩 The viewer fixture `test/viewer/fixtures/reviewed-run.json` stays as old data and must fold.

### 5. 🟩 Docs, version, bundle
- 🟩 `skills/work/SKILL.md` ("Asking Owner" rewritten: ask in your own words, show what Owner
  decides on, call work_status after Owner answers; skip and verdict-table lines),
  `skills/retrospective/SKILL.md` (description, steps 6-7), `skills/concept/SKILL.md` (Owner gate),
  `README.md` (Owner gate, step 14, mermaid diagrams, tables, hooks section), `PRODUCT.md:36`.
- 🟩 0.7.0 in `.claude-plugin/{marketplace,plugin}.json`, `server/package.json`,
  `server/package-lock.json`, `server/src/version.ts`; the project-server pin test moves to 0.8.0.
- 🟩 `npm run bundle`.

## Verification

- 🟩 `npm run typecheck` and `npm test` in `server/` green; name any flaky test.
- 🟩 `grep` finds no `ask_owner`, `renderAskOwner`, `permissionDecision: 'deny'` for AskUserQuestion,
  or "Ask Owner now" in `server/src`, skills or README.
- 🟩 `/code-review` on the PR's diff; real findings fixed.
- 🟩 Sandbox with Owner (`restart-sandbox.ps1`, `check.mjs` extended for rejection): issue #3 at
  1.2 on the new build: "no, also print the file path" sends the gate back; Agent hands in the
  revised spec; "yes" passes it; Agent never shows a Drillmaster question.
- 🟩 PR opened with base `claude/issue-9-acceptance-eb5d14`, `Closes #<issue>`, stacked with
  `gh stack link 13 <PR>`; Owner's test guide at the end.
- 🟩 Review findings fixed (2951ec2): Owner's dialog answers reach PostToolUse in tool_input
  too, so Agent's prefilled answers are taken from PreToolUse; a no said before the hand-in is
  about an earlier version and doesn't send back the revised hand-in.
- 🟩 PR: Delkrak/claude-devops-drillmaster#17, stacked 10, 13, 17.
- 🟩 Found in the sandbox test: Owner's "yes" on the revised spec decided nothing, because the
  gate still showed an assumption from the version Owner had sent back. Owner's rejection of a
  gate now drops the assumptions reported at that step; Agent reports again what still holds.
- 🟩 The judge says why a question is still waiting (approved by Owner after the sandbox test):
  - 🟩 its answer lists the questions it read and did not decide, each with one sentence;
  - 🟩 `waiting_for_owner` shows it as `still_waiting_because`, and the refusal of `apply` shows it;
  - 🟩 it is stored on `owner_words_judged`, and the retrospective reads it with Owner's words;
  - 🟩 tests, the work skill, the README and the bundle.
- 🟩 Asked by Owner in the sandbox test: the work skill tells Agent to name a step by its
  number and its name when it mentions one to Owner.
- 🟩 Sandbox, the rest of issue #3: the token is stored redacted, and Owner's skip of step 2.2
  was decided in chat.
