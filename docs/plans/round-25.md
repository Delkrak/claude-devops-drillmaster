# Round 25: each project's events and state are kept in memory, not replayed on every call (issue #59)

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟧 not built, new or
changed since the version Owner last saw; 🟩 built.

## Context

Owner: "server is really slow, is it parsing files all the time?" It is. The server keeps no
project state between calls:

- 🟩 Every hook runs `App.hook` (server/src/app.ts:1009-1029): `this.ports.store.read` reads the
  whole `events.jsonl` (`JsonlStore.read`, server/src/adapters/stores.ts:46-61), parses every line,
  sorts the events by `at` (`inTimeOrder`, stores.ts:7), runs `migrateEvent` on each (the wrapper
  in the constructor, app.ts:676), then `foldState` replays them all (state.ts:211). All of it
  inside the project lock (`withLockOn`, app.ts:693-698), so every session's hooks queue behind
  one another. Every hook then appends at least one `work_trace`, so the log keeps growing.
- 🟩 Every tool call does the same, often two or three times (a read before and after its
  appends: `foldState(await this.ports.store.read(...))` appears about 40 times in app.ts).
  Pages and some tools read outside the lock (app.ts:921-961, 1398).
- 🟩 Every viewer page does it once, and folds again inside the page (views.ts, workflowPage.ts,
  workItemPage.ts, drillmasterPage.ts, changesPage.ts, find.ts, history.ts). And the viewer reloads
  every open page each time any event is stored (the `stored` server-sent event, daemon/http.ts:71,
  server/viewer/src/api.ts `usePolled`), so with the viewer open each hook also costs one full page render
  per open page, on the same single thread.
- 🟩 Every publish to the Drillmaster repository reads the whole log (app.ts:816, 836, 853), and an
  import re-reads it to find the events it doesn't have (app.ts:889).

### Measured on main (0.20.0)

A synthetic project, made by running one work item's life through the real app (session start,
start, reports, two self gates, deliver, post mortem, hooks with a 30-line Bash output) and
copying it with new ids and later times. Traces are about 1 KB each, as real ones with an output
tail are. `JsonlStore` on a temp folder, never Owner's `~/.drillmaster`. Median of 7 runs, on
Owner's machine (Windows 11, Node 24):

| | 300 items, 33,000 events, 30,000 traces, 32 MB | 600 items, 66,000 events, 60,000 traces, 65 MB |
|---|---|---|
| read the file | 13 ms | 30 ms |
| `store.read` (read, parse, sort) | 66 ms | 141 ms |
| `migrateEvent` on all | 2 ms | 3 ms |
| `foldState` | 10 ms | 19 ms |
| hook PreToolUse | 75 ms | 169 ms |
| hook PostToolUse | 78 ms | 164 ms |
| hook SessionStart | 97 ms | 212 ms |
| tool `workflow_get` | 71 ms | 168 ms |
| tool `work_item_find` | 78 ms | 183 ms |
| page: work items list | 89 ms | 205 ms |
| page: workflow | 91 ms | 207 ms |
| page: one work item | 100 ms | 209 ms |
| page: drillmaster | 104 ms | 220 ms |
| page: changes | 86 ms | 212 ms |
| API project view (`/api/projects/<id>`) | 220 ms | 818 ms |
| 8 hooks at once (4 sessions, Pre and Post): the last answered after | 649 ms | 1,354 ms |
| heap held by the parsed events and the state | 33 MB | 66 MB |

- 🟩 Everything grows linearly with the log, and most of it is parsing JSON: the fold itself is
  10 to 20 ms. The project view grows faster than linearly (220 to 818 ms).
- 🟩 Not in the server, and not changed here: every hook also starts a `node` process
  (hooks/hooks.json, scripts/hook.mjs). That costs about 105 ms per hook on the same machine (a bare
  `node -e 0` is 84 ms), whatever the log's size. Once this round is built it is most of a hook's
  time. See "Not in this round".
