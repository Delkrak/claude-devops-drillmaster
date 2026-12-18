import { expect, test, type Page } from '@playwright/test'
import { RUN_VIEWER_PORT, STAGELESS_VIEWER_PORT, VIEWER_PORT } from './port.js'
import { DEMO_DIR } from './global-setup.js'

const RUN_VIEWER = `http://127.0.0.1:${RUN_VIEWER_PORT}`
/** The moment the accepted mock shows: docs/design/workflow.html. */
const MOCK_MOMENT = '2026-11-20T19:10:16.785Z'

const servedProject = async (page: Page, server: string) => ((await (await page.request.get(`${server}/api/served`)).json()) as { project: string }).project
const walkStepRow = (page: Page, name: string) => page.locator('li').filter({ has: page.getByTestId('walk-step').filter({ hasText: name }) })
const routeStepRow = (page: Page, name: string) => page.locator('li').filter({ has: page.getByRole('button', { name, exact: true }) })

test('opens on the Workflow page of the one project its server serves, and no other', async ({ page, request }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/#\/p\/gates-demo-[0-9a-f]+\/workflow$/)
  await expect(page.getByTestId('workflow-overview')).toBeVisible()
  const runProject = await servedProject(page, RUN_VIEWER)
  expect((await request.get(`/api/projects/${runProject}/workflow`)).status()).toBe(404)
})

test('lands on the overview collapsed; clicking a stage or expand all opens steps inline', async ({ page }) => {
  await page.goto(`${RUN_VIEWER}/`)
  await expect(page.getByTestId('workflow-overview')).toBeInViewport()
  await expect(page.getByTestId('stage-row')).toHaveCount(5)
  await expect(page.getByTestId('walk-step')).toHaveCount(0)
  await page.getByTestId('stage-row').first().click()
  await expect(page.getByTestId('walk-step')).toHaveCount(1)
  await page.getByTestId('toggle-all-stages').click()
  await expect(page.getByTestId('toggle-all-stages')).toHaveText('collapse all')
  await expect(page.getByTestId('stage-expanded')).toHaveCount(5)
})

test("shows the recorded run at the mock's moment: #5 at Drillmaster's review, 4 delivered, the measures where they happened", async ({ page }) => {
  const project = await servedProject(page, RUN_VIEWER)
  await page.goto(`${RUN_VIEWER}/#/p/${project}/workflow?at=${MOCK_MOMENT}`)
  const overview = page.getByTestId('workflow-overview')
  await expect(overview.getByTestId('item-box')).toHaveAttribute('data-tip', '1 work item here now: #5')
  await expect(overview.getByTestId('delivered')).toHaveAttribute('data-tip', '4 work items delivered')
  await expect(overview.getByTestId('measure-pill')).toHaveText(['PF 2', 'PC 1', 'PC 1'])
  await expect(overview.getByTestId('measure-pill').first()).toHaveAttribute('data-tip', 'policy friction 2 times in this stage. policy friction: Owner caught what a rule should have caught.')
  await expect(overview.getByTestId('no-step-row').getByTestId('measure-pill')).toHaveText('PC 1')
  await expect(page.getByTestId('key')).toContainText('process friction')
  await overview.getByTestId('stage-row').nth(3).click()
  const review = walkStepRow(page, 'have the change reviewed')
  await expect(review.getByTestId('stop')).toHaveAttribute('data-kind', 'review')
  await expect(review.getByTestId('item-box')).toHaveAttribute('data-tip', '1 work item here now: #5')
  await expect(review.getByTestId('reviews-passed')).toHaveText('4')
})

test('explains a symbol when the pointer rests on it and shows only on-screen symbols in the key', async ({ page }) => {
  const project = await servedProject(page, RUN_VIEWER)
  await page.goto(`${RUN_VIEWER}/#/p/${project}/workflow?at=${MOCK_MOMENT}`)
  await expect(page.getByTestId('key')).not.toContainText('Owner approves')
  await page.getByTestId('stage-row').nth(1).click()
  const spec = walkStepRow(page, 'write the spec')
  await spec.getByTestId('stop').hover()
  // The recorded run's old condition kind == 'feature' reads as its label, tagged.
  await expect(page.getByTestId('tip')).toHaveText('Owner approves it: #feature')
  await expect(page.getByTestId('key')).toContainText('Owner approves')
  await page.getByTestId('stage-row').nth(3).click()
  await expect(page.getByTestId('key')).toContainText('Drillmaster reviews')
})

test("shows the demo's work sent back by Drillmaster, the item at Owner's gate, and the measure Drillmaster judged", async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('workflow-overview').getByTestId('measure-pill')).toHaveAttribute('data-tip', /^missed docs once in this stage\. missed docs: /)
  await page.getByTestId('toggle-all-stages').click()
  await expect(walkStepRow(page, 'describe the PR').getByTestId('reviews-sent-back')).toHaveText('1↩')
  await expect(walkStepRow(page, 'Owner approves').getByTestId('item-box')).toHaveAttribute('data-tip', '1 work item here now: #2: JSON export')
})

test('follows a live session: a new work item appears as waiting and turns active once a report arrives', async ({ page, request }) => {
  await page.goto('/')
  const firstStage = page.getByTestId('stage-row').first()
  await expect(firstStage.getByTestId('item-box')).toHaveCount(0)
  const started = await request.post(`http://127.0.0.1:${VIEWER_PORT}/tools/call`, { data: { project: DEMO_DIR, name: 'work_item_start', arguments: { key: '#3', title: 'live', description: 'started while the viewer is open' } } })
  const token = ((await started.json()) as { structuredContent?: { agent_token?: string } }).structuredContent?.agent_token
  await expect(firstStage.getByTestId('item-box')).toHaveAttribute('data-state', 'waiting', { timeout: 10_000 })
  await expect(firstStage.getByTestId('item-box')).toHaveAttribute('data-tip', '1 work item waiting to start build: #3: live')
  await expect(page.getByTestId('key')).toContainText('waiting to start')
  if (token) {
    await request.post(`http://127.0.0.1:${VIEWER_PORT}/tools/call`, { data: { project: DEMO_DIR, name: 'work_item_report', arguments: { token, kind: 'assumption', text: 'live report started work' } } })
    await expect(firstStage.getByTestId('item-box')).toHaveAttribute('data-state', 'active', { timeout: 10_000 })
    await expect(firstStage.getByTestId('item-box')).toHaveAttribute('data-tip', '1 work item here now: #3: live')
  }
})

test('opens a stage popup from the stage label and steps between adjacent stages', async ({ page }) => {
  await page.goto(`${RUN_VIEWER}/`)
  await page.getByRole('button', { name: 'open stage 2, refine' }).click()
  const popup = page.getByTestId('stage-popup')
  await expect(popup).toBeVisible()
  await expect(popup).toContainText('Stage 02 · refine')
  await popup.getByTestId('stage-popup-next').click()
  await expect(popup).toContainText('Stage 03 · build')
  await popup.getByTestId('stage-popup-prev').click()
  await expect(popup).toContainText('Stage 02 · refine')
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('stage-popup')).toHaveCount(0)
})

test('names a past moment and its workflow, with the way back to now; live names nothing', async ({ page }) => {
  const project = await servedProject(page, RUN_VIEWER)
  await page.goto(`${RUN_VIEWER}/#/p/${project}/workflow?at=${MOCK_MOMENT}`)
  await expect(page.getByTestId('moment')).toHaveText('20 Nov, 19:10 UTC · workflow 2.1.0')
  await page.getByRole('link', { name: 'now' }).click()
  await expect(page.getByTestId('workflow-overview')).toBeVisible()
  await expect(page.getByTestId('moment')).toHaveCount(0)
})

