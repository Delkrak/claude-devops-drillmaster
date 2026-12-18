import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { FileArtifactStore } from '../../src/adapters/artifacts.js'
import { sequentialIds, steppingClock } from '../../src/adapters/clocks.js'
import { DotDrillmasterResolver } from '../../src/adapters/projects.js'
import { JsonlStore } from '../../src/adapters/stores.js'
import { Drillmaster, type ToolResult } from '../../src/app.js'
import { OBJECTIVE, reviewOf, stageAndApply, tempDir, testPorts } from '../helpers.js'
import { useRepositoryTimeout } from '../repositoryTimeout.js'

// Issue #74 (round 31 D19, Owner's Q4): Agent reads one artifact's content with query_logs, when the
// project's committed .drillmaster turns it on; whole, as it was uploaded.

useRepositoryTimeout()

let root: Awaited<ReturnType<typeof tempDir>>
beforeAll(async () => {
  root = await tempDir('log-artifacts')
})
afterAll(() => root.remove())

const git = (cwd: string, ...args: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, encoding: 'utf8' }).trim()
const textOf = (result: ToolResult) => result.content[0]!.text ?? ''
const steps = [
  {
    change: 'one step',
    purpose: 'p',
    ops: [{ op: 'add_stage', name: 'build', purpose: 'it works', steps: [{ name: 'write it', instruction: 'Write it.', gate: 'self', rules: [], report: [] }] }],
  },
]

async function world(name: string) {
  const dir = path.join(root.dir, name)
  const remote = path.join(dir, 'drillmaster.git')
  const work = path.join(dir, 'work')
  await mkdir(work, { recursive: true })
  execFileSync('git', ['init', '--bare', '--quiet', '--initial-branch=main', remote])
  execFileSync('git', ['init', '--quiet'], { cwd: work })
  const projects = path.join(dir, 'home', 'projects')
  const ids = sequentialIds()
  const app = new Drillmaster(
    {
      ...testPorts({ stage_review: [reviewOf(), reviewOf()] }),
      store: new JsonlStore(projects),
      artifacts: new FileArtifactStore(projects),
      projects: new DotDrillmasterResolver(),
      clock: steppingClock('2026-11-09T10:00:00Z'),
      ids: { next: (prefix: string) => `w_a_${ids.next(prefix)}`, secret: () => ids.secret() },
    },
    { repositories: { writer: 'w_a', projectsRoot: projects }, checkLog: true },
  )
  const setup = await app.callTool(work, 'workflow_setup', { objective: OBJECTIVE.text, measures: OBJECTIVE.measures, drillmaster_repository: remote, folder: 'shop' })
  expect(setup.isError).toBeUndefined()
  await stageAndApply(app, { enqueue: () => undefined }, work, steps)
  await app.idle()
  const allow = async (value: unknown) => {
    const file = path.join(work, '.drillmaster')
    const current = JSON.parse(await readFile(file, 'utf8')) as Record<string, unknown>
    await writeFile(file, JSON.stringify({ ...current, read_artifacts: value }, null, 2) + '\n')
    git(work, 'add', '.drillmaster')
    git(work, 'commit', '--quiet', '-m', `read_artifacts ${String(value)}`)
  }
  const start = async (key: string) => {
    const started = await app.callTool(work, 'work_item_start', { key, title: 'the work under test', description: `work on ${key}` })
    expect(started.isError, textOf(started)).toBeUndefined()
    return started.structuredContent as { agent_token: string; work_item_id: string }
  }
  const attach = async (token: string, file: string, bytes: Buffer | string) => {
    await writeFile(path.join(work, file), bytes)
    const result = await app.callTool(work, 'work_item_report', { token, kind: 'assumption', text: `see ${file}`, artifacts: [file] })
    expect(result.isError, textOf(result)).toBeUndefined()
    // The name it is kept under, as records show it.
    const reports = (await app.callTool(work, 'query_logs', { kinds: ['report'], text: `see ${file}` })).structuredContent as { records: { artifacts: { name: string }[] }[] }
    return reports.records.at(-1)!.artifacts[0]!.name
  }
  const read = (item: string, artifactName: string) => app.callTool(work, 'query_logs', { artifact: { item, name: artifactName } })
  const projectDir = path.join(projects, app.projectKeyOf(work)!)
  return { work, app, allow, start, attach, read, projectDir }
}

