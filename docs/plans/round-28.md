# Round 28: the Drillmaster repository is the only store; the local log buffers what isn't pushed yet (issue #68)

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟧 not built, new or
changed since the version Owner last saw; 🟩 built.

## Summary: what changes for you

- 🟩 **The local `events.jsonl` becomes a buffer.** It keeps only the events this machine hasn't
  pushed yet: mostly the current stage's tool calls. Each time a push is confirmed on the remote,
  those events leave it.
- 🟩 **The Drillmaster repository is the only lasting store.** The server reads the project from
  its local clone of it, plus the buffer, and keeps it in memory as #59 does.
- 🟩 **Old projects shrink on their own** once their pin is on 0.25.0: the first trim drops every
  event the remote has from the old 100 MB file, and the few it lacks are pushed.
- 🟩 **Artifacts leave the machine too.** Screenshots and other files Agent hands in are deleted
  locally once the remote has them; the viewer then reads them from the clone, so it also shows
  artifacts another machine handed in.
- 🟩 **Nothing else changes** for Owner or Agent: the same tools, viewer, pages and push moments
  (Owner chose to keep them, Q1).

## Background

Builds on round 27 (issue #66, PR #67, 0.24.0, open): `measures_judged` and the new `isComplete`.
This round's PR stacks on #67 as 0.25.0.

## Context

Owner: "nothing prevents a seperate events.jsonl for active local items that gets commited on work
stop etc". Owner's concerns are the one file holding everything and the files kept on the machine;
the repository's size doesn't matter. Keeper's `events.jsonl` is about 100 MB.

Today, on the branch of #67 (4abf9fc):

- 🟩 **The local log is the full log.** `JsonlStore` (adapters/stores.ts:36-96) appends every event
  to `<home>/projects/<key>/events.jsonl`, and `read` returns all of it. `ProjectLog`
  (projectLog.ts:45-225) reads it once and keeps events and state in memory. It reads it again in
  full, replacing memory (`setEvents`, projectLog.ts:192), when the file's size moved by anything it
  didn't append: `sync` (172-195), and the fallback in `appendOne` (134-136) after a write that
  failed or didn't add what it should.
- 🟩 **Publish writes whole files from the whole log.** `publishInBackground` (app.ts:867-888)
  hands every event in memory to `RepositoryPublisher.publish` (repositoryPublisher.ts:220-261).
  That builds each of this writer's files in full (`filesOfWriter`, repositoryLayout.ts:124-152),
  and deletes this writer's files the build lacks (`isStaleOnMain`, `isStaleInItem`, 158-164).
  So a publish from a memory that lacks old events deletes them from the repository's tip.
  **The hard rule of this round: a publish needs a memory that holds every event of this writer
  that the repository has.**
- 🟩 **Publish moments** are `isPublishMoment` (repositoryLayout.ts:173-200):
  - a stage's end (an accepted gate verdict or skip that moves the stage);
  - stop, deliver and abandon;
  - the post mortem and `measures_judged`;
  - workflow, retrospective and staging events.

  Traces, reports, gate hand-ins, Owner's words and Drillmaster's reading of them (`owner_asked`,
  `owner_commented`, `owner_words_judged`; `owner_decided` is a moment) and `session_registered`
  are not moments.
- 🟩 **Import copies the repository into the local log.** `importFromRepository` (app.ts:933-957)
  runs at each SessionStart and every `REPOSITORY_SYNC_INTERVAL_MS`. `ProjectLog.importEvents`
  appends to `events.jsonl` every event it hasn't seen.

  `RepositoryPublisher.importEvents` (repositoryPublisher.ts:268-306):
  - reads every `.jsonl` under the folder on every local and fetched ref, one `git cat-file blob`
    process per file (gitRepository.ts:212-225);
  - skips a ref it can't list (`.catch(() => [])`, gitRepository.ts:217);
  - holds back every event at or after a workflow event whose version file can't be read yet
    (`waitingFor`, 299-305);
  - refuses a layout that is too new (271).
- 🟩 **`git()`** runs through `execFile` with a 64 MiB `maxBuffer` (gitRepository.ts:41).
- 🟩 **The pin hold.** While the pin is not this build's version (`heldBecause`, pins.ts:29-34),
  the server writes nothing to the repository, and its events are kept in `events.jsonl`.
  - `movePin` (app.ts:893-922) moves the pin on Owner's typed `/drillmaster:upgrade`, then publishes.
  - The CLI `upgrade` (projectServer.ts:144-157) stops the server and pushes the pin, but publishes
    nothing.
  - A plugin older than the pin doesn't serve the project. While the pin is behind, a 0.24 and a
    0.25 session each replace the other's server (`findOrStartProjectServer`,
    projectServer.ts:73-78), so both write the same `events.jsonl`.
- 🟩 **Branches.** An item's events go to `drillmaster/<id>` until `isComplete`
  (repositoryLayout.ts:86-89). Then they squash-merge into main and the branch is deleted.
