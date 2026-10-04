# LexDraft Client Interface — Revised Production Implementation Plan

**Status:** Audit complete; design only; no implementation performed.  
**Baseline reviewed:** repository state on 3 October 2026.  
**Source of truth:** revised authenticated Client workflow provided by the product owner.

## 1. Executive summary

LexDraft already has an authenticated `CLIENT` role and a partial request-to-matter-to-document portal. The right direction is to keep one application, API and database, and make a submitted Client request the authoritative onboarding event. A Partner accepts the request and assigns an active Lawyer; in the same transaction the backend creates or explicitly selects the business Client record, creates its Matter, grants the requesting account access to only that Client and Matter, and creates the existing Lawyer task. The Client must not need a second manual account-to-matter linking operation.

The existing Partner → Lawyer → drafting/review → document review → signing/payment/delivery processes remain the system of record. The Client interface is a restricted projection of those records and a small set of authorized actions. Clients see only their own request lifecycle, explicitly granted matters, exact document versions released to them, and actions for which they are individually authorized. There is no Client-side legal wizard, clause editing, generation, live preview, internal task data, or private draft access.

The largest product change is catalogue behavior. Today, Clients can see only rows in `ClientServiceOffering`; a Partner must create and publish one row per template and select fields. The repository does not establish that one-off publication as a business requirement. Replace that requirement with a safe catalogue projection of supported active templates, using an explicit public-eligibility policy and a small, versioned basic-intake definition. Keep exceptional/internal templates hidden. A Partner may manage firm-wide availability or hide a service, but normal supported templates must not require manually creating a duplicate public offering.

The current request conversion already creates the Client, Matter, ClientAccess, ClientMatterAccess and assigned Lawyer task in a single Prisma transaction. Preserve that useful foundation while fixing its contract: remove the separate manual linking flow, remove the user-controlled relationship checkbox as the security authority, ensure the organization and all foreign IDs come from server-side request state, make conversion retry-safe under concurrency, and do **not** automatically grant approval authority. Approval, signing and payment each need a distinct authorized actor binding.

No application code or database was changed for this audit. The revised phases below are a design and release plan only. The prior plan in this repository was `output/pdf/CLIENT_INTERFACE_PHASED_IMPLEMENTATION_PLAN.md`; no file literally named `PLAN2` was found. This revision replaces that plan’s offering-first and manual-link assumptions.

## 2. Repository audit and exact current flow

The following findings are from source inspection, not inference from screenshots. “Existing” means the repository contains the code/model; it does not mean the feature is production-ready or that runtime tests passed during this plan audit.

| Area and evidence | Current behavior | Required change for revised workflow |
|---|---|---|
| Roles — `server/prisma/schema.prisma` | `UserRole` includes `BOSS`, `EMPLOYEE`, `CLIENT`. | Preserve mapping: Partner=`BOSS`, Lawyer=`EMPLOYEE`, Client=`CLIENT`. Do not add a fourth role or separate app. |
| Client authentication — `server/src/services/client-auth.service.ts`, `server/src/routes/auth.routes.ts`, auth middleware | Signup creates CLIENT under configured organization; email verification and authenticated login exist. Backend role is assigned, not selected by the browser. | Preserve and verify registration, verification, session, reset and tenant configuration. Request ownership is by immutable user ID, never email. |
| Current catalogue — `server/prisma/schema.prisma` (`ClientServiceOffering`), `server/src/services/client-requests.service.ts`, `PartnerClientRequestsPage.tsx` | `/client-services` returns only published `ClientServiceOffering` rows with active templates. A BOSS must create/publish each row and choose intake fields. | Build the Client catalogue from an approved set of supported active templates and safe intake definitions. No per-template duplicate offering workflow for normal services. Keep an explicit exclusion/hide policy for internal or unsupported templates. |
| Client request submission — `client-requests.service.ts`, `client-requests.routes.ts`, schemas | Authenticated CLIENT submits offering ID, idempotency key, phone and validated answers; request stores requester, tenant, field snapshot, answers and status. Client can list/read own requests and update answers while `NEEDS_INFORMATION`. | Keep requester and tenant server-derived. Replace offering-only lookup with safe catalog service ID/template catalog policy. Add immutable event history and richer lifecycle projection. Preserve versioned intake snapshot and server validation. |
| Partner inbox — `client-requests.routes.ts`, `client-requests.service.ts`, `PartnerClientRequestsPage.tsx` | BOSS sees tenant requests. Can reject or ask for more information. “Accept & assign” gathers Lawyer, Client selection/name, matter code, due date and a frontend relationship confirmation. | Make decisions explicit and auditable: accept/assign, reject with client-safe reason, request basic information. Acceptance/assignment must be the single normal conversion operation. Keep all mutable decisions BOSS-only. |
| Existing conversion — `convertPartnerRequest` | One Serializable Prisma transaction conditionally converts the request, creates or selects a Client, creates Matter, upserts ClientAccess and ClientMatterAccess, creates an assigned WorkflowTask, and stores conversion links. Duplicate P2002/P2034 is surfaced as a generic conflict; an already-converted request returns linked IDs. It maps intake answers into task requirements. | Retain atomic transaction and existing task handoff. Harden all retry paths to return the committed conversion for the same request, ensure unique matter code policy, validate all references in transaction, create lifecycle event/outbox entries atomically, and avoid leaking internal identifiers. Remove separate manual linking as a required workflow. |
| Existing manual account link — `client-portal.routes.ts`, `client-portal.service.ts`, `PartnerClientRequestsPage.tsx` | A separate BOSS form links a verified Client user to a pre-existing Client and Matter after a checkbox. It is not necessary for converted requests, which already grant access. | Remove the normal-flow UI and endpoints or retain only a tightly permissioned legacy-admin repair path, hidden from routine intake and audited. Do not silently auto-link historical records. |
| Approval authority — conversion and release services | Conversion currently sets `ClientMatterAccess.canDecide=true` whenever `CLIENT_DOCUMENTS_ENABLED=true`. Send-to-client releases to all accounts with ClientAccess and matter access; `canDecide` is copied onto each release. | Remove feature-flag-derived approval privilege. Account access only authorizes reading explicitly released items. Partner must explicitly designate an approver using a verified identity/relationship decision; release and approval checks revalidate that authority. |
| Document release — `client-approval.service.ts`, `client-portal.service.ts` | Send-to-client creates a version-bound approval and releases the latest exact version to accounts with both explicit grants. Portal reads validate release, user, tenant, matter and version; PDFs are generated/read only after authorization. | Preserve exact-version release. Bind release to one intended Client account (or an explicitly enumerated authorized set) rather than broadly releasing to every mapped account. Superseding/revoking versions invalidate pending actions; no current/latest document lookup may bypass release. |
| Client review — `client-portal.service.ts`, `ClientAgreementApproval` | Portal decision requires release `canDecide`, matching version, current matter approval grant, pending/unexpired approval; it writes the actor and sends staff notification. | Keep these checks; make authority explicit at acceptance/Partner configuration, capture review-change requests as a separate client-safe action if the existing reject semantics do not distinguish “request changes,” and maintain immutable decision history. |
| Signing/payment/delivery — signature, payment and delivery services/models | Signature requests/signers, `PaymentQuote`, `PaymentOrder`, `DocumentDelivery` and provider events exist. Payment model defaults to `razorpay_test`; parts of delivery/review notification behavior are mock or legacy capability-based. | Add authenticated Client adapters only after actor-to-signer/payer binding, provider readiness, verified callbacks, reconciliation and fulfillment state are defined. Do not expose test-mode checkout or infer authority from ClientAccess. Reuse existing APIs/services where they already enforce the same actor and state. |
| Client portal/UI — `src/App.tsx`, Client pages/layout, `src/services/api.ts` | Protected Client workspace, Services, My Requests, Account, Help, Matters and Documents exist in stages. | Make Dashboard the canonical lifecycle tracker. Replace request-centric links and empty isolated areas with an aggregate, safe view. Keep staff provider/layout isolated and use existing design tokens. |
| Tenant and authorization | Auth principal has role and organization; Client requests/matter/document services use user and organization scopes. Separate `ClientAccess`, `ClientMatterAccess` and `ClientDocumentRelease` models exist. | Treat database principal, tenant, request ownership, grants, explicit actor rights, state and exact version as authority on every endpoint. Frontend IDs/roles/flags are hints only. Never use email to authorize or grant. |

