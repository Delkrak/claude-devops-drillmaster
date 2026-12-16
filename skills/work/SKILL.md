---
name: work
description: How Agent runs a work item in a Drillmaster project with the drillmaster tools - start it by its ticket's key, do each work step as its result describes, report in real time, report its labels, hand in every work gate, and deliver it with the workflow post mortem. Use whenever Owner hands you an issue or any piece of work in a project where Drillmaster runs (the session brief says so).
---

# Running a work item

The concept behind every term here is in `/drillmaster:concept`. This skill covers only the
tools.

Every action you take is already recorded in the work traces. The tools are for what only you can
say: your work reports.

Every work tool answers with the next thing to do, in full: the work step's instruction, its gate,
the rules the gate checks and how each is verified, what to report, the labels it waits for, and
the `work_item_gate` call to fill in. Follow that answer. You rarely need `workflow_get`.

**Every Drillmaster text field is markdown.** What you write in a report, a hand-in, a reason, a
description, a post mortem or the workflow is read as markdown: use paragraphs, lists, `code` for
paths, commands and names, and **bold** for what matters. Names, references and values stay plain.

## 1. Start

**First, the key.** A work item is found by its ticket's key: a tracker key such as `KEE-2132`, a
GitHub issue `#12`, or `owner/repo#12` (or as the project's `key_pattern` says: `workflow_get`
shows it). Use the key Owner gave you. When Owner gave none, create the ticket in the project's
tracker (for example `gh issue create`) and use its key; when you can't, ask Owner for it. Never
make a key up, and never put the title in the key. A key you had to ask Owner for can count as
Owner stepping in.

Then call `work_item_start({key, title, description, labels, target_stage})` before you touch
anything.

- `title` says what the work item is, in one line of at most 80 characters, without the key:
  `"CI runner speed switch"`.
- `description` says what it is about: the problem, and the result Owner expects.
- `labels` are the labels you can tell at start, each true or false: `{"bug": true, "ui": false}`.
  `workflow_get` lists the labels and what each means. A start whose first step can't be told
  without a label is refused, naming the label. Argue the labels you send in the description.
- `target_stage` is the last work stage Owner asked this session to do, by number (`"1"`) or by
  name. Owner names it in their own words ("capture it", "build and test it"); `workflow_get`
  lists the stages by name. Leave it out only when Owner asks for the whole work item at once.
- Keep the `agent_token` it returns. Every later work tool needs it, for this session.
- A key an open work item already has is refused: resume that work item instead.
- **A later session** goes on with an open work item through `work_item_resume({key})` (or
  `{work_item_id}`), with its `target_stage`. It gives a new token (the earlier one stops working)
  and the step to do. If that step allows an update and the workflow changed, the work item
  updates first.
- When the stages of this session are done, the result says so: stop, and tell Owner where the work
  item is. Don't go on into the next stage.
- **The key, title or description changes** (Owner moved the ticket, or renamed it): call
  `work_item_update({token, patch: {key, title, description}, why})` with only what changes. A new
  key is checked as at start. A work item started before keys has none: set it before you deliver.
- If the workflow has no work stages yet, the work item has one step, `0.1` "do the work": do your
  best, hand it in with `work_item_gate({token, step: "0.1", text})`, deliver, and expect Owner to
  correct you. That is how the workflow grows.
- Every work item starts at the first work step that applies to it. There is no starting later:
  the process is the path, and every step is recorded.

## Labels

A stage or step with an `if` (for example `bug`, or `ui and not build`) applies only to work items
whose labels meet it. Drillmaster skips the others for you, saying why, and the result lists them.
A label is what you report about the work item, true or false; one you haven't reported is not
known yet.

- **Report labels with the call that moves the work item:** `labels` on `work_item_start`,
  `work_item_gate` and `work_item_skip`. Each is a patch: it sets the labels it names, and the
  others stay as you reported them.
- **A step that can't be told without a label waits for it.** Results list it under
  `waiting_for_labels`, with what it means and the stage or step that needs it, and a call that
  needs it is refused (`labels_needed`) until you send it. When the labels make the step you are at
  not apply, send them with `work_item_skip` (the step need not be skippable for that); when they
  make it apply, do the step's work and send them with its gate.
- **Argue each label** in a decision report (`work_item_report`) before the call that sends it; at
  start, in the description. Drillmaster checks every label a call adds or changes. When it
  disagrees, the call is refused with why: correct the label, or argue it better and send it again.
- **A label turns out wrong** (the "feature" is a bug): send the right value with your next gate or
  skip, and say why in a decision report. It counts for the steps ahead: steps already passed stay
  passed.
- Owner is never asked for a label.

## 2. Each work step

1. **Do the work the step's instruction gives**, and only that step's. Work steps are carried out in
   order.
