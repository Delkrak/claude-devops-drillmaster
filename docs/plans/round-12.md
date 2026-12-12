# Round 12: the Drillmaster repository broken up much more (issue #22)

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟧 not built, new or
changed since the version Owner last saw; 🟩 built.

## Context

Looking at a project's folder in its Drillmaster repository, Owner said "I don't like this
structure. I think we need to break this up much more", and asked why the workflow's versions are
not files of their own. In Keeper, `project/<writer>.jsonl` is one 5.8 MB file: 4,736 work traces
with no work item (4.6 MB, 87 sessions over 17 days), 28 workflow changes that each hold the full
workflow (0.9 MB), 14 retrospectives, 129 questions, 87 session registrations, 37 decisions, 8
complaint groupings, 3 comments and the project's start. Each work item's events, traces and all,
are one file per writer too.

Outcome: a person finds their way by what they look for. Every workflow version is a file of its
own. Writers still never share an event file, so branches from different machines merge without
conflicts. An existing repository moves to the new layout on its own.

An independent agent reviewed the first version of this plan; what it found is marked 🟩 below.

## Decisions

- 🟩 **Split by kind.** Events with no work item go to a folder per kind; a work item's events
  are split from its traces. (Owner chose "By kind".)
- 🟩 **Traces with no work item per day**, with no session folders: Drillmaster needs the traces
  (a retrospective reads what Owner said and answered since the last one; Owner's words in the
  session that proposed a plan decide it), not a folder per session. Session registrations are a
  small list of their own. (Owner chose "Per day".)
- 🟩 **Every workflow version is a file, and `workflow.json` goes.** `workflows/<version>.json`
  for every version, 0.0.0 included; the current workflow is the highest version. In the
  repository, `project_initialized` and `workflow_changed` no longer hold the workflow: they name
  its file (`workflow_file`), and the import puts the workflow back from it. On the machine, events
  are unchanged. (Owner chose "Files, drop workflow.json".)
  - 🟩 A version file is named by the version as semver (an old whole-number `3` is `3.0.0`), and
    versions are compared as numbers (10.0.0 after 9.0.0), never by file name.
  - 🟩 An event is slimmed only when its workflow is exactly its version file's content; otherwise
    it keeps the workflow in full, so a slim event can never stand for another workflow.
- 🟩 **Version files are the first files writers share, so they are only ever added, never
  rewritten.** A version file is written where the remote's main lacks it, by `setUp`,
  `pushWorkflow`, or a publish from its own events; a push that finds the remote moved lays it on
  top only where the remote still lacks it, and every push carries the version files its commit
  added (otherwise a retried push could carry slim events without their workflow).
- 🟩 **Two machines can't both make the next workflow version.** When `pushWorkflow`'s push is
  refused because the remote moved, it fetches again: if the remote's highest version is still the
  one it built on, it retries; otherwise it refuses with the conflict it gives today, and nothing
  is overwritten.
- 🟩 **Existing repositories move on their own.** Each machine's next publish writes its own
  events in the new layout and deletes its own old files in the same commit, and writes any missing
  version file from its events; the first one also deletes `workflow.json`. Nothing to run. A
  machine never touches another writer's event files, so each writer's files move when that machine
  next publishes; until then the import reads both layouts. (Owner chose "On its own".)
  - 🟩 An event is imported once because the import skips ids the machine already has, not
    because files differ: during the move, an item branch cut from main before it still carries
    the old `project/` files until the item merges, and that is fine.
  - 🟩 **Keeper moves all at once.** Keeper runs from one machine today, so Owner upgrades it and
    that machine moves the repository. Servers released before this round don't know about
    layouts; a machine still running one must restart on the new version (start a new Claude Code
    session) before it writes again. The test guide says so.
