# Role-Isolated Sessions — Phase 0 Findings

Date: 2026-10-12  
Scope: read-only discovery for keeping Client and staff (Partner/Lawyer) sessions active in separate tabs of the same browser profile.

## Phase 0 outcome

The sign-out is reproducible from the current code path and does not require a Render-specific failure to explain it. The application explicitly invalidates every same-origin tab when any tab begins a login or logout, and all workspaces use one backend refresh-cookie name. The browser shares cookies between tabs, while each tab holds its access token in its own JavaScript memory.

The server does not appear to revoke a user’s other sessions merely because they log in again: `loginUser` creates a new `AuthSession` and `RefreshToken` record for each login. The collision is at the browser cookie and frontend cross-tab coordination layers.

## Current flow and evidence

1. The unified login submits credentials without an `expectedRole`; the server looks up the account and returns its stored role. Role authorization remains server-side.
2. Each successful login creates a separate session ID and refresh-token record. The database already models multiple sessions and token families (`AuthSession`, `RefreshToken`); no schema migration is indicated for role separation.
3. The server currently sets, reads, rotates, and clears the same `lexdraft_refresh_token` cookie for every role. It is HttpOnly; production uses Secure and SameSite=None. No cookie Domain is specified, so it is host-only to the API host, but all tabs calling that API share it.
4. The frontend stores the access token in module memory per tab. A single-origin `BroadcastChannel` named `lexdraft-auth` (with a localStorage fallback) handles invalidation messages globally.
5. `AppContext.login` broadcasts invalidation before the login request. Other authenticated tabs clear workspace state and redirect to login. Logout does the same. This alone explains the immediate sign-out observed when another role signs in.
6. Even without that broadcast, the second role would overwrite the shared refresh cookie. When the first tab later refreshes its access token, the refresh endpoint would see the second role’s cookie. That can produce an identity mismatch or authentication failure. The cookie lock serializes rotation but cannot isolate role sessions.
7. Client, Partner, and Lawyer all currently use the same `/auth/login`, `/auth/refresh`, and `/auth/logout` endpoints. `expectedRole` is optional and checked against the stored account role, not used as an authorization grant.

## Roles and intended boundary

- **Client session:** isolated from staff sessions.
- **Staff session:** shared by Partner (`BOSS`) and Lawyer (`EMPLOYEE`) for this change. Existing application routes already treat them as staff roles with different permissions.
- **Same-workspace tabs:** remain coordinated. Logging out or changing accounts in one Client tab should sign out other Client tabs; equivalent behavior applies to staff tabs.
- **Different workspaces:** Client and staff sign-in, refresh, expiry, and logout must not invalidate or replace one another.

This matches the user’s stated Client-plus-Partner use case and the prior plan’s assumption that Partner and Lawyer share the staff session boundary.

## Constraints and security invariants for implementation

- Keep refresh tokens HttpOnly; never put them in localStorage, sessionStorage, URLs, or frontend-readable state.
- Let the backend derive the authenticated user role from the validated session token. A cookie selector/workspace hint must never grant a role; reject a token whose role does not match its session boundary.
- Set, rotate, and clear only the cookie belonging to the resolved session boundary. Keep cookie flags consistent and use identical path/options when clearing.
- Preserve refresh rotation, replay detection, session revocation, `authVersion` checks, role authorization, and trusted-origin protections.
- Scope cross-tab events and refresh coordination by workspace boundary. Do not broadcast access or refresh tokens.
- Preserve independent AuthSession rows. Logging out one workspace must revoke only the relevant session, not all sessions for the user or browser.
- Account for the existing `lexdraft_refresh_token` during rollout. Decide a safe compatibility path (role-validated one-time migration to the new cookie, or a clearly communicated reauthentication) before release; do not silently treat the old cookie as both new sessions.

## Existing coverage and gaps

- Existing focused unit coverage checks same-tab refresh sharing and rejects a refresh result that arrives after local invalidation.
- Existing browser auth tests cover single-tab route restoration and logout with mocked API calls.
- Existing coverage does not prove two tabs can hold Client and staff sessions concurrently; it does not exercise real cookie jar behavior, role-specific cookie selection, cross-workspace logout isolation, or legacy-cookie rollout.
- No live Render session or production database was accessed. No credentials, environment values, or database state were read or changed.
- No tests were run in this discovery phase; the work was code inspection only.

## Recommended implementation sequence

1. Define `CLIENT` versus `STAFF` session boundary mapping centrally on the server and client; preserve the actual role in authorization.
2. Add distinct host-only HttpOnly refresh cookies for Client and staff. Update login to set the cookie after resolving the user role; update refresh/logout to select, validate, rotate, and clear only the matching cookie.
3. Replace global cross-tab invalidation with boundary-scoped events. Do not invalidate the staff tab when Client login starts; after authentication, synchronize only tabs in the same boundary. Keep same-boundary logout and account switching coordinated.
4. Make refresh locks boundary-specific and verify stale refresh/login/logout completions cannot overwrite newer state in that boundary.
5. Add unit and browser tests for cookie choice, role mismatch rejection, same-boundary synchronization, cross-boundary isolation, simultaneous refresh, logout, and legacy-cookie transition.
6. Verify production cookie/CORS behavior on staging HTTPS before rollout. Release frontend and backend changes together and monitor auth failures; keep a rollback path that does not weaken server role checks.

## Phase 0 completion

Discovery is complete. The issue is localized to shared browser session coordination, not the database schema or a demonstrated Render outage. No application behavior or session data was changed.
