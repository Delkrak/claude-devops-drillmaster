# Round 30: a stop waits for the server to exit; a killed server's git finishes its write; the pin notice is kept (follow-ups to PR #70)

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟥 not built, new or
changed since the version Owner last saw; 🟩 built.

## What changes for you

- **`drillmaster upgrade` waits until the project's server has exited**, not only until it stops
  answering, before it pushes the new pin. On Linux and macOS a server finishes its work after a
  stop (a publish, a measure being judged) and then removes its `daemon.json`; until now that
  could overlap the pin push in the same clone. On Windows nothing changes: a stop ends the server
  at once.
- **If the server is still busy after a minute** (judging measures, say), `drillmaster upgrade`
  moves nothing and asks you to run it again. It never kills the server: killing it would leave
  its git and reviewer processes writing.
- **A session that replaces an older build's server waits for it to exit too**, up to 10 s as
  today, then starts the new one as today.
- **On Windows, stopping a server no longer can break its project's clone.** A stop on Windows
  ends the server at once, and until now the git command it was running with it. A git command
  ended inside its write left a lock file in the clone, and from then on every fetch there failed:
  Drillmaster silently read an old pin (`/drillmaster:upgrade` said "already pinned"), and imports
  and publishes failed. Git commands now finish their own write when the server is ended.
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

- 🟥 `server/test/mcp/shim.test.ts` calls `useRepositoryTimeout()` at its top, as the other test
  files that publish to a Drillmaster repository do: 60 s for each test and hook. No new number.
- 🟥 The comment in `repositoryTimeout.ts` names the shim's pin move as an example too (about 90 git
  processes; 9 s to 23 s per move in a full run under load, measured in this round).
- 🟥 Not chosen: making the test cheaper by pinning a version that has a layout, so no layout move
  runs. The move from a pre-layout pin is what real old projects do, and it hides the cause.

### D2. A stop waits until the server's process has exited; it never kills it outright

- 🟥 `stopProjectServer` sends the stop as today (`process.kill(pid)`: SIGTERM, which on Windows ends
  the process at once), then waits until no process has the server's pid (`process.kill(pid, 0)`
  failing with ESRCH, as `nodeClaimPorts.isProcess` does), not only until it stops answering. It
  polls every 150 ms (`START_POLL_MS`). One deadline covers both, counted from the stop.
- 🟥 No forced kill. A graceful stop waits for `app.idle()`: a publish, an import, or measures being
  judged by the reviewer (up to 180 s each, `MEASURES_TIMEOUT_MS`). A SIGKILL would end only the
  node process: its `git` children and its `claude` reviewer would run on, unbounded, and could
  still write to the clone. So a stop past its bound gives up waiting and says so; it does not kill.
