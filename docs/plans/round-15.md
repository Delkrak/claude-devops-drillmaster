# Round 15: every Drillmaster text field is markdown (issue #32, and #31)

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟧 not built, new or
changed since the version Owner last saw; 🟩 built.

## Context

Owner: "i want all fields to be markdown renderable, we need to include description that all
drillmaster fields are markdown :)"

Round 10 made the Process page render step instructions and rules as markdown, with a safe parser
of its own (`server/viewer/src/ui/markdownParse.ts`: paragraphs, headings, lists, inline code,
fenced code, bold, italic, https and mailto links; raw HTML stays text). Every other field is
still shown as one flat paragraph, and nothing tells Agent or the reviewer that a field may be
markdown, so they write walls of text (`(1) ...; (2) ...`, bare paths).

Issue #31, filed from Owner's account just before #32, asks for the descriptions half: the MCP
input schemas, the plugin's skills and the reviewer prompts should invite markdown (paragraphs,
lists, `code` for paths, commands and symbols, **bold** for key points). It says the viewer
already renders every prose field as markdown; on main only the Process page's instructions and
rules are. Its field list, its reviewer outputs (gate why, measure occurrence why, placed_why,
hand-in review, complaint group summary) and its notes (kept output and tool-call lines stay
literal; an instruction and a rule start with a one-sentence summary for the caption) are all in
this plan.

Outcome: whatever Agent, the reviewer or Owner writes in a Drillmaster text field reads as
markdown on every page that shows it, and every tool, schema, skill and the README says so.

## What the fields are, and where they show today

Prose fields (markdown from this round on). "Viewer" is where the viewer shows it today; "plain"
means a flat paragraph or a span, "md" means round 10's renderer.

| Field | Written by | Viewer today | Handed out |
|---|---|---|---|
| step instruction | workflow_stage ops | Process page: md; caption: first sentence | Agent (quote block), reviewer (inline) |
| rule text, rule's verified_by | workflow_stage ops | Process page: rule md, "Checked by" plain | Agent and reviewer, inline in a list item |
| stage purpose | workflow_stage ops | Process page band: plain | Agent, inline after the stage name |
| input instruction, option descriptions | workflow_stage ops | Process page step: one joined plain line | Agent and reviewer, inline |
| objective, measure definition | retrospective setup, ops | measure key: tooltip | Agent (workflow_get), reviewer (post mortem) |
| work item description | work_start | item title, items list row: plain | Agent (work_status), reviewer |
| gate hand-in text, self-check evidence | work_gate | item page step: plain | reviewer (as JSON) |
| reviewer verdict why | reviewer | item page step: plain | Agent (tool result) |
| reports: text, why, chosen, by, asked, answer | work_report | item page step: text only, plain | reviewer, retrospective |
| skip why | work_skip | item page step: plain | reviewer |
| input why / explanation | work_input, work_gate | not shown | reviewer |
| delivery summary, added step text and why | work_deliver, work_report | item page delivery: plain | retrospective |
| post mortem keep, change, experiment reflections | work_post_mortem | item page delivery: plain | retrospective |
| measure occurrence why, placed_why | reviewer post mortem | item page marks: plain | retrospective |
| staged change one-liner, purpose | workflow_stage | Changes page, staged band: plain | Agent (show) |
| hand-in review, approval note, experiment hypothesis | Drillmaster | staged band: plain | Agent (show, hand_in) |
| complaint text, problem summary | post mortems, reviewer | Drillmaster page: plain | none |
| Owner's words (prompts), Owner question, answers | Owner, Drillmaster | item page marks: quoted plain | Agent (work_status), reviewer |
| retrospective findings (should, did, why, keep, improve) | Drillmaster | not shown | Agent (workflow_retrospective run) |

Not prose, and staying literal: ids, refs ("1.2", "pr 1.1"), versions, enums, input values,
`if` conditions, tool capture commands and keep pipelines, the PR or branch, artifact paths, kept
command output and the tool-call lines (monospace already).

No viewer page shows retrospectives or Owner's questions on their own today: retrospective
findings go only to Agent, and Owner's questions show only as quoted words on a work item step.

## Decisions (Owner's answers wanted; my recommendation first)

- 🟧 **One renderer everywhere.** Round 10's `Markdown` component is used for every prose field
  on every page, in the size and colour of where it stands (today it forces 14px and 65ch). No
  second parser.
