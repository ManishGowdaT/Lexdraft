# Role-Isolated Sessions — Phase 4 Implementation

Date: 2026-10-12  
Status: implemented; automated checks passed. Real-browser cookie-jar verification remains for the final verification phase.

## What changed

- Refresh promises are tracked by session epoch and boundary, preventing an in-flight refresh for one workspace from being reused by another.
- Web Locks now serialize refresh and logout operations by cookie boundary. The `auto` boundary takes both locks in a consistent order because a public sign-in/restore can resolve to either stored role.
- A boundary change invalidates pending work and clears the previous in-memory access token. When startup restoration resolves `auto` to the role returned by the authenticated profile, it keeps the valid token.
- API requests capture their starting epoch and boundary. A late 401, refresh, blob request, or retry cannot commit or retry with a token after the tab changes workspace.
- Login already checks the session generation before applying its response. Logout now checks its generation before showing a completion/failure message, so a late result cannot misreport status after a newer login.
- The backend refresh transaction remains authoritative for rotation/replay protection; if Web Locks are unavailable, its existing conflict response and bounded retry remain the fallback.

## Verification

- Frontend typecheck: passed.
- Focused auth checks: 6 files passed, 26 tests passed, including boundary lock names, stale refresh rejection, broadcast isolation, and refresh/session initialization behavior.
- Frontend production build: passed. The existing large JavaScript chunk advisory remains.
- `git diff --check`: passed (with Git's LF-to-CRLF normalization notice on one test file).
- No backend code, database schema, production data, or environment settings changed in Phase 4.

## Remaining

No manual configuration or migration is needed. Phase 5 should exercise two real tabs and the production-like HTTPS cookie/CORS flow (Client + Partner, same-boundary sign-out, refresh in both tabs, and legacy-cookie transition) before the complete feature is declared production-verified.