- 🟩 **The clone.** Each project has a bare clone at `<home>/projects/<key>/repository.git`. The
  hook shim clones it before the daemon starts (`pinnedVersion` -> `readPin` -> `ensureClone`,
  projectServer.ts:60-63). `refs/remotes/origin/*` moves by `fetch()`, and by a `push()` that had
  to retry (gitRepository.ts:186).
- 🟩 **Projects without a repository.** `ProjectRef.repository` is null only in tests. A real
  folder without `.drillmaster` isn't traced, and setup names a repository (README, "The Drillmaster
  repository").
- 🟩 **Artifacts** are saved at `<home>/projects/<key>/artifacts/<item>/<event id>-<name>`
  (`FileArtifactStore`, adapters/artifacts.ts:57-76) and never deleted. Each publish reads them
  back (`readArtifact`, app.ts:879, 914) and writes them under `items/<id>/artifacts/` with their
  item (repositoryPublisher.ts, `itemFilesOf`); an artifact it can't read is just left out of the
  write, and `isStaleInItem` never deletes artifacts (it matches `<writer>.jsonl` only). The viewer
  serves them from the local folder only (`artifact`, app.ts:1035-1041; daemon/http.ts:125-130), so
  another machine's artifacts give 404 today. `git()` returns stdout as text (gitRepository.ts:36-52).
- 🟩 **The daemon** serves one project. It starts on the first hook or tool call, and runs until it
  is stopped (daemon/main.ts). SessionStart's hook may take 60 s; the others 10 s (hooks/hooks.json).

## Decisions

### Where events live

- 🟩 **D1. Memory holds the whole project, as in #59.** It comes from two sources:
  - the repository, as the local clone has it (local branches and fetched remote ones);
  - `events.jsonl`, the buffer.

  The viewer, `work_item_find`, measures and every page keep reading memory, so old items need
  nothing new.
- 🟩 **D2. The buffer keeps its name, `events.jsonl`.** Every event this server stores goes there
  first, as today. During a pin hold it stays the full log, as it is today:
  - 0.24 and 0.25 servers that alternate share one consistent file;
  - a 0.25 server sees everything the 0.24 one wrote.

  Once the pin is 0.25.0, no older plugin serves the project (D15), so none ever reads the
  trimmed file as the whole log. (This is the move from 0.24. In a later hold, say 0.25 to 0.26,
  the buffer is already partial, which is fine: both builds load the clone.)
- 🟩 **D3. Imports go to memory only.** `ProjectLog.importEvents` adds unseen events to memory and
  never to the buffer. The copying between two full stores goes away.
- 🟩 **D4. Projects without a repository** (tests, or a server run without `repositories`) keep
  everything in the buffer, and never trim it.

### Loading

- 🟩 **D5. The load reads the clone and the buffer, without network.**
  - `RepositoryPublisher.localEvents()` reads every `.jsonl` under the folder on every ref of the
    clone. It shares its parsing and workflow restoring with `importEvents`, which keeps its fetch.
  - The refs are listed once with their object ids (`for-each-ref --format='%(objectname)
    %(refname)'`), and trees and blobs are read by object id. So a ref that a fetch prunes or a
    merge deletes during the load doesn't break it: its objects outlive it, and the load sees one
    consistent view. (A `gc --auto` after a fetch can drop such objects at once; the load then
    fails and its retry, D6, reads the new refs.)
  - All blobs are read through one `git cat-file --batch` process, run with `spawn` and parsed as a
    stream, so no buffer limit applies. `importEvents` uses it too.
  - Reading by object id from that one snapshot makes the load safe to run beside a fetch, push or
    merge, so it doesn't wait for the repository chain or the pin read. That keeps the network out
    of the first load.
  - The lock order: the load reads the clone and the buffer outside `ProjectLog`'s queue, and takes
    the queue only to merge what it read. So no load holds the queue while it waits for git, and a
    chain task that reads the log (`publishInBackground`, `movePin`) can't deadlock with it.
  - The first use of the log starts the first load and waits for it. After a failed load, only
    SessionStart and the interval timer try again; `events()` serves what memory has.
  - Nothing waits for a load inside the queue: `snapshot`, `append`, `importEvents` and `page`
    await the load in flight, if any, before they enter the queue, and the load's merge takes the
    queue only after its reads.
  - An append while a load is in flight waits for its local read and merge only. While a retry
    clones again (`ensureClone`, network), the log counts as not loaded: hooks store nothing and
    tools get the message, so a 10 s hook never waits on the network.
  - The merge records the buffer's size as it was when the load read it, so an append made in the
    meantime is found by the additive re-sync (D9).
  - Memory is the union of both sources by id, in time order. When an event is in both, the
    buffer's copy is kept. Ties in time are ordered as D25 says.
  - Later fetches and imports add to memory as today, in the background.