### Current flow in plain language

Client registers as CLIENT, verifies email and logs in. The Client Services screen currently lists only services a Partner separately published, so an empty offering table produces an empty catalogue even if active templates exist. The Client submits minimal configured fields. The Partner sees the request and can ask for information or reject. To accept, the current page requires a separate relationship checkbox and asks for a Lawyer, matter code, due date and new/existing Client selection. The backend transaction then creates/links the Client record, creates a Matter, creates both account grants and assigns a WorkflowTask to the Lawyer. A separate manual link panel exists for linking an account to already existing matters. The Lawyer uses the existing drafting/review workflow. Send-to-client creates an exact-version approval and portal release for matching grants. Current conversion may grant approval authority automatically based on a feature flag, which must be removed.

## 3. Target architecture and workflow contract

```text
One LexDraft frontend / one API / one database
  Public: safe Client catalogue + CLIENT-only registration and authentication
  CLIENT: own request + granted matters + exact released versions + authorized actions
  BOSS: request decisions + Client/Matter mapping + Lawyer assignment + workflow oversight
  EMPLOYEE: existing assigned Lawyer workflow, unchanged

Client request (immutable owner + tenant + intake snapshot)
  -> Partner accept/assign transaction
       -> create or explicitly select business Client record
       -> create/select Matter under that Client with tenant validation
       -> create ClientAccess + ClientMatterAccess (read scope only by default)
       -> create assigned existing WorkflowTask for active same-tenant EMPLOYEE
       -> mark request accepted/converted + lifecycle/audit/outbox events
  -> existing Lawyer drafting/review
  -> staff sends exact document version for Client review
       -> exact-version release to explicitly authorized account(s)
       -> separate approver can approve/request changes
  -> existing signing/payment/fulfillment adapters with separate actor checks
  -> Client dashboard shows completed history
```

The request is the source of the requester identity. On acceptance, `request.requesterUserId` is the only account to receive the normal request’s ClientAccess and MatterAccess. The Partner chooses or confirms the business Client record in the acceptance flow. Creating a new record uses verified request basics, with explicit safe mapping; selecting an existing Client is a BOSS action in the Partner organization and must not imply historical matter access. The target Matter is created or selected only under that Client record. Existing unrelated matters are never granted by association alone.

The conversion transaction must not send mail, call payment/signature providers or perform slow external effects before commit. Persist outbox events in the same transaction; workers send notifications idempotently after commit. A committed request conversion must be discoverable by retry using the request ID; callers must not create duplicate matter/task/access records.

## 4. Role, permission and actor matrix