test('says conditions as compact chips with the full sentence on hover', async ({ page }) => {
  await page.goto(`${RUN_VIEWER}/`)
  await page.getByTestId('toggle-all-stages').click()
  await expect(walkStepRow(page, 'find the cause').getByTestId('step-note')).toHaveText('#bug')
  const docsNote = walkStepRow(page, 'document it for users').getByTestId('step-note')
  await expect(docsNote).toHaveText('#featureor#user_visible')
  await expect(docsNote).toHaveAttribute('data-tip', 'only when #feature or #user_visible')
})

const workItemId = async (page: Page, issue: string) => {
  const project = await servedProject(page, RUN_VIEWER)
  const items = ((await (await page.request.get(`${RUN_VIEWER}/api/projects/${project}/work-items`)).json()) as { items: { issue: string; work_item_id: string }[] }).items
  return { project, id: items.find((item) => item.issue === issue)!.work_item_id }
}
const routeStep = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const DELIVERED_2 = 'delivered 20 Nov, 18:56'

test('opens a work item on its route: lit where it went, faded where it skipped, each measure at the step that should have caught it', async ({ page }) => {
  const { project, id } = await workItemId(page, '#2')
  await page.goto(`${RUN_VIEWER}/#/p/${project}/items/${id}`)
  await expect(page.getByTestId('item-state')).toHaveText(DELIVERED_2)
  await expect(routeStepRow(page, '2.2 write the spec').getByTestId('stop')).toHaveAttribute('data-reached', 'skipped')
  await expect(routeStepRow(page, '2.2 write the spec').getByTestId('step-note')).toHaveText('#feature')
  await expect(routeStepRow(page, '2.2 write the spec')).toContainText('skipped')
  await expect(routeStepRow(page, '4.4 have the change reviewed').getByTestId('reviews-passed')).toBeVisible()
  await expect(routeStepRow(page, '3.1 reproduce the bug with a failing test').getByTestId('measure-pill')).toHaveText('PF 1')
  await expect(page.getByTestId('route-end').getByTestId('no-step')).toHaveText('PC 1')
  await expect(page.getByTestId('key')).not.toContainText('sent back')
  // Measures card shows canonical working time and opens the cost/tokens breakdown modal on click.
  await expect(page.getByTestId('item-measures')).toBeVisible()
  await expect(page.getByTestId('item-measure-minutes')).toContainText(/\d+[smh]/)
  // A recorded run from before Drillmaster counted tokens (issue #69): the modal says why it has none.
  await page.getByTestId('item-measure-cost').click()
  await expect(page.getByTestId('item-tokens-agent')).toHaveText('Agent: no transcript read')
  await expect(page.getByTestId('item-tokens-partial')).toHaveText('partial: started before Drillmaster 0.26.0')
  await page.keyboard.press('Escape')
})

test('drills into a step in the unified step modal: what happened, then the evidence, then every tool call', async ({ page }) => {
  const { project, id } = await workItemId(page, '#2')
  await page.goto(`${RUN_VIEWER}/#/p/${project}/items/${id}`)
  await routeStep(page, '3.1 reproduce the bug with a failing test').click()
  const popup = page.getByTestId('step-popup')
  await expect(popup).toBeVisible()
  const detail = popup.getByTestId('step-detail')
  await expect(detail).toContainText('policy friction')
  await expect(detail).toContainText('Show me the actual failing test output')
  await expect(detail).toContainText('why it counts')
  await expect(detail).toContainText("passed · Agent's own check")
  await expect(detail).not.toContainText('Agent checked rule')
  await detail.getByRole('button', { name: 'the evidence ›' }).click()
  await expect(detail).toContainText('Agent checked rule test 1.2')
  await expect(detail).toContainText('test totals, as the tool printed them')
  await detail.getByRole('button', { name: 'every tool call · 3 ›' }).click()
  await expect(detail.getByTestId('call')).toHaveCount(3)
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('step-popup')).toHaveCount(0)
})

test('shows a work item in flight at a past moment: where it is, and what it does there', async ({ page }) => {
  const { project, id } = await workItemId(page, '#5')
  await page.goto(`${RUN_VIEWER}/#/p/${project}/items/${id}?at=${MOCK_MOMENT}`)
  await expect(page.getByTestId('item-state')).toHaveText('in progress at have the change reviewed')
  await expect(page.getByTestId('moment')).toHaveText('20 Nov, 19:10 UTC · workflow 2.1.0')
  await expect(page.getByTestId('here')).toHaveAttribute('data-tip', '#5 is here now')
  await expect(routeStepRow(page, '4.3 show the bug is fixed').getByTestId('step-note')).toHaveText('#bug')
  await expect(routeStepRow(page, '4.3 show the bug is fixed')).toContainText('skipped')
  await routeStep(page, '4.4 have the change reviewed').click()
  await expect(page.getByTestId('step-popup')).toContainText('Agent is working on this step')
})

test('finds a work item by its key from the header, a bare number being #n, and says when there is none', async ({ page }) => {
  await page.goto(`${RUN_VIEWER}/`)
  const find = page.getByLabel('find a work item by its key or id')
  await find.fill('2')
  await find.press('Enter')
  await expect(page.getByTestId('item-state')).toHaveText(DELIVERED_2)
  await find.fill('99')
  await find.press('Enter')
  await expect(page.getByText('no #99')).toBeVisible()
})

