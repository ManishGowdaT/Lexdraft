# LexDraft Public Client Request Workflow - Implementation Plan

**Status:** Repository audit and design complete; no application code or database changed.
**Plan date:** 4 October 2026
**Workflow authority:** Latest product direction in this conversation.

## 1. Executive summary

Make the document catalogue public in the existing LexDraft application. A visitor sees approved document/service names and short descriptions, chooses one, enters only name, email and phone, submits, and receives a clear confirmation that the legal team will contact them. There is no Client registration/login requirement, legal questionnaire, document wizard, clause editing, generation or live preview in this request path.

The Partner receives the request in the existing Partner Client Requests workspace. The selected document and contact details are prefilled from the submitted request. The Partner can reject it, request clarification through an approved contact channel, accept it for Partner handling, or accept and assign it to a Lawyer. Acceptance creates/converts the internal Client and Matter records and starts the existing legal workflow. Lawyer assignment must continue to create a normal task visible in the existing Lawyer Workbench. Partner self-handling must be supported only through an explicit, auditable Partner-owned workflow task or an existing supported Partner workflow; it must not be disguised as assignment to a Lawyer.

Keep one frontend, backend and database. Preserve the existing BOSS (Partner), EMPLOYEE (Lawyer), and CLIENT role controls. The new initial inquiry is a public lead/request, not an authenticated CLIENT session. Do not create a CLIENT account, ClientAccess or Matter access grant merely because somebody typed an email address. If the Client later needs authenticated documents, decisions, signing or payments, use the existing secure account verification/invitation and explicit access-grant process as a separate, identity-verified step.

## 2. Repository audit: current implementation

The audit is based on current checked-in source paths and the implementation state visible in this workspace. Existing features below are present in code; this plan does not claim they have passed production verification.

| Area | Current repository behavior | Difference for requested workflow |
|---|---|---|
| Roles/auth | Prisma `UserRole` contains `BOSS`, `EMPLOYEE`, `CLIENT`; Client registration/auth and protected Client pages exist. | Public inquiry must not require login or create a role/account. Preserve authenticated role flows unchanged. |
| Catalogue | `GET /client-services` is public, but returns active templates only after Partner marks them `PUBLIC` and configures public title/description/category and intake fields. Legacy published offerings are also read. `LegalTemplate` has `clientCatalogVisibility`, public metadata and versioned `clientIntakeFields`. | Public list should show only Partner-approved document names/short descriptions; do not show/render intake field schema. Clarify whether Partner approval remains a one-time allowlist action or all eligible supported active templates are shown by default. Safe default is explicit Partner-approved visibility. |
| Public submission | Current `POST /client/requests` is authenticated and authorized as `CLIENT`; payload includes offering/template, idempotency key, contact phone and validated answers. `ClientRequest` requires `requesterUserId`; request ownership and uniqueness are account-based. | Add anonymous/public request contract with server-bound organization, server allowlisted catalogue ID, name/email/phone, consent, abuse controls and idempotency. Make account requester optional or separate public lead model. Do not weaken protected CLIENT request APIs accidentally. |
| Partner inbox | `GET /partner/client-requests` is BOSS-only. Page shows service, requester name/email, phone, intake answers. Actions are request information, reject and accept/assign. It fetches users/clients from staff context. | Remove public intake answer rendering and fields. Prefill only document/service, name, email and phone. Add explicit self-handle vs assign-to-Lawyer decision; make acceptance/assignment auditable and retry-safe. |
| Existing acceptance | `convertPartnerRequest` verifies an active same-organization `EMPLOYEE`, then transactionally converts, creates/selects Client, creates Matter, grants access to the requester account, creates an assigned WorkflowTask, and logs activity. It emails `request.requester.email`. | Public requests have no requester User. Conversion must source contact basics from the public request; do not attempt account grants. Lawyer assignment branch retains current behavior. Partner handling needs a supported Partner-owned task path or remains disabled pending workflow proof. Client/Matter matching must be a Partner confirmation, never an email-only merge. |
| Notification | Staff notification infrastructure exists; task-assignment email is sent after the transaction. The request creation path does not currently establish the complete public lead acknowledgement and Partner inbox notification contract. | Add durable notification/outbox events for Partner on new request, and a public receipt/accepted-contact email to request contact details. Reuse configured email/notification infrastructure; do not make a browser-only toast the only confirmation. |
| Client portal | Client layout, account, services, requests, matters and released documents exist; document APIs require CLIENT authentication and explicit grants. | These remain a separate authenticated experience. Public requester sees only confirmation and appropriate transactional email until identity is verified and the Partner grants access. No automatic portal account. |
| Tenant configuration | Public catalogue lookup is scoped by server configuration (`CLIENT_SIGNUP_ORGANIZATION_ID` in current service); submit tenant is currently taken from authenticated user context. | Public POST must resolve tenant from trusted deployment/host configuration, never a submitted `organizationId`. Multi-organization public domains need a server-side hostname-to-organization allowlist and firm branding/consent. |
| Legacy account-to-matter linking | Partner page still contains “Link a verified Client account to an existing matter.” This is an independent repair/linking capability. | It is not part of the public inquiry flow. Retain only if needed for existing authenticated portal users; label and permission it as an administrative/exceptional action, not a normal request step. Do not auto-link based on email. |

