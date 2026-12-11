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

## The process page and the after view (`staged-0-band.png`, `staged-1-step.png`, `process-0-now.png`)

The same agent reads the three screens of the demo project's process page, the first two with a
change staged and the third switched to the workflow now, with this prompt:

> The page now shows a change to the pipeline that is planned but not made. Answer briefly, SURE or
> GUESS: 1. What the planned change is, and why. 2. Which steps it adds, changes or moves. 3. Whether
> it is approved, and what has to happen before it is. 4. In the second screen, what "run the tests"
> asks the agent to do, what changes in it, and which rule it is checked by. 5. In the third screen,
> how many stages and steps the workflow has now.

The truth:

- Two changes staged on workflow 1.0.0, making 2.0.0 (major), outside a retrospective: "lint first"
  (open work items go through) and "test twice" (open work items redo it).
- Step 1.1 "lint" is new; "run the tests" moved from 1.1 to 1.2 and changed; "describe the PR" moved
  from 1.2 to 1.3.
- Not handed in yet, so Owner has not been asked: Agent hands it in, and Owner approves it by naming
  the hand-in.
- "run the tests" runs npm test twice; before, it wrote a test and ran npm test until green (struck
  through). Its rule is test 1.1, the tests run green before a PR, verified by the test output.
- Now: two stages, build (run the tests, describe the PR) and review (Owner approves).
