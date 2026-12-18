# Round 30: every stop is the server's own and waits for it to exit; a lock a killed git left is repaired; the pin notice is kept (follow-ups to PR #70)

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟧 not built, new or
changed since the version Owner last saw; 🟩 built.

## What changes for you

- **`drillmaster upgrade` waits until the project's server has exited**, not only until it stops
  answering, before it pushes the new pin. On Linux and macOS a server finishes its work after a
  stop (a publish, a measure being judged) and then removes its `daemon.json`; until now that
  could overlap the pin push in the same clone.
- **On Windows, a stop is now the server's own, as on Linux and macOS** (D5): Drillmaster asks the
  server to stop, and it finishes its work and its git commands, removes its `daemon.json` and
  exits. Until now a stop on Windows ended the server at once, in the middle of whatever it did.
- **If the server is still busy after a minute** (judging measures, say), `drillmaster upgrade`
  moves nothing and asks you to run it again. It never kills the server: killing it would leave
  its git and reviewer processes writing.
- **A session that replaces an older build's server waits for it to exit too**, up to 10 s as
  today, then starts the new one as today.
- **A server that is ended no longer breaks its project's clone for good.** A git command ended
  inside its write (a server killed in Task Manager, a crash, a stop of a server of 0.26.0 or
  before on Windows) leaves a lock file in the clone, and until now every later fetch there failed:
  Drillmaster read an old pin, and imports and publishes failed. A lock no git command can still
  hold (no git runs in the clone) is now removed, and the command tried again, at once (D5).
- **Moving a pin never works from an old view of it**: `/drillmaster:upgrade` and `drillmaster
  upgrade` say where the pin moved from only after a fetch that worked.
- **No other change you can see.** The rest is tests: the claim tests now fail when a server that
  stopped gracefully leaves a file beside `daemon.json`, and the shim's upgrade tests no longer
  fail under load.
- **The session-start notice that a pin behind holds writes is no longer lost** when reading the
  pin takes longer than the moment session start gives it (a slow machine): it waits a little
  longer, and if the read is still not done, the notice comes with your next message (D6, Q5).
- **Upgrade:** this is 0.26.1, after 0.26.0 (Q2). Run `/drillmaster:upgrade` on each
  machine, as with every release.

## Context

PR #70 made the real-server claim tests in `server/test/unit/project-server.test.ts` reliable with
test-only changes. Two things were left:

1. `server/test/mcp/shim.test.ts`, the test "moves a pin behind this version only when Owner's
   latest message is the command, and serves on" (in "the upgrade tool, answered by the plugin's
   own shim"), fails in about 1 of 3 full `npm test` runs under CPU load on Windows. It was
   reported as running past vitest's 20 s; measuring found two causes, below: its time under
   load, and a lock file a killed server's git leaves in the clone.
2. `stopProjectServer` (`server/src/projectServer.ts`) returns once the server stops answering.
   On SIGTERM (not Windows) the server's stop handler (`server/src/daemon/main.ts`, `stopServer`)
   closes the HTTP server, waits for `app.idle()` (all background work: publishes, imports,
   measure judging by the reviewer) and only then moves `daemon.json` to its `.stale` name, removes
   it and exits. So `upgradeProject` can push the pin while the old server still writes to the
   same clone (`<home>/projects/<key>/...`, the same `RepositoryPublisher.forProject` place). Since
   #70, the test helper `stopRealServer` deletes every file the stopped pid left, which would hide a
   server that stopped cleaning up its own `.stale` on a graceful stop.

### Where the shim test's time goes (measured)

Measured with temporary timing logs (not kept) in the git adapter (`GitRepository.git`, one line
per git process) and in `app.movePin`, in a copy of `shim.test.ts`:

- **The one successful `drillmaster_upgrade` call is the cost.** The server's `movePin` runs about
  90 git processes one after another: `readPin` (fetch, cat-file), `checkPin` (fetch, cat-file),
  `pushPin` (`checkPin` again, then `changePin`: fetch, about 15 plumbing commands, push), then
  `publish` (fetch, the layout move a pre-layout pin like `0.4.0` needs, with its own commit and
  push, then the project's events on main and the work item's branch, each pushed). The test adds
  a hand pin (clone, commit, push) and three refused calls (a fetch and a cat-file each).
- **Only 16 busy loops** (on this 32-core machine): about 40 ms per plumbing git process, 130 ms
  per fetch, 300 ms per push. The move takes 5.0 s and the test 7 s.
- **A full `npm test` under 16 busy loops**: vitest runs every test file at once, and many of them
  spawn git and servers. A plumbing git process then takes 240 ms on average (up to 2.4 s), a fetch
  0.9 s, a push 1.5 s. One run's moves took 9 s to 23 s (`readPin` 1.8 s, `checkPin` 2.0 s,
  `pushPin` 7.9 s, `publish` 14.5 s). That is over the 20 s every test gets by default, so the test
  times out. The cause is the number of git processes Windows has to start, not a hang or a wait.
- **The repository has a rule for this.** `server/test/repositoryTimeout.ts` gives every test that
  publishes to a Drillmaster repository 60 s (`REPOSITORY_TEST_TIMEOUT_MS`, the time the git
  adapter gives one git command), because such tests spawn hundreds of git processes. Three
  test files call `useRepositoryTimeout()`, `pin-hold.test.ts` among them, which moves the pin the
  same way through the API. `shim.test.ts` publishes too (setup, the pin move), but never opted in.

### A second cause: a killed server's git leaves a lock in the clone (measured)

- **The failure seen.** In a baseline full run under load (3 runs before any change, 1 failed),
  the test failed at its first check, not by time: the first refused `drillmaster_upgrade`
  answered "already pinned ... Nothing to move" (not an error), and the next test failed the same
  way. The git log showed why: from just after the test "starts the project's server when it isn't
  running" killed the first server, every fetch the shim made into the project's clone failed, and
  so did its read of the pin. `RepositoryPublisher.readPin` swallows a failed fetch
  (`fetch().catch(() => {})`) and reads the pin as last fetched: none, so `pinnedVersion` gives
  this build's version.