### Current end-to-end flow

Public catalogue -> sign in/register as CLIENT -> select service -> answer configured basic fields and provide phone -> authenticated request -> Partner asks for info/rejects/converts -> conversion requires a Lawyer, Client record choice/name, matter title/code, due date and relationship confirmation -> create task and Client/Matter access -> existing Lawyer drafting/review.

### Exact gap summary

1. Request submit requires a CLIENT account and template intake answers; target submit is anonymous and asks only for name/email/phone after selecting a document.
2. `ClientRequest.requesterUserId` is non-null and idempotency uniqueness is account-based; it cannot faithfully represent a public lead without schema/API changes.
3. Partner accepts only by assigning an active EMPLOYEE; the self-handle option is absent and must be matched to the existing task/workbench authorization contract.
4. Existing conversion creates authenticated Client access grants from an account; anonymous intake must not create those grants.
5. Public request creation and transactional acknowledgement/Partner notification are not a complete durable flow yet.
6. Catalogue currently exposes only explicitly published entries; it still reveals intake fields to the Client and submits answers. The public UI/API must be reduced to approved document labels and public descriptions only.
7. Public tenant resolution, retention/consent, bot abuse prevention, idempotency and duplicate-contact handling need a deliberate contract.

## 3. Target product behavior and boundaries

### Public visitor journey

1. Visitor opens `/services` or a public catalogue route without signing in.
2. Server returns only active, Partner-approved public document/service names and safe short descriptions/categories.
3. Visitor selects one service. The UI shows a concise summary and a form with exactly: full name, email, phone, required privacy/consent notice, and bot-abuse control. Do not expose intake questions, source template data or document preview.
4. Visitor submits once. Server validates the chosen catalogue item is currently public, derives organization from trusted host/deployment config, normalizes/validates contact data, applies rate limits and idempotency, stores a public request and durable notification event.
5. Confirmation screen says the request was received and that a Partner/legal team member will review it and contact them. Show a non-sensitive reference code. Do not claim a Lawyer has been assigned before Partner acceptance.
6. After Partner acceptance, send a transactional email to the submitted address stating that the legal team will contact them / next step. Do not include private matter data, document attachments, login session or security grant.

### Partner journey

1. BOSS opens existing Client Requests page; inbox lists new public requests with name, email, phone, selected agreement/service, received time, reference and status.
2. Partner opens a request to review its basic contact information and public service selection. No Client-entered legal intake or internal template details exist in the request.
3. Partner can mark under review, reject with an appropriate contact message, or request clarification via a privacy-safe contact process. Avoid a free-form email response endpoint until messaging/security is designed.
4. On acceptance, Partner chooses one explicit handling mode: **Partner handles** or **Assign Lawyer**. In assign mode, Partner selects an active same-organization EMPLOYEE; accepted contact name/email/phone and selected agreement prefill the business Client/task fields. Matter code/due date follow existing required policy or are generated/validated server-side as appropriate.
5. Backend atomically creates or selects the internal Client record (with explicit Partner confirmation), creates the Matter and accepted task, updates the request, and writes audit/outbox events. Only assign mode uses the existing EMPLOYEE assignment contract. Self mode assigns task to the accepting BOSS only if existing task APIs and Partner workbench support that; prove this first. Otherwise add a narrowly scoped Partner-owned task mode without changing Lawyer task behavior.
6. For Lawyer assignment, the existing task appears in Lawyer Workbench and existing drafting/review continues unchanged. For Partner self-handling, the Partner uses their existing authorized workbench/document workflow. Do not grant public requester access to the portal as a side effect.

### Explicitly out of scope for this public request release

