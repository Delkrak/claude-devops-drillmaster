# Blind read of the Workflow page

A fresh agent reads the screens `screens.spec.ts` saves, and nothing else: no code, no HTML, no page
text. Run `npx playwright test --grep @screens` first; the screens land in `test-results/screens/`.
Compare its answers with the truth below, and with the same read of the accepted mock,
`docs/design/workflow.html`.

## Prompt

> You are a first-time user testing a web page. You get four screenshots taken top to bottom as you
> scroll the page once: `workflow-0-landing.png` (when the page opens), then `workflow-1-scrolled.png`,
> `workflow-2-scrolled.png` and `workflow-3-scrolled.png` (the bottom). Use the Read tool on exactly
> these files and nothing else. The page shows the current status of the pipeline an AI agent's work
> items go through.
>
> Answer briefly, marking each answer SURE or GUESS:
> 1. Your first glances when the page opens, in order, and why each caught your eye.
> 2. What the page tells you, stage by stage: where work is in progress right now, and what it waits for.
> 3. What the stop shapes mean, and what the marks beside them tell you.
> 4. Where the work items are, and where the person had to step in.
> 5. What pulls attention without mattering, what matters but is easy to miss, and what is confusing.

## The truth at the mock's moment (2026-11-20T19:10:16.785Z, workflow 2.1.0)

- One work item in progress, #5, waiting at step 4.4, which Drillmaster reviews; 4 reviews passed there.
- 4 work items delivered.
- Owner stepped in 2 times, both after delivery; no friction inside a stage.
- Splits: 2.1 (bugs) or 2.2 (features, Owner approves); 4.2 (features) or 4.3 (bugs).

## The process page and the after view (`process-closed-*.png`, `process-open-*.png`, `process-reading-*.png`, `process-staged-*.png`, `process-staged-open-1440.png`)

The same agent reads the screens of the demo project's process page at 1440px and 800px wide: closed
by default, one step opened (and scrolled to show the pinned reading line), and with a staged change
(closed and with "the changes" disclosure + changed step opened), with this prompt:

> Answer briefly, SURE or GUESS:
> 1. What does each stage do, and how?
> 2. What does "run the tests" do in full, and which policies and rules must its work meet?
> 3. While scrolled down inside "run the tests", can you still tell which stage and step you are reading?
> 4. In the staged screens, what is planned, which steps are added, changed or moved, and whether it is approved?
> 5. Is a stage easy to tell from a step at a glance?

The truth:

- Two stages listed in "Stages" at the top (no steps in the list): stage 1 `build` ("the change works
  and says what it does") with closed steps 1.1 `run the tests` (`test, 5 rules`) and 1.2 `describe
  the PR` (`pr, 4 rules`); stage 2 `review` ("Owner accepts the change") with closed step 2.1
  `Owner approves` (`pr, 1 rule`).
- Opening `run the tests` shows two stacked markdown blocks: "What it does" (a paragraph, a 4-item
  ordered list with inline code and bold `not`, and a closing paragraph) and "Policies its work must
  meet" under sentence-case `test`, with 5 numbered clauses (`test 1.1` through `test 1.5`), each
  with a heavier first sentence and a dim `Checked by ...` line beneath.
- Scrolled down inside `run the tests`, the pinned reading line under the 52px header reads
  `1 build > 1.1 run the tests`.
- Staged: 2 changes to workflow 1.0.0, making 2.0.0 (major), not handed in yet, with a single-line
  bar, `"the changes"` disclosure, and `"now"` / `"after the change"` switch. Opening `"the changes"`
  lists `"lint first"` (go through) and `"test twice"` (redo), staged outside a retrospective. Step
  1.1 `lint` is marked `NEW` (`no policy`), 1.2 `run the tests` carries two marks `CHANGED` and
  `MOVED FROM 1.1` (and when opened shows `Run npm test twice.` above `WAS` with the old text struck
  through), and 1.3 `describe the PR` carries `MOVED FROM 1.2`.
- Stages have the only filled band on the page with large dim numbers; steps are three-line rows
  separated by hairlines, and the key names only the symbols drawn on the page.
