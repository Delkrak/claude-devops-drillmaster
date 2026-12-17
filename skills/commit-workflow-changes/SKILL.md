---
name: commit-workflow-changes
description: Commits the staged changes to the Drillmaster workflow. It hands them in, lists every change with the note on the version and Drillmaster's review, and asks Owner in a question to approve the workflow version they make ("Approve workflow 0.4.0 (hand-in 4)") or send it back. Owner's yes applies them as one workflow version, which keeps a scoreboard of how work goes on it. Use when Owner wants to commit the workflow changes, approve the staged change, hand it in, or apply it. Not for git.
---

# Committing the workflow changes

The staged changes go to Owner for approval, and Owner's yes applies them as one workflow version.
Typing this command is not the approval: Owner's answer to your question is. You never decide for
Owner.

**This is about the Drillmaster workflow only, not git.** When Owner says "commit" about files,
code or a commit, Owner means git: this skill and `workflow_stage` are not for that. When you can't
tell which Owner means, ask.

**Every Drillmaster text field is markdown.** What you write in a reason or a summary is read as
markdown: use paragraphs, lists, `code` for paths, commands and names, and **bold** for what
matters. Names, references and values stay plain.

## Steps

1. **See where it stands:** `workflow_stage({action: "show"})`. It also records Owner's answer to
   an earlier question about the hand-in.
   - Nothing staged: say so, and stop. Changes are staged with `/drillmaster:stage-workflow-change`.
   - The workflow moved under the staged change (`workflow_moved`): say so, and send Owner to
     `/drillmaster:stage-workflow-change` to rebase it. Stop.
2. **Owner already approved the hand-in** (a session ended before it was applied): go to step 6
   without asking again.
3. **A hand-in waits for Owner's answer:** ask about that same hand-in again (step 5), with the
   review and the note `show` gives for it. Don't hand in anew.
4. **No hand-in, or Owner sent it back, or an edit withdrew it:** hand it in:
   `workflow_stage({action: "hand_in"})`. Drillmaster reviews it (what it sees wrong or missing,
   and the open work items it makes wait), and reads the note and the current version's
   scoreboard with it. It names the workflow version the hand-in makes.
5. **Ask Owner:** show every change, the note, and Drillmaster's review, then ask with
   your own AskUserQuestion, and don't fill in `answers`:
   - first option: "Approve workflow x.y.z (hand-in N)", the version and number the hand-in has;
   - second option: "Send it back", with a note on what to change.

   Then call `workflow_stage({action: "show"})`: it reads Owner's answer and records it.
   - A yes counts only when it names the workflow version or the hand-in.
   - Owner sent it back: say what Owner asked for, and that it goes back to
     `/drillmaster:stage-workflow-change`. Stop.
   - Undecided (Owner asked something, or the yes named neither): answer Owner, and ask again.
6. **Apply it:** `workflow_stage({action: "apply"})`. The server refuses a hand-in Owner hasn't
   approved, and a staged change the workflow moved under: tell Owner, and don't try to get around
   it.
7. **Report back:**
   - the new workflow version and its level;
   - which changes open work items redo and which they go through;
   - the note it carries. Its scoreboard fills as work items are delivered on it: the viewer's
     changes page and `workflow_get({})` show it.

   Then summarize the workflow with `workflow_get({})`.