2. **Report in real time** with `work_item_report({token, kind, text})`, the moment it happens:
   - `impediment`: anything that slowed the work down or was missing;
   - `better_way`: a way to use fewer tokens, or to get better structure;
   - `decision`: `text` says what was chosen and by whom; add `why`;
   - `question`: `text` says what was asked and the answer, once Drillmaster or Owner has answered;
   - `assumption`: anything you took as true without being told;
   - `required`: anything the work step asks you to report;
   - `added_step`: only after delivery (see below).

   Add `artifacts` for files that show what the report is about. If the workflow is missing work
   you needed to do, that is an `impediment`: say what was missing.
3. **Or skip the step**, when its result says it is skippable and this work item doesn't need it
   (for example no production test for a docs change): `work_item_skip({token, step, why})`. Only
   the step you are at can be skipped. The step says who decides: you (skipped at once),
   Drillmaster, or Owner (ask Owner in your own words, see "Asking Owner"). If the skip is
   rejected, do the step.
4. **Hand in the gate** with
   `work_item_gate({token, step, text, self_check_report, labels, artifacts})` (step as in "1.2"),
   filled in from the step's answer:
   - `self_check_report` holds exactly one `{rule, accepted, evidence}` per rule the gate checks.
     The evidence is what you actually checked, such as a command and its output, not a promise.
     When the workflow has a tool capture for the command (`workflow_get` lists them), its trace
     keeps the output, and the gate links it: name the command you ran.
   - `text` is what the work step requires reporting. Your last accepted hand-in is the work
     item's summary when you deliver: in the last one, say what was delivered and how it was
     verified.
   - **At an Owner gate**, leave `self_check_report` out: Owner judges it. `text` is what Owner
     should look at; show it to Owner, with the assumptions you reported, when you ask.
   - `labels`: the labels you report at this step (see "Labels").
   - `artifacts`: files in the work folder that show the result, such as screenshots, the changed
     source and tests, or a diff. They must be images, text, or source or test files, at most 5 MB
     each, and not ignored by git; a refusal lists the types.

## 3. Verdicts

| Verdict | What you do |
|---|---|
| accepted | The answer shows the next work step. Do it. When every gate has passed, it says to deliver. |
| rejected | The answer cites the rule and shows the step the work goes back to. Report the impediment, fix it, and hand the gate in again. |
| pending | A Drillmaster gate or an Owner gate is waiting. At an Owner gate, `waiting_for_owner` says what Owner decides, and on what (see below). |

## Asking Owner

Owner decides Owner gates, skips Owner decides and hand-ins of the staged change in Owner's own
words. Drillmaster never writes the question for you: a result's `waiting_for_owner` lists what
waits for Owner, each with `decides_on`, what Owner decides on.

- **Ask Owner in your own words**, in chat or in your own AskUserQuestion, from the main
  conversation. Show Owner what they decide on: your report, the assumptions, or the skip's
  reason. Never fill in `answers` yourself: answers you fill in are recorded as yours, never as
  Owner's.
- **Name a step by its number and its name** whenever you mention one to Owner: `step 2.2
  "README"`, not "step 2.2". Owner knows steps by name. The same goes for a stage.
- **When Owner has answered, call `work_item_status`** (for a hand-in, `workflow_stage` show or
  apply). Drillmaster reads what Owner said since the step began, chat and answers to your
  questions, next to what you said, and records Owner's decision; the result lists it under
  `decided_in_chat`.
  - For a skip Owner decides, Owner's words since the work item started count too, when Owner named
    the step by its number and its whole name and said to skip it ("skip step 2.2 README"). So when
    you reach a skippable step Owner told you earlier to skip, ask with `work_item_skip`:
    Drillmaster reads the earlier words and may decide it at once. "skip 2.2" or "skip the README
    step" said before the step don't count: ask Owner at the step. Words said in the prompt that
    starts or resumes a work item aren't read for it.
  - An acceptance ("yes", "A is good to go", option A in your question) passes the gate or skips
    the step. A hand-in of the staged change is approved only by a yes that names the workflow
    version it makes ("approve workflow 0.4.0") or its number ("yes to hand-in 3").
  - A rejection or a change request ("no, also print the file path") sends the gate back: do what
    Owner asks and hand it in again. The assumptions you reported at that step are dropped with
    the version Owner sent back: report again the ones that still hold. A rejected skip means: do
    the step. A hand-in sent back goes back to staging: stage what Owner asks
    (`/drillmaster:stage-workflow-change`), then run `/drillmaster:commit-workflow-changes` again.
  - A question back, or words that decide something else, leave it waiting: talk it through.
  - When Drillmaster read Owner's words and did not decide, `waiting_for_owner` says why
    (`still_waiting_because`), for example that what you showed Owner differs from what you handed
    in. Put that right, tell Owner what it was, and ask again; don't guess at another reason.
- What Owner already said at the step counts when you hand in: say it once, not twice.

## 4. Deliver and look back