test('finds a work item by its key or by its wi_ id', async ({ page }) => {
  await page.goto('/')
  const items = ((await (await page.request.get(`/api/projects/${await servedProject(page, `http://127.0.0.1:${VIEWER_PORT}`)}/work-items`)).json()) as { items: { key: string; work_item_id: string }[] }).items
  const find = page.getByLabel('find a work item by its key or id')
  await find.fill('#2')
  await find.press('Enter')
  await expect(page.getByTestId('item-key')).toHaveText('#2')
  await find.fill(items.find((item) => item.key === '#1')!.work_item_id)
  await find.press('Enter')
  await expect(page.getByTestId('item-key')).toHaveText('#1')
  await find.fill('KEE-12')
  await find.press('Enter')
  await expect(page.getByText('no KEE-12')).toBeVisible()
})

test('opens work items from the Workflow page: one goes straight to it, several give a short list', async ({ page }) => {
  const project = await servedProject(page, RUN_VIEWER)
  await page.goto(`${RUN_VIEWER}/#/p/${project}/workflow?at=${MOCK_MOMENT}`)
  await page.getByTestId('workflow-overview').getByTestId('item-box').click()
  await expect(page.getByTestId('item-state')).toHaveText('in progress at have the change reviewed')
  await page.keyboard.press('Escape')
  await page.getByTestId('workflow-overview').getByTestId('measure-pill').first().click()
  const picker = page.getByTestId('picker')
  await expect(picker.getByRole('menuitem')).toHaveText(['#1', '#2'])
  await picker.getByRole('menuitem', { name: '#2' }).click()
  await expect(page.getByTestId('item-state')).toHaveText(DELIVERED_2)
})

test('lists the work items latest first, with where each is and how often each measure happened', async ({ page }) => {
  const project = await servedProject(page, RUN_VIEWER)
  await page.goto(`${RUN_VIEWER}/#/p/${project}/items`)
  const rows = page.getByTestId('item-row')
  await expect(rows).toHaveCount(8)
  await expect(page.getByTestId('project-tokens')).toContainText('Tokens on ')
  await expect(rows.first()).toContainText('#8')
  await expect(rows.filter({ hasText: '#2' })).toContainText('totalUnits(rows) in src/summary.js')
  const second = rows.filter({ hasText: '#2' })
  await expect(second.getByTestId('measure-pill')).toHaveText(['PF 1', 'PC 1'])
  await second.click()
  await expect(page.getByTestId('item-state')).toHaveText(DELIVERED_2)
})

test('lists the changes to the workflow, numbers first, and opens one to why it was made and what it changed', async ({ page }) => {
  const project = await servedProject(page, RUN_VIEWER)
  await page.goto(`${RUN_VIEWER}/#/p/${project}/workflow`)
  await page.getByRole('link', { name: 'changes' }).click()
  const changes = page.getByTestId('change')
  await expect(changes).toHaveCount(3)
  await expect(page.getByTestId('changes-header')).toContainText('your step-ins per work item · lower is better')
  // Each version's scoreboard headline, before and after, and how many items it rests on: no experiment verdict (issue #66).
  await expect(changes.getByTestId('measure')).toHaveText(['0→0', '1→0', '1→–'])
  await expect(changes.getByTestId('verdict')).toHaveText(['2 items so far', '2 items so far', 'no items yet'])
  await expect(changes.nth(1).getByTestId('verdict')).toHaveAttribute('data-tip', 'owner_friction_per_item: 0 over 2 items · 1 on 1.0.0, over 2 items')
  await changes.nth(1).getByRole('button').click()
  const detail = page.getByTestId('change-detail')
  await expect(detail).toContainText('quote the failing test output')
  await expect(detail).not.toContainText(/hypothesis|experiment|Removes the friction from #2/)
  await expect(detail).toContainText('changedstep 3.1reproduce the bug with a failing test')
})

test("ranks Drillmaster's tools by complaints, and opens one to every complaint with its work item", async ({ page }) => {
  const project = await servedProject(page, RUN_VIEWER)
  await page.goto(`${RUN_VIEWER}/#/p/${project}/workflow`)
  await page.getByRole('link', { name: 'complaints' }).click()
  const groups = page.getByTestId('complaint-group')
  // Agent's complaints only, newest first, with no old grouping or Drillmaster post mortem (issue #66).
  await expect(groups.getByTestId('heard')).toHaveText(['2', '1', '1'])
  await expect(groups.last()).toContainText('no step covers it')
  await groups.first().getByRole('button').click()
  const complaints = page.getByTestId('complaints')
  await expect(complaints.getByTestId('problem')).toHaveCount(0)
  await expect(complaints.getByRole('link')).toHaveText(['#3', '#2'])
  await complaints.getByRole('link', { name: '#2' }).first().click()
  await expect(page.getByTestId('item-state')).toHaveText(DELIVERED_2)
})

test('explains a mark reached with the keyboard', async ({ page }) => {
  const project = await servedProject(page, RUN_VIEWER)
  await page.goto(`${RUN_VIEWER}/#/p/${project}/workflow?at=${MOCK_MOMENT}`)
  await page.getByTestId('workflow-overview').getByTestId('item-box').focus()
  await expect(page.getByTestId('tip')).toHaveText('1 work item here now: #5')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Overview')
})

const openProcess = async (page: Page) => {
  await page.goto('/')
  await page.getByRole('navigation', { name: 'pages' }).getByRole('link', { name: 'process' }).click()
  await expect(page.getByRole('link', { name: 'process' })).toHaveAttribute('aria-current', 'page')
}

test('the menu names every page and marks the one shown', async ({ page }) => {
  await page.goto('/')
  const menu = page.getByRole('navigation', { name: 'pages' })
  await expect(menu.getByRole('link')).toHaveText(['overview', 'process', 'policies', 'work items', 'changes', 'complaints', 'settings'])
  await expect(menu.getByRole('link', { name: 'overview' })).toHaveAttribute('aria-current', 'page')
})

test('the process action bar Go to menu lists stages and clicking one scrolls to it', async ({ page }) => {
  await openProcess(page)
  await page.getByTestId('action-bar-goto').click()
  const menu = page.getByTestId('action-bar-goto-menu')
  await expect(menu).toBeVisible()
  // The measures, then each stage.
  await expect(menu.getByRole('menuitem')).toHaveCount(3)
  await expect(menu.getByRole('menuitem').first()).toContainText('Measures')
  await expect(menu).toContainText('build')
  await expect(menu).toContainText('review')
  await menu.getByRole('menuitem', { name: /review/ }).click()
  await expect(page.getByRole('region', { name: 'stage 2, review' })).toBeInViewport()
})

test('a closed step shows its plain-text caption and the policies that apply, and opens to markdown and numbered clauses', async ({ page }) => {
  await openProcess(page)
  // Every step is closed by default.
  await expect(page.getByTestId('step-process')).toHaveCount(0)

  const runTests = page.getByTestId('step-line').filter({ hasText: 'run the tests' })
  await expect(runTests.getByTestId('step-caption')).toHaveText('Write a test for the change, then run npm test until it is green.')
  await expect(runTests.getByTestId('step-applies')).toHaveText('test, 5 rules')
  await expect(runTests.locator('[data-fact=label]')).toHaveCount(0)
  // A step whose condition reads labels explains them on its condition chip tooltip without a duplicate reads pill.
  const ownerApproves = page.getByTestId('step-line').filter({ hasText: 'Owner approves' })
  await expect(ownerApproves.locator('[data-fact=label]')).toHaveCount(0)
  await expect(ownerApproves.getByTestId('step-note')).toHaveAttribute(
    'data-tip',
    /Whether it applies reads the labels #large \(The change touches several files\.\) and #docs \(Users see the change, so it needs user docs\.\)/,
  )

  const describePr = page.getByTestId('step-line').filter({ hasText: 'describe the PR' })
  await expect(describePr.getByTestId('step-caption')).toHaveText('Write the PR description: what changed and why.')
  await expect(describePr.getByTestId('step-applies')).toHaveText('pr, 4 rules')
  await expect(describePr.getByRole('img', { name: 'Drillmaster reviews it' })).toBeVisible()

  // Open via keyboard Enter, verify markdown blocks, reports section, and clause numbers.
  await describePr.getByRole('button').first().focus()
  await page.keyboard.press('Enter')
  await expect(describePr.getByRole('button').first()).toHaveAttribute('aria-expanded', 'true')
  const processBlock = describePr.getByTestId('step-process')
  await expect(processBlock).toContainText('Instruction')
  await expect(describePr.getByTestId('step-reports')).toHaveText('ReportsPR text')
  await expect(processBlock.locator('ul li')).toHaveCount(3)
  await expect(processBlock.locator('code')).toHaveText('Closes #n')

  const policiesBlock = describePr.getByTestId('step-policies')
  await expect(policiesBlock.getByTestId('policy-name')).toHaveText('Policy: pr')
  const rules = policiesBlock.getByTestId('rule')
  await expect(rules).toHaveCount(4)
  await expect(rules.first().getByTestId('rule-number')).toHaveText('§1.1')
  await expect(rules.first()).toContainText('the PR says what it changes. The first sentence names the change')
  await expect(rules.first().getByTestId('rule-checked-by')).toHaveText('✓ reading the PR description')

  // Open run the tests too (more than one step may stay open), check ordered list & strong markdown.
  await runTests.getByRole('button').click()
  await expect(runTests.getByTestId('step-process').locator('ol li')).toHaveCount(4)
  await expect(runTests.getByTestId('step-process').locator('strong')).toHaveText('not')
  await expect(runTests.getByTestId('rule')).toHaveCount(5)
  await expect(runTests.getByTestId('rule').first().getByTestId('rule-number')).toHaveText('§1.1')
})

test('open all steps in the action bar opens every step and closes them again', async ({ page }) => {
  await openProcess(page)
  const build = page.getByRole('region', { name: 'stage 1, build' })
  const review = page.getByRole('region', { name: 'stage 2, review' })
  await page.getByRole('button', { name: 'open all steps' }).click()
  await expect(build.getByTestId('step-process')).toHaveCount(2)
  await expect(review.getByTestId('step-process')).toHaveCount(1)
  await page.getByRole('button', { name: 'close all steps' }).click()
  await expect(build.getByTestId('step-process')).toHaveCount(0)
  await expect(review.getByTestId('step-process')).toHaveCount(0)
})

test('the pinned reading line names the open step once its head has scrolled out', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 })
  await openProcess(page)
  const runTests = page.getByTestId('step-line').filter({ hasText: 'run the tests' })
  await runTests.getByRole('button').click()
  await expect(page.getByTestId('reading-line')).toHaveCount(0)
  // Scroll down to the last rule of run the tests so the step head leaves the viewport.
  await runTests.getByTestId('rule').last().scrollIntoViewIfNeeded()
  await expect(page.getByTestId('reading-line')).toBeVisible()
  await expect(page.getByTestId('reading-line')).toContainText('1 build')
  await expect(page.getByTestId('reading-line')).toContainText('1.1 run the tests')
})

test('the process page shows no tool captures, has a key for drawn symbols only, and uses sand only for Owner approvals', async ({ page }) => {
  await openProcess(page)
  await expect(page.getByTestId('tool-captures')).toHaveCount(0)
  const key = page.getByTestId('process-key')
  await expect(key).toBeVisible()
  await expect(key).toContainText('always')
  await expect(key).toContainText('Owner approves')
  await expect(key).toContainText('Drillmaster reviews')
  // No conditional step is drawn on the demo workflow, so 'if' is omitted from the key.
  await expect(key.locator('[data-key-symbol=if]')).toHaveCount(0)

  // Meaning-Only Colour Rule: no element uses sand except the Owner approval diamond and its key entry.
  const sandViolations = await page.evaluate(() => {
    const SAND = 'rgb(180, 83, 9)'
    const violations: string[] = []
    for (const el of document.querySelectorAll('*')) {
      if (el.closest('[data-kind="approve"]') || el.closest('[data-key-symbol="approve"]')) continue
      const cs = getComputedStyle(el)
      const props = [cs.color, cs.backgroundColor, cs.borderTopColor, cs.borderRightColor, cs.borderBottomColor, cs.borderLeftColor, cs.fill, cs.stroke]
      if (props.some((value) => value === SAND)) {
        violations.push(`${el.tagName}:${el.getAttribute('data-testid') ?? el.textContent?.slice(0, 30)}`)
      }
    }
    return violations
  })
  expect(sandViolations).toEqual([])
})

test('a step named in the process page address opens and scrolls into view', async ({ page }) => {
  await openProcess(page)
  const project = await servedProject(page, `http://127.0.0.1:${VIEWER_PORT}`)
  const data = (await (await page.request.get(`/api/projects/${project}/workflow`)).json()) as { stages: { steps: { guid: string; name: string }[] }[] }
  const ownerStep = data.stages[1]!.steps[0]!
  await page.goto(`/#/p/${project}/process?step=${encodeURIComponent(ownerStep.guid)}`)
  const stepEl = page.locator(`#step-${ownerStep.guid}`)
  await expect(stepEl.getByTestId('step-process')).toBeVisible()
  await expect(stepEl).toBeInViewport()
})

test('the process page shows a staged change as one line, marks closed steps, shows removed steps without live numbers, and reveals Was only when opened', async ({ page, request }) => {
  await openProcess(page)
  await expect(page.getByTestId('staged-band')).toHaveCount(0)
  const stage = (args: Record<string, unknown>) => request.post(`http://127.0.0.1:${VIEWER_PORT}/tools/call`, { data: { project: DEMO_DIR, name: 'workflow_stage', arguments: args } })
  // A yes stages one change: Owner asks for each.
  const yes = () => request.post(`http://127.0.0.1:${VIEWER_PORT}/hooks/UserPromptSubmit`, { data: { project: DEMO_DIR, payload: { session_id: 'demo', prompt: 'change the workflow so' } } })
  await yes()
  await stage({
    action: 'add',
    change: 'lint first',
    purpose: 'Owner fixed lint by hand',
    ops: [{ op: 'add_step', stage: '1', after: '0', step: { name: 'lint', instruction: 'Run the linter.', gate: 'self', rules: [], report: [] } }],
    open_items: 'go_through',
  })
  await yes()
  await stage({
    action: 'add',
    change: 'test twice',
    purpose: 'a flaky test slipped through',
    ops: [{ op: 'change_step', step: '1.2', instruction: 'Run npm test twice.' }],
    open_items: 'redo',
  })
  await yes()
  await stage({
    action: 'add',
    change: 'drop describe PR',
    purpose: 'merged into another step',
    ops: [{ op: 'remove_step', step: '1.3' }],
    open_items: 'go_through',
  })
  // The note on the version (issue #66).
  await stage({ action: 'note', text: 'fewer lint fixes by hand' })
  try {
    const band = page.getByTestId('staged-band')
    await expect(band).toContainText('Staged: 3 changes to workflow 1.0.1, making 2.0.0 (major)')
    await expect(band.getByTestId('staged-approval')).toHaveText('Not handed in yet')
    // Switch order: "now" first, "after the change" second, with "after the change" active.
    const switchButtons = band.getByRole('group', { name: 'which workflow the page shows' }).getByRole('button')
    await expect(switchButtons).toHaveText(['now', 'after the change'])
    await expect(switchButtons.nth(1)).toHaveAttribute('aria-pressed', 'true')
    // Disclosure is closed by default, opens on click.
    await expect(band.getByTestId('staged-change')).toHaveCount(0)
    await band.getByRole('button', { name: 'the changes' }).click()
    await expect(band.getByTestId('staged-change')).toHaveCount(3)
    await expect(band.getByTestId('staged-change').first()).toHaveText('lint first: Owner fixed lint by hand (major; open work items go through)')
    await expect(band.getByTestId('staged-note')).toContainText('fewer lint fixes by hand')
    // Changing the workflow keeps no link to a retrospective, so the band names none (issue #64).
    await expect(band).not.toContainText(/retrospective|retro_/)

    const step = (name: string) => page.getByTestId('step-line').filter({ hasText: name })
    await expect(step('lint').getByTestId('step-mark')).toHaveText(['new'])
    await expect(step('lint').getByTestId('step-applies')).toHaveCount(0)
    // A step that changed and moved shows its struck-through old ref (1.1) and inline diff even while closed.
    await expect(step('run the tests')).toContainText('1.2')
    await expect(step('run the tests')).toContainText('1.1')
    await expect(step('run the tests')).toContainText('Run npm test twice.')
    await expect(step('run the tests')).toContainText('Write a test for the change')
    // Opening reveals the full step process with the inline diff.
    await step('run the tests').getByRole('button').first().click()
    await expect(step('run the tests').getByTestId('step-process')).toContainText('Run npm test twice.')
    await expect(step('run the tests').getByTestId('step-process')).toContainText('Write a test for the change')
    // Opening a step with no policy omits the empty policies block.
    await step('lint').getByRole('button').click()
    await expect(step('lint').getByTestId('step-policies')).toHaveCount(0)

    // A removed step keeps its place with struck-through ref 1.2 and does not open.
    const removed = page.getByTestId('step-removed')
    await expect(removed).toHaveCount(1)
    await expect(removed).toContainText('1.2')
    await expect(removed).toContainText('describe the PR')
    await expect(removed.getByRole('button')).toHaveCount(0)

    // Switching to "now" removes every mark and removed step.
    await band.getByRole('button', { name: 'now' }).click()
    await expect(step('lint')).toHaveCount(0)
    await expect(page.getByTestId('step-mark')).toHaveCount(0)
    await expect(page.getByTestId('step-removed')).toHaveCount(0)
  } finally {
    await yes()
    await stage({ action: 'remove', n: 3 })
    await yes()
    await stage({ action: 'remove', n: 2 })
    await yes()
    await stage({ action: 'remove', n: 1 })
  }
  await expect(page.getByTestId('staged-band')).toHaveCount(0)
})

test("the process page shows Agent's question to stage a change, in sand, while nothing is staged", async ({ page, request }) => {
  await openProcess(page)
  const stage = (args: Record<string, unknown>) => request.post(`http://127.0.0.1:${VIEWER_PORT}/tools/call`, { data: { project: DEMO_DIR, name: 'workflow_stage', arguments: args } })
  const yes = () => request.post(`http://127.0.0.1:${VIEWER_PORT}/hooks/UserPromptSubmit`, { data: { project: DEMO_DIR, payload: { session_id: 'demo', prompt: 'change the workflow so' } } })
  const lintFirst = { action: 'add', change: 'lint first', purpose: 'Owner fixed lint by hand', ops: [{ op: 'add_step', stage: '1', after: '0', step: { name: 'lint', instruction: 'Run the linter.', gate: 'self', rules: [], report: [] } }], open_items: 'go_through' }
  // Owner has not asked for it since the last staged edit: it waits as Agent's question.
  await stage(lintFirst)
  try {
    const asked = page.getByTestId('asked-band')
    await expect(asked.getByTestId('asked-question')).toHaveText('Do you want to change the Drillmaster workflow: lint first?')
    await expect(asked).toContainText("waits for Owner's words; nothing is staged yet")
    await expect(asked).toContainText('Its purpose: Owner fixed lint by hand')
    await expect(asked.getByTestId('asked-does')).toContainText('new step 1.1 "lint"')
    await expect(asked).toHaveCSS('border-top-color', 'rgb(180, 83, 9)')
    await expect(page.getByTestId('staged-band')).toHaveCount(0)
    // Owner's yes stages it at the next workflow_stage call, and the question goes.
    await yes()
    await stage({ action: 'show' })
    await expect(page.getByTestId('staged-band')).toBeVisible()
    await expect(asked).toHaveCount(0)
  } finally {
    await yes()
    await stage({ action: 'remove', n: 1 })
  }
  await expect(page.getByTestId('staged-band')).toHaveCount(0)
})

test('the workflow overview stays an overview: no steps in full, and no staged change', async ({ page, request }) => {
  const stage = (args: Record<string, unknown>) => request.post(`http://127.0.0.1:${VIEWER_PORT}/tools/call`, { data: { project: DEMO_DIR, name: 'workflow_stage', arguments: args } })
  const yes = () => request.post(`http://127.0.0.1:${VIEWER_PORT}/hooks/UserPromptSubmit`, { data: { project: DEMO_DIR, payload: { session_id: 'demo', prompt: 'change the workflow so' } } })
  await yes()
  await stage({ action: 'add', change: 'lint first', purpose: 'Owner fixed lint by hand', ops: [{ op: 'add_step', stage: '1', after: '0', step: { name: 'lint', instruction: 'Run the linter.', gate: 'self', rules: [], report: [] } }], open_items: 'go_through' })
  try {
    await page.goto('/')
    await expect(page.getByTestId('workflow-overview')).toBeVisible()
    await expect(page.getByTestId('staged-band')).toHaveCount(0)
    await expect(page.getByTestId('step-process')).toHaveCount(0)
    await expect(walkStepRow(page, 'lint')).toHaveCount(0)
  } finally {
    await yes()
    await stage({ action: 'remove', n: 1 })
  }
})

test('the policies page reads cleanly by policy group, folds out rule details, filters, and links back to process', async ({ page }) => {
  await page.goto(`${RUN_VIEWER}/`)
  await page.getByRole('navigation', { name: 'pages' }).getByRole('link', { name: 'policies' }).click()
  await expect(page.getByRole('link', { name: 'policies' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByTestId('policies-page')).toBeVisible()
  await expect(page.getByTestId('policy-card')).toHaveCount(5)
  // Details are folded in by default so the page reads like a clean document.
  await expect(page.getByTestId('policy-rule-detail')).toHaveCount(0)
  // Opening a rule reveals Verified by, Checked at step links, and Rule History.
  await page.getByTestId('policy-rule').first().click()
  const detail = page.getByTestId('policy-rule-detail').first()
  await expect(detail).toBeVisible()
  await expect(detail.getByTestId('rule-checked-by')).toContainText('npm test totals')
  await detail.getByRole('button', { name: /history of/i }).click()
  await expect(page.getByTestId('step-history-modal')).toBeVisible()
  await expect(page.getByTestId('step-history-modal')).toContainText('Rule History')
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('step-history-modal')).toHaveCount(0)
  // Filter narrows matching policies and clears cleanly on Escape.
  const filter = page.getByTestId('policies-filter')
  await filter.fill('handover')
  await expect(page.getByTestId('policy-card')).toHaveCount(1)
  await filter.press('Escape')
  await expect(page.getByTestId('policy-card')).toHaveCount(5)
  // Clicking a Checked at step link opens that exact step on the Process page.
  await detail.getByRole('link', { name: /run the full suite/i }).click()
  await expect(page).toHaveURL(/\/process\?step=/)
  await expect(page.getByTestId('step-process')).toHaveCount(1)
})

test('overhaul: objective, measure cards, trends, unified step & stage modals, retrospectives, history, and filters work end to end', async ({ page, request }) => {
  // 1. Overview shows project objective, measure cards, trends, and unified step popup modal in place.
  await page.goto(`${RUN_VIEWER}/`)
  await expect(page.getByTestId('project-objective')).toContainText('fix bugs')
  await expect(page.getByTestId('measure-cards')).toBeVisible()
  await expect(page.getByTestId('measure-trends')).toBeVisible()
  await page.getByTestId('stage-row').first().click()
  await page.getByTestId('walk-step').filter({ hasText: 'write down what is wrong or wanted' }).click()
  await expect(page.getByTestId('step-popup')).toBeVisible()
  await expect(page.getByTestId('step-popup-instruction')).toContainText('Read the issue')
  await page.getByTestId('step-popup-process-link').click()
  await expect(page).toHaveURL(/\/process\?step=/)
  await expect(page.getByTestId('step-process')).toHaveCount(1)

  // 2. Process step history modal & quick filter work cleanly.
  await page.getByTestId('step-history-button').click()
  await expect(page.getByTestId('step-history-modal')).toBeVisible()
  await expect(page.getByTestId('step-history-modal')).toContainText('versions')
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('step-history-modal')).toHaveCount(0)
  const filter = page.getByTestId('process-filter')
  await filter.fill('review')
  await expect(page.getByTestId('step-line')).toHaveCount(1)
  await filter.press('Escape')
  await expect(page.getByTestId('step-line').first()).toBeVisible()

  // 3. Work item route opens the unified step modal with rules and process link.
  const { project, id } = await workItemId(page, '#2')
  await page.goto(`${RUN_VIEWER}/#/p/${project}/items/${id}`)
  await routeStep(page, '3.1 reproduce the bug with a failing test').click()
  await expect(page.getByTestId('step-popup')).toContainText('Instruction')
  await page.getByTestId('step-popup-process-link').click()
  await expect(page).toHaveURL(/\/process\?step=/)

  // 4. Work items list filters by status and search text.
  await page.goto(`${RUN_VIEWER}/#/p/${project}/items`)
  await expect(page.getByTestId('items-header')).toBeVisible()
  await page.getByTestId('items-filter').getByRole('button', { name: /active/ }).click()
  await expect(page.getByTestId('item-row')).toHaveCount(0)
  await page.getByTestId('items-filter').getByRole('button', { name: /all/ }).click()
  await page.getByLabel('filter work items').fill('CSV')
  await expect(page.getByTestId('item-row')).toHaveCount(1)

  // 5. Changes detail shows the version's scoreboard, link to workflow, and Retrospectives tab:
  // this run's retrospectives are all from before 0.24, so the tab shows none (issue #66).
  await page.goto(`${RUN_VIEWER}/#/p/${project}/changes`)
  await page.getByTestId('change').nth(1).getByRole('button').click()
  await expect(page.getByTestId('change-detail')).not.toContainText('hypothesis')
  await expect(page.getByTestId('change-detail').getByTestId('scoreboard-measure').first()).toBeVisible()
  await page.getByTestId('changes-tabs').getByRole('tab', { name: /retrospectives/ }).click()
  await expect(page.getByText('No retrospectives have been run yet.')).toBeVisible()
  await expect(page.getByTestId('retro-card')).toHaveCount(0)
  await page.getByTestId('changes-tabs').getByRole('tab', { name: /workflow changes/ }).click()
  await page.getByTestId('change-workflow-link').click()
  await expect(page).toHaveURL(/\/process\?at=/)

  // 6. Left rail shows a quiet staged dot on Process from Workflow while a change is staged.
  const stage = (args: Record<string, unknown>) => request.post(`http://127.0.0.1:${VIEWER_PORT}/tools/call`, { data: { project: DEMO_DIR, name: 'workflow_stage', arguments: args } })
  const yes = () => request.post(`http://127.0.0.1:${VIEWER_PORT}/hooks/UserPromptSubmit`, { data: { project: DEMO_DIR, payload: { session_id: 'demo', prompt: 'change the workflow so' } } })
  await yes()
  await stage({ action: 'add', change: 'lint first', purpose: 'Owner fixed lint by hand', ops: [{ op: 'add_step', stage: '1', after: '0', step: { name: 'lint', instruction: 'Run the linter.', gate: 'self', rules: [], report: [] } }], open_items: 'go_through' })
  try {
    await page.goto('/')
    await expect(page.getByTestId('nav-staged-dot')).toHaveAttribute('data-tone', 'bone')
  } finally {
    await yes()
    await stage({ action: 'remove', n: 1 })
  }
})

// Issue #39: a work item is named by its key and title; its labels are what Agent reported, checked by Drillmaster.
const demoItem = async (page: Page, key: string) => {
  const project = await servedProject(page, `http://127.0.0.1:${VIEWER_PORT}`)
  const items = ((await (await page.request.get(`/api/projects/${project}/work-items`)).json()) as { items: { key: string; work_item_id: string }[] }).items
  return { project, id: items.find((item) => item.key === key)!.work_item_id }
}

test('lists work items by key and title, with the labels each reported true, and filters by key, title or id', async ({ page }) => {
  const { project, id } = await demoItem(page, '#2')
  await page.goto(`/#/p/${project}/items`)
  const row = page.getByTestId('item-row').filter({ hasText: 'JSON export' })
  await expect(row.getByTestId('item-row-key')).toHaveText('#2')
  await expect(row.getByTestId('item-row-title')).toHaveText('JSON export')
  await expect(row.getByTestId('item-row-labels')).toHaveText('#small#docs')
  await page.getByLabel('filter work items').fill('json')
  await expect(page.getByTestId('item-row')).toHaveCount(1)
  await page.getByLabel('filter work items').fill(id)
  await expect(page.getByTestId('item-row').getByTestId('item-row-key')).toHaveText(['#2'])
  await page.getByLabel('filter work items').fill('#1')
  await expect(page.getByTestId('item-row').getByTestId('item-row-title')).toHaveText(['CSV export'])
})

test("shows a work item's key and title, every label as reported or not, and Drillmaster's label checks with the refusals", async ({ page }) => {
  const { project, id } = await demoItem(page, '#1')
  await page.goto(`/#/p/${project}/items/${id}`)
  await expect(page.getByTestId('item-key')).toHaveText('#1')
  await expect(page.getByTestId('item-title')).toHaveText('CSV export')
  const labels = page.getByTestId('item-label')
  await expect(labels).toHaveText(['#smalltrue', '#largefalse', '#docstrue', '#breakingnot reported'])
  await expect(labels.last()).toHaveAttribute('data-value', 'not reported')
  await expect(labels.last()).toHaveAttribute('data-tip', '#breaking: not reported. The change breaks something users rely on.')
  const records = page.getByTestId('label-record')
  await expect(records).toHaveCount(0)
  await page.getByRole('button', { name: 'label checks · 4 ›' }).click()
  await expect(records.getByTestId('label-record-head')).toHaveText(['Drillmaster disagreed · at 1.1', 'Drillmaster agreed · at 1.1', 'refused: label not reported · at 1.2', 'Drillmaster agreed · at 1.2'])
  await expect(records.first()).toContainText('#small true, #large false')
  await expect(records.first()).toContainText('The change touches src/csv.js and its test: two files.')
  await expect(records.nth(2)).toContainText('#docs')
  await expect(records.nth(2)).toContainText('Step "Owner approves" needs it to tell whether it applies.')
})

test("shows a start's label check on the work item it started", async ({ page }) => {
  const { project, id } = await demoItem(page, '#2')
  await page.goto(`/#/p/${project}/items/${id}`)
  await page.getByRole('button', { name: 'label checks · 2 ›' }).click()
  await expect(page.getByTestId('label-record-head')).toHaveText(['Drillmaster agreed · at start', 'Drillmaster agreed · at 1.2'])
})

test('shows the files Agent handed in with a step, and with a report', async ({ page }) => {
  const { project, id } = await demoItem(page, '#1')
  await page.goto(`/#/p/${project}/items/${id}`)
  await routeStep(page, '2.1 Owner approves').click()
  const handedIn = page.getByTestId('step-detail').getByTestId('handed-in-artifacts')
  await expect(handedIn.getByRole('link')).toHaveText('after.png ↗')
  await expect(handedIn.getByRole('img', { name: 'after.png' })).toBeVisible()
  expect((await page.request.get((await handedIn.getByRole('link').getAttribute('href'))!)).status()).toBe(200)
  await page.keyboard.press('Escape')
  await routeStep(page, '1.1 run the tests').click()
  const detail = page.getByTestId('step-detail')
  await detail.getByRole('button', { name: 'assumption ›' }).click()
  await expect(detail.getByTestId('report-artifacts').getByRole('link')).toHaveText('sample.csv ↗')
  await detail.getByRole('button', { name: 'decision ›' }).click()
  await expect(detail).toContainText('small: src/csv.js and its test are one change.')
  await page.keyboard.press('Escape')
  // The delivery keeps no files of its own now: they went with the hand-in and the report.
  await page.getByTestId('delivered').click()
  await expect(page.getByTestId('delivery-detail')).toContainText('CSV export with a header line')
  await expect(page.getByTestId('delivery-detail').getByRole('button', { name: /^artifacts/ })).toHaveCount(0)
})

test("shows a work item's tokens: Agent's by model and kind, Drillmaster's calls, and the reply after the delivery apart (issue #69)", async ({ page }) => {
  const { project, id } = await demoItem(page, '#1')
  await page.goto(`/#/p/${project}/items/${id}`)
  await page.getByTestId('item-measure-cost').click()
  await expect(page.getByTestId('item-tokens-agent')).toContainText('Agent: 44.4k tokens · $0.0375')
  await expect(page.getByTestId('item-tokens-agent-line')).toHaveText('claude-opus-5-5: 1 reply, input 12, output 840, cache read 41,000, cache write 5m 2,500 · $0.0375')
  await expect(page.getByTestId('item-tokens-after')).toContainText('Agent after the delivery, in no measure: 43.1k tokens')
  // The demo's reviewer is scripted: its calls cost nothing.
  await expect(page.getByTestId('item-tokens-drillmaster')).toContainText(/Drillmaster: 0 tokens · \$0\.0000 · \d+ reviewer calls/)
  await expect(page.getByTestId('item-tokens-partial')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.getByTestId('open-timeline-btn').click()
  await expect(page.getByText('estimated from the text')).toBeVisible()
})

test("names the project's key format on the Settings page: its own pattern, else the built-in formats", async ({ page }) => {
  await page.goto('/')
  await page.getByRole('navigation', { name: 'pages' }).getByRole('link', { name: 'settings' }).click()
  const keyFormat = page.getByTestId('key-format')
  await expect(keyFormat.locator('code')).toHaveText('#[1-9]\\d*')
  await expect(keyFormat).toContainText('New work item keys must match this custom pattern.')
  await expect(keyFormat.getByTestId('key-format-mark')).toHaveCount(0)
  await page.goto(`${RUN_VIEWER}/`)
  await page.getByRole('navigation', { name: 'pages' }).getByRole('link', { name: 'settings' }).click()
  await expect(keyFormat).toContainText('Built-in formats')
  await expect(keyFormat).toContainText('Accepts a tracker key such as KEE-12, or a GitHub issue: #12 or owner/repo#12.')
})

test('the process page marks the key pattern when a staged change changes it', async ({ page, request }) => {
  await openProcess(page)
  await expect(page.getByTestId('key-format')).toHaveCount(0)
  const stage = (args: Record<string, unknown>) => request.post(`http://127.0.0.1:${VIEWER_PORT}/tools/call`, { data: { project: DEMO_DIR, name: 'workflow_stage', arguments: args } })
  const yes = () => request.post(`http://127.0.0.1:${VIEWER_PORT}/hooks/UserPromptSubmit`, { data: { project: DEMO_DIR, payload: { session_id: 'demo', prompt: 'change the workflow so' } } })
  await yes()
  await stage({ action: 'add', change: 'Linear keys', purpose: 'the tickets moved to Linear', ops: [{ op: 'set_key_pattern', pattern: 'DEMO-[1-9]\\d*' }], open_items: 'go_through' })
  try {
    const keyFormat = page.getByTestId('key-format')
    await expect(keyFormat).toHaveText('work item keys match DEMO-[1-9]\\d* changed')
    await expect(keyFormat.getByTestId('key-format-mark')).toHaveAttribute('data-tip', 'was #[1-9]\\d*')
    await page.getByTestId('staged-band').getByRole('button', { name: 'now' }).click()
    await expect(keyFormat).toHaveCount(0)
  } finally {
    await yes()
    await stage({ action: 'remove', n: 1 })
  }
  await expect(page.getByTestId('staged-band')).toHaveCount(0)
})

test('the changes page shows a change of the key pattern, the pattern as code', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'changes' }).click()
  const change = page.getByTestId('change').filter({ hasText: 'keys are issues of this repository' })
  await change.getByRole('button').click()
  const edit = page.getByTestId('change-detail').getByTestId('edit')
  await expect(edit).toHaveText(['newkey pattern#[1-9]\\d*'])
  await expect(edit.locator('code')).toHaveText('#[1-9]\\d*')
})

