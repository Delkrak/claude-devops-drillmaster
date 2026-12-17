// The body of scripts/bench-buffer.mjs: see there.
import { execFileSync } from 'node:child_process'
import { copyFile, mkdir, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { performance } from 'node:perf_hooks'
import { parseArgs } from 'node:util'
import { RepositoryPublisher } from '../src/adapters/repositoryPublisher.js'
import { JsonlStore } from '../src/adapters/stores.js'
import type { DrillmasterEvent } from '../src/core/events.js'
import { filesOfWriter, LAYOUT, pinFile } from '../src/core/repositoryLayout.js'
import { foldState } from '../src/core/state.js'
import { ProjectLog } from '../src/projectLog.js'
import { VERSION } from '../src/version.js'
import { writeSyntheticLog } from '../test/fixtures/syntheticLog.js'
import { tempDir } from '../test/helpers.js'

const { values } = parseArgs({ options: { items: { type: 'string', default: '300' }, traces: { type: 'string', default: '100' } } })
const items = Number(values.items)
const traces = Number(values.traces)
const WRITER = 'w_bench'

let peak = 0
const sampler = setInterval(() => (peak = Math.max(peak, process.memoryUsage().heapUsed)), 20)
const row = (label: string, value: string) => console.log(`${label.padEnd(56)} ${value.padStart(12)}`)
const ms = (spent: number) => `${spent.toFixed(0)} ms`
const timed = async <T>(run: () => Promise<T>): Promise<[T, number]> => {
  const start = performance.now()
  const result = await run()
  return [result, performance.now() - start]
}
const heapNow = () => {
  globalThis.gc?.()
  peak = process.memoryUsage().heapUsed
}

// Each git process, counted and timed by its subcommand, when BENCH_GIT=1.
const gitTimes = new Map<string, { count: number; ms: number }>()
if (process.env.BENCH_GIT === '1') {
  const { GitRepository } = await import('../src/adapters/gitRepository.js')
  const proto = GitRepository.prototype as unknown as { git: (run: { args: string[] }) => Promise<unknown> }
  const original = proto.git
  proto.git = async function (this: unknown, run: { args: string[] }) {
    const start = performance.now()
    try {
      return await original.call(this, run)
    } finally {
      const name = run.args.find((arg) => !arg.startsWith('-')) ?? '?'
      const entry = gitTimes.get(name) ?? { count: 0, ms: 0 }
      entry.count++
      entry.ms += performance.now() - start
      gitTimes.set(name, entry)
    }
  }
}
const gitReport = (label: string) => {
  if (!gitTimes.size) return
  console.log(`  git during ${label}: ${[...gitTimes].sort((a, b) => b[1].ms - a[1].ms).map(([name, { count, ms }]) => `${name} ${count}x ${ms.toFixed(0)}ms`).join(', ')}`)
  gitTimes.clear()
}

const root = await tempDir('bench-buffer')
try {
  const projectsRoot = path.join(root.dir, 'projects')
  const { key, file } = await writeSyntheticLog(projectsRoot, items, traces)
  const store = new JsonlStore(projectsRoot)
  const events = (await store.read(key)).map((event) => ({ ...event, writer: WRITER }) as DrillmasterEvent)
  const megabytes = ((await stat(file)).size / 1e6).toFixed(1)
  console.log(`Synthetic project: ${items} work items, ${events.length} events, ${megabytes} MB of events.jsonl (in ${root.dir}, removed after)`)

  // The repository written as a publish would lay it out, in one commit: a publish of each item
  // runs dozens of git processes, which on Windows takes minutes for a few hundred items.
  const remote = path.join(root.dir, 'drillmaster.git')
  execFileSync('git', ['init', '--bare', '--quiet', '--initial-branch=main', remote])
  const place = { url: remote, folder: 'synthetic' }
  const [, setUpMs] = await timed(async () => {
    const work = path.join(root.dir, 'writing')
    execFileSync('git', ['init', '--quiet', '--initial-branch=main', work])
    const layout = filesOfWriter(events, foldState(events), place.folder, WRITER)
    const files: Record<string, string | Buffer> = { ...layout.project, ...layout.versions, [pinFile(place.folder)]: JSON.stringify({ drillmaster_version: VERSION, layout: LAYOUT }, null, 2) + '\n' }
    for (const entry of layout.items) Object.assign(files, entry.files)
    for (const [filePath, content] of Object.entries(files)) {
      await mkdir(path.dirname(path.join(work, filePath)), { recursive: true })
      await writeFile(path.join(work, filePath), content)
    }
    const run = (...args: string[]) => execFileSync('git', ['-c', 'user.name=bench', '-c', 'user.email=bench@localhost', '-c', 'core.autocrlf=false', ...args], { cwd: work, maxBuffer: 1024 * 1024 * 1024 })
    run('add', '-A')
    run('commit', '--quiet', '-m', 'synthetic project')
    run('push', '--quiet', remote, 'main')
    await RepositoryPublisher.forProject(projectsRoot, key, place, WRITER).ensureClone()
  })
  const publisher = RepositoryPublisher.forProject(projectsRoot, key, place, WRITER)
  const cloneDir = path.join(projectsRoot, key, 'repository.git')
  const objects = execFileSync('git', ['count-objects', '-vH'], { cwd: cloneDir, encoding: 'utf8' })
  console.log(`Repository: the clone's ${objects.match(/size(?:-pack)?: .*/g)?.join(', ')}; written in ${ms(setUpMs)}\n`)
  gitReport('the set up')

  const source = { writer: WRITER, read: () => publisher.localEvents() }

  // 1. A load: the clone, and an empty buffer.
  const oldFile = `${file}.old`
  await copyFile(file, oldFile)
  await store.remove(key, new Set(events.map((event) => event.id)))
  heapNow()
  const fresh = new ProjectLog(store, key, false, source)
  const [loaded, loadMs] = await timed(() => fresh.events())
  row('load from the clone (empty buffer)', ms(loadMs))
  gitReport('the load')
  row('  events in memory', String(loaded.length))
  row('  peak heap during it', `${(peak / 1e6).toFixed(0)} MB`)

  // 2. The first start after the upgrade: the clone, and the old full file.
  await copyFile(oldFile, file)
  heapNow()
  const old = new ProjectLog(new JsonlStore(projectsRoot), key, false, source)
  const [, firstMs] = await timed(() => old.events())
  row('first start: the clone plus the old events.jsonl', ms(firstMs))
  row('  peak heap during it', `${(peak / 1e6).toFixed(0)} MB`)

  // 3. Its first trim: what the remote has, then the buffer rewritten, with appends going on.
  const buffer = await old.bufferEvents()
  const [remoteHas, checkMs] = await timed(() => publisher.checkRemote(buffer, []))
  row('trim: fetch and find the buffer\'s events on the remote', ms(checkMs))
  gitReport('the check')
  let appending = true
  let longest = 0
  let appended = 0
  const appends = (async () => {
    while (appending) {
      const start = performance.now()
      await old.append({ id: `ev_during_${appended++}`, at: new Date().toISOString(), type: 'session_registered', session_id: 'bench', source: 'startup', writer: WRITER } as DrillmasterEvent)
      longest = Math.max(longest, performance.now() - start)
    }
  })()
  const [, trimMs] = await timed(() => old.trim(remoteHas.ids))
  appending = false
  await appends
  row('trim: rewrite the buffer', ms(trimMs))
  row('  appends during it, and the longest wait of one', `${appended}, ${ms(longest)}`)
  row('  events.jsonl after it', `${((await stat(file)).size / 1e3).toFixed(1)} kB`)
  row('  events in memory, before and after', `${loaded.length + appended} = ${(await old.events()).length}`)
} finally {
  clearInterval(sampler)
  await root.remove()
}
