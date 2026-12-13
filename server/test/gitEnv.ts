// Git in the tests runs without its automatic maintenance and gc. A fetch otherwise starts
// `git maintenance run --auto` in the background (13 of the 235 git processes one repository test
// spawned), which outlives the call and loads the tests that run after it. The tests' repositories
// live for seconds, so they never need it.
const SETTINGS: [string, string][] = [
  ['maintenance.auto', 'false'],
  ['gc.auto', '0'],
]

const count = Number(process.env.GIT_CONFIG_COUNT ?? 0)
SETTINGS.forEach(([key, value], i) => {
  process.env[`GIT_CONFIG_KEY_${count + i}`] = key
  process.env[`GIT_CONFIG_VALUE_${count + i}`] = value
})
process.env.GIT_CONFIG_COUNT = String(count + SETTINGS.length)
