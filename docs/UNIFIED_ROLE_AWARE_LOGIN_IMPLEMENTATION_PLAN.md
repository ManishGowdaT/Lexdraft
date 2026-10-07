# Unified Role-Aware Login Implementation Plan

## Goal

Provide one sign-in entry point for all LexDraft users. A user enters their email and password once; the server authenticates the account, reads its stored role and organization, and returns the user to the correct workspace. The user must not select or claim a role during sign-in. Logout must always return to that same unified entry point and revoke the current session.

The login screen is unified; account provisioning and authorization remain role-aware. A Client account, Lawyer (`EMPLOYEE`) account, and Partner (`BOSS`) account keep their existing roles and permissions.

## Current behavior and code evidence

- `src/components/auth/LandingPage.tsx` shows a “Choose your role” overlay, with separate Partner, Client, and Lawyer actions.
- `src/App.tsx` exposes `/login`, `/login/partner`, `/login/lawyer`, and `/client/login`; the three role-specific routes pass an expected role into `LoginPage`.
- `src/components/auth/LoginPage.tsx` renders separate role-specific sign-in headings and passes the selected `expectedRole` to the login API. The generic `/login` page currently asks users to choose Partner or Lawyer and does not offer Client sign-in.
- `src/context/AppContext.tsx` already maps the role returned by the server to the matching workspace and clears local workspace state on logout. Logout currently preserves a Client-vs-staff distinction in its redirect (`/client/login` or `/login`).
- `server/src/services/auth.service.ts` finds the account by normalized email, verifies the password, checks the account's stored role/status/email verification, then issues a session. Its optional `expectedRole` check is UI-driven and should no longer be needed for the unified login.
- `server/src/controllers/auth.controller.ts` sets an HTTP-only refresh cookie; `/auth/logout` revokes the refresh-token session and clears the cookie.
- `src/App.tsx` role guards and server route authorization must remain the enforcement points after login. Hiding a page or control in the UI is not sufficient authorization.
- Registration, email verification, password reset, invitation acceptance, protected-route redirects, session expiry, and cross-tab invalidation contain role-specific links/redirects that must be reconciled with a single canonical login path.

## Product and security decisions

1. The canonical URL is `/login` for every interactive sign-in.
2. `/login` shows one email/password form and no role selector.
3. The server determines identity and permissions from the authenticated account record. The browser never sends a role as authority.
4. The post-login destination is chosen from the server-returned role: Partner → `/partner-dashboard`; Lawyer → `/my-workbench`; Client → `/client`. A validated `returnTo` may override this only when it is allowed for that role.
5. Invalid email/password responses remain indistinguishable. Do not reveal whether an email belongs to a Client, Lawyer, Partner, or any account.
6. Logout clears client-side credentials and account-scoped data immediately, requests revocation of the current server session, and navigates to `/login` regardless of the current workspace. The UI must clearly report when local sign-out succeeded but the server could not confirm revocation.
7. Existing bookmarks and emailed links to legacy role-specific login URLs remain compatible through redirects to `/login`, preserving only a validated `returnTo`; they must not constrain authentication to the URL's old role.
8. Public Client registration remains Client-only and separate from login. Account creation/invitations continue to assign roles through trusted server-side flows.

## Phased implementation

### Phase 0 — Baseline and route inventory

- Record current login behavior and entry points in the codebase.
- Inventory links to `/login/partner`, `/login/lawyer`, and `/client/login` across the app, email templates, registration/verification, password reset, invitations, tests, and documentation.
- Confirm API auth response fields and role enum for all active account types.
- Identify login-modal state in the landing page and define how the single login route replaces the role-choice overlay.
- Do not change the database role model or account data.

**Exit criteria:** every sign-in, logout, expiry, and recovery entry point is listed with its source and destination.

### Phase 1 — Canonical login experience

- Refactor `LoginPage` to show a single neutral “Sign in to LexDraft” form at `/login`, with email, password, remember-email, forgot-password, and appropriate loading/error states.
- Remove role selection from the sign-in path and stop passing `expectedRole` for normal login.
- Update the landing-page workspace overlay so its primary sign-in action opens the unified `/login` route. Keep role descriptions only as informational copy if useful; selecting one must not filter or authorize the account.
- Retain a separate, clearly labeled Client account registration action where public Client onboarding is available.
- Preserve safe deep-link return behavior and reject role-incompatible or external `returnTo` destinations.

**Exit criteria:** every user reaches the same email/password form, regardless of which sign-in link they opened.

### Phase 2 — Server-authoritative identity and authorization

- Make the normal login request accept only email and password (plus explicitly non-authoritative telemetry if needed); remove or deprecate `expectedRole` from the interactive login schema and client calls.
- Continue resolving normalized email to the account record, verifying password, active status, Client email verification, organization membership, and session policy on the server.
- Return the trusted account role and organization context with the authenticated profile. Do not accept a client-supplied role, organization, permission flag, or workspace as authority.
- Keep route authorization and permission checks server-side. Confirm `BOSS`, `EMPLOYEE`, and `CLIENT` endpoint permissions; account-specific flags remain separate from role.
- Preserve generic credential errors and rate limiting. Review logging to ensure credentials and tokens are never logged.
- Decide and document behavior for duplicate email addresses across organizations. If email is not globally unique, require an organization identifier or a verified organization discovery step without revealing account existence.

**Exit criteria:** authorization comes from server identity and current account state, never from the browser's selected workspace.

### Phase 3 — Role-aware routing and compatibility