| Operation | CLIENT | EMPLOYEE / Lawyer | BOSS / Partner |
|---|---|---|---|
| Browse supported safe catalogue | Public metadata only | Public metadata only | Review firm-wide availability and safe intake policy |
| Signup and identity | Signup creates CLIENT only; verify own email; manage own credentials | Existing invitation/auth flow, unchanged | Existing provision/auth flow, unchanged |
| Submit request | Create own request with allowed basic answers; view own lifecycle; respond to requested information | No request inbox or conversion | Review all requests in own tenant; request info, reject or accept/assign |
| Accept/convert request | No | No | Accept/assign; create or select Client/Matter; transaction grants only requester access |
| Staff Client directory | No | Existing policy only | Existing policy |
| Client request/matter view | Own requests and explicitly granted matters only | Existing assignment and task policy | Existing organization policy |
| Drafting, templates, internal review | No | Existing drafting/review behavior | Existing oversight behavior |
| Client document view/download | Only active exact-version release addressed to account/matter | Existing document policy | Existing staff policy |
| Approve/request changes | Only individually designated approver, pending exact version | Existing staff review policy | Can initiate review; cannot impersonate Client decision |
| Sign | Only named authenticated signer for that signing request | Existing policy | Existing initiation/control policy; signing as Client prohibited |
| Pay | Only explicitly authorized payer for an applicable quote/order | Existing policy | Existing quote/order controls; may not record Client payment by impersonation |
| Notifications/history | Own sanitized events and linked authorized resources | Existing notifications | Existing organization policy |
| Change role, organization or grant | Never self-service | No new privilege | Audited authorized administration; no email-only mapping |

ClientAccess means access to the business Client record as a bounded relationship; ClientMatterAccess scopes individual matters. Neither implies approval, signing or paying. Those actions require independent actor records or user-bound assignment, checked on every operation. `CLIENT_DOCUMENTS_ENABLED` may gate exposure of the feature, but must never decide who is authorized.

## 5. Catalogue and basic-intake design

### Catalogue behavior

Current `ClientServiceOffering` is functioning as a manual one-row-per-template publication gate. Replace that as the required path for normal supported templates with a backend catalogue projection. Only active templates explicitly classified as supported Client services may be returned. The public DTO includes a stable catalog item ID, public title, plain-language description/category, estimated next steps if approved, and safe intake field definitions. It never includes source DOCX/PDF, `contentTemplate`, wizard steps, clauses, internal variables, AI extraction candidates, internal review or prompt metadata.

The repository currently has no audited `clientVisible`/catalogue eligibility property. Add a server-owned classification (`STANDARD_CLIENT_SERVICE`, `PARTNER_ONLY`, `INTERNAL`) or equivalent registry. Seed/classify the normal supported templates once after legal/product review; do not require Partners to create duplicate offering rows for each. New/unclassified templates default to hidden. Partners may disable/hide an organization’s service or adjust an approved public description/intake policy. This is a safety allowlist; it must not expose every active internal template by default.

### Basic intake

For each supported service, keep a versioned allowlist of basic facts needed to identify the matter and let the legal team start work. Derive candidate fields from existing template variables only through a reviewable mapping. The initial Client form must not render the full template wizard or ask the Client to resolve legal clauses, generate a document or preview legal output. Prefer a small reusable field schema (text, date, number/currency, select, phone/email, address, short note) with length/range/enum validation, required/optional flags, privacy classification, retention label and a maximum field count. Exclude sensitive or unnecessary fields by default.

Store `catalogItemId`, catalog/intake schema version, immutable safe schema snapshot and validated answers on the request. Never trust posted labels, source template keys, field types, organization ID, client ID or matter ID. Server loads schema and validates answers. Changes to a catalogue schema create a new version and do not rewrite historic requests. A Client may update only the fields explicitly requested by the Partner while the request is in `NEEDS_INFORMATION`.

## 6. Database and API changes required

Names below are proposed contract changes unless explicitly identified as current. Phase 1 must reconcile each against the live Prisma schema and migration history before writing migrations.

| Capability | Current model/API | Planned change |
|---|---|---|
| Safe catalogue | Existing `ClientServiceOffering` and `GET /client-services` return published rows only. | Introduce server-managed template eligibility and safe catalogue metadata/intake schema. Return all eligible active supported services without per-template manual offering creation. Keep hide/availability override and version history; default unknown/internal templates to hidden. Consider retiring `ClientServiceOffering` after a compatibility period. |
| Request ownership and intake | `ClientRequest` has requesterUserId, organizationId, offeringId, idempotencyKey, intake/answer snapshots and conversion foreign IDs. | Replace or compatibly generalize `offeringId` to catalog item/template identity; add explicit accepted/assigned actor, decision reason, request lifecycle timestamps and immutable `ClientRequestEvent`. Keep requester/tenant from auth and schema snapshot immutable. Add unique conversion links and indexes. |
| Request transitions | `PATCH /partner/client-requests/:id` accepts `needs_information` or `reject`; conversion is separate `POST .../convert`. | Define one transition service with submitted → under review → needs information → submitted, rejected, or accepted/converted. Make accept/assign atomic and single-use. `UNDER_REVIEW` must have a real controlled transition or be removed from exposed states. Store only Client-safe partner responses separately from internal notes. |
| Conversion/linkage | Existing conversion creates Client, Matter, ClientAccess, ClientMatterAccess and WorkflowTask in one Serializable transaction. | Retain transaction; have it set relationship provenance to “request conversion / Partner-confirmed” and grant requester only. Require safe selection/create of business Client and Matter. Remove routine manual link endpoint/UI. Legacy repair link only if still necessary, BOSS-only, reasoned and audited. |
| Actor authorities | Matter grant has `canDecide`; release copies `canDecide`. Signer/client IDs and payment quote/order exist but not proven account-bound end to end. | Remove implicit `canDecide` assignment. Add explicit `ClientMatterActor` or equivalent typed assignments for APPROVER, SIGNER, PAYER with userId, matterId, organizationId, assignedById, verification/evidence, active/revoked timestamps; or normalize existing models to provide same guarantees. Do not permit arbitrary API-supplied user IDs without Partner/verified-business authorization. |
| Exact document release | `ClientDocumentRelease` already has user/client/matter/document/documentVersion/approval IDs and revocation. | Tighten release to explicit recipient account(s); transaction verifies version belongs to document, document belongs to same Client/matter/tenant, grant active, task relationship valid and release actor authorized. Make tuple idempotent, revoke superseded/withdrawn release actions; retain evidence. |
| Lifecycle projection | Request, WorkflowTask, approval, signature, quote/order, delivery models exist separately. | Add a server-composed Client dashboard/timeline DTO, or materialized `ClientLifecycleEvent` projection with source IDs and safe text. Resolve current Lawyer/task state without exposing task notes/requirements, staff-only metadata, internal reviews or unrelated assignments. Never treat the projection as authorization source. |
| Notifications | Existing email and staff notification mechanisms; ClientNotification is document/delivery linked. | Create durable transactional outbox for request, assignment, info needed, release, decision, signing/payment/delivery/completion changes. User-facing message templates must be sanitized; deep links reauthorize on read. Retry idempotently and avoid leaking recipient emails/tenant data. |
| Payment/signing adapters | Existing signature, quote/order and delivery APIs/services; gateway currently test-mode in schema/default. | Add authenticated actor-bound Client endpoints only after signatory/payer mapping and provider readiness. Use existing domain transitions and webhook verification. No direct status mutation from browser. |
| Idempotency / concurrency | Request submission has unique requester+idempotency key; conversion uses conditional status update and Serializable transaction. | Add unique request-to-task and request-to-matter constraints where valid; deterministic idempotency result; bounded P2034 retry/read-after-conflict; outbox uniqueness; payment/signature webhook event dedupe. Define uniqueness for matterCode within organization (current Matter schema uniqueness is matterCode+clientId). |

