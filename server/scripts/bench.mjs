#!/usr/bin/env node
// Times a hook, tool calls and the viewer's pages on a synthetic project with a long history (issue #59).
//
//   node scripts/bench.mjs [--items 300] [--traces 100]
//
// The project lives in a throwaway temp folder, never under ~/.drillmaster, and is removed after.
import { register } from 'tsx/esm/api'

register()
await import('./benchRun.ts')
