# Round 22: one server claims a project's daemon.json, every time (issue #52)

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟧 not built, new or
changed since the version Owner last saw; 🟩 built.

## Context

Found while fixing a CI failure in round 20 (PR #51). Each project has one server, announced in
`~/.drillmaster/projects/<key>/daemon.json` with its port, pid, url and version. A server claims
that file in `claimInfoFile` (server/src/daemon/main.ts:50-62), in two steps that are not
exclusive:

- 🟥 **The empty-file window:** `open(infoFile, 'wx')` creates the file empty (main.ts:52), then
  `handle.writeFile` fills it (main.ts:53). A second server whose `open(wx)` fails in between
  reads the empty file; `readProjectServerInfo` (projectLocator.ts:24-30) reads it as no server,
  so the second server `writeFile`s over it (main.ts:59) and returns true as well. Both servers
  believe they serve the project; the one the file no longer names runs on, unannounced.
- 🟥 **Taking over a dead file:** two servers that both find a `daemon.json` naming a server that
  no longer answers both `writeFile` over it (main.ts:59). Nothing makes that exclusive.

A second server that believes it serves runs its own repository sync every five minutes
(`syncRepositoriesEvery`, app.ts:802, started at main.ts:24, before the claim) on the same clone
as the announced one, and holds a port until it is stopped by hand.

Round 20's fix in `findOrStartProjectServer` (projectServer.ts:71-111) stops a start's own
server when another one is announced. In this race the start can return the first server while
the file already names its own, and stopping its own then leaves the returned server
unannounced. That goes away only once the claim is atomic.

Also noted in the issue: after `upgradeProject` stops the server (projectServer.ts:142-154), a
late server of the old build can still announce itself. Round 20's fix covers that only while the
start that launched it is alive.

Two more places remove the file without knowing it is still the one they mean:

- 🟥 A server's own stop (main.ts:34-44) reads the file, and if it names its own pid removes it.
  Between the read and the `rm`, another server may take the file over (this one no longer
  answers once `server.close()` ran) and the `rm` deletes that server's fresh claim.
- 🟥 `stopProjectServer` (projectServer.ts:132) removes the file after the stop, whatever it
  names by then: a server another start launched meanwhile loses its announcement.

Four rounds of an independent review read this plan against the issue and the code; then Owner
answered Q1 to Q3 and approved the plan for building on 2026-12-13.

## What changes for Owner

- 🟥 Nothing to do. However many sessions, hooks and MCP servers start a project's server at once,
  exactly one server is announced in `daemon.json`; any other notices within a second (30 s at
  most) and stops by itself, after finishing its in-flight work.
- 🟥 A `daemon.json` left behind by a server that crashed, empty or naming a dead server, is
  taken over by the next server, as today.
- 🟥 A session whose MCP server was talking to a server that then stopped by itself gets one
  failed tool call, and the next call finds the announced server (the shim forgets the URL on an
  error, shim.ts:89-91). This only happens in the rare cases below.

## Decisions

### The first claim: written in full, then linked into place

- 🟥 A server writes its whole `DaemonInfo` to a file of its own beside `daemon.json`,
  `daemon.json.<pid>.tmp` (same folder, so the same filesystem), and closes it.
- 🟥 It then `fs.link`s that file to `daemon.json`. A link fails with `EEXIST` when `daemon.json`
  exists, on Linux (`link(2)`) and on Windows (`CreateHardLinkW`'s `ERROR_ALREADY_EXISTS`, which
  libuv maps to `EEXIST`), so of any number of servers exactly one wins a first claim, and
  `daemon.json` is never seen empty or half written: it appears with its full content or not at
  all. Every claim made this way is a new file, with an identity of its own (below).
- 🟥 Then it removes its own `.tmp` (the link keeps the content), in a `finally`, win or lose.
- 🟥 The repository sync (`syncRepositoriesEvery`) starts after the claim is won, so a server that
  loses never syncs.

### A file that is already there

On `EEXIST` the server reads `daemon.json` and its identity through one open handle (open,
`fstat` with `bigint: true`, read): the file's `ino` (on Windows, the NTFS file ID), `size` and
`mtimeNs`, which `rename` and `link` keep and a new file doesn't share. It then decides:

- 🟥 **It names a server that answers** (`/health` gives this project and that pid, as
  `runningProjectServer` checks today): this server lost and stops, as today.
- 🟥 **It is empty or doesn't parse:** a server of an earlier build may be between its `open(wx)`
  and its write (see "Earlier builds"). The server reads again every 50 ms until it parses, or
  until 2 s have passed since this server first saw that file (the same identity), measured by
  this server's own clock: not by the file's mtime, which a network or synced home may skew and
  FAT keeps only to 2 s. Still empty or unparseable then, it is dead.
- 🟥 **It names a server that doesn't answer:** if that pid is no longer a process
  (`process.kill(pid, 0)` gives `ESRCH`), it is dead. If the pid is still a process (it may be
  the server, too busy to answer within `/health`'s 1.5 s, client.ts:1), the server asks again
  every 500 ms for up to 5 s, more than three health timeouts; still no answer, it is dead (the
  pid may belong to another program by now; Windows reuses pids quickly). 5 s and not more: a
  start waits 15 s for its server to answer (START_TIMEOUT_MS, projectServer.ts:16), and node's
  start-up and `listen` come first.
- 🟥 A dead file is taken over (below), and then the link is tried again.

### Taking over a dead file

The issue proposes renaming the `.tmp` over `daemon.json`, then re-reading it and checking the
pid. That is not exclusive: A renames and re-reads (its own pid), then B renames and re-reads (its
own pid), and both win. Instead:

- 🟥 The server moves the dead file out of the way with `rename(daemon.json,
  daemon.json.<pid>.stale)`. Only one rename gets each file; a second one either finds no
  `daemon.json` (`ENOENT`: someone else moved it; start again from the link) or moves whatever is
  there now.
- 🟥 It `stat`s what it moved. If it is the dead file it judged (same `ino`, `size` and
  `mtimeNs`, and the same content), it removes it and tries the link again, which decides between
  all servers as a first claim does. Content alone isn't enough: every empty file is the same.
  The `ino` alone isn't either: Linux may give a deleted file's number to the next file.
- 🟥 If it moved something else (a server that linked its own file in meanwhile, or an earlier
  build's new empty file), it puts it back with `link(stale, daemon.json)`, removes its `.stale`
  name, and starts again from the read, where it will find that server and wait or stop. If the
  put-back fails with `EEXIST` (a third server linked in the moment the name was free), the moved
  server is no longer named and stops at its next check (below).
- 🟥 Each attempt is bounded (10 rounds of link, read, decide); a server that can't claim in that
  many stops, saying why, rather than serving unannounced.

### A server that is no longer named stops

- 🟥 Once it has claimed, a server listens for changes in the project's folder (`fs.watch` on the
  folder, not on `daemon.json`: on Linux a watch on a file follows its inode, so after a takeover
  it would watch the moved-away file) and re-reads `daemon.json` on each event (Owner, Q1: "why
  poll, why not listen?"). Events may be coalesced, and on network or synced folders they may not
  come at all, so it also reads the file every 30 s. If it names another pid, this server stops. A
  missing file, an empty or unparseable one (an earlier build mid-claim, or the no-link fallback),
  a read that fails (`EBUSY` or `EPERM` from an antivirus, `ENOENT`), or its own pid changes
  nothing. The re-read doesn't look at the event's file name (it may be null, and moves come under
  other names: `.tmp`, `.stale`, `.probe`), and re-reads run one at a time: events during a read
  make one more read after it.
- 🟥 A watcher that fails (its `error` event, or `fs.watch` throwing where it isn't supported)
  leaves the 30 s read; the server keeps serving.
- 🟥 It stops through the same single routine as SIGINT and SIGTERM: a `stopping` flag makes a
  second call a no-op, the watcher is closed and the 30 s timer cleared (an open watch keeps a
  handle on the folder, which on Windows can block deleting it), the port is closed, its work ends
  (`app.idle()`), and then it exits. Stopped by the check, it leaves the file alone (it isn't
  its own); stopped by a signal, it removes the file only while it is its own (below).
- 🟥 This is what makes the rare cases end with one server: a put-back that lost (above), an
  earlier build writing over a claim (below), or a takeover of a server that was alive but didn't
  answer for 5 s. Nobody finds an unannounced server, so stopping it loses only what a caller
  that already had its URL sends next (one failed call, above).
- 🟥 It also ends the case round 20 left: a start that returned another server while the file
  named its own.

### Removing the file only while it is one's own

- 🟥 One helper, `removeInfoFileOf(info)`. It reads `daemon.json` and its identity first, and
  returns when it doesn't name `info.pid`, so it never frees the name of a file that isn't its
  own. Only then it moves it to its own `.stale` name, checks the identity (as in a takeover),
  and removes it; if what it moved isn't that file, it puts it back as above.
- 🟥 A server's own stop (main.ts:34-44) uses it with its own info.
- 🟥 `stopProjectServer` (projectServer.ts:117-134) uses it with the info it read at its start:
  that pid when it stopped a running server, and also when the file named a dead server or a pid
  that isn't one. A file that was empty or didn't parse is removed by its identity as read. A
  server that claimed the file meanwhile keeps it.

### Earlier builds after an upgrade

A server of an earlier build (0.17.0 and before) still claims the old way. The new claim copes:

- 🟥 **An earlier server mid-claim:** its empty file is waited on for up to 2 s instead of taken
  over; the new server then finds that server answering and stops.
- 🟥 **An earlier server creating its empty file while a new server takes over an old empty
  one:** the move takes the earlier server's file, whose identity differs from the dead one
  judged, so it is put back, not removed.
- 🟥 **An earlier server writing over a new claim:** an earlier build overwrites only a file whose
  server doesn't answer within 1.5 s. If that happens to a busy new server, the new server is no
  longer named and stops at its next check. The earlier one serves until the next start of the new
  build replaces it.
- 🟥 **A late earlier server after `upgradeProject`:** an earlier-build start launched a server;
  `upgradeProject` (projectServer.ts:142-154) stops the running one (line 151) and only then
  pushes the pin (line 152). A late server that announces itself between the two reads the old
  pin, which is its own version, so its writes are not held, and it keeps that pin cached until
  its next sync, 5 minutes on (app.ts:711-720): it may write to the clone while `pushPin` does.
  One announcing after the pin moved reads the newer pin and writes nothing (`heldBecause`,
  pins.ts:29-34). Either way, the next start of the new build finds its version isn't this build's
  and replaces it (projectServer.ts:72-77). This round makes `upgradeProject` look once more
  after `pushPin` and stop the announced server only when its version (`runningProjectServerOf`)
  isn't this build's, by its pid (`onlyPid`): that ends the first case at once (see Q2), while a
  server of this build that a session started meanwhile reads the new pin and is kept. A server
  still later than that is of the second, held case.
- 🟥 Only the CLI's `upgradeProject` has this window. The usual upgrade, `/drillmaster:upgrade` in
  a session (upgrade.ts:26-55, POST /projects/pin), moves the pin inside the running new-build
  server without stopping it, so a late earlier-build server there finds it announced and loses.
- 🟥 Once every server is of a build with this round's claim, a late server loses to whatever is
  named, or stops at its next check.

### Windows and Linux

- 🟥 `link` and `rename` within one folder are atomic on both: on Linux `link(2)` and `rename(2)`;
  on Windows (NTFS) `CreateHardLinkW` and `MoveFileExW(MOVEFILE_REPLACE_EXISTING)`.
- 🟥 On Windows a `rename`, `unlink` or `link` can fail for a moment with `EBUSY`, `EACCES` or
  `EPERM` while another program (an antivirus, the indexer) holds the file. Those are retried a
  few times, 50 ms apart, before they count. Node's own readers open files with share-delete, so
  Drillmaster's readers don't cause them. Moving a file away rather than deleting it also frees
  its name at once on older Windows too, where a deleted file still open elsewhere could keep its
  name for a moment; on Windows 10 and later Node deletes with POSIX semantics, so this is extra.
- 🟥 **A filesystem without hard links** (FAT32, exFAT, some network or synced folders, if
  `DRILLMASTER_HOME` points there): its `link` errors can't be told from a transient one (Linux
  vfat gives `EPERM`; Windows FAT gives `ERROR_INVALID_FUNCTION`, which libuv maps to `EISDIR`).
  So the claim doesn't judge by the error: once per server, before claiming, it links a probe file
  in the project's folder (`daemon.json.<pid>.probe` to `daemon.json.<pid>.probe-link`, both its
  own) and removes both; `EEXIST` on the probe (a leftover of a reused pid) counts as "links
  work". Where the probe fails, the claim falls back to `open(wx)` and one write of the full
  content: the empty window comes back there, and the empty-file wait covers it (see Q3).
- 🟥 Not on CI: macOS behaves as Linux here (`link(2)`, `rename(2)`).
- 🟥 The CI matrix runs every test on ubuntu-latest and windows-latest, Node 22 and 24.

### Leftovers

- 🟥 A server killed between writing its `.tmp` and removing it leaves `daemon.json.<pid>.tmp`; one
  killed mid-takeover leaves a `.stale`, mid-probe a `.probe` or `.probe-link`. A claim removes
  such files whose pid isn't a process and that are more than a minute old.

### Where the code goes

- 🟥 The claim, the takeover, the probe and `removeInfoFileOf` move to
  `server/src/daemon/claim.ts`. Every filesystem call (`open(wx)` and a separate handle write,
  `writeFile`, `link`, `rename`, `unlink`, `readFile`, `stat` with `ino`/`size`/`mtimeNs`,
  `readdir`), the "does this server answer" and "is this pid a process" checks, the clock and the
  waits go through one small interface (`ClaimFs`), so a test can run them step by step.
  `runDaemon` passes Node's `fs`, the health check and real timers.

### Not chosen

- 🟥 **A lock the kernel holds** (a Windows named pipe or a Linux abstract socket per project,
  freed when the process dies) would need no takeover at all. macOS has neither without a socket
  file, which brings back the stale file, so the file protocol would stay anyway, and there
  would be two claims to keep right instead of one.

## Tests

Tests first. The harness test is written against the claim as it is today, moved behind
`ClaimFs` unchanged, and must fail on every run before the fix.

- 🟥 **Interleavings, in memory** (test/unit/daemon-claim.test.ts): a fake filesystem with the
  calls above (inode numbers, reuse of a freed number, Windows' and Linux' errors), a fake clock
  the scheduler advances, and a scheduler that pauses each claimer at every `ClaimFs` call. Each
  wait (50 ms, 500 ms) is one step that moves the clock. Retry bounds are small in tests (3
  rounds). The scheduler runs every schedule with at most 3 switches between claimers (bounded
  preemption): exhaustive interleaving is far too large (two claimers of about 30 steps each). 3
  switches reach today's empty-window race (1 switch), two takeovers of one dead file (2) and an
  earlier build's new empty file moved during a takeover (3); races that need more are run as
  directed schedules (below). Starts: no file, an empty file, a file naming a dead server, one
  naming a live server that answers late. In each schedule: exactly one claimer is named in
  `daemon.json`; every other one lost or stops at its next check (a step the scheduler runs, as
  after a watch event or the 30 s read); and no `.tmp`, `.stale`, `.probe` or `.probe-link` is
  left. Content and identity that disagree are a mismatch, put back, never a failure of the
  oracle. It is deterministic, and the claim as it is today fails it on every run: the schedule
  where B reads between A's `open(wx)` and A's write is among the first ones run.
- 🟥 **Three claimers over a dead file**, swept with at most 3 switches, plus the lost put-back,
  which needs 4, as a directed schedule: A judges the file dead; B takes it over and links; A
  moves B's file and sees another identity; C links; A's put-back gets `EEXIST`. Then B stops at
  its next check, C is named, and nothing is left.
- 🟥 **An earlier build's claimer** (today's `open(wx)` then write, and its `writeFile` over a
  dead file, as a scripted claimer) with new ones: a new one never removes the earlier one's
  young empty file, also when it moves it during a takeover of an older empty one (the identity
  case); when the earlier one writes over a new claim, the new one stops at its next check.
- 🟥 **Removing only one's own file:** a stop whose file was taken over meanwhile leaves the new
  claim and never moves it; `stopProjectServer` after another start claimed leaves it;
  `upgradeProject` stops an earlier-build server that announced itself between its first stop and
  `pushPin`, and keeps one of this build.
- 🟥 **A busy live server:** one that answers `/health` only after 3 s is not taken over.
- 🟥 **A reused pid** (real processes): a `daemon.json` naming a live unrelated process (the test's
  own node child) is taken over, and the start returns within its 15 s.
- 🟥 **Windows errors and the probe:** a transient `EPERM` on rename and link is retried; where the
  probe fails, the fallback still ends with one server named.
- 🟥 **Real processes, real filesystem** (test/unit/project-server.test.ts, both OSes in CI): an
  empty `daemon.json` is taken over by the next server after the 2 s wait; four real servers
  started at once over a dead `daemon.json` end with one announced and the others exited (the test
  allows 20 s, for Windows CI). A server whose file is replaced by another pid's stops soon after
  (the watch; the test allows 5 s for Windows CI). A failing watch falling back to the read, and
  the read on a short interval, are tested through the unit seam (the watch and the timer go
  through `ClaimFs`'s neighbour, the check's own small interface), not in a real process. This
  checks the real `link`, `rename` and `stat`; it can pass by chance on today's code, which is why
  the in-memory test above is the one that proves the fix.
- 🟥 **The sandbox script:** `stop()` (scripts/sandbox.mjs:136-155, its `done` at line 150) counts
  as done once the server's daemon.json no longer names it and no `.stale` of its pid is left, or
  the process is gone; its test stays green on both OSes.
- 🟥 Existing tests stay green, including round 20's late-start test.

## Build order

Tests first in each phase; each phase leaves the suite green.

1. 🟥 Plan (this file), and the README's rows: round 20 merged (PR #51), round 22 added.
2. 🟥 `ClaimFs` and `claim.ts` with today's claim moved behind it unchanged; the scheduler, the
   fake filesystem and the interleaving tests, which fail on today's claim (the failing schedule
   is noted in the commit).