Proposed API families (contract names are illustrative and require route inventory/design; do not implement blindly): public `GET /api/client-catalog`; authenticated CLIENT `POST/GET /api/client/requests`, `GET /api/client/dashboard`, `GET /api/client/requests/:id`, `GET /api/client/matters`, scoped matter timeline/documents, and actor-authorized review/sign/payment operations; BOSS-only request list/decision/accept-assignment. Every service resolves identity and tenant from authenticated DB-backed principal. Bodies must reject role, organizationId, requesterUserId, clientId, matterId, actor flags, documentVersionId and amounts except where a validated resource selector is necessary and fully rechecked server-side.

## 7. Client dashboard, navigation and lifecycle pages

| Page | Purpose / access | Required content and actions | Backend source and safeguards |
|---|---|---|---|
| Public catalogue | All visitors; allow service discovery. | Search/category, service title/description, basic info requested, sign in/start request. | Public safe catalogue DTO; only explicitly eligible active templates. No internal template payload. |
| Signup, verify, login, recovery | Anonymous; registration creates CLIENT only. | Minimal identity, verify email, forgot/reset, sign out/session-expiry recovery. | Existing secure auth architecture; DB role, organization, status authoritative; no role/org picker. |
| Client dashboard | Verified CLIENT; single place for next steps. | Open requests, status, clarification needed, active matters, pending review/sign/payment, delivery and recent history. | Aggregated per-user DTO; every item individually scoped; no staff analytics/internal note. |
| New request | Verified CLIENT; submit basic request. | Selected catalog item, short allowlisted questions, privacy notice, review answers and submit. | Versioned intake; server validation/idempotency; no legal wizard/generation/preview. |
| Request detail | Original requester only. | Submitted/reviewing/needs info/accepted/rejected, safe Partner message, response fields if requested, linked matter once converted, timeline. | Request owner + tenant; internal decision notes hidden. No task write access. |
| Matter detail | Active ClientMatterAccess only. | Safe service/matter summary, milestones, assigned legal-team contact only if approved, next action and linked released docs. | Explicit grant; no staff directory, task notes, assignment internals or private drafts. |
| Documents and review | Release recipient; decision additionally requires current APPROVER assignment and exact pending approval. | List released versions, authorized PDF, approve or request changes, decision receipt. | Exact `ClientDocumentRelease` version; active grant; designated actor; expiration/revocation/state checks on every read and write. |
| Signing | User explicitly bound as signer for active request. | Signing request summary, exact signing document, consent, action, receipt/status. | Existing signature services via authenticated actor adapter; signer user binding, signing order/status/expiry and legal evidence. |
| Payment | Explicit payer for valid quote/order. | Amount/currency/quote, secure checkout, processing/failure/retry/receipt. | Server-owned quote and provider verification; authenticated payer relation; idempotent order/webhook/reconciliation. Hide until live provider readiness. |
| Delivery/fulfillment | Authorized matter participant, only safe recipient-specific detail. | Pickup/shipping status, only necessary delivery details, completion/history. | Existing delivery event source; user/matter scope and privacy minimization. |
| Notifications/history | Own account. | Safe request/matter milestones, unread state, timeline filters. | Outbox-backed event projection; linked action always reauthorizes. |
| Account/settings/help | Own account. | Profile, verified email, password/session management, logout, help/contact route. | Safe account DTO, reverify changed email; help may be static until a ticket/message service exists. |

Navigation: public catalogue → register/login/verify → **Dashboard** → request detail or “Start request” → own requests → accepted matter → authorized document/review → signing/payment as separately assigned → delivery/completion/history. Account/help are persistent secondary navigation. A rejected request remains visible in request history with safe reason and optional resubmission path; it does not create Client/Matter records. A request for more information stays tied to its original requester and schema version.

