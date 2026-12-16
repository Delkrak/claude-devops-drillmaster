// Issue #59: every test also checks each project's in-memory log. Each snapshot of it is compared
// with a fresh read and fold of the store, and the events and states it hands out are frozen, so
// code that changes one throws. Tests that time or count the log turn it off with `checkLog: false`.
process.env.DRILLMASTER_CHECK_LOG ??= '1'
