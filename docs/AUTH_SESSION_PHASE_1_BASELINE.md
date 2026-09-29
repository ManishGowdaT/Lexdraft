# Auth and Routing Phase 1 Baseline

## Scope

Phase 1 adds characterization tests and records the verified baseline. It does not change application, API, or server behavior.

## Observed route behavior

| Scenario | Current result | Assessment |
| --- | --- | --- |
| Guest opens `/document-generator` | Redirects to `/login?returnTo=%2Fdocument-generator` | Expected protected-route behavior |
| Authenticated Lawyer opens `/payments-delivery` directly | Route renders | Expected: shared sidebar route; server delivery mutations remain Partner-only |
| Authenticated Lawyer opens `/firm-analytics` or `/settings` | Route renders Access Denied | Expected authorization behavior |
| Lawyer views sidebar | Settings link is visible despite the route being Partner-only | Confirmed navigation inconsistency |
| Authenticated user refreshes a deep route | Same route is restored after session bootstrap | Expected SPA deep-link behavior |
| User navigates with sidebar or browser Back | Route changes without another startup refresh; Back restores previous route | Expected client-side navigation behavior |

## Session baseline

- `AppProvider` wraps the route tree and performs session bootstrap on mount, not on route changes.
- `RequireAuth` and `PublicEntry` display “Checking your session…” while that initial bootstrap is pending. A hard reload creates a new app mount; normal in-app navigation does not.
- The authenticated data sync polls tasks, activity logs, and notifications every eight seconds. This is data polling, not a session check.
- In the local development runtime, a mocked API observed two startup `POST /auth/refresh` requests and two `/auth/me` requests per app mount, consistent with the development StrictMode effect replay.
- With a mocked first resource response of 401 and a successful refresh, the initiating resource request was not retried. The unit characterization test records the resulting pending request. A concurrent waiter also remains pending when refresh fails.
- Logout currently awaits the API call before clearing local auth state and does not clear the provider’s domain-data arrays.

## Test coverage added

- `tests/unit/apiSessionBaseline.test.ts` records the current refresh queue failure modes.
- `tests/e2e/authSessionPhase1.spec.ts` records development startup refresh count, shared Payments & Delivery access, route navigation behavior, and the Lawyer-visible Settings entry.
- `playwright.auth-session.config.ts` runs this frontend-only characterization suite with mocked APIs, so it does not need the live backend/database.
- Existing routing tests cover deep-link return paths, wizard route mapping, refresh, browser history, and the employee Analytics denial case.

The interactive audit used the actual frontend with a temporary local API mock because the repository backend was not listening on its configured frontend API port. Server route and token-rotation behavior was separately inspected in source. No credentials or production services were used.