- 🟧 **Where only one line fits, the markdown is stripped to plain text.** Item list rows, the
  Changes list row, step captions, tooltips (`title` and the workflow page's tips) and SVG labels
  on the workflow page cannot hold markdown: they show the text with its marks taken off
  (`**x**` reads x, `[a](url)` reads a, a code span keeps its words), as the closed-step caption
  already does. The opened row or the detail shows the full markdown.
  Alternative: show the raw markdown there.
- 🟧 **Single-line fields render inline only.** The work item's issue and description head,
  stage, step, policy, measure and input names, and a staged change's one-liner get code spans,
  bold, italic and links, never headings, lists or code blocks (a line break is a space). Their
  descriptions say "markdown, one line".
  Alternative: names stay plain text, being names.
- 🟧 **No raw HTML, ever.** Kept from round 10: HTML is shown as the text it is; links open only
  for https and mailto (other links show their label); images are not rendered (their alt text
  shows). A test feeds every page `<script>`, `<img onerror>`, `javascript:` links and an
  `<iframe>`, and checks none becomes an element; a test checks the viewer has no
  `dangerouslySetInnerHTML`.
- 🟧 **The renderer learns two things Agent writes often**: a nested list (one level deeper,
  indented two or more spaces under an item, which flattens today) and a quote (`> ...`), which
  Owner's words use. An ordered list keeps the number it starts at. Tables stay text.
- 🟧 **What Drillmaster hands to Agent and the reviewer keeps the markdown whole.** A one-line
  field stays inline as today; a field with more than one line goes under its list item, indented,
  so its lists and code blocks stay part of it instead of breaking the list around them (the step
  instruction keeps its quote block). The hand-in to the reviewer stays JSON.
- 🟧 **The reviewer is told.** One line in the gate, skip, staged hand-in and post mortem
  prompts, and in the complaint grouping prompt (whose summary is one line): "Every text
  field is markdown. Write your why in markdown too, short: a sentence, or a short list." Its why
  shows on the item page as markdown.
- 🟧 **Every description says it.** Each prose argument's schema description says "Markdown." (or
  "Markdown, one line."); each tool description that takes prose ends with "Text fields are
  markdown: lists, `code` for paths and commands, **bold** for what matters."; the workflow op
  reference says instruction, purpose, rule, verified_by, definition and hypothesis are markdown,
  and that an instruction and a rule start with one sentence that sums them up (the Process page's
  caption). Literal arguments say nothing new.
- 🟧 **The skills and the README say it once**: "Every Drillmaster text field is markdown." with
  the same short list, in the README's tools section and in each skill that has Agent write to
  Drillmaster (setup, retrospective, work).
- 🟧 **No new pages.** Retrospective findings and Owner's questions have no page of their own
  today; they stay markdown in the data and in what Agent gets, and a page for them is a later
  issue if Owner wants one.
  Alternative: add a retrospectives page and a questions page in this round.

- 🟧 **Issue #31 is closed by the same PR** ("Closes #31, closes #32"), since its field list and
  notes are part of this round. Neither issue is closed before Owner says which.
  Alternative: close #31 now as a duplicate of #32.

## Build order (tests first; each phase is one commit)

1. 🟧 Renderer: unit tests for nested lists, quotes, ordered start, inline-only mode, plain-text
   stripping, and the HTML cases; then `Markdown` takes `inline` and `plain` modes and its size
   from where it stands.
2. 🟧 Viewer: a viewer spec that loads a fixture whose every prose field holds long, wordy
   markdown (a heading, a nested list, a code block, a link, inline code, bold) and checks each
   page renders it as elements (work items list, work item page at every depth, workflow page,
   Process page with a staged change, Changes page, Drillmaster page); then switch every field in
   the table to `Markdown`, and lines and tooltips to plain text.
3. 🟧 Handed out: `render.test.ts` and `review.test.ts` cases with multi-line markdown in an
   instruction, a rule, a purpose and an input instruction; then the indent helper in `render.ts`
   and `review.ts`, and the reviewer's line.
4. 🟧 Descriptions: a unit test that walks `TOOLS` and checks every prose property's description
   says markdown and no literal property's does; then the descriptions, the op reference, the
   skills and the README.
5. 🟧 Version 0.13.0 (after #27's 0.12.0), `npm run bundle`, the plans README row.

## Verification

- 🟧 Typecheck, the full suite, the viewer tests and `npm run bundle` (fingerprint).
- 🟧 Screenshots of every page at 800 and 1440 wide with the wordy fixture, in the PR.
- 🟧 A sandbox for Owner (`--reviewer claude`), with a test guide: a work item whose hand-in,
  reports and post mortem are written in markdown, and a staged change with a markdown purpose.

## Stacking

The PR stacks on the open stack (#28 <- #29 <- #27's PR): the branch merges the top of the stack,
its base is that branch, and `gh stack link` adds it. Owner merges bottom-up.
