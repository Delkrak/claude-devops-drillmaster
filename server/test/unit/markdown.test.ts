import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { firstSentencePlain, inlinesToMarkdown, parseInlines, parseMarkdown, plainText, summaryOf } from '../../src/core/markdown.js'
import { renderInline, renderMarkdown } from '../../viewer/src/ui/markdownRender.js'

const render = (source: string, emphasizeFirstSentence = false) =>
  renderToStaticMarkup(renderMarkdown(source, { emphasizeFirstSentence, props: { firstSentence: { 'data-first-sentence': 'true' }, heading: { 'data-label-heading': 'true' } } }))
const inline = (source: string, whole = false) => renderToStaticMarkup(renderInline(source, { whole }))

describe('Markdown renderer', () => {
  it('renders paragraphs, ordered and unordered lists, inline code, code blocks, emphasis, strong and links', () => {
    const md = [
      'Run the full suite before PR. **Never** skip _flaky_ checks in `work_gate`.',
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
    expect(html).toContain('<p>Run the full suite before PR. <strong>Never</strong> skip <em>flaky</em> checks in <code>work_gate</code>.</p>')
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

  it('never renders raw HTML: shows tags as plain text, and an unsafe link as its label', () => {
    const html = render('Before <script>alert(1)</script> and <img src=x onerror=alert(1)> and <iframe src="https://x"></iframe> and [bad](javascript:alert(1)).')
    expect(html).not.toContain('<script>')
    expect(html).not.toContain('<img')
    expect(html).not.toContain('<iframe')
    expect(html).not.toContain('<a ')
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;')
    expect(html).toContain('and bad.')
    expect(html).not.toContain('javascript')
  })

  it.each([
    ['javascript:alert(1)'],
    [' javascript:alert(1)'],
    ['&#106;avascript:alert(1)'],
    ['data:text/html,<script>alert(1)</script>'],
    ['//evil.example.com'],
    ['vbscript:x'],
    ['https://ok.example.com/a b'],
  ])('opens no link to %j', (url) => {
    const html = render(`See [here](${url}) now.`)
    expect(html).not.toContain('<a ')
    expect(html).toContain('See here now.')
  })

  it('opens http, https (in any case) and mailto links', () => {
    expect(render('[a](http://localhost:5173/x)')).toContain('<a href="http://localhost:5173/x"')
    expect(render('[a](HTTPS://Example.com)')).toContain('<a href="HTTPS://Example.com"')
    expect(render('[a](mailto:owner@example.com)')).toContain('<a href="mailto:owner@example.com"')
  })

  it('a link written across a line break opens no link', () => {
    const html = render('See [here](https://example.com/a\nb) now.')
    expect(html).not.toContain('<a ')
  })

  it('shows an image as its alt text, never as an image or a link', () => {
    const html = render('Before ![the chart](https://example.com/chart.png) after.')
    expect(html).not.toContain('<img')
    expect(html).not.toContain('<a ')
    expect(html).toContain('<p>Before the chart after.</p>')
  })

  it('nests a list indented under an item', () => {
    const html = render(['- tests pass', '  - unit: 412', '  - viewer: 37', '- bundle checked'].join('\n'))
    expect(html).toBe('<div><ul><li>tests pass<ul><li>unit: 412</li><li>viewer: 37</li></ul></li><li>bundle checked</li></ul></div>')
  })

  it('nests an ordered list under an unordered item, and keeps continuation lines in the item', () => {
    const html = render(['- first', '  goes on here', '  1. a', '  2. b'].join('\n'))
    expect(html).toBe('<div><ul><li>first goes on here<ol><li>a</li><li>b</li></ol></li></ul></div>')
  })

  it('keeps the number an ordered list starts at', () => {
    expect(render('3. third\n4. fourth')).toContain('<ol start="3"><li>third</li><li>fourth</li></ol>')
    expect(render('1. first')).toContain('<ol><li>first</li></ol>')
  })

  it('renders a quote that holds a paragraph, a list and a code block', () => {
    const html = render(['> Owner said **keep** it.', '>', '> - one', '> - two', '>', '> ```', '> npm test', '> ```', '', 'After.'].join('\n'))
    expect(html).toBe(
      '<div><blockquote><p>Owner said <strong>keep</strong> it.</p><ul><li>one</li><li>two</li></ul><pre><code>npm test</code></pre></blockquote><p>After.</p></div>',
    )
  })

  it('a quote line ends the paragraph before it', () => {
    expect(render('Before\n> quoted')).toBe('<div><p>Before</p><blockquote><p>quoted</p></blockquote></div>')
  })

  it('renders a table with alignment and inline markdown in its cells, in a box that scrolls', () => {
    const html = render(['| step | result | time |', '|:---|:---:|---:|', '| `npm test` | **pass** | 12 s |', '| bundle | [ok](https://x.example) | 3 s |'].join('\n'))
    expect(html).toContain('<div data-markdown-table="true"><table><thead><tr>')
    expect(html).toContain('<th style="text-align:left">step</th><th style="text-align:center">result</th><th style="text-align:right">time</th>')
    expect(html).toContain('<td style="text-align:left"><code>npm test</code></td><td style="text-align:center"><strong>pass</strong></td><td style="text-align:right">12 s</td>')
    expect(html).toContain('<a href="https://x.example"')
  })

  it('fits a row with too few or too many cells to the header, and keeps a pipe inside a code span', () => {
    const blocks = parseMarkdown(['a | b', '--- | ---', 'only', 'x | y | z', '`a|b` | \\| escaped'].join('\n'))
    expect(blocks).toHaveLength(1)
    const table = blocks[0]!
    if (table.type !== 'table') throw new Error('not a table')
    expect(table.rows.map((row) => row.map((cell) => plainText(inlinesToMarkdown(cell))))).toEqual([
      ['only', ''],
      ['x', 'y'],
      ['a|b', '| escaped'],
    ])
    expect(table.align).toEqual([null, null])
  })

  it('a pipe in a paragraph without a delimiter row is no table', () => {
    expect(render('a | b\nc | d')).toBe('<div><p>a | b c | d</p></div>')
  })

  it('extracts the first sentence as plain text with markdown syntax stripped', () => {
    const md = 'Run `npm test` and fix **every** failure in [the suite](https://example.com). Second sentence here.\n\n1. More detail.'
    expect(firstSentencePlain(md)).toBe('Run npm test and fix every failure in the suite.')
  })

  it.each([
    ['> Quoted first. Then more.', 'Quoted first.'],
    ['- item one. more\n  - nested', 'item one.'],
    ['| a | b |\n|---|---|\n| 1 | 2 |', 'a b'],
    ['```\nnpm test\nnpm run bundle\n```', 'npm test'],
    ['## Problem\n\nThe rest.', 'Problem'],
  ])('finds the first sentence of %j', (source, first) => {
    expect(firstSentencePlain(source)).toBe(first)
  })

  it('emphasizes the first sentence of a rule while preserving inline markdown', () => {
    const rule = 'Every bug fix uses `test/fixtures` first. The test must fail for the right reason.'
    const html = render(rule, true)
    expect(html).toContain('<p><span data-first-sentence="true">Every bug fix uses <code>test/fixtures</code> first.</span> The test must fail for the right reason.</p>')
  })
})

describe('Inline markdown', () => {
  it('shows the first sentence of the first block, with its marks, and no block elements', () => {
    const html = inline('## Problem\n\nignored')
    expect(html).toBe('Problem')
    const fromList = inline('- Fix **the** `csv` export. Then more.\n- two')
    expect(fromList).toBe('Fix <strong>the</strong> <code>csv</code> export.')
    expect(inline('> Owner: keep [it](https://x.example). Yes.')).toBe('Owner: keep <a href="https://x.example" target="_blank" rel="noreferrer">it</a>.')
  })

  it('a code block shows its first line as code', () => {
    expect(inline('```\nnpm test\nmore\n```')).toBe('<code>npm test</code>')
  })

  it('with whole, runs every block together on one line, with no cut', () => {
    const html = inline('policy friction 2 times here. policy friction: a rule **got in the way**.\n\n- one\n- two\n\n```\na\nb\n```', true)
    expect(html).toBe('policy friction 2 times here. policy friction: a rule <strong>got in the way</strong>. one two <code>a b</code>')
  })

  it('never renders raw HTML inline', () => {
    expect(inline('<b>x</b> [y](javascript:1)', true)).toBe('&lt;b&gt;x&lt;/b&gt; y')
  })
})

describe('Plain text', () => {
  it('takes every mark off and runs the blocks together', () => {
    expect(plainText('**Fix** the [export](https://x.example) in `src/csv.js`.\n\n- one\n- two')).toBe('Fix the export in src/csv.js. one two')
  })

  it('keeps HTML as the text it is', () => {
    expect(plainText('<b>x</b>')).toBe('<b>x</b>')
  })
})

describe('Writing inline nodes back as markdown', () => {
  it.each([
    ['plain words'],
    ['**bold** and *em* and `code` and [a link](https://x.example)'],
    ['a \\* star, a \\_ line, \\[brackets\\] and a \\\\ backslash'],
    ['**bold with `code` inside**'],
  ])('round-trips %j', (source) => {
    const nodes = parseInlines(source)
    expect(parseInlines(inlinesToMarkdown(nodes))).toEqual(nodes)
  })

  it('escapes text that would read as markdown', () => {
    expect(inlinesToMarkdown([{ type: 'text', text: 'a*b_c[d]`e\\' }])).toBe('a\\*b\\_c\\[d\\]\\`e\\\\')
  })
})

describe('The one-line summary', () => {
  it('is the first sentence of the first block, without a leading label or the final full stop', () => {
    expect(summaryOf('Bug: `totalUnits` sums **price**. More here.')).toBe('`totalUnits` sums **price**')
    expect(summaryOf('## Problem\n\nThe export breaks.')).toBe('Problem')
    expect(summaryOf('- first thing. second\n- other')).toBe('first thing')
  })

  it('counts visible characters, not marks', () => {
    const words = 'word '.repeat(17).trim() // 84 visible characters
    expect(summaryOf(`**${words}**`)).toBe(`**${words}**`)
  })

  it('cuts a long sentence at the last word break before the limit and adds an ellipsis', () => {
    const text = 'alpha '.repeat(20).trim()
    const summary = summaryOf(text)
    expect(summary.endsWith('…')).toBe(true)
    expect(summary.length).toBeLessThanOrEqual(90)
    expect(summary).toBe(`${'alpha '.repeat(15).trim()}…`)
  })

  it('drops a mark that crosses the limit whole, never leaving it cut', () => {
    const summary = summaryOf(`${'x'.repeat(80)} \`a code span that is long\` tail`)
    expect(summary).toBe(`${'x'.repeat(80)}…`)
  })

  it('cuts the plain text when the very first mark is too long', () => {
    const summary = summaryOf(`**${'bold '.repeat(30).trim()}**`)
    expect(summary.endsWith('…')).toBe(true)
    expect(summary).not.toContain('*')
    expect(summary.length).toBeLessThanOrEqual(90)
  })
})

describe('The viewer', () => {
  it('never sets raw HTML: no dangerouslySetInnerHTML anywhere in its source', () => {
    const root = path.resolve(import.meta.dirname, '../../viewer/src')
    const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((file) => /\.(tsx?|jsx?)$/.test(file))
    expect(files.length).toBeGreaterThan(10)
    expect(files.filter((file) => readFileSync(path.join(root, file), 'utf8').includes('dangerouslySetInnerHTML'))).toEqual([])
  })
})
