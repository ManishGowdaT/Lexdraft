# Client Experience and Premium UI Implementation Plan

Date: 7 October 2026

## Objective

Build a Client workspace that helps a person answer five questions immediately: What is happening with my legal work? Is anything needed from me? Which document should I choose? Who is handling my work? What happens after I act?

Keep the visual identity consistent with LexDraft Partner and Lawyer pages while designing the content around Client needs. Premium quality means thoughtful prioritization, readable information, dependable feedback, and polished interactions. The existing project palette remains the source of truth.

This document supersedes earlier Client presentation plans where they conflict. The user authorized implementation on 7 October 2026. Delivery status and remaining rollout gates are recorded below.

## Evidence and root causes

Reviewed `ClientDashboardPage.tsx`, `ClientRequestsPage.tsx`, `ClientMatterPages.tsx`, `ClientWorkspacePages.tsx`, `ClientServicesPage.tsx`, `ClientFulfillmentPanel.tsx`, the Client shell/styles, and the earlier refinement plan.

1. The Overview presents counts and long lists before a consolidated view of actionable work. Its attention callout currently covers additional-information requests only.
2. Requests, shared matters, and released documents are separate destinations without enough explanation of how one becomes the next.
3. Service cards repeat the same visual pattern. Search and category narrowing would help people select a service without reading every card.
4. Dashboard counts need precise definitions. For example, the dashboard counts signing invitations with `PENDING`, whereas the signing action in the lifecycle view checks `ACTIVE` and `DIGITAL`. Status meanings must be traced before presenting actionable totals.
5. Dashboard progress currently uses the first workflow task and falls back to “Partner review.” A missing task should not imply a verified stage.
6. The Client stylesheet has accumulated broad overrides and legacy immersive styles. Shared component reuse alone does not guarantee consistent rendered typography or spacing.
7. Repeated white panels, identical icon treatments, and similar emphasis across sections create weak visual hierarchy. Adding more shadows or color without changing information structure would retain the problem.
8. Current task snapshots and notification lists do not constitute a complete historical timeline. The UI must distinguish current state from recorded events.

These findings come from code and supplied screenshots, not user research or a complete live production audit.

## Product priorities

| Client need | Proposed improvement | Data/engineering requirement |
|---|---|---|
| Know what to do now | Unified “Your next steps” list with reason, matter/document name, and one action | Existing data where status and permission are explicit; otherwise an authorized action-summary contract |
| Understand progress | Current stage, responsible team member where shared, last update, and next known step | Verified lifecycle mapping; no invented completion percentage or ETA |
| Find a service | Search by title/description, category filters, helpful selection context | Client filtering can use existing catalogue; richer guidance requires authored catalogue content |
| Track a request | Clear receipt, reference, response, and linked matter after conversion | Existing request data; add reference/detail contract only if absent |
| Review a document confidently | Version, release status, decision state, accessible preview, and clear outcome | Existing authorized release data; backend remains authoritative |
| Recover from interruption | Preserve form input on failure; clear retry and refresh state | Existing form safeguards; draft persistence requires a separate privacy decision |
| Contact the legal team | Display verified shared contact information where available | New contact capability if no authorized data exists; do not create a fake chat button |
| Know payment/delivery outcome | Quote breakdown, payment state, confirmation, and recorded delivery events | Existing provider/server records; receipts or tracking links require supported endpoints |
| Use the workspace on a phone | Shorter rows, stacked actions, usable forms and previews | Responsive UI and accessible navigation |

## Visual specification

### Overall direction

A calm legal workspace with warm neutral canvas, crisp surfaces, strong ink typography, and restrained project-blue accents. Use the Partner/Lawyer shell proportions and interaction conventions. Retain a sidebar and a compact top bar; avoid another navigation redesign.

### Concrete rules