1. Once every work gate has passed, deliver the work item with your workflow post mortem, in one
   call: `work_item_deliver({token, post_mortem: {keep, change}})`. The work item is closed. Its
   summary is your last accepted gate hand-in.
   - The post mortem is short: two or three lines in all. It is on the work item as a whole, and
     about the workflow, not the code: what helped (keep) and what got in the way (change).
   - Drillmaster then judges the workflow's measures on the work item, in the background. It
     writes no post mortem of its own.
   - Each keep and change entry names what it is about in `refs`: `step 1.2`, `stage 1`,
     `rule pr 1.1`, `policy pr`, `label bug`, or `tool work_item_deliver` when it is about
     Drillmaster itself. Leave `refs` empty for the workflow as a whole.
2. If the result says a workflow retrospective is due, tell Owner and suggest
   `/drillmaster:retrospective`. Owner decides when.

## One work item per session

One session works on one work item at a time; its subagents share the session. While yours holds
a work item, `work_item_start` and `work_item_resume` of another are refused, naming the one it
holds. To take up other work, first end your hold on it: deliver it, ask Owner whether to abandon
it, or stop work on it.

- **Stop work on it** (`work_item_stop({token, why})`) when Owner switches you to other work, or
  you are blocked and Owner agrees to park it. You decide it, as you decide a report. `why` says
  why work stops here and what is left. The work item stays open at its step; afterwards your
  token takes only `work_item_status` and `work_item_update`, and any session resumes it with
  `work_item_resume`.
- **Abandon** is different: Owner ends the work item, and it is closed (below).
- **An Owner gate or skip waiting** needs a session on the work item: Owner's words count only
  there. Stop work on it only when Owner wants other work done meanwhile; Owner decides the gate
  after it is resumed.
- **Resuming a work item another session holds** takes it over: that session's token is void, and
  the answer says so.

## When Owner says to abandon a work item

Owner may end a work item early: "drop it", "abandon KEE-12", or work that shipped but was never
closed out. Only Owner decides it, in Owner's own words; never abandon a work item on your own.

1. Abandon it with your reason and your workflow post mortem, in one call, by its key or its work
   item id: `work_item_abandon({key: "KEE-12", why, post_mortem: {keep, change}})`. Any session
   may make the call, yours or another's.
   - `why` is Owner's reason, in your words. For work that shipped but was never closed out, say
     so ("merged in PR 12, never closed out"), so it isn't read as work Owner chose not to finish.
   - The post mortem is as at delivery, two or three lines: what in the workflow led here.
2. Drillmaster reads Owner's words since the work item's last move. Said in a session that isn't
   on that work item, they count only when they show which one: its key, id or title, or an answer
   to your question that named it. If the call is refused, ask Owner to say it again, naming it.
3. Old work items, several at once: list them for Owner first, each by its key or work item id
   with when it last moved (a refused call for an unknown key lists the open items so). Owner may
   answer for all in one line ("abandon those"); call `work_item_abandon` once per item, each with
   its own reason and post mortem.
4. The work item is closed at the step it stopped at. It keeps its key, counts in no measure, and
   can't be resumed. Drillmaster judges nothing on it.

## When Owner corrects delivered work

Ask Owner first, in one line: **"Fix it now, or create a separate issue?"**

- **Fix now:**
  1. Make the fix.
  2. Report it as an added step:
     `work_item_report({token, kind: "added_step", text: "<what you did>", why: "<Owner's correction>"})`.

  The work item stays delivered. Owner's correction and the added step are recorded against it, so
  every added step can be found later, and that is how the workflow learns what was missing.
- **Separate issue:** don't touch the code now. Write the issue down for Owner: its title and what
  it must do. It becomes its own work item, with its own ticket's key, when Owner hands it to you.

## When the workflow changes under you

The workflow can change while a work item is open. Each change says what it means for open work
items:
- **Redo:** the work item stays on its own version until it reaches a step that allows an update.
  Then it moves to the latest version, keeps the steps it did that are unchanged, and resumes at the
  first step that changed or is still to do, which can be an earlier one.
- **Go through:** it takes the change at its next step, unless that step is marked `update: none`.
  It keeps the steps it passed, even changed ones, and doesn't go back for a step added behind it.
  Any redo version since its own makes it wait for a step that allows the update, as above.

The result says what changed and what was gone through, and shows the next step in full. Do it.
An Owner gate Owner already approved is then judged by Drillmaster for Owner: the step says so, and
you hand it in with one self check per rule, as at any Drillmaster gate. Don't ask Owner. A newer
version can need a label you haven't reported: the result lists it under `waiting_for_labels`.

## When you're lost

`work_item_status({token})` shows the work item's key and title, where it is, any pending gate, its
labels and the labels it waits for.

- Add `step` (e.g. "1.2") or `stage` (e.g. "1") for the work reports and work traces captured
  there.