- 🟩 The hook script gives up after 4 s (`POST_TIMEOUT_MS`, scripts/hook.mjs:6) and the trace is
  lost. At 165 ms a hook, about 24 queued hooks reach that, which a few busy sessions with the
  viewer open can do.

The generator and the timing script stay in the repository (`server/scripts/bench.mjs`, below), so
the numbers can be taken again before and after.

Four rounds of an independent review read this plan against the issue and the code; then Owner
answered Q1 to Q3 and approved the plan for building on 2026-12-16 ("please build").

## What changes for Owner

- 🟩 Nothing to do. Hooks and tool calls take about the same time with a long history as with a
  short one; viewer pages grow only by a few single passes over the events in memory. The log is
  read from disk once, when the server first serves the project; the server then uses more memory,
  about as much as the size of `events.jsonl`.
- 🟩 Nothing in the answers changes: every tool, hook, page and publish answers exactly what it
  answers today.

## Decisions

### One in-memory copy per project: `ProjectLog`

- 🟩 A new class, `ProjectLog` (server/src/projectLog.ts), owns each project's events and folded
  state in the server. `Drillmaster` keeps one per project key, made on first use. It wraps
  `ports.store`, so it works the same over `JsonlStore` and the tests' `MemoryStore`.
- 🟩 It holds:
  - `events`: the project's events in the order `read` gives today (below), each already through
    `migrateEvent`. The array is never changed after it is handed out: a change makes a new array
    (copying 66,000 pointers takes 0.1 ms). A caller that holds an array keeps a consistent
    snapshot, as with today's fresh read.
  - `ids`: a set of the event ids, for the import's "unseen" check.
  - `state`: `foldState(events)` for the current array, made when first asked for (below).
  - `version`: a counter, one more for every change, for the page cache (below).
  - `stored`: how much of the store the copy reflects (below).
- 🟩 The constructor's `read` wrapper (app.ts:676) goes: `migrateEvent` runs once per event, when
  it enters the copy. Each `this.ports.store.read(projectId)` in app.ts becomes
  `this.logOf(projectId).events()`, and each `foldState(<that>)` becomes `.state()`.

### Appending: applied to the state, not replayed

- 🟩 **The fold, split:** the fold is a loop over the events in one order, `inStagingOrder(events)`
  (state.ts:185-209), and `foldState`'s body does one `switch` per event. That body moves,
  unchanged, into `applyEvent(state, event)`, and `foldState` becomes: a fresh state, then
  `applyEvent` for each event in `inStagingOrder`. So applying a new event to the state of the
  events before it gives exactly what a full replay gives, as long as the new event would be the
  last one of the order. That holds when both of these are true:
- 🟩 **Its `at` is not earlier than the last event's.** `read` sorts by `at` with a stable sort
  (`<` and `>` on the strings, stores.ts:7), so events of the same `at` stay in file order, and a
  new event is last in the file. An event at the same `at` as the last one therefore comes last
  too. An event from this server carries `clock.now()` (app.ts:733), which is normally the latest.
- 🟩 **And no event already in the log names it as its base.** `inStagingOrder` makes a staging
  event wait for its base only while that base is in the log and not yet emitted; one whose base
  is not in the log is emitted in place. So when an event arrives that an earlier staging event
  names as its base (an import from a machine whose clock is behind), that earlier event moves to
  just after it in a full replay: the order before the new event changes. `ProjectLog` keeps the
  set of ids named as a base, and an event whose id is in it is not applied on its own. An event
  made by this server has a fresh id that nothing names, so this only happens with imported or
  foreign events, which get a full fold anyway (below).
- 🟩 A new staging event names a base that is either in the log (emitted before it, so it is still
  last) or not (emitted in place, last too); either way it doesn't wait.