test('splits each measure by label, an item that never reported one as not reported', async ({ page }) => {
  await page.goto('/')
  const splits = page.getByTestId('measure-trends').getByTestId('measure-split')
  await expect(splits.filter({ hasText: 'docs' })).toContainText('true: 1')
  await expect(splits.filter({ hasText: 'breaking' })).toContainText('not reported: 1')
})

test('shows the files an old delivery kept with the delivery, and its PR', async ({ page }) => {
  const { project, id } = await workItemId(page, '#2')
  await page.goto(`${RUN_VIEWER}/#/p/${project}/items/${id}`)
  await page.getByRole('button', { name: 'delivered', exact: true }).click()
  const delivery = page.getByTestId('delivery-detail')
  await expect(delivery).toContainText('PR: local')
  await delivery.getByRole('button', { name: 'artifacts · 5 ›' }).click()
  await expect(delivery.getByTestId('delivery-artifacts').getByRole('link')).toHaveText(['src/summary.js ↗', 'test/summary.test.js ↗', 'README.md ↗', 'CHANGES.md ↗', 'docs/change-2.diff ↗'])
})

test('a work item of a workflow with no stages yet is at the built-in step, by its name', async ({ page }) => {
  const stageless = `http://127.0.0.1:${STAGELESS_VIEWER_PORT}`
  const project = await servedProject(page, stageless)
  const items = ((await (await page.request.get(`${stageless}/api/projects/${project}/work-items`)).json()) as { items: { key: string; work_item_id: string }[] }).items
  await page.goto(`${stageless}/#/p/${project}/items/${items.find((item) => item.key === 'KEE-1')!.work_item_id}`)
  await expect(page.getByTestId('item-key')).toHaveText('KEE-1')
  await expect(page.getByTestId('item-state')).toHaveText('in progress at do the work')
  await routeStep(page, '0.1 do the work').click()
  await expect(page.getByTestId('step-detail')).toContainText('Agent is working on this step')
})