- 🟩 **From now on, Drillmaster writes only to a repository whose layout it knows.** (Owner:
  "drillmaster should be compliant with the drillmaster repo to write to it. Losing traces is less
  important".) The pin file says which layout the repository is in: `drillmaster.json` gains
  `"layout": 2` (no `layout` means the old layout, 1). `setUp` writes it, the move writes it before
  it moves any file, and a pin change keeps it. A server that finds the layout it writes, or an
  older one it can move, writes as planned. A server that finds a newer layout writes nothing to the
  repository (no publish, no workflow push, no pin): it keeps the events on its machine and tells
  Agent, as a repository problem, that this repository needs a newer Drillmaster. A workflow change
  that has to go to the repository first is refused the same way.
  - 🟩 It doesn't read a newer layout either: the import stops and says so the same way, so the
    machine never stores events it may have misread.
  - 🟩 A pin can't go back past layouts: `pushPin` refuses a Drillmaster version older than the
    first one that writes layout 2 (this round's), since that server would write the old layout
    into a moved repository.
  - 🟩 `drillmaster.json` is shared, so its pushes never lay a whole file over another machine's:
    when a push of it is refused, Drillmaster fetches again, sets only its own field (the version,
    or the layout) in the file it finds, and tries again. A marker racing a pin change keeps both.
  - 🟩 Publish now fetches first, to read the layout. Offline, it uses the layout as last fetched;
    with none fetched yet, it publishes nothing and tries again next time.
- 🟩 **A writer's own files are exactly what its events make.** Any `<writer>.jsonl` of this
  writer, in the part of the folder a publish writes, that its events no longer make is deleted:
  that is how the old layout goes, and how any later layout change will go.
- 🟩 **Round 10's staged change (#11, #12) fits in as one more kind.** Its
  `<folder>/staged/<writer>.jsonl` becomes one line in the routing of events to folders. This
  round doesn't change round 10's branch; whichever merges second adds that line.
  - 🟩 Because staged files are then made by the routing, the stale rule keeps them; whichever
    merges second checks that a test publishes a staged event and keeps its file.
- 🟩 **Publishing stays fast as the repository grows.** Day files grow in number, and a publish
  writes every file of its writer. Git object ids are computed in the server, and only files whose
  content changed are handed to git, all in one call; the index is built in one call, not one per
  file.

## The new layout

Under the project's folder, on main (a work item's folder is on its branch until it is merged):

| Path | What |
|---|---|
| `drillmaster.json` | The pin, and now the layout the repository is in (`"layout": 2`). |
| `workflows/<version>.json` | Every version of the workflow, in full. The highest is the current one. |
| `workflow/<writer>.jsonl` | The project's start and every workflow change, each naming its version's file. |
| `retrospectives/<retro_id>/<writer>.jsonl` | A retrospective: its findings, its plan, Owner's decision. |
| `owner/<writer>.jsonl` | Drillmaster's questions to Owner, Owner's comments, and Drillmaster's reading of Owner's words. |
| `sessions/<writer>.jsonl` | Every session that started. |
| `traces/<yyyy-mm-dd>/<writer>.jsonl` | Work traces with no work item, by the day (UTC) they happened. |
| `drillmaster/<writer>.jsonl` | Drillmaster's own judgements with no work item (complaint groupings), and any kind not listed here. |
| `items/<work_item_id>/events/<writer>.jsonl` | A work item's events, apart from its traces. |
| `items/<work_item_id>/traces/<writer>.jsonl` | A work item's work traces. |
| `items/<work_item_id>/artifacts/` | What a delivery showed (unchanged). |

An event with a work item always goes to its item, whatever its kind.

## Build order

Each step ends in one commit, with `npm run typecheck` and `npm test` green in `server/`.

### 1. 🟩 Where each event goes

- 🟩 `server/src/core/repositoryLayout.ts`: `eventFile(folder, writer, event)` routes an event to
  its file by the table above; `versionFile(folder, version)`; `workflowFile` and `projectFile`
  go. `filesOfWriter` returns the project's files (many now) and each item's two files, leaving out
  empty ones, and writes `project_initialized` and `workflow_changed` without the workflow, naming
  `workflow_file` (relative to the folder) instead. `versionFiles(events, folder)`: the version
  file of every version in the events.
  - 🟩 Version files are named by `toSemver`; an event is slimmed only when its workflow's text is
    its version file's text (compared by git object id against the folder's listing, without
    reading the files); the trace day is the UTC date of `at`.
- 🟩 `isOwnStale(folder, writer, made)`: a predicate for this writer's `.jsonl` files outside
  `items/` that `made` lacks, and the old `workflow.json`; `isOwnStaleInItem` the same inside one
  item's folder.