- Client registration/login, email verification, account recovery or authenticated dashboard as a prerequisite to request.
- Legal questionnaires, template wizard, clause selection, generation or live preview.
- Anonymous access to request status history, matters, documents, approvals, signature or payment.
- Automatic account creation, email-based identity match, ClientAccess/ClientMatterAccess, approval authority, signer identity or payer identity.
- Replacing the existing Partner/Lawyer workbench, document generation, legal review or staff notification model.

Authenticated Client documents and case collaboration remain available only through the separate, existing CLIENT auth and explicit verified grant workflow. If product requires seamless portal access after anonymous request later, design account claim/invitation with one-time token and identity verification as a separate phase; never use the request email alone as authorization.

## 4. Roles, permissions and data access matrix

| Capability | Public visitor / requester | CLIENT (authenticated) | EMPLOYEE / Lawyer | BOSS / Partner |
|---|---|---|---|---|
| Browse approved public catalogue | Read safe service name/description | Same public catalogue | Same public catalogue | Manage/review catalogue availability under existing policy |
| Submit basic request | Create inquiry with name/email/phone + consent; no account role | Existing authenticated capabilities only if retained, no broader rights | No | View tenant inbox |
| Read request detail/status | No private read API; only generic confirmation/reference | Only own account-bound legacy/portal request under current authorization, if preserved | No public inbox | Read requests within own organization |
| Change request | No API update after submit in initial scope | Existing explicitly scoped answer update only if retained | No | Review, reject, request contact clarification, accept |
| Accept / create internal work | No | No | No | Only BOSS; Partner self or assign active same-tenant Lawyer |
| Client directory, Matter creation, staff task | No | No | Existing assigned task visibility unchanged | Existing tenant policy; conversion creates bounded records/task |
| Draft/generate/internal templates/private notes | No | No | Existing assigned-work policy | Existing full Partner policy |
| Client portal account/matter grant | No automatic account or grant | Own data only after authenticated identity and explicit grant | Existing policy | Explicit verified account/matter grant or acceptance flow only for an authenticated request |
| Released document, approve/sign/pay | No | Only exact release and explicit per-action actor authorization | Existing workflow authorization | Existing operational controls; cannot impersonate Client actor |
| Notifications | Receipt and accepted/rejected transactional email only; no private data | Own notification APIs only where explicitly CLIENT-authorized | Existing notifications | Existing organization-scoped notifications |

## 5. Page inventory and route contract

| Page / route | Access and purpose | Required sections/actions | Current reuse / change | Backend contract and security |
|---|---|---|---|---|
| Public service catalogue `/services` | Anonymous; browse available document names/services | Search/category (if useful), name, short description, clear CTA; loading/empty/error | Reuse current `ClientServicesPage` visual shell; remove login assumption and all question fields | Reuse `GET /client-services` but reduce DTO to public-safe metadata; organization from server host mapping; no template internals |
| Request form `/services/:serviceId/request` or selected-service state | Anonymous; provide minimum contact details | Selected service summary, name/email/phone, consent/privacy text, honeypot/CAPTCHA, submit/loading/error | Replace current answer-form panel; no template wizard/preview | New/changed public POST; only public catalog ID + contact fields + idempotency; server validates allowlist, tenant, abuse controls |
| Request confirmation `/request/received` | Anonymous submission completion | Confirmation, reference code, expected follow-up wording, support link; no sensitive request details | New page/state; do not reuse authenticated dashboard as if an account exists | Response has opaque reference not sufficient for lookup/auth; `Cache-Control: no-store`; no read-by-reference endpoint |
| Client login/register | Existing authenticated `CLIENT`; not needed for public request | Keep current secure account management behavior | Reuse existing routes; no public flow redirect to signup | Existing auth architecture; preserve backend-sourced role, verification, session protections |
| Partner inbox `/partner/client-requests` | BOSS only; triage and accept requests | Filters/status, name/email/phone/service/ref/date, request details, reject/request-contact/accept controls, self vs assign selection | Reuse existing Partner page and catalogue manager; remove answers, required public-requester account matching and irrelevant intake behavior | Existing BOSS-only list plus changed review/accept APIs; tenant from auth context; audit actions |
| Partner acceptance detail/drawer | BOSS only; turn inquiry into internal work | Prefilled Client name/email/phone and agreement; explicit handling choice; Lawyer selector only for assign; due date/matter code under existing policy; confirmation | Modify current convert section | Atomic BOSS API; validate request state, catalog/template, tenant, selected active Lawyer; idempotent; no email-only merging/grants |
| Lawyer Workbench | EMPLOYEE; work assigned by Partner | Existing task and legal drafting UI | No change to existing behavior | Existing task API/access control; regression tests gate |
| Partner Workbench | BOSS; self-handled accepted work | Existing supported task/doc workflow, if valid | Reuse only if task APIs permit BOSS assignee; otherwise a small compatible path is required | Confirm ownership checks and role support before enablement |
| Existing Client portal pages | Authenticated CLIENT with explicit grants only | Existing account, matters and released documents | Remain separate; no anonymous access or implicit linking | Existing identity, ClientAccess, ClientMatterAccess, exact-version release guards unchanged |

