# Client Interface Phase 1: Architecture, Authorization and Schema Contracts

**Status:** Phase 1 design and repository audit deliverable. No application behavior, schema, database, or migration was changed for this phase.  
**Plan baseline:** `output/pdf/CLIENT_INTERFACE_PHASED_IMPLEMENTATION_PLAN.pdf`, revised production plan.  
**Audit date:** 3 October 2026.

## 1. Phase 1 outcome

This contract makes the revised Client workflow the implementation boundary for later phases. LexDraft remains one application, backend and database. `CLIENT` is an authenticated role. `BOSS` is Partner and `EMPLOYEE` is Lawyer. The Client's own submitted request is the source identity for the normal onboarding path. Partner acceptance and Lawyer assignment create the business relationship and matter grants; a second manual link operation is not part of the normal flow.

Phase 1 is a design, route audit, and authorization regression gate. It does not implement the new catalogue, change request conversion behavior, remove existing routes, run a migration, or alter live data. Existing staff workflows and existing Client behavior are retained until their planned implementation phase.

## 2. Audited role and route boundaries

The route inventory below reflects route mounts and middleware in `server/src/app.ts` and `server/src/routes/*.routes.ts` at audit time. These guards are server controls. Client-side route redirects and hidden navigation are only UX controls.

| Route family | Current boundary | Phase 1 contract |
|---|---|---|
| `POST /api/auth/client/register`, `/client/verify-email`, `/client/resend-verification` | Public, rate-limited/validated; registration service assigns CLIENT and configured organization. | Registration payload cannot choose role, organization or business Client. Verification is single-use and account-bound. |
| `GET /api/auth/me` | Authenticated; role-safe common identity endpoint. | Return only safe identity fields; current DB role and tenant remain authoritative. |
| `GET /api/auth/users` | BOSS and EMPLOYEE. | CLIENT denied. Do not broaden staff roster access to support Client pages. |
| `PATCH /api/auth/users/:id/action-permissions`, `DELETE /api/auth/users/:id`, `/organization/*` admin endpoints | BOSS-only. | CLIENT denied; existing BOSS policies preserved. |
| `/api/clients`, `/api/matters` and staff routers for tasks, templates, documents, notifications, activity, AI, customization and translation | Staff allowlist (`BOSS`, `EMPLOYEE`) at router boundary, with narrower per-action BOSS rules. | CLIENT denied even when directly calling APIs; preserve existing Lawyer assignment/action limits and Partner-only actions. Every new route must declare an explicit role policy. |
| `/api/analytics/*` | Authenticated BOSS-only. | CLIENT and EMPLOYEE denied as today. |
| `/api/client-services` | Public read behind request feature gate; currently returns published offerings only. BOSS-only offering write. | Public read must remain a safe catalog projection; later catalogue policy must not serialize templates or expose unapproved fields. |
| `/api/client/requests*` | Authenticated CLIENT-only and feature-gated; service scopes requester and organization. | Requester and organization come from DB-backed authenticated principal. Client reads/updates only own request; updates are limited to `NEEDS_INFORMATION`. |
| `/api/partner/client-requests*` | Authenticated BOSS-only and feature-gated. | Only Partner reviews, rejects, requests basic info, and accepts/assigns. No Lawyer or Client conversion endpoint. |
| `/api/client/matters*`, `/api/client/documents*` | Authenticated CLIENT-only; portal services scope grants, releases, version, account and tenant. | Preserve scoped resource checks. Each new dashboard/timeline endpoint must use the same server-side scopes and safe DTO allowlists. |
| `/api/partner/client-matter-access*`, `/api/partner/client-access-options*` | BOSS-only, feature-gated manual linking operations. | Existing routes remain unchanged during Phase 1. They are not a required normal onboarding path and are scheduled for removal or isolation as an audited repair tool during Phase 5. No email-based mapping. |
| `/api/client-actions/review/:token`, related review/payment capability paths | Public capability-token endpoints for email-link workflows; not authenticated CLIENT-session endpoints. | Treat opaque, expiring, purpose-bound token as a separate credential. Never use token possession to establish portal identity or grants. Preserve existing staff workflows; later adapters must bind account actors independently. |
| `/api/signatures/signer/:token` and signing actions | Public capability-token signing workflow; token-scoped rather than role-scoped. | Preserve compatibility. A token is authority only for its exact signer/request/action; it does not grant Client portal or matter access. Authenticated Client signing requires a separate explicit actor binding in a later phase. |
| Invitations and password-reset validation/consumption | Public token routes; staff invitation issue/list/revoke is BOSS-only. | Public token flows remain purpose- and expiry-bound. Registration cannot convert invitations into CLIENT or self-select staff role. |

