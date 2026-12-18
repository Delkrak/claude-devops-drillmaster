# Plans

Every plan Owner approved, kept as it was approved. A plan's build order is marked with each
phase's commit when the phase is done, and the status below follows.

| Round | Plan | Status | Commits |
|---|---|---|---|
| 1 | [round-1.md](round-1.md): build the plugin around the concept | built, except publishing to npm (phase 7) | c9ac3d8..2bf4e17 |
| 2 | [round-2.md](round-2.md): what the simulations taught us | built, local | 5f0ccb1..50bc9ba |
| 3 | [round-3.md](round-3.md): what reviewing round 2 decided | built, local | d733b35..42d2693 |
| 4 | [round-4.md](round-4.md): what the round-3 feedback decided | built, local; the viewer for people is left for a later round | e393637..957a20b |
| 5 | [round-5.md](round-5.md): a viewer built from stories, checked by blind agents | built, local | |
| 6 | [round-6.md](round-6.md): custom measures, judged in Drillmaster's post mortem | built, merged (PR #6) | 3d390c6..ba2086a |
| 7 | [round-7.md](round-7.md): a retrospective discussed first, applied as one plan | built | 2b737e8.. |
| 8 | [round-8.md](round-8.md): Owner's acceptance counts without the AskUserQuestion tool (issue #9) | built | 302162c.. |
| 9 | [round-9.md](round-9.md): Drillmaster only informs; Owner decides in Owner's own words, both ways (issue #16) | built, merged (PR #17) | |
| 10 | [round-10.md](round-10.md): stage a large workflow change as a dialogue; read every step's process and rules on the workflow page (issues #11, #12) | built, PR #24 | e207a2f.. |
| 11 | [round-11.md](round-11.md): a slash command that opens this project's viewer (issue #18) | built, PR #19 | 17e56e8.. |
| 12 | [round-12.md](round-12.md): the Drillmaster repository broken up much more (issue #22) | built | 6016c2d.. |
| 13 | [round-13.md](round-13.md): upgrading a project to a newer Drillmaster in one go (issue #7) | built, PR #29 (stacked on #28) | b7a0542.. |
| 14 | [round-14.md](round-14.md): a workflow change is staged only when Owner asked for that change (issue #27) | built | |
| 15 | [round-15.md](round-15.md): every Drillmaster text field is markdown, and the tool descriptions say so (issues #32, #31) | built | |
| 16 | [round-16.md](round-16.md): a skip Owner asks for in advance counts, when it names the step in full (issue #15) | built, PR #34 (stacked on #33) | 366ae77.. |
| 17 | [round-17.md](round-17.md): the API cleaned up; a work item is found by its key (issue #39) | built | 86dd6c8.. |
| 19 | [round-19.md](round-19.md): the repository is claude-drillmaster, the plugin is drillmaster (issue #43) | built, PR #47 (stacked on #45) | 49881a8.. |
| 20 | [round-20.md](round-20.md): a work item that was abandoned ends early, with a reason and a post mortem (issue #44) | built, merged (PR #51) | |
| 21 | [round-21.md](round-21.md): MCP tools for agents to find work items and the parts of the workflow, and to read any work item (issue #46) | built, in review (PR #53) | |
| 22 | [round-22.md](round-22.md): one server claims a project's daemon.json, every time (issue #52) | built (0.20.0) | |
| 23 | [round-23.md](round-23.md): /drillmaster:open-viewer opens the viewer in Claude's browser pane when it can (issue #42) | built, PR stacked on #53 (0.19.0) | |
| 24 | [round-24.md](round-24.md): one session works on one work item at a time; work_item_stop releases it (issue #54) | built, PR against main as 0.21.0 | |
| 25 | [round-25.md](round-25.md): each project's events and state are kept in memory, not replayed on every call (issue #59) | built, PR stacked on #60 (0.22.0) | |
| 26 | [round-26.md](round-26.md): changing the workflow is its own flow, stage then commit, apart from the retrospective (issue #64) | built, PR against main (0.23.0) | |
| 27 | [round-27.md](round-27.md): measures per workflow version, a lighter retrospective and short post mortems (issue #66) | built, in review (0.24.0) | |
| 28 | [round-28.md](round-28.md): the Drillmaster repository is the only store; the local log buffers what isn't pushed yet (issue #68) | built, PR against main (0.25.0) | |
| 29 | [round-29.md](round-29.md): token usage and cost per work item, for Agent and for Drillmaster (issue #69) | built (0.26.0), PR against #68's branch | |
| 30 | [round-30.md](round-30.md): every stop is the server's own and waits for it to exit; a lock a killed git left is named (its repair is issue #76); the pin notice is kept (follow-ups to PR #70) | merged, PR #75 (0.26.1); tests that held only on a quiet machine, PR #81 (0.28.1); a late pin notice an import could lose, and two tests that failed on Windows CI, follow-up PR (0.28.2) | |
| 31 | [round-31.md](round-31.md): everything Drillmaster records can be queried by Agent, for the retrospective (issue #74) and working time and tokens per step | built (0.27.0), PR stacked on #75 | |