All pages need accessible form labels, keyboard flow, field-level validation, responsive small-screen layout, explicit loading/error/empty states, retry where safe, success messaging, and focus/scroll behavior after errors. The public form should work without JavaScript where architecture allows; otherwise gracefully communicate when submission cannot proceed.

## 6. Site map and architecture

```text
One LexDraft project / frontend / backend / database
PUBLIC (no session)                         STAFF (existing authenticated RBAC)
  /services -> safe catalogue                  /partner/client-requests (BOSS)
  /services/:id/request -> contact intake       /partner workbench (BOSS)
  /request/received -> generic confirmation    /my-workbench (EMPLOYEE)
  /client/login -> existing CLIENT auth          existing drafting/review routes
  /client/... -> authenticated portal only       /client/... never falls through to staff

Public POST -> allowlisted service + trusted org resolution + anti-abuse
          -> Public ClientRequest + audit/outbox
          -> BOSS inbox / decision / acceptance transaction
                 -> internal Client + Matter + Partner or Lawyer task
                 -> existing staff workflow and notifications
Authenticated portal access remains a distinct explicit identity/grant flow.
```

No separate Client website or database. Public routes share presentation/design components but are not authorized by a frontend role flag. API route groups must explicitly distinguish public safe reads/submission, CLIENT-authenticated portal, BOSS-only operations, and existing EMPLOYEE operations.

## 7. Data/API feature mapping and required changes

### Database/schema

Current `ClientRequest` ties `requesterUserId` (required) to `User`, stores organization, catalogue/offering/template reference, idempotency key, title/intake snapshots, answers/contactPhone, status and conversion IDs. It cannot represent anonymous contacts cleanly. Preferred additive design options:

1. **Preferred if minimal breaking risk:** create `PublicClientRequest`/`ClientServiceInquiry` with UUID, server-derived organization, catalogue/template ID snapshot, public title snapshot, `contactName`, normalized `contactEmail`, `contactPhone`, status, opaque public reference, idempotency digest, consent/policy version/timestamp, abuse metadata with retention controls, review actor/timestamps, conversion Client/Matter/Task IDs and created/updated timestamps. Add tenant/status/time, catalogue/time, dedupe/idempotency indexes. Use Prisma relations with restrictive deletes and immutable event table/outbox.
2. **Alternative only after migration analysis:** make `ClientRequest.requesterUserId` nullable and add `contactName/contactEmail`, constrain at least one identity mode, split idempotency uniqueness for account requests vs public requests, and preserve old rows/API semantics. PostgreSQL NULL uniqueness and current Prisma compound unique need explicit migration/testing. Avoid overloading JSON `answers` with contact details.

Choose one design in Phase 1; do not implement both models. Do not store raw IP longer than abuse/retention policy requires; prefer keyed hashes/short retention and access-limited audit metadata. Contact details are PII: encrypt at rest using existing database/storage controls, mask in logs, set retention/deletion rules and prevent analytics/error telemetry from recording raw form body.

Acceptance data needs an explicit handling mode (`PARTNER` / `LAWYER`) and selected assignee only for Lawyer mode. Consider `acceptedById`, `acceptedAt`, `handlingMode`, `assignedTaskId`, immutable event history and outbox. Keep `ClientRequestStatus` evolution backward-compatible; decide whether `CONVERTED` covers both handling modes or add `ACCEPTED`/`PARTNER_HANDLING` with a documented transition table. Preserve historic account requests and avoid destructive enum/column edits.

### API/services/repositories

