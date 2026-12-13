import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { firstSentencePlain, renderMarkdown } from '../../viewer/src/ui/markdownParse.js'

const render = (source: string, emphasizeFirstSentence = false) =>
  renderToStaticMarkup(renderMarkdown(source, { emphasizeFirstSentence, props: { firstSentence: { 'data-first-sentence': 'true' }, heading: { 'data-label-heading': 'true' } } }))

describe('Markdown renderer', () => {
  it('renders paragraphs, ordered and unordered lists, inline code, code blocks, emphasis, strong and links', () => {
    const md = [
      'Run the full suite before PR. **Never** skip _flaky_ checks in `work_item_gate`.',
      '',
      '1. Run `npm test` from `server/`.',
      '2. Fix the cause, **not** the test.',
      '',
      '- Check the [guide](https://example.com/guide).',
      '- Keep snake_case_names intact.',
      '',
      '```',
      'npm test',
      '```',
    ].join('\n')

    const html = render(md)
    expect(html).toContain('<p>Run the full suite before PR. <strong>Never</strong> skip <em>flaky</em> checks in <code>work_item_gate</code>.</p>')
    expect(html).toContain('<ol><li>Run <code>npm test</code> from <code>server/</code>.</li><li>Fix the cause, <strong>not</strong> the test.</li></ol>')
    expect(html).toContain('<ul><li>Check the <a href="https://example.com/guide" target="_blank" rel="noreferrer">guide</a>.</li><li>Keep snake_case_names intact.</li></ul>')
    expect(html).toContain('<pre><code>npm test</code></pre>')
  })

  it('sets headings at label size below the step name rather than h1-h3', () => {
    const html = render('# Big heading\n\n## Sub heading\n\nBody text.')
    expect(html).not.toContain('<h1')
    expect(html).not.toContain('<h2')
    expect(html).not.toContain('<h3')
    expect(html).toContain('<h4 data-markdown-heading="1" data-label-heading="true">Big heading</h4>')
    expect(html).toContain('<h4 data-markdown-heading="2" data-label-heading="true">Sub heading</h4>')
  })

  it('never renders raw HTML or unsafe links: shows tags as plain text', () => {
    const html = render('Before <script>alert(1)</script> and <img src=x onerror=alert(1)> and [bad](javascript:alert(1)).')
    expect(html).not.toContain('<script>')
    expect(html).not.toContain('<img')
    expect(html).not.toContain('<a ')
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;')
    expect(html).toContain('[bad](javascript:alert(1))')
  })

  it('extracts the first sentence as plain text with markdown syntax stripped', () => {
    const md = 'Run `npm test` and fix **every** failure in [the suite](https://example.com). Second sentence here.\n\n1. More detail.'
    expect(firstSentencePlain(md)).toBe('Run npm test and fix every failure in the suite.')
  })

  it('emphasizes the first sentence of a rule while preserving inline markdown', () => {
    const rule = 'Every bug fix uses `test/fixtures` first. The test must fail for the right reason.'
    const html = render(rule, true)
    expect(html).toContain('<p><span data-first-sentence="true">Every bug fix uses <code>test/fixtures</code> first.</span> The test must fail for the right reason.</p>')
  })
})