Frontend boundary audit: `parseUserRole` is an explicit allowlist; `/client/*` is nested under authenticated Client guards; `WorkspaceLayout` redirects CLIENT away from the staff shell; staff data hydration skips CLIENT. These controls improve UX and reduce accidental data loading, but API authorization is decisive.

### Security interpretation of capability links

Some existing email approval/signing/payment operations intentionally work without an authenticated portal session. They use a bearer capability. Phase 1 does not break or silently reinterpret those links. Before using a capability endpoint as an authenticated Client action, later phases must prove user identity, actor designation, resource scope, one-time/replay behavior, expiry and audit evidence. A Client login alone must not authorize an existing capability request, and a capability token must not grant a logged-in account access to unrelated resources.

## 3. Canonical principal and authorization contract

For every authenticated request, services use a server-created principal with:

| Attribute | Authoritative source | Rule |
|---|---|---|
| `userId` | Verified access token, checked against current User row | Immutable identity key; email is not identity linkage. |
| `role` | Current User row | Must be one of `BOSS`, `EMPLOYEE`, `CLIENT`; unknown values fail closed. Token role mismatch requires reauthentication. |
| `organizationId` | Current User row, cross-checked with session/token | Never accepted from request body, query or frontend state. Every referenced object must resolve within this tenant. |
| account status | Current User row | Only active accounts may use protected resources. |
| email verification | Current User row for CLIENT | CLIENT access requires verified email. Verification does not create a Client-record or matter grant. |
| session/revocation | Current AuthSession/authVersion checks where present | Expired/revoked session denies; role or tenant change invalidates prior authority. |
| ownership/grants | Server-side relationship tables and resource state | Request owner, active ClientAccess, active ClientMatterAccess and exact active release are checked separately. |
| action authority | Typed actor assignment plus current state | Approval, signing and payment require separate actor authorization; read access alone is insufficient. |

All service/controller functions accepting actor, tenant, requester or permission values must be called with values derived from the authenticated principal or a validated server-side resource. Body-supplied `role`, `organizationId`, `requesterUserId`, `clientId`, `matterId`, `canDecide`, `canSign`, `canPay`, `documentVersionId`, amount or staff identity is never authoritative. A validated identifier supplied to select a Client/Matter/Lawyer remains a selector only; the service re-fetches and validates tenant, relation, role, status and action.

Authorization is checked on list, count, search, export, detail, download/PDF, notification link and mutation. Foreign or ungranted records should be concealed consistently (typically 404) where that avoids resource enumeration; wrong role is 403; missing/expired authentication is 401. No serializer may return a raw Prisma entity to the Client.

## 4. Request and conversion state contract

Current enum states are `SUBMITTED`, `UNDER_REVIEW`, `NEEDS_INFORMATION`, `CONVERTED`, `REJECTED`, and `WITHDRAWN`. Current service behavior does not provide an explicit Partner transition into `UNDER_REVIEW`; that gap must be resolved when request transitions are implemented.