- Page title: approximately 26–28px on desktop and 24px on mobile. Section titles: 18–20px. Record titles: 14–16px. Body: 14–16px; secondary metadata: 12–13px. Legal document typography stays independent.
- Base spacing: 4px increments; 24px desktop page padding, 16px mobile padding; 16–24px between distinct sections; 12–16px within panels.
- Panels: consistent 10–12px radius, subtle border, minimal resting shadow. Elevation should communicate interaction or overlay depth.
- One prominent primary action per context. Secondary controls use restrained outline/neutral styling; destructive actions remain distinct.
- Blue appears in selected navigation, primary actions, meaningful links, and small highlights. Status colors describe actual state and always include text.
- Build contrast through layout: a compact introductory area, a clearly prioritized next-step panel, quieter support information, and readable work lists. Avoid making every tile equally prominent.
- Hover and focus: 150–220ms transitions, subtle border/color changes, visible focus rings; no large floating/rotating effects. Respect reduced motion.
- Theme: use project tokens rather than independent hard-coded light/dark palettes. Check disabled controls, helper text, alerts, and preview containers in both themes.
- Scope presentation rules to Client components; exclude document bodies, public auth, and Partner/Lawyer pages from broad heading or control selectors.

### Proposed Overview composition

Desktop: compact welcome and context at the top; “Your next steps” prioritized below; a main column with recent requests and active matters; a supporting column with recent updates and relevant document shortcuts. Summary counts remain secondary. On mobile, next steps come first, followed by active work and updates.

Show a tailored first-use state when no work exists: explain how to request a service and how securely shared work appears. For existing users with no pending actions, show “You’re up to date” only after loading succeeds and action eligibility has been checked.

## Phase 0 — Workflow and design audit

- Inventory every Client route, state, endpoint, and sensitive action, including claim, signing, review, payment, and delivery.
- Trace request-to-matter conversion, release visibility, decision permissions, signer states, and payment eligibility from server to page.
- Document precise count definitions and actionable-state mappings. Resolve `PENDING` versus `ACTIVE` signing semantics before using either in a unified action count.
- Record the distinction between missing data, unavailable data, no permission, and no records.
- Capture representative desktop/mobile/light/dark baselines and compare them with Partner/Lawyer pages at identical dimensions.
- Produce one reviewable Overview and one Services layout with real-shaped fixtures, covering populated and empty states before broad implementation.

Deliverables: workflow matrix, visual token contract, state inventory, and two concrete layout previews. Gate: previews clearly prioritize Client tasks and mappings are supported by code evidence.

## Phase 1 — Consolidate the presentation foundation

- Create or reuse Client-safe page headers, section headers, panels, record rows, buttons, status chips, empty states, and feedback components.
- Remove superseded immersive styles after tracing their consumers; replace competing overrides with a single component-owned system.
- Standardize shell canvas, content density, mobile drawer, active navigation, breadcrumbs, theme, and focus treatment.
- Keep shared components free of implicit staff permissions or staff-only actions.

Gate: rendered styles match the contract across at least Overview, Services, and a detail page; no style leakage into public routes or document contents.

## Phase 2 — Overview and next-step experience

- Build a unified action list for additional information, authorized document review, and eligible digital signing. Include payment only when its eligibility is explicitly established by the server.
- Each action identifies the relevant record, explains what is needed, and links to the exact valid action screen. Deduplicate records and use a deterministic order; prioritize true deadlines only when provided.
- Keep summary metrics accurate and linked; describe whether each count represents all records, active work, or released versions.
- Replace long dashboard lists with a small recent subset and clear “View all” links, while retaining complete lists on their own pages.
- Show current matter stage and latest known update without fabricated progress or timing.
- Preserve loaded data during temporary refresh failures; show freshness/retry feedback and clear records when access is revoked.

Gate: a client can identify and open the next valid action from the first viewport; populated, no-action, first-use, loading, stale, and forbidden states all work.

## Phase 3 — Service discovery and submission