All pages require loading, empty, retryable error, terminal error, expired session, access-denied, revoked-access, unavailable-service and mobile states. Use current design system. Clear protected caches on logout, account switch or session invalidation; avoid briefly rendering stale Client or staff state.

## 8. Detailed end-to-end flows and alternate paths

### Normal success path

1. Person browses safe, already-available supported services. No account or role picker is required to read public catalogue metadata.
2. Person selects one service. UI asks only its versioned basic intake fields. No wizard, clause selection, editing, generation or preview.
3. Person registers (CLIENT fixed server-side), verifies email, signs in and submits. Requester, organization, schema and field mapping are resolved server-side; submission is idempotent.
4. Partner receives the request in Client Requests and sees only the submitted basic facts and safe identity/contact context. Partner may mark under review, request more basic facts, reject, or accept and assign.
5. On acceptance, Partner confirms whether to create or select the business Client record and chooses/creates a Matter under it, selects an active Lawyer and required scheduling metadata. The server validates the Partner tenant and every referenced record. In one transaction it creates/links Client and Matter, grants requester ClientAccess and ClientMatterAccess, creates the existing Lawyer WorkflowTask, marks request accepted/converted and records audit/lifecycle/outbox events. The Client is not asked to complete another account-link step.
6. Client dashboard changes to “accepted / Lawyer assigned” and shows safe drafting/review progress derived from existing task states. Lawyer receives work in the unchanged Lawyer Workbench and completes normal drafting/internal review.
7. Legal team sends a document for Client review. The backend binds the approval to the exact version and releases that exact version only to explicitly intended account(s) with active matter access. A release cannot reveal prior or later versions by URL guessing.
8. A separately designated approver may approve or request changes for that exact version. A normal account grant does not confer decision authority. If changes are requested, Partner/Lawyer continues the existing staff revision workflow, creates a new version, and explicitly releases it for another review.
9. If signing/payment applies, only the bound signer/payer can act through existing signing/payment services. Signing order and payment timing follow configured service policy. Provider results/webhooks, not browser values, determine paid/signed state.
10. Existing fulfillment/delivery completes. Client dashboard shows safe completion and history; records/audit evidence remain retained according to approved policy.

### Alternate and failure paths

| Event | Required behavior |
|---|---|
| Client has not verified email / session expires | No protected request/matter data or mutation. Refresh only through existing secure session contract; otherwise reauthenticate, then reload and reauthorize before resuming. |
| Request submission retries or browser double-clicks | Same idempotency key and same payload returns same request; changed payload with reused key is conflict. No duplicate requests. |
| Partner asks for more information | Persist safe question and `NEEDS_INFORMATION`; notify requester. Client may edit only allowed answers; resubmission creates an event and returns to review. |
| Partner rejects | Persist safe client-facing reason and actor/time. No Client/Matter/task/access grant is created. Request remains in history. |
| Partner accepts concurrently twice | Conditional state transition plus unique conversion relations ensure one Client/Matter/task/grant set. Loser gets committed result or a conflict with reload; no duplicates. |
| Existing Client record selected | Must be same-tenant and explicitly confirmed by Partner. Requesting account receives access only to the newly selected Matter; no historic matters are inherited. |
| Lawyer becomes inactive / wrong tenant / invalid template | Conversion transaction rejects and rolls back all state. Partner chooses another active same-tenant Lawyer or resolves template availability. |
| Matter/task conversion fails after partial DB work | Transaction rollback; request remains actionable. Outbox is not published before commit. Retry safely. |
| Document is revised/revoked after release | Old release/approval becomes non-actionable as defined by legal policy; new exact version requires a new release. Historical decision remains auditable. |
| Client lacks approver/signer/payer designation | Read scope does not permit action. Client sees who must act or contacts legal team; server returns 403/404 without leaking a foreign resource. |
| Signing expires/declines | Preserve status/evidence; only authorized staff can reissue under existing policy; dashboard presents safe pending/expired state. |
| Payment fails or webhook is delayed | Keep order pending/failed accurately; no duplicate charge on retry; reconcile provider state before fulfillment. Never mark paid from frontend. |
| Access is revoked or request/matter relation is corrected | Revoke grants/releases and actor assignments immediately; all subsequent list/download/action checks deny; retain audit history. |
| Outbox/mail/provider unavailable | Commit business transaction; retry notification/provider integration with idempotency and monitoring. Do not roll back accepted legal work for email failure. |

## 9. Security, authorization, privacy and reliability controls

