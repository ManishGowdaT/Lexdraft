# Role-Isolated Sessions — Phase 2 Implementation

Date: 2026-10-12  
Status: server and API cookie partitioning implemented. Cross-tab invalidation isolation is implemented in Phase 3.

## What changed

- Added distinct HttpOnly refresh cookies: `lexdraft_client_refresh_token` for `CLIENT`, and `lexdraft_staff_refresh_token` for `BOSS`/`EMPLOYEE`.
- The backend maps the stored user role to the cookie partition. Refresh and logout requests identify the requested boundary with `X-LexDraft-Session-Boundary`; the API validates that the persisted session role belongs to that boundary before rotating or revoking it.
- Added the boundary header to credentialed CORS preflight allow-headers. Existing origin validation, Secure, SameSite, HttpOnly, and host-only behavior remain in place. Cookie set and clear operations now use an explicit matching root path.
- The frontend selects a boundary from its workspace route, sends it on refresh/logout, and adopts the server-returned role boundary after login/session restoration. Public/ambiguous routes use `auto`: the server restores a session only when one workspace partition is available; it returns a conflict rather than guessing when both are present.
- Kept the old `lexdraft_refresh_token` as a compatibility path. Old clients that omit the boundary header continue using it. New clients can migrate it only when the server-side token record confirms its role matches the requested boundary. During migration, the old and new cookie are kept in sync only for that same session. A login in one workspace preserves a legacy cookie belonging to the other workspace.
- No Prisma schema, migration, environment variable, or database data changes were made.

## Safety checks

- Unknown boundary headers fail with 400.
- A legacy token belonging to another workspace is not consumed or cleared by a refresh/logout request for the wrong boundary.
- A boundary mismatch is rejected before refresh-token replay cleanup, so a wrong-workspace request cannot trigger that cleanup for the other role's session.
- Logout revokes the selected workspace session and, when present, the legacy session only if its persisted role belongs to that same workspace. The other workspace cookie/session is left intact.
- Role authorization remains based on the actual user role from the database and signed access token; the boundary header is only a cookie selector.
- Focused coverage: boundary mapping/path selection, cookie-selection policy and legacy behavior, cross-boundary refresh rejection before replay handling, plus existing refresh/session initialization coverage.

## Verification

- Frontend `npm run typecheck`: passed.
- Backend `npm run typecheck`: passed.
- Frontend production `npm run build`: passed (existing large JavaScript chunk advisory remains).
- Backend `npm run build`: passed, including Prisma Client generation; no database connection or migration was run.
- Focused Vitest run (`authSessionBoundary`, `authRefreshBoundary`, `authSessionCoordinator`, `apiSessionBaseline`, `sessionInitialization`): 5 files passed, 21 tests passed.
- No live Render account, production cookie jar, database, or session records were accessed.

## Remaining work and release status

Phase 2 is complete as a server/API cookie-boundary change. Phase 3 now scopes cross-tab invalidation by workspace. Boundary-specific refresh coordination and stale completion hardening remain, followed by simultaneous-tab browser verification and HTTPS staging checks. Do not treat the full multi-role experience as production-verified until those phases pass.

No manual Render setting or database migration is required. Frontend and backend should be deployed from the same release commit; the backend still accepts the legacy no-header protocol for rolling compatibility.
