---
name: stage-workflow-change
description: Stages changes to the Drillmaster workflow (its stages, steps, gates, policies, rules, labels) that Owner asks for, one by one, with workflow_stage, at any time and with no retrospective needed. Owner starts from a retrospective's proposal or from Owner's own idea, and watches the workflow after the staged changes on the viewer's process page. It hands nothing in and applies nothing; /drillmaster:commit-workflow-changes does. Use when Owner wants to change the workflow, improve the workflow, add or change a rule or a step, or stage a workflow change. Not for git.
---

# Staging a workflow change

Owner says what to change in the Drillmaster workflow, and you stage it, change by change. Owner
starts from what Owner wants: a proposal Owner read in a retrospective, or Owner's own idea, at any
time. Take your time: a large change is staged over many turns and sessions, not rushed into one
decision. When Owner is happy with it, `/drillmaster:commit-workflow-changes` hands it in and asks
for Owner's approval: this skill never hands in or applies.

**This is about the Drillmaster workflow only, not git.** When Owner says "stage" or "commit" about
files, code or a commit, Owner means git: this skill and `workflow_stage` are not for that. When you
can't tell which Owner means, ask.

**Loading this skill is no yes to any change.** Each change is staged only on Owner's yes to that
change.

**Every Drillmaster text field is markdown.** What you write in a change, a purpose or the workflow
is read as markdown: use paragraphs, lists, `code` for paths, commands and names, and **bold** for
what matters. Names, references and values stay plain.

## Steps

1. **See where it stands:** `workflow_stage({action: "show"})`. There is one staged change per
   project, shared by every machine: carry on with it. Read the part Owner talks about with
   `workflow_get` or `workflow_find` (`step 1.1`, `rule pr 1.1`), so a change names what it changes.
2. **Stage each change to the Drillmaster workflow as Owner asks for it:**
   `workflow_stage({action: "add", change, purpose, ops, open_items})`.
   - **Owner's yes comes first.** Drillmaster stages a change (and patches or removes one) only
     when it finds Owner asking for that change to the Drillmaster workflow, or saying yes to it,
     in Owner's own words. When Owner has not said it, ask: "Do you want to change the Drillmaster
     workflow: <change>?" Never stage a change you thought of yourself before Owner said yes to it.
     When Owner only says what Owner dislikes, propose a concrete change and ask.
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
3. **Keep shaping it:** `workflow_stage({action: "patch", n, patch})` changes staged change n of
   the Drillmaster workflow: `patch` gives only what changes (`change`, `purpose`, `ops`,
   `open_items`), and the rest stays as it is. `remove {n}` takes one out, and `show` shows all of
   them with each one's level. Each needs Owner's words, as `add` does.
   - An edit that makes a later change point at another stage, step or rule is refused, naming the
     change to fix.
   - `rebase` only moves references when the Drillmaster workflow changed under the staged change
     (another machine applied a version first): `show` says what moved. Give `rebase` the
     operations of each change whose references moved. If a change would do something else on the
     new workflow, the rebase is refused: take that change out and add it again, each with Owner's
     yes.
   - Any edit withdraws a hand-in.
4. **The note on the version** (optional): ask Owner what to expect from the version, or what to
   watch, and stage it in Owner's words: `workflow_stage({action: "note", text})`. There is one
   note per staged change; `text: ""` removes it. It shows with the version's scoreboard on the
   viewer's changes page and in the next retrospective. Starting from a retrospective's proposal,
   `workflow_retrospective({retro_id})` reads that retrospective's analysis and proposals again.
   The note withdraws a hand-in too.
5. **When Owner is happy with it**, or says to hand it in or commit it, load
   `/drillmaster:commit-workflow-changes`. Don't call `hand_in` or `apply` from here.

## Dropping it

`workflow_stage({action: "drop"})` throws the staged change away, but only once Owner has said so
in Owner's own words since its last edit.