- 🟩 The last loop of `inStagingOrder` (state.ts:207, events still waiting at the end) runs only
  for a cycle of bases, which can't be made; the randomized test (below) checks the rule above
  rather than trusting this. `inStagingOrder` itself doesn't change.
- 🟩 **Otherwise** the event is placed where a stable sort by `at` would put it: after the last
  event whose `at` is not later than its own, compared with `<` and `>` as `inTimeOrder` does (not
  with `localeCompare`, which the import uses today, app.ts:890). The next `state()` is then a full
  fold of the new array.
- 🟩 **A clock behind the log** (one event with a future `at`, imported or written by a test, such
  as conditions.test.ts:481) makes every own append "earlier", so every call folds in full until
  the clock passes it. That is correct, only slower, and rare; the counted guard uses the tests'
  stepping clock, which only moves forward.
- 🟩 **What the copy keeps of an own event is what a read gives back.** `appendEvent` builds the
  stored event by spreading the caller's object (app.ts:729-738), so it can carry `undefined`
  properties and objects the caller still holds (`artifacts: saved`, app.ts:1309; a workflow,
  app.ts:1900), and it returns that object to the caller. A JSONL read gives none of that. So the
  copy keeps `JSON.parse(JSON.stringify(event))` of what it appended, then `migrateEvent`, the same
  as a read of `JsonlStore` gives, and nothing the caller holds is shared with it. (`MemoryStore`'s
  `structuredClone` keeps `undefined`; the checking mode compares with the stored JSON form, so a
  difference there shows.)
- 🟩 **A handed-out state never changes.** Today each caller gets a state of its own and some keep
  it across `await`s and appends (`deliver`, app.ts:1364-1376; `abandon`, app.ts:1398-1417). So
  `applyEvent` runs on a copy: `structuredClone` of the state (2.7 ms for 600 items; the state is
  590 KB as JSON), and the copy becomes the new state. Events pile up between two `state()` calls
  and are applied to one copy together, so a tool call that appends three events clones once.
- 🟩 A trace is most of what is appended (every hook) and touches only `traceCount`, `eventCount`,
  one item's `traces` and maybe `agentFilledIn`. A clone per hook (2.7 ms at 600 items) is still a
  small part of a hook after this round, so traces take the same path as every other event; no
  special case.

### When the state is folded again in full

- 🟩 The first time a project is served (the first `state()` after its log is loaded).
- 🟩 After an event that is not the last of the order (above): an earlier `at`, or an id that an
  event in the log names as its base.
- 🟩 After an import that brought any events (below).
- 🟩 After the store changed behind the server's back (below).
- 🟩 At 66,000 events a full fold is 19 ms, so these are cheap; the point is that they happen per
  import, not per call.

### Imports from the Drillmaster repository

- 🟩 `importFromRepository` (app.ts:872-898) keeps its shape: the fetch and `importEvents` run
  outside the lock. Inside it, `ProjectLog` first runs its check for writes it didn't make (below),
  so `ids` is current; then the unseen events are those whose id is not in `ids`, each is appended
  to the store as today, and placed in the copy by its `at`. The state is folded once in full at
  the next `state()`, however many came. `knownVersionsByProject` is dropped as today, and
  `tellStored` is called once.
- 🟩 Imported events go through the same JSON form and `migrateEvent` as they enter the copy, as a
  read gives them today.

### Writes the server didn't make

- 🟩 **Who else writes:** normally the server that claimed `daemon.json` (round 22) is the only
  writer of its project's log. But not always: during a takeover the old server serves until it
  notices (daemon/main.ts:50-56), and tests write to `events.jsonl` or to `ports.store` directly
  (test/plugin/plugin.test.ts:116, test/api/stage.test.ts:24, test/api/conditions.test.ts:481 and
  491, the second one during a tool call, test/api/phases.test.ts:105). The viewer tests and
  `viewer-dev.mjs` write a whole log before a server starts.
