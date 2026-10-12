# LexDraft client interface — UI and UX implementation plan

Date: 8 October 2026. Status: Phase 1 representative compositions implemented; visual review is pending before broad rollout.

### Implementation checkpoint — Phase 1

The current working changes refine three representative authenticated client views: Overview, Services, and document review. Overview now has a restrained navy welcome panel with compact summary cards; Services uses a denser three-column catalogue on wide screens; document review separates the released preview from its decision panel. Shared page headers accept a page-specific eyebrow. Public Services retains its existing header and page scope.

Lint, application typecheck, production build, and `git diff --check` passed for this slice. Lint reports existing repository warnings; the touched representative components have no targeted lint warnings. The build retains the existing large-chunk advisory. Browser screenshot review could not be completed because the in-app browser could not connect to the local preview server. The Pinterest board remains behind a sign-in overlay, so its individual pins are not verified. Review the actual local pages before proceeding to Phase 2. Existing worktree edits from prior phases remain preserved.

### Implementation checkpoint — Phase 2

Overview now presents its authorized summary metrics before the attention list. The attention count uses a calm navy treatment instead of a danger color, since a pending action is not necessarily an error. Actions with a real expiry within 24 hours receive a visible “Due soon” label; the underlying eligibility and expiry checks are unchanged. Overview matter/request sections and their right rail have stronger hierarchy, and the attention list keeps readable row actions on small screens. The existing sidebar/header, search scope, navigation links, snapshot source, and 45-second refresh behavior remain in place.

Targeted lint, application typecheck, production build, and `git diff --check` passed. The existing large-bundle advisory remains. No test suites were run. Updated browser screenshots remain unavailable because the local preview was unreachable from the in-app browser.

## 1. Reference access and design decision

Requested board: https://in.pinterest.com/WebsiteDesignLaboratory/website-design/

The visual browser reached the Website Design Laboratory board (1,218 pins at inspection). Pinterest displayed a mandatory sign-in overlay; only two generic Pin entries were exposed. The text browser could not retrieve the board, and focused searches did not yield verifiable individual references. Therefore no specific pin is claimed as reviewed or selected. A pin URL or screenshot can refine this plan when available. Do not copy assets or layouts from an unverified reference.

Recommended direction: **a refined legal workspace**, combining the clarity of a professional dashboard with the restraint of a private banking portal. This is a design recommendation based on LexDraft's actual workflow, not a claim about a Pinterest pin.

The client should immediately understand: what needs my attention, what is happening to my matter, which document is current, and what happens after I act. Premium quality comes from readable hierarchy, coherent surfaces, polished interactions, and trustworthy status explanations.

### Selected visual approach

- Retain the sidebar and compact header used by Partner/Lawyer workspaces. Keep the family resemblance in spacing, icons, controls, and surface treatments.
- Use the existing client warm-paper, ink, and navy tokens. Introduce contrast through a restrained navy Overview summary panel, selected navigation, and purposeful section accents; avoid an entirely white collection of equally weighted cards.
- Reserve the colored summary panel for Overview. Lists remain compact, detail pages prioritize content, and signing prioritizes the document.
- Use Inter for application typography and the existing icon library. No oversized marketing headlines, decorative document stacks, generic luxury imagery, or new font dependency.
- Keep primary buttons ink, secondary buttons outlined, and navigation links navy. Never use decorative cards as the only way to navigate.
- Existing smooth transitions remain; unify durations and remove conflicting transforms only where they hurt usability.

### Why other approaches are less suitable

| Approach | Decision | Reason |
|---|---|---|
| Refined workspace with restrained contrast | Recommended | Supports frequent legal tasks and scales across lists, forms, and document review |
| Product launch / Apple-style landing page | Avoid for the portal | Oversized heroes and repeated promotional cards weaken task visibility |
| All-white minimal dashboard | Refine | Current pages have insufficient contrast and too many equally weighted regions |
| Dark luxury / gold editorial design | Avoid as the default | Adds a new brand palette and makes document-heavy workflows harder to scan |
| Bright analytics dashboard | Avoid | Decorative charts and invented metrics would misrepresent available legal data |

## 2. Root causes found in code

