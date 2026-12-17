import { describe, expect, it } from 'vitest'
import { InvalidPipeline, parsePipeline, runPipeline } from '../../src/core/logPipeline.js'

describe('the LogQL subset, at its edges', () => {
  it('leaves a named group that took no part in the match out of the fields', () => {
    expect(runPipeline(parsePipeline('| regexp `(?:(?P<failed>\\d+) failed, )?(?P<passed>\\d+) passed`'), 'Tests 5 passed')[0]!.fields).toEqual({ passed: '5' })
  })

  it('refuses a pattern that names a capture twice, as an invalid pipeline', () => {
    expect(() => parsePipeline('| pattern "<n> passed <n> failed"')).toThrow(InvalidPipeline)
  })

  it('reads an array element in a json path', () => {
    expect(runPipeline(parsePipeline('| json first="testResults[0].status"'), '{"testResults":[{"status":"failed"}]}')[0]!.fields).toEqual({ first: 'failed' })
  })
})

