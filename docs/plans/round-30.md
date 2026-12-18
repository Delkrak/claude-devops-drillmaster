# Round 30: every stop is the server's own and waits for it to exit; a lock a killed git left is named; the pin notice is kept (follow-ups to PR #70)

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
- **Fewer locks left in the clone, and a lock that is left is named.** A git ended inside its
  write leaves a lock file in the clone, and every later fetch there fails. Stops are graceful
  now, and the pin reads that Claude Code's hooks and the MCP shim make at a session's start take
  no lock any more (D5h), as Claude Code may end those processes at any moment. What is still
  left (a crash, Task Manager, a shutdown, a git command the runner ends at its 60 s) is named:
  `/drillmaster:upgrade` and `drillmaster upgrade` name the file and say it can be deleted while
  no Drillmaster runs for the project (D5d). Removing it automatically is left for its own
  issue.
- **Moving a pin never works from an old view of it**: `/drillmaster:upgrade` and `drillmaster
  upgrade` decide and say where the pin moved from only after a fetch that worked; when the fetch
  fails they say so, instead of "already pinned" from an old view.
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

- 🟩 `stopProjectServer` sends the stop (D5b: a request to a server of this build or later; a signal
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

### D5. Every stop is the server's own; a lock a killed git left is named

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

- 🟩 **D5a. A stop is a request to the server, on every OS.**
  - The server makes a random stop token (32 bytes, hex) before it listens and writes it into its
    `daemon.json` (`stopToken`, beside port, pid, url and version; older readers parse the file as
    plain JSON and ignore the field). Every file the claim writes (the `.tmp`, the exclusive open,
    the copy put back) gets mode `0o600`, so on Linux and macOS no other user reads the token, even
    where homes are `0755`; Windows profile folders are private already. `/health` never returns
    the token and nothing logs it.
  - `POST /stop` with `{ "token": ... }` (a body of at most 1 KiB) runs the one stop the server
    already has for SIGTERM, SIGINT and a lost claim (`stopServer` in `daemon/main.ts`), after
    answering 202. A missing, wrong or wrong-length token (lengths compared first, then
    `crypto.timingSafeEqual`) gets 403; another method gets 405; a body over 1 KiB gets 413; none
    of them changes anything. The
    token keeps a web page or another user's process from stopping the server; no route needed
    one before, as none stopped it.
  - A stop that comes before the claim is won: the server listens, and answers `/health`, before
    its claim of `daemon.json` resolves (`main.ts`), while `stopServer` is set up only once it has
    won. The route exists from the start, so a valid stop then is answered 202 and kept: it runs
    as soon as the claim is won; a server that loses its claim stops anyway.
  - The stop is made whole first. Today `stopServer` closes the HTTP server, awaits `app.idle()`,
    removes `daemon.json` and exits, but the 5-minute repository sync's timer
    (`syncRepositoriesEvery`, whose clear function `main.ts` drops) keeps firing: a tick during
    `idle()` makes the stop longer, and a tick after it starts a fetch that `process.exit` cuts
    off, the kill inside a write this round removes. `stopServer`'s order: (1) clear the sync
    timer; (2) `server.close()`, which lets requests in flight (a tool call, a hook) finish and
    schedule their work, a publish say; (3) `app.idle()`, which loops until no background work is
    left, so work that running work schedules itself (an event appended while measures are judged,
    and its publish; the removal of pushed artifacts) still runs; (4) remove `daemon.json` and exit
    0. Once the timer is cleared and the HTTP server closed, nothing from outside can schedule more,
    so `idle()` ends. SIGTERM and SIGINT keep running the same stop.
- 🟩 **D5b. `stopProjectServer` asks first, and signals only an older build.**
  - The order is D2's: it reads `daemon.json`, and only when the server answers as this project's
    server (`answers`: its project and its pid) does it ask it to stop. With a `stopToken` in
    `daemon.json` it posts the stop (a 2 s request). Without one (a server of 0.26.0 or before,
    replaced when its project's pin moves past it) it signals the process as today, which on
    Windows still ends it at once. A silent server is never posted to: D2's rules for it stay (a
    pid another program took over is never signalled or waited for).
  - Only a network error or a timeout of the post (the server stopped answering meanwhile, or is
    too busy to answer in 2 s) counts as a stop under way, waited for as in D2, up to the bound:
    that wait is intended, as a busy server is one finishing work. A 403 or any other answer is
    not a stop: `stopProjectServer` returns `{ stopped: false, exited: false, refused: <the
    answer> }` and `daemon.json` stays. `upgradeProject` then refuses with that answer and moves
    nothing; `findOrStartProjectServer` goes on as for a server it could not stop (it starts the
    new one, whose claim waits as today), and the sandbox's `stop` says so and exits with code 1.
  - A post that timed out may not have reached the server (an event loop busy under load). So
    while the stopper waits, a server that still answers as this project's server (the same check
    as today's `answers`: its project and its pid, `claimPorts.ts`) is asked again, at most once
    per poll, with the same token: a second request is harmless, as the stop runs once.
  - The wait for its exit is D2's, unchanged. `waitForSilent` (D2b) now applies on Windows too when
    `daemon.json` has a `stopToken`: such a server, silent and still running, is one finishing its
    work. This holds for every D2 text that says "off Windows" of a stopping server's wait (D2,
    and T1 to T3, reworded below).
  - Once the old server has exited, `upgradeProject` reads `daemon.json` again before it pushes the
    pin: if it names another server that runs (a session's hook started one during the wait), it
    refuses with the same text as for a server not yet exited ("no Claude Code session open in
    this project") and moves nothing.
- 🟩 **D5c. git is never detached.** The one spawn helper stays, without `detached`: every git
  command and #68's `cat-file --batch` reader start through it as attached children. The runner's
  details stay as built: output collected with the 64 MiB limit, stdin with its `error` handler,
  the spawn's `error` event, the timeout, settling on `close`, or at `exit` for a command the
  runner ended (a helper it started may hold its output open long after). The runner adds
  `LC_ALL=C` and `LANGUAGE=C` to the env git gets (after the caller's env, which it otherwise
  leaves as it is, `GIT_CONFIG_*` included), so the messages the fetch retry and D5d read are the
  English ones. Git's own housekeeping stays on, but never detached: every command the runner
  starts carries `-c gc.autoDetach=false -c maintenance.autoDetach=false` on its command line.
  On Linux and macOS a fetch otherwise starts `gc` or `maintenance` in the background, which
  outlives the server's graceful stop and overlaps the pin push, the next server and a sandbox's
  removal; on Windows git cannot detach and already runs it in the fetch. So on every OS it runs
  inside the command that started it, within its 60 s, and a stop waits for it. The cost: an
  occasional longer fetch.
- 🟩 **D5d. A lock a killed git left is named.** When a git command fails with git's
  "Unable to create '<path>.lock': File exists" (that message only; the path is matched up to the
  last `.lock': File exists`, so a path with an apostrophe, a home like `O'Brien`, still matches;
  `REF_LOCKED` of the fetch retry is changed the same way), the runner's `GitError` adds
  the lock's path and: "If no Drillmaster server and no git runs for this project, this file is
  left from a git that was ended (a crash, Task Manager, a shutdown): delete it, and the next
  command works." Nothing is removed. The fetch retry once after 500 ms stays as built, for the
  moment two git commands of one clone meet. Any other failure, "cannot lock ref 'X': is at A but
  expected B" included, gets no such word. Removing a left lock automatically is not in this round
  (see "Not in this round").
  - Where Owner sees it: a pin move (`/drillmaster:upgrade`, `drillmaster upgrade`, D5e) and
    the shim's `drillmaster_upgrade`, which refuse with the error. Their wrapping of `checkPin`'s
    errors (`app.ts` `movePin`, `projectServer.ts` `upgradeProject`) adds "update the plugin" only
    to a `RepositoryConflict` (the pin's own rules); a `GitError` passes through with "Nothing
    moved." only. Publishes still go on from the clone as last fetched when their fetch fails, as
    today, and say nothing of the lock; a lock that stops a publish's push or commit is in the
    `GitError` the log shows.
- 🟩 **D5e. A pin moves only from a fresh view.** `movePin` (`app.ts`) and `upgradeProject` read
  "from" after `checkPin`, whose fetch must work, not before it with `readPin`, which falls back to
  the pin as last fetched when its fetch fails. The shim's `drillmaster_upgrade` (`upgradeInSession`
  in `upgrade.ts`) decides "already pinned" or "cannot serve" from `pinnedVersion`, which has the
  same fallback: it gets a strict read instead (`pinnedVersion(..., { strict: true })`: D5h's fetch
  with its fallback turned off, so a failed fetch throws), and its existing "could not read the pin
  ... Nothing moved." answer carries git's message, D5d's word included. Other reads of the pin
  (session start, the hold on publishes, the start of a server) keep that fallback: offline, a last
  known pin is the right answer there.
- 🟩 **D5f. The sandbox script stops a sandbox's server the same way**
  (`server/scripts/sandbox.mjs`, `stop` and `remove`): through the build's own
  `stopProjectServer` (`server/bundle/projectServer.js`), bounded at 30 s, instead of signalling the
  process itself. Its own wait for the `.stale` file goes, as the server now removes `daemon.json`
  before it exits on every OS. It calls `stopProjectServer(key, env, undefined, { exitWithinMs:
  30_000, waitForSilent: true })`, with `env` holding the sandbox's `DRILLMASTER_HOME`
  (`homeOf(dir)`) and the key found as `serverInfo` finds it today. A server still finishing its
  work after 30 s is not killed: the outcome's `exited: false` alone (whatever `stopped` says, as a
  second run finds the server silent) makes `stop` say so and exit with code 1, and `remove`
  refuse the same way and delete nothing, as a running server holds the folder; both can be run
  again. `remove`'s own "the server isn't running" shortcut goes: only `exited: true` lets it
  delete.
- 🟩 **D5g. The server and the viewer's browser start in a neutral folder.** The same libuv window
  applies to the two detached processes Drillmaster starts: the project's server
  (`projectServer.ts`) and the browser opener (`viewer.ts`). One left suspended holds its working
  folder, which today is inherited: the project's work folder. Both now start with `cwd` set to
  `os.tmpdir()`, not the Drillmaster home, which in a sandbox is inside the folder `remove`
  deletes. The server's env gets `DRILLMASTER_HOME` as an absolute path, as `drillmasterHome`
  resolves a relative one against the working folder. A loader named by a bare specifier would no
  longer resolve from there (Node resolves `--import tsx` from the working folder): run from
  sources, `serverCommandFor` passes `process.execArgv` on, which holds `--import tsx`, and the
  tests' `fromSources` passes it too. So both resolve such a value to its absolute file URL before
  the spawn, in one function used by the spawn in `findOrStartProjectServer` (so `serverCommandFor`
  and the tests' `fromSources` both go through it), with the old working folder as the base:
  the value of `--import` or `--loader` (and `--import=...`), a bare specifier or a relative path,
  becomes an absolute file URL, resolved as Node would from the old working folder (`createRequire`
  of that folder for a bare specifier, `pathToFileURL(path.resolve(...))` for a relative path); the
  value of `--require`/`-r` becomes a plain absolute path (`createRequire(oldCwd).resolve`), and of
  `--env-file` a plain absolute path (`path.resolve`). `NODE_OPTIONS` is out of scope: Drillmaster
  never sets it, and one set by Owner is passed on as it is. A unit test (T18) covers each form. The
  bundle's
  `execArgv` is empty and is unaffected. The real-server tests and
  the shim tests, run from sources on both OSes, prove it. That they can be left suspended stays (a
  hook or shim killed in that moment), now holding no folder of Owner's.
- 🟩 **D5h. The pin reads at a session's start take no lock.** The hook (`scripts/hook.mjs`) and
  the MCP shim (`mcp/shim.ts`) read the pin through `findOrStartProjectServer` and `pinnedVersion`
  (`readPin`), which today fetches into `refs/remotes/origin/main` and so takes that ref's lock,
  and `--prune` may take `packed-refs.lock`. Claude Code ends those processes at once (a session
  that exits, a hook cancelled or timed out), and on Windows their attached git ends with them,
  inside its write. `pinnedVersion` instead runs
  `git -c maintenance.auto=false -c gc.auto=0 fetch --quiet --no-prune --no-tags --refmap= origin
  refs/heads/main`:
  - no destination ref, so no ref lock; the empty `--refmap` stops git's opportunistic update of
    `refs/remotes/origin/main` should a fetch refspec ever be configured (a `clone --bare` has
    none today); `--no-tags` makes it explicit that no tag ref is written; nothing to prune;
  - no housekeeping: D5c's foreground housekeeping (`pack-refs` takes `packed-refs.lock`) runs
    only in the server's own fetches, never in a process Claude Code may end at once;
  - objects arrive as temporary files renamed into place: a fetch ended at once leaves garbage,
    not a lock.
  It reads main's commit from `FETCH_HEAD`, which every fetch in the clone overwrites without a
  lock (the server's glob fetch lists every branch there): only the line holding
  `\tbranch 'main' of ` counts, and its object must exist; with no such line, or a torn file, it
  falls back to `refs/remotes/origin/main` as last fetched, as today when offline. The pin is read
  from that commit. In the strict read (D5e), a fetch that worked but left no main line (another
  fetch overwrote `FETCH_HEAD` in between) is run once more and read again before it refuses. The
  server's own reads (`readPin` in the app) keep their fetch.
- 🟩 What can still end a git inside its write, so leave a lock, which D5d names:
  - a crash of the server, Task Manager, or Windows shutting down;
  - a git command the runner ends at its 60 s (or past the output limit): on Windows that is
    TerminateProcess, with no clean-up; on Linux and macOS git removes its locks on the runner's
    SIGTERM. A server fetch whose foreground housekeeping (D5c) runs long in a large clone is one
    such command; Drillmaster's clones are small (events and pins), so it is rare, and the next
    fetch's housekeeping starts over;
  - Ctrl-C or closing the window during `drillmaster upgrade`'s fetch or push, on Windows;
  - the CLI's or a hook's `ensureClone`, ended at once: it clones into a folder beside the clone and
    renames it, so it leaves that folder, not a lock.
- 🟩 What still ends a server at once:
  - `stopOwnServer` in `findOrStartProjectServer`, which ends a server this start launched that
    lost the race and has not claimed the project, so has not written to the clone.
    🟩 Found in verification: under load it can be inside its claim, with its `.tmp` written, which
    it then leaves beside `daemon.json` (a later claim removes it once a minute old). The start now
    waits up to 5 s for it to exit and removes that process's own claim files (`.tmp`, `.stale`,
    probes; never `daemon.json`, nothing while the pid runs): `removeOwnFilesOf` in `claim.ts`.
    Tests: a stand-in own server that writes its `.tmp` while another answers
    (`project-server.test.ts`), and the removal's limits in `daemon-claim.test.ts`.
- 🟩 Smaller things left as they are, and said:
  - a claim of an older build that puts back a copy of `daemon.json` writes it with the default
    mode, showing the token to other users on Linux and macOS until the next claim of this build;
- 🟩 A consequence on Windows, as on Linux and macOS already: a session that replaces an older
  build's server waits up to 10 s for it (D2), then starts the new one, which takes `daemon.json`
  over after the claim's 5 s. If the old server still finishes its work then (judging measures),
  both write to the clone for that time. That was already so off Windows; the fetch retry covers
  the brief locks two git commands in one clone can meet.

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

- 🟧 Removing a lock a killed git left, automatically (see Owner's answers): issue #76, designed
  on its own: it must be safe against live gits taking the same lock and against git's own
  housekeeping.
- 🟥 Making `movePin` cheaper (Q3): `readPin`, `checkPin` and `pushPin` fetch three times before the
  push, and a pin move from before layout 2 pushes the layout move separately. Fewer git processes
  would help users on Windows too, but #68 changes `movePin` and the publisher now.
- 🟥 Proving a silent pid is a stopping server: the server could write a `daemon.json.<pid>.stopping`
  marker before `app.idle()`, and `waitForSilent` would wait only while it exists, so a pid another
  program took over never blocks an upgrade. More than this round needs while the refusal says what
  to do; a follow-up if Owner wants it.
- 🟧 `readPin` reading an old pin when its fetch fails, at session start and for the hold on
  publishes: offline that is meant. With D5a a failing fetch there is rare; D5e takes it out of
  every pin move.
- 🟥 A stop during a server's claim on Linux and macOS: the SIGTERM handler is set only once the
  claim is won, so a stop just before kills the server outright and leaves its `.tmp` (later claims
  remove it once it is a minute old). Setting the handler first is a follow-up if Owner wants it.

## Owner's answers (2026-12-18)

- 🟧 After building, D5 as first approved was found to leave suspended git processes behind on
  Windows (see D5). Owner asked for a robust and reliable fix instead of a quick one: the revised
  D5 above, put to Owner for approval with Q7 and Q8 below (both answered).
- 🟧 Removing a left lock automatically is dropped from this round (Owner, after a fresh review).
  The review found the process check of the previous D5d unsafe: a remover could rename a live
  lock taken by another git during the seconds the process list takes, with no crash at all; and
  git's own `gc` starts child gits that no check of the command line sees, so a live
  `packed-refs.lock` could be removed and the refs corrupted. Every fix added more machinery, while
  D5a to D5c already remove the usual cause (a stop that ended the server inside a write). D5d now
  names the lock instead; automatic repair, if wanted, is its own issue.
- 🟧 A second fresh review then found that graceful stops were not the whole cause: Claude Code
  ends the hook and the shim at any moment, and their pin read's fetch could leave a lock. Asked
  again with the full list, Owner kept automatic repair out; D5h makes those reads take no lock,
  and the rest is named (D5d).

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
  which left the lock a moment old, becomes the server's own stop (D5a, D5b); what a crash still
  leaves is named (D5d), and its automatic repair is a separate issue.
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
  running latest". The process check that followed was dropped later (see Owner's answers): D5d
  now names the lock.
- 🟧 **Q8. When a lock counts as left behind.** (Superseded by the answer above.) Recommended then:
  older than 2 minutes, twice the 60 s any git command of Drillmaster may run. Shorter risks
  removing a lock a slow git still holds; longer keeps a clone failing longer after a crash.

## Build order

0. 🟩 Merge `origin/main` (0.26.0, with #71 and #72) into this round's branch; the PR is against
   main.
1. 🟩 Tests first (see Tests), and watch them fail where they can: T1, T3 and T4 fail on Linux before
   D2, and T2 fails typecheck everywhere and at runtime on Linux (CI shows the Linux run of a first
   commit with the tests alone); on Windows they passed before and after, as a stop there ended
   the process at once. 🟩 With the revised D5 they go through the stop route and fail on Windows
   too before it.
2. 🟩 D2 in `server/src/projectServer.ts`.
3. 🟩 D3 in `server/test/unit/project-server.test.ts`.
4. 🟩 D1 in `server/test/mcp/shim.test.ts` and `server/test/repositoryTimeout.ts`.
4b. 🟩 The first D5 in `server/src/adapters/gitRepository.ts` (built, tested, found wrong: see D5).
4d. 🟩 D5 as revised, tests first: T9 and D5a (`daemon/main.ts`, `daemon/http.ts`,
    `projectLocator.ts`), T15; T1 to T4b and D5b (`projectServer.ts`); T10 and D5c, T7 and D5d
    (`gitRepository.ts`); T11, T13, D5e and D5h (`app.ts`, `projectServer.ts`, `upgrade.ts`); T18
    and D5g; T12 and D5f
    (`scripts/sandbox.mjs`); T6. Then the bundle again.
4c. 🟩 D6 in `server/src/app.ts` and `scripts/hook.mjs` (T8 first).
5. 🟩 D4, `npm run typecheck`, `npm test`, `npm run bundle`; this plan's row in
   `docs/plans/README.md` follows the status.
6. 🟩 Verification, then the PR against main (#75, merged), with a test guide and a sandbox.
7. 🟩 The tests verification found holding only on a quiet machine, in a follow-up PR (0.28.1):
   see "What verification found" below.

## Tests

Stand-ins are `node -e` scripts like `standInServer`'s, answering `/health` as the project's server.
Each sets its SIGTERM handler before it prints its port (`standInServer` resolves on that line),
and keeps itself alive with a `setInterval`, so it exits only when it chooses to.

- 🟩 With D5 the graceful stand-ins also write a `stopToken` into `daemon.json` and answer
  `POST /stop` with that token as they answer SIGTERM, so T1 to T4 run the same on Windows: their
  `WINDOWS` branches and T2's skip there go, and each asserts the stop came as a request (a
  "stop requested" line in the marker), not a signal.

- 🟩 **T1** (`project-server.test.ts`, "a stop waits until the server has exited, after it finished
  its work"): on SIGTERM the stand-in closes its HTTP server, waits 1.5 s, writes a marker file and
  exits with code 0. `stopProjectServer` returns `{ stopped: true, exited: true }` and the process
  is gone. Where SIGTERM runs handlers (not Windows) the marker is there and the stand-in's `exit`
  event says code 0, no signal. 🟩 With D5 the stop comes as `POST /stop` on every OS, so the
  marker and code 0 are asserted on Windows too. Fails today on Linux: the stop returns once
  `/health` fails.
- 🟩 **T2** ("drillmaster upgrade moves no pin while the server has not exited, and neither does a
  second run"; 🟩 on every OS with D5, as the stop is a request; it was Linux and macOS only): on
  SIGTERM (🟩 now: on the stop request) the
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
  second may find nothing to stop. 🟩 With D5 the Windows branch goes: on every OS the marker holds
  one stop line and the done line. Fails today on Linux: the second stop finds nothing answering and
  returns at once.
- 🟩 **T4** ("drillmaster upgrade pushes the pin only once the old server exited"): the existing
  upgrade test's stand-in, made graceful like T1's but waiting 5 s, reads the pin on main
  (`git show`) and writes it into its marker just before it exits. Where SIGTERM runs handlers, the
  marker holds the old pin. The 5 s is well past a pin push on CI (under a second there), so the
  test fails today on Linux.
- 🟩 **T4b** ("stops a server of an older build, which has no stop token, with a signal, as
  before"): a stand-in without `stopToken` in its `daemon.json` that exits on SIGTERM;
  `stopProjectServer` signals it, never posts, and returns `{ stopped: true, exited: true }`.
- 🟩 **T5**: `stopRealServer` as in D3 is used by every real-server test, so each of them checks
  that a graceful stop leaves nothing beside `daemon.json`.
- 🟩 Changed to the new result: "stops no process that does not answer as the project's server"
  (`{ stopped: false }`, and the unrelated process is neither signalled nor waited for: it passes no
  `waitForSilent`) and "stops the same server twice at once" (each result is `exited: true`).
- 🟩 **T6** (`git-repository.test.ts` with a real server, "a stop lets the server's git command
  finish its write"): replaces the first D5's "outlives a killed server". A real server of this
  build serves a project whose clone's `origin` is a slow `ext::` remote (a node script that writes
  "started", waits 2 s, then serves the service git asks for (`%S`: `upload-pack` or
  `receive-pack`, as the setup's and the publishes' pushes need it), delaying only an
  `upload-pack` and only once the test has made a flag file; `protocol.ext.allow` through
  `GIT_CONFIG_*`, git 2.31 or later; node's path written with `% ` for each space, as git splits
  an `ext::` command at spaces). The fetch is started by a SessionStart hook sent to the server
  (its import from the repository), and once "started" exists `stopProjectServer` is called. It
  returns `exited: true` only after the fetch: `refs/remotes/origin/main` is in the clone, no
  `.lock` there, nothing beside `daemon.json`. Fails on Windows against main's code (the stop ends
  the server and its attached git; the ref is missing); this branch's first D5 may pass it, which
  is why T10 exists.
- 🟩 **T7** (`git-repository.test.ts`, the runner): as built (git's message in a `GitError`,
  `allowFailure`, stdin, a command that exits before reading a large input, git missing from PATH,
  the timeout ending a command whose helper holds its output open, a fetch retried once after a
  lock through the `beforeFetchRetry` seam, a lock held for good failing after one retry). And:
  - a lock file in the clone: the `GitError` names its path and says it may be deleted (D5d), and
    the file is still there;
  - "cannot lock ref ... is at A but expected B" gets no such word;
  - the env git gets has `LC_ALL=C` and `LANGUAGE=C` and keeps the caller's `GIT_CONFIG_*` as
    given (through a seam; T6's `protocol.ext.allow` proves it in use).
- 🟩 **T9** (`daemon` tests, "a stop request"): a real server: `POST /stop` without a token, with
  a wrong one of the right length or of another length (403), with a body over 1 KiB (413), and
  `GET /stop` (405), and the server still answers after each; with the token from
  `daemon.json` it answers 202, then exits with code 0 once its background work is done, and its
  `daemon.json` is gone. Its `daemon.json` holds a 64-hex-digit `stopToken`, has mode `0o600` off
  Windows, and `/health` does not show the token. A stop with the right token posted before the
  claim is won (the claim held through a seam) is answered 202, and the server stops as soon as it
  has won.
- 🟩 **T10** (`git-repository.test.ts`, Windows only: on Linux the children of a killed parent are
  given to pid 1, so their parent says nothing): "no git is left behind by a process killed while
  it starts one": a node process starting git commands through the runner, as fast as it can,
  killed 20 times at random moments. The test keeps the killed processes' pids, and 3 s after the
  last kill no git process runs whose `ParentProcessId` is one of them and whose `CreationDate` is
  after the test began (`Get-CimInstance Win32_Process`); pids a child never got to report are
  found this way, and a reused pid of another program is not counted. Fails with the first D5 (27
  of 40 in the measurement above).
- 🟩 **T11** ("moves a pin from the pin a fetch that worked shows"): the publisher's clone holds an
  old pin as last fetched and the remote's pin is newer; a fetch that fails once (the
  `beforeFetchRetry` seam, a lock held for good) makes `movePin` refuse with git's message, not
  answer "already pinned" from the old view. The same for `upgradeProject`, and for the shim's
  `drillmaster_upgrade` (`upgradeInSession`), made to fail with an unreachable remote (D5h's fetch
  takes no lock, so a lock does not make it fail), which answers "could not read the pin ...
  Nothing moved." with git's message.
- 🟩 **T13** ("a pin move in a clone with a left lock says which file"): a lock put at
  `refs/remotes/origin/main.lock` in the clone; `movePin` and `upgradeProject` refuse (the shim's
  `drillmaster_upgrade` reads the pin without a lock, D5h, and gets the refusal from the server's
  `movePin`), all three naming the file and saying it may be deleted, without "update the
  plugin", and move nothing; once the test deletes it, the move works. And D5h: the hook's and the
  shim's pin read with that lock in place still reads the remote's pin (from `FETCH_HEAD`), and a
  pin read killed outright 50 times at random moments (Windows) leaves no lock; the command line
  of that read carries `maintenance.auto=false` and `gc.auto=0` (the args seam); and a glob fetch
  that overwrites `FETCH_HEAD` between the read's fetch and its read (a seam) still yields main's
  pin, as does a `FETCH_HEAD` with no main line (the fallback).
- 🟩 **T15** (`daemon` tests, "a stop during a sync tick starts nothing new"): a server with a short
  sync interval (test-only), stopped while a sync's fetch runs: the fetch finishes, no new tick
  starts after the stop began (the runner's start count, through a seam), and the process exits 0.
  And "a stop lets work that running work schedules finish": a stop while a hook's work runs that
  appends an event; the event's publish still runs before the server exits.
- 🟩 **T16** (Linux and macOS only, "SIGTERM still stops a real server gracefully"): a real server
  of this build gets SIGTERM (as Ctrl-C or a shutdown send) while a slow publish runs; the publish
  finishes, `daemon.json` is removed, exit code 0. Keeps the signal path tested now that T1 to T4
  go through the route.
- 🟩 **T12** (`sandbox-script.test.ts`): the existing "removes the sandbox, stopping its server
  first" now says what `remove` printed when it fails, and passes in 10 runs in a row of the file
  under the full suite's load; a new case starts a slow publish in the sandbox's server and checks
  that `stop` waits for it; past the bound (a short one, through a seam), `stop` and `remove` exit
  with code 1, say so, and delete nothing; a second `remove` right after (the server silent now,
  still running) refuses too.
- 🟩 Where the tests landed: T6, T9, T15 and T16 run a real server in `project-server.test.ts`
  ("a real server's stop"), beside the claim tests, rather than in `git-repository.test.ts`; T12's
  slow work and its bound use a stand-in server in the sandbox (`sandbox-script.test.ts`, "with a
  server still finishing its work"); T15's "work that running work schedules" is a unit test of
  `idle()` ("a stop's wait for the server's work"); T13's checks of the lock-free read are in
  `project-server.test.ts` ("the pin read at a session start, which takes no lock") and its "no
  housekeeping" check in `git-repository.test.ts`, by `GIT_TRACE`. Building also found the
  Linux-only T2 had expected "still finishing its work" where the message says "still be finishing
  its work" (PR #75's red Linux CI); T2 now runs on every OS with the message's own words.
- 🟩 **T18** (unit, D5g): each form of `execArgv` (`--import tsx`, `--import=./x.mjs`, `--loader
  y`, `-r ./z.cjs`, `-r pkg`, `--env-file .env`) becomes the absolute file URL or path D5g says,
  from a given old working folder.
- 🟩 The shim test's `afterAll` (`shim.test.ts`) kills the pid in `daemon.json` only when that pid
  answers `/health` as the project's server: after the rewritten `:200` test the file may name a
  stopped server's pid, which on Windows another program may have taken.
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
- 🟩 The shim test "starts the project's server when it isn't running" (`shim.test.ts:143`) ends the
  server with `process.kill` just before the upgrade tests: the kill that left the lock in the
  measured failure. It stops it with `stopProjectServer` instead (it needs only no server
  running).
- 🟩 The shim test "lists the tools and says at once what to do when no server here can serve the
  pin" (`shim.test.ts:200`) also kills the server mid-file, "as Windows does", to leave a
  `daemon.json` naming a dead server, and then needs a fetch that sees the newer pin. It stops the
  server with `stopProjectServer` and writes its `daemon.json` back as it was, naming the now dead
  pid: the same case, without a kill inside a write.
- 🟩 The other outright kills are in `afterAll` teardowns, after every test of their file, and
  stay: `shim.test.ts:47`, `plugin.test.ts:70`, `marketplace-install.test.ts:61`, and the
  simulation's end (`test/sim/run.ts:305`).
- 🟩 Kept as it is: the viewer test's `stopProjectServer` call (`viewer-open.test.ts`), which
  ignores the result.

## Verification

This replaces the earlier verification items (5 and 5 runs, the console-window check).

- 🟩 `npm run typecheck`, `npm test`, `npm run bundle`; `npm run test:viewer` is not needed, as the
  viewer does not change.
- 🟩 The proofs of the fixes, on this machine (Windows), under 16 busy loops:
  - the shim test's cause (a killed server's git leaving a lock): the shim tests no longer kill a
    server (`:143` and `:200` become stops), and T6 shows a stop lets the server's git finish;
  - no suspended git left behind: T10;
  - the probe again, run against this build: 300 stops of a real server in the middle of a fetch,
    no lock left and every next fetch works.
- 🟩 No regression (these runs cannot prove the shim fix by its failure rate: before the fix it
  failed 1 in 3 runs, then 0 in 14 under the same busy loops): 10 full `npm test` runs without
  load and 10 under 16 busy loops, each counted with its failures, the shim upgrade tests' times
  named apart (their margin to 60 s, the MCP client's own timeout); the sandbox script's test file
  10 times in a row; after every run, no git process left whose parent is gone (T10's check over
  the machine's git processes started since the run began). Other build sessions on this machine
  are named in the result.
- 🟩 CI: ubuntu-latest must show T1 to T4, T9, T15 and T16 ran there (not skipped) and passed;
  windows-latest the same for T1 to T4, T6, T7, T9, T10, T13 and T15. WSL here has no Node, and
  this round installs none.
- 🟧 A sandbox (`server/scripts/sandbox.mjs`, `--reviewer claude`) on this build, and a test guide:
  run `/drillmaster:upgrade` from a pin behind and see the server stop and the pin move; stop the
  sandbox's server while it imports and see it finish and go; put a lock file in its clone and see
  a pin move name it.

### What verification found

- 🟩 Without load: 10 full runs on ec04edd, then 5 on the follow-up, every one 1057 passed and 6
  skipped. The sandbox script's test file 10 times in a row, 13 of 13 each time.
- 🟩 The probe: 300 stops of a real bundled server in the middle of a fetch, under 16 busy loops:
  every stop waited for the exit, no lock left, every next fetch worked.
- 🟩 CI on ec04edd (#75's head): green on ubuntu-latest and windows-latest; on ubuntu the stop
  tests ran, SIGTERM's (T16) among them.
- 🟩 Under 16 busy loops, main (6f39a72) and this build alternating, 5 runs each: main failed 2 to
  16 tests a run, this build 0 to 11, most of them the same tests on both sides (the local buffer,
  old history, project log, git repository, viewer opening and session notice tests, by timeouts).
  So most failures under that load come from the busy machine, not from this round. The ones only
  this build showed, each traced to its cause:
  - 🟩 A start that ends its own server because another answered left that server's
    `daemon.json.<pid>.tmp` (fixed in #75: `removeOwnFilesOf`).
  - 🟩 The shim test's stop waited 10 s (fixed in #75: 60 s, as the upgrade).
  - 🟩 "starts no sync after a stop began" judged by the slow remote's clock, and under load a
    fetch a tick began before the stop reaches it late; and the fetch it waited for was sometimes
    the session start's own import, with no tick yet. Now, as T15 said, through a seam: the
    server writes each sync tick and its stop, in order, to `DRILLMASTER_TEST_SYNC_LOG`
    (test-only), and the test waits for a tick before the stop and finds none after it.
  - 🟩 "moves no pin when another server took the project over" raced itself: under load the
    upgrade's pin check takes seconds, the other stand-in took `daemon.json` over before the old
    one was asked to stop, the upgrade stopped the newcomer, and the teardown waited for the old
    one for good (60 s timeout). The other now starts once the old one logged the stop request,
    the old one's work (10 s) outlasts that start, and a failed upgrade ends the old one.
  - 🟩 The sandbox tests that stop a real server through the script had vitest's 20 s, under the
    script's own 30 s wait: 60 s now.
  - 🟩 Found once without load, after merging main: "pushes the pin only once the old server has
    finished its work and exited" found the stand-in's pid running after the upgrade, whose stop
    had seen it gone: Windows gave the freed pid to a new process (a git of the pin push). The
    two checks that a stand-in has exited now ask its own child handle, not its pid.
  - 🟩 Not reproduced: "fails within seconds when the started server exits" took 15 and 19 s (8 s
    allowed) in 2 of 31 runs under load, the two heaviest (its neighbours 3 to 6 times slower
    than usual). Timed in 8 more full runs under 16 and 24 loops: the pin read, the spawn and the
    exit took under a second each, the test 3.5 to 4.6 s, and no poll of the start's loop was
    slow. The test is unchanged; the times are kept here.
- 🟩 The follow-up's three fixes, 8 runs in a row under load: each passed every time. Full runs
  under 16 loops on the follow-up: 4 runs, 0 to 15 failed, every failing test one that main also
  fails under load or one with the same timing pressure on main (its sandbox creation, its
  daemon.json take-over within the start's 15 s).
- 🟩 The follow-up with main merged in (0.28.1): the project-server test file 5 times in a row and
  the full suite twice after the pid fix, every run passing (36 and 1213, 1 and 6 skipped).
- 🟩 Found on Windows CI after #75 and #81, in a second follow-up (0.28.2):
  - 🟩 T8's "a read held just under the server's wait" held 4 s of the 5 s, so the read itself had
    1 s; a slow runner needed more, and the notice came at the next prompt, as designed. The read
    is now held until the session start has answered: the server's whole wait always runs out,
    the answer still comes within the hook's 10 s, and the notice comes at the next prompt. A
    read in time is the test before it.
  - 🟩 `pinByHand`'s clone failed once, in T13's 50 kills: "hardlink different from source". git
    checks after each hard link that the file is still the one it listed (inode, size, mode,
    owner). What changed the file is not known, and git 2.43 here has no such check, so it was
    not reproduced. The helper now clones with `--no-hardlinks`, which skips the check.
  - 🟩 Repeating T8 then found a real fault in D6: the late notice was lost when the import that a
    session start begins, or a later sync, ended after the pin read. Both clear the cached pin to
    have it read again, and the next prompt then found none and used up the missed notice. The
    old fixed hold let the import end first. The server now keeps the last pin it read or moved
    beside the cache, and the late notice goes by that. Test: "is still given when an import
    finished after the read and cleared the known pin", failing first.
