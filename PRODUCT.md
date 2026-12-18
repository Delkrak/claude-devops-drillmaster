# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Owner: the CEO who runs a project with Agent (Claude Code) under Drillmaster. Owner needs clarity
of the process, and the ability to drill down and solve problems. Owner opens the viewer after a
work item, around a workflow retrospective or a workflow change, and when something feels off. Owner is easily
overloaded by a lot of information at once.

## Product Purpose

Drillmaster makes an AI process with checks and balances, so that it is followed and reliable, and
so it can be optimized and improved reliably too. Humans struggle with this. The viewer gives Owner
clarity of that process: whether it works, what happened, and where it goes wrong.

Success: Owner sees whether Drillmaster works for them at a glance, and can drill down from
"something is off" to the cause.

## Positioning

The process improves itself from wherever Owner had to step in, and every workflow version keeps a
scoreboard of how work went on it.

## Operating Context

- One project at a time, with hundreds of work items (each delivered as a PR) and many workflow
  retrospectives over the coming months.
- Owner works with Agent in Claude Code. A work item moves through work stages and steps, each
  ending in a gate that Agent, Drillmaster or Owner judges.
- Owner decides gates and proposals in Owner's own words, inside Claude Code; Drillmaster reads
  them and only informs and reminds. The viewer is for
  looking, for now; deciding in the viewer comes later, once the process works.
- Owner asks Agent in plain words ("resume the login one", "what waits for me"); Agent finds the
  work items and the parts of the workflow with its own tools, `work_item_find` and
  `workflow_find`, reads any work item with `work_item_status` by its key, and queries everything
  Drillmaster recorded with `query_logs`.
- Solving a problem from the viewer means one of three things:
  - finding the cause: the step, rule or moment where it went wrong, and why;
  - changing the workflow (staged, then committed by Owner's approval of the version it makes),
    often from a retrospective's proposal;
  - seeing what to fix in Drillmaster itself.

## Capabilities and Constraints

- Served locally per project by the project's Drillmaster server (`drillmaster open-viewer`, `/drillmaster:open-viewer`); one project
  per viewer.
- Look-only for now: no decisions are taken in the viewer.
- What Owner comes to do, as stories:
  - Is it working? Whether Owner steps in less than before, and since which change.
  - What happened to a work item, found by its key? The steps it went through, the ones it skipped
    and why, and where Owner stepped in; for one Owner had abandoned, where it stopped and why;
    for an open one whose work was stopped, when and why, and which sessions took it over.
  - What does the work cost? The tokens Agent and Drillmaster spent on a work item, by model and
    kind, and what they cost at list price; and the project's total over its work items.
  - What does Agent do? The steps a bug goes through, and the steps a feature goes through.
  - Did the change help? What changed in the workflow since the last retrospective, and whether
    that worked.
  - What is wrong in Drillmaster? The complaint about Drillmaster itself that is heard most.
- Terms: Owner, Agent, Drillmaster, work item (found by its key, such as KEE-12, and named by its
  title), work stage, work step, work gate, work policy and rule, work item label, Owner input,
  friction, workflow retrospective (a summary from the log, Agent's analysis and proposals),
  workflow change (staged, then committed, with a note), a version's scoreboard.
- Undecided: when the viewer starts letting Owner act.

## Evidence on Hand

- Simulation runs in `server/test/sim/runs/`, for example
  `2026-11-11T23-36-24-pipeline-bugs-and-features-llm-1` (8 bugs and features, 3 retrospectives)
  and `2026-11-11T23-37-22-phases-update-llm-1` (3 work items in two sittings each).
- No real customer project yet; nothing may be presented as one.

## Product Principles

- Clarity first: each view answers one question at a glance, and the details wait until asked for.
- Drill down, don't spread out: from the whole to the cause, one step at a time.
- Every claim traces back to what happened: a sentence links to the work or verdict behind it.
- Checks and balances stay visible: who judged what, by which rule, and why.

## Accessibility & Inclusion

Owner is easily overloaded: keep each screen to what its question needs, and few choices per
decision point.