| Contract | Current | Planned |
|---|---|---|
| Catalogue GET | Public `/client-services`; returns public metadata and field definitions | Return only stable service ID, display name, description/category; never intake fields, template variables or internals. Keep explicit Partner-approved allowlist; ensure IDs are opaque/stable and unavailable services return generic 404 on submit. |
| Public request POST | `/client/requests` requires authenticated CLIENT and answer schema | Add dedicated `POST /public/client-requests` or `/client-requests`; strict schema only `catalogItemId`, `contactName`, `contactEmail`, `contactPhone`, consent version, idempotency token, anti-bot proof. Resolve organization from trusted config/host. No client-supplied role/organization/template source IDs/answers. |
| Request acknowledgement | No public submission contract | Respond `202` with generic success and opaque reference; enqueue Partner inbox notification and email receipt via transactional outbox. Avoid revealing whether duplicate contact exists. |
| Partner list/detail | BOSS-only list uses `requester` relation and answer snapshots | BOSS-only tenant-scoped list/detail returns contact basics, chosen service snapshot, status/timestamps and approved communications only. Redact bot/security metadata except authorized audit. |
| Partner review | PATCH `/partner/client-requests/:id` supports `needs_information`/`reject` | Add auditable under-review/clarification/reject transitions. For anonymous leads, clarification uses carefully templated email or approved contact action, not authenticated answer edit. Keep free-form responses length-limited and safe. |
| Accept/handle | POST convert requires EMPLOYEE assignee and request User account | One idempotent BOSS acceptance operation with handling mode. Partner branch validates a supported Partner-owned flow; Lawyer branch validates active same-tenant EMPLOYEE. Create/confirm internal Client from request contact basics and Matter/Task under current domain policy. Never create Client portal account or access grants. |
| Notifications | Staff notifications and assignment email exist; public lead integration incomplete | Persist outbox/event in same DB transaction as request/acceptance; workers deliver with retry/idempotency. Notify relevant Partner(s) on intake; on acceptance send contact confirmation; assignment uses existing Lawyer notification. Never email sensitive document content. |
| Existing authenticated CLIENT request API | Current account-bound service | Preserve for compatibility or explicitly retire only after data migration and client impact review. Keep strict CLIENT ownership; do not make it public by merely removing `authenticate`. |

### Service/workflow policy

The selected catalogue entry must resolve to an active approved internal template/service. The public DTO does not expose that template source. Submission is a request, not legal work creation. Only Partner acceptance creates/links a Client/Matter/task. If the selected document is no longer active by acceptance time, block acceptance with a clear Partner message and audited event; do not silently substitute another template.

On acceptance, name/email/phone from the inquiry prefill creation of a business Client record and task contact data. If selecting an existing Client, require explicit Partner selection and relationship/business identity confirmation; do not auto-match, merge, or authorize by email. Matter title/service snapshot is server-derived; matter code and due date use existing validation and organization uniqueness constraints. The Lawyer task should contain only contact details and service context needed by legal work, not public abuse metadata.

## 8. End-to-end flows and alternate cases

### Main flow

Public visitor -> approved catalogue -> choose document -> enter name/email/phone/consent -> submit -> generic received page/reference -> Partner notification/inbox -> Partner reviews -> Partner accepts and selects self-handle or Lawyer assignment -> internal Client/Matter/task is created atomically -> assignment notification -> existing Partner or Lawyer workflow -> legal team contacts Client -> existing drafting/review/signing/payment/delivery continues under current staff and explicitly authenticated actor rules.

This plan does not expose document status, approvals or payments to a public email/reference holder. If Client portal access is later needed, the Partner initiates verified account claim/invitation and separately grants the exact Matter; identity must be proven, no email equality alone.

### Alternate flows

| Condition | Expected behavior |
|---|---|
| Invalid, hidden or inactive catalogue item | Generic unavailable response; do not create request; no template disclosure. |
| Duplicate click/retry | Same idempotency key returns the same generic outcome/reference; no duplicate inbox records or emails. A different payload with same key is rejected. |
| Bot/rate-limit | Challenge/throttle; generic response; avoid allowing attackers to enumerate contacts or service availability. |
| Partner requests clarification | Store event and send approved contact message; request stays open; initial release has no public edit/status API. Contact response handled by staff and audited. |
| Partner rejects | Record actor/time/reason; only send client-safe rejection message; no Client/Matter/task is created. |
| Partner accepts and assigns Lawyer | Validate active EMPLOYEE in tenant; atomically create/link Client, Matter and normal assigned task; notify Lawyer through existing mechanism and contact through safe receipt. |
| Partner accepts self-handle | Assign a valid Partner-owned workflow item only if task/wbench/API authorization supports it; else fail closed with clear reason; do not create an unowned task or fake Lawyer assignment. |
| Concurrent accept/retry | Conditional state transition + serializable transaction/idempotency; one conversion; repeated request returns existing result or safe conflict. |
| Email delivery failure | Request/conversion remains durable; outbox retries; Partner sees notification health/failure for operational retry; no duplicate task. |
| Expired staff session/access denied | BOSS reauthenticates; API returns 401/403/404 without leaking cross-tenant request existence; request remains pending. |
| Anonymous user tries portal/document endpoint | 401/403; no request lookup by reference, email or phone; no public matter/document access. |

