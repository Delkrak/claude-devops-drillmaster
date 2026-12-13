# Round 20: a work item that was abandoned ends early, with a reason and a post mortem (issue #44)

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟧 not built, new or
changed since the version Owner last saw; 🟩 built.

## Context

Owner: "please start work on making a work_item_drop or something like that so we can close up
work we abandon."

Round 17 (#39, 0.15.0) gives the work tools `work_item_start`, `work_item_resume`,
`work_item_update`, `work_item_skip`, `work_item_report`, `work_item_gate`, `work_item_deliver`
and `work_item_status`. A work item ends only by `work_item_deliver`, which needs every gate
passed, a key and Agent's post mortem. An item that is abandoned stays `active` for good:

- `isOpen` (work.ts:637) holds it open, so `work_item_resume` offers it and its key stays taken
  (`openItemsWithKey`, the uniqueness check at app.ts:2003);
- the retrospective lists it among the open items (retro.ts:564, 688) and reads its events every
  time (retro.ts:565);
- the project summary counts it as active (views.ts:33), and the viewer's list shows it under
  "active";
- its branch in the Drillmaster repository is never merged (`isComplete`,
  repositoryLayout.ts:79), so it stays a branch for good;
- an apply's note names it among the open work items (app.ts:1753).

Keeper has three kinds of such item today (Owner, through Keeper's Dispatcher: "we need a drop
work item tool in drillmaster to get out of this one"):

- 🟩 **Built and merged, never closed out** (about nine): the work shipped, but the item stopped
  at its last steps. Closing each through those steps takes minutes and sometimes a question to
  Owner, which is pointless for work this old.
- 🟩 **Stale duplicates:** for example a first refine of work that was delivered under another
  item.
- 🟩 **Abandoned:** `new: ...` items from before keys, left at an early step for weeks.

The word "drop" exists only for the staged change: `workflow_stage({action: "drop"})` is decided
by Owner's words in chat, read by Drillmaster (`staged_drop`, questions.ts:185, app.ts:1765).

Three rounds of an independent review read this plan against the issue and the code; their
findings (the window, `isOpen`, the question's key, words from other sessions, missed readers, a
close and a delivery crossing, friction, background events) are folded in below. Then Owner
answered the seven questions: the tool became `work_item_abandon`, with a post mortem; an
abandoned item keeps its key; reopening closed work items is a separate issue. A fourth review
read the plan after those answers, and a fifth checked that Drillmaster cannot dispute an
abandon Owner approved. Owner approved the plan for building on 2026-12-13.

This round builds on round 17's `work_item_*` API. Round 19 (#43, the rename to `drillmaster`)
also stacks on round 17; see "Stacking" below.

## What changes for Owner

- 🟩 Owner says in chat that a work item is abandoned ("abandon KEE-12, we went another way").
  Agent calls `work_item_abandon` with the item, a reason and its post mortem. Drillmaster reads
  Owner's words, and the item ends as abandoned: a normal work item, closed early, not delivered.
  Drillmaster writes its own post mortem on it, as after a delivery.
- 🟩 An abandoned item no longer shows as open anywhere: not to resume, not in the
  retrospective's open items, not in the active count. The viewer shows it under its own filter,
  "abandoned", with the reason, Owner's words and the post mortems on its page.
- 🟩 It keeps its key: a new item can't start with it, and it can't be resumed yet (reopening
  closed work items is a separate issue).
- 🟩 The retrospective lists the items abandoned since the last one, with their reasons and post
  mortems, so a workflow that makes work get abandoned shows.

## The API

```
work_item_abandon({key | work_item_id, why, post_mortem: {keep, change, experiment_reflections}})
```

- 🟩 **Name:** `work_item_abandon` (Owner's word). It is a `work_item_deliver` that ends early
  (Owner's word: "its like a normal work item, only it was terminated early"), and "drop" stays
  the staged change's word.
- 🟩 **It finds the item as `work_item_resume` does, not by token:** exactly one of `key` and
  `work_item_id`, checked by the server, as resume does (`openItemOf`, app.ts:2017-2032). An
  abandoned item usually has no session on it any more, and an Agent in a new session has no
  token for it; resuming first would bind the session, could move the item onto a newer workflow
  version, and is itself a move that shuts out Owner's earlier words (see "The window"). A key is
  compared with `sameKey` and never format-checked; a key matching several open items is refused
  with each one's line (`itemLine`), and one matching nothing with the list of open items.
- 🟩 **`why`** is required: Agent's account of why the work ends here, in markdown, as Owner
  gave it. It is stored and shown, and the judge reads it next to Owner's words.
- 🟩 **`post_mortem`** is required and is `work_item_deliver`'s: `keep`, `change` and
  `experiment_reflections`, its feedback refs resolved and refused as at delivery
  (`resolveFeedback(..., 'refuse')`, app.ts:1278). Its description says it is about the workflow,
  including what in it led to the work being abandoned, and may be short for work that ended
  early.
- 🟩 The tool description says what abandoning is, that Owner decides it in Owner's own words,
  and that finished work is delivered, not abandoned.

## Decisions (Owner answered Q1 to Q7; see "Questions for Owner")

### Who may abandon (Q1, answered)

- 🟩 **Only Owner, in Owner's own words** (Owner's word: "its should follow owner approval
  procedures"), read by Drillmaster as for a staged drop. Agent can't abandon on its own
  judgement: it would be a way out of a hard gate.
- 🟩 **Drillmaster can't dispute an abandon Owner approved** (Owner's word: "drillmaster cannot
  dispute an owner approved abandon like he can with a *_deliver"). Drillmaster's only part is
  to read whether Owner said it. It doesn't judge whether abandoning is right, nor Agent's `why`
  or post mortem: the judge sees the `why` only to know which work Owner's words are about, and
  its question asks nothing else. There is no Drillmaster gate, no review of the post mortem, and
  no label check on an abandon. The server's own refusals are about the call, not the decision:
  an unknown or ambiguous item, a closed item (already abandoned, delivered, or an old item
  delivered without Agent's post mortem), a feedback ref that doesn't resolve, an empty `why`, a
  line from another session that doesn't show which item it means (below), words read before the
  item's last move (stale), a delivery that crossed it and won, and the reviewer off or failing
  (no reading at all). Drillmaster's post mortem, written after the item is closed, never reopens
  or refuses it. The same Owner line may also decide other questions waiting in that reading (an
  Owner gate on another item, the staged change), as any reading does; that decides nothing
  about the abandon.
- 🟩 A new question kind `item_abandon` (questions.ts), read only when Agent calls abandon, as
  `staged_drop` is (`extraQuestions` of `decideFromOwnerWords`). Its question: "Did Owner say to
  abandon work item KEE-12 "title", so it ends early without being delivered? Accepted only when
  Owner said to abandon, drop, close out or stop that work item; a no, a pause, or a change to the
  work is rejected. Don't weigh Agent's reason or whether abandoning is wise: it is Owner's call,
  and the reason is shown only so you know which work this is. A line said in a session on this
  work item may mean it without naming it ("drop it"); a line said in any other session counts
  only when it shows that it means this item: it names its key, work item id or title, or it
  answers Agent's question just before it that named the item ("yes" to "shall I abandon KEE-12
  and KEE-14?"). A "drop it" that shows no item may be about another item or the staged change."
- 🟩 **The judge's prompt** (`buildOwnerWordsPrompt`, review.ts:160-183) gets the abandon in its
  rules: under "Accepted", "or said to abandon, drop or close out the work item, whatever Agent's
  reason says"; under "Rejected", "an abandon Owner did not ask for, or said no to". Its rule
  "leave a question out when it is unclear" stays: an unclear reading is recorded as judged
  (app.ts:1347), so the refusal of an abandon left undecided says Owner has to say it again,
  naming the item.
- 🟩 **Which item the words mean, checked by the server.** `OwnerWords` gains `on_item?: string`,
  the `work_item_id` of the line's trace, which `ownerWordsIn` keeps in `since: 'event'` mode
  (today it drops it, ownerWords.ts:144, 162-170), and `buildOwnerWordsPrompt` marks each Owner
  line said in a session on the item. For an accepted abandon whose line is not on the item, the
  server checks, as `namesHandIn` does for a hand-in in `readOwnerWords`, that the words show the
  item: its key, work item id or title (case and punctuation aside) is in the line's full `words`
  (an AskUserQuestion answer's words include Agent's question, ownerWords.ts:55-61, unlike its
  `own_words`), or in the judge's quote, or in the Agent line just before Owner's line in the
  window. Otherwise the acceptance doesn't count and the call is refused. This check is only about
  which item Owner meant, never about whether to abandon it. Tested: Owner answers "Yes" to an
  AskUserQuestion that names the item (accepted); Owner says "abandon the ones you listed" after
  Agent's message listing them by key (accepted for each); a bare "drop it" in another session
  (refused). `decides_on` holds the item's line, where it is, and Agent's `why`.
- 🟩 **Only words this project traced count.** Owner's words are read from the project's own
  traces, which the hooks of sessions in the project's folder write. A Dispatcher session in
  another folder can call the tool only through this project's server, and words Owner said there
  are never read: the Dispatcher tells Owner to say it in a session of the project, and the call
  is refused until Owner has.
- 🟩 **The window:** Owner's words since the item's last move, in every session
  (`{since: 'event', event}`). The item's last move is its latest event of these types, named in
  one list (`ITEM_MOVES`): the events Agent's own calls write, `work_item_started`,
  `work_item_resumed`, `work_reported`, `gate_submitted`, `step_skip_requested`,
  `labels_reported`, `work_item_edited`, and old `input_set` events (no writer today, read as
  Agent's moves). Verdicts (`gate_verdict`, `step_skip_decided`), `review_failed` and
  `work_item_updated` are not moves: Drillmaster's background review, or an Owner decision read
  from chat, can write them (`work_item_updated` through `moveOn`, work.ts:284) after Owner said
  "abandon it" and before Agent calls, which would shut Owner's line out. Records about the item
  are not moves either: `work_trace`, `session_bound`, `owner_words_judged`, `owner_commented`,
  `post_mortem_written`, `labels_checked`, `labels_needed`, and the measures and friction
  records. Traces are left out because every trace of a session on the item carries its
  `work_item_id` (events.ts:401-404): counting from the latest one would open the window after
  Owner's own words (ownerWords.ts:121-126). An abandoned item's own sessions are usually over,
  so Owner says it in whatever session is open now; words from before the item's last move don't
  count, so an old "drop it" doesn't outlive work done after it.
- 🟩 **The question's key** is `item_abandon <work_item_id> <last move's event id>`, so a reading
  made before the item moved is stale and skipped when `readOwnerWords` builds the questions again
  in the lock (app.ts:1366-1367), as `staged_drop`'s key carries the last edit. `extraQuestions`
  returns no `item_abandon` question for an item that is no longer open, so a delivery that lands
  meanwhile wins.
- 🟩 **Accepted:** `work_item_abandoned` and Agent's `post_mortem_written` are stored together,
  as delivery stores its two. **Not found:** refused (403), as a staged drop is: "Drillmaster did
  not find Owner saying to abandon work item X since its last move, so it stays open. Owner
  decides it in Owner's own words." With the judge's why when it gave one. Nothing is stored.
- 🟩 **The reviewer off or failing:** refused, nothing stored, as a staged drop is today.

### What abandoning needs (Q2, answered)

- 🟩 **A reason and Agent's post mortem** (Owner's word: `work_item_abandon({key | work_item_id,
  why, post_mortem})`). Then **Drillmaster writes its post mortem** in the background, as after a
  delivery (app.ts:1281), and the retrospective writes any that is missing (app.ts:1482 reads
  delivered and abandoned items). Its prompt (retro.ts:814) says the item was abandoned at step
  X, with Agent's reason and Owner's words, and asks what in the workflow led there. For an
  abandoned item the prompt leaves `measuresToJudge` out and the post mortem stores no
  `measured` or `judged_through`, so the readers of judged measures skip it with no change of
  their own: `judgedMeasuresOf` (measures.ts:77-80), `itemsToJudgeLate` (judgedMeasures.ts:62-76),
  the retrospective's occurrence lines (retro.ts:589-593) and the viewer's marks (marks.ts:70).
  An abandoned item counts for no experiment (`itemsCountedFor` gives it no number,
  retro.ts:808-810); the prompt asks how each running experiment bore on the work, not how the
  item counted for it. Tested: an abandoned item's Drillmaster post mortem has no `measured`, and
  Owner speaking on it afterwards triggers no late judging.
- 🟩 **The post mortem and `why` are checked before Owner's words are read.** The feedback refs
  are resolved and refused as at delivery (app.ts:1277-1278), and an empty `why` is refused, all
  before `readOwnerWords`: a reading is recorded (`owner_words_judged`, app.ts:1347, 1385), so a
  refusal after it would leave Agent's corrected retry with no new words to read. The resolved
  post mortem and `why` travel with the `item_abandon` question, so the lock that accepts stores
  `work_item_abandoned` and `post_mortem_written` together. Tested: a bad ref is refused, and the
  retry with the same Owner words is accepted.
- 🟩 **The result** goes through `withOwnerQuestions`, as deliver's does (app.ts:1288), and adds no
  "retrospective due" note, since only deliveries count toward it.
- 🟩 **Any open item can be abandoned:** active at any step, with a gate or skip pending, past its
  last step, or without a key (delivery needs a key; abandoning doesn't). A pending gate or skip
  ends with it: the fold clears `pending_gate` and `pending_skip`, so their Owner questions go
  away.
- 🟩 **Work that shipped but was never closed out is abandoned too,** with a reason that says so
  ("merged in PR 12, never closed out"). The retrospective prompt and Drillmaster's post mortem
  prompt say that the reason tells abandoned work from work that shipped but was never closed
  out, so they don't read the second as abandonment.
- 🟩 **Any session may make the call,** a Dispatcher's included: the call names the item by key
  or id, and Owner's words count in whatever session of the project Owner said them.
- 🟩 **Not abandonable:** a delivered item (refused: "it is delivered"), and an old item delivered
  without Agent's post mortem (refused: deliver it with your post mortem instead, which closes
  it). An abandoned item again: refused, "already abandoned".
- 🟩 **A Drillmaster review or label check in flight** when the item is abandoned: the gate's
  judgement finds the item closed and returns `superseded` with its own note, "The work item was
  abandoned while Drillmaster was judging this gate." (app.ts:1907 says the gate was decided,
  which is not so here); a label-checked call finds it closed when it plans again in the lock and
  is refused with the abandoned text. An Owner gate's or skip's question is gone, and
  `work_item_status` says the item was abandoned instead of what waits for Owner.
- 🟩 **An abandon and a delivery that cross** (a server that doesn't know abandoning yet, or two
  machines through the repository's import): the fold's rule is that the first closing event
  wins. A `work_item_delivered` after `work_item_abandoned` is kept but doesn't reopen or deliver
  the item, and the reverse likewise; the item page's timeline shows both. Work events after the
  close are kept and folded as after delivery (traces, reports), never moving the item. The
  readers that read `work_item_delivered` themselves follow the same rule: `measureDeliveredItems`
  (measures.ts:141-169), and through it `deliveredSinceLastRetro` and `retrospectiveDue`
  (retro.ts:524-535), and `ownerInputsOf`'s `deliveredItems` (ownerInputs.ts:61) skip a delivery
  of an item whose first closing event is `work_item_abandoned`. One helper, `firstClosingOf`,
  gives it to all of them. Tested.

### Undo (Q3, answered: a separate issue)

- 🟩 **Reopening is not in this round** (Owner's word: "we need this as a separate issue, as we
  would need this for a delivered item as well"). Owner wants abandoned items resumable; a later
  round (issue #49) reopens abandoned and delivered items alike, deciding there whether Owner's
  words are needed, what happens to the post mortems, the merged branch, the key and the
  measures.
- 🟩 **Until then,** `work_item_resume` of an abandoned item is refused: "Work item X was abandoned
  (why); reopening a closed work item isn't possible yet, and its key stays with it." By id, `openItemOf`'s closed refusal (app.ts:2024) says abandoned or delivered,
  whichever it was. By key, open items are looked up first, as today; only when none matches are
  abandoned items with that key looked up, and the refusal lists every one (id, title, when
  abandoned, why).
- 🟩 **Nothing here blocks the reopening round:** `work_item_abandoned` keeps the step it stopped
  at, and the fold's "a closing event on a closed item is kept but ignored" rule is one function
  (`firstClosingOf`), which that round can extend to reopen events.

### Keys (Q4, answered: the key stays taken)

- 🟩 **An abandoned item is closed, not open.** `isOpen` (work.ts:637) is written as `status ===
  'active' || (status === 'delivered' && !post_mortems.includes('agent'))`, so it is false for an
  abandoned item: resume doesn't take it up and the open lists don't show it.
- 🟩 **But it keeps its key** (Owner's answer). A key is held by the open items and the abandoned
  items that have it: `keyHolders(state, key)` replaces `openItemsWithKey` in the uniqueness check
  (app.ts:2003), which `work_item_start` and `work_item_update` (a patch setting `key`) both run.
  Delivered items hold no key, as today. The start's re-plan snapshot (app.ts:1052) reads
  `keyHolders` too, so an abandon landing during a start's label check is seen. The refusal for an abandoned holder names it: "Key KEE-12
  is held by abandoned work item wi_... "title" (why). Reopening a closed work item isn't possible
  yet: ask Owner for the key to use instead." An open holder's refusal stays as today (resume it).
- 🟩 Items without a key (the old `new: ...` ones) hold no key, and old data with two items on one
  key still reads, as round 17 says: nothing assumes uniqueness.

### Old abandoned items (Q5, answered)

- 🟩 **No bulk tool.** Agent calls `work_item_abandon` once per item, each with its own reason and
  post mortem (short for old items). Owner can approve several in one line: Agent lists them
  (each by key or work item id), and Owner says "abandon those" or "abandon KEE-7 and KEE-9".
  Each call's window reaches back to that item's last move, so the one line counts for each; the
  judge decides each item on its own, and the server's naming check finds each item in Agent's
  list just before Owner's line. A group Owner names only by a description ("the `new:` items")
  with no list before it shows no item, so Agent lists them first.
- 🟩 To help Agent find them, a call refused for an unknown key lists the open items with when
  each last moved (`itemLine` gains "last moved 2026-11-02"), and the skill tells Agent to show
  Owner that list before abandoning old items.

### Where an abandoned item shows (Q6, answered)

- 🟩 **State:** `WorkItemState.status` gains `'abandoned'`; `abandoned: {at, why, quote,
  owner_words, stage, step} | null` is new. Every reader of `status === 'active'` and
  `'delivered'` is checked (list below).
- 🟩 **Agent's calls with its token:** every work tool on an abandoned item is refused: "Work item
  X was abandoned: it doesn't change any more." `work_item_status` still answers, saying it was
  abandoned, why, and at which step. `refuseIfDelivered` (work.ts:417) becomes `refuseIfClosed`,
  for both; an `added_step` report (a fix to delivered work, work.ts:423) is refused on an
  abandoned item. The token calls' closed refusal (app.ts:1137) says abandoned or delivered,
  whichever it was.
- 🟩 **The session brief** (hooks.ts:290): a session still bound to an abandoned item reads "Your
  last work item X was abandoned. Start new work with work_item_start, or take up one with
  work_item_resume." Traces of that session still go on the item, as after delivery. Today any
  item not delivered falls through to "You are on work item X at step..." and prints its pending
  gate (hooks.ts:290-297); the abandoned branch comes before both, and the fold has cleared the
  pending gate. Hook test: a session bound to an abandoned item.
- 🟩 **The process page** (workflowPage.ts:300): an abandoned item is left out, as a delivered one
  is, instead of standing at a step or in `waitingToDeliver`; it is counted as `abandonedCount`
  next to `deliveredCount`.
- 🟩 **The item page** (workItemPage.ts, viewer WorkItemPage): status "abandoned"; an "Abandoned"
  block in place of "Delivered", with when, the reason, Owner's quote, the step it stopped at and
  the post mortems (as the delivered block shows them, workItemPage.ts:210); the route shows the
  steps passed and skipped as they were, the step it stopped at marked "abandoned here", and the
  rest not reached. The timeline shows the `work_item_abandoned` event. The viewer's WorkItemPage
  (WorkItemPage.tsx:19-51) reads `page.delivered` and `afterDelivery` for its marks; it gets
  `page.abandoned` beside them, with no "after delivery" mark.
- 🟩 **The viewer's lists:** the status filter gets a fourth tab, "abandoned" (List.tsx:165,190),
  with its count (List.tsx:182, WorkItemsPage.tsx:24-27); a row's `where` reads "abandoned at
  2.1" and it gets an abandoned style next to `ItemRow.delivered` (List.tsx:233,
  WorkItemsPage.tsx:51-52); `WorkItemsEntry.status` and `WorkItemPage.status` gain
  `'abandoned'`; the list's summary for an abandoned item is its reason.
- 🟩 **The project summary** (views.ts:33): `active` stays the active count, so an abandoned item
  leaves it. An `abandoned` count is added next to it.
- 🟩 **Measures:** an abandoned item is in none. `measureDeliveredItems` takes delivered items
  only, as today, so abandoned items stay out of counted measures (its weeks open would skew
  `minutes_per_item`), judged measures (Drillmaster's post mortem on it judges none, as under
  "What abandoning needs"), baselines, label splits and experiments' `judge_after` (tested). The retrospective due
  count counts deliveries only.
- 🟩 **Friction:** Owner's inputs on an abandoned item stay friction by today's rule
  (`isFriction`, ownerInputs.ts:120-126): the viewer's marks (marks.ts:82) show them on its page,
  and the retrospective reads them with its report lines. They count in no measure, since the
  item is in none. The line in which Owner said to abandon is a decision, not friction:
  `work_item_abandoned` carries its `owner_words`, which `ownerInputsOf` already reads as a
  decision (ownerInputs.ts:54). Tested, including words said in a session bound to another item,
  where the line must not count as friction on that other item.
- 🟩 **The retrospective:** a new line, "Work items abandoned since the last retrospective", each
  with its id, name, the step it stopped at and the reason; their events since the last
  retrospective, post mortems included, join the report lines (`recentItemIds`), as open items'
  do now. They leave the open items (retro.ts:564, 688), which already read `status ===
  'active'`.
- 🟩 **The Drillmaster repository:** an abandoned item is complete once both post mortems are
  written, as a delivered one is (`isComplete` reads `delivered` or `abandoned`), so its branch is
  squash-merged to main and deleted. The publisher's `entry.complete`
  (repositoryPublisher.ts:257) follows `isComplete`. `mergeMessage` (repositoryLayout.ts:182) gets
  an abandoned form, from `item.issue` as the delivered one: `wi_... (KEE-12: title): abandoned at
  step 2.1 on workflow X: <why, first line>`. `work_item_abandoned` joins the `isPublishMoment`
  cases (repositoryLayout.ts:158-170). Once the folder is on main, a later event on the item (a
  crossing delivery, a trace) goes on main with the project's events, as after delivery
  (repositoryPublisher.ts:236-238).
- 🟩 **An apply's note** (app.ts:1753) and Owner-input reading (ownerInputs.ts:61) are unchanged
  but for `firstClosingOf`: the first reads `'active'`; the second marks input after delivery,
  and words after abandoning go on the item as after delivery (`after_delivery` stays delivery
  only).

### Events

- 🟩 `work_item_abandoned` (new): `{work_item_id, why, quote, owner_words, stage, step}` at the
  item's position when abandoned (`stage`, `step` null past its last step), stored with Agent's
  `post_mortem_written`. A server from before this round ignores it, so it would still show the
  item as open and let Agent go on with it. Owner upgrades every machine first, as the README's
  "Upgrading" says, and the fold's "first closing event wins" keeps a delivery that crosses an
  abandon from reopening the item. The repository layout doesn't change, so the layout pin
  (`refuseNewer`, repositoryPublisher.ts:82) stays as it is.

### Stacking (Q7, answered)

- 🟩 **Round 20 goes after round 19 (the rename):** round 17, then round 19, then round 20, one
  linear stack linked with `gh stack link`. This differs from the issue, which has #43 and #44
  both on round 17: a linear stack needs one of them on top of the other. The rename changes the
  command names in texts, the hook fixtures' tool prefix and the scan test for
  `devops-drillmaster`; every new text here (the session brief, the skill, refusals) would
  otherwise have to be renamed again. This branch merges round 19's branch in when round 19 is
  built (a merge, never a rebase), and its PR's base is round 19's branch. Version 0.17.0 (round
  19 is 0.16.0).
- 🟥 If Owner wants it before the rename instead: base round 17's branch, version 0.16.0, and
  round 19 moves to 0.17.0 and merges this in.

## Build order

Tests first in each phase; each phase leaves the suite green.

1. 🟩 Plan (this file) and the merge of round 19's branch, once it is built.
2. 🟩 Core: `work_item_abandoned`, the fold (`status`, `abandoned`, pending gate and skip
   cleared), `isOpen`, `refuseIfClosed`, the `item_abandon` question, its key, `ITEM_MOVES` and
   its window, `firstClosingOf`, `isComplete`, `mergeMessage`, `isPublishMoment`, the process
   page, Drillmaster's post mortem prompt, `keyHolders`. Unit tests: fold, open, the key still
   held (start and update refused), resume refused
   (by id and by key, with an open item holding the key too), measures and experiments leave
   abandoned items out, friction, merge message, a delivery after an abandon and an abandon after
   a delivery.
3. 🟩 The tool: `work_item_abandon` in app.ts with its schema, description and refusals; the post
   mortem as at delivery, and Drillmaster's in the background; old-field refusals; the tool list;
   `work_item_status` on an abandoned item; superseded reviews and label checks. API tests with
   the judge answering yes and no, the reviewer off, a pending Owner gate abandoned, by key and by
   id; Owner says "drop it" in the session bound to the item (accepted); Owner says "drop it" in
   another session without naming the item (rejected) and naming it (accepted, and refused by the
   server's own check when the judge accepts a line that doesn't name it); Agent moves the item
   after Owner's words (stale, rejected); Owner says abandon while a Drillmaster review is pending
   and its verdict, moving the item onto a newer workflow version (`work_item_updated`), lands
   before the call (accepted); a delivery lands while Owner's words are read (the delivery wins).
4. 🟩 Retrospective and status: the abandoned line, the report lines, the project summary, the
   session brief.
5. 🟩 Viewer: types, the filter tab, the item page's abandoned block and route mark; fixtures and
   specs.
6. 🟩 Skills (`work`: when and how to abandon, asking Owner first; `concept`: "abandoned"),
   README and PRODUCT.md.
7. 🟩 Version bump, typecheck, full suite, viewer tests, `npm run bundle` (SOURCES.sha256
   matches).
8. 🟥 Sandbox (`sandbox-test` skill) with `--reviewer claude` and a test guide: start KEE-1, gate a
   step, Owner says "abandon KEE-1, we're not doing it", Agent abandons it with a post mortem;
   Drillmaster's post mortem follows; the viewer shows it abandoned; an abandon Owner didn't ask
   for is refused; a new KEE-1 is refused, naming the abandoned one; resume of the abandoned one
   is refused; the retrospective lists it.

## Questions for Owner

Asked one at a time, each with a recommendation.

Owner's answers:

- 🟩 Q1: "its should follow owner approval procedures": decided by Owner's words in chat, read by
  Drillmaster, as written under "Who may abandon".
- 🟩 Q2: "good idea, its essentially a work_item_deliver that abandons early. Please look into
  the API rework to make sure this fits." Then, asked how it fits round 17's API: "i like the idea
  that its like a normal work item, only it was terminated early. It can have a different name,
  but `work_item_abandon({key | work_item_id, why, post_mortem})` would be perfect for that". So:
  the tool is `work_item_abandon`, with deliver's post mortem, and Drillmaster writes its own.

- 🟩 Q3: Owner chose "Resumable". Asked whether reopening needs Owner's words: "i think we need
  this as a separate issue, as we would need this for a delivered item as well". So reopening
  closed work items (abandoned and delivered) is a separate issue; this round refuses it, saying
  it isn't possible yet.

- 🟩 Q4: "Stays taken": an abandoned item keeps its key; a start or update with it is refused.

- 🟩 Q5: "One call per item": no bulk tool, as written under "Old abandoned items".

- 🟩 Q6: "Out of measures": in no counted or judged measure, baseline or experiment; listed in
  the retrospective with its reason and post mortems; Owner's inputs still shown as friction on
  its page.

- 🟩 Q7: "After the rename": round 17, round 19, round 20, version 0.17.0.

## Done when

- 🟩 Owner can have an abandoned work item closed in chat, with Agent's and Drillmaster's post
  mortems, and it shows as abandoned, with its reason, everywhere an item shows; it is no longer
  open, it keeps its key, and it counts in no measure.
- 🟩 An abandon Owner did not ask for is refused.
- 🟥 The suite, viewer tests, typecheck and bundle pass, and the sandbox shows the guide's steps.
