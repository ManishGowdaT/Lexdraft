# Login and logout audit and fix record

Date: 2026-10-05. Scope: CLIENT, BOSS (Partner), EMPLOYEE (Lawyer) authentication and session lifecycle only. The plan below is now implemented in the listed auth files. No database migrations, production logins, or session revocations were performed.

## Existing flow

- Login pages: `/client/login`, `/login/partner`, `/login/lawyer`. `/login` offers staff sign-in options. All use `POST /api/auth/login` with an optional expected role.
- The backend looks up the account, checks credentials, account status, expected role and Client email verification. It creates an AuthSession and a hashed refresh-token record in a transaction.
- Access JWT: held in frontend memory, expires after 15 minutes. Refresh JWT: HttpOnly cookie, seven days, rotated by the server. Production cookie uses Secure and SameSite=None. Origin validation protects login, refresh and logout.
- Startup calls refresh then `/auth/me`. Context supplies the authenticated account to protected routes. CLIENT uses an isolated layout; staff routes reject CLIENT; Partner routes require BOSS. Backend authentication verifies current account, role, tenant, authVersion and session revocation.
- Normal API 401 responses share one refresh promise within a tab and retry once. Context clears its workspace data on terminal refresh 401.
- Staff logout clears local state and navigates home immediately, while requesting server logout. Client logout additionally waits for that operation and then navigates to `/client/login`.
- Server logout finds the cookie token, marks its AuthSession revoked, deletes that token and clears the cookie. Existing access tokens with that session are rejected on subsequent protected API calls.

## Findings from actual code

| Priority | Finding and evidence | Possible user symptom |
|---|---|---|
| P1 | `src/services/api.ts`: in-flight refresh can call `setAccessToken` or dispatch session-expired after logout or a later login. The API module has no authentication generation/cancellation guard. Context generation guards protect many data setters, but not this module. | A delayed old response replaces a newer account token, or unexpectedly signs out a newer session. |
| P1 | `src/services/sessionInitialization.ts`: startup refresh uses a separate promise from the API refresh coordinator. Initialization returns null for every error, including timeout, 409 and server outage; a successful refresh followed by failed profile load also leaves the API token set. | An otherwise valid session appears logged out after a temporary failure. |
| P1 | `server/src/services/auth.service.ts`: refresh checks session state before its transaction and later relies on that earlier session snapshot. Its final session update is unconditional. Logout revocation and token deletion are separate operations. | Concurrent refresh/logout can issue rotated credentials for a revoked session. Authentication still rejects the revoked session, but refresh and cookie state become inconsistent. |
| P1 | No cross-tab session coordinator was found. Refresh promises are tab-local; backend returns 409 for a recently consumed token. Frontend does not recover from that conflict and clears its token. Delayed token reuse after ten seconds revokes the session. | Simultaneous tabs can encounter failed refreshes or unexpected expiry. This is a concurrency risk, not a reproduced production incident. |
| P1 | `AppContext.tsx`: logout swallows request failure and always reports successful sign-out. A surviving HttpOnly cookie can restore the session on reload if revocation/clear-cookie never completed. | User signs out, refreshes, and appears signed in again. |
| P2 | `ClientLayout.tsx`: a second navigation occurs after awaiting logout, potentially up to the API timeout; logout controls have no shared pending state. | Late redirect interrupts navigation or a new login; repeated clicks produce concurrent logout requests. |
| P2 | Refresh treats only 401 as terminal in the API module, while server refresh can return 403 for suspended/unverified accounts. Other failures also clear the token without updating the context. | Workspace remains rendered with failing requests or inconsistent authentication state. |
| P2 | `routing.ts`, `LoginPage.tsx`, `App.tsx`: return destinations are restricted to local known routes, but are not filtered by the actual authenticated role. | A successful login can lead to an inaccessible workspace or an extra redirect instead of the expected role home. Backend authorization remains enforced. |
| P2 | `AppContext.tsx`: login and account switching accept an optional password and substitute `password123`. | Callers can silently submit an unintended credential. Require an explicitly supplied password; this is not an authentication bypass. |
| P2 | `auth.service.ts`: general refresh transaction errors are converted into 401. | A database outage is reported as session expiry and may trigger unnecessary sign-out. |