- 🟥 What the stop does, by what it finds (`daemon.json` naming pid P, read first, as today):
  - P answers as the project's server: SIGTERM, then the wait.
  - P does not answer, but a process P runs, and either the caller saw P answer (`onlyPid` is P,
    as the session's hook and its MCP server pass when they replace an older server at once) or
    the caller asks for it (`waitForSilent`, D2b): no signal, the wait. The second of two stops at
    once thus finds the server already stopping and waits for it too. `waitForSilent` applies only
    off Windows: a stop on Windows ends the process at once, so a silent pid there is never a
    server still finishing, and could be one another program took over.
  - P does not answer otherwise: no signal, no wait, as today, so a pid another program took over is
    never signalled and never waited for.
  - Then, in every case: if no process P runs (after the wait, or found so), `daemon.json` is
    removed while it still names P, as today (so a file naming a dead pid is still cleaned up). If
    P still runs, `daemon.json` stays; the server removes it itself when it exits.
- 🟥 Signature: `stopProjectServer(key, env, onlyPid?, { exitWithinMs = STOP_TIMEOUT_MS,
  waitForSilent = false } = {})`, returning `{ stopped, exited }` instead of a boolean: `stopped`,
  whether a stop was sent or found under way; `exited`, whether no process P runs at the end (true
  also when there was nothing to stop). `STOP_TIMEOUT_MS` stays 10 s, the default bound.
- 🟥 The two callers:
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
- 🟥 D2b, why `upgradeProject` waits for a silent server: after a refused upgrade the old server has
  had its SIGTERM and no longer answers, but may still be judging (up to 5 items one after another,
  up to 180 s each: 15 minutes). Without the wait, the "run it again" run would find nothing
  answering and push the pin while it still writes.
- 🟥 A pid that is no longer the server's: a server that crashed or was killed outright leaves its
  `daemon.json`, and its pid may later be another program's. Off Windows, `upgradeProject` then
  waits 60 s for that program and refuses, which the refusal text explains (remove the file). The
  stop no longer removes such a file while its pid runs, unlike today; a start's claim still takes
  it over after 5 s, within the start's 15 s.
- 🟥 A refused upgrade leaves a server that no longer answers; a tool call in a session then starts
  a new server beside it, as today when a stop takes long. The refusal says to keep sessions closed
  until the upgrade has gone through.
- 🟥 The doc comments of `stopProjectServer`, `findOrStartProjectServer` and `upgradeProject` say
  what the stop waits for and what each caller does past its bound.

### D3. The claim tests tell a graceful stop from a forced kill

- 🟥 `stopRealServer` (in `project-server.test.ts`) no longer removes what the stopped pid left:
  - it first waits, up to 5 s, until the running server's own claim has ended (no
    `daemon.json.<pid>.tmp` left), and fails the test if it has not. A server answers a moment
    before its claim removes its `.tmp`, and on Linux SIGTERM ends a server at once until its stop
    handler is set. The handler is set in the same synchronous run after the claim resolves
    (`daemon/main.ts`), so once the `.tmp` is gone and a health check has gone back and forth, a
    stop is graceful;
  - after `stopProjectServer` returns, it expects `exited` (D2) and no file at all beside
    `daemon.json`, `daemon.json` included: this also catches a `.stale` the stopper itself left. On
    Windows the server is ended at once, but its claim has ended and `stopProjectServer` removes
    `daemon.json`, so the same check holds on every platform;
  - these checks run only when a server of this build was running when it was called. With none
    (after a stand-in test, say, whose `daemon.json` may name a pid that is still exiting) it still
    calls `stopProjectServer(key, env)`, as today, and checks nothing;
  - it uses its own copy of "the files beside `daemon.json`", at module level and guarded for a
    folder that does not exist yet (`filesBeside` lives inside the claim tests' `describe` today);
  - it passes no bound, so the stop waits at most the default 10 s, within the 20 s that the hooks
    calling it (`afterEach`, `afterAll`) get.
- 🟥 `removeLeftoversOf` is kept only where a server was killed outright: the four-servers test's
  `finally` (servers still mid-claim when its wait failed) and the claim tests' `afterEach` (a
  start that failed). Its comment says so.
- 🟥 The comment above `stopRealServer` is rewritten: why it waits for the claim, and that a file
  left by a graceful stop fails the test.

### D4. Version and base

- 🟧 0.26.1 on main (Owner, Q2): #71 and #72 are merged, so main has #68's and #69's code and is
  at 0.26.0. `origin/main` is merged into this round's branch (no rebase) and the PR is against
  main: package.json, package-lock.json, plugin.json, marketplace.json, the bundle.

### D5. A killed server's git command finishes its own write

- 🟥 `GitRepository` (`server/src/adapters/gitRepository.ts`) starts every git process through one
  spawn helper, with `{ detached: process.platform === 'win32', windowsHide: true }`: both its
  `git()` runner and #68's `cat-file --batch` reader. On Windows a git command is then not in the
  server's job object and finishes when the server is ended. Only on Windows: on Linux and macOS a
  killed parent never ended its children, and `detached` there would start a new session with no
  terminal, so ssh could no longer ask Owner on the terminal (a passphrase, a new host key) when
  `drillmaster upgrade` pushes, and Ctrl-C would no longer stop its git.
- 🟥 `git()` keeps what `execFile` gave it, by hand: stdout and stderr collected (the same 64 MiB
  limit, ending git and failing past it); its input written to stdin, with an `error` handler on
  stdin (EPIPE when git exits before reading its input would otherwise crash the server); the
  spawn's own `error` event (no git on PATH) failing the call once and clearing the timer; the
  same `GIT_TIMEOUT_MS`, ending git when it runs past it; settling on `close`, not `exit`, so all
  output is in; the same `GitError` text and `{ ok, stdout, stderr }` result.
- 🟥 #68's `cat-file --batch` reader keeps its own timeout (`GIT_TIMEOUT_MS * 5`) and its kill on a
  parse failure; only its start goes through the helper.