## 9. Diagrams

The PDF includes two rendered diagrams: (a) one-project architecture and trust boundaries and (b) public requester + Partner decision + staff handoff with alternate outcomes. Main path in text:

```text
Visitor -> Public catalogue -> Select document -> Name/email/phone + consent -> Submit
  -> Safe receipt + reference -> Partner inbox
       -> Reject -> client-safe contact / closed
       -> Clarification -> approved contact loop / still pending
       -> Accept -> Partner handles OR assign active Lawyer
            -> atomic Client + Matter + Task + audit/outbox
            -> existing Partner/Lawyer workflow -> contact Client
Anonymous request never grants Client portal, matter, approval, signing or payment access.
```

## 10. Security, privacy and reliability requirements

- Backend owns role and tenant. Public submission has no role, organization, client, matter, user, assignee or approval fields; reject unexpected fields with strict schemas.
- Use server-side hostname/deployment organization mapping. Never accept tenant ID from client. If only one configured firm is supported, explicitly gate deployments to that tenant until a trusted multi-tenant domain registry exists.
- Only allowlisted active public catalogue records. Do not expose template variables, wizard definitions, private document content or inactive catalog detail in public errors.
- Apply IP/network and email rate limits, bot challenge/honeypot, body-size limits, content normalization, generic duplicate responses, idempotency, CSRF/origin controls for cookie-authenticated staff APIs, and monitoring for abuse.
- Validate email/phone/name lengths and encodings; normalize for contact/deduplication but do not use normalized email as authorization or silently merge records.
- Consent/version/collection purpose, retention period and privacy notice must be explicit. Minimize PII in logs, analytics, activity logs and notification payloads. Restrict PII access to tenant BOSS and operationally necessary assigned staff; audit access/export.
- Staff operations enforce BOSS role, same-tenant query and state transition on every service call. Lawyer sees only task assigned through existing policy. Client public request does not bypass RBAC.
- Use a database transaction for request state + Client/Matter/Task + event/outbox writes. Send email/notifications after commit from outbox with delivery retries and idempotency. Do not call external services inside transaction.
- Use rate-limited safe responses and opaque random reference with adequate entropy. Reference is display/support context only, never a bearer credential. No GET-by-reference or public tracking endpoint.
- Add audit fields for submission source and acceptance actor/mode; secure admin repair; ensure no accidental client access/approver/signatory grants.
- Use TLS, secure cookies, CSP/helmet, secret management, DB least privilege, encrypted backups and retention/deletion policy already adopted by platform. Avoid request-body PII in error monitoring.

## 11. Migration, rollout and rollback

1. Inspect actual deployed migration table and production data shape; snapshot/back up and rehearse migration/restore in staging. Do not assume migrations visible in the local repo were deployed.
2. Choose separate public request model (recommended for least disruption) or carefully nullable retrofit only after analyzing constraints, foreign keys, old requests and unique indexes. Add schema and indexes additively; preserve current authenticated requests.
3. Deploy backend compatibility first with public feature flag OFF. Keep current CLIENT-only endpoints and staff API contracts unchanged.
4. Deploy public catalogue projection/read-only UI, verify hidden/internal templates remain hidden. Enable public read after allowlist review.
5. Deploy public POST and Partner inbox compatibility; run shadow/controlled test submissions. Validate PII retention, outbox email and rate limiting in staging.
6. Enable request submission for a limited organization/domain cohort. Monitor submission, spam, delivery, duplicate rate, Partner queue age and conversion failures.
7. Enable acceptance/Partner self-handling only after the target workflow/task authorization branch passes regression. Lawyer assignment must pass existing task/workbench tests.
8. Roll back by disabling public POST and acceptance feature flags; preserve records for staff processing and retention. Do not delete anonymous requests or drop columns. Public catalogue can remain read-only or be disabled. Retry outbox safely after recovery; reconcile transaction results by request ID.