Deployment checks still required: actual production cookie acceptance, configured frontend origin/CORS, browser third-party-cookie restrictions, and deployed frontend/backend version alignment. Do not infer a configuration fault from code alone. No secrets or environment values were printed during this audit.

## Fix sequence

Implementation status: frontend session epochs prevent delayed old requests from changing the current session; refresh uses one coordinator and a cross-tab lock; sign-in/sign-out cookie operations share that lock; other tabs receive invalidation events; session logout revokes the session and its rotated token family atomically; temporary backend errors remain retryable; Client sign-out has one immediate role-appropriate redirect; login requires an explicit password; and post-login destinations are filtered against the authenticated role. Focused tests were added for single-flight refresh and a refresh completing after logout. The browser-driven production cookie and database concurrency checks remain release-gate work.

### 1. One frontend session coordinator

Files: `src/services/api.ts`, `src/services/sessionInitialization.ts`, authentication methods in `src/context/AppContext.tsx`.

- Establish a shared session epoch and explicit checking/authenticated/anonymous/signing-out/recoverable-error states. Advance the epoch before logout/account transitions.
- Make startup and normal API refresh use one coordinated operation. Every refresh, profile result, retry and expiry event must belong to the initiating epoch.
- Ignore stale results and cancel obsolete work; never retry an old account's request using a new account's credentials. Do not treat cancellation as a session failure.
- Distinguish definitive authentication rejection from network timeout, conflict and server outage. Keep checking/retry behavior recoverable and avoid clearing a valid newer session.
- Require password input explicitly and remove fallback credentials in authentication methods. Preserve the server's role checks.

Acceptance: delayed refresh cannot restore a signed-out account, overwrite a subsequent login, or expire a newer session. StrictMode startup still issues one coordinated refresh/profile sequence.

### 2. Atomic server refresh and logout

Files: `server/src/services/auth.service.ts`, `server/src/controllers/auth.controller.ts`, relevant repository helpers.

- Serialize refresh and logout against the same AuthSession inside transactions, using a session-row lock or an equivalent conditional database operation. Read and validate current revocation/expiry/version in that transaction, not an earlier snapshot.
- Refresh consumption, replacement-token creation and session update must commit together. Revocation and deletion of that session's refresh-token family must commit together. Logout remains idempotent.
- Preserve replay detection. A narrowly classified concurrent rotation conflict must not revoke a legitimate session or bypass authorization.
- Use shared cookie set/clear options with an explicit path. Clear the browser cookie on logout failure as appropriate while clearly reporting failure to revoke the server session; never report global revocation when only local state was cleared.
- Preserve meaningful 5xx/temporary-outage errors; do not turn all database failures into 401. Use machine-readable authentication error codes so the frontend can distinguish revoked, expired, verification-required, conflict and outage states.
- Existing AuthSession and RefreshToken models appear sufficient. No schema migration is proposed; confirm indexes and locking requirements during implementation.

Acceptance: after successful logout, access and refresh credentials from that session remain unusable, including when refresh overlaps logout. Other devices' independent sessions remain valid.

### 3. Browser tab coordination

- Coordinate refresh across tabs using an origin-scoped lock where supported and a bounded fallback. Waiters re-read the latest cookie through a coordinated refresh after the winning tab completes; do not broadcast raw tokens.
- Broadcast sign-out/account-change events using BroadcastChannel with a storage-event fallback. Clear old account state in all tabs and revalidate identity after a shared-cookie account change.
- Recover from a documented rotation-conflict response with bounded retry after the competing rotation completes. Preserve hard rejection for replay/revocation.
- Define semantics: one browser cookie represents one current account. Different roles cannot reliably hold independent accounts in different tabs sharing that cookie; separate browser profiles support independent sessions.

Acceptance: two tabs renewing together do not trigger repeated rotation or legitimate-session revocation; logout clears the old workspace from all tabs.