- **Why the fetches failed.** In each of 10 later full runs, logging each git command's start and
  end, exactly one git command in the shim's clone never ended: the first server's background
  fetch, started right after its setup push, cut off when the test killed the server. On Windows,
  Node (libuv) puts every child process it spawns that is not detached in a job object that ends
  with the parent, so killing the server ends its git too (checked: the child of a killed node
  process is gone). A probe that ended `git fetch --prune` (the adapter's command) at random
  moments, 300 times under load, left `refs/remotes/origin/main.lock` twice, and every later fetch
  then failed: "cannot lock ref 'refs/remotes/origin/main': Unable to create '.../main.lock': File
  exists." Git leaves the lock when it is ended between taking and releasing it.
- **So it is a product bug on Windows, not only a test's.** Every stop on Windows ends the server
  at once: `drillmaster upgrade`, a session replacing an older build's server, a server stopping
  itself when `daemon.json` names another, logging off. One that lands inside a git write breaks
  the clone's fetches until the lock is removed by hand.
- **The fix it needs (D5).** A child spawned `detached` is not put in the job object: checked, a
  detached child of a detached parent (as the server is) outlives the parent's kill, with its
  output piped. `execFile` does not pass `detached` on to `spawn` (checked: the child died even
  with `detached: true`), so the adapter spawns git itself.

### Overlap with #68 and #69

- Neither touches `server/src/projectServer.ts`, by their notes. #68 changes `app.movePin` and
  the repository publisher, which is why this round does not change either to make the move
  cheaper (see "Not in this round").
- D5 changes how `GitRepository` runs git, and #68 (PR #71) adds a second way it runs git there
  (a `spawn` for `cat-file --batch`), and its publish reads the remote's pin from the clone's refs
  without fetching first (`readPin` still fetches).
  #69 (PR #72) was stacked on #71; both are merged, so main has #68's code, and this round builds
  on main as 0.26.1 (Q2), with D5 covering both ways of running git.
- The version files and the committed bundle always conflict as text with any other release:
  whoever merges later regenerates the bundle.

## Decisions

### D1. The shim test file gets the repository tests' time

- 🟩 `server/test/mcp/shim.test.ts` calls `useRepositoryTimeout()` at its top, as the other test
  files that publish to a Drillmaster repository do: 60 s for each test and hook. No new number.
- 🟩 The comment in `repositoryTimeout.ts` names the shim's pin move as an example too (about 90 git
  processes; 9 s to 23 s per move in a full run under load, measured in this round).
- 🟩 Not chosen: making the test cheaper by pinning a version that has a layout, so no layout move
  runs. The move from a pre-layout pin is what real old projects do, and it hides the cause.

### D2. A stop waits until the server's process has exited; it never kills it outright

- 🟧 `stopProjectServer` sends the stop (D5b: a request to a server of this build or later; a signal
  to an older one, which on Windows ends it at once), then waits until no process has the server's
  pid (`process.kill(pid, 0)` failing with ESRCH, as `nodeClaimPorts.isProcess` does), not only
  until it stops answering. It polls every 150 ms (`START_POLL_MS`). One deadline covers both,
  counted from the stop.
- 🟩 No forced kill. A graceful stop waits for `app.idle()`: a publish, an import, or measures being
  judged by the reviewer (up to 180 s each, `MEASURES_TIMEOUT_MS`). A SIGKILL would end only the
  node process: its `git` children and its `claude` reviewer would run on, unbounded, and could
  still write to the clone. So a stop past its bound gives up waiting and says so; it does not kill.
- 🟩 What the stop does, by what it finds (`daemon.json` naming pid P, read first, as today):
  - P answers as the project's server: SIGTERM, then the wait.
  - P does not answer, but a process P runs, and either the caller saw P answer (`onlyPid` is P,
    as the session's hook and its MCP server pass when they replace an older server at once) or
    the caller asks for it (`waitForSilent`, D2b): no signal, the wait. The second of two stops at
    once thus finds the server already stopping and waits for it too. `waitForSilent` applies off
    Windows, and on Windows when `daemon.json` has a `stopToken` (D5b): a signal on Windows ends an
    older server at once, so a silent pid of one is never a server still finishing, and could be
    one another program took over.
  - P does not answer otherwise: no signal, no wait, as today, so a pid another program took over is
    never signalled and never waited for.
  - Then, in every case: if no process P runs (after the wait, or found so), `daemon.json` is
    removed while it still names P, as today (so a file naming a dead pid is still cleaned up). If
    P still runs, `daemon.json` stays; the server removes it itself when it exits.
- 🟩 Signature: `stopProjectServer(key, env, onlyPid?, { exitWithinMs = STOP_TIMEOUT_MS,
  waitForSilent = false } = {})`, returning `{ stopped, exited }` instead of a boolean: `stopped`,
  whether a stop was sent or found under way; `exited`, whether no process P runs at the end (true
  also when there was nothing to stop). `STOP_TIMEOUT_MS` stays 10 s, the default bound.
- 🟩 The two callers:
  - `upgradeProject(projectDir, env, { exitWithinMs = UPGRADE_EXIT_WAIT_MS } = {})`, the
    `drillmaster upgrade` CLI run by Owner, stops with `waitForSilent: true` and a bound of
    `UPGRADE_EXIT_WAIT_MS`, 60 s (Q1). So a second run after a refusal waits for the same server,
    which no longer answers, and refuses again while it still runs (D2b). It refuses only when a
    stop was sent or waited for (`stopped`) and the process did not exit; when nothing was stopped
    it pushes as today. Refusing, it moves no pin and throws `CannotServeProject`: "The project's
    server (pid N, named in <path of daemon.json>) has not exited; it may still be finishing its
    work (a publish, or measures being judged). Nothing moved. Run drillmaster upgrade again in a
    few minutes, with no Claude Code session open in this project: a session would start another
    server beside it. If pid N is not a Drillmaster server (one that crashed leaves its daemon.json,
    and another program may get its pid), remove that daemon.json and run it again." Its result
    keeps `stopped` as a boolean.
  - `findOrStartProjectServer` (replacing an older build's server, also from the SessionStart hook,
    which Claude Code gives 60 s) stops with `onlyPid` and the default 10 s. Past it, the start goes
    on as today: the new server takes `daemon.json` over once the old one has not answered for the
    claim's 5 s, and the old one, when it exits, removes nothing that names another pid. The worst
    case stays within the hook's 60 s: a fetch for the pin, 10 s, the start's 15 s.
- 🟩 D2b, why `upgradeProject` waits for a silent server: after a refused upgrade the old server has
  had its SIGTERM and no longer answers, but may still be judging (up to 5 items one after another,
  up to 180 s each: 15 minutes). Without the wait, the "run it again" run would find nothing
  answering and push the pin while it still writes.
- 🟩 A pid that is no longer the server's: a server that crashed or was killed outright leaves its
  `daemon.json`, and its pid may later be another program's. Off Windows, `upgradeProject` then
  waits 60 s for that program and refuses, which the refusal text explains (remove the file). The
  stop no longer removes such a file while its pid runs, unlike today; a start's claim still takes
  it over after 5 s, within the start's 15 s.
- 🟩 A refused upgrade leaves a server that no longer answers; a tool call in a session then starts
  a new server beside it, as today when a stop takes long. The refusal says to keep sessions closed
  until the upgrade has gone through.
- 🟩 The doc comments of `stopProjectServer`, `findOrStartProjectServer` and `upgradeProject` say
  what the stop waits for and what each caller does past its bound.

### D3. The claim tests tell a graceful stop from a forced kill

- 🟩 `stopRealServer` (in `project-server.test.ts`) no longer removes what the stopped pid left:
  - it first waits, up to 5 s, until the running server's own claim has ended (no
    `daemon.json.<pid>.tmp` left), and fails the test if it has not. A server answers a moment
    before its claim removes its `.tmp`, and on Linux SIGTERM ends a server at once until its stop
    handler is set. The handler is set in the same synchronous run after the claim resolves
    (`daemon/main.ts`), so once the `.tmp` is gone and a health check has gone back and forth, a
    stop is graceful (with D5, on Windows too);
  - after `stopProjectServer` returns, it expects `exited` (D2) and no file at all beside
    `daemon.json`, `daemon.json` included: this also catches a `.stale` the stopper itself left.
    With D5 the server removes it itself on every platform, so the check holds on Windows too, and
    there it now proves the server's own stop ran, not the stopper's clean-up;
  - these checks run only when a server of this build was running when it was called. With none
    (after a stand-in test, say, whose `daemon.json` may name a pid that is still exiting) it still
    calls `stopProjectServer(key, env)`, as today, and checks nothing;
  - it uses its own copy of "the files beside `daemon.json`", at module level and guarded for a
    folder that does not exist yet (`filesBeside` lives inside the claim tests' `describe` today);
  - it passes no bound, so the stop waits at most the default 10 s, within the 20 s that the hooks
    calling it (`afterEach`, `afterAll`) get.
- 🟩 `removeLeftoversOf` is kept only where a server was killed outright: the four-servers test's
  `finally` (servers still mid-claim when its wait failed) and the claim tests' `afterEach` (a
  start that failed). Its comment says so.
