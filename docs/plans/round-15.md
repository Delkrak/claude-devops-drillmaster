# Round 15: every Drillmaster text field is markdown (issue #32, and #31)

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟧 not built, new or
changed since the version Owner last saw; 🟩 built.

## Context

Owner: "i want all fields to be markdown renderable, we need to include description that all
drillmaster fields are markdown :)"

Round 10 made the Process page render step instructions and rules as markdown, with a safe parser
of its own (`server/viewer/src/ui/markdownParse.ts`: paragraphs, headings, lists, inline code,
fenced code, bold, italic, http, https and mailto links; raw HTML stays text). Every other field
is still shown as one flat paragraph, and nothing tells Agent or the reviewer that a field may be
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

An independent agent reviewed the version of this plan Owner saw first; what it found is marked
🟧 below.

## What the fields are, and where they show today

Prose fields (markdown from this round on). "Viewer" is where the viewer shows it today; "plain"
means a flat paragraph or a span, "md" means round 10's renderer.

| Field | Written by | Viewer today | Handed out |
|---|---|---|---|
| step instruction | workflow_stage ops | Process page: md; caption: first sentence | Agent (quote block), reviewer (labelled line) |
| rule text, rule's verified_by (also `change_rule.text`) | workflow_stage ops | Process page: rule md, "Checked by" plain | Agent and reviewer, list item with "Verified by" after it |
| stage purpose | workflow_stage ops | Process page band: plain | Agent, after the stage name on one line |
| step report items | workflow_stage ops | Process page step: tooltip | Agent, inside the gate's JSON placeholder |
| input instruction, option descriptions | workflow_stage ops | Process page step: one joined plain line | Agent and reviewer, with "Options:" after it |
| objective (`set_objective.text`), measure definition | retrospective setup, ops | definition: measure key tooltip; objective: not shown | Agent (workflow_get), reviewer (post mortem) |
| work item description | work_start | item title, items list row (cut on the server to its first sentence) | Agent (work_status), reviewer |
| gate hand-in text, self-check evidence | work_gate | item page step: plain | reviewer (as JSON) |
| reviewer verdict why | reviewer | item page step: plain | Agent (tool result) |
| reports: text, why, chosen, asked, answer | work_report | item page step: text only, plain | reviewer, retrospective |
| skip why | work_skip | item page step: plain, made a sentence | reviewer |
| input why, explanation | work_input, work_gate, reviewer | not shown | reviewer |
| delivery summary, added step text and why | work_deliver, work_report | item page delivery: plain | retrospective |
| post mortem keep, change (Agent's and Drillmaster's) | work_post_mortem, reviewer | item page delivery: plain | retrospective |
| experiment reflections | work_post_mortem | not shown | retrospective |
| measure occurrence why, placed_why (also late measures) | reviewer post mortem | item page marks: plain | retrospective |
| staged change one-liner, purpose | workflow_stage | Changes page, staged band: plain | Agent (show) |
| hand-in review, does_not_apply, experiment_problem, approval note | Drillmaster | staged band: plain | Agent (show, hand_in) |
| experiment purpose | Drillmaster | staged band: plain | Agent (step, retrospective) |
| experiment hypothesis | Drillmaster | not shown | Agent (step, retrospective) |
| complaint text (an Owner prompt with its why), problem summary | post mortems, reviewer | Drillmaster page: plain | none |
| Owner's words (prompts), Owner questions, answers, answer notes, `owner_commented.comment` | Owner, Drillmaster | item page marks: quoted plain | Agent (work_status), reviewer |
| retrospective findings (opening; should, did, why, keep, improve) | Drillmaster | not shown | Agent (workflow_retrospective run) |

Not prose, and staying literal: ids, refs ("1.2", "pr 1.1"), versions, enums, input values,
`if` conditions, tool capture commands and keep pipelines, the PR or branch, artifact paths, kept
command output and the tool-call lines (monospace already). 🟧 Also names that are keys: policy
names (no spaces), input names (used in `if`), measure names (used by `change_measure` and the
objective), the work item's issue (the key `work_resume` finds it by), and a report's `by` (who
decided).