1. Three style layers coexist: `client-ui.css`, `client-premium.css`, and utility classes inside pages. Descendant overrides and old component styles can compete.
2. Shared client primitives exist, but many pages still use common `PageHeader`, the exported `card` class string, and individually styled buttons and inputs.
3. Older Services cards retain catalogue/marketing proportions, while Overview has newer compact workspace proportions.
4. Task snapshots can visually resemble historical timelines. Distinguish recorded events from current task status.
5. Date formatting, status labels, button hierarchy, and empty states are inconsistent across pages.
6. Some small stage labels are around 9–10px. These need readable sizing, including on narrow screens.
7. Account currently says “Verified email” as a static label. Verification indicators should be supported by account data, not inferred.
8. Overview lists are bounded snapshots. Counts/search must describe their scope rather than promise all organization data or unread notifications.

Do not add another blanket CSS override file. Consolidate client styles into tokens, shell rules, primitive rules, and page-specific sections while preserving staff styles.

## 3. Scope and behavior contract

Primary scope: every routed `/client` page and its dialogs, forms, loading/error states, dark theme, hover/focus/disabled states, and mobile presentation.

Adjacent client entry points: `/services`, `/client/register`, `/client/verify-email`. Unified `/login`, password reset, and invitations are shared with staff; keep their authentication behavior and coordinate any visual changes as a separate shared-entry slice.

Preserve:

- Server authorization, organization/account scope, grants, release/version checks, and role-based redirects.
- One shared login and the existing logout implementation; no role selector or account-switching shortcuts.
- Existing API contracts, idempotency keys, validation, error handling, and mutation payloads.
- The 45-second `useWorkspace` polling, visibility/focus/online refresh, cancellation, and stale-data behavior.
- Existing review expiry, signing eligibility, explicit signature consent, decline reasons, and confirmation dialogs.
- TEST payment and simulated delivery notices. Never make these look like live production services.
- Private drafts remain inaccessible. UI changes do not grant permissions.

This plan replaces the visual roadmap for future client work. Preserve useful completed Phase 1 components; avoid redoing the application from scratch. Database migration and provider isolation are separate tasks.

## 4. Design system specification

| Element | Specification |
|---|---|
| Canvas / surface | Existing warm canvas `#fafaf9`, white surfaces; dark equivalents from client tokens |
| Text / accent | Existing ink `#0c0a09`, navy `#1e3a5f`; retain accessible existing semantic colors |
| Overview contrast | One navy summary surface with checked light text; no gradients needed |
| Sidebar / header | Approximately 232–240px sidebar; 64px header; mobile drawer |
| Content | Fluid workspace grid; 24–32px desktop gutters, 16px mobile; constrain prose rather than wasting wide screens |
| Typography | Page title 28–32px desktop, 24px mobile; section 18–20px; body 14–15px; metadata at least 12px |
| Cards / controls | 12px card radius, 8px controls; one subtle elevation for raised overlays; separators for rows |
| Buttons | 40–44px height; ink primary, outlined secondary, quiet tertiary; destructive treatment only for destructive actions |
| Inputs | Persistent labels, optional/required labels, helper text, field error, autofill support; placeholders only illustrate input |
| Status | Label + icon/dot + semantic tint; never color alone; unknown statuses retain truthful neutral labels |
| Motion | 150–200ms controls, 200–240ms overlays; reduced-motion support; no layout shifts or scroll hijacking |
| Mobile | Single column, readable cards/rows, full-screen forms where useful; document viewer may scroll within its own region |

### Reusable components

Reuse and extend `ClientPrimitives.tsx`, `ClientListTools`, `ClientNextSteps`, `ClientStageTracker`, and `clientFormatting`. Add only needed primitives: breadcrumbs, section heading, status banner, labeled select/textarea, dialog/drawer, document metadata row, skeleton, task row, and form feedback.

Every interactive control receives: default, hover, keyboard focus, active/selected, disabled, loading, success/error where applicable, and light/dark variants. Links and buttons keep correct semantics. Do not place interactive controls inside a linked card.

## 5. Page-by-page plan

### A. Shell — all `/client/*`

- Left rail: Overview, Services, My requests, Matters, Documents; Account and Help grouped below. Active item gets clear ink/navy treatment with a subtle surface fill.
- Header: breadcrumb/context, existing scoped search, recorded updates, theme toggle, account menu. Search explicitly describes available snapshot scope; bell does not imply unread tracking.
- Account menu: identity, Account, Help, Sign out. Preserve focus trap, Escape, focus return, drawer behavior, and logout session handling.
- Remove repeated decorative eyebrow text; use stable page headers and clear section titles.
- Mobile drawer closes on navigation; touch targets remain reachable. Do not introduce a competing bottom navigation.

