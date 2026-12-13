# Round 24: one session works on one work item at a time; work_item_stop releases it (issue #54)

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟧 not built, new or
changed since the version Owner last saw; 🟩 built.

## Context

Owner: "one issue we have is that work_start is being called from the same session, perhaps we
need a work_stop to indicate work is being stoped on it." And: "one session should not work on
more than one work item at the time is actually what i'm trying to sort out".

Seven rounds of an independent review read this plan against the issue and the code; their
findings are folded in below, and the seventh reviewer was happy. Owner answered Q1 to Q7 and
approved the plan for building on 2026-12-14.

This round builds on round 21 (#46, PR #53, 0.18.0), which adds `work_item_find`,
`workflow_find` and `work_item_status` by key or id. Line numbers below are round 21's. Today:

- 🟥 **Binding:** the plugin's hook (`scripts/hook.mjs`) posts every hook event to the project's
  server, whose `handleHook` (hooks.ts:134) records it. When a PostToolUse shows a successful
  `work_item_start` or `work_item_resume` (`takenUpWorkItemId`, hooks.ts:114), it writes
  `session_bound {session_id, work_item_id}` (hooks.ts:147-151) right before the trace, and the
  fold sets `sessions[id].work_item_id` and adds the session to the item's `sessions`
  (state.ts:521-526). Every later trace of the session carries that `work_item_id`.
- 🟥 **A second take-up in the same session rebinds silently:** the first item stays `active` at its
  step, still lists the session, and records nothing about work on it stopping. A retrospective
  can't tell "paused on purpose" from "forgotten".
- 🟥 **Tool calls carry a token, not the session:** the MCP shim (mcp/shim.ts) is one stdio process
  per Claude Code session but doesn't know its session id, and forwards `{project, name,
  arguments}` to the server. Only the hooks see `session_id`. `work_item_resume` issues a new
  token, which voids the earlier one (app.ts:473), so an item has one live token at a time.
- 🟥 **The PreToolUse hook already reaches the server** for every tool (hooks.json, matcher `*`,
  10 s), and `hook.mjs` prints whatever `output` the server returns, for any hook event
  (hook.mjs:73-74). It fails open: no announced server, an error, or no answer in 4 s prints
  nothing, and the call goes ahead (hook.mjs:6, 62-64).
- 🟥 **Owner's words on an Owner gate or skip** are read only from traces on that item
  (`ownerWordsIn`, `ofWorkItem`, ownerWords.ts:148-149): a session must be on the item for Owner's
  "yes" in it to count. An abandon (round 20) reads every session's words, naming the item.
- 🟥 **After delivery or abandon** the session stays bound to the closed item, on purpose: what
  Owner says next still counts on it (round 20, `after_delivery`, the session brief hooks.ts:290-293).
- 🟥 **Friction:** Owner's prompt is settled by the next acting Drillmaster call in the session
  (`isActingDrillmasterTool`, ownerInputs.ts:39, 101-115): before a take-up it is a `start` or
  `resume`, not friction; before any other acting call it is `input` on the session's item, which
  is friction (`isFriction`, ownerInputs.ts:124-129).
- 🟥 **Parallel calls:** within one agent, Claude Code runs tool calls of one message in parallel
  only when they are concurrency-safe; an MCP tool is only with `readOnlyHint`, which Drillmaster
  declares for none. So two take-ups in one message run one after the other, each with its own
  Pre and Post hook. Subagents (the Agent tool) do run in parallel, and their hook payloads carry
  the parent's `session_id` (with `agent_id`, which nothing reads today).

## What changes for Owner

- 🟥 A session works on at most one open work item at a time. Agent can't start or resume another
  while its session holds one: the call is refused, saying to deliver it, have Owner abandon it, or
  stop it first.
- 🟥 New `work_item_stop({token, why})`: Agent stops work on its item, with a reason. The item stays
  open where it was, and any session resumes it later. A stop shows on the item's page, in the
  viewer's list, in `work_item_status` and `work_item_find`, and in the retrospective, so "paused
  on purpose" and "left behind" are told apart.
- 🟥 Work left without a stop is recorded too, when a session switches anyway (the refusal was
  missed). A session that ends while it holds an item records nothing (Q3).

## The model: which session holds an item

- 🟩 **An item is held by the session it was last taken up in,** until a stop, a delivery, an
  abandon, that session's take-up of another item, or another session's take-up of it.
  `WorkItemState` gains `held_by: string | null`: set by a take-up, that is a
  `work_item_started` or `work_item_resumed` that carries `session_id`, or a `session_bound` when
  the item's latest `work_item_started` or `work_item_resumed` carried none (a late PostToolUse
  hook of a call that knew its session then changes nothing, neither `held_by` nor that session's
  `work_item_id` or `left`, so it can't undo a take-over that landed in between);
  cleared by `work_item_stopped`, `work_item_delivered` and `work_item_abandoned`, and by a take-up
  of another item by the holding session (only while `held_by` is still that session: the item may
  have been taken over meanwhile). A take-up of the item its session already holds changes nothing.
  A session holds item X when `X.held_by` is that session. It is folded from events; nothing is
  migrated.
- 🟩 **Where traces go changes only after a stop or a take-over.** `sessions[id].work_item_id` still
  says which item a session's traces go on. A delivery or abandon leaves it on the closed item, as
  today (round 20). A stop sets it to null for the holding session, and a take-over sets it to null
  for the session taken over from, in both cases only while that session's `work_item_id` is still
  the item (it may be on another, a delivered one say, when a hook was lost): what is said there
  afterwards is not about the item, and must
  not count as Owner's words on its gate or as friction on it. The fold keeps
  `sessions[id].left: {work_item_id, how: 'stopped' | 'taken_over', at}` for the brief; the
  session's next take-up clears it.
- 🟩 **`stopped` on the item** (`{at, why, stage, step, implicit} | null`) is cleared by the item's
  next `work_item_resumed`. A delivery or abandon leaves it as it was, as history; readers show `stopped` only on
  an open item.
- 🟩 **Taking over is allowed, as today (Q4, answered):** a session may resume an item another session holds.
  It voids that session's token (as today) and becomes the holder. A session can't be asked whether
  it is still alive, and one closed without a stop must not lock its item for good. When the
  resume carries a `session_id` and `held_by` is set to another session, the fold runs the
  take-over (below) and the answer says "X was held by another
  session, last active <when>; its token is now void", where "last active" is the time of that
  session's latest `work_trace`, and the item page's timeline shows the take-over. A resume without
  a session found can't tell, and says nothing.
- 🟩 **Subagents (Q5, answered: one session):** a subagent's calls carry the parent's
  `session_id` (and their own `agent_id`, which Drillmaster ignores), so the parent and its
  subagents count as one session: a subagent can't take up an item while the session holds one,
  and an item a subagent takes up holds the whole session. Owner talks only to the main agent, so
  this keeps Owner's words on the item the session holds.

## Where it is enforced (issue question 2, Q1 answered)

Owner, on how the session reaches the server: Agent calls `work_item_start(payload)`, and the
server receives `work_item_start(hook(payload, environment))`; then "we might as well log
session_id for all commands while we are at it", meaning the Drillmaster tools.

- 🟩 **Changed while building (build step 1):** the hook can't add the session to the call's
  arguments. Checked in Claude Code 2.1.346: a PreToolUse `updatedInput` (no `permissionDecision`)
  does reach an MCP tool, and Owner is still asked as before in default mode; but in auto mode,
  Owner's default (`defaultMode: "auto"`), a call whose input a hook changed is refused outright
  unless an allow rule covers the tool ("Auto mode could not check some actions"), and no rule
  covers Drillmaster's tools. So every Drillmaster call would have been refused. Owner chose the
  way below: "fair, i think we should do that then".
- 🟩 **Every Drillmaster tool call is matched to its session by Claude Code's tool use id.** Claude
  Code gives each tool call an id (`toolu_...`). The PreToolUse hook gets it with the `session_id`,
  and Drillmaster already stores both in the call's PreToolUse trace (hooks.ts:200). Claude Code
  then sends the same id with the MCP call, in `_meta["claudecode/toolUseId"]` (checked in 2.1.346:
  the hook's `tool_use_id` and the call's `_meta` id were the same, also for a subagent's call,
  whose hook payload has the parent's `session_id`; the call ran in auto mode with no allow
  rule). The shim forwards it beside the arguments, as `tool_use_id` in the body of `POST
  /tools/call` (shim.ts:85-89 after main is merged; the daemon passes it to `callTool`), and the
  server finds the session of that PreToolUse trace. Agent's arguments are not changed; the
  schemas and tool descriptions stay as they are. So the server receives what Owner described as
  `work_item_start(hook(payload, environment))`: the call, with the session the hook saw.
- 🟩 **The lookup:** when the call carries a `tool_use_id` and its folder is a project
  (`ports.projects.resolve`; `workflow_setup` in a folder that is no project yet goes ahead with no
  session, tested), `callTool` first takes one turn of the project lock, reads the events and
  searches them from the end for the PreToolUse `work_trace` with that `tool_use_id` (it is
  usually among the last few), and takes its `session_id`; then it runs the handler inside the
  per-call context holding that session (below). Nothing new is folded or kept. The cost is one
  extra read of the store per Drillmaster call, which handlers already do several times. The
  hook's request reaches the server before the call (Claude Code waits for the hook) and the lock
  runs its turns in the order they were asked for (`withLockOn`, app.ts:693-697; `hook()` asks for
  it without awaiting anything first for PreToolUse, app.ts:1015-1016), so per server process, by
  arrival, the trace is there, also when `hook.mjs` gave up after 4 s while the server was still
  storing it. `viewer_open` and `drillmaster_upgrade`, which the shim answers itself, are left out.
- 🟩 **`_meta` with the id is Claude Code's behaviour, not documented:** a test pins the shim's
  forwarding, and the sandbox checks it end to end. Should a later Claude Code drop it, calls come
  without a session and fail open (below).
- 🟥 **Stored on what the calls write:** every event appended while a Drillmaster tool call runs
  carries the call's `session_id`, when it had one: its own events and those written in the call
  (a condition skip, Drillmaster's self-gate verdict, a resume's `work_item_updated`, label checks,
  decisions read from Owner's words). One mechanism: `callTool` runs the handler inside a per-call
  context (`AsyncLocalStorage`) holding the session id, and `appendEvent` stamps it; nothing is
  threaded through work.ts. Work in the background leaves the context: `runInBackground` takes a
  function instead of a started promise and runs it inside `exit` of the per-call context, and its
  call sites (app.ts:799, 809, 866, 1020, 1375, 1434, 1645) pass one. It returns the tracked
  promise, which `pinNoticeOf` races against its time limit (app.ts:799-800) instead of the promise
  it passes today. So Drillmaster's post mortem
  after a delivery or abandon, the grouping of complaints and publishing have no `session_id`;
  neither do events from hooks or the viewer. Work the call awaits is part of the call and is
  stamped: Drillmaster's gate review (app.ts:1354, its `gate_verdict` and `review_failed`) and the
  retrospective's post mortems (app.ts:1643). Tested: `post_mortem_written` by Drillmaster after a
  delivery has no `session_id`. An event decided from Owner's words carries both: `session_id`
  (the call that read them) and `owner_session_id` (where Owner said them). Readers ignore
  `session_id` unless named below; the item page's timeline shows which session made each call.
- 🟩 **The take-ups check and bind in the call:** `work_item_start` and `work_item_resume` check, in
  the project lock, whether that session holds another item, and refuse if so. Their own event
  (`work_item_started`, `work_item_resumed`) carries `session_id`, and that is what makes the
  session hold the item, in the same lock. The fold of such an event also creates
  `sessions[S]` if it is missing, adds S to the item's `sessions`, sets `sessions[S].work_item_id`
  to the item and clears `sessions[S].left`, so S's traces go on the item
  from then on, also a subagent's trace that lands before the PostToolUse hook's `session_bound`,
  and also when that hook is lost. For a start the check is part of `runLabelled`'s
  `plan()`, so it runs again when the call is planned again in the lock at the store
  (app.ts:2008).
- 🟩 **The PostToolUse binding stays exactly as today:** every successful take-up gets its
  `session_bound` from the hook right before its PostToolUse trace, also when the call already
  bound the session. `takeUpsOf` and `ownerInputsOf` need that order (ownerInputs.ts:65-71,
  160-170), and a session resuming its own item still counts as a take-up there. For a call with
  no session found, this `session_bound` is the binding, as today.
- 🟥 **`work_item_stop` knows its session,** and the stop event names it.
- 🟩 **A call with no session** (no id in `_meta`, no PreToolUse trace with it, an older shim, an MCP
  client without the plugin's hooks, a hook killed by its 10 s limit before it posted, a hook body
  over the server's 5 MiB limit, or a hook that reached another server process) goes ahead as today, bound by the PostToolUse hook, with
  the safety net below.
- 🟩 **The decision is made in the project's server,** so a project's pinned server version decides
  it, whatever plugin version runs the hook.
- 🟩 **Resuming the item the session holds** goes through (its `key`, by `sameKey`, or its
  `work_item_id` names it); a resume naming it by neither or both is refused as today. The refusal
  names the held item, its step and what waits on it, and says: "One session works on one work item
  at a time. Deliver it (work_item_deliver), ask Owner whether to abandon it (work_item_abandon), or
  stop it (work_item_stop, with why) first. Then start or resume." It names the held item by its
  key and title only, never as `work_item_id: wi_...`, which the PostToolUse binding of a take-up
  reads as the item taken up (`NAMED_WORK_ITEM`, hooks.ts:107-108).
- 🟩 **The refusal's path:** `SessionHoldsItem` extends `work.Refused`, so `callTool` answers it as a
  refusal (app.ts:1087-1096), and carries its `take_up_refused` event. In start, the session check
  comes first in `runLabelled`'s `plan()`, before the key, label and target checks, so a refused
  take-up records no `labels_needed`; `planIn` (app.ts:1961-1968) appends the event of any refusal
  that carries one, not only `LabelsNeeded`'s. `resumeWorkItem`, which has its own lock
  (app.ts:1176-1222), first finds the item named (by key or id, without refusing), then checks the
  session: a session holding another item is refused before an unknown or closed item is, since
  that refusal says what to do first. It appends the event in that lock before it rethrows.
- 🟩 **`take_up_refused {session_id, tool, key?, work_item_id?, held: {work_item_id, key}}`:** `key`
  and `work_item_id` are what the refused call named; `held` the item the session holds. Its
  `work_item_id` is the item a resume named when it was found, by key or id; otherwise (a start, or
  a key nothing has) it has none and goes to the repository's `drillmaster/` folder
  (repositoryLayout.ts:62-72). The
  retrospective counts them.
- 🟩 **No in-flight rule.** Two take-ups in one message run one after the other (see Context), and
  subagents' take-ups in parallel are checked one at a time in the project lock.
- 🟩 **The safety net:** when the PostToolUse hook binds session S to item Y while S holds another
  item X (a call with no session found), it writes `work_item_stopped {work_item_id: X, why:
  "This session took up <Y> without stopping it", implicit: 'switched', session_id: S}` right
  before `session_bound`, and `session_bound` stays right before the take-up's PostToolUse trace;
  `takeUpsOf` and `ownerInputsOf` skip the new event type.
- 🟩 **Traces:** unchanged. The stop's own PostToolUse trace goes on no item, since the session holds
  none by then.
- 🟥 **A token per session instead of per item** was weighed and left out: a much larger change to
  every work tool, for the same gap.

## Owner's words carry their session

Owner: "we need feedback to be tied to session_id as well if possible", meaning the records
Drillmaster makes from Owner's words.

- 🟥 **Today** each of Owner's prompts (`UserPromptSubmit`) and answers (`AskUserQuestion`) is a
  `work_trace` with its `session_id`, and a decision made from them points at that trace
  (`owner_words: <event id>`, events.ts). So the session can be looked up, but no record stores it.
- 🟥 **Now every record made from Owner's words stores `owner_session_id`,** the `session_id` of the
  trace the words were said in: every event with `owner_words` (`gate_verdict`,
  `step_skip_decided`, `plan_decided`, `change_staged`, `stage_decided`, `stage_dropped`,
  `stage_ask_answered`, `input_set`, `work_item_abandoned`). It is a field of its own, not
  `session_id`: such a record is often written during a call from another session (Agent's
  `work_item_status` in a Dispatcher's session, say), whose session the record's `session_id`
  names. `owner_decided`, `owner_commented`, `owner_inputs_judged` and `friction_placed` have no
  writer today (old events only) and are left as they are.
- 🟥 **Shown:** the item page's timeline and the retrospective's report lines name the session
  Owner said it in next to the decision. Events from before this round have none; readers
  look it up from `owner_words` when they need it, and otherwise leave it out.
- 🟥 **Nothing reads it to decide:** which words count for a gate stays as it is (by the work item
  the session was on, ownerWords.ts:148-149).

## work_item_stop

```
work_item_stop({token, why})
```

- 🟥 **`token`:** the item's agent_token. Only the session that took the item up last has it
  (resume voids the earlier token). An item held by a session that is gone needs no stop: any
  session resumes it (take-over).
- 🟥 **`why`** is required, markdown: why work stops here and what is left ("waiting on the API
  team's answer; the migration is written, not run"). Empty is refused.
- 🟥 **No Owner words needed (Q2, answered: "Agent alone").** A stop changes nothing in the
  work: the item stays at its step with its pending gate or skip, and nothing passes.
  Agent decides it, as it decides to report.
- 🟧 **What it stores:** `work_item_stopped {work_item_id, why, stage, step, session_id?, implicit?:
  'switched'}`. The tool's event names the session found for the call (see "Where it is
  enforced"), or none when none is found. A token works from any session, so whichever session makes the call, a stop of an
  open item that isn't stopped is always accepted and recorded: the fold releases the session
  `held_by` names (none, if it is null), whoever called. The fold clears `held_by`, nulls that
  session's `work_item_id` and sets its `left` (only while its `work_item_id` is this item),
  and sets the item's `stopped: {at, why, stage, step, implicit} | null`, which the next
  `work_item_resumed` clears. It is a publish moment
  (`isPublishMoment`), so other machines see it.
- 🟥 **Not an item move** (`ITEM_MOVES`, closing.ts): a stop doesn't change the work, so Owner's
  "abandon it" said before Agent stopped still counts for an abandon (round 20's window).
- 🟩 **Not an acting call for Owner's inputs:** `work_item_stop` doesn't settle Owner's open prompt
  (ownerInputs.ts:101-115), so in "Owner: stop that and do KEE-2" -> stop -> start, the next
  take-up claims the prompt as a `start`, not friction on the stopped item. A refused take-up must
  not keep the prompt either: today a take-up's PreToolUse marks the open input `takesUp`
  (ownerInputs.ts:102-104), after which every later trace of the session is skipped
  (ownerInputs.ts:100), so the refusal is never seen. Now a take-up's PostToolUse or
  PostToolUseFailure that is not directly preceded by that session's `session_bound` took nothing
  up, as `takeUpsOf` decides it (ownerInputs.ts:160-170), whether or not the hook saw an error (an
  MCP result's content array is never flagged, hooks.ts:119-123): it puts the input back to role
  `input`, still open and not taken up. So in
  "Owner: do KEE-2" -> refused start -> stop -> start, the prompt is the start of KEE-2, and in
  "Owner: do KEE-2" -> refused start -> `work_item_report` on X, it is input on X. An accepted stop
  (a `work_item_stopped`, not implicit, stamped with that session's id; for a stop whose call had
  no session found, the session that took the item up last, since a refused stop's trace can't be
  told from an accepted one's) marks the open input as leading to a stop, so a refused stop
  marks nothing: a take-up that follows still claims it as its start or
  resume; if none does, it ends with role `stop` and no work item, which is not friction (Q7). So
  "Owner: park this" -> stop -> nothing is no friction on X. All four sequences tested.
- 🟥 **Its token afterwards:** the token still names the item, but `work_item_report`,
  `work_item_gate`, `work_item_skip` and `work_item_deliver` on a stopped item are refused: "You
  stopped work item X (why). Resume it (work_item_resume) to go on." `work_item_status` and
  `work_item_update` (title, description, key) still work. A resume issues a new token, as today.
  `refuseIfStopped` runs after `refuseIfClosed` (work.ts:426), and only on an active item, so a
  closed item that was stopped once gets the closed message.
- 🟥 **Refused:** an unknown token; a closed item ("it is delivered" / "abandoned": it holds no
  session already); an item already stopped ("already stopped at <when>: <why>").
- 🟥 **The answer:** "Work item X is stopped at step 2.1. This session holds no work item now: start
  or resume one. X stays open; any session resumes it with work_item_resume({key: "X"})." It goes
  through `withOwnerQuestions` as deliver's does, and is worded from the state after that reading:
  only when an Owner gate or skip still waits on X does it add "Owner's words on it count only in a
  session on X: Owner decides it after X is resumed." `stopped.stage/step` is where the item was
  when stopped, as history; the answer and every reader show the item's current position, which a
  decision read during the stop's own reading may have moved.
- 🟥 **The tool description** says what a stop is, that it differs from `work_item_abandon` (which
  closes the item and needs Owner's words), and that one session works on one item at a time. It
  joins the tool call shapes (app.ts:235), the README's tools table and the skills.

## An item waiting on Owner (issue question 1, Q6 answered)

- 🟩 **It still holds the session; waiting on Owner releases nothing by itself.** Owner's words on
  an Owner gate or skip are read only from traces on the item: a released session's next words
  would go on no item, and Owner's "yes" there would decide nothing. Keeping the session on the item
  is what lets Owner answer in it.
- 🟩 **If Owner wants other work done meanwhile,** Agent stops the item, and a later session resumes
  it for Owner to decide. The refusal says so when the held item waits on Owner: "X waits for
  Owner's gate; Owner can decide it here now, or stop X first to work on something else and decide
  it after X is resumed."
- 🟥 **Drillmaster's own gate review** in flight: the item still holds the session; a stop doesn't
  cancel the review, whose verdict lands on the item as usual.

## A session that ends while it holds an item (Q3, answered)

- 🟥 **Nothing is recorded.** Owner: "this is too much book keeping. i just don't want one session
  to have more than one work item". No SessionEnd hook: an item whose session ended stays held on
  paper by it, and any session resumes it (take-over).

## How a stop shows (issue question 3)

- 🟥 **Item page** (workItemPage.ts, viewer WorkItemPage): the timeline shows each stop ("stopped at
  2.1: why"; implicit ones as "left without a stop: the session took up Y"),
  and each take-over recorded with `took_over_from` (a take-over by a call with no session found,
  which the fold derives from `session_bound`, is not shown). While stopped, the header shows "Stopped <when>: <why>" next to the status,
  which stays `active`. `WorkItemPage` gains `stopped`.
- 🟥 **Viewer list** (List.tsx, WorkItemsPage.tsx): an open stopped item's `where` reads "stopped at
  2.1"; `WorkItemsEntry` gains `stopped`. No new filter tab: a stopped item is active.
- 🟥 **Process page** (workflowPage.ts): a stopped item stays at its step, marked stopped.
- 🟥 **`work_item_status`** (by token, key or id) and **`work_item_find`'s lines** say "stopped
  <when>: <why>" for a stopped item, and "held by a session, last active <when>" for a held one
  (next to `sessions`, app.ts:2116), which helps before a take-over. `work_item_find` gets no new
  filter.
- 🟥 **Retrospective** (retro.ts): a new line, "Work items stopped since the last retrospective and
  still open", each with id, name, step, when and why, the implicit ones marked "left without a
  stop"; and a count of take-ups refused because the session held another item. The open items
  line shows which are stopped, and for held ones when their session was last active. The stop
  events join the report lines as the item's other events do.
- 🟥 **Friction:** a stop is not friction. Friction is Owner's input, and a stop is Agent's call;
  Owner's words that led to it settle on the next take-up, or, with none, end as role `stop`, which
  is not friction (see "Not an acting call"): a deliberate
  change, since by today's rule the stop, an acting `work_*` call, would settle them as `input` on
  the stopped item, which is friction (ownerInputs.ts:39). After a stop,
  Owner's words in that session go on no item. A stop is not counted in any measure.
- 🟥 **Wording:** the texts say "stop work on X" or "stopped", never bare "stop", which is also
  Claude Code's `Stop` hook (traced as `hook: 'Stop'`).
- 🟥 **Measures:** unchanged. A stopped period still counts in an item's minutes when it is
  delivered (start to delivery, measures.ts:162); the stop shows why it took long.

## Sessions that already hold an item at upgrade (issue question 4)

- 🟥 **Nothing is migrated.** `held_by` is folded from the events already there: each open item is
  held by the session that last took it up, and a session that switched before the upgrade holds
  only its latest item (its `session_bound` to the second cleared the first's `held_by`). No stop is
  recorded for switches before the upgrade: the retrospective's stopped line starts
  empty, and its open items line shows how long each holding session has been quiet.
- 🟥 **A session that is open across the upgrade** holds its current item and is refused a second
  take-up from the next call, as any session. Sessions from before that are gone hold their items
  only on paper: any session resumes those (take-over), and a new session holds nothing.
- 🟥 **A server before this round** ignores `work_item_stopped` and `take_up_refused` (the fold has
  no default case) and doesn't refuse. Owner upgrades every machine first, as the README's
  "Upgrading" says. The repository layout doesn't change. `session_bound` is not a publish moment,
  so `held_by` on another machine is behind until its next import; it only informs there.

## The session brief (issue question 5)

- 🟩 **A session that holds an item** (SessionStart after compact or resume): "You are on work item X
  (KEE-12 "title"), at work step 2.1. This session holds it: one session works on one work item at
  a time. Deliver it, ask Owner whether to abandon it, or stop work on it (work_item_stop, with
  why) before taking up another."
- 🟩 **A session that left its item** (from `sessions[id].left`): stopped, "You stopped work on X
  (why); it stays open."; taken over, "X was taken up in another session; this session holds no
  work item." Each then says to start or resume one.
- 🟩 **A new session:** today's line, plus "One session works on one work item at a time."
- 🟩 **`work_item_start`'s and `work_item_resume`'s answers** add: "This session now holds X: stop
  work on it (work_item_stop) before taking up another." Delivered and abandoned stay as round 20
  has them.
- 🟥 **Skills:** `work` says one item per session, when to stop work on an item (Owner switches you
  to other work, or you are blocked and Owner agrees to park it) versus abandon (Owner ends it),
  that a waiting Owner gate needs a session on the item, and that subagents share the session.
  `concept` gets "stop" and "hold".

## Abandon (round 20) and reopening (#49) (issue question 6)

- 🟥 **Deliver and abandon release the session,** through `held_by`, and keep its traces on the
  closed item, as today. An abandon can be made from any session by key (a Dispatcher's too): it
  releases whichever session held the item; that session's next token call is refused as
  abandoned, as today.
- 🟥 **Stop and abandon differ:** stop is Agent's, keeps the item open and resumable; abandon is
  Owner's, closes it. An item can be stopped and later abandoned; a closed item can't be stopped.
- 🟥 **Abandoning doesn't need the item held,** and a session that holds one item may still abandon
  another (it takes nothing up).
- 🟥 **Reopening (#49, not built):** a reopened item is held by no session until it is resumed;
  reopening must not bind. `held_by` is null on every closed item, so #49 only has to leave it so.
  A note goes on #49.

## Events

- 🟥 `work_item_stopped` (new): `{work_item_id, why, stage, step, session_id?, implicit?: 'switched'}`.
- 🟩 `take_up_refused` (new): `{session_id, tool, key?, work_item_id?, held: {work_item_id, key}}`.
- 🟥 `owner_session_id?` on every record made from Owner's words (see "Owner's words carry their
  session").
- 🟥 `session_id?` on every event a Drillmaster tool call writes (see "Where it is enforced").
- 🟩 `session_bound`'s shape is unchanged. Its fold changes `held_by`, the session's
  `work_item_id`, `left` and runs the take-over only when the item's latest take-up event carried no
  `session_id`; otherwise it changes nothing (see "The model").
- 🟩 `work_item_resumed` gains `took_over_from?: <session_id>`, the session that held the item when
  the call (with its session found) took it over; the timeline and the retrospective read it.

## Tests that change

- 🟥 **`ownerDecides`** (test/helpers.ts:231-245; 14 call sites: 12 in test/api,
  test/viewer/global-setup.ts:186 and helpers.ts:174) binds one session to each item it asks about by a fake resume
  PostToolUse. With the safety net, rebinding `s1` from one open item to another would stop the
  first. The helper binds, for each item, the session that holds it (`held_by`) when there is one,
  and otherwise a session of its own (`${sessionId}-${workItemId}`), and posts each item's words in
  that session; so a test that bound `s1` itself is not turned into a take-over. Words for
  questions on no work item (a hand-in, a staged change; helpers.ts:174, stage.test.ts:92, 124,
  retro.test.ts:138, 143) go in one prompt in `sessionId`, which binds nothing. Other tests that
  post hooks for several open items under one session id are audited the same way, the viewer's
  global setup included, whose fixtures may shift (Build order 6).

## Stacking and version

- 🟥 From the Dispatcher: #53, #55 and #52's PR #58 are merged, and main is 0.20.0. When building,
  `origin/main` is merged into this branch (never rebased), the version is 0.21.0, and the PR goes
  against `main`, with no stack below it.

## Build order

Tests first in each phase; each phase leaves the suite green.

1. 🟩 In a sandbox with Owner's permission rules in place, check that a PreToolUse `updatedInput`
   without `permissionDecision` changes an MCP tool call's input, that `session_id` reaches
   `/tools/call`, and that Owner is still asked as before. Done: auto mode refuses it, so Owner
   chose matching the call's tool use id instead (see "Where it is enforced"); also checked that
   `_meta["claudecode/toolUseId"]` matches the hook's `tool_use_id`.
2. 🟥 Core: `owner_session_id` on every record made from Owner's words, `held_by`, `stopped`,
   `left`, the fold of `work_item_stopped`, of `session_bound`, and of `work_item_started` and
   `work_item_resumed` carrying `session_id` (holder, the session's item, `left`, `stopped`, the
   take-over), `refuseIfStopped`, `isPublishMoment`, stop not settling Owner's input,
   `ownerDecides`. Unit tests: fold (bind, rebind, take-over, stop, deliver, abandon, a take-over
   then the old holder rebinding), events from before this round (a silent switch holds only the
   latest), a late `session_bound` after a take-over by a call with its session found (changes
   nothing), a stop from a session that doesn't hold the item; prompt -> stop -> start and prompt
   -> refused start -> stop -> start are starts of the new item, and prompt -> refused start ->
   report is input on the held item, prompt -> stop -> nothing is role `stop`; a take-up's
   PostToolUse not preceded by its `session_bound` reopening the input.
3. 🟧 Hook and calls: the shim forwarding `_meta`'s tool use id, `callTool`'s lookup in one lock
   turn, `session_id` on every event a Drillmaster call writes, the
   take-ups' check and bind in the lock (`SessionHoldsItem`, `take_up_refused`, start's check in
   `plan()`), the held item's resume let through, an item waiting on Owner, the safety net, the
   take-over line, the session brief. Hook tests with recorded payloads (test/hooks), including a
   subagent's trace landing between a take-up's call and its PostToolUse, and a session resuming
   its own item still counted as a take-up; a call whose id has no trace goes ahead without a
   session; `workflow_setup` with a tool use id in a new folder still sets up.
4. 🟥 Tool: `work_item_stop` in app.ts with schema, description and refusals; token calls on a
   stopped item; start's and resume's answers, the take-over line. API tests: stop then resume in
   another session; stop with an Owner gate pending, Owner's "yes" after the stop in that session
   doesn't decide it, and does after resume; Owner's words before the stop decide the gate during
   the stop's own reading, and the answer says so; stop then abandon with Owner's words from before
   the stop.
5. 🟥 Readers: `work_item_status`, `work_item_find`, retrospective lines, item page, process page.
6. 🟥 Viewer: types, list row, item page header and timeline; fixtures and specs, and the global
   setup's `ownerDecides` calls.
7. 🟥 Skills (`work`, `concept`), README tools table, PRODUCT.md.
8. 🟥 Version (from the Dispatcher), typecheck, full suite, viewer tests, `npm run bundle`
   (SOURCES.sha256 matches).
9. 🟥 Sandbox (`sandbox-test` skill) and a test guide: start KEE-1; start KEE-2 is refused naming
   KEE-1; stop work on KEE-1 with a reason; start KEE-2; in a second session resume KEE-1 (and the
   first session's brief says it was taken over); a subagent's start while the session holds an item
   is refused; the viewer and retrospective show the stops.

## Questions for Owner

Asked one at a time, each with a recommendation.

- 🟧 Q1 (answered): enforced by the server's tools, which know the session of every Drillmaster
  tool call. (While building, how they learn it changed from the hook rewriting the call to the
  call's tool use id; see "Where it is enforced".) Owner: the server receives `work_item_start(hook(payload,
  environment))`, and "we might as well log session_id for all commands while we are at it",
  meaning the Drillmaster tools.
- 🟥 Q2 (answered): a stop doesn't need Owner's words. Owner chose "Agent alone": Agent stops with
  a reason, and Owner sees every stop on the item page and in the retrospective.
- 🟥 Q3 (answered): a session that ends is not recorded. Owner: "this is too much book keeping. i
  just don't want one session to have more than one work item".
- 🟥 Q4 (answered): a session may take over an item another session holds. Owner chose "Allow, say
  so": as today, with the resume's answer saying when the other session was last active and that
  its token is void, and the item's timeline showing it.
- 🟥 Q5 (answered): a session and its subagents count as one session, by `session_id` alone.
  Checked in Claude Code 2.1.346: a subagent's hook payloads carry the parent's `session_id`, plus
  `agent_id` and `agent_type`, which the main agent's lack. Owner first weighed a key of
  `session_id` + `agent_id`, then, since Owner only talks to the main agent and Owner's words on a
  subagent's item would never be read: "then we only need session_id".
- 🟥 Q6 (answered): an item waiting for Owner's gate keeps the session on it. Owner: "yes it stays
  on until someone takes it": until another session resumes it (take-over), or Agent stops work on
  it, or it is delivered or abandoned.
- 🟥 Q7 (answered): a stop is not friction. Owner chose "Not friction": stops are listed with their
  reasons. Owner's words that led to a stop are settled by the next take-up, not by the stop, which
  today's rule would make friction on the stopped item (see "Friction").

## Done when

- 🟧 Every Drillmaster tool call is matched to its session (setup before the project exists aside),
  and the events those calls write store it;
  every record made from Owner's words stores the session Owner said them in.
- 🟥 A second start or resume in a session that holds an open item is refused, and the refusal says
  how to release it.
- 🟥 `work_item_stop` releases the session and records why; the item stays open and any session
  resumes it; a take-over says so.
- 🟥 Stops show on the item page, in the viewer's list, in status and find, and in the
  retrospective; a switch the refusal missed is recorded as left without a stop.
- 🟥 The session brief and start's and resume's answers say which item the session holds; the
  retrospective counts refused take-ups; the skills and README describe stops.
- 🟥 The suite, viewer tests, typecheck and bundle pass, and the sandbox shows the guide's steps.