- Add title/description search and category filters using the existing authorized catalogue. Provide result counts, clear/reset controls, and a helpful no-match state.
- Redesign cards around document name, concise existing description, category, and one request action. Remove decorative numbering unless it has functional meaning.
- Add service guidance only from reviewed catalogue content; do not invent prices, turnaround times, prerequisites, or legal advice.
- Present the selected service, verified identity, required contact fields, and what submission does in a clear form layout.
- Keep input on failure, preserve the idempotency key for retry, prevent duplicate sends, and provide a confirmation reference and next destination.
- Keep public guest requests and authenticated requests under their existing authorization and endpoint boundaries.

Gate: users can locate a service, submit once, recover from validation/network failure, and understand the confirmation.

## Phase 4 — Requests and matters

- Add request status filtering and a consistent title/status/date/action row layout. Display Partner responses as readable messages associated with the request.
- Explain conversion with a direct shared-matter link where authorized; never imply that matching an email alone creates access.
- Make additional-information forms easy to find, keyboard accessible, and safe to cancel without losing unsent answers accidentally.
- Give matter detail a clear summary, current legal-team work, released documents, eligible next actions, and recorded updates.
- Show a historical timeline only from persisted events. Otherwise label the section “Current status” or “Updates.”
- Use clear status language and group closed/completed work separately when supported by actual status definitions.

Gate: the request-to-matter relationship is understandable and actions remain server-scoped; no UI-only access assumptions.

## Phase 5 — Documents, signing, payment, and delivery

- Add document search/filtering where existing metadata supports it; show matter, exact version, release/review status, and authorized actions.
- Improve preview usability with a clear reading area and an action panel; support responsive layout and existing PDF/HTML fallback.
- Preserve approval/change-request confirmation, rejection reason, focus trap/return, and failure feedback.
- Keep signing consent and identity/version checks; visibly distinguish signing from declining and preserve reason validation.
- Present server quote totals and provider payment state clearly. Show receipts, tracking, or download controls only when supported and authorized.
- Preserve claim-token behavior and avoid exposing tokens through logging, analytics, or decorative links.

Gate: a client understands the version and consequence before acting; failed or pending provider responses never look completed.

## Phase 6 — Account, help, and optional capabilities

- Improve profile/security hierarchy and password-reset feedback while keeping generic account-existence responses.
- Rewrite non-legal help copy around common client questions: missing work, awaiting review, signing, payments, and secure invitation connection.
- Add contextual help links where confusion occurs, using existing support/contact capabilities.
- Treat secure messaging, document uploads, persistent saved drafts, notification preferences, reminders, receipts, and support tickets as separately scoped product additions. Each requires backend contracts, authorization, retention rules, and Partner-side handling before UI exposure.

Gate: help accurately reflects available capabilities. Optional features stay out of the initial release until their full workflow exists.

## Phase 7 — Verification and rollout

- Verify code-level contracts and types before browser checks. Check style ownership and route authorization alongside presentation changes.
- Use mocked browser coverage for the workflows actually changed: service search/submission, next-action routing, information response, review, signing, claim, payment feedback, and logout.
- Visually inspect populated/empty/error states on Overview, Services, requests, matters, document detail, signing, Account, and Help at mobile/tablet/desktop widths and both themes.
- Check keyboard navigation, announcements, contrast, touch targets, zoom/reflow, dialog focus, and reduced motion.
- Compare screenshots of Partner/Lawyer and public pages for unintended changes.
- Release to staging with real provider/API configuration and authorized test accounts; verify the client-to-Partner journey before production rollout. Keep commits scoped enough to revert presentation changes safely.

Gate: visual review and behavior checks pass; remaining provider or production limitations are recorded explicitly. Passing mocks alone does not establish production readiness.

## Route coverage

| Surface | Required design and behavior review |
|---|---|
| `/client` | Next steps, accurate summaries, active matters, updates, first-use/stale states |
| `/client/services` | Search/filter, cards, form, retry, confirmation |
| `/client/requests` | Lifecycle, Partner response, information response, linked matter |
| `/client/matters` and matter detail | Ownership/progress, released documents, eligible actions, updates |
| `/client/documents` and release detail | Exact version, preview, authorized review, confirmation |
| `/client/signatures/:signerId` | Eligibility, consent, signature/decline, response feedback |
| `/client/claim/:token` | Secure connection, clear outcome, error recovery |
| Fulfillment panel | Quote, payment, delivery, failure/pending/success states |
| `/client/account` and `/client/help` | Profile/security, accurate guidance, contextual assistance |
| Public services/auth routes | Boundary and visual regression checks |

