# Role-Isolated Sessions — Phase 5 Verification

Date: 2026-10-12  
Status: auth code-level checks pass; local browser scenarios passed earlier, but their strengthened final assertions need a rerun when the Playwright Chromium binary is available. Production-like HTTPS verification remains in Phase 6.

## What changed

- Added a dedicated Playwright config and `npm run test:e2e:auth-isolation` command. It targets Vite on port 5174 and mocks every `/api/**` request, so the suite does not start the backend or run Prisma migrations. Start the frontend with `npm run dev -- --host 127.0.0.1 --port 5174 --strictPort` before running it.
- Added two same-browser-context scenarios: a Client stays signed in while a Partner signs in and out; signing out in one staff tab invalidates another staff tab in the shared staff boundary.
- The browser suite exposed a sender-tab bug: a second `BroadcastChannel` object used to post an invalidation event can deliver that event back to its own tab. The sender then treated its own account change as a remote logout. Events now include a per-tab source ID, and both BroadcastChannel and localStorage listeners ignore self-originated messages.
- Updated unit coverage to model remote messages from another tab and verify that a same-boundary self-broadcast does not invalidate the sender.
- The audit replaced legacy-cookie login classification based on JWT claims with the role in the persisted refresh-session record. It also added a compatibility fallback when `crypto.randomUUID()` is unavailable, and made the initial route snapshot explicit to avoid a stale-effect lint warning.
- Added controller-level tests for preserving a legacy Client cookie during Partner login and rejecting a legacy Client cookie before staff refresh.

## Verification

- Focused Vitest auth suite: 5 files passed, 20 tests passed.
- Dedicated Playwright Chromium suite: 2 tests passed before the audit's strengthened refresh-count assertions. A rerun of the strengthened version was blocked because the current sandbox does not have the Playwright Chromium executable installed.
- Frontend and backend typechecks: passed.
- Frontend and backend production builds: passed. Vite reports the existing large JavaScript chunk advisory.
- Lint completed with the repository's existing warnings; the session-initialization dependency warning introduced by this work was resolved.
- The broader unit suite is not green in this checkout: `MortgageDeedTypes.test.ts` has two expectation failures for the existing `witnesses.stampPaperSpace: "no"` default. This test and its implementation are outside the auth changes.

## Release readiness and manual work

Phase 1's role-to-session-boundary contract remains complete. Phase 5's auth-specific code-level checks pass; repeat the strengthened local browser check when Chromium is available, then perform Phase 6 staging checks before release verification.

No environment variable, database migration, or manual database change is needed. Before calling concurrent-role sessions production-verified, deploy frontend and backend together to an HTTPS staging environment and verify actual Set-Cookie/CORS behavior, refresh rotation in both workspaces, legacy-cookie migration, and logout in both directions. That is Phase 6; it needs a staging deployment and real browser cookie jar and has not been performed here.

## Test-run safety note

An initial attempt used the repository's standard Playwright configuration, whose backend startup runs `prisma migrate deploy` and terminates a process on port 5001 before starting. The migration command reported “No pending migrations to apply” and was stopped. No migration or database data change occurred. The broad unit suite also includes an SMTP test that attempted a provider connection; the provider rejected its test credentials, and the suite was stopped. No successful delivery was reported. Run that suite only after its mail transport is mocked. The earlier startup may have stopped a local process listening on port 5001; if that was the developer API server, restart it manually as needed.