- Route successful login using the server-returned role and a role-safe return target.
- Consolidate normal protected-route redirects to `/login?returnTo=...`; preserve validated deep links across authentication.
- Change `/login/partner`, `/login/lawyer`, and `/client/login` into compatibility redirects to `/login`, preserving a sanitized `returnTo` only.
- Update reset-password completion, verification success, registration completion, invitation acceptance, and expired-session flows to link to `/login` while preserving any safe continuation.
- Ensure authenticated users opening `/login` go directly to their own role's default workspace or a permitted return target.

**Exit criteria:** no path can place a user in a workspace inconsistent with their stored role; old links do not break.

### Phase 4 — Unified logout and session lifecycle

- Use `/login` as the post-logout destination from every workspace and from every logout control.
- Keep local logout immediate: invalidate in-flight session work, clear access tokens, remembered in-memory profile, selected entities, notifications, and all account-scoped data before rendering the login screen.
- Revoke the current refresh-token session server-side and clear the HTTP-only cookie using matching cookie attributes.
- Ensure the API client cannot silently refresh or retry protected requests after explicit logout; keep refresh/logout concurrency serialized so a stale refresh cannot resurrect a logged-out session.
- Keep “sign out this device” behavior distinct from any future “sign out all devices” capability; do not imply that current logout revokes other sessions.
- Handle offline/server failure honestly: the browser stays locally signed out, reports that server revocation could not be confirmed, and retries are not allowed to restore the old local session.
- Keep cross-tab logout/session invalidation behavior aligned with the same unified destination.

**Exit criteria:** all logout controls and session-expiry paths end at `/login`; the current server session is revoked or the UI states that revocation could not be confirmed.

### Phase 5 — User, route, and security coverage

- Add/adjust unit tests for login payloads, role mapping, route-safe redirects, legacy login redirects, generic credential failures, local state clearing, logout destination, cookie clearing, refresh/logout races, and Client verification requirements.
- Add authorization contract tests proving a logged-in user cannot access another role's endpoints by changing the URL or request payload.
- Run formatting/static checks and the relevant unit/integration suites first. Do not begin E2E until code-level checks and contracts pass.
- Then run E2E across Partner, Lawyer, and Client accounts: same login form; correct workspace routing; denied cross-role routes; expired session; logout from each workspace; back-button behavior; old login URL compatibility; and sign-in recovery links.
- Verify on Render staging before production rollout. Do not change live production accounts, passwords, or role assignments as part of the UI migration.

**Exit criteria:** code-level checks pass before E2E; E2E confirms all three roles use one entry point and correct permissions; staging rollout is reviewed before production.

## Acceptance criteria

- There is one visible sign-in form and one canonical login URL.
- Users cannot select or self-assign their role during login.
- The server's current account record determines role, organization, and permissions.
- Each role lands in its correct workspace after sign-in, including valid deep links.
- Changing URLs or request fields cannot bypass role checks.
- Client registration and verification remain functional and create only Client accounts through trusted server flows.
- Logout from any page clears the current browser session, requests server revocation, and returns to `/login`.
- Legacy login URLs and recovery links safely redirect to the unified form.
- Credentials, access tokens, and refresh tokens are not exposed in logs, URLs, or browser persistent storage.
- Code-level validation is completed before E2E, followed by a staging review before production.

## Rollout and operational notes

- Deploy the frontend and backend changes together so old paths are redirected while all clients use the revised auth request contract.
- Keep old URL aliases during rollout; removing them is not required for this plan.
- No role migration is expected because `User.role` remains the authoritative enum. Do not edit production user rows to implement the unified UI.
- Confirm cookie `Secure`, `HttpOnly`, `SameSite`, domain/path, trusted-origin/CSRF protections, and frontend/backend origins in the actual Render deployment before calling the flow production-ready.
- Monitor login failure rates, 401/403 responses, session-refresh errors, and logout revocation errors after staging and production deployment.

## Out of scope

- Changing the role taxonomy or merging Client and staff accounts.
- Enabling public self-registration for Partner or Lawyer accounts.
- Adding SSO, MFA, passwordless login, organization discovery, or global sign-out unless separately approved as follow-up scope.
- E2E execution during plan creation.

## Implementation status — 2026-10-07

- Implemented the unified `/login` form. The browser submits email and password; the returned server role determines the workspace.
- Updated the landing-page sign-in overlay to provide one sign-in action and a separate Client account registration link.
- Kept `/login/partner`, `/login/lawyer`, and `/client/login` as compatibility redirects to `/login`. Only a validated `returnTo` is carried across.
- Updated protected-route, logout, session-expiry, registration, email-verification, and password-reset destinations to use `/login`.
- Kept server role checks, role-based route guards, Client verification rules, and the existing role-specific account model unchanged. The API continues to accept the optional legacy `expectedRole` field for older clients, but the unified UI does not send it; it can only reject a role mismatch and cannot grant authority.
- Updated the browser-test expectations for the unified form and legacy URL behavior. The existing session-initialization E2E fixture also needed to reflect the app's partner-only payments view.
- Verification completed in order: frontend typecheck passed; six targeted unit test files passed (25 tests); production frontend build passed; then all nine focused mocked browser cases passed across `routing.spec.ts` and `authSessionPhase1.spec.ts`. `git diff --check` passed with only existing line-ending notices. The build still reports the large JavaScript chunk advisory.
- Browser verification used `playwright.auth-session.config.ts`, which runs only the frontend against API mocks. No database connection, migration, production account, or stored role data was modified.