## Completion measures

- A returning client can identify the next required action immediately and reach it in one navigation step.
- Every status explains what is happening, who must act where known, and the next available step.
- Every primary action has visible progress, a clear outcome, and recoverable failure feedback.
- Every authenticated Client route follows the same visual contract; document typography stays readable and independent.
- No unsupported contact, timeline, payment, or notification capability is promised in the interface.
- All sensitive actions and records remain subject to existing server authorization and version checks.

## Delivery sequence

Start with Phase 0 and Phase 1, then deliver Overview and Services as the first reviewable increment. Continue through requests/matters and sensitive screens using that established design. Complete visual review before marking the redesign finished. Do not repeat a broad CSS-only pass and call the product experience complete.

## Implementation record — 7 October 2026

### Workflow contract audit

| Surface | Existing contract and presentation rule |
|---|---|
| Overview | `GET /client/overview` returns account-scoped requests, released versions, and lifecycle snapshots. Summary counts describe returned records, not organization totals. The API caps requests at 100 and matters at 50. |
| Information response | `NEEDS_INFORMATION` requests link into the existing response form through router state. The form locates the request in the authorized list before opening; retries and unsent-answer protection remain in place. |
| Document review | Next steps require both the lifecycle matter permission and release `canDecide`, `PENDING`, and an unexpired approval. Destination and decision API recheck authority and exact version. Viewing-only clients see “Awaiting review,” not a personal action claim. |
| Signing | `ACTIVE` signer, `DIGITAL`, `IN_PROGRESS` request, unexpired signer capability, and matching released document/version. `PENDING` means a future signer and is excluded from the actionable count. The signing API retains consent, identity, version, and server checks. |
| Payment | Existing release fulfillment actions remain the destination. No dashboard payment task is inferred from a quote or unpaid order; a safe general action-summary contract is not exposed. |
| Delivery | Existing persisted delivery events remain in matter detail. Simulation labels are retained. |
| Secure claim | Existing verified-account, capability, expiry, and organization checks are preserved. No new token handling or storage is introduced. |
| Progress | Workflow task labels and handler data come from the server. No task means “No workflow update shared yet”; there is no implied Partner review or invented timeline. |
| Transient/revoked access | Existing workspace polling retains snapshots on temporary failures and clears records for 401/403/404/410. Next steps identify stale data and destinations revalidate. |

### Delivered presentation and UX changes

- Removed the superseded immersive/top-navigation/editorial stylesheet block; retained the current sidebar and accessible skip link.
- Introduced reusable list tools and next-step presentation, scoped to Client pages and project theme tokens.
- Rebuilt Overview around next steps, secondary metrics, four recent requests, four shared matters, five deduplicated updates, and contextual help.
- Added service title/description/category search, category filtering, result counts, clear filters, and no-match feedback. Removed decorative card numbers. Public guest submission keeps its existing boundary and presentation.
- Added request search/status filtering, matter search, and document search/review-status filtering without changing endpoints or submission payloads.
- Applied the same next-step eligibility to matter detail and signing links. Expired review windows show guidance instead of actionable controls.
- Arranged Account profile/security in two columns on wide screens and expanded Help for information responses, authorized reviews/signing, and payment/delivery.
- Preserved existing preview, confirmation, consent, idempotency, payment verification, logout, and authorization flows. No schema migration or production data mutation is required.

### Rollout gates

Code compilation, lint, and local fixture visual inspection are recorded in the implementation report. Automated behavioral regression suites, representative Partner/Lawyer screenshot comparison, and staging provider/client-to-Partner checks remain rollout gates. Local fixture previews do not establish production readiness. Messaging, uploads, receipts, saved drafts, and reminders remain separately scoped capabilities.
