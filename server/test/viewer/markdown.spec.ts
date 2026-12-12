import { expect, test, type Locator, type Page } from '@playwright/test'
import { WORDY_VIEWER_PORT } from './port.js'

// Every Drillmaster text field is markdown (issue #32). The wordy project (wordy-setup.ts) writes
// every prose field as long markdown with every kind of block; each page must render it as
// elements: whole fields as blocks, one-line places inline only, and SVG labels, native tooltips
// and aria-labels as plain text.

const WORDY = `http://127.0.0.1:${WORDY_VIEWER_PORT}`
const project = async (page: Page) => ((await (await page.request.get(`${WORDY}/api/served`)).json()) as { project: string }).project
const itemId = async (page: Page, id: string) =>
  ((await (await page.request.get(`${WORDY}/api/projects/${id}/work-items`)).json()) as { items: { work_item_id: string }[] }).items[0]!.work_item_id

/** The whole field whose bold opening names it, rendered as blocks: nested list, quote, table, code block, link. */
async function expectBlock(scope: Page | Locator, name: string) {
  const block = scope.locator('[data-markdown="block"]').filter({ hasText: `${name}: the first sentence sums it up` }).first()
  await expect(block, name).toBeVisible()
  await expect(block.locator('p strong').first(), name).toHaveText(name)
  await expect(block.locator('ul ul > li'), name).toHaveCount(2)
  await expect(block.locator('blockquote strong'), name).toHaveText('keep')
  await expect(block.locator('table th'), name).toHaveText(['step', 'result'])
  await expect(block.locator('table td code'), name).toHaveText('npm test')
  await expect(block.locator('pre code'), name).toHaveText('npm test\nnpm run bundle')
  await expect(block.locator('h4'), name).toHaveText('What to check')
  await expect(block.locator('a[href^="https://example.com/"]'), name).toHaveCount(1)
  await expect(block, name).not.toContainText('**')
}

/** A one-line place: the field's opening, inline only. */
async function expectInline(scope: Page | Locator, name: string) {
  const line = scope.locator('[data-markdown="inline"]').filter({ hasText: name }).first()
  await expect(line, name).toBeVisible()
  await expect(line.locator('strong').first(), name).toHaveText(name)
  await expect(line.locator('ul, ol, table, pre, blockquote, h4, p, div'), name).toHaveCount(0)
  await expect(line, name).not.toContainText('**')
  await expect(line, name).not.toContainText('##')
}

test('the work items list shows each summary as inline markdown', async ({ page }) => {
  await page.goto(`${WORDY}/#/p/${await project(page)}/items`)
  const row = page.getByTestId('item-row').first()
  await expectInline(row, 'work item description')
  await expect(row).toContainText('work item description: the first sentence sums it up')
  await expect(row.locator('[title]')).not.toHaveAttribute('title', /\*\*/)
})

test('the work item page shows its description inline, and the brief in full', async ({ page }) => {
  const id = await project(page)
  await page.goto(`${WORDY}/#/p/${id}/items/${await itemId(page, id)}`)
  await expectInline(page.getByTestId('item-title'), 'work item description')
  await page.getByRole('button', { name: 'the brief' }).click()
  await expectBlock(page.getByTestId('item-brief'), 'work item description')
})

test("the work item page shows every step's fields as markdown, at every depth", async ({ page }) => {
  const id = await project(page)
  await page.goto(`${WORDY}/#/p/${id}/items/${await itemId(page, id)}`)
  const stepButton = (label: RegExp) => page.getByRole('button', { name: label })

  await stepButton(/^1\.1 /).click()
  let detail = page.getByTestId('step-detail')
  await expectBlock(detail, 'skip why')
  await expectBlock(detail, 'impediment report')
  await expectBlock(detail, 'decision report')

  await stepButton(/^1\.2 /).click()
  detail = page.getByTestId('step-detail')
  await expectBlock(detail, 'gate hand-in')
  await expectBlock(detail, 'gate verdict why')
  await expectBlock(detail, 'measure occurrence why')
  await detail.getByRole('button', { name: /^the evidence/ }).click()
  await expectBlock(detail, 'self-check evidence')

  await stepButton(/^2\.1 /).click()
  await expectBlock(page.getByTestId('step-detail'), 'owner gate hand-in')
})