- **Backend authority:** Authenticate an active database user and load current role, organization, verification, session revocation and account status. JWT/frontend role is not sufficient authority. CLIENT can never call staff handlers, even through direct URLs or forged bodies.
- **Tenant isolation:** Every request query and mutation derives organization from the authenticated principal; each Client, Matter, template, Lawyer, document, version, quote, signer and order is checked for the same tenant and valid relations. Never trust browser `organizationId`, `clientId`, `matterId`, `assigneeId` or actor flags without scoped lookup.
- **Ownership:** Request read/update scope is `requesterUserId === authenticated userId` and matching tenant. After conversion, the request owner maps to explicit access grants. Email equality may be shown to a Partner as context, but never grants access or actor rights.
- **Least privilege:** ClientAccess and MatterAccess default to read-only; no approval flag is derived from a feature gate. Approver, signer and payer are explicit separate assignments with revocation, provenance and effective-state checks.
- **Release boundary:** Only exact `documentVersionId` rows in active releases are readable. Check active account, tenant, ClientAccess, MatterAccess, document/matter/client consistency, release recipient and version ownership for list, detail, PDF, print/download, cached asset, search and mutation. No storage URL is public or reusable as authorization.
- **Data minimization:** Do not return internal notes, lawyer task requirements, staff emails/roster, assignment metadata, template source, private drafts, AI findings, signatures of other parties, other-client data or financial metadata beyond the authorized quote/order. Client-safe lifecycle text is explicit projection allowlist, not serialization of Prisma objects.
- **Actor evidence:** Store who accepted/assigned, who granted/revoked access, who released each version, who decided, signer identity, payer identity and provider evidence. Approval/signature/payment decisions are immutable or append-only with safe correction events.
- **Idempotency/concurrency:** Unique idempotency keys and conversion links; transactional state transition, serializable or equivalent locking/retry, safe retry after unknown response, outbox dedupe, signature/payment callback event uniqueness and optimistic version checks.
- **Authentication/privacy:** Preserve HttpOnly refresh cookie, memory-only access token, email verification and enumeration-safe recovery; require secure production cookie, trusted-origin CORS and CSRF strategy; rate-limit public auth/request routes; redact credentials/tokens and minimize PII in logs.
- **XSS/CSRF/file safety:** Escape intake and partner messages; sanitize client-rendered content; authorize before PDF generation/storage reads; validate upload/type/size if future uploads are introduced. Client screens expose no document editor or upload unless separately designed.
- **Retention:** Set approved retention, consent and deletion/hold policy for request answers and legal records. Preserve legal/audit evidence when access is revoked; do not retain unnecessary intake values indefinitely.
- **Operational visibility:** Metrics for conversion conflicts, outbox retries, unauthorized attempts, release creation/failure, payment reconciliation lag and client-facing API errors. Alerts contain resource IDs only where appropriate, never tokens or full intake payloads.

## 10. Migration, rollout, rollback and compatibility

1. **Baseline and classify.** Take schema/code snapshots; enumerate existing published offerings, eligible active templates, ClientRequest statuses, converted link completeness, duplicate Client email records, grants, release recipients and payment provider modes. Do not print/ship PII in audit output. Legal/product owners classify supported public templates and basic fields. No account or grant backfill by matching email.
2. **Additive schema.** Add safe catalogue policy and schema versioning, request event/lifecycle fields, conversion uniqueness/idempotency, actor assignments and outbox with additive nullable/defaulted fields and indexes. Avoid enum removal or destructive renames in the first deploy. Use expand/contract migrations and migration lock discipline.
3. **Compatibility release.** Deploy code that reads old and new catalogue/request shapes, writes new shape, keeps existing Partner/Lawyer handlers and old active requests readable. Keep new public eligibility and Client mutation flags off until migration and staff regression gates pass.
4. **Data preparation.** Backfill only deterministic non-sensitive catalog policy from an approved inventory; leave unknown templates hidden. Existing offerings can map into the new safe catalog as compatibility overrides. Do not auto-create account grants, approve authority, signer or payer assignments from email or contactEmail.
5. **Dark launch.** Enable catalogue read and request creation for internal test accounts and a controlled tenant. Verify no internal templates/fields leak; test whole request conversion and exact release against staging database/storage.
6. **Canary.** Enable requests for a small approved audience. Monitor rejected conversions, duplicate prevention, tenant-denial, notifications, release and downstream signing/payment/delivery. Existing staff workflows must remain unchanged.
7. **Broad release.** Expand only after SLO/alert and support readiness, live payment/signature provider requirements met, and rollback rehearsed.

**Application rollback:** disable Client catalogue/request/action feature flags and route to a safe maintenance state; retain guards, additive schema, accepted requests, audit events and verified payment/signature evidence. Reconcile pending conversion/outbox/provider operations; do not delete data or replay older insecure binaries. Existing BOSS/EMPLOYEE workflow continues. **Database rollback:** prefer forward-compatible code rollback while retaining additive tables/columns. Destructive down migration is not routine rollback; restore only as disaster recovery after reconciliation and approval. Do not deploy legacy code that treats CLIENT as EMPLOYEE or drops role authorization.

## 11. Eight-phase implementation plan

Every phase ends with code review, focused tests, migration evidence, an operator note and an explicit acceptance gate. A failed gate blocks dependent phases. No phase below authorizes implementation before the plan is approved.

### Phase 1 — Architecture, authorization and schema contracts

**Build:** reconcile all route mounts/guards and role branches; document Client request and conversion state machines; define canonical tenant/identity/actor rules; define safe catalogue DTO, basic-intake schema, request lifecycle DTO, event model, conversion transaction and actor assignments. Mark all required schema/API fields versus existing ones. Identify every place where CLIENT could enter staff fallback paths. Define removal/compatibility policy for manual account-link route.

**Acceptance:** every API/resource class has a server-side owner/tenant/grant/action policy; Client cannot reach any Partner/Lawyer route or raw domain endpoint; staff permissions and workflow baseline captured; supported-template and safe-field owners sign off; no email-based authorization or automatic approver privilege.

**Rollback:** design only; no data changes. Keep current system behavior until contracts pass review.

### Phase 2 — Catalogue and minimal intake foundation

**Build:** implement safe public catalogue based on active, approved supported templates and an allowlist classification; add versioned minimal basic-intake definitions and server validation; preserve old offerings as compatibility overrides during transition; update public catalogue/repository without exposing full templates. Avoid manual one-row publishing for ordinary supported templates.

**Acceptance:** approved templates appear by default; internal/unclassified/inactive templates never appear; source template/wizard content absent from DTO; each intake contains only approved basic fields; historic requests retain schema snapshots; unknown/forged fields and altered labels/types are rejected.

**Rollback:** turn catalogue/request flag off and continue staff template workflow; retain old offering records and schema.

### Phase 3 — Authentication, Client dashboard shell and account lifecycle