| Current state | Actor/action | Allowed next state | Required checks/evidence |
|---|---|---|---|
| `SUBMITTED` | Partner begins review | `UNDER_REVIEW` | Same-tenant BOSS; append actor/time lifecycle event. |
| `SUBMITTED` or `UNDER_REVIEW` | Partner requests basic information | `NEEDS_INFORMATION` | Client-safe question/message separated from internal notes; notify only requester. |
| `NEEDS_INFORMATION` | Owning Client submits requested fields | `SUBMITTED` | Same user ID and tenant; only schema-allowed fields; append response event. |
| `SUBMITTED` or `UNDER_REVIEW` | Partner rejects | `REJECTED` | BOSS-only, safe reason, audit actor/time; no Client/Matter/grant/task conversion. |
| `SUBMITTED` or `UNDER_REVIEW` | Partner accepts and assigns Lawyer | `CONVERTED` (or explicitly chosen accepted status linked to conversion) | Single atomic conversion contract below; one winning transition. |
| Pre-conversion state | Owning Client withdraws, if product policy permits | `WITHDRAWN` | Must not have conversion links; policy and event required. |
| `CONVERTED`, `REJECTED`, `WITHDRAWN` | Any request mutation | None | Terminal request state; later work appears through linked matter lifecycle projection. |

Do not store internal Partner notes in `partnerResponse` if that field is returned to Clients. The contract separates client-facing clarification/decision text from internal-only notes and keeps append-only request events for accountability.

### Partner accept-and-assign transaction

One BOSS action accepts and assigns. The server loads the request and requester from the scoped database row; validates its actionable status and same-tenant catalog/template; validates an active same-tenant Lawyer; validates selected existing Client/Matter relation or creates the required records; maps only approved basic intake answers into the existing task requirements; then atomically:

1. Conditionally claims the request state so concurrent actions cannot both win.
2. Creates or links the business Client record based on request data and explicit Partner selection; never searches by email to authorize.
3. Creates/selects a Matter belonging to that Client in the Partner tenant. Selecting an existing matter is explicit and grants no other historical matters.
4. Creates/activates `ClientAccess` for `request.requesterUserId` and only the selected/created Client record.
5. Creates/activates `ClientMatterAccess` for that same requester and only this Matter, read-scoped by default.
6. Creates the existing `WorkflowTask` assigned to the validated Lawyer and stores the request-to-Client/Matter/task conversion links.
7. Appends request/audit/lifecycle events and an idempotent outbox event in the same transaction.

Any validation, unique constraint or concurrency failure rolls back the full transaction. A retry after a response timeout must return the committed conversion for that request, not create a second matter/task/grant. Notification/provider calls happen after commit through an outbox worker. No feature flag automatically sets approval/signing/payment authority.

## 5. Data model contract: existing versus required

| Model/capability | Present in repository | Phase 1 target contract (not yet a migration) |
|---|---|---|
| `User`, `UserRole`, `AuthSession`, verification/reset records | CLIENT role, configured organization, account status, verification and auth version/session support exist in current schema/code. | Keep one user identity/tenant model. CLIENT only from public registration; staff provisioning allowlist stays BOSS/EMPLOYEE. Verify current unique constraints and reset/session migration before production release. |
| `Client`, `Matter`, `WorkflowTask` | Existing business records and task workflow; Matter relates to Client. | Client created/selected only at Partner acceptance; Matter must belong to that Client and tenant. Lawyer task uses existing workflow model, not a parallel Client task system. |
| `ClientServiceOffering` | Published one-off service row tied to active LegalTemplate and JSON intake fields. | Treat as compatibility data, not required normal per-template publication. Phase 2 defines supported-template eligibility, safe metadata and versioned intake schema. Unknown/internal templates default private. |
| `ClientRequest` | Requester/tenant/offering, idempotency key, intake/answer snapshots, status, response and unique converted Client/Matter/task IDs. | Preserve immutable requester, tenant, schema snapshot and idempotency. Define accepted/reviewed/decision actor timestamps and separate client-safe response/internal note. Add append-only `ClientRequestEvent` or equivalent for status/assignment history. |
| `ClientAccess`, `ClientMatterAccess` | Explicit revocable grants with organization, grantor, timestamps; matter access currently has `canDecide`. | Normal grants originate only from accepted request conversion. Read grant has no actor rights. Retain revocation/provenance and avoid email-derived backfills. Remove automatic flag-to-`canDecide` behavior in the document/action phase. |
| `ClientDocumentRelease`, `ClientAgreementApproval`, `DocumentVersion` | Exact version reference, account/matter/client scope, revocation, approval actor and expiry records exist. | Keep exact immutable release as required read boundary; enumerate intended recipients and bind decision authority separately. Add or reuse immutable event evidence for supersede/revoke. |
| Signature/payment/delivery records | `SignatureRequest`/`DocumentSigner`, `PaymentQuote`/`PaymentOrder`/`PaymentEvent`, `DocumentDelivery`/`DeliveryEvent` exist. | Reuse records and transitions. Before portal action, prove userId-to-signer/payer binding and production provider mode; do not add duplicated transaction systems. |
| Lifecycle history/notifications | Staff activity/notification, ClientNotification, approval and provider events exist in pieces. | Define one safe Client projection; introduce transactional outbox and/or append-only lifecycle event for request-to-completion signals. Projection is display-only, never authorization source. |