3. 🟥 The new claim: tmp file, link, identity, the empty-file wait, the busy-server wait, takeover
   by move, retries, the probe and fallback, leftovers; the sync after the claim. The interleaving
   tests pass.
4. 🟥 `removeInfoFileOf` in a server's stop and in `stopProjectServer`; the second stop in
   `upgradeProject` (earlier builds only); the single stop routine, the folder watch and the 30 s
   read; the sandbox script's `stop()`.
5. 🟥 Real-process tests on both OSes.
6. 🟥 Version (from the Dispatcher, by the PR's place in the stack), typecheck, full suite,
   viewer tests, `npm run bundle` (SOURCES.sha256 matches).
7. 🟥 Sandbox (`sandbox-test` skill), if it helps Owner, and a test guide: start several sessions
   on one project at once and see one server; kill the server, leave an empty `daemon.json`, and
   see the next session take it over.

## Questions for Owner

Asked one at a time, each with a recommendation.

- 🟥 Q1: Does a server that finds another pid in `daemon.json` stop by itself (as first proposed,
  checked every 5 s)? Recommended: yes; without it, a lost put-back, an earlier build writing over
  a claim, or a busy server taken over leave a server running unannounced on the project's clone.
  Owner: "why poll, why not listen?"; then, offered listening on the folder with a 30 s backup
  read, chose that.
- 🟥 Q2 (Owner: "Stop earlier build again"): A late server of an earlier build after a CLI upgrade:
  have `upgradeProject` look once more after it moved the pin and stop an announced server of an
  earlier build, or leave it to the next start of the new build? Recommended: stop it; it costs
  nothing when there is none, it keeps a server of this build, and it ends the only case where
  such a server may write to the clone. A later one is held by the newer pin.
- 🟥 Q3 (Owner: "Fall back"): On a filesystem without hard links, fall back to today's two-step
  write covered by the empty-file wait, or refuse to start with a message? Recommended: fall back.

## Stacking

- 🟥 Cut from `main` (0.17.0). Rounds 21 (#46), #42 and a PR from Gemini also bump the version.
  Before the PR opens, the Dispatcher says where it goes in the stack and which version it gets;
  it is linked with `gh stack link`.

## Done when

- 🟥 However many servers start for a project at once, or over a dead `daemon.json`, exactly one
  is announced and every other one stops by itself, on Windows and Linux.
- 🟥 The in-memory interleaving test fails on today's claim on every run and passes after.
- 🟥 The suite, viewer tests, typecheck and bundle pass.