**Build:** preserve CLIENT-only signup, email verification and secure login/reset/session architecture; establish dashboard as the canonical Client landing route; add own-request/matter/action aggregate shell and protected Client navigation. Do not initialize staff app data in Client session. Provide request, matter, documents, notifications, account/help navigation with honest empty/loading/error states.

**Acceptance:** CLIENT is server-assigned, active/verified/session-valid; never sees staff navigation/data; BOSS and EMPLOYEE redirects and current workspaces remain unchanged; expired session clears sensitive data and reauthenticates safely.

**Rollback:** disable Client shell or show maintenance page; server API guards remain active.

### Phase 4 — Client request lifecycle and Partner decision inbox

**Build:** Client submits from safe catalogue; Partner can mark under review, request more basic info, reject, or accept/assign. Add request event history, safe response channels and notifications. Client sees only own status and safe partner response. Ensure request states and actions follow a documented transition table.

**Acceptance:** requester-only access; no email-based lookup; information request/resubmission and rejection remain auditable; internal Partner notes never enter Client DTO; duplicate submission is idempotent; Partner-only decision API.

**Rollback:** disable new requests; leave historical submitted requests readable to Partner and owner; no direct DB delete.

### Phase 5 — Atomic Partner acceptance, automatic mapping and Lawyer handoff

**Build:** replace the separate normal-flow manual linking step with one Partner acceptance/assignment operation. Within one database transaction: validate request state, tenant, selected/created business Client, selected/created Matter, active Lawyer, template/catalog policy and scheduling data; create/confirm ClientAccess and ClientMatterAccess for the requester only; create the existing WorkflowTask assigned to selected Lawyer; persist conversion links, decision/audit/lifecycle/outbox events. Remove current “Link a verified Client account to an existing matter” panel and its routine endpoints. Retain a hidden BOSS repair path only if production data operations still require one, with reason, dual validation and audit.

**Acceptance:** conversion is all-or-nothing and safe under simultaneous acceptance/retry; no duplicate Client/Matter/task/grants; invalid assignee/reference rolls back; only original requester gets the new matter grant; no historic matter access; approval/signing/payment flags are not granted as side effect; existing Lawyer Workbench receives the same valid assigned task and behaves unchanged.

**Rollback:** disable acceptance API while retaining pending requests. Existing accepted tasks continue through current workflow. Reconcile any uncertain transaction by request ID before retry.

### Phase 6 — Client lifecycle, exact document release and authorized actions

**Build:** populate Dashboard, request and matter timelines from safe projections of request, task, approval, signature, payment and delivery sources. Preserve existing drafting/review. Harden send-to-client release to intended exact-version recipient(s). Add explicit approver, signer and payer bindings; integrate review/change request, signing, payment and delivery through existing domain services. Feature gates control availability only, never authority. Show only provider-supported actions; do not expose test payment mode as production.

**Acceptance:** exact version/release checks cover list/detail/PDF/download/action; revoked or superseded release immediately denies; account access alone cannot approve/sign/pay; client decision reaches existing Lawyer workflow; new version requires new release; payment and delivery status derive from verified provider/domain events; all actor and transition history is attributable.

**Rollback:** disable portal actions while retaining immutable events and staff workflow. Do not reverse confirmed external signature/payment/delivery.

### Phase 7 — Backend integration, migration hardening and security verification

**Build:** finish additive/expand-contract migration, composite constraints/indexes, legacy offering compatibility, outbox worker/retry/dead letter, storage authorization, CSRF/CORS/session/revocation and audit/monitoring. Inventory every mounted API including templates, documents, tasks, clients/matters, AI, notifications, signatures, payments, exports/search/download and ensure explicit role guards and scoped services.

**Acceptance:** migration rehearsed on controlled staging and integrity verified; no request/grant backfill by email; all endpoints deny cross-role/cross-tenant/ungranted access; staff membership, quota and assignment behavior unchanged; operational dashboards and rollback procedure exercised.

**Rollback:** feature flags off and compatible code rollback; additive schema retained; current staff behavior remains online.

### Phase 8 — Testing, responsive UX and production readiness

**Build:** automated unit/integration/API/browser coverage, cross-tenant security tests, concurrency and idempotency tests, existing staff regression, responsive/accessibility QA, production payment/signature provider verification, observability and launch/rollback rehearsal.

**Acceptance:** all gates below pass on production-like infrastructure; no unresolved high-severity security or data-integrity defects; canary metrics/support coverage and recovery runbook approved. Only then enable broad public signup/request rollout.

**Rollback:** staged feature disable; no destructive migration rollback; reconcile all external operations and preserve evidence.

## 12. Testing strategy and release gates

