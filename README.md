# claude-drillmaster

Drillmaster is a drill sergeant trained in agile, who runs your agentic development workflow like a
bootcamp: every work item runs through your workflow step by step and gate by gate, and the work
traces and work reports feed the workflow retrospectives, whose proposals Owner takes up to keep the
workflow improving.

## Install

```
/plugin marketplace add Delkrak/claude-drillmaster
/plugin install drillmaster@claude-drillmaster
```

## Upgrading

Installed before 0.16.0? Move first, as the next section says.

An upgrade moves two versions, in this order.

**1. The plugin**, which Claude Code loads in each session. Claude Code keeps one install of it per
folder: the project's root, and any worktree that got one of its own. `claude plugin update` may
update another folder's install than the one it runs in, and then say the plugin is up to date
(issue #7), so reinstall instead. From the project's root, in a terminal, or by asking Claude in a
session of the project (this works in the Claude desktop app, which has no `/plugin`):

```
claude plugin marketplace update claude-drillmaster
claude plugin uninstall drillmaster@claude-drillmaster --scope project
claude plugin install drillmaster@claude-drillmaster --scope project
```

`claude plugin list --json` shows every install of `drillmaster@claude-drillmaster`
with its `projectPath`: run the same uninstall and install in each of those worktree folders, and on
every machine that works on the project. If `git status` then shows `.claude/settings.json`
changed, read the diff before committing it: `drillmaster@claude-drillmaster` must
stay enabled. Then close the sessions still on the older plugin, and start a new one.

**2. The pin**, `drillmaster.json` in the Drillmaster repository: the Drillmaster version that runs
the project. A plugin serves every older pin of its own major version (0.11.0 serves a project
pinned to 0.4.0, and replaces a 0.4.0 server still running), but while the pin is behind it writes
nothing to the Drillmaster repository: older plugins can't read what it writes. Session start says
so. Once every install is updated, **Owner** types `/drillmaster:upgrade`: the pin moves to
the plugin's version, what was kept on the machine is pushed, and work goes on without a restart.
Only Owner's typed command moves it; a pin never moves back.

**From 0.24 to 0.25,** the Drillmaster repository becomes the only lasting store. While the pin is
still behind, `events.jsonl` keeps everything, as before. Once the pin is at 0.25.0, the server
pushes what the repository lacks, then takes out of `~/.drillmaster/projects/<project>/events.jsonl`
every event the repository has, and out of `artifacts/` every file it has: an old file of any size
shrinks to the few events not pushed yet. The first session start after that may tell Owner once
that events stored in the same millisecond now take their order from the repository, and what that
changed.

A pin newer than the plugin, or of another major version, isn't served: the tools say so at once,
and what to do (update the plugin). From a terminal, `node "<plugin folder>/server/bundle/cli.js"
upgrade --project <work folder>` also moves the pin, after stopping the project's server and
waiting, up to a minute, until it has finished its work and exited. A server still busy then (judging
measures, say) keeps the pin where it is: run the command again a few minutes later.

A server crash, Task Manager or a shutdown can end a git command in the middle of its write, which
leaves a lock file in the project's clone, and every later fetch there then fails. A pin move says
so, and names the file: delete it while no Drillmaster server and no git runs for the project, and
the next command works.

## Moving from devops-drillmaster

Before 0.16.0 the plugin was `devops-drillmaster`, from the marketplace `claude-devops-drillmaster`
(the repository `Delkrak/claude-devops-drillmaster`). A marketplace can't be renamed, so every
install moves by hand, once per project and machine. Until it does, the old install can't update:
its marketplace no longer holds `devops-drillmaster` (`claude plugin list --json` says "Plugin
devops-drillmaster not found in marketplace claude-devops-drillmaster"). Never run both: each
plugin's hooks fire, so every trace is recorded twice, and their two servers replace each other at
every session start. While the old plugin is still enabled and installed in a folder, the new one
says so at session start.

Run the steps in a terminal, in the folder each names, with no session of the project open in any
folder (in the Claude desktop app, a session in an unrelated folder may run them for you).

**First, on the machine that commits, in the project's main checkout:**

1. Close every session of the project, in every folder.
2. `claude plugin list --json`: note each `devops-drillmaster@...` entry with its `scope` and
   `projectPath`, in every project on the machine, not only this one. Step 4 uninstalls every
   install from `claude-devops-drillmaster` on the machine, and this list is the only record of
   where they were. Another project in it? Do its first step (below) now.
3. `claude plugin uninstall devops-drillmaster@claude-devops-drillmaster --scope project`. This also
   takes its key out of `enabledPlugins` in `.claude/settings.json`.
4. `claude plugin marketplace remove claude-devops-drillmaster`. This takes the marketplace out of
   `extraKnownMarketplaces` in `.claude/settings.json` and off the machine, and uninstalls every
   other install from it, in every folder.
5. `claude plugin marketplace add Delkrak/claude-drillmaster --scope project`
6. `claude plugin install drillmaster@claude-drillmaster --scope project`
7. Read the `.claude/settings.json` diff: `extraKnownMarketplaces` names `claude-drillmaster`,
   `enabledPlugins` holds `"drillmaster@claude-drillmaster": true`, and nothing names
   `devops-drillmaster` any more. Commit it on the main branch.

**Another project on the same machine** with an install in step 2: its first step, before step 4,
is step 3 in its root. Run no `marketplace remove` there: wherever it runs, it takes the marketplace
off the whole machine, and the main checkout's commands then say "not found" and leave its
settings as they were. After step 4, its `.claude/settings.json` still declares
`claude-devops-drillmaster` in `extraKnownMarketplaces`, and no command can take that out any more:
delete that entry by hand. (If step 4 came first, step 3 there says "not found in installed
plugins" too: delete its `devops-drillmaster@claude-devops-drillmaster` line from `enabledPlugins`
by hand as well.) Then steps 5 to 7 there.

**Then each worktree of the project, before its next session:** if `git status` shows
`.claude/settings.json` changed, discard that change; then merge the main branch. A worktree with
an install of its own in step 2 lost it in step 4 (an uninstall there now says "not found in
installed plugins", as it should); after the merge, run step 6 in it. An install from another
marketplace, such as `devops-drillmaster@claude-coach`, which step 4 doesn't touch: in its
`projectPath`, `claude plugin uninstall <its id> --scope <its scope>`, which works also when that
marketplace no longer lists the plugin.

**Then every other machine:** close its sessions; pull the main branch; note its installs as in
step 2; `claude plugin marketplace remove claude-devops-drillmaster` (its installs from there go
with it); `claude plugin marketplace add Delkrak/claude-drillmaster` (the committed settings
already declare it; this adds it to the machine); uninstall each `devops-drillmaster@<other
marketplace>` it noted; step 6 in each folder that had an install from `claude-devops-drillmaster`.
`git status` should show no change; discard any.

**Then the project:** change `devops-drillmaster` in the project's own files (its CLAUDE.md, docs,
scripts) and commit. Start a session; **Owner** types `/drillmaster:upgrade` (Upgrading, step 2).
Only once the pin has moved (while it is behind, workflow changes wait) change the workflow's texts
that name `/devops-drillmaster:` commands, through a staged workflow change.

Nothing else moves. Drillmaster's data lives in `~/.drillmaster`, which no `claude plugin` command
touches, so events kept while the pin was behind are still there. The old project server runs until
the first session of the new plugin replaces it. Work traces from before the move name the tools
`mcp__plugin_devops-drillmaster_drillmaster__<tool>`; Drillmaster reads them as it reads
`mcp__plugin_drillmaster_drillmaster__<tool>`. As with every upgrade, every machine moves before the
pin does.

## How it is used

The intended workflow, step by step. Who acts is in **bold**; the tool or hook is in `code`.

**Once, to begin**

1. **Owner** runs `/drillmaster:setup`, states the objective and its measures, and names
   the Drillmaster repository: a private git repository that keeps everything of Drillmaster.
2. **Agent** calls `workflow_setup`, and the server creates workflow `0.0.0`. It
   holds only the objective: no work stages or work policies yet. The server
   pushes the pin and the workflow to the repository's main first, then writes `.drillmaster` into
   the work folder.

**Every session**

3. The `SessionStart` hook registers the session and briefs **Agent**: the workflow version, any
   active work item, any pending gate or question for Owner, and whether a retrospective is due. It
   also fetches what other machines pushed to the Drillmaster repository.

**Every work item**

4. **Owner** gives Agent an issue by its ticket's key (`KEE-2132`, `#12`, `owner/repo#12`), and
   says which part of it this sitting is for (for example "only capture it today"). Without a key,
   Agent creates the ticket or asks Owner for its key: it never makes one up. The
   `UserPromptSubmit` hook records Owner's words as a work trace.
5. **Agent** calls `work_item_start` with the key, a title (what the work item is, in one line),
   what it is about, the labels it can tell at start, and the last work stage this sitting works on
   (`target_stage`). It gets its token and the first work step in full: the stage's purpose, the
   step's instruction, the gate, each rule with how it is verified, what to report, the labels it
   waits for, and the `work_item_gate` call to fill in. The `PostToolUse` hook binds the session to
   the work item.
   - **A later sitting** is a fresh session: `work_item_resume` takes the work item up by its key
     or its work item id, through the stage that session works on, with a new token that voids the
     old one. If the step it resumes at allows an update and the workflow changed in between, the
     work item updates first.
   - When the sitting's last stage is done, the result says so, and Agent stops there.
   - `work_item_update` changes the work item's key, title or description, saying why.
6. For each work step, in order:
   1. **Agent** does the work the step's instruction gives. Every tool call is recorded by the
      `PreToolUse` and `PostToolUse` hooks (`PostToolUseFailure` when it failed), with what the
      workflow's tool captures keep of its output, or else its last lines.
   2. **Agent** reports in real time with `work_item_report`: impediments, better ways, decisions,
      questions and assumptions, with files that show them (`artifacts`).
   3. **Agent** hands in the gate with `work_item_gate`, with one self check per rule, the labels it
      reports, and files that show the result (`artifacts`).
      - **Self gate:** accepted or rejected at once.
      - **Drillmaster gate:** the reviewer (`claude -p`) judges it from the rules, the work reports
        and the work traces.
      - **Owner gate:** handed in with no self check, and pending. The result says what waits
        for Owner (`waiting_for_owner`), with what Owner decides on: Agent's report, the
        assumptions Agent reported and the rules. Drillmaster never writes the question and
        never blocks a call: Agent asks Owner in its own words, in chat or in its own
        AskUserQuestion.
      - **Owner's own words:** Drillmaster's reviewer reads what Owner said since the work item
        reached the step, in chat and in answers to Agent's own questions, next to what Agent
        said. An acceptance passes the gate; a no or a change request ("no, also print the file
        path") sends it back, so Agent can hand in a revised version. Each decision is recorded
        with `via: chat` and the event of Owner's words. When the reviewer reads Owner's words
        and decides nothing, it says why in one sentence: Agent sees it with what waits for
        Owner, and the retrospective reads it. The same goes for skips Owner decides and
        hand-ins of the staged change. Answers Agent fills in itself are recorded as Agent's, never
        as Owner's.
      - **A skip Owner asks for in advance:** for a skip Owner decides, the reviewer reads Owner's
        words since the work item started, after Owner last decided at that step. Words said before
        the step count only to skip it, and only when Owner names the step by its number and its
        whole name ("skip step 2.2 README"; "skip 2.2" or "skip the README step" don't), which
        Drillmaster checks itself on Owner's own words. They never refuse a skip: Owner is asked at
        the step. The prompt that starts or resumes a work item is not read for it yet: say it once
        the work is under way. Hooks only inform and remind: when something waits for Owner,
        the `UserPromptSubmit` hook reminds Agent that Drillmaster reads Owner's words when
        `work_item_status` is called.
   4. The result shows the next step in full, or where a rejection sends the work back to.
   5. At the end of each work stage, the work item's events are committed and pushed to its own
      branch in the Drillmaster repository.
7. With no work stages yet (workflow `0.0.0`), each work item has one built-in step, `0.1` "do the
   work", a self gate with no rules: **Agent** does its best and hands it in, and **Owner** steps in
   where needed. Owner's inputs are recorded, and the workflow grows from them.
8. **Agent** calls `work_item_deliver` once every gate has passed, with its own post mortem, two or
   three lines: what to keep and what to change. The work item is closed, and its summary is
   Agent's last accepted gate hand-in. **Drillmaster** writes no post mortem: in one small call in
   the background it judges each measure the workflow defines, at the step that should have caught
   each occurrence. A call that fails is tried once more, when the next work item starts or is
   delivered.
   **Agent** calls `work_item_abandon` instead when **Owner** says to end the work item early, with
   a reason and its post mortem: **Drillmaster** reads only whether Owner said it, and the work item
   is closed where it stopped. It keeps its key and counts in no measure.
   One session works on one work item at a time: to take up another, **Agent** delivers it, asks
   **Owner** whether to abandon it, or stops work on it with `work_item_stop`, which keeps it open
   for any session to resume.
9. With Agent's post mortem written and, for a delivered item, its measures judged (or tried
   twice), the work item's branch is squash-merged into the Drillmaster repository's main branch
   as one commit.

**When Owner calls for a retrospective**

10. **Owner** runs `/drillmaster:retrospective`.
11. **Agent** calls `workflow_retrospective`. **Drillmaster** makes no reviewer call: it returns at
    once a summary built from the log, every list capped: the work items delivered, abandoned,
    stopped and open; rejections per step and rule; skips; Owner's words; each workflow version's
    scoreboard and note since the last retrospective, and the current one's; what is staged;
    complaints about its tools; and Agent's post mortems. It changes nothing, and leaves a staged
    change as it is.
12. **Agent** analyses it with **Owner**, as long as Owner wants, digging into the work items behind
    the numbers, and proposes changes. It records its analysis and proposals with
    `workflow_retrospective({retro_id, analysis, proposals})`, which the viewer shows. Then
    **Agent** asks "Shall I open staging?": a yes opens `/drillmaster:stage-workflow-change`, and
    stages no change by itself.

**When Owner changes the workflow**, from a retrospective's proposal or from Owner's own idea, at
any time. It keeps no link to a retrospective.

13. **Owner** runs `/drillmaster:stage-workflow-change`. **Agent** stages each change to the
    Drillmaster workflow that **Owner** asks for or says yes to with `workflow_stage(add)`: one line
    in Owner's words, its purpose, its workflow operations, and what it means for open work items
    (**redo** the steps it touched, or **go through** it at the next step). `patch`, `remove` and
    `show` shape it, and `note` gives the version a note: what Owner expects from it, or what to
    watch. There is one staged change per project, shared by every machine, and
    **Owner** watches the workflow after it, marked, on the viewer's process page.
    **Drillmaster** stages a change only when it finds **Owner** asking for that change to the
    Drillmaster workflow, or saying yes when **Agent** asked ("Do you want to change the Drillmaster
    workflow: ...?"), in Owner's own words; "stage my changes" about files is git's, and stages
    nothing here. A yes stages one change; a line that names several stages each. A refused edit
    waits as Agent's question, on `show` and the process page, until Owner answers. A `rebase` only
    moves references: a change that would do something else is taken out and added again.
14. **Owner** runs `/drillmaster:commit-workflow-changes` when happy with it. **Agent** hands it in
    with `workflow_stage(hand_in)`. **Drillmaster** reviews it (what it sees wrong or missing, the
    open work items it makes wait), reading the note and the current version's scoreboard. **Agent**
    lists every change with the note and the review and asks **Owner** in its own question: "Approve workflow
    0.4.0 (hand-in 4)" or "Send it back". **Owner** approves it by naming the workflow version it
    makes (or its number); a no or a change request sends it back to staging. Any edit after a
    hand-in withdraws it, and an approved hand-in is applied, never handed in again.
15. **Agent** calls `workflow_stage(apply)`. The server applies the approved hand-in as that workflow
    version (major, minor or patch, set by what changed), with its note. The
    version's scoreboard fills as work items are delivered on it. It refuses a hand-in Owner hasn't approved, and one the workflow moved
    under until Agent rebases it. Open work items take it as each change says (below).

```mermaid
sequenceDiagram
    actor Owner
    participant Agent
    participant Hooks
    participant DM as Drillmaster server
    participant Rev as Reviewer (claude -p)

    Owner->>Agent: /setup: objective + measures
    Agent->>DM: workflow_setup
    Hooks->>DM: SessionStart: register session
    DM-->>Agent: brief
    Owner->>Agent: "do KEE-12"
    Hooks->>DM: UserPromptSubmit (work trace)
    Agent->>DM: work_item_start (key, title, labels)
    DM-->>Agent: token, first work step in full
    Hooks->>DM: PostToolUse: bind session
    loop every work step
        Agent->>Agent: does the work
        Hooks->>DM: Pre/PostToolUse (work traces)
        Agent->>DM: work_item_report
        Agent->>DM: work_item_gate
        alt Self gate
            DM-->>Agent: accepted / rejected
        else Drillmaster gate
            DM->>Rev: rules + work reports + work traces
            Rev-->>DM: verdict citing the rule
            DM-->>Agent: accepted / rejected, back_to
        else Owner gate
            DM-->>Agent: pending, what waits for Owner
            Agent->>Owner: the work, asked in Agent's own words
            Owner->>Agent: yes, or no and what to change
            Hooks->>DM: UserPromptSubmit / Stop: Owner's and Agent's words
            Agent->>DM: work_item_status
            DM->>Rev: Owner's words + what Agent said
            Rev-->>DM: accepted or rejected, quoting Owner
            DM-->>Agent: passed, or sent back
        end
    end
    Agent->>DM: work_item_deliver (post mortem)
    DM->>Rev: judge the measures on it
    Owner->>Agent: /retrospective
    Agent->>DM: workflow_retrospective
    DM-->>Agent: a summary built from the log (no reviewer call)
    Agent->>Owner: the summary, its analysis and proposals
    Agent->>DM: workflow_retrospective(retro_id, analysis, proposals)
    Agent->>Owner: Shall I open staging?
    Owner->>Agent: /stage-workflow-change (any time, any session)
    loop staging, over many turns
        Agent->>Owner: Do you want to change the workflow: ...?
        Owner->>Agent: a change Owner agrees
        Agent->>DM: workflow_stage(add, change, purpose, ops, open_items)
        DM->>Rev: did Owner ask for it, in Owner's own words?
        DM-->>Owner: the workflow after it, marked, live on the process page
    end
    Owner->>Agent: /commit-workflow-changes
    Agent->>DM: workflow_stage(hand_in)
    DM->>Rev: the staged change + workflow + measures
    Rev-->>DM: review
    Agent->>Owner: the changes and review; Approve workflow x.y.z (hand-in n)?
    Owner->>Agent: Approve workflow x.y.z (hand-in n)
    Hooks->>DM: PostToolUse: Owner's answer
    Agent->>DM: workflow_stage(show), then apply
    DM->>Rev: Owner's words: was workflow x.y.z approved?
    DM-->>Agent: workflow n+1, with its note
```

## Skills

| Skill | What it does |
|---|---|
| `/drillmaster:concept` | Explains the Drillmaster concept: the philosophy, the chain of command and the workflow. |
| `/drillmaster:setup` | Owner sets the objective, its measures and the Drillmaster repository, and Drillmaster creates workflow `0.0.0`, which holds only that objective. |
| `/drillmaster:open-viewer` | Opens this project's viewer and gives its address as a link, starting the project's server when it isn't running. In the Claude desktop app's Code tab it opens in Claude's own browser pane; elsewhere in your browser. Works in the work folder or a worktree of it. |
| `/drillmaster:work` | How Agent runs a work item with the drillmaster tools: start it by its ticket's key, do each step, report, report its labels, hand in each gate, ask Owner, and deliver it with the post mortem. |
| `/drillmaster:upgrade` | Owner types it to move the project's pin to the version of the plugin the session runs, after updating the plugin everywhere (see Upgrading). |
| `/drillmaster:retrospective` | What has happened since the last retrospective: a summary built from the log, which Agent analyses with Owner, proposing changes and recording its analysis and proposals. It changes nothing, and ends by offering staging. |
| `/drillmaster:stage-workflow-change` | Stages the changes to the Drillmaster workflow that Owner asks for, one yes per change, at any time: from a retrospective's proposal or Owner's own idea. It hands nothing in. |
| `/drillmaster:commit-workflow-changes` | Hands the staged change in, lists every change with the note and Drillmaster's review, and asks Owner to approve the workflow version it makes ("Approve workflow 0.4.0 (hand-in 4)"). Owner's yes applies it as one workflow version. |

The concept lives in [`skills/concept/SKILL.md`](skills/concept/SKILL.md). Everything else in
Drillmaster is built on it.

## The Drillmaster server

`server/` is the npm package `drillmaster`. It is the only thing that stores anything:

- the plugin's MCP server (`drillmaster mcp`) forwards Agent's tool calls to it;
- the hooks send their traces to its REST endpoints.

Every Drillmaster text field is markdown: each tool and schema description says which fields are,
and names, references and values stay plain.

Each project has its own local server, at the Drillmaster version the project pins, so projects
on different versions run side by side and know nothing of each other.

- The MCP server and the hooks read `.drillmaster`, and find the project's server through
  `~/.drillmaster/projects/<project>/daemon.json`.
- When none runs, or one of another version than the plugin's (as after a plugin update), they
  fetch the Drillmaster repository's main and read the pin. The plugin's own build serves every pin
  of its major version that isn't newer than it (0.11.0 serves 0.4.0), and replaces a running
  server of another version. A pin it can't serve (newer, another major, not a version, or older
  than 0.3.0, the first with a server per project) is refused at once, with what to do; no older
  server is used for it. A server that exits while starting is said within seconds.
- While the pin is behind the server's version, the server serves and records, but writes nothing
  to the Drillmaster repository, and workflow changes wait. It reads the pin when it first needs it
  and again after each sync, so a pin another machine moves past it holds its writes too.
- `/drillmaster:upgrade` (the `drillmaster_upgrade` tool) moves the pin to the server's
  version when Owner's latest message is that command; the server pushes what it kept and serves
  on. `drillmaster upgrade` does the same from a terminal, stopping the server first and moving the
  pin only once its process has exited.
- **Where events live (0.25).** The Drillmaster repository is the only lasting store. The server
  keeps each project's events in memory, loaded from its clone of the repository
  (`projects/<project>/repository.git`, one per project on each machine) and its buffer,
  `projects/<project>/events.jsonl`. The buffer keeps only what this machine hasn't pushed yet:
  after each publish, the server fetches, and takes out every event the repository's branches have,
  and every handed-in file whose bytes the repository has (the viewer reads those from the clone).
  It trims only while the pin is its own version, and only while it is the project's server. The
  load reads the clone without network. When it can't read it, the server stores nothing (tools say
  why, and hooks record nothing) and tries again at the next session's start, cloning again if the
  clone is gone. Events of another machine that the repository no longer has stay in the buffer,
  and the SessionStart brief counts them. Two events stored in the same millisecond are ordered by
  writer, file and line, as the repository holds them; the server never gives two of its events the
  same time.
- In a folder without `.drillmaster`, setup is all Drillmaster does. It runs on the plugin's own
  version, and writes `.drillmaster`.
- The REST line between the plugin and the server stays the same across versions. Tool lists and
  results come from the server, so the skills stay generic. Only `viewer_open` and
  `drillmaster_upgrade` are answered by the plugin's own MCP server, so they work whatever version
  the project pins. When no server can serve the project, the plugin's own tool list is given, and
  each tool says why when called.

| MCP tool | What it does |
|---|---|
| `workflow_get` | Describes the workflow: the objective, the work stages and work steps, the rules, the work item labels, the project's key pattern and the current version's scoreboard. |
| `workflow_find` | Returns the parts of the workflow that refs name (`rule pr 1.1`, `step 2.1`, `label ui`, ...) or words find, each with its full text and its links both ways: the steps that check a rule, what reads a label, a step's rules with their text. Takes `refs`, `text` and `version`. |
| `workflow_setup` | Creates workflow `0.0.0`, once per project: the objective, its measures and the Drillmaster repository. |
| `workflow_retrospective` | `{}` returns a summary of what happened since the last retrospective, built from the log, at any time; `{retro_id, analysis, proposals}` records Agent's analysis and proposals; `{retro_id}` reads one back. It changes nothing in the workflow. |
| `workflow_stage` | The staged change to the Drillmaster workflow: `add`, `patch`, `remove` (each only on Owner's own words asking for that change, one yes per change) and `show` its changes, `hand_in` for Drillmaster's review and Owner's approval by the workflow version it makes, `rebase` onto a workflow that moved, `apply` the approved hand-in, `drop` it once Owner says so. |
| `work_item_start` | Starts a work item by its ticket's key, with a title, a description, the labels Agent reports at start and the last stage this session works on (`target_stage`). Returns the token and the first step in full. |
| `work_item_resume` | Takes up an open work item in a later session, by its key or its work item id, through the stage that session works on. Returns a new token and the step to do. |
| `work_item_update` | Changes the work item's key, title or description, saying why. |
| `work_item_skip` | Skips the current step when the workflow marks it skippable; the step says who decides. With labels that make the step not apply, it is skipped by its condition. |
| `work_item_report` | A work report in real time, with files that show it: impediment, better way, decision, question, assumption, required, or an added step after delivery. |
| `work_item_gate` | Hands in the current step's gate, with one self check per rule, the labels Agent reports and files that show the result. Returns the verdict and the next step in full. |
| `work_item_deliver` | Delivers the work item with Agent's workflow post mortem, once every gate has passed. Its summary is the last accepted gate hand-in. |
| `work_item_stop` | Stops work on the work item, with why: the session no longer holds it, and it stays open at its step for any session to resume. Agent decides it; no Owner words are needed. One session works on one work item at a time. |
| `work_item_abandon` | Closes a work item early, by its key or its work item id, once Owner said in Owner's own words to abandon it, with Agent's reason and workflow post mortem. It keeps its key, counts in no measure and can't be resumed. |
| `work_item_status` | Shows where a work item is, its labels and the labels it waits for, its tokens and cost, its working time per step, its measures and Agent's post mortem, with its work reports, work traces, and what waits for Owner; reads Owner's words and records Owner's decisions. Names the work item by Agent's token, or by a key or work item id for any work item of the project, without taking it over. |
| `work_item_find` | Lists the project's work items and finds them by `text`, `keys`, `states`, where they are (`at`), what they wait for (`waiting`) and `labels`, up to `limit`, without a token: the item Owner names by words, a ticket's earlier work, what waits for Owner. |
| `query_logs` | Queries everything Drillmaster recorded, as records, without a token: hand-ins and verdicts, skips, reports, label checks, Owner's words, Agent's messages, tool calls, post mortems, judged measures, tokens, reviewer calls, workflow versions, staging and retrospectives. Filters by kind, work item, step, rule, version, session, time, words and a retrospective's window (`retro`) or items (`retro_items`); views `records`, `counts` and `measures`; answers in pages of at most 40,000 characters. With `artifact: {item, name}` it reads one artifact's content, when the project's committed `.drillmaster` has `"read_artifacts": true`. |
| `viewer_open` | Opens the project's read-only viewer in Owner's browser, or with `system_browser: false` leaves that to Agent (Claude's browser pane), and gives its address, starting the project's server when it isn't running. |
| `drillmaster_upgrade` | Moves the project's pin to the plugin's version when Owner's latest message is `/drillmaster:upgrade`; says what moved or what stands in the way. Answered by the plugin itself. |

Every work tool answers in markdown, for Agent, and with the same data as `structuredContent`. A
call to a tool or a field the tools had before 0.15 is refused with the call to make now.

**Measures.** Drillmaster counts eight measures from the events:
- `gate_rejections_per_item`;
- `review_rounds_per_item`;
- `minutes_per_item`;
- `tool_calls_per_item`;
- `agent_tokens_per_item` and `agent_cost_per_item`: Agent's tokens on the work item up to its
  delivery, every kind, and what they cost in US dollars at list price;
- `drillmaster_tokens_per_item` and `drillmaster_cost_per_item`: the tokens of Drillmaster's
  reviewer calls on the work item, and what they cost.

**Tokens.** After each Stop, SubagentStop and SessionEnd hook, Drillmaster reads what Claude Code's
transcript of the session, and of each of its subagents, added since its last read, and books each
reply's tokens on the work item the session was on at the reply's time (`tokens_used`). Replies
outside work items are not counted, and a reply counts once, however many lines Claude Code writes
for it. Each reviewer call records the tokens it used, a failed one too (`reviewer_used`). Cost is
computed from a price table in the code (`server/src/core/prices.ts`), by model, speed and kind of
token; a model not in it shows "cost not known". A work item started before 0.26.0, one whose
transcript was never read, or one with a reviewer call whose tokens are not known (a timeout) has
no value for the measure that can't be told, and the scoreboard says how many it left out. Agent's
tokens after the delivery are shown on the work item's page apart, and in no measure. The work
items page and `workflow_get` give the project's running total. A session that crashed or ran
while the server was stopped is read at the next session start, if its transcript changed in the
last 7 days.

The workflow defines the others in words, at setup or in a workflow change (`add_measure`,
`change_measure`, `remove_measure`): a name, a definition of what counts as one occurrence, a short
name and a colour for the viewer, and whether the viewer shows it. For example *policy friction*
(PF): Owner caught what a rule should have caught. Drillmaster judges each one in one small call on
every work item delivered from then on, placing each occurrence at the step that should have caught
it, or at none. A measure is never judged on work items delivered before it was defined, so history
stays as it was.

**Scoreboards.** Every workflow version keeps a scoreboard: each measure's mean over the work items
delivered on it, beside the nearest earlier version that has it (and whether a judged measure's
definition changed between them), and the steps where gates sent work back and where the measures'
occurrences fell. Every measure is lower-is-better. `workflow_get` gives the current version's; the
viewer's changes page gives each version's, with its note; a retrospective's summary gives those
applied since the last one.

**Keys.** A work item is found by its ticket's key: a tracker key such as `KEE-2132` (stored in
capitals), a GitHub issue `#12`, or `owner/repo#12`. A project whose keys look different sets its
own pattern in a workflow change (`set_key_pattern`); a new key must then match it whole. A key is
unique among open work items, and its title says what the work item is. Work items started before
0.15 keep the issue they were started with, read as key and title.

**Work item labels** are what Agent reports about a work item, true or false (for example whether
it is a bug, or changes a screen), each defined in the workflow with what it means (`add_label`,
`change_label`, `remove_label`). Agent reports them as a patch with the call that moves the work
item (`labels: {"bug": true}` on `work_item_start`, `work_item_gate` and `work_item_skip`), and
argues them in a decision report, or at start in the description. Drillmaster checks every label a
call adds or changes, as at a Drillmaster gate; when it disagrees, the call is refused with why.
Owner is never asked. Measures can be split by them.

**Conditions.** A stage or step can apply only to some work items, the way a pipeline step's `if`
does: `"if": "ui and not build"`, label names joined with `and`, `or`, `not` and parentheses.
Drillmaster skips it for the others, saying why. A step or stage that can't be told without a label
not reported yet waits for it: results list it under `waiting_for_labels`, and a call that needs it
is refused until Agent sends it. A label Agent changes counts for the steps ahead; the steps passed
stay passed. Conditions written before 0.15 (`kind == 'bug'`) are read as labels.

**Versions** follow semver. A change to the path or its checks (a stage, step, gate or rule
reference, whether a step can be skipped, or when it applies) is major; a change to what Agent is
told (an instruction, a rule's text, a work item label, when a work item updates) is minor; anything
else is a patch. Every event records the workflow and Drillmaster versions it was made under.

**Updates.** A work item runs on the workflow version it started on. A step can allow an update
(`"update": "patch" | "minor" | "major"`): before the step starts, if the latest version differs by
at least that much, the work item moves to it. It keeps every step it passed or skipped that is
unchanged (the step, its stage and the policies of its rules, matched by GUID), and resumes at the
first one that isn't, even an earlier one. So a step added to a stage that is done doesn't call for
a new approval, while a changed step is done again. An Owner gate that Owner already approved, and
that the update sends the work item back through, is a Drillmaster gate from then on: Drillmaster
judges it for Owner, with what Owner approved and what the update changed, and Owner is not asked
again.

**Redo or go through.** Each staged change says what it means for open work items, and the version
records it. A **redo** change updates them as above. A **go-through** change reaches them at their
next step, whatever its update level, except a step marked `"update": "none"`. They keep the steps
they passed, even the ones it changed, and don't go back for a step it added behind them. The
strictest answer wins: a step any redo change touched is redone, and any redo version since the work
item's own makes it wait for a step whose level allows the update, then take every version at once.

**Skippable steps.** A step can be skippable (`"skippable": "self" | "drillmaster" | "owner"`), for
example a production test that not every work item needs. Agent asks with `work_item_skip` at that
step, and the step says who decides. Only the current step can be skipped; there is no late start.
Owner can still decide a skip ahead of time, by naming the step in full: "skip step 2.2 README".

**References.** Every component of a workflow is named the same way everywhere: `step 1.2`,
`stage 1`, `rule pr 1.1`, `policy pr`, `label bug`, and `tool work_item_deliver` for Drillmaster's
own tools. Where a field fixes the kind, it is left out (`"step": "1.2"`). Behind each is a GUID
that stays with the component across versions, so its history can be followed.

**Tool capture.** The `PostToolUse` hook sees what Agent's commands print. By default a trace keeps
the last 20 lines, redacted. The workflow's `tool_captures` rules say what to keep of a shell
command (Bash or PowerShell) instead: `{"name": "tests", "command": "npm (run )?test", "keep":
"|~ `^# (pass|fail) ` | pattern `# <what> <count>`"}`. `command` is a regular expression, and
`keep` a pipeline in a subset of the log pipeline of Grafana Loki's
[LogQL](https://grafana.com/docs/loki/latest/logql/): line filters (`|=`, `!=`, `|~`, `!~`), the
parsers `json`, `logfmt`, `pattern` and `regexp`, field filters (`| count > 0`) and `line_format`.
When a rule keeps nothing, the trace keeps the last 20 lines and says the rule found nothing. A
gate's record links the traces at its step whose captures kept output, and a Drillmaster gate
review sees them. Agent keeps full agency: nothing is run for it. A workflow change adds, changes
and removes the rules, which start empty.

**Owner inputs.** Owner's chat prompts are Owner inputs. Each belongs to what it leads to: one after
which Agent calls `work_item_start` or `work_item_resume` starts or resumes that work item, one
after which Agent calls `workflow_setup`, `workflow_retrospective` or `workflow_stage` belongs to the
dialogue about the workflow, and any other to the work item
the session is on. One that Drillmaster read as Owner accepting a question is a decision, not
friction. The measures the workflow defines are judged from them, with the rest of the
work item's trace.

A workflow that names `owner_friction_per_item` keeps it as a measure it defines, judged like any
other. Complaints about Drillmaster's own tools, from Agent's post mortems and impediments, show
per tool, newest first.

**Upgrading to 0.24.** The project's log loads as it is, but what earlier versions kept that 0.24
no longer does shows nowhere: workflow experiments and their verdicts, retrospectives with findings
and plans, Drillmaster's post mortems, its grouping of complaints and the friction it judged before
0.4. A hand-in that planned an experiment is withdrawn: hand the staged change in again. The
measures Drillmaster judged on earlier work items keep counting.

On workflow `0.0.0` there are no gates, so Owner often steps in after delivery. Agent first asks
Owner "fix it now, or create a separate issue?". A fix done now is reported as an `added_step` against the same work item. It's
the only report allowed after delivery, and the work item's page in the viewer shows it.

Each work gate is judged by the level of the chain of command it belongs to:
- **Self gate:** Agent's own self check decides it at once.
- **Drillmaster gate:** a headless `claude -p` reviewer judges it. It gets the rules, the new and
  past work reports, and the work traces. It runs with no tools and no MCP, and needs no API key.
- **Owner gate:** it stays pending until Owner decides it in Owner's own words, read by the same
  reviewer: an acceptance passes it, a no sends it back. Agent can't answer for Owner: answers
  Agent fills in to an AskUserQuestion are recorded as Agent's words.

The hooks (`hooks/hooks.json`) record every action, every Owner prompt, and what Agent says to
Owner (its message at the end of each turn, and the questions it asks in AskUserQuestion) as a work
trace, with secrets redacted. They
cover SessionStart, UserPromptSubmit, PreToolUse, PostToolUse, PostToolUseFailure (a tool call
that failed, such as a red test run), Stop, SubagentStop and SessionEnd. A project
without a workflow is never traced.

The plugin runs the server from `server/bundle/`, a build committed with the code, so a
marketplace install works as it is: no npm install, no build. To load the plugin from a clone
instead:

```
claude --plugin-dir <path to this repo>
```

The CLI:

```
drillmaster open-viewer   # this project's viewer in your browser (in Claude: /drillmaster:open-viewer)
drillmaster upgrade   # pin the project to this Drillmaster (in Claude: Owner types /drillmaster:upgrade)
drillmaster init --objective "<Owner's objective>" --measure gate_rejections_per_item --repository <git url> [--folder <name>]
drillmaster inspect [--json]
```

## The viewer

Each project's server also serves a read-only web viewer of that project at its own address,
on a port that changes from run to run. To open it, type `/drillmaster:open-viewer` in a Claude
session in the work folder or a worktree of it, or run `drillmaster open-viewer` there. Both start
the project's server when it isn't running and give the address. In the Claude desktop app's Code
tab the viewer opens in Claude's own browser pane, beside the chat; anywhere else, and when the
pane can't open it, in your browser. `DRILLMASTER_BROWSER=none` gives only the address. Each page answers one question for Owner:
- **Workflow** (it opens here): the pipeline, where the work items are, and where each measure the
  workflow shows happened, as a pill in its colour with its short name and count (`PF 2`). The
  overview comes first; scrolling brings in each stage's steps.
- **Process**: the workflow to read, in one centred column. A numbered "Stages" list at the top
  names every stage and its purpose; below it, each stage is a filled band ("open all steps") over
  an outline of closed three-line steps showing the gate symbol, plain-text caption, policy counts,
  and step icons (explained in the page's key and on hover/focus). Opening a step reveals two
  stacked markdown blocks: "What it does" and "Policies its work must meet", with numbered clauses
  in the left margin, a "Checked by ..." line under each rule, and a pinned reading line while
  scrolling through long steps. When a change is staged, a single line at the top summarizes it with
  "the changes" disclosure and a "now" / "after the change" switch.
- **A work item** (`#` find in the header, or a box on the Workflow page): its route through the
  workflow, what it skipped and why, and each occurrence of a shown measure at the step that should
  have caught it. A step opens one level at a time: what happened, the evidence, every tool call.
- **Work items**: every work item, latest first.
- **Changes**: each change to the workflow, the measure before and after, and whether the change
  was significant.
- **Complaints**: what to fix next in Drillmaster itself: its tools, most complained about first,
  each with its biggest problem.

Add `?at=<time>` to any page to see it as it was then. The server pushes each stored event to the
open pages (server-sent events, `GET /api/projects/<id>/stream`), so they follow a live session at
once; while the stream is down they refresh every few seconds.

It's a React app in `server/viewer/` with a token-driven design, recorded in
[DESIGN.md](DESIGN.md):
- `styles/tokens.stylex.ts` holds the design tokens (StyleX `defineVars`).
- `ui/` holds the primitives, styled only from those tokens.
- `views/` composes the primitives into pages.

The accepted mocks each page was built from are in [docs/design/](docs/design/).

`npm run build` builds the viewer into `server/dist/viewer`.

`DRILLMASTER_HOME` sets where the server keeps its port file, its local event log and its clone
of each project's Drillmaster repository. It defaults to `~/.drillmaster`.

## The Drillmaster repository

Everything of Drillmaster lives in a separate, private git repository, named at setup: the
Drillmaster repository. Each project has a folder in it, so one repository can hold several
projects. Its main branch is the source of truth.

The work repository holds only `.drillmaster`, committed with the code:
`{"drillmaster_repository": "<git url>", "folder": "<name>"}`. Without it a folder isn't traced.
`"read_artifacts": true` in it lets Agent read artifacts' content with `query_logs`; only the
committed value counts, and it is off by default. Owner decides it.

Under `<folder>/` in the Drillmaster repository:

| Path | What it is |
|---|---|
| `drillmaster.json` | The pin: the Drillmaster version the project runs on, and the repository's layout (`"layout": 2`). |
| `workflows/<version>.json` | Every version of the workflow, in full. The highest is the current one. |
| `workflow/<writer>.jsonl` | The project's start and every workflow change, each naming its version's file. |
| `retrospectives/<retro_id>/<writer>.jsonl` | A retrospective: its summary, and Agent's analysis and proposals. |
| `owner/<writer>.jsonl` | Drillmaster's questions to Owner, Owner's comments, and Drillmaster's reading of Owner's words. |
| `sessions/<writer>.jsonl` | Every session that started, and where its Claude Code transcript is on the machine that ran it. |
| `traces/<yyyy-mm-dd>/<writer>.jsonl` | Work traces with no work item, by the day (UTC) they happened. |
| `staged/<writer>.jsonl` | The staged change's events, apart from the workflow, so staging never clashes with what applies. |
| `drillmaster/<writer>.jsonl` | Drillmaster's own judgements with no work item (none since 0.24; older logs may hold some), the tokens of its reviewer calls, and reads of transcripts that found nothing to count. |
| `items/<work_item_id>/events/<writer>.jsonl` | A work item's events. |
| `items/<work_item_id>/traces/<writer>.jsonl` | A work item's work traces. |
| `items/<work_item_id>/artifacts/` | The files Agent handed in with its reports and gates, such as screenshots, each named `<event id>-<name>`. |

An event with a work item always goes to its item. In the repository, a workflow event names its
version's file (`workflow_file`) instead of holding the workflow; the import puts it back.

- A workflow change is pushed to main first, and applies only once the push succeeded. When another
  machine changed the workflow first, nothing applies: Agent rebases the staged change onto it, and
  hands it in again.

- A work item's events go on its own branch (`drillmaster/<work_item_id>`), committed and pushed at
  the end of each work stage.
- Once the work item is complete (closed, Agent's post mortem written and, if delivered, its
  measures judged or tried twice), its branch is
  squash-merged into main as one commit, and deleted.
- Each Drillmaster server writes its own event files (`<writer>.jsonl`), so pushes from several
  machines never conflict. Version files are shared: they are only ever added, never rewritten.
- A server writes only to a repository whose layout it knows. One in a newer layout gets nothing
  from it (no publish, workflow push or pin) and isn't read; the events stay on the machine and the
  SessionStart brief says the repository needs a newer Drillmaster. A pin can't go back before
  0.10.0, the first version that knows layout 2.
- A repository in the layout before 0.10.0 (`workflow.json`, `project/<writer>.jsonl`,
  `items/<work_item_id>/<writer>.jsonl`) moves on its own: the first publish marks it
  `"layout": 2`, and each server's next publish writes its events in the new layout and deletes its
  own old files in the same commit. Start a new Claude Code session on every machine after
  upgrading, so no older server keeps writing.
- The server writes through its own bare clone with git plumbing, so it never checks anything out,
  and pushes in the background. A failing push shows in the SessionStart brief.
- Another machine with the same `.drillmaster` picks the project up from the repository.
- Since 0.25, an event leaves a machine's buffer once the repository has it, on main or on its
  item's branch. One narrow case: when another machine merges and deletes an item's branch without
  events this machine pushed to it after that machine's last fetch, they stay on this machine's
  branch in its clone, and its next publish puts them on main. They are lost only if the clone is
  deleted first.

Trace output can hold secrets: tokens and well-known secret formats are redacted, but the
Drillmaster repository must still be private.

## Development

```
cd server
npm test            # unit, api, mcp and hooks layers (CI)
npm run typecheck
claude plugin validate ..

npm run build && npm run test:viewer                               # the viewer in a real browser (Playwright)
npm run build && DRILLMASTER_PLUGIN_TESTS=1 npm run test:plugin   # real Claude Code, scripted reviewer
npm run sim -- test/sim/scenarios/export-features.json --owner llm # an agent plays Owner
```

After changing the server or the viewer, run `npm run bundle` in `server/` and commit
`server/bundle/`: it is what the plugin runs, the server and its dependencies in a few files, with
the viewer beside them. CI fails when the committed bundle wasn't built from the current sources,
and `test/mcp/marketplace-install.test.ts` installs the plugin the way the marketplace does and
starts it.

To try a branch in real Claude Code without touching your own projects, make a sandbox: a
throwaway project with its own Drillmaster home and repository, on this checkout's plugin build.

```
node server/scripts/sandbox.mjs create <dir> [--worktree] [--plain] [--seed]   # project, a worktree of it, a plain folder, a seed workflow
node server/scripts/sandbox.mjs start <dir> [--where project|worktree|plain] [--continue] [--reviewer <value>]
node server/scripts/sandbox.mjs stop <dir>     # stops the sandbox project's server
node server/scripts/sandbox.mjs remove <dir>   # stops it and deletes the sandbox
```

`start` runs `claude --plugin-dir <this checkout>` in the sandbox, with the real reviewer
(`claude`) unless `--reviewer` says otherwise; with `--reviewer none` nothing can be staged, since
only the reviewer reads Owner's words. Run `npm run bundle` first when the server changed. `remove` deletes
only a folder `create` made.

`--seed` gives the sandbox project a workflow to change: workflow 1.0.0 from
`server/scripts/sandbox-seed.json` (plan, build and deliver, with rules, a label and a tool
capture). It goes through the plugin's own tools and hooks, as a dialogue would: staged, handed in,
approved by "Sandbox seed: yes to hand-in 1" and applied. The hand-in is reviewed by the real
reviewer (`claude`, or `--reviewer <value>`), so seeding takes about half a minute.

The plugin's own MCP server is declared in `.claude-plugin/plugin.json`. The root `.mcp.json` is
for development only: it adds the Playwright MCP, so a Claude Code session in this repo can check
the viewer interactively.

The simulated-Owner harness and its scenarios are described in
[`server/test/sim/README.md`](server/test/sim/README.md).