### B. Overview — `/client`

- Compact split summary: welcome and highest-priority eligible action on a restrained navy surface; a quiet freshness indicator and refresh action.
- Four compact metrics: active matters, awaiting your action, released documents, open requests. Define each from current authorized data; retain scope captions for bounded lists.
- Immediately below: “Needs your attention”, with real deadlines and explicit actions. Zero-action state becomes a compact reassuring row.
- Main column: active matters with current stage, last update, assigned team where provided, and next action. Secondary column: recorded updates, legal team, and contextual Help.
- Recent requests follow matters; link to full request list. Avoid duplicate navigation tiles and large promotional imagery.
- Loading skeleton reflects the real layout. Background refresh keeps content visible; stale data gets a persistent notice and retry.

### C. Services — `/client/services` and `/services`

- Title “Legal services”; brief instruction; existing query/category tools grouped in one toolbar.
- Compact service cards with category, full service name, description, and one “Request service” action. Two or three columns according to width; consistent minimum content spacing rather than oversized fixed heights.
- Intake drawer/dialog: selected service summary, existing contact fields, persistent labels, privacy explanation, cancel, submit. Preserve authenticated versus public request payloads.
- Reuse known account details only when supported; do not repeatedly ask for information already supplied or invent additional required fields.
- Submission keeps the existing idempotency key across retries. Confirmation shows returned request reference if available and the existing “View my request” link for signed-in clients.
- Empty catalog, filtered no-results, fetch failure, and submit failure are distinct. Avoid suggesting unavailable prices, deadlines, or instant approvals.

### D. My requests — `/client/requests`

- Compact desktop rows: service, submitted date when available, status, partner response preview, next action. Mobile stacks these fields into readable rows.
- Search/status filters remain; clear filters and result count describe loaded records.
- Expand inline or use a detail drawer for full partner response and existing request metadata. No new request-detail route is assumed.
- “Provide information” opens the existing answer form with persistent labels, field errors, preserved answers after failure, and sending state.
- Accepted requests link to their actual converted matter. Do not show a progress button without an associated matter.
- Preserve submitted-request highlighting from router state, polling, and all request states.

### E. Matters list — `/client/matters`

- Search/status toolbar; compact list or restrained two-column cards with title, actual status, timestamps, and available assigned team.
- One “Open matter” action; show an eligible attention indicator only when supporting data exists.
- Avoid implying that every list record has detailed lifecycle information before fetching it.
- Empty state explains sharing and links to available Services/Help; no fake sample matters.

### F. Matter detail — `/client/matters/:matterId`

- Breadcrumb, matter title, actual status, freshness, refresh.
- First region: eligible next action and current stage guide. Do not infer completed historical stages.
- Desktop main column: task snapshot, released documents/signing, recorded updates. Side column: authorized team details and payment/fulfillment summary. Stack on mobile.
- Task snapshot shows handler, current status, update/due dates. Recorded notifications and delivery events form separate event lists.
- Preserve lifecycle disclosures and mock labels. Show unavailable information as “Not shared”, not fabricated placeholders.
- `ClientMatterDetailPage` exists in code but is not the current routed detail component; update the routed `ClientCasePage` first. Resolve unused duplicate presentation during cleanup without adding a competing route.

### G. Documents list — `/client/documents`

- Toolbar with existing text/status filters. Rows show title, related matter, exact released version, review status, expiry when applicable, and open action.
- Icons are consistent and restrained; status has clear text. Sort only using fields available from the API.
- Differentiate no shared documents from no filter matches. Explain release-based visibility clearly.
- Download controls appear only when authorized; preserve release-specific download endpoints.

### H. Document detail/review — `/client/documents/:releaseId`

- Document title/version and matter breadcrumb above the viewer.
- Desktop: large PDF/content viewer with a compact review panel; mobile: stacked viewer and action panel, with safe sticky actions only if they do not obscure content.
- Show exact released-version metadata, review deadline/status, and permission-specific actions. Give a specific explanation when expired or view-only.
- Approval confirmation remains explicit. “Request changes” retains a required reason and preserves it if submission fails.
- PDF loading/failure/retry are separate from metadata loading. Revoke object URLs on replacement/unmount as currently required.
- Signing and fulfillment remain contextual to the released document; unrelated actions do not dominate review.