- 🟩 **D6. A load is good only if it is whole.** If any of these happens, the load fails:
  - a ref or blob can't be read (no `.catch(() => [])` in this path);
  - the layout is too new (`refuseNewer`);
  - there is no clone;
  - an event in one of this writer's own files (`.../<writer>.jsonl`: the file name, not the
    event's `writer` field, says whose it is, and only this writer's files are rebuilt) waits for a
    version file.

  Waiting events, of any writer, are held back from memory, never kept half (a workflow event
  without its workflow would break the fold). Other writers' events are held back from that
  writer's own earliest waiting event on, and reported through `importProblemByProject`
  (app.ts:943); unlike `importEvents` today, which cuts every writer's events at the earliest
  waiting one (repositoryPublisher.ts:305), the load never holds back this writer's events for
  another writer's wait. `importEvents` gets the same per-writer hold-back, so held-back events
  come into memory with a later import, once their version file is on main. A wait in this
  writer's own files fails the load, naming the file. The brief and the refusal say the file is
  missing from main and point to the README, which tells how to restore it: push it from the
  machine that made it (its clone has it), or from a backup.

  A failed load is tried once more at once. At SessionStart only, that retry calls `ensureClone`
  first, so a deleted clone is cloned again; a tool hook's 10 s never waits for the network. If the
  retry fails too, the log is **not loaded**.