test('a work item whose work was stopped stays active, says where it stopped, and lists the stop (issue #54)', async ({ page }) => {
  const stageless = `http://127.0.0.1:${STAGELESS_VIEWER_PORT}`
  const project = await servedProject(page, stageless)
  await page.goto(`${stageless}/#/p/${project}/items`)
  const row = page.getByTestId('item-row').filter({ hasText: 'KEE-3' })
  await expect(row).toContainText('stopped at 0.1')
  const items = ((await (await page.request.get(`${stageless}/api/projects/${project}/work-items`)).json()) as { items: { key: string; work_item_id: string }[] }).items
  await page.goto(`${stageless}/#/p/${project}/items/${items.find((item) => item.key === 'KEE-3')!.work_item_id}`)
  await expect(page.getByTestId('item-state')).toContainText('stopped')
  await expect(page.getByTestId('item-state')).toContainText('waiting on the API team')
  await expect(page.getByTestId('item-holding')).toContainText('stopped at 0.1: waiting on the API team')
})

test('an abandoned work item has its own filter tab, says where it stopped, and shows why with its post mortems', async ({ page }) => {
  const stageless = `http://127.0.0.1:${STAGELESS_VIEWER_PORT}`
  const project = await servedProject(page, stageless)
  await page.goto(`${stageless}/#/p/${project}/items`)
  const filter = page.getByTestId('items-filter')
  await expect(filter.getByRole('button', { name: /abandoned/ })).toContainText('1')
  await filter.getByRole('button', { name: /abandoned/ }).click()
  await expect(page.getByTestId('item-row')).toHaveCount(1)
  await expect(page.getByTestId('item-row')).toContainText('KEE-2')
  await expect(page.getByTestId('item-row')).toContainText('Owner went another way')
  await expect(page.getByTestId('item-row')).toContainText('abandoned')
  await filter.getByRole('button', { name: /active/ }).click()
  // KEE-3's work was stopped (issue #54): it is still active.
  await expect(page.getByTestId('item-row')).toHaveCount(2)
  await expect(page.getByTestId('item-row').filter({ hasText: 'KEE-1' })).toHaveCount(1)

  const items = ((await (await page.request.get(`${stageless}/api/projects/${project}/work-items`)).json()) as { items: { key: string; work_item_id: string }[] }).items
  await page.goto(`${stageless}/#/p/${project}/items/${items.find((item) => item.key === 'KEE-2')!.work_item_id}`)
  await expect(page.getByTestId('item-state')).toContainText('abandoned')
  await page.getByRole('button', { name: 'abandoned', exact: true }).click()
  const detail = page.getByTestId('abandoned-detail')
  await expect(detail).toContainText('Owner went another way')
  await detail.getByRole('button', { name: /Agent post-mortem/ }).click()
  await expect(detail).toContainText('ask Owner before starting')
})

