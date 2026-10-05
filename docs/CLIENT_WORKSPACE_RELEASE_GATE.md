# Client workspace lifecycle — release gate

## Implementation and database status
Implemented live dashboard and matter lifecycle projections, exact-version document review and signed-PDF downloads, explicit portal signer assignment, signing/decline actions, existing TEST checkout and simulated fulfillment adapters, protected email destinations, expiring public-request connection invitations and separate approval/payment permissions. No live database was migrated during this work. No test emails or payments were sent.

Migration: `server/prisma/migrations/20261004140000_client_workspace_lifecycle/migration.sql`. Adds nullable hashed claim capability/expiry, request authority flags default false and matter payment authority default false. No business records are dropped or automatically linked by email. Existing payment grants require an explicit Partner update.

## Controlled deployment
1. Point a dedicated test/staging server environment at an isolated staging database. Confirm the database identity without printing credentials. Back it up and record migration status.
2. From `server`, run `npx prisma migrate status`, review the pending SQL, then `npx prisma migrate deploy` **only against that confirmed staging database**. Run `npx prisma generate` and `npm run typecheck`.
3. Start staging backend/frontend with existing Client request/document flags enabled and a correct `FRONTEND_URL`. Use test SMTP recipients and Razorpay TEST keys. Keep production traffic on the previous release until checks pass. `npm run dev` automatically deploys pending migrations: do not run it against production for this test.
4. Validate the scenarios below, then approve production migration/deployment through the normal release process. Deploy matching backend/frontend builds together.

## Manual end-to-end test
1. As a verified CLIENT, submit a supported service while signed in. Partner receives an inbox request and notification. Accept, select self or an active Lawyer, set matter code/due date, and deliberately choose approval/payment authority. The account must gain the exact new case without a manual linking screen.
2. Client Overview shows accepted request and assigned handler. Matter page shows safe progress, with no private notes, requirements, wizard values, draft content or unrelated matters. Change task status as staff; refresh or wait 45 seconds on the visible Client page.
3. Submit anonymously using a controlled email. Accept as Partner. Assignment email contains a request-specific connection invitation. For an older accepted anonymous request, use **Send connection invitation**. Verify/sign in with its intended email and press **Connect request**. Only that request/case becomes visible. Replaying the link or using a different verified email fails.
4. Send a document for Client review using the existing staff workflow. Only its released version appears. Connected recipient's review email opens `/client/documents/:releaseId`; signing out first must send through login and preserve that destination. Unconnected guest recipients retain the existing secure email fallback.
5. A viewer without approval authority must not decide; changing request permissions as Partner enables only the designated account. Approve/reject and verify the same staff review notifications and status changes. Reject with a reason, redraft and rerelease; never expose the unreleased revision.
6. Explicitly authorize the payer. Open the released document, get a server-priced delivery quote or arrange pickup. Test successful Razorpay checkout, dismissal, failure, duplicate attempts and invalid verification signatures. Only server-verified payment becomes paid. Fulfillment options may be blocked after payment; this preserves existing behavior. The current service requires fulfillment/payment actions while the review remains pending, so exercise them before recording approval.
7. Configure signing in the existing Partner signing modal. For an existing Client signer, select **Authorized Client workspace signer** explicitly. Without a selected account, the guest email flow remains in use. Bound signer email opens `/client/signatures/:signerId`; only that actor can sign after its turn becomes ACTIVE. Test consent, decline, expiry and sequencing. Another account with matter access cannot sign.
8. Complete signing. Case progress/signing status must update. Download must return the sealed PDF only for the exact released version; no private storage URL is exposed. Test simulated delivery transitions/pickup and verify case events/status and email workspace links agree.
9. Revoke account/matter/release access; subsequent reads/actions must fail even from an already-open page. Test CLIENT requests to staff APIs, BOSS/EMPLOYEE requests to Client-only APIs, another organization, manipulated IDs and expired sessions. Verify existing staff dashboards/drafting/payment/review behavior still works.
10. Test desktop and narrow mobile layouts, keyboard navigation, loading, empty, provider failure, denied access, offline/retry and email-login return paths. Verify no capability is stored in localStorage or logged. Set hosting/CDN referrer policy to `no-referrer` for connection pages; redact `/client/claim/*` in frontend access logs/analytics.

## Rollback
Restore the preceding frontend/backend artifacts together. Retain additive columns and business/grant records; do not drop authorization history. Revoke outstanding claims or affected account grants if rollback is security-related. Old code ignores `canPay`; do not assume this new restriction exists in old guest endpoints. Restore a database snapshot only through an approved recovery procedure, never by blindly reversing SQL on a database containing new requests.

## Remaining release risks
- Staging migration, real SMTP delivery, browser checkout, signing/storage completion and end-to-end staff regressions are not verified by mocked tests.
- Existing signing finalization mutates the signed DocumentVersion content; preserved staff behavior requires a later immutable-version design review. Sealed storage is document-scoped; portal retrieval checks the latest completed signing request matches the released version.
- Existing Razorpay TEST provider and simulated delivery are not production payment/logistics integrations.
- Dashboard lists are bounded (100 requests, 50 matters, 200 releases); full historical pagination is a follow-up for accounts exceeding those limits.
- Polling provides eventual refresh, not websocket push. Email provider failure remains retryable; Partner can resend a connection invitation, which invalidates the previous one.
- Signing bound account selection is explicit; historical guest signer records are not automatically rebound by email.

## Local checks completed
- `npm --prefix server run prisma:generate`: passed after additive schema edits; no database changes.
- `npm --prefix server run typecheck`: passed.
- `npm run typecheck` and `npm run build`: passed; existing large-bundle warning remains.
- Focused Vitest run for workspace claim/security/routing, portal access, request schemas/handoff, staff authorization, routing and Client feature gates: 43 passed in 10 files.
- `npx vitest run tests/unit/mockDeliveryWorkflow.test.ts`: 2 passed.
- `npm run lint`: after fixing the existing conditional-hook error in the staff layout, no lint errors remained; repository warnings remain. Targeted changed-UI lint returned no errors.
- `git diff --check`: passed after trailing-newline cleanup (Git CRLF notices only).

These checks use mocks or disabled-feature HTTP probes. They do not substitute for the controlled database/browser release gate above.
