---
name: retrospective
description: Runs a Drillmaster workflow retrospective that Owner called for. It looks at what has happened since the last retrospective, and it changes nothing. Drillmaster returns a summary built from the log at once (work items, rejections, skips, Owner's words, each workflow version's scoreboard and note, what is staged, complaints about its tools, and Agent's post mortems); Agent digs into the records behind it with query_logs, analyses it with Owner, proposes changes, and records the analysis and proposals. It ends by offering staging (/drillmaster:stage-workflow-change). Use when Owner asks for a retrospective, a retro, or what has happened since the last one.
---

# Workflow retrospective

A retrospective looks at what has happened since the last one. Owner calls for it; Drillmaster
gives the facts, and you do the analysis and the proposals, with Owner. It changes nothing:
changing the workflow is its own flow, apart from the retrospective, with
`/drillmaster:stage-workflow-change` and `/drillmaster:commit-workflow-changes`. You don't decide
for Owner.

**Every Drillmaster text field is markdown.** What you write in a report, a reason, a summary, a
post mortem, an analysis or the workflow is read as markdown: use paragraphs, lists, `code` for
paths, commands and names, and **bold** for what matters. Names, references and values stay plain.

## Steps

1. **Run it:** `workflow_retrospective({})`. It returns at once with a summary built from the log:
   - the work items delivered, abandoned, stopped and still open;
   - gate rejections per step and per rule (an Owner rejection counts by step only: Owner judges the
     whole step), and skips per step;
   - Owner's words on work items, and the words Drillmaster left undecided;
   - each workflow version applied since the last retrospective, and the current one, with its
     **scoreboard** (each measure on it against the version before, and the steps where rejections
     and the measures' occurrences fell) and its **note** (what Owner expected from it);
   - what is staged, complaints about Drillmaster's tools, and your post mortems.

   A retrospective can run at any time, and it leaves a staged change as it is.
2. **Give Owner the summary in brief:** what stands out, not every line.
3. **Analyse it with Owner**, as long as Owner wants. Dig into what stands out with
   `query_logs`, `work_item_find` and `work_item_status`: read the records behind a number before
   you explain it. The summary's `query` gives the two filters to use: `retro` (the time it
   covers) and `retro_items` (every record of the work items it counts). Where the data is:
   - what came in, got done, abandoned or stopped: `{retro, kinds: ["item"]}`;
   - each version applied since: `workflow_get({version})`, and `{view: "measures", versions: [v]}`;
   - rejections by rule, then their whys: `{retro_items, kinds: ["gate_verdict"], accepted: false,
     view: "counts", count_by: "rule"}`, then the same in `view: "records"`;
   - what Agent handed in at a step: `{kinds: ["gate_submitted"], items: [k], steps: ["1.2"]}`;
   - skips and their whys: `{retro, kinds: ["skip"]}`;
   - Owner's words: `{retro, kinds: ["owner_words"], roles: ["input"], after_delivery: false,
     view: "counts", count_by: "item"}`, the words with `view: "records"`, corrections after
     delivery with `after_delivery: true`, answers with `roles: ["answer"]`, and Drillmaster's own
     questions with `kinds: ["owner_question"]`;
   - the judged measures' occurrences: `{retro_items, kinds: ["measures_judged"]}`, then
     `{ids: [...]}` for the events they name;
   - your reports: `{retro, kinds: ["report"], report_kinds: ["impediment", "better_way"]}`;
   - your post mortems in full: `{retro, kinds: ["post_mortem"], full: true}`;
   - cost: `{view: "measures", retro_items, sort_by: "agent_cost_per_item"}`, and the reviewer's
     `{retro, kinds: ["reviewer_call"], view: "counts", count_by: "review_kind", sum: "cost"}`;
   - tools that fail: `{retro, kinds: ["tool_call"], failed: true, view: "counts", count_by:
     "tool"}`, and `{retro, kinds: ["complaint", "take_up_refused", "labels_needed"]}`;
   - where time went: `{view: "measures", retro_items}`, then one item's records in time order;
   - what changed in the workflow and what Owner sent back: `{retro, kinds: ["workflow_version",
     "staging"], full: true}` (without `full`, a version gives only its `edit_count`);
   - the last retrospectives: `{kinds: ["retrospective"], newest_first: true, limit: 2}`;
   - labels Drillmaster disagreed with: `{retro, kinds: ["labels"], accepted: false}`;
   - stops, take-overs and refused take-ups: `{retro, kinds: ["holding"]}`;
   - a conversation: `{sessions: [s], kinds: ["owner_words", "agent_message"], from, to}`. Say what you see and why, ask what you need to know, and propose changes to the
   workflow, each naming what it is about (`step 1.2`, `rule pr 1.1`, ...). A proposal that names
   a `tool` is feedback on Drillmaster itself, which the workflow can't change. Stage nothing,
   and call no `workflow_stage` here.
4. **Record your analysis and proposals** once the talk is done:
   `workflow_retrospective({retro_id, analysis, proposals: [{refs, text}]})`, with what you and
   Owner concluded. Recording again replaces them. `workflow_retrospective({retro_id})` reads a
   retrospective back, as it is recorded; the viewer's retrospectives tab shows it.
5. **Offer staging.** Ask Owner: "Shall I open staging?" Don't say "change the workflow" in that
   question, and name no change in it.
   - A yes loads `/drillmaster:stage-workflow-change` in this session. That yes stages no change:
     there, each change is staged only on Owner's yes to that change. A yes Owner gave during this
     talk to one specific change still counts for that change.
   - A no ends the retrospective. Owner can start staging at any time later.
