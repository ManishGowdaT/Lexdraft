# Client account-bound service requests: implementation plan

## Goal

Ensure a verified Client who is signed in when requesting a document submits the request under that authenticated account. The Client can then track the request and, after Partner acceptance, the resulting matter and specifically released documents from the same account without a separate account-link step.

## Existing behavior verified

1. The protected `POST /api/client/requests` route authenticates the caller and requires role `CLIENT`.
2. The service persists `requesterUserId` and `organizationId` from the verified server session, not from the request body. The catalog item is also scoped to the caller's organization.
3. `GET /api/client/requests` selects only rows for the authenticated user and organization.
4. Partner conversion checks that the requester is an active, verified Client in the same organization, then creates the business Client, Matter, `ClientAccess`, and `ClientMatterAccess` in the conversion transaction. It retains the existing Lawyer assignment workflow.
5. Anonymous `POST /api/public/client-requests` deliberately stores no requester account. Such historical/guest requests cannot be silently claimed through email matching; the existing expiring, single-use connection capability remains the safe recovery path.

## Gap to close

`/services` is intentionally available without authentication. The shared service page decides whether to use the authenticated endpoint using AppContext state. During initial session restoration that state may still say signed out, so a returning Client could interact with the guest form before the current session is resolved.

## Minimal implementation

1. On `/services`, wait for session restoration before enabling submission.
2. If the restored session is a Client session, redirect to the protected `/client/services` page, which uses the account-bound API.
3. Keep genuine guest submission and all staff behavior unchanged. Keep account identity, tenant ID, and authorization derived exclusively by the backend.
4. Retain Partner conversion's existing transactional grants; do not add a separate matter-link step for authenticated requests.

## Acceptance criteria

- A signed-in verified Client opening either service URL reaches the authenticated Client service flow after session restoration.
- Submission calls `/client/requests`; the API associates the request with the caller's account and trusted organization.
- The request appears in that account's My Requests; another Client cannot read it.
- Partner acceptance/assignment makes the resulting matter visible to that same account through the existing access grants.
- Guest submissions remain guest submissions and are never auto-attached based on email.
- BOSS/EMPLOYEE routes and workflow behavior remain unchanged.

## Verification

- Type-check frontend and backend.
- Review the change diff to confirm it is limited to Client service route selection and this plan.
- Manual smoke test: signed-in Client opens `/services`, is redirected to `/client/services`, submits a request, and sees it in My Requests; Partner accepts/assigns it; the Client sees the matter. Also verify a signed-out visitor can still submit a guest request and that it does not appear in a Client account absent the secure claim flow.

## Rollback

Revert the small Client service page route/session guard. No schema, migration, environment, or existing workflow changes are required.
