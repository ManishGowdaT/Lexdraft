# Role-Isolated Sessions — Phase 1 Contract

Date: 2026-10-12  
Status: complete — session partition contract established and consumed by the Phase 2/3 runtime changes.

## Boundary contract

The shared contract is in `shared/authSessionBoundary.ts`:

| Verified account role | Session boundary | Refresh cookie assigned in Phase 2 |
| --- | --- | --- |
| `CLIENT` | `client` | `lexdraft_client_refresh_token` |
| `BOSS` (Partner) | `staff` | `lexdraft_staff_refresh_token` |
| `EMPLOYEE` (Lawyer) | `staff` | `lexdraft_staff_refresh_token` |

`AuthSessionBoundary` is a browser-session partition only. It is not an authorization role and must never be accepted as proof of access. Protected routes and APIs continue to authorize using the real authenticated role (`CLIENT`, `BOSS`, or `EMPLOYEE`). `getAuthSessionBoundary` returns `null` for unknown role values, so unsupported roles fail closed when the mapping is wired into login/refresh.

## Safety decisions

- Client is isolated from the staff workspace.
- Partner and Lawyer share the staff session partition, consistent with Phase 0 and the current role-based staff workspace.
- The server will derive the boundary from the verified account/session role. A request hint can select which cookie to read but cannot elevate or change the role; mismatches must be rejected.
- Cookies will remain HttpOnly and host-only, with production Secure and current SameSite requirements preserved. Cookie path/options must match between set and clear operations.
- The current legacy `lexdraft_refresh_token` requires an explicit compatibility policy before rollout. Phase 2 must not silently reinterpret it or revoke unrelated sessions.
- No schema change is expected: current `AuthSession` and `RefreshToken` records already associate independent sessions and token families.

## Phase 1 changes

- Added the shared role-to-boundary mapping and a boundary-match helper for client and server use.
- No login, refresh, logout, cookie, cross-tab, routing, authorization, or database behavior was changed in this phase.

## Acceptance and remaining work

- The role-to-boundary mapping is explicit and centralized: complete.
- Runtime issuance and validation of separate cookies: implemented in Phase 2.
- Boundary-scoped cross-tab invalidation: implemented in Phase 3.
- Boundary-specific refresh locking and stale completion hardening: implemented in Phase 4.
- Existing-cookie transition: implemented in Phase 2 through role-validated migration; no database migration is required.
- Automated and staging HTTPS verification: later verification phase; do not treat concurrent-role behavior as fully production-verified until it passes.

No manual configuration or database migration is required for Phase 1. Existing users retain their current session behavior because this phase does not change runtime authentication. Concurrent Client and staff sign-in is not enabled yet; it becomes functional only after the cookie and cross-tab phases are complete.
