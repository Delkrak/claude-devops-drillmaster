---
name: retrospective
description: Runs a Drillmaster workflow retrospective that Owner called for. It looks at what has happened since the last retrospective and proposes changes, and it changes nothing. Drillmaster's findings come from the post mortems, work reports, Owner's inputs and the measures (including the ones the workflow defines, and where each occurred); its improve entries are its proposals. Owner and Agent talk them through, and it ends by offering staging (/drillmaster:stage-workflow-change). Use when Owner asks for a retrospective, a retro, or what has happened since the last one.
---

# Workflow retrospective

A retrospective looks at what has happened since the last one and proposes changes. Owner calls for
it, and Drillmaster finds. It changes nothing: changing the workflow is its own flow, apart from the
retrospective, with `/drillmaster:stage-workflow-change` and `/drillmaster:commit-workflow-changes`.
You don't edit Drillmaster's findings, and you don't decide for Owner.

**Every Drillmaster text field is markdown.** What you write in a report, a reason, a summary, a
post mortem or the workflow is read as markdown: use paragraphs, lists, `code` for paths, commands
and names, and **bold** for what matters. Names, references and values stay plain.

## Steps

1. **Run it:** `workflow_retrospective({})`. It can take a few minutes, and it gives Drillmaster's
   findings only. A retrospective can run at any time, and it leaves a staged change as it is.
2. **Show Owner the findings as they are:**
   - the opening: how the workflow versions applied since the last retrospective did, and what is
     staged and not applied yet;
   - what should have happened, what happened, why, what to keep and what to improve, each with
     what it names (`step 1.2`, `rule pr 1.1`, ...). The improve entries are Drillmaster's
     **proposals**. An entry that names a `tool` is feedback on Drillmaster itself, which the
     workflow can't change;
   - the experiments the server judged, and its verdict on each.
3. **Talk them through with Owner**, as long as Owner wants: what Owner sees differently, which
   proposals Owner likes, and what Owner would change. Ask what you need to know, and say what you
   think and why. Stage nothing, and call no `workflow_stage` here.
4. **Offer staging.** When the talk is done, ask Owner: "Shall I open staging?" Don't say "change
   the workflow" in that question, and name no change in it.
   - A yes loads `/drillmaster:stage-workflow-change` in this session. That yes stages no change:
     there, each change is staged only on Owner's yes to that change. A yes Owner gave during this
     talk to one specific change still counts for that change.
   - A no ends the retrospective. Owner can start staging at any time later.
