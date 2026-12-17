import { vi } from 'vitest'

/**
 * The time a test that publishes to a Drillmaster repository may take. Each such test spawns
 * a few hundred git processes (235 in pin-hold's "moves the pin to its version"), 3 to 8 seconds
 * on Windows when the machine is otherwise idle. Under the load of other test runs on the same
 * machine (several build sessions at once) they took more than the 20 seconds every other test
 * gets, and failed though nothing was wrong. The shim's pin move is one too: about 90 git
 * processes one after another, 9 to 23 seconds per move in a full run under 16 busy loops (round 30),
 * where it ran past 20 seconds. 60 seconds is the time the git adapter gives one git
 * command (GIT_TIMEOUT_MS).
 */
export const REPOSITORY_TEST_TIMEOUT_MS = 60_000

/** Call at the top of a test file whose tests publish to a Drillmaster repository. */
export function useRepositoryTimeout() {
  vi.setConfig({ testTimeout: REPOSITORY_TEST_TIMEOUT_MS, hookTimeout: REPOSITORY_TEST_TIMEOUT_MS })
}