## 6. API contract families

These are contract-level routes; route names may change after existing conventions are reviewed. Do not implement duplicate APIs if an existing service can safely satisfy the contract.

| Family | Actor | Contract |
|---|---|---|
| Safe catalogue read | Anonymous and authenticated | Return only approved public catalog metadata and basic intake schema. No raw template, internal wizard, clause, source file, AI candidate or staff note. |
| Client dashboard/lifecycle read | Active verified CLIENT | Aggregate only requests owned by user, matters with both active account and matter grants, releases addressed to account, actor-authorized next actions, and sanitized milestone history. |
| Client request create/read/update | Active verified CLIENT | Server assigns requester/tenant; validates catalog version; submit is idempotent; read/update enforces requester ID; update only when information is requested. |
| Partner request list/detail/decision | BOSS | Scope to principal organization; separate client-safe messages from internal notes; state change via transactional service; accept action includes Lawyer and explicit Client/Matter mapping selectors. |
| Conversion | BOSS | One idempotent accept-and-assign operation; no endpoint requiring a second account-to-matter link for a converted request. |
| Matter/document read | Active verified CLIENT | Require ClientAccess + ClientMatterAccess + same tenant + active exact release for documents and version; private no-store response/storage. |
| Review decision | Designated approver | Require active explicit approver assignment, exact pending/unexpired release+approval, current matter grant and atomic one-time transition. |
| Signing | Designated signer | Require user-bound signer assignment for this signature request, valid order/status/expiry; call existing signature service. |
| Payment | Designated payer | Require user-bound payer assignment and valid server-side quote/order; provider verified callback controls final state. |
| Legacy capability review/sign links | Scoped capability holder | Continue their narrow current use; never infer Client account or matter access; any replacement requires explicit migration/compatibility plan. |

## 7. Manual link workflow disposition

The current BOSS-only manual `client-access-options`, `client-matter-access` grant and revoke routes plus corresponding Partner page panel remain in place during Phase 1 so no existing data repair path is removed prematurely. They are not part of the revised normal Client request flow: request conversion already creates the requester-to-Client and requester-to-Matter grants.

Phase 5 must either remove the normal UI and grant endpoint or isolate a non-routine BOSS repair tool behind a reasoned, audited operation. If retained, it must require same-tenant active verified CLIENT, Client/Matter consistency, explicit relationship proof recorded server-side, least-privilege read scope by default, and immediate grant/release revocation. It must never be invoked automatically from email matching and must not designate an approver implicitly.

## 8. Current gaps and phase ownership