describe('query_logs reads an artifact (issue #74)', () => {
  it('is off by default and when only the working file says so; records still show name, type and size', async () => {
    const w = await world('off')
    const item = await w.start('#1')
    const notes = await w.attach(item.agent_token, 'notes.md', '# notes')
    const refused = await w.read('#1', notes)
    expect(refused.isError).toBe(true)
    expect(textOf(refused)).toMatch(/Reading artifacts is off in this project\. `"read_artifacts": true` in the project's \.drillmaster, committed, turns it on: Owner decides it/)
    // In the working file, not committed: still off.
    const file = path.join(w.work, '.drillmaster')
    await writeFile(file, JSON.stringify({ ...JSON.parse(await readFile(file, 'utf8')), read_artifacts: true }))
    expect(textOf(await w.read('#1', notes))).toMatch(/is off/)
    const records = (await w.app.callTool(w.work, 'query_logs', { kinds: ['report'], items: ['#1'] })).structuredContent as { records: { artifacts: unknown[] }[] }
    expect(records.records[0]!.artifacts).toEqual([{ name: notes, path: 'notes.md', media_type: 'text/markdown', bytes: 7 }])
  })

  it('with it on: text whole, past 40,000 characters; not UTF-8 as a base64 resource; an image whole near 5 MB; SVG as text', async () => {
    const w = await world('on')
    await w.allow(true)
    const item = await w.start('#1')
    const long = `${'line of the log\n'.repeat(4000)}the end`
    const runLog = await w.attach(item.agent_token, 'run.log', long)
    const latin1 = Buffer.from([0x63, 0x61, 0x66, 0xe9, 0x0a])
    const old = await w.attach(item.agent_token, 'old.txt', latin1)
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(4_900_000, 7)])
    const shot = await w.attach(item.agent_token, 'shot.png', png)
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1"/></svg>'
    const chart = await w.attach(item.agent_token, 'chart.svg', svg)

    const text = await w.read('#1', runLog)
    expect(text.isError).toBeUndefined()
    expect(textOf(text)).toBe(long)
    expect(long.length).toBeGreaterThan(40_000)

    const notUtf8 = await w.read(item.work_item_id, old)
    expect(notUtf8.content[1]).toEqual({ type: 'resource', resource: { uri: `drillmaster-artifact://${item.work_item_id}/${old}`, mimeType: 'text/plain', blob: latin1.toString('base64') } })

    const image = await w.read('#1', shot)
    expect(textOf(image)).toBe(`${shot} of #1: image/png, 4900008 bytes.`)
    expect(image.content[1]).toEqual({ type: 'image', data: png.toString('base64'), mimeType: 'image/png' })

    expect(textOf(await w.read('#1', chart))).toBe(svg)
  })

  it('refuses an unknown name listing the artifacts, any other argument beside it, and a key two items share', async () => {
    const w = await world('refusals')
    await w.allow(true)
    const first = await w.start('#1')
    const a = await w.attach(first.agent_token, 'a.md', 'a')
    expect(textOf(await w.read('#1', 'b.md'))).toBe(`Work item ${first.work_item_id} has no artifact b.md. Its artifacts: ${a} (text/markdown, 1 bytes).`)
    const both = await w.app.callTool(w.work, 'query_logs', { artifact: { item: '#1', name: a }, kinds: ['report'] })
    expect(textOf(both)).toMatch(/takes nothing else.*not with kinds/)
    await w.app.callTool(w.work, 'work_item_gate', { token: first.agent_token, step: '1.1', text: 'done', self_check_report: [] })
    const delivered = await w.app.callTool(w.work, 'work_item_deliver', { token: first.agent_token, post_mortem: { keep: [], change: [] } })
    expect(delivered.isError, textOf(delivered)).toBeUndefined()
    await w.start('#1')
    expect(textOf(await w.read('#1', a))).toMatch(/Several work items have key #1/)
    expect(textOf(await w.read(first.work_item_id, a))).toBe('a')
  })

  it('reads this machine\'s own copy before the first push, the item branch before its merge, and main after it', async () => {
    const w = await world('places')
    await w.allow(true)
    const item = await w.start('#1')
    const a = await w.attach(item.agent_token, 'a.md', 'first')
    expect(textOf(await w.read('#1', a))).toBe('first')
    // A stop publishes the item's branch, and the pushed artifact leaves this machine.
    await w.app.callTool(w.work, 'work_item_stop', { token: item.agent_token, why: 'lunch' })
    await w.app.idle()
    expect(existsSync(path.join(w.projectDir, 'artifacts', item.work_item_id, a))).toBe(false)
    expect(textOf(await w.read('#1', a))).toBe('first')
    const resumed = (await w.app.callTool(w.work, 'work_item_resume', { key: '#1' })).structuredContent as { agent_token: string }
    await w.app.callTool(w.work, 'work_item_gate', { token: resumed.agent_token, step: '1.1', text: 'done', self_check_report: [] })
    await w.app.callTool(w.work, 'work_item_deliver', { token: resumed.agent_token, post_mortem: { keep: [], change: [] } })
    await w.app.idle()
    expect(textOf(await w.read('#1', a))).toBe('first')
  })
})
