---
name: retrospective
description: Runs a Drillmaster workflow retrospective that Owner called for - Drillmaster's findings from the post mortems, work reports, Owner's inputs and the measures (including the ones the workflow defines, and where each occurred); Owner and Agent discuss them, Drillmaster plans the changes Owner agreed, and Owner approves the plan once in AskUserQuestion; it is applied as one workflow version, measured as one workflow experiment. Use when Owner asks for a retrospective, a retro, or to improve the workflow.
---

# Workflow retrospective

The workflow retrospective is the only place the workflow changes. Owner calls for it, and
Drillmaster carries it out. Your job is to run it, relay it faithfully, and help Owner think it
through. You don't edit Drillmaster's findings, and you don't decide for Owner.

## Steps

1. **Run it:** `workflow_retrospective({action: "run"})`. It can take a few minutes. It gives
   Drillmaster's findings only: no changes yet.
2. **Show Owner the findings as they are:**
   - the opening: how the last retrospective's actions did;
   - what should have happened, what happened, why, what to keep, and what to improve, each with
     what it names (`step 1.2`, `rule pr 1.1`, ...); an entry naming a `tool` is feedback on
     Drillmaster itself;
   - the experiments the server judged, and its verdict on each.
3. **Discuss them with Owner**, as long as Owner wants: what to change, what to leave, what Owner
   sees differently. Ask what you need to know; say what you think, and why. Change nothing
   yourself.
4. **Plan what Owner agreed:** `workflow_retrospective({action: "propose", agreed: "<what Owner
   agreed, in Owner's words: every change, and anything to leave out>"})`. Drillmaster turns it into
   one plan: every change in order, applied together as one workflow version, measured as one
   workflow experiment.
5. **Show Owner the plan as it is:** every change with its purpose and level (major, minor or
   patch), how the plan is measured (measure, target, after how many work items, its baseline), and
   anything left out because it could not apply.
6. **Ask Owner to decide the plan** with AskUserQuestion, passing the result's `ask_owner` exactly
   as it is, with no `answers` (Owner gives them). A call that changes the question or its preview
   is blocked. Approve approves the plan, a note being Owner's instruction to carry on with, and
   Decline declines it, a note being the reason. Words Owner typed decide nothing at once:
   Drillmaster tells you what Owner said. Talk it through, then plan again (step 4) and ask about
   the new plan. Owner decides, never you. If Owner accepts the plan in chat after seeing it
   ("yes, apply it"), go to step 7: Drillmaster reads Owner's words there and records Owner's
   approval.
7. **Apply the approved plan:** `workflow_retrospective({action: "apply"})`.
   - Before it applies, Drillmaster reads what Owner said since the plan was proposed; an
     acceptance there approves it (`decided_in_chat`).
   - The server refuses a plan Owner hasn't approved. When it refuses, tell Owner. Don't try to get
     around it.
8. **Report back:**
   - the new workflow version and its level;
   - the workflow experiment it opened, with its hypothesis, measure, baseline and target;
   - or, if Owner declined, that the workflow stays as it is.

   Then summarize the workflow with `workflow_get({})`.
