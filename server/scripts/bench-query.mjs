#!/usr/bin/env node
// Times query_logs on a synthetic project with a long history (issue #74, round 31 D8): a query right
// after one appended trace, and the heap it adds.
//
//   node --expose-gc scripts/bench-query.mjs [--items 1000] [--traces 100]
//
// The project lives in a throwaway temp folder, never under ~/.drillmaster, and is removed after.
import { register } from 'tsx/esm/api'

register()
await import('./queryBenchRun.ts')
