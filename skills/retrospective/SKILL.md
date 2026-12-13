---
name: retrospective
description: Runs a Drillmaster workflow retrospective that Owner called for, and the dialogue that stages the workflow change. Drillmaster's findings come from the post mortems, work reports, Owner's inputs and the measures (including the ones the workflow defines, and where each occurred). Owner and Agent then talk them through, and Agent stages each change to the Drillmaster workflow that Owner asks for or says yes to with workflow_stage, while Owner watches the workflow after it on the viewer's process page. Agent hands it in, and Owner approves the hand-in by its number in Owner's own words. It is applied as one workflow version and measured as one workflow experiment. Use when Owner asks for a retrospective, a retro, to improve the workflow, or to change the workflow.
---

# Workflow retrospective

A retrospective opens the dialogue in which Owner and you agree how the workflow changes. Owner
calls for it, and Drillmaster finds. You stage what Owner agrees, change by change, and Owner
approves the whole of it at the end. You don't edit Drillmaster's findings, and you don't decide
for Owner. Take your time: a large change is staged over many turns, not rushed into one decision.

**"Stage" is about the workflow only here.** When Owner says "stage" about files, code or a commit,
Owner means git: this skill and `workflow_stage` are not for that. When you can't tell which Owner
means, ask.

**Every Drillmaster text field is markdown.** What you write in a report, a hand-in, a reason, a
summary, a post mortem or the workflow is read as markdown: use paragraphs, lists, `code` for
paths, commands and names, and **bold** for what matters. Names, references and values stay plain.

## Steps

1. **Run it:** `workflow_retrospective({})`. It can take a few minutes, and it gives
   Drillmaster's findings only. A retrospective can run at any time; one that runs while something
   is staged joins the dialogue, and the staged change stays.
2. **Show Owner the findings as they are:**
   - the opening: how the last retrospective's actions did;
   - what should have happened, what happened, why, what to keep and what to improve, each with
     what it names (`step 1.2`, `rule pr 1.1`, ...). An entry that names a `tool` is feedback on
     Drillmaster itself;
   - the experiments the server judged, and its verdict on each.
3. **Talk them through with Owner**, as long as Owner wants: what to change, what to leave, what
   Owner sees differently. Ask what you need to know, and say what you think and why.
4. **Stage each change to the Drillmaster workflow as Owner asks for it:**
   `workflow_stage({action: "add", change, purpose, ops, open_items})`.
   - **Owner's yes comes first.** Drillmaster stages a change (and patches or removes one) only
     when it finds Owner asking for that change to the Drillmaster workflow, or saying yes to it,
     in Owner's own words. When Owner has not said it, ask: "Do you want to change the Drillmaster
     workflow: <change>?" Never stage a change you thought of yourself before Owner said yes to it.
   - **A yes stages one change.** A line of Owner's that names several changes stages each; a bare
     "yes" after you proposed three stages one. Ask about each change on its own.
   - **A refused edit waits as your question.** `workflow_stage show` and the viewer's process page
     show it; ask Owner, and Owner's yes stages it at your next `workflow_stage` call (any action).
     Owner's no ends it.
   - `change`: one line, in Owner's words where you can.
   - `purpose`: the impediment it removes, or the better way it delivers.
   - `ops`: its workflow operations. The tool's description lists them. Each change's operations
     see the workflow as the changes before it leave it.
     - A stage or step that only some work items need gets an `if` on their labels: label names
       joined by `and`, `or`, `not` ("bug", "ui and not build"). `add_label` adds a label with what
       it means; Agent reports it, and Drillmaster checks it.
     - When the project's ticket keys aren't `KEE-2132`, `#12` or `owner/repo#12`,
       `set_key_pattern` sets the project's own key format.
   - `open_items`: what it means for open work items. With `"redo"`, they go back through the
     steps it touched, at a step that allows the update. With `"go_through"`, they take it at their
     next step and keep the steps they passed. Ask Owner when it isn't clear.

   Owner sees the workflow after the staged changes on the viewer's process page, live: new,
   changed, moved and removed steps are marked, with each step's process and rules.
5. **Keep shaping it:** `workflow_stage({action: "patch", n, patch})` changes staged change n of
   the Drillmaster workflow: `patch` gives only what changes (`change`, `purpose`, `ops`,
   `open_items`), and the rest stays as it is. `remove {n}` takes one out, and `show` shows all of
   them with each one's level. Each needs Owner's words, as `add` does.
   - An edit that makes a later change point at another stage, step or rule is refused, naming the
     change to fix.
   - `rebase` only moves references when the Drillmaster workflow changed under the staged change.
     If a change would do something else on the new workflow, the rebase is refused: take that
     change out and add it again, each with Owner's yes.
   - Staging works outside a retrospective too; it is recorded so.
6. **Hand it in** when Owner is happy with it: `workflow_stage({action: "hand_in"})`. Drillmaster
   reviews it (what it sees wrong or missing, and the open work items it makes wait) and plans the
   experiment. Show Owner every change, the review and how it is measured, and say which hand-in it
   is.
7. **Owner decides in Owner's own words**, in chat or in your own AskUserQuestion. A yes counts only
   when it names the hand-in ("yes to hand-in 3"). A no or a change request sends it back: change
   what Owner asks, and hand it in again. Never decide for Owner, and don't fill in `answers`. Any
   edit after a hand-in withdraws it.
8. **Apply it:** `workflow_stage({action: "apply"})`. It reads Owner's words first. The server
   refuses a hand-in Owner hasn't approved, and a staged change the workflow moved under: tell Owner,
   and don't try to get around it.
   - If another machine applied a version first, `show` says what moved. Check every change's
     references, give `rebase` the operations of each change whose references moved, and hand it
     in again.
9. **Report back:**
   - the new workflow version and its level;
   - which changes open work items redo and which they go through;
   - the workflow experiment it opened, with its hypothesis, measure, baseline and target.

   Then summarize the workflow with `workflow_get({})`.

## Dropping it

`workflow_stage({action: "drop"})` throws the staged change away, but only once Owner has said so
in Owner's own words since its last edit. There is one staged change per project, shared by every
machine.