- 🟥 A fetch that fails because a ref is locked ("cannot lock ref", "Unable to create '...lock':
  File exists") is tried once more after 500 ms. With D5 a killed server's fetch may still be
  running when the next fetch in the same clone starts (the next server's, or the shim's
  `readPin`), and two fetches there can meet today too (the shim's read and the server's background
  import). `readPin` swallows a failed fetch and answers with the pin as last fetched, the wrong
  answer the shim test got; one retry covers a moment's lock. A lock that stays (a crash, or a
  timeout ending git, still a TerminateProcess on Windows) is Q4's follow-up.
- 🟥 Windows: a detached process has no console, and git starts helpers of its own:
  `index-pack` and `upload-pack` for a local remote, `git-remote-https` and Git Credential Manager
  for https, `ssh.exe` for ssh. That none of them opens a console window is checked, not assumed:
  a fetch and a push from a detached server against an https remote and an ssh remote. Owner named
  no repository (Q6), so Owner checks this by hand, from the test guide; if Owner names one later,
  an automated check is added.

### D6. The session-start pin notice is never dropped without a word

Reported by the Dispatcher from #68's CI, and failing on main's own Windows CI too (run 49926689275
at bc24694): `test/hooks/session-notice.test.ts`, "tells Owner and Agent a pin behind this version
holds writes, and how to move it", gets no `systemMessage`.

- 🟥 Cause, in the code: `pinNoticeOf` (`app.ts`) reads the pin afresh at each session start, a
  fetch, in the project's repository chain (so after any publish already running), and waits
  `PIN_READ_AT_SESSION_START_MS`, 1.5 s, for it. A fetch takes 200 to 400 ms on this machine and
  0.9 s on average under load (measured above), plus the wait in the chain; past 1.5 s the notice
  is not given. Its comment says it is "told at the next session", but `pinNoticeOf` clears the
  known pin (`pinByProject.delete`) before every read, so a project whose reads are always slow is
  never told. It is the product's fault, not only the test's: on a slow machine Owner is not told
  that writes are held.