### 4. Consistent role routing and logout UX

Files: `src/App.tsx`, `src/routing.ts`, `src/components/auth/LoginPage.tsx`, `src/components/common/Header.tsx`, `src/components/client/ClientLayout.tsx`.

- Choose one logout destination and owner for navigation based on the initiating role. Remove the Client layout's delayed second redirect.
- Expose shared logout pending state, disable repeated submissions and prevent a late completion from redirecting a newer login.
- Resolve returnTo against the actual backend-authenticated role as well as the existing local-route allowlist. Use the proper role home when the destination is unauthorized.
- Show clear retry guidance for temporary session-check failure. Show signed-out status accurately if server revocation did not complete.
- Retain existing page designs and business navigation; update only authentication-related controls, messages and guards.

## Verification and release gate

Use mocked tests for deterministic timing and a controlled test database for real revocation/cookie integration. Do not exercise destructive session tests on production accounts.

For EACH role:

1. Correct login reaches the correct workspace; bad credentials fail; wrong-role entry fails; pending/unverified Client and suspended staff cannot log in.
2. Reload, direct protected URL and safe returnTo restore the same account. Cross-role and external destinations do not grant access.
3. Several simultaneous expired-access requests perform one refresh and retry once. Blob downloads obey the same lifecycle rules.
4. Delay refresh, then log out; delay refresh, then log in as another account. Old results must neither restore nor overwrite identity or data.
5. Logout twice, logout during slow network, logout failure, reload after logout, and browser Back never restore a successfully revoked session.
6. Two tabs refresh together; log out from one; switch account in one. Both tabs converge without stale-account actions or data.
7. Test 401, account-state 403, rotation 409, timeout and 5xx separately. Only definitive authentication failures trigger expiry.
8. Replay a consumed refresh token outside the concurrency window; verify server protection remains intact. Password reset/authVersion changes invalidate affected sessions.
9. Check deployed Secure/HttpOnly cookie attributes, path and clear-cookie behavior, allowed Origin, credentialed CORS, and supported Chrome/Edge/Safari cookie policies on staging HTTPS.

Release only after auth tests, focused three-role browser tests and controlled backend concurrency tests pass. Run frontend/backend builds. Roll back frontend and backend together if a response-code contract changes; retain existing database state and never weaken role/session checks as a rollback mechanism.

## Audit verification results

- `npx vitest run tests/unit/authSessionCoordinator.test.ts tests/unit/sessionInitialization.test.ts tests/unit/sessionScopedState.test.ts tests/unit/authLoginSchema.test.ts tests/unit/authorizeStaff.test.ts tests/unit/authenticateDatabaseErrors.test.ts`: **6 files passed, 17 tests passed**.
- Frontend `npm run build`, `npm run typecheck`, and backend `npm --prefix server run typecheck`: **passed**. The build retains the repository's existing large-chunk advisory.
- Initial command `npm run test:unit --` followed by those paths also ran the entire unit directory because the script already includes `tests/unit`: **70 files passed, 4 failed; 310 tests passed, 9 failed**. Failures were in `MortgageDeedTypes`, `emailSmtpTransport`, `documentTypesPhase8`, and `pdfTemplateFillPhase6`. They are outside the requested auth scope; not fixed or classified as pre-existing beyond observing that no app code was changed during this audit.
- Existing tests demonstrate basic session initialization, scoped state, login schema, staff authorization and database-error handling. They do not establish that the identified concurrency risks are fixed.
- No live three-role browser login, real-cookie logout, production database or staging integration test was run. The reported intermittent production symptom is not yet tied to one reproduced trigger.
- A Playwright E2E attempt started the project's dev-server webServer, whose `predev` script killed the process on port 5001. The harness was stopped while Prisma was loading its schema, before any `migrate deploy` output or E2E result. Restart the local backend manually when needed; do not assume the interrupted E2E run passed.

## Scope boundary

The implementation changed only authentication/session/routing files and focused tests. It did not change drafting, review, document release, payments, delivery, catalogue, analytics, settings or role permissions. No new account-matter mapping or Client workflow was added.
