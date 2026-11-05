# Test configuration and seed safety plan

1. Match the default Playwright backend readiness port to the API's 5001 default and explicitly pin that child process port.
2. Share only portable browser launch settings across UI suites; preserve each suite's selection, devices, timeouts and server lifecycle.
3. Block seeding before Prisma initialization unless the target is a deliberately acknowledged local disposable database, in development/test, outside hosted/CI environments. Test the pure guard without database access.
4. Retain UI migration tools unless their completed/obsolete status can be established; no callers alone is insufficient evidence.
5. Document browser installation, test/server prerequisites and seed restrictions. Run config discovery, targeted safe tests and both builds; never start the migration-bearing default E2E server or seed.