- 🟩 **D7. Nothing is stored, published or trimmed while the log is not loaded.** This keeps the
  hard rule, and keeps events derived from a partial state out of the repository. Several things
  write events:
  - A hook on a partial state would register known sessions again, store an item's traces as
    project traces, or stop an item it can't see (core/hooks.ts:136-156).
  - Read tools write too: `decideFromOwnerWords` in `work_item_status` (app.ts:1157).
  - So do background jobs: `judgeWaitingMeasures`.

  The guard is in one place, `appendEvent` (app.ts:787), which refuses every event while the log
  is not loaded:
  - a tool call gets a message naming the problem and its fix (for example, "Drillmaster can't
    read its clone of the repository: ...; start a new session to try again");
  - a hook stores nothing, as for a project that isn't set up. SessionStart still sends the message
    as its brief, by the same path the pin notice takes when `handleHook` gives no output
    (app.ts:1094-1095);
  - background jobs skip, and run at their next trigger; `judgeWaitingMeasures` checks before its
    reviewer call, not only before its append (app.ts:1741, 1758);
  - `init` on a folder of an existing project refuses with the load message before it folds the
    partial memory (app.ts:1060), instead of going on to a misleading "already holds a project";
  - `movePin` refuses with the load message before anything, so the pin never moves before a
    publish that can't run (app.ts:897-910);
  - reads (the viewer, `work_item_find`) serve what memory has, which is the buffer.

  On a project whose clone breaks during a pin hold, this is stricter than today, where the full
  local log served on. A broken clone is rare, and the message says how to fix it.

  The load is tried again at each SessionStart (with `ensureClone`) and each
  `REPOSITORY_SYNC_INTERVAL_MS`. When one succeeds:
  - it adds to memory (events are never removed from memory);
  - it clears `knownVersionsByProject`;
  - it calls `tellStored`.

  Then it publishes when D12 says so.
- 🟩 **D8. Where the first load runs.** The first use of a project's log starts the load and waits
  for it, as today's first read does. That is normally SessionStart, which may take 60 s. The bench
  (Tests) must load well within the 10 s of a tool hook, because a restarted server can first be
  hit by one. Its worst case is the first start after the upgrade: a 100 MB repository plus a
  100 MB old `events.jsonl`.
- 🟩 **D9. A re-sync re-reads only the buffer, and only adds.** When the buffer's size moved by what
  the log didn't write, the log reads the buffer and adds the events memory lacks. This applies in
  `sync`, in `appendOne`'s fallback, and after a failed write. No path replaces memory wholesale
  any more. The repository is read once per load, never on a re-sync.

### Trimming

- 🟩 **D9b. A publish pushes whatever is unpushed, not only what it just committed.** Today a
  publish pushes a branch only when `writeFiles` made a commit (repositoryPublisher.ts:246-247,
  255), and `writeFiles` makes none when the tree is unchanged (gitRepository.ts:142). So a commit
  whose push failed (offline, a crash in between), or a merge into main whose push failed, stays
  local for good, and the buffer behind it never trims. From now on, after the fetch, a publish
  pushes a branch when it has commits the remote lacks: `merge-base --is-ancestor <local>
  <remote>` fails, or the remote branch is missing and the item is not merged on remote main. It
  looks only at main and the branches of items this publish writes that are not merged, so a
  branch another machine merged and deleted is never brought back. `push()` makes no "on top of
  the remote" commit when its tree equals the remote tip's tree, so there are no empty commits.
  For a complete item whose push of main failed, the next push of main that succeeds also deletes
  its branch, if it still exists (today `deleteBranch` never runs again, repositoryPublisher.ts:
  256-259). This also fixes the same bug for today's projects.

- 🟩 **D10. The trim rule.** An event leaves the buffer only once the remote has it:
  1. After every publish that finished without error, the server fetches, whether the publish
     pushed anything or not. So an old file whose events are all on the remote already empties at
     its first publish, and so does a crash between a push and its trim. A failed fetch trims
     nothing.
  2. For each buffered event, it reads the files that event belongs to:
     `eventFile(folder, event.writer ?? writer, event)`, on `refs/remotes/origin/main` and, for an
     item's event, on `refs/remotes/origin/drillmaster/<id>`.
  3. It removes from the buffer every event whose id is in those files.

  Only those files are read, so a trim reads a stage's worth of files, not the project.
- 🟩 **D11. Trims only happen when the server may write:** no pin hold, and the log loaded. While
  the pin is behind, the buffer keeps everything, as today. `movePin` publishes and then trims.
- 🟩 **D12. A load publishes and trims at once** (when it may write and the buffer holds anything).
  This covers:
  - a crash or a closed session before a stop;
  - an old project's first start after the pin moved, by `/drillmaster:upgrade` or by the CLI;
  - events of an old project that a 0.24 server wrote during the hold.

  For an old project, this first trim is the move: every event of the 100 MB file that the remote
  has leaves it. The trim reads files of every writer named in the buffer, so its cost then is
  about one load.
- 🟩 **D13. The buffer is rewritten safely,** in the store's append queue, so no append is lost
  between the read and the rename:
  - the kept events go to `events.jsonl.tmp`, which is renamed over the buffer;
  - on Windows, a rename refused with EPERM or EBUSY is retried a few times;
  - if it still fails, the old buffer stays whole and the trim is tried at the next moment.

  Memory doesn't change on a trim, and the log records the buffer's new size, so no re-sync
  follows.

  Two servers can overlap: a stopping server finishes its background work (`app.idle()`,
  daemon/main.ts) while a new one, started after `stopProjectServer`'s 10 s wait
  (projectServer.ts:130-131), already appends. So:
  - a server trims only while it runs and holds its claim on `daemon.json`: a new option
    `mayTrim: () => boolean` of `Drillmaster`, which `runDaemon` sets false when it stops or loses
    its claim (daemon/main.ts); once it is false, nothing is trimmed;
  - a rewrite by another process is detected by more than size: the log records the buffer's size,
    modification time and file id (`stat(path, { bigint: true })`, since an NTFS file id can exceed
    2^53), and any change of these not its own leads to the additive re-sync (D9).
- 🟩 **D13b. The first trim of an old project doesn't block appends.** The kept events are
  worked out outside the append queue, from the file up to its recorded size. Inside the queue, the
  trim checks that the file has the same file id and has not shrunk (otherwise another process
  rewrote it, and the trim stops); then the bytes appended since are copied to the end of the temp
  file, and it is renamed. The bench
  times this.
- 🟩 **D14. Events of other writers the remote lacks** (another machine's events that this one
  imported into its old log, and that are no longer in that machine's files) are never published
  by this writer. They stay in the buffer. So do events of this writer whose work item isn't in the
  state (its `work_item_started`, by another writer, still held back, D6): `filesOfWriter` builds
  files only for known items (repositoryLayout.ts:143-151), and they go out once the item is known.
  The SessionStart brief counts both: "N events that the repository doesn't have are kept on this
  machine", so Owner can decide.
- 🟩 **D15. Downgrade safety comes from the pin.** A trim needs the pin to be this build's version
  (D11), and a plugin older than the pin doesn't serve the project. So no 0.24 server ever
  publishes from a trimmed log. An offline 0.24 hook shim reads the pin from the clone's
  `refs/remotes/origin/main` (repositoryPublisher.ts:199-203), which `pushPin` doesn't move. So
  the invariant is stated and kept: **no trim happens before a fetch that read a pin of at least
  this version** (D10's step 1 does that fetch; the trim reads the pin from
  `refs/remotes/origin/main` right after it, not from `pinByProject`, which can be stale,
  app.ts:833-845).

### Artifacts (Q4: in this round)

- 🟩 **D21. An artifact leaves the machine by the trim rule.** After the same fetch as D10, for each
  local artifact of an item, the server reads `items/<id>/artifacts/<name>` on
  `refs/remotes/origin/main` and `refs/remotes/origin/drillmaster/<id>`. When one of them has the
  local file's blob id (`gitBlobId` of its bytes), the local file is deleted, and its item's folder
  once empty (a plain `rmdir`, which fails on a folder that isn't). The chain step only works out
  which files may go, from blob ids in the listings. It then queues a separate background task,
  outside the chain, that takes the project lock (as `storeEvents` saves under it,
  app.ts:1425-1427), checks each local file's blob id again and deletes it. So a removal never
  empties a folder between a save's `mkdir` and its write, and never takes the lock from inside
  the chain. Same conditions as D11: the log loaded and the server free to write. On an old
  project, the first trim removes every artifact already pushed.
- 🟩 **D21b. Lock order: the project lock, then the repository chain, never the reverse.**
  `applyStaged` holds the project lock and waits for the chain (app.ts:2039, 2105), so nothing
  that runs in the chain takes the project lock or waits for a task that does.
- 🟩 **D22. Reading an artifact:** the local file when it can be read, else the clone (a name that
  fails `artifactName`'s check, artifacts.ts:73, is refused before any git read), read as bytes
  (a new `GitRepository.readBytes`, `cat-file blob` with a buffer result) from, in order, local
  `main`, `refs/remotes/origin/main`, the local and the fetched `drillmaster/<id>`.
  `RepositoryPublisher.readArtifact(workItemId, name)` does this; `app.artifact` and the publish's
  `readArtifact` use it. A project without a repository reads the local file only.
- 🟩 **D23. A publish never loses a pushed artifact, and reads none it doesn't need.** Each
  publish builds every item with this writer's events, delivered ones included, so it must not
  read every old artifact through git.
  - It takes one `ls-tree -r <ref> -- <folder>/items` per ref it writes on or checks (local main,
    remote main, each item branch in play), not one per item, and looks artifacts up there.
  - An artifact whose path that tree already has is skipped. The tree keeps it, and no stale rule
    deletes artifacts.
  - Only an artifact the tree lacks is read, locally or through D22.
  - An item branch is deleted only after its merge into main, which carries its artifacts.
  - D21 likewise compares blob ids from those listings, and never reads contents.
- 🟩 **D24. No orphaned artifact.** `storeEvents` saves artifacts before it appends their event
  (app.ts:1425-1427). So a tool call that hands in artifacts checks that the log is loaded before
  it saves them, and removes the saved files if the append fails anyway.

### Order of events

- 🟩 **D25. Events stored in the same millisecond keep their order.** `systemClock` is ISO time to
  the millisecond and not unique (adapters/clocks.ts:6), and one call or hook stores several events
  in a row (for example core/hooks.ts:151-155), so ties are common. Today their order is the local
  file's, since `inTimeOrder` is a stable sort (stores.ts:7). Once they live in different
  repository files, a load would order them by path. So:
  - From 0.25.0, each server's clock gives `max(now, last + 1 ms)`: its `at` is strictly
    increasing, also when the system clock steps back, so this writer's own events never tie.
  - One comparison orders events everywhere: by `at`, then writer, then file path (from
    `eventFile`), then the line's index in its file. The load's merge uses it, so each file keeps
    its own line order. An import sorts its batch by it before `ProjectLog.take`, and `take` breaks
    a remaining tie by writer and then path (today `isBefore` compares `at` only and a tie goes
    last, projectLog.ts:30, 149, 156). The `check` mode compares with it too. So a running server
    and a restarted one agree.
  - Old projects (Q5): an old log's same-millisecond ties across files lose the file's order once
    it is trimmed, which can change the folded state. Before the first trim, the server folds what
    the next load will give (the repository's events plus the buffer events the trim keeps, merged
    by this comparison), and compares its folded state, not the order of events, with the current
    memory's state. Owner's answer: trim anyway. When the states differ, the trim goes on, and
    then the reload below runs.
  - The reload is a full D5 load, run in the chain right after the trim. It takes only the log's
    queue, never the project lock (D21b). Its result replaces memory only if it holds every id
    memory had when its reads started; otherwise memory stays as it is and the problem is
    reported, so the hard rule holds. In the queue, the result is unioned with whatever memory
    gained since the reads started (an append or import in between), so nothing is lost. In the log's queue it records the buffer's size, modification time and file id, bumps
    the version, and clears the page cache and `knownVersionsByProject`, then calls `tellStored`.
    This is the one place memory is replaced, and only by a superset of its ids (D7, D9).
  - The first difference, as `firstDifference` words it (projectLog.ts:227-239), is written into
    the marker below, and the next SessionStart brief shows it once, then clears it. A server
    stopped before then doesn't lose it.
  - The first trim is recognised by a marker, `<home>/projects/<key>/buffered.json`
    (`{"since": "0.25.0"}`, plus the difference while not yet shown), written after it. Without
    the marker the check runs; with it, never again.
  - The bench measures this step's peak heap next to its time (two event arrays and two states of
    a 100 MB log). If that is too high, the second state is folded from a stream instead of a
    second array.

### Moments and branches

- 🟩 **D16. Push moments stay as they are** (`isPublishMoment`), plus the load (D12). A stage's end
  already pushes the item's branch, so a long item shows on other machines stage by stage. Stop,
  deliver and abandon push too.

  Events outside an item that aren't moments (Owner's words, sessions, traces outside items) wait
  in the buffer for the next moment or load. Owner keeps it so (Q1).
- 🟩 **D17. Branches stay as they are.** An event on a pushed `drillmaster/<id>` counts as in the
  repository (D10): the import reads fetched remote branches, and a branch merges to main before
  it is deleted.

  One narrow case: machine B merges and deletes an item's branch without events that machine A
  pushed to it after B's last fetch. A has trimmed them, but they stay on A's local branch in its
  clone, and A's next publish puts them on main. They are lost only if A's clone is deleted first.
  The README says so.
- 🟩 **D18. Taking over on another machine** sees the item's events up to the first machine's last
  push. Nothing more is promised.

### Release

- 🟩 **D19. 0.25.0.** The repository's layout doesn't change (still 2): the files and their
  contents are as before, so older plugins on other machines read them as today.
- 🟩 **D20. README.** "The Drillmaster server" and "The Drillmaster repository" say where events
  live, and D17's narrow case. "Upgrading" says what the first start after the pin moves to 0.25.0
  does.

## Open questions for Owner

- 🟩 **Q1, answered: push moments stay as they are.** Owner: "i think its enough to only push at
  big moments stop/deliver/abandon", and keep the stage-end pushes. No push at the end of a turn.
  Stopping an item (say after stage 2) commits and pushes its events, tool calls included, to
  `drillmaster/<id>`, and they then leave the buffer. Owner's words and traces outside an item wait
  for the next moment or start (D16).
- 🟩 **Q2, answered: the clone stays as it is.** Owner: keep it, "but only one copy per project,
  right?" Yes: one per project on each machine, at `<home>/projects/<key>/repository.git`. The key
  is the Drillmaster repository and folder (adapters/projects.ts:15), so every worktree of the
  project shares it. Two projects kept in one Drillmaster repository each have a clone of the
  whole repository; nothing changes there.
- 🟩 **Q3, answered: one buffer per project.** Owner chose the one `events.jsonl` per project
  (D2): it holds only what isn't pushed yet, so it stays small without being split by item.
- 🟩 **Q4, answered: artifacts in this round.** Owner chose to remove pushed artifacts locally now
  (D21-D24), rather than in a follow-up.

- 🟩 **Q5, answered: trim an old project even if the order of its tied events changes its
  state.** Owner chose "Trim anyway" over archiving the old file in the repository or waiting for
  a command: the brief says once what changed (D25).

## Amendments during the build

Found while building; each says what changed against the approved plan.

- 🟩 **A1. The first load clones when the clone is missing.** The hook shim clones before the
  daemon starts, but a page can ask first; the load's retry at SessionStart clones too (D6).
- 🟩 **A2. An event in both the clone and the buffer is the clone's copy** (D1 said the buffer's).
  They are the same event as this writer wrote it, and the `check` mode now builds its union the
  same way, so the two never disagree.
- 🟩 **A3. No reload after an old project's first trim (D25).** The first load already orders every
  event by the one comparison, so memory is already what a restart gives. The check folds the old
  buffer in its file order and compares that state with memory's; a difference goes into
  `buffered.json` and the next brief says it once, as planned.
- 🟩 **A4. The buffer's identity is its file id and size** (`stat` with bigint), not also its
  modification time: an append by this store changes the size, and a rewrite by another changes
  the id or shrinks the file.
- 🟩 **A5. A trim checks for appends once more right before its rename**, copying any it finds, so
  a second server's append made during the trim is kept, not only one made before the queue.
- 🟩 **A6. The project's place is kept in `<home>/projects/<key>/place.json`.** A restarted server
  that the viewer asks first knows only the project's key; with this file its log still loads from
  the clone, and pushed artifacts are still served. A key with no place file and no clone is a
  project kept only on that machine, and loads its buffer alone.
- 🟩 **A7. Every tool refuses while the log isn't loaded,** not only the ones that store: a read
  from a partial state would mislead (a tool said "no workflow yet").
- 🟩 **A8. The remote check lists the fetched refs once** (`for-each-ref`), so its git processes
  don't grow with the number of item branches.
- 🟩 **A9. The bench writes its synthetic repository in one commit** from the same layout code
  (`filesOfWriter`): a publish per item takes minutes on Windows for a few hundred items, which is
  today's publish cost and not this round's.

- 🟩 **A10. Tests of the plan not built,** though their behaviour is: a ref deleted between the
  listing and the read; SessionStart with a hanging remote; `movePin` racing a load retry; the
  measures judgement while not loaded; the git process count with 200 artifacts; a hand-in during
  an artifact removal; the lock-order race; two writers' tie after a restart; a late branch delete; a hook from a 0.24 build after the
  first trim. They stay 🟥 above where a whole item is unbuilt. Built after Owner's test, on Owner's ask: a branch
  another machine merged and deleted without this machine's last events is not brought back, and
  those events reach main (`test/api/local-buffer.test.ts`).
- 🟩 **A11. Bench results** (108 MB `events.jsonl`, 1000 items, this Windows machine): a load from
  the clone 2.6 s (target 5 s); the first start with the old file 7.0 s (target 10 s); the first
  trim 3.4 s to fetch and check plus 0.8 s to rewrite, with the longest append wait 0.7 s. Peak
  heap 532 MB for the load and 836 MB for the first start: the second state is not streamed, which
  Owner may want for a project of that size.

## Build order

- 🟩 **B1. Tests first** for each step below, as listed in Tests.
- 🟩 **B2. `GitRepository`:** `readBlobs`, a streamed `cat-file --batch` over `spawn`;
  `readJsonlFiles` lists refs once with their object ids, reads by object id, takes a strict mode
  where any error throws (D6), and uses `readBlobs`.
- 🟩 **B3. `RepositoryPublisher`:**
  - `localEvents()` (D5, D6: no fetch, strict, keeps waiting events and reports them);
  - `idsOnRemote(event files by ref)` (D10).
- 🟩 **B4. `JsonlStore` and `MemoryStore`** gain `remove(projectId, ids)` (D13).
- 🟩 **B5. `ProjectLog`:**
  - a load from an optional repository source plus the buffer, and the `loaded` mark (D5-D7);
  - additive re-syncs on every path (D9);
  - `importEvents` into memory only (D3);
  - `trim(ids)` (D13);
  - `check` mode comparing memory with the repository events it loaded, plus those it imported,
    plus the buffer.
- 🟩 **B6. `app.ts`:**
  - `logOf` gives repository projects their source, and retries a failed load (D7);
  - `appendEvent` refuses every event while not loaded: tools get the message, hooks store
    nothing, background jobs skip, and the brief says so (D7);
  - publish pushes every branch ahead of its remote (D9b); the clock is strictly increasing (D25);
  - trims only while running and holding the claim (D13); the fold check, reload and marker of an
    old project's first trim (D25);
  - the load runs outside the repository chain and the log's queue (D5), and retries once at once,
    with `ensureClone` at SessionStart only (D6);
  - `publishInBackground` and `movePin` publish only when loaded, then fetch, check and trim
    (D10, D11);
  - a load publishes and trims (D12);
  - the brief counts other writers' kept events (D14).
- 🟩 **B6b. Artifacts:** `GitRepository.readBytes`; `RepositoryPublisher.readArtifact` and
  `artifactsOnRemote` (D21, D22); `ArtifactStore` gains `list(projectId)` and `remove(projectId,
  workItemId, name)`, in `FileArtifactStore` and `MemoryArtifactStore`; `app.artifact` reads
  through the clone; the publish skips artifacts already in its tree (D23); `storeEvents` checks
  `loaded` first (D24); the trim removes pushed artifacts.
- 🟩 **B7. Scripts:** `sandbox.mjs` and `sandboxHistory.ts` keep writing `events.jsonl`, now the
  buffer. Their history events carry no `writer`, so they are this writer's: the first publish
  pushes them and the first trim drops them. `viewer-dev.mjs` and `benchRun.ts` are checked to
  still work. A new bench script builds a synthetic repository of about 100 MB, with item
  branches, from `fixtures/syntheticLog.ts`, and times a load.
- 🟩 **B8. README** (D20), version 0.25.0, `npm run bundle`.

## Tests

- 🟩 Git (unit, real git in a temp folder):
  - `readBlobs` returns each blob's text, empty files and more than 64 MiB in all included;
  - strict `readJsonlFiles` throws on a ref whose tree object is missing.
- 🟩 Publisher (unit):
  - `localEvents` reads local and fetched refs with no network (the remote folder renamed away)
    and restores workflows;
  - with a version file missing, it keeps the waiting events and reports the load as failed;
  - a ref deleted between the listing and the read doesn't fail the load;
  - another writer's event naming a missing version file leaves the load good and holds that
    event back, while this writer's later events in the clone all load, and a publish then deletes
    none of them;
  - it refuses a layout that is too new;
  - `idsOnRemote` sees an event only after its push.
- 🟩 Store (unit): `remove` keeps every other event and an append made during it. A failed rename
  leaves the old buffer whole.
- 🟩 ProjectLog (unit):
  - a load is the union of repository and buffer by id, in time order, with the buffer's copy kept;
  - a trim changes neither events, state nor version;
  - a re-sync after an outside append, and the `appendOne` fallback, add to memory and keep the
    repository's events;
  - `importEvents` leaves the buffer unchanged;
  - reads stay one per load (`readCounter`).
- 🟩 The hard rule (api, real git remote):
  - a log not loaded (clone missing, a ref broken, a version file missing) publishes and trims
    nothing;
  - after the load, a publish deletes no file of the repository's tip.
- 🟩 Not loaded (api):
  - a tool that writes (a gate, `work_item_status` with Owner's words pending) is refused with the
    message;
  - a hook stores nothing, and SessionStart on a trimmed buffer still sends the message;
  - SessionStart with a remote that hangs loads within the hook's budget;
  - a `movePin` and a load retry at the same moment both finish;
  - a waiting measures judgement makes no call and stores nothing;
  - a deleted clone is cloned again by the retry at the next SessionStart;
  - once the clone is fixed, the next SessionStart loads, `workflow_version` of new events is right,
    and the buffer is published and trimmed.
- 🟩 Trims (api):
  - after a stage's end, stop, deliver and abandon, the buffer holds no event the remote has;
  - a publish that pushes nothing (everything already on the remote) still trims;
  - a crash between a push and its trim is trimmed at the next start;
  - the remote's files are as before this round for the same events;
  - a push that fails trims nothing;
  - a pin hold trims nothing, and `movePin` then trims;
  - an event with no `writer` and another writer's event are found in the right files.
- 🟩 Artifacts (api, real git remote):
  - after the stage's end that pushes them, the local artifact files are gone, and the viewer route
    still serves the same bytes (a PNG, so binary survives);
  - an artifact whose push failed, or whose remote blob differs, stays;
  - nothing is removed during a pin hold or while not loaded;
  - a publish after the removal keeps the artifact on the item's branch and, once complete, on
    main;
  - an artifact handed in on another machine is served after an import;
  - a publish after the removal reads no artifact already in the tree, and its git processes per
    publish don't grow with the number of items (counted, with 200 artifacts over 50 items);
  - a hand-in during an artifact removal succeeds;
  - a gate with an artifact while the log is not loaded is refused and leaves no file.
- 🟩 Restart equivalence (api, real git remote, `DRILLMASTER_CHECK_LOG`): work an item through
  stages with several events per call, publish and trim, start a new server on the trimmed buffer:
  events and state are deep-equal to before. The existing flow tests (stages, deliver, takeover)
  also run once this way, with a restart in the middle.
- 🟥 Lock order (api): an apply of a staged change and a publish with an artifact removal at the
  same moment both finish.
- 🟥 Two writers' order (api): an imported event of another writer that ties with one of this
  writer's gives the same order in a running server and after a restart.
- 🟩 Pushes (api): a publish after another writer pushed main, with nothing new here, makes no
  commit; a branch another machine merged and deleted is not recreated; a complete item whose push
  of main failed has its branch deleted after the next good push.
- 🟩 Clock (unit): the strictly increasing clock never repeats an `at`, also when time stands
  still or steps back.
- 🟩 Old project fold check (api): an old log whose same-millisecond events fold to the same
  state is trimmed with no notice; one whose tied events fold differently is trimmed too, memory
  is reloaded to the state a restart gives, the next brief says what changed once, and
  `buffered.json` is written, holding the difference until a brief shows it; a second start runs
  no check.
- 🟥 (Dropped with the reload, A3.) Reload (api): an append and an import during the reload are both in memory after it, and a
  reload that misses an id leaves memory as it was and reports it.
- 🟩 Unpushed commits (api): a publish offline commits locally; a later publish online with no new
  events pushes it and trims; likewise a merge into main whose push failed.
- 🟥 Pin invariant (api): after the first trim, a hook from a 0.24 build with the remote
  unreachable is refused, and the 0.25 server keeps running.
- 🟩 Two servers (unit/api): two `JsonlStore`s on one file; an append by one during the other's
  trim is kept; a stopping server trims nothing.
- 🟩 Not loaded, more readers (api): `init` and `movePin` on a not-loaded log refuse with the load
  message, and `movePin` moves no pin.
- 🟩 Kept events (api): an event of this writer for an item another writer's held-back event
  starts stays in the buffer, is counted in the brief, and goes out once the item is known.
- 🟩 Crash (api): a server stopped with events in the buffer; a new server loads, publishes and
  trims them.
- 🟩 Old project (api):
  - a full 0.24 log whose events are all on the remote is trimmed to nothing at the first load
    after the pin moved;
  - its unpushed events of this writer are pushed, then trimmed;
  - another writer's missing event stays, and the brief counts it;
  - the CLI upgrade, with the server stopped, then a start, does the same;
  - during the hold, the full log serves the old items and the active item's latest step, and
    nothing is trimmed.
- 🟩 Two machines (api, two writers, one remote): each sees the other's items after an import, and
  neither's trim removes the other's events.
- 🟩 Projects without a repository (api): the buffer keeps everything, and the existing api tests
  pass unchanged on `MemoryStore`.
- 🟩 Timing (the bench script, not in `npm test`), on Owner's machine, with the results in the PR:
  - a load of the synthetic 100 MB repository: target under 5 s;
  - the first start after the upgrade, that repository plus a 100 MB old `events.jsonl`: target
    under 10 s;
  - the first trim of that old file, timed apart, and the longest an append waits during it.
- 🟩 Tests and scripts that name `events.jsonl` (plugin.test.ts, sandbox-script.test.ts,
  stores.test.ts, project-log.test.ts, log-timing.test.ts, the viewer's global setup, sim/run.ts,
  viewer-dev.mjs, benchRun.ts) are checked against the buffer's new meaning.
- 🟩 `npm run typecheck`, `npm test`, `npm run test:viewer` and `npm run bundle` before the push. A
  test that fails once is fixed at its cause and run repeatedly.

## Verification

- 🟩 A sandbox (`server/scripts/sandbox.mjs`, `--reviewer claude`), made on the 0.24.0 build (#67's
  branch) with `--seed --history 12`. It then has a full old `events.jsonl` and a repository. The
  test guide for Owner:
  1. Start it on 0.25.0 (`--plugin <worktree>`). Session start says the pin is behind. The viewer
     shows the 12 old items, and `events.jsonl` keeps its size and grows.
  2. Type `/drillmaster:upgrade`. `events.jsonl` drops to a few lines (the 12 items' events go to
     the repository first, since the sandbox's history was never pushed), and the viewer still
     shows the 12 items and their pages.
  3. Work an item through a stage. `events.jsonl` grows with tool calls and drops to a few lines at
     the stage's end (the gate call's own trailing traces come after the push), and the item's
     branch in `drillmaster.git` has the events.
  4. Close Claude mid-stage and start again. The buffer's events are pushed at the start.
  5. Hand in a screenshot with a report. After the stage's end it is gone from
     `artifacts/<item>/` on disk, and the viewer still shows it.
  6. Deliver the item. The buffer empties, and the item is on main once complete.