- 🟩 The comment above `stopRealServer` is rewritten: why it waits for the claim, and that a file
  left by a graceful stop fails the test.

### D4. Version and base

- 🟩 0.26.1 on main (Owner, Q2): #71 and #72 are merged, so main has #68's and #69's code and is
  at 0.26.0. `origin/main` is merged into this round's branch (no rebase) and the PR is against
  main: package.json, package-lock.json, plugin.json, marketplace.json, the bundle.

### D5. Every stop is the server's own; a lock a killed git left is repaired

What building the first D5 found (kept here as the reason for this one):

- 🟧 The first D5 started git detached on Windows, so that a server ended there would not end its
  git in the middle of a write. Built and tested, it left git processes behind that never ran: on
  Windows, libuv creates a detached child suspended and resumes it a moment later, and a parent
  killed in between leaves the child suspended for good, holding its working folder (the clone).
  Measured: a node parent killed while it starts `git --version` every millisecond left 27
  suspended git processes in 40 kills when detached, none when not. In the full test runs, such a
  git held a sandbox's folder, and the sandbox script's `remove` failed in 3 of 4 runs. Detached
  git is therefore dropped; the cause it was meant for, a stop that ends the server at once, is
  removed instead.

The design, in layers:

- 🟧 **D5a. A stop is a request to the server, on every OS.**
  - The server makes a random stop token (32 bytes, hex) when it starts and writes it into its
    `daemon.json` (`stopToken`, beside port, pid, url and version; older readers parse the file as
    plain JSON and ignore the field). Every file the claim writes (the `.tmp`, the exclusive open,
    the copy put back) gets mode `0o600`, so on Linux and macOS no other user reads the token, even
    where homes are `0755`; Windows profile folders are private already. `/health` never returns
    the token and nothing logs it.
  - `POST /stop` with `{ "token": ... }` (a body of at most 1 KiB) runs the one stop the server
    already has for SIGTERM, SIGINT and a lost claim (`stopServer` in `daemon/main.ts`), after
    answering 202. A missing, wrong or wrong-length token (lengths compared first, then
    `crypto.timingSafeEqual`) gets 403; another method gets 405; neither changes anything. The
    token keeps a web page or another user's process from stopping the server; no route needed
    one before, as none stopped it.
  - The stop is made whole first. Today `stopServer` closes the HTTP server, awaits `app.idle()`,
    removes `daemon.json` and exits, but the 5-minute repository sync's timer
    (`syncRepositoriesEvery`, whose clear function `main.ts` drops) keeps firing: a tick during
    `idle()` makes the stop longer, and a tick after it starts a fetch that `process.exit` cuts
    off, the kill inside a write this round removes. The app gets a stopping state (`app.stop()`):
    from then on `runInBackground` starts nothing new (a task asked for is dropped, said in the
    log), so `idle()` is the last work. `stopServer`'s order: (1) clear the sync timer; (2)
    `server.close()`, which lets requests in flight (a tool call, a hook) finish and schedule
    their work, a publish say; (3) `app.stop()`; (4) `app.idle()`; (5) remove `daemon.json` and
    exit 0. SIGTERM and SIGINT keep running the same stop.