### I. Signing — `/client/signatures/:signerId`

- Focused document-first layout with exact version and signing state.
- Signature canvas offers existing draw/clear behavior, readable consent, and distinct Sign/Decline controls. Preserve payload, mode eligibility, and expiry checks.
- Disabled signing controls explain missing signature/consent rather than silently failing.
- Decline reason stays required where currently validated. Busy state prevents duplicate submissions.
- Completed, declined, expired, unavailable, and network-error states each explain the available next step. No UI event alone establishes successful signing.

### J. Payments and fulfillment — embedded panel and matter records

- Present existing flow as delivery/pickup choice, recipient details, server quote, TEST checkout, server-confirmed result.
- Conditional address requirement remains; selected delivery option is clearly described. Do not invent delivery guarantees.
- Display currency and server amount consistently; invalidate an old quote when recipient/option inputs change as the existing code does.
- Keep TEST/simulated notices visible above choices and beside checkout. Do not rename the provider flow as a live service.
- Distinguish checkout dismissed, provider failed, verification failed, payment pending, and server-confirmed payment.
- Pickup address/events appear only from returned records. No “delivered” success based solely on mock state.
- This is not a new standalone payments route; retain the current document panel and matter summaries.

### K. Claim invitation — `/client/claim/:token`

- Focused card with explanation, busy state, confirmed outcome, invalid/expired handling, and the existing destination after success.
- Never display token values. Preserve account binding and existing claim endpoint.

### L. Account — `/client/account`

- Compact profile summary and separate security card; use real account identity and verification state.
- Name/email remain read-only unless a supported edit endpoint is deliberately added later.
- Password reset uses existing endpoint, generic response, busy/error/success feedback, and existing session behavior.
- Do not add unsupported MFA/session-management/preferences switches.

### M. Help — `/client/help`

- Searchable local FAQ/accessible accordions grouped by requests, documents, signing, payments, and account access.
- Contextual links to actual pages; sharing/privacy explanation remains accessible.
- Show contact information only if genuinely available from the application. No fake live chat, support SLA, or ticket button.

### N. Registration, verification, and shared entry pages

- Client registration: compact form, clear labels, password guidance, existing field validation, busy state, and links to unified sign-in.
- Email verification: dedicated checking/verified/invalid/resend states; generic server responses and rate limits preserved.
- Public Services adopts the same catalogue components with public submission behavior intact.
- Unified login/reset/invitation pages: consistent fields and feedback can be planned together, but no client-only restyle of shared controls without checking Partner/Lawyer use. Keep role resolution, returnTo, logout redirects, and token handling.
- Landing “Enter workspace” continues directly to `/login`; do not reintroduce an intermediary role-selection modal.

## 6. Information and interaction inventory

Before each implementation slice, list every existing displayed field and action in its source file. Map it to the new location so nothing silently disappears.

Required inventory includes titles, descriptions, categories, IDs where already exposed, dates, deadlines, versions, task handlers/status, partner responses, request answers, released content, consent, reasons, quotes, payment orders, delivery events, mock notices, identity, sharing disclosures, retry controls, and navigation.

State matrix for every page: initial loading, background refresh, populated, empty, filtered empty, recoverable error, stale data, access/session loss, narrow viewport, dark theme, and long content. Mutation screens additionally cover busy, validation failure, server rejection, expired eligibility, success, and repeated click protection.

## 7. Phase-wise implementation

| Phase | Work | Deliverable / exit gate |
|---|---|---|
| 0 — Baseline and design lock | Inventory fields/actions, screenshot existing pages, audit CSS dependencies, confirm reference availability, map backend data | Page/state coverage sheet and visual direction; no functional changes |
| 1 — System and representative screens | Consolidate tokens/primitives; refine shell; build Overview, Services, and document-review visual proposals | Desktop/mobile light/dark previews proving contrast and hierarchy across three different page types |
| 2 — Overview and navigation | Implement selected Overview composition and consistent shell controls | Task prioritization, truthful metrics, working navigation/search scope, stable polling |
| 3 — Services and requests | Catalogue, intake, success states, request rows, answer drawer | Existing submission/retry/partner-response/converted-matter behavior preserved |
| 4 — Matters and documents | Lists, lifecycle detail, viewer, review dialog | Exact released-version access, readable progress, decisions and expiry states preserved |
| 5 — Signing and fulfillment | Signature screen, quote forms, payment feedback, delivery records | Explicit consent, permission checks, server confirmation, TEST notices preserved |
| 6 — Account, Help, and client entry | Profile/security, FAQ, claim, registration/verification; coordinate shared entry styling | Unified login/logout behavior preserved; no unsupported settings |
| 7 — Completion and release checks | Full route/state/control review, responsive/accessibility checks, regression review | Evidence for all in-scope pages; no staff styling regressions; release only after acceptance |

