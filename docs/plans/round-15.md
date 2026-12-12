# Round 15: every Drillmaster text field is markdown, and the descriptions say so (issue #32, and #31)

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟧 not built, new or
changed since the version Owner last saw; 🟩 built.

## Context

Owner: "i want all fields to be markdown renderable, we need to include description that all
drillmaster fields are markdown :)"

Agent writes its reports, hand-ins, reasons and summaries as flat walls of text (`(1) ...; (2)
...`, bare paths), because nothing tells it the fields are markdown. Issue #31 asks for the same.

## Scope

Owner: "you where told only to instruct the agent to report in markdown". The viewer already
renders the fields ("another agent has allready done that"), and this round makes no UI change.
An earlier version of this plan also changed the viewer, the text Drillmaster hands out and the
reviewer's prompts; that was outside the task, and the viewer part that was built is reverted
(e015b4c, 9da1001).

## Decisions

- 🟩 **Every tool description that takes text says it once**: "Text fields are markdown:
  paragraphs, lists, `code` for paths, commands and names, **bold** for what matters."
- 🟩 **Every prose field's schema description says "Markdown."**: work_start description, input
  explanations, work_skip and work_input why, work_report text, chosen, why, asked and answer,
  work_gate text and self-check evidence, work_deliver summary, post mortem keep, change and
  experiment reflections, the retrospective's objective and measure definitions, and
  workflow_stage's change ("Markdown, one line") and purpose.
- 🟩 **Literal fields say nothing new**: names, references, steps, values, the PR, the repository,
  the folder, a report's `by`.
- 🟩 **The workflow operations say which of their fields are markdown**: instruction, purpose,
  rule, text, verified_by, definition and an option's description, each instruction and rule
  starting with one sentence that sums it up.
- 🟩 **The work, retrospective and setup skills and the README say it once.**
- 🟩 **Issue #31 is closed by the same PR** ("Closes #31, closes #32"). (Owner chose "Same PR
  closes both".)

## Build order

1. 🟩 `server/test/unit/markdown-descriptions.test.ts`: an explicit list of prose and literal
   fields in `TOOLS`, and the op reference; red first.
2. 🟩 The descriptions in `server/src/app.ts` and `server/src/core/retro.ts`; the skills and the
   README.
3. 🟧 Version 0.14.0 (after #34's 0.13.0), `npm run bundle`, the plans README row.

## Verification

- 🟧 Typecheck, the full suite, the viewer tests and `npm run bundle` (fingerprint).
- 🟧 A sandbox for Owner (`--reviewer claude`), with a test guide: Agent writes its reports in
  markdown once the descriptions ask for it.

## Stacking

🟧 The PR stacks on #34 (`claude/issue-15-advance-skip-18703d`), the top of the stack #28 <- #29
<- #33 <- #34. Owner merges bottom-up.