No viewer page shows retrospectives, Owner's questions, the objective, experiment hypotheses or
experiment reflections today.

## Decisions (Owner's answers wanted; my recommendation first)

- 🟧 **One renderer everywhere.** Round 10's parser is used for every prose field on every page,
  in the size and colour of where it stands (today it forces 14px and 65ch). No second parser. Its
  parsing and plain-text code moves to a module with no React in it, so the server uses the same
  code (see the next decision); the viewer's `Markdown` component renders what it parses.
- 🟧 **Where only one line fits, the markdown is stripped to plain text.** Item list rows, the
  Changes list row, step captions, tooltips (`title` and the workflow page's tips) and SVG labels
  on the workflow page cannot hold markdown: they show the text with its marks taken off
  (`**x**` reads x, `[a](url)` reads a, a code span keeps its words), as the closed-step caption
  already does. The opened row or the detail shows the full markdown. The items list's summary is
  cut on the server, so the server strips the description to plain text first and then takes its
  first sentence (today a description starting `## Problem` or `- first` shows that raw).
  Alternative: show the raw markdown there.
- 🟧 **One-line fields render inline only, and the server keeps them one line.** Stage and step
  names, a staged change's one-liner and the complaint group summary get code spans, bold, italic
  and links, never headings, lists or code blocks. They land in headings and commit subjects, so
  the server refuses a line break in them (with a test each). Their descriptions say "markdown, one
  line". The names that are keys (above) stay literal: no markdown there. Drillmaster's undecided
  why stays one line too.
  Alternative: every name stays plain text.
- 🟧 **No raw HTML, ever.** Kept from round 10: HTML is shown as the text it is; links open only
  for http, https and mailto (as today); any other link shows its label only (today it shows the
  raw `[bad](javascript:...)`, and that test changes); an image shows its alt text (today it shows
  "!" and a link). Tests feed every page `<script>`, `<img onerror>`, `<iframe>`, and links to
  `javascript:`, ` javascript:`, `&#106;avascript:`, `data:`, `//evil`, `HTTPS:` and a URL with a
  line break in it, and check none becomes an unsafe element; a test checks the viewer has no
  `dangerouslySetInnerHTML`.
- 🟧 **The renderer learns two things Agent writes often**: a nested list (one level deeper,
  indented two or more spaces under an item, which flattens today) and a quote (`> ...`), which
  Owner's words use. An ordered list keeps the number it starts at. Tables stay text. The Process
  page's caption still finds the first sentence when the text starts with a quote or a nested
  list.
- 🟧 **What Drillmaster hands to Agent and the reviewer keeps the markdown whole.** One helper,
  `field(label, text)`: a one-line field stays inline as today; a field with more than one line
  goes on the lines below its label, indented, with nothing after it. So "Verified by" and
  "Options" become sub-items of their own, a stage purpose and an Owner-approved-once note stand
  in their own paragraph (`work.ts` joins them with a blank line, not a space), and quoted or
  bracketed fields (purpose, hypothesis, objective in the retrospective) are quoted only when one
  line. Each prompt and tool result builder gets a test with a multi-line field: `render.ts`,
  `review.ts`, `questions.ts`, `retro.ts`, `judgedMeasures.ts`, `drillmasterPage.ts` and the tool
  results in `app.ts`. The hand-in to the reviewer stays JSON.
- 🟧 **The reviewer is told.** One line in every reviewer prompt (gate, skip, staged hand-in,
  post mortem, late measures, inputs, retrospective) and in the complaint grouping prompt (whose
  summary is one line): "Every text field is markdown. Write your why in markdown too, short: a
  sentence, or a short list." The answer templates that say "one sentence", "one or two
  sentences" or "plain words" change with it. A line break inside a JSON string must be written
  `\n`; since a reviewer may write a raw one, reading its answer accepts raw line breaks inside
  strings (today that answer is refused), with a test. Its why shows on the item page as markdown.
- 🟧 **Every description says it.** Each prose argument's schema description says "Markdown." (or
  "Markdown, one line."), including those inside `items` that have no description today; each tool
  description that takes prose ends with "Text fields are markdown: lists, `code` for paths and
  commands, **bold** for what matters."; the workflow op reference says which op fields are
  markdown (instruction, purpose, rule, `change_rule.text`, verified_by, report items, option
  descriptions, input instruction, definition, `set_objective.text`), and that an instruction and
  a rule start with one sentence that sums them up (the Process page's caption). A report's
  `chosen` is prose; its `by` is literal. Literal arguments say nothing new.
- 🟥 **The skills and the README say it once**: "Every Drillmaster text field is markdown." with
  the same short list, in the README's tools section and in each skill that has Agent write to
  Drillmaster (setup, retrospective, work).
- 🟥 **No new pages.** Retrospective findings and Owner's questions have no page of their own
  today; they stay markdown in the data and in what Agent gets, and a page for them is a later
  issue if Owner wants one. 🟧 The same holds for the objective, experiment hypotheses and
  experiment reflections, which no page shows today.
  Alternative: add a retrospectives page and a questions page in this round.
- 🟥 **Issue #31 is closed by the same PR** ("Closes #31, closes #32"), since its field list and
  notes are part of this round. Neither issue is closed before Owner says which.
  Alternative: close #31 now as a duplicate of #32.

## Build order (tests first; each phase is one commit, with the bundle rebuilt)

1. 🟧 Renderer: unit tests for nested lists, quotes, ordered start, inline-only mode, plain-text
   stripping, the caption with a leading quote or nested list, images, and every unsafe link and
   HTML case above; then the React-free parse module, and `Markdown` with `inline` and `plain`
   modes, taking its size from where it stands.
2. 🟧 Viewer: a second viewer fixture project, built through the tools like `reviewed-run.json`,
   whose every shown prose field holds long, wordy markdown (a heading, a nested list, a code
   block, a link, inline code, bold), and a viewer spec that checks each page renders it as
   elements (work items list, work item page at every depth, workflow page, Process page with a
   staged change, Changes page, Drillmaster page); existing text assertions are updated where the
   markdown changes them. Then every field in the table goes through `Markdown`, and lines and
   tooltips through plain text, fixing what wraps them: `Para`, `Quote`, `DetailPara` and the item
   description are `<p>` (a `div` can't sit in them), `Quote` adds curly quotes around a block,
   `asSentence` appends a full stop after a list or code block, and the staged band writes
   `{change}: {purpose}` on one line. The items list's summary is cut from plain text on the
   server.
3. 🟧 Handed out: tests with multi-line markdown in each prompt and tool result builder named
   above, and for one-line fields refusing a line break; then `field()`, the builders, the
   refinements, the reviewer's line, its templates, and reading a reviewer answer with raw line
   breaks.
4. 🟧 Descriptions: a unit test with an explicit list of JSON paths into `TOOLS`, prose and
   literal, checking every prose path's description says markdown and no literal one's does, and
   that the op reference names each prose op field; then the descriptions, the op reference, the
   skills and the README.
5. 🟧 Version: the next after the stack below it (0.13.0 if #33 lands as 0.12.0; the branch is
   on main's 0.9.0 until it merges the stack), `npm run bundle`, the plans README row.

## Verification

- 🟥 Typecheck, the full suite, the viewer tests and `npm run bundle` (fingerprint).
- 🟥 Screenshots of every page at 800 and 1440 wide with the wordy fixture, in the PR.
- 🟥 A sandbox for Owner (`--reviewer claude`), with a test guide: a work item whose hand-in,
  reports and post mortem are written in markdown, and a staged change with a markdown purpose.

## Stacking

🟧 The PR stacks on the open stack (#28 <- #29 <- #33): the branch merges the top of the stack,
its base is that branch, and `gh stack link` adds it. Owner merges bottom-up.