## 12. Phased implementation plan

### Phase 1 - Workflow contract and compatibility design

Document state machine, public vs authenticated request separation, tenant/host mapping, catalogue approval policy, consent/retention, Client/Matter duplicate policy, Partner-self handling capability, Partner-vs-Lawyer ownership and notification SLAs. Inspect production migrations/current data before selecting new model vs retrofit. Acceptance: approved ADR/API/schema contract; no code migration until ambiguity resolved.

### Phase 2 - Public safe document catalogue

Reuse current public catalogue and Partner approval controls. Reduce public DTO to service ID, public display name, description and category. Remove exposed intake field list and stop requiring questions. Do not expose templates, wizard content or inactive/private records. Add response headers/cache policy and public catalogue tests.

### Phase 3 - Anonymous minimum-contact request intake

Add separate strict public submit API and UI with service ID + full name + email + phone + consent. Add trusted tenant resolution, normalization, generic confirmation/reference, server validation, rate limits, anti-bot, idempotency and durable request storage. Do not create CLIENT user or expose public request-read/status API. Test feature-off and abuse behavior.

### Phase 4 - Partner inbox and safe triage

Adapt existing BOSS-only Client Requests inbox for the new request model: filter/status, contact data and selected document prefilled, accessible detail view, audit history. Add review/reject/clarification controls with safe contact templates. Remove dependency on account requester relation/intake answers for public inquiries. Preserve legacy authenticated requests in compatibility view.

### Phase 5 - Accept, create internal records, self-handle or Lawyer assignment

Implement atomic, idempotent acceptance. Partner confirms create/select Client and matter policy; request basics prefill. Lawyer branch selects active same-tenant EMPLOYEE and emits existing WorkflowTask unchanged. Partner branch is enabled only after proving or adding minimal BOSS-owned task support with same audit/idempotency guarantees. Remove the routine manual account-link step from this public flow; retain secure explicit account/matter linking separately for portal users. No auto account creation or email grant.

### Phase 6 - Notifications and staff workflow integration

Use transactional outbox for Partner new-request alert, applicant receipt, acceptance/rejection/clarification contact emails and Lawyer assignment notifications. Connect resulting work to existing Partner/Lawyer workspaces. Keep request events and email delivery status auditable; avoid duplicate effects on retries. Existing drafting, review, signing, payments and delivery stay unchanged.

### Phase 7 - Security, privacy, migration and operational hardening

Apply additive schema migration in staging; verify backup/restore and rollback. Validate tenant host map, public/staff endpoint isolation, PII redaction/retention, CSP/origin/rate-limit/bot policy, outbox health, access audit, feature flags, dashboards/alerts and incident response. Threat model public form, enumeration, spam, cross-tenant IDs and duplicate submissions.

### Phase 8 - Testing, responsive UX and production readiness

Complete unit/API/database integration, role and tenant regression, concurrent accept/retry, email/outbox failure, WCAG keyboard/screen reader, narrow viewport, network/session expiry, migration restore rehearsal and load/abuse tests. Run staged canary and monitor operational metrics before broad enablement. Go-live is blocked by any unauthorized data path, unresolved self-handle authorization, unverified tenant mapping or failed rollback rehearsal.

## 13. Test strategy and release gates

**Catalogue/API:** public can only see approved active safe names; unknown, inactive and hidden service IDs produce no record; no internal template details or intake field schema in DTO; caller-supplied organization/role/client/matter keys rejected.

**Public submission:** valid contact payload -> one request and one receipt; invalid contact/consent/unknown service/oversize payload -> no write; repeated idempotency -> same outcome; changed payload under same key -> conflict; rate limits/bot challenge; privacy-safe logs; feature-off returns unavailable.

**Authorization/tenant:** anonymous callers cannot read request detail/status, staff inbox, matters, documents or signing/payment APIs. EMPLOYEE cannot triage/accept. BOSS sees only own organization. Existing BOSS/EMPLOYEE flows continue unchanged. Authenticated CLIENT APIs remain requester/grant scoped and are never broadened by the public POST.

**Partner transitions:** all status transitions tested; request-information/reject audit and communication; Lawyer assignment validates active same-tenant EMPLOYEE; self-handle validates BOSS-owned task support; double acceptance and concurrent retry create at most one Client/Matter/Task/outbox logical event; invalid references rollback all writes.