### Implementation checkpoint — Phase 3

- Refined the signed-in Services catalogue search/filter controls and service cards, keeping the public Services route outside these client-only catalogue styles.
- Styled the authenticated service request intake and confirmation states, including clearer review expectations without adding pricing or turnaround claims.
- Refined My Requests search/filter controls, request rows, status chips, partner messages, converted-matter links, and the response form for desktop and narrow layouts.
- Preserved existing service selection, public/authenticated submission paths, idempotency behavior, request-answer PATCH flow, polling/retry behavior, status copy, and navigation.
- Verification: focused Oxlint, `tsc -p tsconfig.app.json --noEmit`, `npm run build`, and `git diff --check` passed. The production build retains the existing large-bundle advisory (main JS bundle about 2.57 MB). Automated tests were not run.

### Implementation checkpoint — Phase 4

- Updated Matters, Documents, and Matter detail pages to use the client workspace page header and consistent scoped list/card styling.
- Refined the released document preview and review panel, including the authorized PDF action, secure release indicator, decision controls, expiry guidance, and confirmation dialog presentation.
- Matter detail now derives review status using the same expiry-aware logic as the document listing, so an expired pending approval is not presented as awaiting review.
- Preserved the existing account-scoped APIs, released-version-only access, PDF authorization endpoint, approval permission check, expiry handling, decision payloads, and fulfillment panel.
- Verification: focused Oxlint, `tsc -p tsconfig.app.json --noEmit`, `npm run build`, and `git diff --check` passed. The build retains the existing large-bundle advisory (main JS bundle about 2.57 MB). Automated tests were not run.

### Implementation checkpoint — Phase 5

- Restyled the secure signing invitation, document content, signature capture area, consent, decline reason, and response feedback to match the client workspace.
- Refined payment and fulfillment inputs, the TEST-only notice, server quote, and feedback states; TEST provider and simulated delivery limitations remain explicit.
- Refined matter lifecycle sections that display recorded workflow, released documents, payment records, delivery events, and updates.
- Preserved signer consent and signature payloads, decline reason validation, account-scoped APIs, server quote and payment verification, mock delivery labeling, permission-based visibility, and provider failure/dismissal outcomes.
- Verification: focused Oxlint, `tsc -p tsconfig.app.json --noEmit`, `npm run build`, and `git diff --check` passed. Oxlint reports the existing Fast Refresh warning for the shared `card` export in `ClientWorkspacePages.tsx`; the build retains the large-bundle advisory (main JS bundle about 2.57 MB). Automated tests were not run.

### Implementation checkpoint — Phase 6

- Refined account identity and password reset presentation without adding unsupported editable profile or security settings.
- Added searchable accessible Help accordions with contextual links to existing client routes and preserved the privacy/sharing explanation.
- Refined secure claim presentation while keeping invitation token validation and the claim endpoint unchanged.
- Applied a consistent entry-page treatment to the unified sign-in, Client registration, email verification, and password reset pages; retained role resolution, safe return destinations, generic verification/resend responses, token cleanup, and existing logout behavior.
- Verification: focused Oxlint, `tsc -p tsconfig.app.json --noEmit`, `npm run build`, and `git diff --check` passed. Oxlint reports the existing Fast Refresh warning for the shared `card` export in `ClientWorkspacePages.tsx`; the build retains the large-bundle advisory (main JS bundle about 2.57 MB). Automated tests were not run.

### Implementation checkpoint — Phase 7