- 🟩 **The check:** `EventStore` gets one more method, `size(projectId)`: `JsonlStore` gives the
  file's size in bytes (`stat`, about 0.1 ms; 0 when there is no file), `MemoryStore` the number of
  events it holds. Around each of its own appends `ProjectLog` takes the size just before and just
  after. It keeps the new size only when the size before equals the size it recorded last and the
  difference is exactly what it wrote (the line's `Buffer.byteLength`, or 1 event for
  `MemoryStore`); otherwise another writer appended since its last look (the old server in a
  takeover, say), and the copy is marked stale, so the next call reads it again in full. So a
  foreign write just before an own append is not hidden by it.
- 🟩 **No race with its own appends:** `ProjectLog` runs its own appends and its checks one at a
  time, on one queue of its own, so a check never `stat`s while one of its own appends is half
  done, and an append never starts during a check. Readers outside the project lock (every page
  method, app.ts:921-961; `abandon`'s first read, app.ts:1398) go through the same queue, so they
  never see a size that their own server's in-flight write grew.
- 🟩 **On any difference, the copy is read again in full,** through the store's `read` as today,
  `MemoryStore`'s events put through the same JSON form as own events (its `structuredClone`
  keeps `undefined`; a `JsonlStore` read is already parsed JSON and is not normalized again), then
  `migrateEvent`; the first load does the same:
  at 66,000 events that is about 141 ms, and in normal use it never happens. No partial tail read:
  a tail read could start mid-line or catch a half-written last line, and `MemoryStore` sorts its
  events, so "the events after the known count" are not the new ones. After a full read the state
  is folded in full, and events are deduplicated by id only as a read gives them (no change there).
- 🟩 **What the size can't see:** a rewrite to the same size. Nothing in Drillmaster rewrites the
  log; the safety net is for appends by others, and the randomized test only rewrites to a
  different size.
- 🟩 This is a safety net, not a second way in: in normal use it finds nothing.

### What the tools, hooks, pages and publishing read

- 🟩 **Hooks and tools:** `logOf(projectId).state()` and `.events()`, as above. Each
  `this.ports.store.read(projectId)` in app.ts becomes `.events()`, and each `foldState(<that>)`
  becomes `.state()`; the constructor's `read` wrapper (app.ts:676) goes.
