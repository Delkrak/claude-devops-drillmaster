#!/usr/bin/env node
// Times the local buffer of issue #68 on a synthetic Drillmaster repository: a load from the clone,
// the first start of an old project with its full events.jsonl, that first trim, and the longest an
// append waits during it.
//
//   node --expose-gc scripts/bench-buffer.mjs [--items 300] [--traces 100]
//
// Everything lives in a throwaway temp folder, never under ~/.drillmaster, and is removed after.
import { register } from 'tsx/esm/api'

register()
await import('./bufferBenchRun.ts')