test('opens a work item gathered timeline with approximate token usage, filtering, and expandable details', async ({ page }) => {
  const { project, id } = await workItemId(page, '#2')
  await page.goto(`${RUN_VIEWER}/#/p/${project}/items/${id}`)

  await page.getByTestId('open-timeline-btn').click()
  const modal = page.getByTestId('timeline-modal')
  await expect(modal).toBeVisible()
  await expect(modal.getByTestId('timeline-total-tokens')).toContainText('tok')

  const entries = modal.getByTestId('timeline-entry')
  const totalCount = await entries.count()
  expect(totalCount).toBeGreaterThan(10)
  await expect(entries.first().getByTestId('timeline-entry-tokens')).toContainText('tok')

  // Expand the first entry and toggle raw JSON
  await entries.first().getByRole('button').click()
  const entryDetail = modal.getByTestId('timeline-entry-detail')
  await expect(entryDetail).toBeVisible()
  await expect(entryDetail).toContainText('chars')
  await entryDetail.getByRole('button', { name: 'raw json' }).click()
  await expect(entryDetail.getByTestId('timeline-raw-json')).toContainText('"work_item_id"')

  // Filter by category and search
  await modal.getByRole('button', { name: /reports & gates/ }).click()
  const filteredCount = await entries.count()
  expect(filteredCount).toBeGreaterThan(0)
  expect(filteredCount).toBeLessThan(totalCount)
  await expect(modal.getByTestId('timeline-footer-summary')).toContainText(`of ${totalCount} events`)

  await modal.getByTestId('timeline-search').fill('nonexistent-xyz-term')
  await expect(modal).toContainText('No gathered events match the current filter.')
  await modal.getByTestId('timeline-search').fill('')
  await expect(entries).toHaveCount(filteredCount)

  // Sort toggle switches order
  const firstBefore = await entries.first().innerText()
  await modal.getByTestId('timeline-sort').click()
  await expect(modal.getByTestId('timeline-sort')).toHaveText('newest first')
  const firstAfter = await entries.first().innerText()
  expect(firstAfter).not.toBe(firstBefore)

  await page.keyboard.press('Escape')
  await expect(page.getByTestId('timeline-modal')).toHaveCount(0)
})