| Gap identified in audit | Planned owner phase |
|---|---|
| Per-template `ClientServiceOffering` is required to expose services; no server-owned supported-public template classification exists. | Phase 2: safe catalogue and intake schema. |
| Current partner response field can be returned in Client request DTO; need guaranteed separation of client-safe message from internal note. | Phase 4: request lifecycle and Partner decisions. |
| `UNDER_REVIEW` enum exists without clear explicit Partner transition in current service contract. | Phase 4: transition service and UI. |
| Conversion currently includes a frontend relationship confirmation checkbox, and request conversion currently auto-enables `canDecide` when document feature is enabled. | Phase 5/6: remove checkbox as authorization evidence; read grants default non-actor; explicit actor assignment. |
| Conversion is transactional, but generic conflict does not guarantee committed-result recovery for all timeout/retry scenarios; Matter code uniqueness is scoped by Client in current model. | Phase 5: deterministic idempotency, constraint strategy, concurrency tests. |
| Existing request DTO omits a complete Client lifecycle projection; staff task/document/payment data must be composed safely. | Phase 3 and Phase 6: dashboard/lifecycle projections. |
| Portal releases may be created for each eligible account on a Client/Matter grant, rather than an individually intended recipient policy. | Phase 6: recipient/actor-specific exact-version release. |
| Capability-token review/sign/payment flows are distinct from logged-in Client identity. | Phase 6: compatibility and authenticated actor adapters. |
| Payment schema defaults provider to Razorpay test and mock delivery/review elements exist. | Phase 6/8: provider readiness blocker; hide production actions until configured/verified. |
| Two-way Client messaging/ticketing is not established by the audited route inventory. | Out of current phases unless separately scoped; static help and request-bound clarification are sufficient initially. |

## 9. Verification evidence

These checks exercise the current uncommitted workspace snapshot. They do not certify a production database, the full mounted HTTP authorization surface, or the future workflow.

| Command | Result |
|---|---|
| `npx vitest run tests/unit/authorizeStaff.test.ts tests/unit/authLoginSchema.test.ts tests/unit/clientAuthSchemas.test.ts tests/unit/clientRequestSchemas.test.ts tests/unit/clientPortalAccess.test.ts --maxWorkers=1 --reporter=verbose` | Passed: 5 files, 23 tests. Confirms the generic staff allowlist denies CLIENT/unknown and existing focused auth/request/portal authorization tests pass. |
| `npx vitest run tests/integration/clientRequestsFeatureGate.test.ts tests/integration/clientDocumentsFeatureGate.test.ts --maxWorkers=1 --hookTimeout=60000 --reporter=verbose` | Passed: 2 files, 4 tests. Confirms gated routes fail closed and health/auth paths remain reachable while flags are off. |
| Same integration command with default hooks | Initial run timed out in the request suite's setup/teardown at 10 seconds; rerun with 60-second hook timeout passed. Treat as test harness/runtime timing, not a product failure. |

No staging or production DB was accessed and no migration was run. Full route-by-route HTTP actor matrix and existing staff workflow regression remain release-gate work; the focused tests above do not substitute for those suites.

## 10. Phase 1 acceptance and handoff

Phase 1 technical contract is documented and the available focused authorization tests pass. The hard security constraints are explicit: CLIENT cannot access staff routes, account/matter read grants do not imply actor permissions, and identity is never established by email matching. No code/migration work was needed for this architecture-only phase in the current workspace snapshot.

**Product decisions needed before Phase 2 can safely expose catalogue entries:**

1. Approve the inventory of templates that are normal Client-facing services; unclassified/internal templates remain hidden.
2. Approve the basic intake fields per supported service, including necessity, privacy notice and retention.
3. Decide the Partner workflow for selecting an existing Client/Matter versus creating new records; selection must be explicit and grant only the selected Matter.
4. Decide which Partner role/verification process designates approver, signer and payer; a basic account grant must remain read-only.

**Phase handoff:** Phase 1 is complete as a design/authorization contract deliverable. Phase 2 may begin only after the product/legal catalogue and intake decisions are approved. Phases 3-8 remain unstarted by this deliverable.