- 🟩 Tests: `test/unit/repository-layout.test.ts` (each kind lands in its file; a trace with no
  work item by its day; an event with a work item in its item, traces apart; slim workflow events;
  the stale predicates keep other writers' files and artifacts).
  - 🟩 Also: traces a second either side of UTC midnight; a whole-number version; two events of
    one version with different workflows (the second stays full).

### 2. 🟩 Writing and deleting through git

- 🟩 `server/src/adapters/gitRepository.ts`: `writeFiles` takes an optional `stale` predicate and
  deletes the parent tree's files it matches that are not written; `push` takes it too, and when
  the remote moved, it deletes them from the remote's tree as well as laying this writer's files on
  top. `paths(ref, folder)` lists the files under a folder.
  - 🟩 `push` also takes the files it may only add: laid on the remote's tree only where the
    remote lacks them (the version files).
  - 🟩 `writeFiles` computes each blob's id in the server, hands git only the blobs it doesn't
    have, in one call, and builds the tree with one `update-index --index-info`.
- 🟩 Tests: `test/unit/git-repository.test.ts` (a write deletes stale files; a push over a remote
  that moved deletes them there too and keeps another writer's files).
  - 🟩 Also: a push over a remote that moved carries a new version file, and doesn't replace one the
    remote already has.

### 3. 🟩 Publishing in the new layout, and moving on its own

- 🟩 `server/src/adapters/repositoryPublisher.ts`:
  - 🟩 `setUp` writes `workflows/<workflow's version>.json` with the pin; a folder holds a project
    when it has any version file or an old `workflow.json`; an unfinished setup is one whose only
    version file is this very workflow and that has no `.jsonl`.
  - 🟩 `pushWorkflow` reads the current version as the highest version file on the remote's main
    (an old repository's `workflow.json` when there is none), writes `workflows/<next>.json`, and
    when its push is refused, retries only while the remote's highest version is still the one it
    built on.
  - 🟩 `publish` writes the project's files with every missing version file, deleting this writer's
    stale files and `workflow.json` in the same commit; each item's files likewise delete its old
    `items/<id>/<writer>.jsonl`, on main once merged and on its branch before.
    - 🟩 Reads the layout from `drillmaster.json` on the remote's main first: layout 1 (or none)
      is moved, writing `"layout": 2` to the pin file in its own commit before any file moves;
      layout 2 is written; a newer one is not touched (`RepositoryLayoutTooNew`). `pushWorkflow`
      and `pushPin` check the same, and `pushPin` keeps the layout.
  - 🟩 `importEvents` reads both layouts and puts each slim event's workflow back from its version
    file.
    - 🟩 When a slim event's version file can't be read yet, the import holds back that event and
      every unseen event at or after it, so events stay in order; the next import brings them.
- 🟩 Tests: `test/api/drillmaster-repository.test.ts` moves to the new paths, and adds: each kind
  in its file on main; versions as files, `workflow.json` never written; a second machine imports
  slim events with their workflows; a repository in the old layout (built by hand: `workflow.json`,
  `project/w_a.jsonl`, an item's `items/<id>/w_a.jsonl`, and another writer's old files) moves on
  the next publish in one commit, keeps the other writer's files, and imports to the same events.
  - 🟩 Also: an old item branch beside a moved main imports each event once; an import over a slim
    event without its version file holds it and what follows, and a second import brings them in
    order; `pushWorkflow` over an old repository with only `workflow.json`, and with 9.0.0 and
    10.0.0; two machines making the next version: the second is refused; a repository with
    `"layout": 3` gets no publish, workflow push or pin from this server, Agent is told why, and
    the events stay on the machine; a pin change keeps `"layout": 2`; the import of a layout-3
    repository stores nothing and says why; `pushPin` refuses a version older than this round's;
    a marker push and a pin push racing each other both land.

### 4. 🟩 Docs, version and bundle

- 🟩 `README.md`: the layout table and the writers' rule.
- 🟩 Version bump (minor: a new repository layout), `npm run bundle`, this plan's row and status in
  `docs/plans/README.md`.
  - 🟩 Built in step 3's commit instead: a pin may not go back before the first version that
    writes layout 2, so the code needs 0.10.0 and its bundle.

## Verification

- 🟩 `npm run typecheck` and `npm test` in `server/` after each step.
- 🟥 Owner, in a sandbox: set up a project, run a retrospective and apply a plan, work an item to
  delivery, and look at the Drillmaster repository: the folders above, `workflows/0.0.0.json` and
  `workflows/1.0.0.json`, no `workflow.json`, no `project/`.
- 🟥 Owner, on Keeper: upgrade the pin, start a new Claude Code session, and the next publish
  marks `drillmaster.json` with `"layout": 2` and moves Keeper's files in one commit after it; `project/` and `workflow.json` are gone,
  `workflows/` holds 0.0.0 to 20.1.0, and the viewer shows the same history as before.