test('opens the gathered timeline from the work item popup modal and Escape closes only the timeline', async ({ page }) => {
  const project = await servedProject(page, RUN_VIEWER)
  await page.goto(`${RUN_VIEWER}/#/p/${project}/workflow?at=${MOCK_MOMENT}`)
  await page.getByTestId('workflow-overview').getByTestId('item-box').first().click()
  const itemPopup = page.getByTestId('work-item-popup')
  await expect(itemPopup).toBeVisible()

  await itemPopup.getByTestId('open-timeline-btn').click()
  const timelineModal = page.getByTestId('timeline-modal')
  await expect(timelineModal).toBeVisible()
  await expect(timelineModal).toContainText('as of 20 Nov, 19:10 UTC')
  await expect(timelineModal.getByTestId('timeline-total-tokens')).toContainText('tok')

  // Escape closes only the timeline modal, keeping the work item popup open
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('timeline-modal')).toHaveCount(0)
  await expect(itemPopup).toBeVisible()
})

test("a retrospective of 0.24 shows Agent's analysis and proposals, and the summary from the log on demand (issue #66)", async ({ page }) => {
  const stageless = `http://127.0.0.1:${STAGELESS_VIEWER_PORT}`
  const project = await servedProject(page, stageless)
  await page.goto(`${stageless}/#/p/${project}/changes`)
  await page.getByTestId('changes-tabs').getByRole('tab', { name: /retrospectives/ }).click()
  const card = page.getByTestId('retro-card').first()
  await expect(card.getByTestId('retro-analysis')).toContainText('KEE-2 was abandoned: Owner went another way.')
  await expect(card.getByTestId('retro-proposals')).toContainText('ask Owner before starting')
  await expect(card.getByTestId('retro-proposals')).toContainText('tool work_item_start')
  await expect(card.getByTestId('retro-summary')).toHaveCount(0)
  await card.getByRole('button', { name: 'what happened' }).click()
  await expect(card.getByTestId('retro-summary')).toContainText('Work items abandoned (1)')
  await expect(card.getByTestId('retro-summary')).toContainText('waiting on the API team')
})

test('a workflow version since 0.24 shows its scoreboard, not an experiment (issue #66)', async ({ page }) => {
  const project = await servedProject(page, `http://127.0.0.1:${VIEWER_PORT}`)
  await page.goto(`/#/p/${project}/changes`)
  // The demo's 1.0.1 sets the key pattern on 1.0.0, which ran an old experiment: 1.0.1 has a scoreboard and a note.
  const change = page.getByTestId('change').filter({ hasText: '1.0.1' })
  await expect(change.getByTestId('verdict')).toHaveText(/^(\d+ items? so far|no items yet)$/)
  await change.getByRole('button').click()
  const detail = page.getByTestId('change-detail')
  await expect(detail).toContainText('note on the version')
  await expect(detail).toContainText('no more refused keys')
  await expect(detail.getByTestId('scoreboard-measure').first()).toBeVisible()
  await expect(detail).not.toContainText('experiment (before 0.24)')
})
