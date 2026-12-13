# Spec: rebuild the viewer's Process page for wordy content

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟧 not built, new or
changed since the version Owner last saw; 🟩 built.

This spec is self-contained: it is written to be handed to another coding agent (Google
Antigravity) that has not seen any earlier conversation. Everything in it was decided by Owner or
measured by an independent reviewer on the live page. Do not redesign beyond it; where it is
silent, choose the plainer option and say so in the PR.

## 1. What this is

- Repository: `Delkrak/claude-devops-drillmaster`. Branch: `claude/issue-11-staging-2afa2d`
  (PR #24 against `main`). Work on this branch, one commit per build step below. Never rebase,
  never force-push, never merge: Owner merges.
- Drillmaster is a Claude Code plugin. Its server (`server/`, TypeScript) serves a local,
  read-only viewer (`server/viewer/src`, React 18 with StyleX) that shows Owner the workflow an AI
  agent follows.
- A workflow has stages. A stage has a name, a purpose and steps. A step has a name, an
  instruction (what it does), a gate (who judges it: Agent, Drillmaster or Owner) and rules from
  policies that its work must meet. A rule has a policy name, an id, its text and how it is
  verified.
- Read `PRODUCT.md` and `DESIGN.md` at the repository root first. The reader is "Owner": a CEO who
  is easily overloaded by a lot of information at once.
- The page to rebuild is the Process page: route `#/p/<projectId>/process`, component
  `server/viewer/src/views/ProcessPage.tsx`, with `views/workflow/StepProcess.tsx` and
  `views/workflow/StagedBand.tsx`.
- Do not touch the workflow overview (`views/WorkflowPage.tsx`, `views/workflow/StageWalk.tsx`),
  the server's data (`server/src`), or any other page, except where section 6 names a file.

## 2. Why the page as built fails

Owner rejected six versions. In Owner's words: "very overwhelming and messy", "no order", "its
really hard to separate stage description, step description and step policies", "The left makes no
sense, especially tool capture, because i've never asked for that", and: "you have given it 5 word
policies and 5 word descriptions. complience are usually quite wordy, so it needs to be rendered as
markdown text blocks. And this UI would absolutely be destroyed by this".

The page as built (commit 2db1817): a sticky list of every stage and step on the left; on the
right a bordered sheet per stage with a band on top (number, name, purpose) and one row per step
in two columns, "Step" and "Policies its work must meet".

An independent reviewer used the live page and put a 5-sentence instruction with a list and 6
rules of 4 sentences each into it:

| Measured | 1440px wide | 800px wide |
|---|---|---|
| One step row | 1051px tall | 2391px tall |
| A rule's line | about 50 characters | about 20 characters |
| Empty column beside the rules | about 830px | about 1900px |

Once a row is taller than the screen, the step's name scrolls away from its own rules. The
reviewer also found: the left list repeats the workflow overview and hides the stages among the
steps; with a change staged, two steps show the number 2.2; five of seven steps show only a dash
in the policies column; a tick marks a rule although a tick means "Drillmaster passed" on the
overview; the step icons are explained only on hover and the page has no key; hover on a list
entry turns it sand, which breaks DESIGN.md's colour rule.

## 3. What the page must make easy to answer

These five questions are Owner's, and they are the acceptance test, with long text:

1. What does this stage do, and how?
2. What do the related stages do?
3. What does the step do?
4. What policies must the work live up to?
5. Is a stage easy to tell from a step?

## 4. The design

One centred column, at most 900px wide (DESIGN.md), everything stacked, nothing side by side.
From the top of the page:

### 4.1 The staged change, when there is one: one line
- 🟧 One line: "Staged: 2 changes to workflow 2.0.0, making 3.0.0 (major)", then where Owner's
  approval stands (for example "Hand-in 2 waits for Owner"), then the switch with two buttons in
  this order: "now", "after the change". The page opens on "after the change".
- 🟧 The line has a disclosure ("the changes"). Opened, it lists each change (what, purpose, level,
  "open work items redo it" or "go through"), where it came from (a retrospective's id, or "Staged
  outside a retrospective."), Drillmaster's review and the experiment once handed in, and the
  warnings ("It doesn't apply: ...", "The workflow moved from A to B under it: ...").
- 🟧 It must not look like a stage: no band, no large number.
- 🟧 Sand (`colors.sand`) appears only when a hand-in waits for Owner (the approval words and the
  line's border). The warnings are bone (`colors.line`), not sand.
- 🟧 The separate line "Workflow 3.0.0, after the staged change" goes. Without a staged change the
  page shows a dim "Workflow 2.0.0" above the stages list.

### 4.2 "Stages": the page's contents
- 🟧 A numbered list headed "Stages", one entry per stage: its number, its name, and its purpose in
  dim text on the same or the next line. A click scrolls to the stage. It holds no steps.
- 🟧 It is part of the column, at the top. There is no left column and no sticky side list.
- 🟧 With a change staged: a new or changed stage carries the small mark "new" or "changed"; a
  removed stage is struck through.

### 4.3 A stage: its band, then an outline of its steps
- 🟧 The band: the stage's number large and dim, its name large, its purpose under the name in
  bone. If the stage has a condition, " Only when <condition>." follows the purpose in dim. The
  band is the only filled surface on the page.
- 🟧 Under the band, one entry per step, closed by default. A closed step is three short lines:

  ```
  [gate]  2.2  run the tests  [marks]                        [icons]  [open]
          Run the full test suite and fix what fails.
          tests, 6 rules; review, 2 rules
  ```

  - Line 1: the gate's symbol, the step's number, its name, the marks of a staged change, then on
    the right the step icons and a chevron that says it opens.
  - Line 2, the caption: the first sentence of the instruction, as plain text (markdown marks
    removed), cut to one line with an ellipsis.
  - Line 3, the policies that apply: each policy by name with its number of rules, in dim text;
    "no policy" in words when the step has none.
- 🟧 The whole closed entry is one button (`aria-expanded`); Enter and Space open it.
- 🟧 Steps are set apart by a hairline (`colors.panelRule`), never by a box each. One box per stage.
- 🟧 The gap between two stages is at least three times the gap between two steps.
- 🟧 A stage has one control, "open all steps" / "close all steps".

### 4.4 An opened step
Opens in place, under its three lines, and stays open until closed. More than one may be open.
- 🟧 Two labelled blocks, one under the other:
  1. "What it does": the instruction in full, as markdown.
  2. "Policies its work must meet": the rules in full, under each policy's name. All rules show;
     there is no second level to open. With no rules: "No policy: the gate alone decides."
- 🟧 A rule is set like a clause: its number hangs in the margin left of its text, as "tests 1",
  "tests 2" (policy name and rule id). No ticks, no bullets. The rule's text is markdown; its
  first sentence is set heavier (weight 600) as the rule's caption. Under the rule, one dim line:
  "Checked by <verified_by>".
- 🟧 The two block labels and a policy's name must not look alike: the labels are the page's dim
  uppercase label style (11.5px, 700, letter-spacing 0.08em); a policy's name is sentence-case
  bone at 15px, weight 700.
- 🟧 A line of text is at most about 65 characters (`max-width: 65ch`) in both blocks.
- 🟧 While an opened step is taller than the screen and being scrolled through, one line stays
  pinned under the page header (52px): "2 build > 2.2 run the tests", on an opaque ground. Not the
  band. No animation driven by the scroll (DESIGN.md).

### 4.5 Symbols, icons and the key
- 🟧 Gate symbols are the overview's (see `ui/workflow/Key.tsx` and `ui/workflow/marks.tsx`):
  always = filled rounded square; only when a condition holds = hollow square; Owner approves =
  the sand diamond drawn exactly as the overview draws it; Drillmaster reviews = filled square
  inside a ring.
- 🟧 Four step icons, 16px, dim, each with its words in a tip (`data-tip`, rendered by
  `ui/workflow/Tip.tsx`) and as `aria-label`: reports ("Reports test result"); sets an input
  ("Sets size (small or large), by Agent: How big is the change?"); may be skipped ("Skippable:
  you decide"); takes a newer workflow ("Updates: takes any newer workflow first"). An icon shows
  only when the step has that fact. They exist in `StepProcess.tsx` today (`Fact`, `factsOf`).
- 🟧 The page has a key, as the overview has (`ui/workflow/Key.tsx`): the gate symbols and the four
  step icons, each with a word. A page lists only the symbols it draws.

### 4.6 A staged change on the page ("after the change")
- 🟧 Marks sit on a closed step's first line, as small outlined words in bone: "new", "changed",
  "moved from 2.3". A step that changed and moved carries both marks, as two marks.
- 🟧 A removed step keeps its place in the outline, struck through and faded, with "was 2.2" in
  place of a number, so no number shows twice. It does not open.
- 🟧 In an opened step, what a text was shows after the new text, struck through and dim, under
  the label "Was". A removed rule shows struck through in its place with the mark "removed"; a new
  rule carries "new". A changed icon is bone, not dim, and its tip ends "(was: ...)".
- 🟧 A removed stage shows as a struck-through band with its steps struck through under it.
- 🟧 "now" shows the workflow as it is, with no marks.

### 4.7 Text is markdown
- 🟧 An instruction and a rule's text render as markdown: paragraphs, ordered and unordered lists,
  inline code, code blocks, emphasis, strong, links (open in a new tab, `rel="noreferrer"`).
- 🟧 Raw HTML in the text is never rendered: it shows as text.
- 🟧 A heading inside the text is set at the label size, below the step's name: it never competes
  with a stage or a step.
- 🟧 A stage's purpose and all names stay plain text.
- 🟧 Add one dependency for it if needed (`react-markdown`, without `rehype-raw`), or write a small
  renderer in `viewer/src/ui/Markdown.tsx`. No other new dependency.

### 4.8 Gone from the page
- 🟧 Tool captures: the list entry and the section. Owner never asked for them. Remove
  `ToolCaptures` from `StepProcess.tsx`. The API still returns `tool_captures`; leave it.
- 🟧 The left column, the two-column step rows, the ticks, the dash for "no policy", the sand
  hover, the half screen of empty space at the bottom (`paddingBottom: '50vh'`).

### 4.9 Widths
- 🟧 The same single column at every width. At 800px wide nothing wraps to less than about 45
  characters a line in the two blocks, and no header wraps to two lines.

## 5. Constraints of this codebase

- StyleX only (`@stylexjs/stylex`), with the tokens in `viewer/src/styles/tokens.stylex.ts`
  (`colors`, `space`, `font`, `shape`). StyleX shorthands do not render here: write
  `borderWidth`/`borderStyle`/`borderColor`, `backgroundColor`, `paddingBlock`/`paddingInline`,
  never `border`, `background`, `padding`.
- Colours carry meaning (DESIGN.md, "Meaning-Only Colour Rule"): sand means Owner's approval or
  what waits on Owner, and nothing else; orange, rose, violet and sky mean measures only. Text is
  bone (`colors.line`) or dim (`colors.dim`) on the ground (`colors.ground`).
- The data: `api.workflowPage(projectId, at)` in `viewer/src/api.ts`, types in
  `viewer/src/types.ts` (`WorkflowPageStage`, `WorkflowPageStep`, `StepProcess`, `AfterStage`,
  `AfterStep`, `RemovedStage`, `StagedBand`). `page.stages` is the workflow now; `page.after` is
  the workflow after the staged change (`after.stages`, `after.removed_stages`,
  `after.workflow_version`), null when nothing is staged; `page.staged` is the band's data. The
  page already updates live (`usePolled` with the project's stream); keep that.
- Keep these `data-testid`s where the element still exists: `staged-band`, `staged-change`,
  `staged-approval`, `stage-steps`, `stage-purpose`, `stage-mark`, `step-line`, `step-mark`,
  `step-removed`, `step-fact` (with `data-fact`), `step-process` (the "What it does" block),
  `step-policies`, `policy-name`, `rule`, `stage-removed`, `process-body`. New ones:
  `stages-list`, `step-caption`, `step-applies`, `rule-number`, `rule-checked-by`, `process-key`,
  `reading-line`.
- Accessibility: every symbol and icon is reachable with Tab and shows its tip on focus as on
  hover, with a 2px bone focus ring (DESIGN.md). The stage is a `section` with
  `aria-label="stage 2, build"`; a step is a list item with `aria-label="step 2.2, run the tests"`.
- All commands run in `server/`: `npm run typecheck`, `npm test` (vitest, 394 pass and 4 are
  skipped today), `npm run test:viewer` (Playwright, 29 pass today, on the wordy demo workflow), `npm run bundle` (builds and
  writes `server/bundle`, which is committed and which the plugin runs). All three test commands
  must be green at every commit. One test was flaky before this work: "answers on the second
  attempt when the first stalls" in `test/unit/claude-reviewer.test.ts`; name it if it fails.
- Commit messages follow the log's style (`feat(viewer): ...`), in plain words.

## 6. Build steps (one commit each)

1. 🟩 **Wordy content first.** Built (do not redo it). The viewer tests' demo workflow
   (`server/test/viewer/global-setup.ts`: `RUN_THE_TESTS`, `DESCRIBE_THE_PR`, `OWNER_APPROVES`,
   `TEST_RULES` with 5 rules, `PR_RULES` with 4) and the sandbox seed
   (`server/scripts/sandbox-seed.json`: 7 steps, `tests` with 5 rules, `review` with 4) carry
   instructions of several sentences with a markdown list and rules of 2 to 4 sentences. Every
   name, number, gate and rule id is as before, and each first sentence is the old short text, so
   it is the caption. The page as built shows this text raw (no markdown yet) and breaks as
   section 2 describes: that is the starting point.
2. 🟧 **Markdown.** `viewer/src/ui/Markdown.tsx` and a unit test: a list, inline code, emphasis,
   a heading at label size, and an HTML tag shown as text.
3. 🟧 **The page's frame.** `views/ProcessPage.tsx`: one 900px column; the "Stages" list; the
   key; no left column, no tool captures, no bottom padding.
4. 🟧 **Stages and steps.** `views/workflow/StepProcess.tsx`: the band, the closed step (three
   lines), the opened step (two blocks, clause numbers, "Checked by"), "open all steps", the
   pinned reading line. A step named in the address opens and scrolls into view:
   `#/p/<id>/process?step=<guid>` (`viewer/src/router.ts`, `App.tsx`).
5. 🟧 **The staged change.** `views/workflow/StagedBand.tsx` as one line with its disclosure; the
   marks of 4.6; no sand but for what waits on Owner.
6. 🟧 **Tests.** `server/test/viewer/viewer.spec.ts`, replacing the process page's tests:
   - the "Stages" list holds the stages with what each does, and no steps;
   - a closed step shows its caption and the policies that apply with their rule counts;
   - a step opens to both blocks, markdown rendered as elements, rules numbered "pr 1.1";
   - "open all steps" opens every step of that stage only;
   - the pinned line names the open step once its head has scrolled out;
   - the page shows no tool captures and has a key naming each symbol it draws;
   - a staged change marks the closed line; a removed step shows no live number; what a text was
     shows only in the opened step; the switch "now" removes every mark;
   - no element on the page is sand unless a hand-in waits for Owner;
   - the overview still shows no staged change and no step in full (keep that test).
   `server/test/viewer/screens.spec.ts`: screenshots of the page closed, one step open, and
   staged, each at 800px and 1440px wide, into `server/test-results/screens/`.
7. 🟧 **Docs.** `DESIGN.md` (the process page's parts: stages list, closed step, opened step,
   clause numbers, the four step icons in the key); `README.md` (the "Process" bullet in the
   viewer section); `server/test/viewer/blind-read.md` (the process screens);
   `docs/plans/round-10.md` (turn build step 6c's squares green as built). Then `npm run bundle`.

## 7. Acceptance

- 🟧 `npm run typecheck`, `npm test` and `npm run test:viewer` green in `server/`.
- 🟧 With the wordy demo workflow, at 800px and at 1440px wide, each of the five questions in
  section 3 is answered without scrolling back up and without hovering:
  1. the band gives the stage's purpose, and its closed steps give the how;
  2. the "Stages" list gives every stage's purpose;
  3. the caption says what a step is about, and opening it gives the instruction in full;
  4. the closed step names the policies that apply, and opening it gives every rule, numbered;
  5. a stage is a band and a step is a line: a screenshot shrunk to a quarter of its size still
     shows which is which.
- 🟧 A stage with every step closed is at most about one screen tall (900px) with up to six steps.
- 🟧 An opened step with 6 rules of 4 sentences each: no line longer than about 65 characters, no
  empty column, and the pinned line names the step all the way down.
- 🟧 No tool captures, no left column, no tick, no sand except for a waiting hand-in.
- 🟧 The screenshots of build step 6 are attached to the PR and looked at before it is called done.

## 8. How to see it

- `cd server && npm run bundle`.
- A sandbox with a workflow to read (its own home; it never touches a real project):
  `node server/scripts/sandbox.mjs create <dir> --seed`, then
  `DRILLMASTER_HOME=<dir>/home DRILLMASTER_BROWSER=none node server/bundle/cli.js open-viewer --project <dir>/project`
  prints the viewer's address. Stop it with `node server/scripts/sandbox.mjs stop <dir>`.
- For development with reload: `npm run viewer:dev` in `server/`.

## 9. Sample text to build against

An instruction:

```markdown
Run the full test suite before anything is shown to Owner. A change that has not been run is not
a change we can talk about.

1. Run `npm test` from `server/`.
2. If a test fails, fix the cause, not the test.
3. Run it again until it is green twice in a row: a test that passes once and fails once is a
   finding of its own.

Report the last run's summary line. **Never** report a run you did not make in this session.
```

A rule:

```markdown
Every bug fix comes with a test that failed before the fix. The test must fail for the reason the
bug was reported, not for a missing import or a typo. If the bug cannot be reproduced in a test,
say why in the PR and show the manual steps instead; Drillmaster then judges the steps.
```