- 🟥 The limits around it: Claude Code gives the SessionStart hook 60 s (`hooks/hooks.json`), but
  `scripts/hook.mjs` gives its request to the server 4 s (`POST_TIMEOUT_MS`, the `AbortSignal` of
  `postHookEvent`), for every hook. The server's SessionStart answer does more after the pin read
  (the log's events, a retried load, store notes, the project lock). A request past 4 s is
  aborted and the hook retries through `findOrStartProjectServer`: Owner then gets nothing at all,
  no brief and no notice. So the server's wait must stay well inside the hook's request limit.
- 🟥 Fix (Q5):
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
- 🟥 The test keeps its check at session start (5 s covers a slow CI runner's fetch), and new ones
  check the late path and the limits (T8).

### Not in this round

- 🟥 Making `movePin` cheaper (Q3): `readPin`, `checkPin` and `pushPin` fetch three times before the
  push, and a pin move from before layout 2 pushes the layout move separately. Fewer git processes
  would help users on Windows too, but #68 changes `movePin` and the publisher now.
- 🟥 Proving a silent pid is a stopping server: the server could write a `daemon.json.<pid>.stopping`
  marker before `app.idle()`, and `waitForSilent` would wait only while it exists, so a pid another
  program took over never blocks an upgrade. More than this round needs while the refusal says what
  to do; a follow-up if Owner wants it.
- 🟥 Repairing a lock a crash left (Q4): a lock older than `GIT_TIMEOUT_MS` is no git command's
  of ours, and could be removed before a fetch tries again.
- 🟥 `readPin` reading an old pin when its fetch fails: offline that is meant, but a fetch failing
  for another reason (a lock) gives a wrong answer with no word of it. Telling the two apart is a
  follow-up once D5 removes the cause seen here.
- 🟥 A stop during a server's claim on Linux and macOS: the SIGTERM handler is set only once the
  claim is won, so a stop just before kills the server outright and leaves its `.tmp` (later claims
  remove it once it is a minute old). Setting the handler first is a follow-up if Owner wants it.

## Owner's answers (2026-12-18)

- 🟧 Owner approved the plan with its recommendations for Q1, Q3, Q4 and Q5, and these changes:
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

## Build order

0. 🟧 Merge `origin/main` (0.26.0, with #71 and #72) into this round's branch; the PR is against
   main.
1. 🟥 Tests first (see Tests), and watch them fail where they can: T1, T3 and T4 fail on Linux before
   D2, and T2 fails typecheck everywhere and at runtime on Linux (CI shows the Linux run of a first
   commit with the tests alone); on Windows they pass before and after, as a stop there ends the
   process at once.
2. 🟥 D2 in `server/src/projectServer.ts`.
3. 🟥 D3 in `server/test/unit/project-server.test.ts`.
4. 🟥 D1 in `server/test/mcp/shim.test.ts` and `server/test/repositoryTimeout.ts`.
4b. 🟥 D5 in `server/src/adapters/gitRepository.ts` (T6, T7 first).
4c. 🟥 D6 in `server/src/app.ts` and `scripts/hook.mjs` (T8 first).
5. 🟥 D4, `npm run typecheck`, `npm test`, `npm run bundle`; this plan's row in
   `docs/plans/README.md` follows the status.
6. 🟧 Verification, then the PR against main, with a test guide and a sandbox.

## Tests

Stand-ins are `node -e` scripts like `standInServer`'s, answering `/health` as the project's server.
Each sets its SIGTERM handler before it prints its port (`standInServer` resolves on that line),
and keeps itself alive with a `setInterval`, so it exits only when it chooses to.

- 🟥 **T1** (`project-server.test.ts`, "a stop waits until the server has exited, after it finished
  its work"): on SIGTERM the stand-in closes its HTTP server, waits 1.5 s, writes a marker file and
  exits with code 0. `stopProjectServer` returns `{ stopped: true, exited: true }` and the process
  is gone. Where SIGTERM runs handlers (not Windows) the marker is there and the stand-in's `exit`
  event says code 0, no signal. Fails today on Linux: the stop returns once `/health` fails.
- 🟥 **T2** ("drillmaster upgrade moves no pin while the server has not exited, and neither does a
  second run"; Linux and macOS only, as a stop on Windows ends the process): on SIGTERM the
  stand-in closes its HTTP server and runs on. `upgradeProject(work, env, { exitWithinMs: 1_000 })`
  throws "still finishing its work"; the pin on main is unchanged; `daemon.json` still names the
  stand-in, which still runs. A second `upgradeProject` the same way (the stand-in silent now)
  refuses too. The test ends it with `SIGKILL`, awaits its `exit`, then calls
  `stopProjectServer(key, env)`, which returns `{ stopped: false, exited: true }` and removes the
  `daemon.json` naming that dead pid (asserted gone).
- 🟥 **T3** ("a second stop of a server already stopping waits for it too"): the stand-in of T1,
  whose SIGTERM handler appends a line to the marker per SIGTERM and acts on the first only. The
  first `stopProjectServer(key, env, pid)` is started, and the second only once `/health` has
  failed, so it finds the server silent, as the hook and the MCP server can, while `daemon.json`
  still names it (the stand-in's 1.5 s). Both return `exited: true` and the first `stopped: true`.
  Off Windows, the second's `stopped: true` shows it found the stop under way, and the marker holds
  one SIGTERM line and the done line. On Windows the first stop ends the process at once, so the
  second may find nothing to stop. Fails today on Linux: the second stop finds nothing answering and
  returns at once.
- 🟥 **T4** ("drillmaster upgrade pushes the pin only once the old server exited"): the existing
  upgrade test's stand-in, made graceful like T1's but waiting 5 s, reads the pin on main
  (`git show`) and writes it into its marker just before it exits. Where SIGTERM runs handlers, the
  marker holds the old pin. The 5 s is well past a pin push on CI (under a second there), so the
  test fails today on Linux.
- 🟥 **T5**: `stopRealServer` as in D3 is used by every real-server test, so each of them checks
  that a graceful stop leaves nothing beside `daemon.json`.
- 🟥 Changed to the new result: "stops no process that does not answer as the project's server"
  (`{ stopped: false }`, and the unrelated process is neither signalled nor waited for: it passes no
  `waitForSilent`) and "stops the same server twice at once" (each result is `exited: true`).
- 🟥 **T6** (`git-repository.test.ts`, "a git command outlives a killed server and finishes its
  write"): a detached node process, as the server is, runs a `GitRepository.fetch()` whose remote is
  slow on purpose: an `ext::` remote running a node script that writes a "started" file, waits 2 s,
  then serves the fetch with `git upload-pack` (the process's environment enables
  `protocol.ext.allow` through `GIT_CONFIG_*`, which needs git 2.31 or later, as CI and this machine
  have; the adapter's own arguments cannot carry a `-c`). The test kills that process once "started"
  exists, waits, and then expects `refs/remotes/origin/main` fetched into the clone, no `.lock`
  there, and a later fetch to succeed. It polls, bounded, until the ref has landed and the `ext::`
  script has exited, and only then checks for locks and removes its folder (Windows refuses to
  remove a folder a process still runs in). The `ext::` command quotes node's path (it may hold a
  space, as `C:\Program Files\nodejs\node.exe` does; git runs it through its shell). Checked by hand
  on this machine with both runners, twice each: with today's `execFile` the ref is never fetched
  (git ended with the process; the script itself runs on, so the ref is what the test checks);
  spawned detached, it is. So T6 fails today on Windows and passes elsewhere before and after.
- 🟥 **T7** (`git-repository.test.ts`): the runner keeps its behaviour: a failing command's
  `GitError` text, `allowFailure`, input on stdin, a command that exits before reading a large
  input (no crash), git missing from PATH (one `GitError`), and the timeout ending a command that
  runs too long (a slow `ext::` remote again, with a short timeout for the test). And a fetch whose
  ref lock the test holds (a `refs/remotes/origin/main.lock` it creates) succeeds on its retry: a
  test seam, an optional callback the retry calls before its wait, removes the lock there, and the
  test asserts it was called once, so the retry is proven to run. A lock held for good fails with
  git's message after the one retry.
- 🟥 **T8** (`session-notice.test.ts` and `app` tests):
  - the late path: a server that knows no pin of the project yet (a fresh one), a pin behind this
    version, and the read held back past the wait (a test-only setting of the wait, short, with
    the read held in the repository chain behind work the test holds). Session start gives no
    notice; the next `UserPromptSubmit` of that session gives it, once; the one after gives none;
    another session's prompt gives none;
  - with the read in time, the session start gives it and the prompt does not;
  - the limits: a read held just under the server's wait still gives the whole session-start
    answer (brief and notice) within the hook's SessionStart request limit, through
    `scripts/hook.mjs`.
- 🟥 Kept as they are: the shim tests (D1 changes only their time) and the viewer test's
  `stopProjectServer` call (`viewer-open.test.ts`), which ignores the result.

## Verification

- 🟥 `npm run typecheck`, `npm test`, `npm run test:viewer` is not needed (the viewer does not
  change), `npm run bundle`.
- 🟥 Repeated full `npm test` runs, each counted with its failures: 5 with the machine otherwise as
  it is, and 5 under 16 busy loops (`node load.mjs 16`, a scratchpad script). Other build sessions
  run on this machine too; the plan's result says which ran at the time.
- 🟥 Before the fix, the same load: 3 full runs, the shim test failing in 1 (done, see "A second
  cause"); 14 later full runs under 16 busy loops all passed, so the failure needs more load than
  this machine's busy loops alone (the failing run had other sessions' tests running too). The
  proof of D5 is therefore T6 and the probe, run again on the new adapter (300 kills under load,
  no lock left), not the shim test's rate alone.
- 🟥 The shim test's total time in each loaded run after the fix, to show its margin to 60 s (the
  MCP client's own request timeout is 60 s too).
- 🟥 Linux: the graceful-stop path runs only where SIGTERM runs handlers, so CI on ubuntu-latest
  is its check: the CI log must show T1 to T4 ran there (not skipped) and passed, not only a green
  result. On Windows they pass before and after, so they prove nothing here. WSL here has no Node,
  and this round installs none.
- 🟥 A sandbox (`server/scripts/sandbox.mjs`, `--reviewer claude`) on this build, and a test guide:
  start it, run `/drillmaster:upgrade` from a pin behind, and see the server stop and the pin move.
  On Windows: no console window opens while a detached server fetches and pushes, over https and
  over ssh (D5, Q6): a check Owner does by hand, with a repository of Owner's own, as the test
  guide says.
- 🟥 On the merged base: the shim test's move times and git process count again, and the lock
  probe again (300 kills under load through the new helper, no lock left); D1's comment cites the
  numbers from that base, since #68 changes `movePin` and the publisher. T6 runs in every loaded
  full run.