test('the work item page shows the delivery, the post mortems, the added step and Owner\'s words as markdown', async ({ page }) => {
  const id = await project(page)
  await page.goto(`${WORDY}/#/p/${id}/items/${await itemId(page, id)}`)
  await page.getByTestId('delivered').first().click()
  const detail = page.getByTestId('delivery-detail')
  for (const name of ['delivery summary', 'added step text', 'added step why', 'agent keep', 'agent change']) await expectBlock(detail, name)
})

test('the Process page shows stage purposes, step names, captions, instructions, rules, checks and inputs as markdown', async ({ page }) => {
  await page.goto(`${WORDY}/#/p/${await project(page)}/process`)
  await expectBlock(page, 'build purpose')
  await expectInline(page.getByTestId('stages-list'), 'build')
  const step = page.getByTestId('step-line').filter({ hasText: 'describe the PR' }).first()
  await expectInline(step, 'describe the PR')
  await expectInline(step, 'staged instruction')
  await step.getByRole('button').first().click()
  await expectBlock(step.getByTestId('step-process'), 'staged instruction')
  await expectBlock(step.getByTestId('step-policies'), 'docs rule')
  await expectBlock(step.getByTestId('step-policies'), 'docs rule check')
  await step.locator('[data-fact="input"]').hover()
  const tip = page.getByTestId('tip')
  await expect(tip.locator('strong', { hasText: 'input instruction' })).toBeVisible()
  await expect(tip.locator('code', { hasText: 'size' })).toBeVisible()
  await expect(tip).not.toContainText('**')
})

test("the Process page's staged band shows the change inline, and its purpose and Drillmaster's review in full", async ({ page }) => {
  await page.goto(`${WORDY}/#/p/${await project(page)}/process`)
  const band = page.getByTestId('staged-band')
  await band.getByRole('button', { name: 'the changes' }).click()
  await expectInline(band, 'staged change')
  await expectBlock(band, 'staged purpose')
  await expectBlock(band, 'hand-in review')
  await expectInline(band, 'experiment purpose')
})

test('the Changes page shows a change inline in its row, and its purpose in full when opened', async ({ page }) => {
  await page.goto(`${WORDY}/#/p/${await project(page)}/changes`)
  const change = page.getByTestId('change').first()
  await expectInline(change, 'applied change')
  await change.getByRole('button').first().click()
  const detail = page.getByTestId('change-detail')
  await expectInline(detail, 'applied change')
  await expectBlock(detail, 'applied experiment purpose')
})

test("the Drillmaster page shows a problem's summary inline and each complaint in full", async ({ page }) => {
  await page.goto(`${WORDY}/#/p/${await project(page)}/complaints`)
  const group = page.getByTestId('complaint-group').first()
  await expectInline(group, 'complaint summary')
  await group.getByRole('button').first().click()
  await expectInline(page.getByTestId('complaints'), 'complaint summary')
  await expectBlock(page.getByTestId('complaints'), 'agent change')
})

test('the Workflow page draws names as plain text, and its tips run the whole field on one line', async ({ page }) => {
  await page.goto(`${WORDY}/#/p/${await project(page)}/workflow`)
  await expect(page.getByTestId('workflow-overview')).toBeVisible()
  const svgText = await page.locator('svg text').allTextContents()
  expect(svgText.join(' ')).toContain('build with code and emphasis')
  expect(svgText.join(' ')).not.toMatch(/\*\*|`/)
  const labels = await page.locator('[aria-label]').evaluateAll((elements) => elements.map((element) => element.getAttribute('aria-label') ?? ''))
  expect(labels.join(' ')).not.toMatch(/\*\*|`/)
  await page.getByTestId('measure-pill').first().hover()
  const tip = page.getByTestId('tip')
  await expect(tip.locator('strong', { hasText: 'measure definition' })).toBeVisible()
  await expect(tip.locator('code', { hasText: 'npm test npm run bundle' })).toBeVisible()
  await expect(tip).not.toContainText('**')
})