| Test suite | Required cases |
|---|---|
| Auth/RBAC | Anonymous, pending/unverified CLIENT, active CLIENT, EMPLOYEE, BOSS, suspended/revoked/unknown role. CLIENT cannot use staff UI/API directly; staff routes behave as before. Role/org/clientId/permission spoofing is rejected. |
| Tenant/ownership | Two organizations, multiple Client users and records; guessed request/matter/document/version/quote/order IDs; same email without grant; same Client record but unrelated matter; revoked grant. Test list/count/search/export/PDF/cache and every mutation. |
| Catalogue/intake | Active supported appears without Partner creating offering; inactive/internal/unclassified hidden; safe DTO lacks template source/wizard/clauses; schema version unchanged on historical request; forged field ID/type/label/value bounds rejected. |
| Request flow | Submit, own list/detail, info request, answer update/resubmit, reject, under-review, accept; safe client-facing versus internal message; notification retry. |
| Conversion transaction | New/existing Client record; Matter linkage; exact requester grants; active Lawyer assignment; transaction rollback on invalid tenant/template/lawyer; two simultaneous accept calls; network timeout after commit and safe retry; no duplicate tasks or grants. |
| Manual-link removal | Normal route/navigation no longer asks for manual linking; endpoint no longer available to ordinary intake; any retained repair tool is BOSS-only, audited, scoped, and cannot authorize from email. |
| Document lifecycle | Draft/private version hidden; only exact released version available; version mismatch, wrong matter/account, stale token, revocation, archive, changed document denied; decision restricted to explicit approver. |
| Actor authority | Read grant cannot approve/sign/pay; designated approver can decide once; different account cannot; signer must match signature request; payer must match quote/order; revocation before action denies; actor evidence recorded. |
| Concurrency/provider | Request and conversion idempotency; approval-vs-revision race; signing callback replay; payment webhook duplicate/out-of-order/timeout; delivery event duplicate; outbox retries and dead-letter replay. |
| Staff regression | Existing BOSS/EMPLOYEE login, staff dashboard, lawyer assignment, task states, drafting, document review/versioning, signatures, payment/delivery and invitations/quotas unchanged. |
| UX/accessibility | Desktop/mobile, keyboard/focus/labels, screen reader status, loading/empty/error/offline/expired/revoked states, no stale staff/Client data flash, safe content sanitization. |
| Operations | Migration rehearsal, backup/restore, private storage, SMTP/outbox, alerts/metrics, PII/token redaction, payment/signature reconciliation and rollback drill. |

## 13. Production-readiness checklist

- [ ] Public catalogue contains only product/legal-approved supported templates and fields; default unknown/internal templates are hidden.
- [ ] Client signup always creates CLIENT in a trusted configured tenant; email verification and password/session security are live-tested.
- [ ] Requester and organization cannot be overridden by client-supplied fields.
- [ ] Partner acceptance creates/links Client and Matter, grants only the requesting account, assigns an active Lawyer and links the existing workflow atomically.
- [ ] Routine manual Client-to-Matter linking UI/API is removed or isolated as an audited repair capability.
- [ ] No automatic approval, signing or payer permission is inferred from account/matter access or feature flags.
- [ ] Exact document version, recipient, matter, organization and active grant are checked for every document view/download/action.
- [ ] Dashboard and timelines expose only safe allowlisted lifecycle data; internal notes/drafts/tasks/templates/roster are absent.
- [ ] Signing and payment use authorized user bindings, real production provider configuration, verified callbacks, idempotency and reconciliation.
- [ ] Migrations are additive, rehearsed, backed up and compatible with deployed staff clients; rollback does not drop evidence.
- [ ] RBAC/tenant/concurrency/staff regression tests pass; accessibility and responsive QA pass.
- [ ] Rate limits, monitoring, alert routing, support owner, privacy/retention policy and launch/rollback runbook are approved.

## 14. Risks, dependencies and open decisions

| Risk / decision | Required resolution before relevant phase |
|---|---|
| Which active templates are normal supported public services? | Legal/product owner approves one-time supported catalogue classification; all unknown/internal templates remain hidden. |
| Which basic facts may each service collect? | Legal/product/privacy owner approves field allowlist, necessity, retention and notice. No full wizard parity. |
| Partner selects existing Client record | Define evidence/confirmation UI and avoid ambiguous duplicate identity. Account-to-Client relationship is set only by request acceptance and explicit Partner choice, never email match. |
| Matter create versus select | Define duplicate/open-matter policy. If selecting an existing matter, Partner must explicitly choose it; request only grants that matter and must not inherit other matters. |
| Approval/signing/payment actors | Decide whether one or multiple authorized people can act, whether re-verification is required, delegation/revocation rules, and applicable legal evidence. |
| Staff lifecycle visibility | Approve a safe status vocabulary and contact exposure. Do not reveal internal notes, exact staff personal data or private task details. |
| Payment/delivery production readiness | Current schema/provider defaults include Razorpay test mode and mock elements. Provider credentials, webhook controls, refunds/reconciliation/tax/receipts and fulfillment operations are release blockers for Client payment. |
| Existing legacy requests/grants | Define read compatibility and remediation. Do not auto-link legacy Client accounts or grant matters by matching email. |
| Organization onboarding | Current public signup uses configured organization. Confirm a trusted product model for a single firm versus multiple firms before public rollout; client must not choose arbitrary organization. |
| Messages/support | Existing architecture does not establish a secure two-way message/ticket feature. Initial help can be static/contact; do not invent chat until separately scoped. |
| Privacy and retention | Establish consent language, legal record retention, account closure, deletion/hold, data subject request and incident handling policy. |

## 15. Final recommended implementation order

1. Approve this revised source-of-truth workflow and resolve catalogue eligibility, basic fields, Client/Matter selection policy, and actor authorization policy.
2. Phase 1: role/route audit and schema/API contracts, including the manual-link removal strategy.
3. Phase 2: safe supported-template catalogue and versioned minimal intake.
4. Phase 3: secure CLIENT session plus dashboard shell/navigation.
5. Phase 4: request lifecycle and Partner review actions.
6. Phase 5: atomic acceptance, Client/Matter mapping, grants and Lawyer task handoff; remove routine manual account linking.
7. Phase 6: Client lifecycle projections, exact-version releases and explicit approval/signing/payment actor adapters.
8. Phase 7: additive migration, integration, monitoring and security hardening.
9. Phase 8: comprehensive regressions, responsive/accessibility, provider readiness, canary and rollout.

Do not begin implementation until the user explicitly starts a phase. Do not change Partner/Lawyer drafting behavior; all Client integrations must call the existing staff workflow at its established transitions.