- 🟧 **D5b. `stopProjectServer` asks first, and signals only an older build.**
  - With a `stopToken` in `daemon.json` it posts the stop (a 2 s request). Without one (a server of
    0.26.0 or before, replaced when its project's pin moves past it) it signals the process as
    today, which on Windows still ends it at once.
  - Only a network error or a timeout of the post (the server stopped answering meanwhile, or is
    too busy to answer in 2 s) counts as a stop under way, waited for as in D2, up to the bound:
    that wait is intended, as a busy server is one finishing work. A 403 or any other answer is
    not: the stop fails with the server's answer, and `daemon.json` stays.
  - A post that timed out may not have reached the server (an event loop busy under load). So
    while the stopper waits, a server that still answers `/health` is asked again, at most once
    per poll, with the same token: a second request is harmless, as the stop runs once.
  - The wait for its exit is D2's, unchanged. `waitForSilent` (D2b) now applies on Windows too when
    `daemon.json` has a `stopToken`: such a server, silent and still running, is one finishing its
    work.
- 🟧 **D5c. git is never detached.** The one spawn helper stays, without `detached`: every git
  command and #68's `cat-file --batch` reader start through it as attached children. The runner's
  details stay as built: output collected with the 64 MiB limit, stdin with its `error` handler,
  the spawn's `error` event, the timeout, settling on `close`, or at `exit` for a command the
  runner ended (a helper it started may hold its output open long after). The runner sets
  `LC_ALL=C` and `LANGUAGE=C` for git, so its messages are the English ones D5d and the fetch
  retry read, and turns git's automatic housekeeping off (`gc.auto=0`, `maintenance.auto=false`,
  through `GIT_CONFIG_*`): an automatic gc would run as a child git that names no clone on its
  command line, and it takes locks in the clone (`packed-refs.lock`, `commit-graph.lock`), which
  D5d's process check could not see. Drillmaster does the housekeeping itself instead, not
  through `gc` (whose own children, `pack-refs` among them, carry no token, and `gc.auto=0` would
  turn an explicit `gc --auto` off anyway). In the 5-minute repository sync, after its fetch and
  inside the project's repository chain (`inRepositoryChain`), so the server's own publishes and
  pin moves never overlap it, it reads `count-objects -v` and runs, as separate commands of the
  runner, each with the token and each bounded, what git's `gc` would:
  - more than 1000 loose objects (Drillmaster writes many: `hash-object -w`, `write-tree` and
    `commit-tree` at every publish): `pack-refs --all`, `repack -d -l`, then
    `prune --expire=2.weeks.ago`. The expiry is git's own default (`gc.pruneExpire`): a publish
    writes its blobs, trees and commit before the `update-ref` that makes them reachable, in this
    server or in another process using the clone (the CLI's `pushPin`, the shim), and a prune
    without it would delete them in between;
  - more than 50 packs (git's `gc.autoPackLimit`; `repack -d` adds one at each run): `repack -d
    -l -A --unpack-unreachable=2.weeks.ago`, as `gc` consolidates, so packed objects not reachable
    yet are turned loose rather than dropped, and `prune --expire` takes them only once old.
  A bare clone keeps no reflogs, so there is no `reflog expire` to run. The helper `repack` starts
  (`pack-objects`) takes no lock in the clone. Another process writing to the clone meanwhile (the
  CLI, the shim) may meet `pack-refs`' ref locks: D5d then keeps the lock, as a git with the token
  runs, and the command fails as for any lock in use (a fetch is tried once more).
- 🟧 **D5d. A lock left by an ended git is removed, once no git runs in the clone.**
  - What makes a lock left behind: git holds a lock file only for the moment of one update (a ref,
    the packed refs, the config) and removes it on success, failure or a signal it can handle. Only
    a git ended outright (TerminateProcess on Windows, SIGKILL, a crash, a power cut) leaves one.
    Only Drillmaster's processes use its clones, and (Owner, Q8) every one runs this build or a
    later one. So a lock in a clone where no git runs is one an ended git left.
  - How Drillmaster knows whether a git runs in the clone: every git command it starts names the
    clone on its command line as one token, `git --git-dir=<clone> ...` (the runner and #68's
    `cat-file --batch` reader alike), always, except `ensureClone`'s clone, which writes a new
    folder beside it and names that as its target. `--git-dir` is one token to find, and skips
    git's search for a bare repository (which a `safe.bareRepository=explicit` setting refuses).
    Before the clone exists, a read (`tip()` with `allowFailure`, say) still fails, now with git's
    "not a git repository" instead of today's; the results are the same. No git may take a lock in
    the clone without that token: with automatic housekeeping off (D5c), the helpers git still
    starts (`index-pack`, `pack-objects`, `remote-https`, and `upload-pack` in a local remote's
    folder) take no lock in the clone.
  - The list: when a command meets a lock, the runner lists the running processes once
    (`Get-CimInstance Win32_Process` on Windows, `/proc/*/cmdline` on Linux, `ps -axww -o
    pid=,command=` on macOS) and looks for a git holding the token. Matching: on Linux the arguments
    are parsed (`cmdline` is NUL-separated) and compared exactly; elsewhere the token is matched as
    a whole, bounded by a space, a quote or the line's end (Node and Git for Windows' `cmd\git.exe`
    wrapper quote a path with a space, and both processes are listed), without regard to case and
    slashes on Windows. The runner writes the token with exactly the real path the match uses. A
    path that merely begins with the clone's (`ensureClone`'s `<clone>.<pid>-...`) is not a match by
    the whole-token rule; where in doubt the lock is kept, never removed. Nothing is written to disk
    for this, and the list is read only on that rare failure, in under a second. Owner's reason for
    this over an age rule: a clone a crash left locked works again at the next command, not minutes
    later, and nothing is written all the time.
  - What triggers it: only git's "Unable to create '<path>.lock': File exists", with its path. Any
    other failure, "cannot lock ref 'X': is at A but expected B" included (a lost race, not a lock
    file), never removes anything; a fetch failing on that is tried once more after 500 ms, as
    built, and so is a fetch meeting a lock while a git runs in the clone.
  - Which lock: only one inside the clone. Both paths are compared after `fs.realpathSync.native`
    (git prints forward slashes; a temp folder or home can be an 8.3 short name, as GitHub's
    `C:\Users\RUNNER~1`; the case can differ). A lock in a local remote, as tests and sandboxes
    use, is never removed.
  - The order, safe against a git that starts meanwhile and against another process removing the
    same lock:
    1. the lock's identity is read (inode, size and `mtimeNs` as bigints, as `sameFile` in
       `claim.ts`);
    2. the processes are listed; if a git runs in the clone, or the list cannot be read (no
       PowerShell, `ps` failing), nothing is removed and the command fails as below;
    3. the lock is renamed to `drillmaster-locks/<pid>-<random>` in the clone's own folder (never
       under `refs/`, where any file not named `*.lock` is a ref to git; on the same volume, so the
       rename works; never read by git);
    4. the renamed file's identity is compared with step 1's. The same file: it is removed (a git
       that started after step 2 has not taken this lock: it would have made a new file). Another
       file (a git took a new lock between steps 1 and 3): it is put back with `link`, which fails
       with EEXIST if a lock exists there again; where hard links don't work (EPERM, ENOTSUP: FAT,
       some network or synced homes) as a copy with an exclusive create (`wx`), where EEXIST still
       means another lock is there; the renamed file is removed only after that; then the command
       fails as below. The claim's `removeIfStill` and `putBack` handle the same race for
       `daemon.json`.
  - A lock Windows refuses to rename (EACCES, EPERM or EBUSY: git for Windows opens its files
    without delete sharing, so a git holding it, or a scanner reading it, makes the rename fail)
    is in use: nothing is removed, and the command fails at once, without a loop.
  - A remover whose renamed copy is gone at step 4 (another process's clearing took it) counts it as
    removed. Copies a remover ended between steps 3 and 4 left in `drillmaster-locks/` are harmless
    to git; each removal clears the ones there once no git runs in the clone (step 2).
  - Then the command is tried again, once. That is safe for every command the adapter runs: a fetch
    is idempotent (`--prune` updates refs one by one, so some may have moved before the failing
    one); a push may have updated the remote before its remote-tracking ref's lock failed, and
    pushing again is a no-op there; `update-ref` with an old value is a compare-and-swap, so a
    second attempt fails cleanly if the first got through; `update-ref -d`, `commit-tree`,
    `hash-object -w`, `mktree` and the reads take no ref lock or are atomic; index locks are in
    temporary index files under `os.tmpdir()` with random names, outside the clone.
  - A lock kept: the command fails as today, with git's message, and:
    - when a git runs in the clone: a word that the lock is removed at the next command once that
      git has ended;
    - when the list could not be read (PowerShell or CIM blocked by policy, `ps` missing): the
      lock's path, and that Owner may delete it when no Drillmaster runs for this project, as it
      would otherwise stay.
  - What is left, and accepted as the claim accepts its own: two removers and two gits
    interleaving within a fraction of a millisecond right after a crash.
  - #68's `cat-file --batch` reader takes no locks; it carries the token so the list sees it.
- 🟧 **D5e. A pin moves only from a fresh view.** `movePin` (`app.ts`) and `upgradeProject` read
  "from" after `checkPin`, whose fetch must work, not before it with `readPin`, which falls back
  to the pin as last fetched when its fetch fails. Other reads of the pin (session start, the
  hold on publishes, the start of a server) keep that fallback: offline, a last known pin is the
  right answer there.
- 🟧 **D5f. The sandbox script stops a sandbox's server the same way**
  (`server/scripts/sandbox.mjs`, `stop` and `remove`): through the build's own
  `stopProjectServer` (`server/bundle/projectServer.js`), bounded at 30 s, instead of signalling the
  process itself. Its own wait for the `.stale` file goes, as the server now removes `daemon.json`
  before it exits on every OS.
- 🟧 **D5g. The server and the viewer's browser start in a neutral folder.** The same libuv window
  applies to the two detached processes Drillmaster starts: the project's server
  (`projectServer.ts`) and the browser opener (`viewer.ts`). One left suspended holds its working
  folder, which today is inherited: the project's work folder. Both now start with `cwd` set to
  `os.tmpdir()`, not the Drillmaster home, which in a sandbox is inside the folder `remove`
  deletes. The server's env gets `DRILLMASTER_HOME` as an absolute path, as `drillmasterHome`
  resolves a relative one against the working folder. A loader named by a bare specifier would no
  longer resolve from there (Node resolves `--import tsx` from the working folder): run from
  sources, `serverCommandFor` passes `process.execArgv` on, which holds `--import tsx`, and the
  tests' `fromSources` passes it too. So both resolve such a value to its absolute file URL before
  the spawn (`import.meta.resolve`, for the value after `--import` or `--loader`, and for
  `--import=...`); a relative path among them (`./x.mjs`, and the values of `--require`, `-r`,
  `--env-file`) is resolved against the old working folder with `pathToFileURL(path.resolve(...))`
  instead, as `import.meta.resolve` would take it from `projectServer.ts`'s own place. The bundle's
  `execArgv` is empty and is unaffected. The real-server tests and
  the shim tests, run from sources on both OSes, prove it. That they can be left suspended stays (a
  hook or shim killed in that moment), now holding no folder of Owner's.
- 🟧 What still ends a server at once:
  - a crash, Task Manager, or Windows shutting down: D5d removes the lock such a kill may leave at
    the next command that meets it, instead of a clone broken until Owner removes the file by hand;
  - a session of an older plugin (0.26.0 or before) that replaces this build's server, for
    instance one whose pin it can serve: it signals, as before; D5d covers the same way;
  - `stopOwnServer` in `findOrStartProjectServer`, which ends a server this start launched that
    lost the race and has not claimed the project, so has not written to the clone.
- 🟧 Smaller things left as they are, and said:
  - the loose pass counts unreachable objects too, so for up to two weeks after much was left
    unreachable it may run at each sync and do little; harmless, as with git's own `gc`;
  - on Windows, a pack another process holds open (a `cat-file --batch` reader in the shim or the
    CLI) cannot be deleted by `repack -d`: git warns under the runner's pipes (it asks "Should I
    try again?" only on a terminal) and goes on, and the next consolidation removes the leftover;
  - the housekeeping is background work, so a graceful stop waits for it (up to four bounded
    commands): it can make `drillmaster upgrade`'s 60 s refuse once, which its refusal text covers;
  - each housekeeping command runs inside its 60 s; a repack longer than that would be ended each
    time and the sync would say so: unlikely for Drillmaster's small repositories;
  - a claim of an older build that puts back a copy of `daemon.json` writes it with the default
    mode, showing the token to other users on Linux and macOS until the next claim of this build.
- 🟧 A consequence on Windows, as on Linux and macOS already: a session that replaces an older
  build's server waits up to 10 s for it (D2), then starts the new one, which takes `daemon.json`
  over after the claim's 5 s. If the old server still finishes its work then (judging measures),
  both write to the clone for that time. That was already so off Windows; D5d and the fetch retry
  cover the locks two git commands in one clone can meet.

### D6. The session-start pin notice is never dropped without a word

Reported by the Dispatcher from #68's CI, and failing on main's own Windows CI too (run 49926689275
at bc24694): `test/hooks/session-notice.test.ts`, "tells Owner and Agent a pin behind this version
holds writes, and how to move it", gets no `systemMessage`.

- 🟩 Cause, in the code: `pinNoticeOf` (`app.ts`) reads the pin afresh at each session start, a
  fetch, in the project's repository chain (so after any publish already running), and waits
  `PIN_READ_AT_SESSION_START_MS`, 1.5 s, for it. A fetch takes 200 to 400 ms on this machine and
  0.9 s on average under load (measured above), plus the wait in the chain; past 1.5 s the notice
  is not given. Its comment says it is "told at the next session", but `pinNoticeOf` clears the
  known pin (`pinByProject.delete`) before every read, so a project whose reads are always slow is
  never told. It is the product's fault, not only the test's: on a slow machine Owner is not told
  that writes are held.
- 🟩 The limits around it: Claude Code gives the SessionStart hook 60 s (`hooks/hooks.json`), but
  `scripts/hook.mjs` gives its request to the server 4 s (`POST_TIMEOUT_MS`, the `AbortSignal` of
  `postHookEvent`), for every hook. The server's SessionStart answer does more after the pin read
  (the log's events, a retried load, store notes, the project lock). A request past 4 s is
  aborted and the hook retries through `findOrStartProjectServer`: Owner then gets nothing at all,
  no brief and no notice. So the server's wait must stay well inside the hook's request limit.
- 🟩 Fix (Q5):
  - `scripts/hook.mjs` gives the SessionStart request 10 s (`SESSION_START_POST_TIMEOUT_MS`); every
    other hook keeps 4 s, as they must stay fast. A session start already waits up to 15 s when it
    starts a server, so this is within what a start may take, and far inside the hook's 60 s.
  - The server waits up to 5 s for the read (`PIN_READ_AT_SESSION_START_MS`), leaving 5 s for the
    rest of its answer. A normal read answers in well under a second, so a normal start is not
    slower.
  - A read still not done then is not forgotten. The server keeps, per project, the session ids
    whose start missed the notice (the hook's payload has `session_id`). When the read has finished
    and the pin holds writes, the first `UserPromptSubmit` of each of those sessions gives the
    notice, once (`systemMessage` for Owner, `additionalContext` for Agent, with `hookEventName:
    'UserPromptSubmit'`), and removes that session from the list. Other sessions' prompts give
    nothing. `scripts/hook.mjs` already writes the server's output for every hook event, unchanged
    when it adds no notice of its own, so it needs no change for this.
  - The list is emptied whenever a read finishes with a pin that no longer holds writes, and holds
    at most the 50 latest sessions, so sessions that never send a message do not pile up.
  - The known pin is cleared only when a new read has finished, so a read that times out leaves the
    last known pin, and a later session start gives the notice from it at once.
- 🟩 The test keeps its check at session start (5 s covers a slow CI runner's fetch), and new ones
  check the late path and the limits (T8).

### Not in this round

- 🟥 Making `movePin` cheaper (Q3): `readPin`, `checkPin` and `pushPin` fetch three times before the
  push, and a pin move from before layout 2 pushes the layout move separately. Fewer git processes
  would help users on Windows too, but #68 changes `movePin` and the publisher now.
- 🟥 Proving a silent pid is a stopping server: the server could write a `daemon.json.<pid>.stopping`
  marker before `app.idle()`, and `waitForSilent` would wait only while it exists, so a pid another
  program took over never blocks an upgrade. More than this round needs while the refusal says what
  to do; a follow-up if Owner wants it.
- 🟧 `readPin` reading an old pin when its fetch fails, at session start and for the hold on
  publishes: offline that is meant. With D5a and D5d a failing fetch there is rare and short; D5e
  takes it out of every pin move.
- 🟥 A stop during a server's claim on Linux and macOS: the SIGTERM handler is set only once the
  claim is won, so a stop just before kills the server outright and leaves its `.tmp` (later claims
  remove it once it is a minute old). Setting the handler first is a follow-up if Owner wants it.

## Owner's answers (2026-12-18)

- 🟧 After building, D5 as first approved was found to leave suspended git processes behind on
  Windows (see D5). Owner asked for a robust and reliable fix instead of a quick one: the revised
  D5 above, put to Owner for approval with Q7 and Q8 below (both answered; D5d rests on Q8's).

- 🟩 Owner approved the plan with its recommendations for Q1, Q3, Q4 and Q5, and these changes:
  - Q2: #71 and #72 are merged and main is at 0.26.0, so the round merges `origin/main` and is
    built as 0.26.1, with its PR against main.
  - Q6: Owner named no repository, so the window check over https and ssh is Owner's, by hand,
    from the test guide; an automated check follows if Owner names one.
  - The viewer: Gemini is reworking the viewer UI and lands first, so this round stays out of
    `server/viewer`. If the version collides when that lands, the Dispatcher lines them up.

## Open questions for Owner (answered above)

- 🟥 **Q1. How long may `drillmaster upgrade` wait for the server to finish its work?**
  Recommended: 60 s, then it moves nothing and asks you to run it again, and every run before the
  server has exited refuses the same way. It never kills the server, since killing it would leave
  its git and reviewer processes writing. A server judging measures can take up to 15 minutes (5
  items one after another, up to 3 minutes each); that is rare, as it judges only after a delivery.
  Other options: wait longer (up to 15 minutes, telling you it waits); or kill the server's whole
  process group past the bound (Linux and macOS; on Windows a stop already ends the server at once,
  children aside), which cuts off the judging, to be redone later.
- 🟥 **Q2. Where does this round land?** #68 is PR #71 (0.25.0) and #69 is PR #72 (0.26.0), stacked
  on it as stack #73. D5 must cover #68's second way of running git (its `cat-file --batch`
  spawn), so the round needs #68's code; on main alone it would miss it and conflict.
  Recommended (the Dispatcher's recommendation too): on top of #72, as 0.26.1, its base #69's
  branch (`claude/issue-69-tokens-606c18`), which has #68's spawn; nothing below moves. Otherwise:
  between #71 and #72 as 0.25.1, which needs #72 merged up and the stack linked again.
- 🟥 **Q3. Make the pin move itself cheaper now, or after #68?** The shim test times out because one
  pin move runs about 90 git processes; D1 gives it the time every publishing test gets. Cutting
  the three fetches before the push to one, and pushing the layout with the pin, would save about a
  quarter of them. Recommended: a follow-up issue once #68 is merged, as #68 rewrites `movePin` and
  the publisher now and the two would conflict.

- 🟥 **Q4. Git detached now, and lock repair later?** Recommended: D5 (git runs detached) in this
  round, as it removes the cause; and as a follow-up, a fetch that finds a lock older than any git
  command may run (`GIT_TIMEOUT_MS`) removes it and tries once more, for a clone a crash or a power
  cut left locked. Otherwise: both now; or the lock repair only (it would not have helped here: the
  lock is a moment old when the next fetch fails).
  🟧 Superseded by the revised D5: detached git is dropped; the stop that ended the server at once,
  which left the lock a moment old, becomes the server's own stop (D5a, D5b), and the lock repair
  for what a crash still leaves comes in this round (D5d).
- 🟥 **Q5. The session-start pin notice: product or test?** Recommended: the product (D6). Session
  start's request to the server gets 10 s instead of 4 s, the server waits up to 5 s for the pin
  instead of 1.5 s, and a notice still missing then comes with that session's next message, once.
  Otherwise: keep the 4 s request and wait 2.5 s, with the late path for the rest (a slow CI runner
  may then still miss it at session start, so the test would accept either moment); or only the
  test (its limit raised in tests), which leaves Owner untold on a slow machine.

- 🟥 **Q6. A remote for the Windows window check?** D5 must be checked against an https and an ssh
  remote, as real projects use, not only the tests' local ones. Recommended: a throwaway GitHub
  repository you name (or create) for it, fetched and pushed over https and ssh from a sandbox
  server; nothing of a real project is touched. Otherwise: https only, with a public repository
  read-only (fetch, no push).

### Questions on the revised D5

- 🟧 **Q7. How a stop reaches the server.** Recommended: `POST /stop` with the token from
  `daemon.json` (D5a): it answers at once that the stop is under way, so the stopper knows the
  server took it. Otherwise: a file the server watches (`daemon.json.<pid>.stop`), needing no
  route, but slower and with nothing that says the server saw it.
- 🟩 **Q7 answered:** `POST /stop` with the token (D5a).
- 🟩 **Q8 answered:** not by age. Owner: "isn't there a smarter way, like a discovery process that
  can ask if it's running", and "assume everything is going to be updated and everything is
  running latest". So a lock is left behind when no git runs in the clone (D5d), found from the
  process list, as every git Drillmaster starts names the clone with `--git-dir`.
- 🟧 **Q8. When a lock counts as left behind.** (Superseded by the answer above.) Recommended then:
  older than 2 minutes, twice the 60 s any git command of Drillmaster may run. Shorter risks
  removing a lock a slow git still holds; longer keeps a clone failing longer after a crash.

## Build order

0. 🟩 Merge `origin/main` (0.26.0, with #71 and #72) into this round's branch; the PR is against
   main.
1. 🟩 Tests first (see Tests), and watch them fail where they can: T1, T3 and T4 fail on Linux before
   D2, and T2 fails typecheck everywhere and at runtime on Linux (CI shows the Linux run of a first
   commit with the tests alone); on Windows they passed before and after, as a stop there ended
   the process at once. 🟧 With the revised D5 they go through the stop route and fail on Windows
   too before it.
2. 🟩 D2 in `server/src/projectServer.ts`.
3. 🟩 D3 in `server/test/unit/project-server.test.ts`.
4. 🟩 D1 in `server/test/mcp/shim.test.ts` and `server/test/repositoryTimeout.ts`.
4b. 🟩 The first D5 in `server/src/adapters/gitRepository.ts` (built, tested, found wrong: see D5).
4d. 🟧 D5 as revised, tests first: T9 and D5a (`daemon/main.ts`, `daemon/http.ts`,
    `projectLocator.ts`); T1 to T4b and D5b (`projectServer.ts`); T10 and D5c, T7 and D5d
    (`gitRepository.ts`); T11 and D5e (`app.ts`, `projectServer.ts`); T12 and D5f
    (`scripts/sandbox.mjs`); T6. Then the bundle again.
4c. 🟩 D6 in `server/src/app.ts` and `scripts/hook.mjs` (T8 first).
5. 🟥 D4, `npm run typecheck`, `npm test`, `npm run bundle`; this plan's row in
   `docs/plans/README.md` follows the status.
6. 🟧 Verification, then the PR against main, with a test guide and a sandbox.

## Tests

Stand-ins are `node -e` scripts like `standInServer`'s, answering `/health` as the project's server.
Each sets its SIGTERM handler before it prints its port (`standInServer` resolves on that line),
and keeps itself alive with a `setInterval`, so it exits only when it chooses to.

- 🟧 With D5 the graceful stand-ins also write a `stopToken` into `daemon.json` and answer
  `POST /stop` with that token as they answer SIGTERM, so T1 to T4 run the same on Windows: their
  `WINDOWS` branches and T2's skip there go, and each asserts the stop came as a request (a
  "stop requested" line in the marker), not a signal.

- 🟩 **T1** (`project-server.test.ts`, "a stop waits until the server has exited, after it finished
  its work"): on SIGTERM the stand-in closes its HTTP server, waits 1.5 s, writes a marker file and
  exits with code 0. `stopProjectServer` returns `{ stopped: true, exited: true }` and the process
  is gone. Where SIGTERM runs handlers (not Windows) the marker is there and the stand-in's `exit`
  event says code 0, no signal. Fails today on Linux: the stop returns once `/health` fails.
- 🟩 **T2** ("drillmaster upgrade moves no pin while the server has not exited, and neither does a
  second run"; Linux and macOS only, as a stop on Windows ends the process): on SIGTERM the
  stand-in closes its HTTP server and runs on. `upgradeProject(work, env, { exitWithinMs: 1_000 })`
  throws "still finishing its work"; the pin on main is unchanged; `daemon.json` still names the
  stand-in, which still runs. A second `upgradeProject` the same way (the stand-in silent now)
  refuses too. The test ends it with `SIGKILL`, awaits its `exit`, then calls
  `stopProjectServer(key, env)`, which returns `{ stopped: false, exited: true }` and removes the
  `daemon.json` naming that dead pid (asserted gone).
- 🟩 **T3** ("a second stop of a server already stopping waits for it too"): the stand-in of T1,
  whose SIGTERM handler appends a line to the marker per SIGTERM and acts on the first only. The
  first `stopProjectServer(key, env, pid)` is started, and the second only once `/health` has
  failed, so it finds the server silent, as the hook and the MCP server can, while `daemon.json`
  still names it (the stand-in's 1.5 s). Both return `exited: true` and the first `stopped: true`.
  Off Windows, the second's `stopped: true` shows it found the stop under way, and the marker holds
  one SIGTERM line and the done line. On Windows the first stop ends the process at once, so the
  second may find nothing to stop. Fails today on Linux: the second stop finds nothing answering and
  returns at once.
- 🟩 **T4** ("drillmaster upgrade pushes the pin only once the old server exited"): the existing
  upgrade test's stand-in, made graceful like T1's but waiting 5 s, reads the pin on main
  (`git show`) and writes it into its marker just before it exits. Where SIGTERM runs handlers, the
  marker holds the old pin. The 5 s is well past a pin push on CI (under a second there), so the
  test fails today on Linux.
- 🟧 **T4b** ("stops a server of an older build, which has no stop token, with a signal, as
  before"): a stand-in without `stopToken` in its `daemon.json` that exits on SIGTERM;
  `stopProjectServer` signals it, never posts, and returns `{ stopped: true, exited: true }`.
- 🟩 **T5**: `stopRealServer` as in D3 is used by every real-server test, so each of them checks
  that a graceful stop leaves nothing beside `daemon.json`.
- 🟩 Changed to the new result: "stops no process that does not answer as the project's server"
  (`{ stopped: false }`, and the unrelated process is neither signalled nor waited for: it passes no
  `waitForSilent`) and "stops the same server twice at once" (each result is `exited: true`).
- 🟧 **T6** (`git-repository.test.ts` with a real server, "a stop lets the server's git command
  finish its write"): replaces the first D5's "outlives a killed server". A real server of this
  build serves a project whose clone's `origin` is a slow `ext::` remote (a node script that writes
  "started", waits 2 s, then serves with `git upload-pack`; `protocol.ext.allow` through
  `GIT_CONFIG_*`, git 2.31 or later; node's path written with `% ` for each space, as git splits
  an `ext::` command at spaces). The fetch is started by a SessionStart hook sent to the server
  (its import from the repository), and once "started" exists `stopProjectServer` is called. It
  returns `exited: true` only after the fetch: `refs/remotes/origin/main` is in the clone, no
  `.lock` there, nothing beside `daemon.json`. Fails on Windows against main's code (the stop ends
  the server and its attached git; the ref is missing); this branch's first D5 may pass it, which
  is why T10 exists.
- 🟧 **T7** (`git-repository.test.ts`, the runner): as built (git's message in a `GitError`,
  `allowFailure`, stdin, a command that exits before reading a large input, git missing from PATH,
  the timeout ending a command whose helper holds its output open, a fetch retried once after a
  young lock through the `beforeFetchRetry` seam, a lock held for good failing after one retry).
  And for D5d:
  - a lock in the clone while no git runs there is removed, and the fetch succeeds at its first
    retry; the test also checks a push and an `update-ref` the same way;
  - a lock while a git runs in the clone (the test holds `git --git-dir=<clone> cat-file --batch`
    open, waiting on its input) is kept, and a non-fetch command fails with git's message;
  - a lock kept when the process list cannot be read (through a seam that makes it fail);
  - every git the runner starts has `--git-dir=<clone>` (through the env/args seam), the reader
    included, and `git config --get gc.auto` under the runner's env answers 0;
  - the list's matching: a command line with the clone's path quoted (a space in it), another case
    and slashes on Windows, and `<clone>.<pid>-x` (no match), through a seam fed made-up lines;
  - a left lock in the *remote* (a local bare repository) is never removed: the push fails.
- 🟧 **T9** (`daemon` tests, "a stop request"): a real server: `POST /stop` without a token, with
  a wrong one of the right length, with one of another length, with a body over 1 KiB, and
  `GET /stop` get 403, 413 or 405, and the server still answers after each; with the token from
  `daemon.json` it answers 202, then exits with code 0 once its background work is done, and its
  `daemon.json` is gone. Its `daemon.json` holds a 64-hex-digit `stopToken`, has mode `0o600` off
  Windows, and `/health` does not show the token.
- 🟧 **T10** (`git-repository.test.ts`, Windows only: on Linux the children of a killed parent are
  given to pid 1, so their parent says nothing): "no git is left behind by a process killed while
  it starts one": a node process starting git commands through the runner, as fast as it can,
  killed 20 times at random moments; each such process reports the pids it started on its stdout,
  and 3 s after the last kill none of those pids runs (`Get-CimInstance Win32_Process`). Fails
  with the first D5 (27 of 40 in the measurement above).
- 🟧 **T11** ("moves a pin from the pin a fetch that worked shows"): the publisher's clone holds an
  old pin as last fetched and the remote's pin is newer; a fetch that fails once (the
  `beforeFetchRetry` seam, a lock held for good) makes `movePin` refuse with git's message, not
  answer "already pinned" from the old view. The same for `upgradeProject`.
- 🟧 **T13** (`shim.test.ts` or `project-server.test.ts`, "a clone a killed server left locked works
  again"): a real server serving a project is killed outright (`process.kill`, with `SIGKILL` off
  Windows, as SIGTERM is this build's graceful stop); the test waits until no git with its clone's
  token runs (off Windows the killed server's git children run on as orphans), then puts a lock at
  `refs/remotes/origin/main.lock` in its clone, and a pin move through the shim, right after, works
  and says where the pin moved from.
- 🟧 **T14** (`git-repository.test.ts`, "two processes removing the same left lock"): through seams,
  as `claim.test.ts` interleaves claims: B reads the lock's identity and finds no git running, A
  removes the lock and puts a fresh one there (a git's new lock), then B renames, compares, finds
  another file, puts it back with `link` and fails. The fresh lock is still there, unchanged, and
  nothing is lost. Through the whole removal, `for-each-ref` in the clone lists exactly the refs it
  listed before (nothing appears under `refs/`).
- 🟧 **T17** (`git-repository.test.ts`, "the sync's housekeeping packs a clone"), with low
  thresholds through a seam: a clone with more loose objects than the threshold, after the
  housekeeping, holds no reachable object loose (`count-objects -v` and `rev-list --objects --all`
  against the loose ones); an unreachable object written with `hash-object -w` just before is still
  there (the expiry); its refs are packed and every ref still resolves; with more packs than the
  pack threshold they become one, and an unreachable object that was in a pack (a commit packed,
  then its ref deleted) is turned loose by that, not dropped; every
  command it ran had the token (the args seam); below both thresholds it runs nothing. In the
  server, the housekeeping runs in the repository chain: a publish held in the chain (a seam)
  makes it wait.
- 🟧 **T15** (`daemon` tests, "a stop during a sync tick starts nothing new"): a server with a short
  sync interval (test-only), stopped while a sync's fetch runs: the fetch finishes, no new one
  starts after the stop began (the runner's start count, through a seam), and the process exits 0.
- 🟧 **T16** (Linux and macOS only, "SIGTERM still stops a real server gracefully"): a real server
  of this build gets SIGTERM (as Ctrl-C or a shutdown send) while a slow publish runs; the publish
  finishes, `daemon.json` is removed, exit code 0. Keeps the signal path tested now that T1 to T4
  go through the route.
- 🟧 **T7 additions** for D5d: a left lock under an 8.3 short path of the clone (on Windows,
  `fsutil` or `GetShortPathName` via PowerShell; skipped where short names are off) is found inside
  the clone; a push whose remote-tracking ref lock was left succeeds on the retry; a lock message
  in another language is not produced, as the runner forces `LC_ALL=C` (asserted from the env git
  gets, through a seam); on Windows, a left lock the test holds open is kept (the rename is
  refused) and the command fails at once; with the list made unreadable (seam), the message names
  the lock's path.
- 🟧 **T12** (`sandbox-script.test.ts`): the existing "removes the sandbox, stopping its server
  first" now says what `remove` printed when it fails, and passes in 10 runs in a row of the file
  under the full suite's load; a new case starts a slow publish in the sandbox's server and checks
  that `stop` waits for it.
- 🟩 **T8** (`session-notice.test.ts` and `app` tests):
  - the late path: a server that knows no pin of the project yet (a fresh one), a pin behind this
    version, and the read held back past the wait (a test-only setting of the wait, short, with
    the read held in the repository chain behind work the test holds). Session start gives no
    notice; the next `UserPromptSubmit` of that session gives it, once; the one after gives none;
    another session's prompt gives none;
  - with the read in time, the session start gives it and the prompt does not;
  - the limits: a read held just under the server's wait still gives the whole session-start
    answer (brief and notice) within the hook's SessionStart request limit, through
    `scripts/hook.mjs`.
- 🟧 The shim test "starts the project's server when it isn't running" (`shim.test.ts:143`) ends the
  server with `process.kill` just before the upgrade tests: the kill that left the lock in the
  measured failure. It stops it with `stopProjectServer` instead (it needs only no server
  running). The kill outright becomes its own test, T13.
- 🟧 The shim test "lists the tools and says at once what to do when no server here can serve the
  pin" (`shim.test.ts:200`) also kills the server mid-file, "as Windows does", to leave a
  `daemon.json` naming a dead server, and then needs a fetch that sees the newer pin. It stops the
  server with `stopProjectServer` and writes its `daemon.json` back as it was, naming the now dead
  pid: the same case, without a kill inside a write.
- 🟧 The other outright kills are in `afterAll` teardowns, after every test of their file, and
  stay: `shim.test.ts:47`, `plugin.test.ts:70`, `marketplace-install.test.ts:61`, and the
  simulation's end (`test/sim/run.ts:305`).
- 🟩 Kept as it is: the viewer test's `stopProjectServer` call (`viewer-open.test.ts`), which
  ignores the result.

## Verification

- 🟧 For the revised D5 (all on this machine, Windows): 10 full `npm test` runs without load and
  10 under 16 busy loops, each counted with its failures (the shim upgrade tests' failures and
  times named apart, as the original report was about them), and the sandbox script's test file 10
  times in a row; after every run, no git process left whose parent is gone (the check of T10, over
  the whole machine's git processes started since the run began). The probe again, as "300 stops
  of a real server in the middle of a fetch: no lock left, every next fetch works", and a second
  probe of D5d: 300 kills of the server process outright (Task Manager's way) in the middle of a
  fetch, then the next fetch as soon as no git with the clone's token runs (at once on Windows,
  where the server's git dies with it; off Windows its orphaned git finishes first): it works
  every time, and no lock is left.

- 🟥 `npm run typecheck`, `npm test`, `npm run test:viewer` is not needed (the viewer does not
  change), `npm run bundle`.
- 🟥 Repeated full `npm test` runs, each counted with its failures: 5 with the machine otherwise as
  it is, and 5 under 16 busy loops (`node load.mjs 16`, a scratchpad script). Other build sessions
  run on this machine too; the plan's result says which ran at the time.
- 🟥 Before the fix, the same load: 3 full runs, the shim test failing in 1 (done, see "A second
  cause"); 14 later full runs under 16 busy loops all passed, so the failure needs more load than
  this machine's busy loops alone (the failing run had other sessions' tests running too). The
  proof of D5 is therefore T6 and the probe, run again on the new adapter (300 kills under load,
  no lock left), not the shim test's rate alone. 🟧 Superseded by the first Verification item:
  the revised D5's probes, and the shim test's failure rate counted again in the 20 runs.
- 🟥 The shim test's total time in each loaded run after the fix, to show its margin to 60 s (the
  MCP client's own request timeout is 60 s too).
- 🟧 Linux and macOS: CI on ubuntu-latest must show T1 to T4, T9 and T16 ran there (not skipped)
  and passed, not only a green result; windows-latest the same for T1 to T4, T6, T7, T9, T10 and
  T13 (T7's short-path case runs there, where homes are `RUNNER~1`). WSL here has no Node, and
  this round installs none.
- 🟥 A sandbox (`server/scripts/sandbox.mjs`, `--reviewer claude`) on this build, and a test guide:
  start it, run `/drillmaster:upgrade` from a pin behind, and see the server stop and the pin move.
  🟧 With git no longer detached, the console-window check of the first D5 (Q6) is not needed;
  the test guide asks Owner instead to stop the sandbox's server while it imports, and to see it
  finish and go.
- 🟥 On the merged base: the shim test's move times and git process count again, and the lock
  probe again (now the two probes of the revised D5, above); D1's comment cites the
  numbers from that base, since #68 changes `movePin` and the publisher. T6 runs in every loaded
  full run.