- 🟩 **Viewer pages and API views:** the page functions keep their signatures (`(events, at)`).
  Each page method in app.ts asks the log for one snapshot, `{ events, state }` of the same moment
  (one call, so no append can land between the two), and calls the page function with its array.
  `foldState` keeps a `WeakMap` from an events array to its state, and `ProjectLog`
  registers each state it makes with its array; a page that calls `foldState(events)` with the
  log's own array (all of them do when `at` is not given: `const eventsUntilAt = at ?
  events.filter(...) : events`, workflowPage.ts:320, workItemPage.ts:108 and 244,
  drillmasterPage.ts:67, changesPage.ts:73; views.ts, find.ts and history.ts fold `events` as given)
  gets that state without a fold. The arrays are never changed, so the identity is safe. A page at a
  past moment (`at` given) filters and folds its own array, as today.
- 🟩 **Each page's answer is cached for the current log version:** `ProjectLog` keeps one answer
  per page and its arguments (`workflow`, `item <id>`, `list`, `drillmaster`, `changes`, `project`,
  `item-view <id>`, `history <guid>`, each with its `at`). A request at the same version gets the
  same answer. The whole cache is emptied when the version changes, so it never holds more than the
  pages asked for since the last event.
- 🟩 **What stays linear in the log per call.** Folding and reading no longer are, but some work
  still scans every event: each page's own scans (measures over delivered items, timelines,
  complaints), SessionStart's `retrospectiveDue` (`measureDeliveredItems`, retro.ts:531, once per
  session start), and a few tools' `events.filter` scans (a work item's reports for its status, say).
  These are single passes without parsing, a few ms at 66,000 events; `bench.mjs` measures each
  page's compute on the array already in memory, and the PR reports it.
- 🟩 **The project view is fixed here.** `views.projectView` counts each work item's added steps
  with a filter over all events, once per item (views.ts:108), so it costs items times events: 818 ms
  at 66,000 events, and two viewer pages fetch it on every push (viewer/src/views/WorkflowPage.tsx:27,
  ChangesPage.tsx:91). Counted in one pass instead, by work item id; `measureDeliveredItems(events)`,
  which it runs twice (views.ts:71 and 113), runs once. Same answer, checked by the existing view
  tests.
- 🟩 **The viewer's reload** (Q1, Owner: yes): the server sends `stored` at most once per
  500 ms per project (the first at once, then one at the end of the 500 ms if more came), so a page
  is re-rendered at most twice a second however busy the sessions are.
- 🟩 **Publishing:** `publishInBackground` and `movePin` (app.ts:816, 836, 853) pass the log's
  current array, from one `{ events, state }` snapshot; the publisher's own `foldState(events)`
  (repositoryPublisher.ts:225) then finds it in the `WeakMap`.
- 🟩 **`App.events()` and `App.state()`**, used by tests and the CLI, give the same arrays and
  states; tests that compare with `toEqual` are unaffected.

### Work inside the project lock

- 🟩 After this round a hook holds the lock for: the state (cached, or one clone and a few
  `applyEvent`s), `handleHook` (no change), and the append, which awaits the store's write
  (`appendFile`) before the event enters the copy. So the copy never shows an event the store
  failed to keep, and a failed write fails the hook as today.
- 🟩 The lock stays: `handleHook` decides on the state (a refusal at PreToolUse, a bound session),
  and two hooks of different sessions must not decide on the same state and both append. With a
  hook down to a few milliseconds, queuing behind it no longer matters.
- 🟩 SessionStart's `pinNoticeOf` already runs before the lock (app.ts:1015); no change.

### Memory

- 🟩 The whole log is kept: about 1 MB of heap per 1,000 events, about the size of `events.jsonl`
  (33 MB at 33,000 events, 66 MB at 66,000), plus one state (well under 1 MB as JSON) and the page
  answers of the current version. A server serves one project (its `daemon.json`), so this is per
  server, not per project on the machine. Node's default heap limit on 64-bit is far above this.
  See Q3.
- 🟩 Nothing is evicted. A copy dropped by the safety net is read again on the next call.

### Correctness checks in the tests

- 🟩 **A checking mode for the whole suite:** with `DRILLMASTER_CHECK_LOG=1` (set in the vitest
  setup for every test, except the two guards below), every `events()` and `state()` of
  `ProjectLog` is compared with a fresh `store.read(projectId)`, put through the same JSON form and
  `migrateEvent`, and `foldState` of it. The comparison is strict (an `undefined` property and a
  missing one differ), and on a difference it throws, naming the first event or state field that
  differs. Every existing test then also checks the cache, in every scenario it already covers:
  staging, imports from a repository, out of order events, retrospectives, abandons, tests that
  write behind the server's back. The checking reads and folds are not counted by the counters
  below. Test logs are small, so the suite slows only a little; this is measured while building.
- 🟩 **In the same mode, events and states are deep-frozen** when they enter the copy, so a caller
  that changes an event or a state it was given throws in the tests rather than corrupting the
  shared copy in production. Production doesn't freeze. A first search found no such change (no
  `sort`, `push`, `splice`, assignment or `delete` on read events or a read state outside state.ts,
  and `foldState` changes only objects it made itself); the suite is the real check.
- 🟩 **A randomized test** (test/unit/project-log.test.ts): from a seeded random generator,
  thousands of sequences of: own appends of every event type at increasing, equal and earlier
  times, with `undefined` properties and objects the caller changes afterwards; staging events
  with present, later and missing bases; imports of batches from "another machine" with old times
  and duplicates; appends behind the server's back, also just before an own append with no read
  or check in between (after the last check, before the append's own first look), and during a
  tool call; a rewritten log of a different size; and page
  and `events()` reads started while an own append is in flight (on `JsonlStore`, with the write
  held open by a test seam in the store). After each step the cached events equal a fresh read and
  the cached state equals `foldState` of it. Run over `MemoryStore` and over `JsonlStore` in a
  temp folder. A failure prints its seed and the shortest sequence that fails.
- 🟩 **Unit tests of the rules above:** an event at the same `at` as the last is applied without a
  full fold; one earlier triggers it; an event that an earlier staging event names as its base
  triggers it; a held state doesn't change after an append; a page at the same version is not made
  again, and the page cache is empty after a new event; the project view gives the same answer as
  before its fix.

### Guarding against a return to full replays

- 🟩 **Counted, in `npm test`** (test/unit/project-log.test.ts, checking mode off): two counters,
  exported for tests only: full reads, counted in `ProjectLog`, and full folds, counted inside
  `foldState` itself (a call the `WeakMap` doesn't answer), so a page or the publisher that folds
  the whole log is counted too. On a project of 2,000 events, 500 hooks with a page load after each
  (as the viewer does), 50 tool calls, and every page once, make exactly one full read and one full
  fold. Any call that reads or folds the whole log again fails it, deterministically, at any speed
  of machine.
- 🟩 **Timed, in `npm test`** (test/unit/log-timing.test.ts, checking mode off, see Q2): the
  generator below makes logs of 300 and 30,000 events in a temp folder (the large one about 30 MB,
  a few seconds; the test gets its own 120 s timeout). Two checks, each against a yardstick taken in
  the same run, so a slower or busier CI runner moves both sides:
  - the hook: the median of 50 PreToolUse hooks on the large log is at most 4 times the median on
    the small one. Today it is far over 4 (about 75 ms against a few ms); after this round near 1.
  - the page: one event is stored before each of 20 loads of the work items list page on the large
    log (so the page cache can't answer), and the median load is at most half of one plain
    `store.read` plus `foldState` of the same log (about 85 ms at 33,000 events on Owner's
    machine, about 160 ms at 66,000; the page's own compute is about 11 ms and 42 ms there, by
    subtraction, so the bound has room). Pages stay linear in the log by design, so they are not
    compared with the small log; this bound fails a page that reads, parses or folds the whole log
    again, or scans every event once per item, and passes a few single passes. While building, the
    actual ratio is measured on ubuntu and windows CI; if it isn't under a third of the yardstick on
    both, the bound is set with at least 2 times headroom over the worst, and the plan says so. If
    that would put the bound above three quarters of the yardstick, the page check is redesigned
    rather than loosened.
  The synthetic log's times all come before the server's clock, so every hook in it is an own
  append at the end and none folds in full (the tests' stepping clock only moves forward, 1 s per
  call, adapters/clocks.ts:8-16).
- 🟩 **By hand:** `server/scripts/bench.mjs [--items 300] [--traces 100]` makes the synthetic log in
  a temp folder (never under `~/.drillmaster`), prints the table above plus each page's compute on
  the array in memory, and removes it. The PR gives the before and after tables.

### Where the code goes

- 🟩 server/src/core/state.ts: `applyEvent` out of `foldState`'s loop; the `WeakMap` of registered
  states and the full-fold counter.
- 🟩 server/src/projectLog.ts: `ProjectLog` (load, order, append, import, the check and its queue,
  state, page cache, the checking mode).
- 🟩 server/src/adapters/stores.ts and ports.ts: `size`, and the test seam that holds a write open.
- 🟩 server/src/app.ts: `logOf`, every read and fold through it, the page methods through the page
  cache, `importFromRepository`, publishing.
- 🟩 server/src/core/views.ts: the project view's one-pass count.
- 🟩 server/src/daemon/http.ts: the coalesced `stored` push (Q1).
- 🟩 server/scripts/bench.mjs, test/unit/project-log.test.ts, test/unit/log-timing.test.ts, the
  vitest setup for the checking mode.

### Not in this round

- 🟩 **The `node` process per hook** (about 105 ms each, more than the server's work after this
  round). A hook that sends without starting node (a `command` hook with `curl`, or Claude Code's
  `http` hook type, if this Claude Code has it) is its own issue: it changes how the plugin is
  installed and how a missing server is started.
- 🟩 **Making the remaining single passes incremental** (measures, `retrospectiveDue`): a few ms
  each after this round; measured, and left unless the numbers say otherwise.
- 🟩 **Trimming what is kept of old traces** (their input and output text) to save memory: not
  needed at these sizes.
- 🟩 **The import's own cost:** `importEvents` reads every writer's files from the repository
  every 5 minutes. It runs outside the lock and in the background; not changed.

## Tests

- 🟩 Tests first: the counted and timed guards and the randomized equality test are written against
  today's code; the guards fail on it (every hook is a full read), the equality test passes on it
  trivially (no cache yet) and keeps passing as the cache comes in.
- 🟩 The checking mode, the randomized test, the unit tests and the two guards above.
- 🟩 Existing tests stay green, all with the checking mode on.
- 🟩 Viewer tests (Playwright) stay green; with Q1's coalescing, a page still shows a new event
  within a second.

## Build order

Tests first in each phase; each phase leaves the suite green.

1. 🟩 Plan (this file), and the README's row for round 25.
2. 🟩 `bench.mjs` and the generator; the counted and timed guards (failing, marked `todo` until
   phase 4) and the randomized equality test against a plain re-read.
3. 🟩 `applyEvent` in state.ts, the `WeakMap` and the fold counter; `foldState` unchanged in result
   (state tests green).
4. 🟩 `ProjectLog`, `size`, the check and its queue, the checking mode and freezing in the vitest
   setup; app.ts reads and folds through it, imports and publishing too. The guards pass.
5. 🟩 The page cache; the project view's one-pass count; the coalesced `stored` push (Q1).
6. 🟩 Version (from the Dispatcher, by the PR's place in the stack), typecheck, full suite, viewer
   tests, `npm run bundle` (SOURCES.sha256 matches). The before and after tables from
   `bench.mjs` in the PR.
7. 🟩 Sandbox (`sandbox-test` skill) with `--reviewer claude`, and a test guide: use a project
   with a long synthetic history and feel the hooks and the viewer.

## Changed while building

- 🟩 **A trace makes a new state that shares the rest,** instead of a `structuredClone` of the whole
  state (`withTrace`, state.ts, beside the `work_trace` case of `applyEvent`): with the clone a hook
  took 2.45 ms on 30,000 events against 0.65 ms on 300, too close to the timed guard's 4 times;
  with it, 0.75 ms. Other events still clone. The checking mode and the randomized test cover it.
- 🟩 **An own append looks at the size only before and after itself;** a check before it is made
  only when the log is already known to be stale. The size before is compared with the recorded
  size, so a foreign write is still seen (one `stat` fewer per hook).
- 🟩 **The timed guard times its two sides in turn,** a run of each alternately, not one side and
  then the other: in a full-suite run the sequential version failed once (a hook at 16.9 ms on the
  large log against 2.0 ms on the small one, timed at different moments of the other files' load).
  Five full-suite runs in a row pass with it.
- 🟩 **`bench.mjs` runs `benchRun.ts` through tsx**, so it needs no build; the generator is
  `test/fixtures/syntheticLog.ts`, shared with the guards.
- 🟩 **Mutation checks of the randomized test:** dropping the base rule, the size-before check, or the
  placing of an earlier event each fails it within the first seeds.
- 🟩 **`sandbox.mjs create --seed --history <items>`** (asked by Owner while testing): after the seed
  workflow, adds that many delivered work items, each through the whole seed workflow with about
  100 traces, so a sandbox has a long history on a simple workflow. One item goes through the
  workflow in-process on the sandbox's own seeded events (`scripts/sandboxHistory.ts`, with the
  tests' owner-words judge and a scripted reviewer) and is copied with its own ids, key, session
  and times, after the seed and before now. Tested on a seeded log read in the checking mode.

### Measured after (bench.mjs, Owner's machine, same synthetic logs as on main)

| | main, 300 items, 33,000 events | this round | main, 900 items, 99,000 events, 97 MB | this round |
|---|---|---|---|---|
| hook PreToolUse | 87.5 ms | 0.8 ms | 252.0 ms | 1.0 ms |
| tool `workflow_get` | 81.9 ms | 0.1 ms | | 0.1 ms |
| tool `work_item_find` | 86.2 ms | 3.3 ms | | 12.5 ms |
| page: work items list, after a new event | 91.0 ms | 10.9 ms | 312.5 ms | 60.8 ms |
| API project view, after a new event | 209.1 ms | 7.6 ms | 2,022.3 ms | 47.4 ms |
| 8 hooks at once, the last answered after | 623.8 ms | 14.8 ms | 1,990.7 ms | 28.5 ms |
| first call (the log read into memory) | | 90.1 ms | | 285.6 ms |
| hook SessionStart (`retrospectiveDue` stays linear) | 99.0 ms | 13.9 ms | | 68.1 ms |

Heap in use after a collection, in the bench process: 84 MB at 33,000 events, 218 MB at 99,000
(48 MB on main at 33,000), so about 1.5 to 2 MB per 1,000 events, more than the plan's estimate of
1 MB.

## Questions for Owner

Asked one at a time, each with a recommendation.

- 🟩 Q1 (Owner: "Yes, 500 ms"): The viewer reloads every open page on every stored event, so every
  hook. Have the server send that push at most once per 500 ms per project? Recommended: yes.
  Pages are cached per version after this round, but each hook is still a new version, and Owner
  sees no difference between a page that updates at once and one that updates within half a
  second.
- 🟩 Q2 (Owner: "ok", both): Put the timed guard (on a 30,000-event log in the same run: a hook at
  most 4 times its time on a 300-event log, a page at most half of one plain read and fold of the
  log) in `npm test`, or keep only the counted guard there and the timing in `bench.mjs` by hand?
  Recommended: both in `npm test`; the counted guard catches any full read or fold at any speed,
  and the timed one catches a slow path the counter doesn't see (a page that reads the whole log
  again, or scans every event once per item, as the project view does today). It adds about 10 s
  to the suite, for generating the log.
- 🟩 Q3 (Owner: "yes"): Keep the whole log in memory, with no limit and no eviction? Recommended:
  yes; it is about the size of `events.jsonl` per server, 66 MB for a log twice the size measured
  as long. If a project ever gets to hundreds of MB, trimming old traces is the next step.

## Stacking

- 🟩 Cut from `main` (0.20.0). #54 (round 24) was built against `main` as 0.21.0 and also changes
  app.ts and state.ts. The Dispatcher's answer: stack on PR #60 (#54, `claude/issue-54-one-item-7894c7`)
  as 0.22.0. Its branch was merged in (no rebase); #54's new reads in app.ts (`resumeWorkItem` and
  two more) go through the in-memory log too, and the `applyEvent` split was made again on its
  state.ts. Linked with `gh stack link`.

## Done when

- 🟩 A hook and a tool call take about the same time on a 66,000-event log as on a short one, and a
  viewer page only its own single passes over the events in memory; the before and after tables
  are in the PR.
- 🟩 The cached events and state equal a fresh read and fold after every step, in the randomized
  test and in every existing test.
- 🟩 The counted and timed guards pass, and fail when a full read per call is put back.
- 🟩 The suite, viewer tests, typecheck and bundle pass.