**Migration/operations:** migration deploy and restore rehearsed in disposable staging copy; old ClientRequest rows readable; no public account access grants generated; notification retry does not duplicate tasks/messages; feature-off rollback leaves records intact; dashboards alert on outbox backlog and conversion failure.

## 14. Risks, dependencies and open decisions

| Risk / question | Required resolution |
|---|---|
| Public request model compatibility | Prefer a separate inquiry model to avoid nullable user ownership and unique-key regressions; confirm retention and whether old authenticated requests remain visible in same Partner queue. |
| Who is the Partner recipient? | Existing org-level notification targets must be identified (all BOSS, designated intake owner, or rotation). Do not notify arbitrary users. |
| Partner self-handling support | Verify BOSS can own/open WorkflowTask and existing task APIs/workbench accept BOSS assignees. If not, design small supported partner-owned assignment contract before enabling self-mode. |
| Matter code/due date | Define generation/default/required behavior so Partner can accept without unnecessary required form fields, while respecting current DB uniqueness and legal operations. |
| Client record duplicates | Do not merge by email. Decide when to create new record vs Partner explicit select/confirm. Audit merge/selection. |
| Public tenancy | Current env-bound org is single-tenant-oriented. Confirm one public firm per deployment or build a trusted host/domain registry with per-tenant catalog, contact and branding. |
| Contact and consent | Counsel/product must approve purpose notice, consent, retention, deletion, data-subject response and cross-border/telemetry behavior. |
| Clarification channel | Decide templated email, callback task or secure link. A normal reply-to email cannot update requests or authenticate the sender. |
| Notifications | Confirm existing email provider, delivery monitoring and outbox/worker availability. Current post-task email alone does not cover inquiry lifecycle. |
| Portal/document access | Public request gives no portal access. If required, later add verified one-time claim/invitation and explicit grant; never equate matching email to identity. |
| Catalogue eligibility | Confirm which current templates are client-facing approved agreements; leave unknown/internal content hidden by default. |
| Spam/abuse | Choose CAPTCHA provider or approved alternative, privacy implications, thresholds and staff moderation policy. |

## 15. Production-readiness checklist

- [ ] Single-project architecture and role boundaries documented; existing Partner/Lawyer routes regress unchanged.
- [ ] Public catalogue returns minimum approved service metadata only.
- [ ] Public request schema accepts only name/email/phone/service/consent/idempotency/anti-bot token.
- [ ] Tenant is resolved server-side; no public organization selection or request lookup endpoint.
- [ ] Public requests do not create User/CLIENT account, ClientAccess, MatterAccess, approval, signer or payer rights.
- [ ] Rate limit, bot mitigation, size limits, idempotency and generic responses are active and tested.
- [ ] PII notice, consent version, retention, logging redaction and access audit are approved.
- [ ] Partner inbox is BOSS-only, organization-scoped and transition-audited.
- [ ] Partner can explicitly select self vs active Lawyer; self path proven by authorization tests.
- [ ] Acceptance atomically creates exactly one valid Client/Matter/task/event and notifies safely after commit.
- [ ] Assigned Lawyer sees normal task in existing workbench; no drafting workflow changes.
- [ ] Email/outbox failure and retry are observable and idempotent.
- [ ] Migration/backup/restore/rollback rehearsal passed; old request records preserved.
- [ ] Mobile, keyboard, screen reader and common browser tests pass.
- [ ] Feature flags, dashboards, alerts, support/runbook, canary and rollback owner ready.

## 16. Recommended implementation order

1. Approve the distinction between anonymous request intake and the existing authenticated CLIENT portal.
2. Resolve trusted public tenant routing, catalogue allowlist, consent/retention, Partner recipient and Client/Matter duplicate policy.
3. Prove Partner self-handle task ownership against actual API/workbench policy; decide smallest supported path.
4. Phase 1 workflow/schema/API ADR and migration design.
5. Phase 2 safe public name-only catalogue.
6. Phase 3 minimal anonymous contact request and confirmation.
7. Phase 4 Partner inbox/review/communications.
8. Phase 5 atomic Partner-self or Lawyer handoff; preserve existing Lawyer tasks.
9. Phase 6 durable notifications/outbox and operational monitoring.
10. Phase 7 security/privacy and controlled migration hardening.
11. Phase 8 full regression, accessibility, migration recovery and staged production rollout.

**Implementation gate:** This document is a design only. Do not alter Partner/Lawyer workflow or migrate production data until the named schema, self-handle, tenant, notification and privacy decisions are resolved and their phase acceptance tests are ready.