- Reviewed the client route inventory, shell navigation controls, page actions, client-owned style scoping, responsive breakpoints, visible focus rules, and reduced-motion rules.
- Fixed email verification under React StrictMode: the fragment token is captured before it is removed from the URL, verification is submitted once, and the router's existing history state is preserved while the fragment is cleared.
- Checked application type safety, lint, production build, and patch whitespace. Automated tests were not run. Attempted a local browser preview, but the in-app browser could not connect to the local Vite server; visual viewport screenshots therefore remain unverified in this environment.
- Release checks: full Oxlint, focused client-file Oxlint, `tsc -p tsconfig.app.json --noEmit`, `npm run build`, and `git diff --check` passed. Full lint reports existing repository warnings; the focused client-file lint reports only the existing Fast Refresh warning for the shared `card` export. The build retains the large-bundle advisory (main JS bundle about 2.57 MB). Automated tests were not run.

### Senior UX audit follow-up

- Corrected the dashboard request metric so its open count is clearly distinct from the total account-linked request count.
- Aligned matter stage indicators with the client's available review/signing actions and displayed the legal team's current task separately to avoid conflicting labels.
- Removed the bell's total-record badge because the application does not track unread state.
- Added visible and screen-reader required markers to required recipient name and phone fields in fulfillment; unknown status strings are now title-cased for readable fallback labels.
- Verification: focused Oxlint, `tsc -p tsconfig.app.json --noEmit`, `npm run build`, and `git diff --check` passed. The existing large-bundle advisory remains (main JS bundle about 2.57 MB). Automated tests were not run.

The prior Phase 1 implementation is a starting point, not automatic approval of this new direction. Produce the three representative screen previews before broad styling rollout. Implement reversible slices, with a review checkpoint after each phase.

## 8. Files and architecture

- Shell/system: `src/components/client/ClientLayout.tsx`, `ClientHeaderTools.tsx`, `ClientPrimitives.tsx`, `client-premium.css`, `client-ui.css`.
- Shared UX: `ClientListTools.tsx`, `ClientNextSteps.tsx`, `ClientStageTracker.tsx`, `clientFormatting.ts`, `clientActionEligibility.ts`.
- Overview: `ClientDashboardPage.tsx`, `ClientOverviewExperience.tsx`.
- Catalogue/requests: `ClientServicesPage.tsx`, `ClientRequestsPage.tsx`, `ClientRequestStatus.tsx`.
- Matters/documents: `ClientMatterPages.tsx`, `ClientWorkspacePages.tsx`.
- Signing/fulfillment: `ClientWorkspacePages.tsx`, `ClientFulfillmentPanel.tsx`.
- Account/help/entry: `ClientAccountPage.tsx`, `ClientHelpPage.tsx`, `ClientRegistrationPage.tsx`, `ClientEmailVerificationPage.tsx`, `client-auth.css`.
- Shared login/reset/invitation components are a coordinated slice; preserve `src/App.tsx` guards and `routing` helpers.

No backend schema, production database, API contract, or staff component change is required for the core visual redesign. New communication features, unread tracking, full server search, editable identity, and reliable event history require separate backend design and authorization; do not simulate them.

## 9. Acceptance and safe delivery

- Verify the existing text/actions inventory against every redesigned route.
- Check 360, 390, 768, 1024, and 1440px in light/dark mode; no horizontal page overflow or clipped labels. Check 200% zoom and long names/titles.
- Keyboard navigation, visible focus, dialog focus return, accessible form errors, non-color status, sufficient contrast, reduced motion, readable metadata, and touch targets.
- Verify current account-to-request-to-partner-to-matter-to-release flow on development fixtures; verify unauthorized and expired actions are still rejected by the backend.
- When implementation verification is authorized, run lint, application typecheck (`tsc -p tsconfig.app.json --noEmit`), build, and focused existing regression checks. Do not claim visual previews establish production provider behavior.
- Use the new development database. Isolate S3/email/payment settings before tests that write files, send mail, or contact providers; do not test mutations against production.
- Preserve existing dirty work. Do not reset unrelated changes or rewrite shared global tokens to fix a client page.
- Record screenshots and behavior evidence per phase. Roll back a slice by reverting its scoped code changes; no database rollback should be needed.

## 10. Success criteria

The client can identify the next available action without scanning the entire page; Services, Requests, Matters, and Documents share one visual language; legal content remains readable; statuses and deadlines are truthful; all existing workflows remain available; and Partner/Lawyer pages retain their established presentation.

Optional later product enhancements: complete organization-approved contact data, server-side search/pagination, explicit unread tracking, and richer recorded activity. These are separate features, not decoration for this redesign.
