# How work is done in this repository

One GitHub issue at a time, from refinement to a PR that Owner merges.

## Refinement: plan, review, ask, repeat

Before anything is built, the issue is refined into a plan, and the plan is reviewed until a
reviewer is happy with it:

1. **Listen first.** Read the issue and the code it touches. Ask Owner the design questions the
   issue doesn't settle, each with a recommendation.
2. **Write the plan** as the next free round in `docs/plans/` (check `docs/plans/README.md` and
   the open PRs' plans for the number), and add its row to `docs/plans/README.md`.
3. **Have an independent review agent review the plan** against the issue and the code it will
   build on: holes, unsound or unspecified details, wrong claims about the code, missing tests,
   and the verification. Give it the plan and the code, not your conclusions.
4. **Check its findings** in the code yourself. Fold in the ones that hold, and say why for any
   you drop.
5. **Ask Owner the follow-up questions** the review raised, each with a recommendation, and fold in
   the answers.
6. **Repeat 3 to 5** until the reviewer says it is happy with the plan.
7. **Then ask Owner to approve the plan.** Say what the reviews changed. Nothing is built before
   Owner approves.

## Plans

Every item of a plan (each decision, build step and verification) starts with a status square:

- 🟥 not built, and already in a version of the plan Owner has seen;
- 🟧 not built, and new or changed since the version Owner last saw;
- 🟩 built.

The legend sits at the top of the plan, and the squares follow the work. Plan files are ASCII with
LF line endings, except for the squares.

## Building and shipping

- Tests first. Before every push: `npm run typecheck`, `npm test`, the viewer tests when the viewer
  changed, and `npm run bundle` (the bundle is committed, and CI checks its fingerprint). Bump the
  version as the releases do.
- A failing test is fixed at its cause and proven by repeated runs, never just rerun.
- PRs that touch the same code or version are stacked with `gh stack`: base on the branch below,
  `gh stack link`, and check the stack page lists the PR. When a lower PR changes, merge it up.
- Never rebase or force-push. Never merge: Owner merges, bottom-up.
- End with a test guide and a sandbox for Owner (`server/scripts/sandbox.mjs`, with
  `--reviewer claude`). Never touch a real project or Owner's real `~/.drillmaster`.
