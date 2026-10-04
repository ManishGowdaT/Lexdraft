# LexDraft Client Interface — Premium UI Implementation Plan

## Objective

Redesign the complete client-facing experience, especially the authenticated workspace, into a polished, calm legal-service portal. The user's October 4, 2026 revision uses Apple's iPhone page and supplied screenshots as the current reference: compact top navigation, broad sections, large typography, expandable navigation, browsable feature cards, and smooth scroll reveals. Preserve LexDraft's own palette and brand identity. The earlier Hyer/sidebar phases remain implementation history; the current navigation and layout update is documented in `CLIENT_INTERFACE_APPLE_REFERENCE_UPDATE.md`.

This plan covers all client routes, shared navigation, every current action and input, responsive behavior, and the information currently surfaced by the client interface. It is a plan, not an implementation spec that changes product behavior.

## Design direction and constraints

- **Brand colors:** Keep the LexDraft/Seline palette in `src/index.css` as the source of truth: warm stone canvas `#fafaf9`, white surfaces `#ffffff`, ink `#0c0a09`, warm gray `#78716c`, stone border `#e8e6e5`, and cyan signal `#2d8fd4` for primary actions. Use the existing dark-theme mappings where supported. Do not import Hyer's `#000d10`, `#bc7155`, or other reference colors.
- **Reference translation:** Borrow editorial scale, confident typography, strong whitespace, simple composition, thin dividers, restrained accent use, and clear full-width section rhythm. Adapt those to a usable legal workspace: keep operational content readable and compact enough to scan; do not apply 60–187px marketing hero sizes to dense workspace pages.
- **Typography:** Use the existing Inter-based stack and scale in `src/index.css`. Use large, tightly tracked page titles; clear section headings; comfortable body leading; readable labels and metadata. Avoid introducing a downloaded font dependency.
- **Shapes and elevation:** Keep the existing LexDraft button, input, and card radius tokens. Use clean surfaces and hairline borders, with restrained elevation only where it clarifies overlays or hierarchy. Do not blindly apply Hyer's square cards/pill-everything rule to controls that need familiar affordances.
- **Navigation:** Use a persistent top navigation on desktop, replacing the earlier sidebar per the user's current request. On mobile, use a compact header and keyboard-accessible full-screen navigation, with all destinations available without horizontal scrolling.
- **Accessibility and trust:** Preserve route authorization, secure-sharing explanations, disclosure copy, document-release rules, payment/test-mode notices, and signing consent. Maintain semantic labels, keyboard focus, visible validation, live status/error announcements, and adequate contrast. Visual changes must not imply permissions or capabilities that do not exist.

## Current route and content inventory

### Entry, registration, and account recovery

| Route | Current page and information | Current controls / states |
|---|---|---|
| `/client/login` | Client sign-in entry; routes authenticated clients into their workspace | Login form, submit/loading/error states, links to registration/password recovery as currently provided by shared login |
| `/client/register` | Client account creation and post-submit email notice; explains authorized access and verification | Name/email/password fields, 15-character password guidance, create-account submit, busy/error states, sign-in link |
| `/client/verify-email` | Email verification success/invalid/pending result | Client sign-in link; resend verification action/input where offered; status/error states |
| `/reset-password` (client return path) | Password reset flow shared with other roles | Password fields, submit/busy/error/success state and return to client sign-in; preserve route behavior |
| `/client/claim/:token` | Connect an accepted public request to the signed-in verified account | Connect request action, invalid/expired/busy/error states; explain secure invitation and account linkage |

### Authenticated client workspace (`ClientLayout`)

| Route | Current information | Current actions / states |
|---|---|---|
| `/client` | Welcome; request summary; cases and next actions; case progress/handler; released-version and pending-signature counts; quotes/orders; delivery; latest 20 notifications and refresh timestamp | Refresh updates; open service catalogue, request, case, and notification-linked matter; loading/error; empty requests/cases; 45-second visible-page refresh explanation |
| `/client/services` | Public service catalogue when unauthenticated; authenticated catalogue within portal; service descriptions and dynamic request fields; signed-in name/email or public contact details; success confirmation | Select service; dynamic text/email/number/date/select/multiselect/boolean fields; contact-name/email/phone fields for public submission; submit; view request; loading/error/empty/success and retry states. Preserve public `/services` behavior and redirect signed-in clients to portal route. |
| `/client/requests` | Submitted requests, service title, submission date, status, partner response, linked matter when accepted/converted; secure-link explanation for requests submitted while signed out | Open linked case; provide requested information; dynamic required fields; send response/cancel; browse services/help; loading/error/retry/empty/success states; automatic refresh explanation |
| `/client/matters` | Securely shared matters, matter code/title/client display name, count of released documents and pending decisions | Open matter; loading/error/retry/empty states |
| `/client/matters/:matterId` | Matter identity and released document versions with approval status | Return to all matters; open document; refresh/error/empty states |
| `/client/matters/:matterId` lifecycle case view | Current workflow tasks, handler/role, updated/due dates; released documents and versions; signature invitation state; payment quote/order; fulfillment/delivery options and events; case notifications; privacy explanation that drafts are not visible | Open/review released document; open active digital-signature flow; refresh; loading/error; empty states for each information group |
| `/client/documents` | Only document versions released to the account; document and matter titles, version, approval/review status | Open release; loading/error/retry/empty states |
| `/client/documents/:releaseId` | Released PDF/document, version and matter context, approval status and expiry/authorization context, review or decision flow, change-request reason, fulfillment/payment panel if permitted | Back/navigation; PDF viewing; approve/reject or request changes; reason field; confirm/cancel decision; retry; arrange delivery/pickup; delivery option, recipient name/phone/address; quote; Razorpay TEST checkout; payment verification/status; preserve clear simulated/test disclosure and permission checks |
| `/client/signatures/:signerId` | Document title/version, signer identity, document content, electronic-signature consent and signing state | Signature canvas; consent checkbox; sign this version; decline reason; decline signing; loading/error/status; disabled/busy states; preserve consent text and signing authority |
| `/client/account` | Profile name, verified email, account type; note that name/email changes require legal-team help and email verification; password-security explanation | Send password reset link; sending/success/error states |
| `/client/help` | Guidance for missing matters/documents, sign-in detail changes, and contact routes; clarify that messaging/tickets are not available | Link to account settings; navigation to relevant portal sections |
| `/client/*` | Unknown route fallback | Redirect to client overview; preserve safe route handling |

`/services` and the unauthenticated registration/verification experiences are included because the same service and onboarding flow connects directly to client use. Shared components may also be used by staff; scope styling so staff views do not change unintentionally.

## Shared component and interaction inventory

- **Client shell:** Brand mark, workspace label, user identity, sign-out, persistent sidebar, active-route state, content container, page title/intro pattern, responsive navigation, focus handling, route transition behavior.
- **Buttons and links:** Primary submit/continue/pay/sign actions; secondary refresh/retry/cancel/back actions; destructive/decline/reject actions; inline text links; loading labels; disabled states; hover/pressed/focus-visible states; icon-only accessible names.
- **Form controls:** Text, email, password, phone, number, date, textarea, select, multiselect, checkbox/boolean, dynamic required-field indicator, validation/error/help text, placeholders, autofill labels, disabled/submitting states. Placeholder copy must supplement labels, not replace them.
- **Status system:** Request, review, approval, signing, payment, and delivery labels; distinguish status with text and icon/shape as well as color. Preserve informative state copy and timestamps.
- **Content surfaces:** Dashboard summary groups, matter/request/document rows, timeline/task entries, notifications, empty states, alerts, loading indicators/skeletons, error/retry panels, modal/confirmation dialog, PDF/content viewer, signature canvas, checkout/quote summary.
- **Responsive behavior:** Desktop persistent sidebar; medium-width sidebar with comfortable content; small-screen drawer or compact navigation; forms stack cleanly; tables/long metadata reflow; document actions remain reachable; no clipped actions or horizontal page overflow.

## Phased implementation

### Phase 0 — Baseline and design-system mapping

1. Inventory all client routes, shared components, current route guards, API-backed fields, and current responsive breakpoints; confirm each item in the route inventory above against source.
2. Map existing color, typography, spacing, radius, focus, border, and semantic-status tokens from `src/index.css` and `src/App.css` to the client surface. Record direct utility-class colors currently used by client files so they can be replaced consistently.
3. Define client-specific token aliases only when needed, pointing to existing LexDraft tokens. Do not duplicate or redefine the global palette.
4. Establish page patterns: shell/sidebar; title/intro; content section; information card/list; empty/loading/error; status badge; primary/secondary/destructive button; labelled form field; confirmation dialog.
5. Capture current route/content/permission behavior as the acceptance checklist before styling.

**Deliverable:** Approved design mapping and route-by-route checklist; no behavior changes.

### Phase 1 — Authenticated shell and navigation

1. Redesign `ClientLayout` as the persistent workspace frame: clear LexDraft identity, client-workspace descriptor, user menu/identity, and sign-out action.
2. Build the requested desktop sidebar with grouped, clearly named destinations: Overview, Services, My requests, Matters, Documents, Account, Help. Include icons with text, active route marker, hover/focus states, and sensible grouping without hiding pages behind menus.
3. Design mobile navigation and focus/escape behavior; keep all destinations reachable and mark the current page accessibly.
4. Apply brand canvas/surface/border/type tokens, content max-width, responsive spacing, sticky behavior if retained, and page-level backgrounds.
5. Ensure shared styling remains scoped to client routes/components and does not unintentionally restyle lawyer/partner workspace.

**Acceptance:** Every authenticated page has a consistent shell; each navigation item opens the correct route; sidebar remains visible on desktop; compact screens retain all navigation and sign-out.

### Phase 2 — Reusable visual system and interaction states

1. Implement shared client primitives/styles for page headings, section headers, surfaces, action buttons, icon buttons, fields, select/textarea, status labels, inline notices, loading, empty, and error/retry states.
2. Restyle every client button and link: primary actions use the project CTA cyan; neutral actions use outlined or quiet ink treatments; decline/reject uses semantic danger treatment; preserve wording and action meaning.
3. Standardize field labels, required markers, helper text, validation, focus rings, placeholders, autofill, and disabled/busy states across static and dynamic forms.
4. Make success, informational, warning, and error messaging visually distinct while preserving exact explanatory/security/payment copy and accessible announcements.
5. Add responsive rules for long names, email addresses, dates, matter codes, monetary totals, and multi-option fields.

**Acceptance:** No client-facing control falls back to inconsistent slate/sky utility styling; all interactive states are visible and keyboard-accessible; labels remain present when fields contain placeholder text.

### Phase 3 — Overview and service requests

1. Redesign `/client` into a premium overview: welcome/title, concise next-action emphasis, request summary, active cases, recent updates, and a restrained service-discovery CTA.
2. Present case summaries with progress/handler, released-document count, pending signatures, quote/order state, delivery state, and direct case action without losing any current information.
3. Present requests with clear status, date, partner response, linked-case action, and requested-information action.
4. Redesign `/client/services` catalogue and request-submission flow, including authenticated and public variants, dynamic fields, contact details, confirmation, and request follow-up link.
5. Provide polished loading, failure/retry, empty, and submitted states. Keep auto-refresh timing and disclosures accurate.

**Acceptance:** Dashboard and request workflows expose every existing fact and action, with clear next steps and no access to unlinked public requests.

### Phase 4 — Matters, documents, review, and signature

1. Redesign matter list and matter detail hierarchy, keeping matter code, title, shared-document count, pending decision count, release/version, and review state.
2. Redesign released document listing and detail view, including document preview, version/context, approval status/expiry, approve/reject or change request, reason entry, confirmation, and permission-based action visibility.
3. Restyle signing flow: document title/version/signer context, readable document body, signature canvas framing, explicit consent, sign and decline actions, decline reason, and recorded-response state.
4. Preserve PDF viewing behavior and ensure document actions stay usable on mobile and alongside long documents.
5. Keep private drafts and unauthorized content hidden; no new approval or signing capabilities are implied by design.

**Acceptance:** Every released-version/review/signature fact and control remains present, status is unambiguous, and signed/declined/review actions retain their current authorization and confirmation behavior.

### Phase 5 — Fulfillment, payment, account, and help

1. Redesign quote and fulfillment panel: delivery choices, recipient fields, server-generated total, checkout action, pickup state, and delivery event/status presentation.
2. Make TEST checkout and simulated-delivery notices prominent at decision points; distinguish quote prepared, checkout opened/closed, payment failed, and server-verified outcomes.
3. Redesign account profile and password-security area, including name/email/account type, correction guidance, password-reset action, and success/error states.
4. Redesign help page with clear support topics and linked account action; keep contact limitations accurate.
5. Ensure the client only sees payment/fulfillment controls when the existing permission/data says they are available.

**Acceptance:** Financial and delivery information is understandable before action; test/simulation disclosures are never hidden; account and help pages retain all guidance and states.

### Phase 6 — Registration, verification, and edge states

1. Bring client login, registration, email verification, reset-password return flow, and secure request-claim page into the same brand system while retaining their distinct public/onboarding layout.
2. Restyle account creation, password guidance, verification messages, resend controls, sign-in links, and claim-request confirmation/error/invalid states.
3. Ensure validation copy, security explanations, token-expiry outcomes, return destinations, loading states, and safe fallback navigation remain understandable.
4. Audit all client pages for empty, loading, API failure, retry, stale data, no permission, expired link, submit-in-progress, success, and disabled control states.

**Acceptance:** Onboarding and recovery feel continuous with the portal and preserve route security and account verification behavior.

### Phase 7 — Responsive, accessibility, and consistency review

1. Review representative pages at mobile, tablet, and desktop widths, including dense case details, service forms, long document titles, and signature/PDF flows.
2. Review keyboard-only use, focus order/visibility, navigation drawer behavior, labels, headings, landmarks, live regions, contrast, status meaning, and reduced-motion handling.
3. Check every client route and every item in the button/field/status inventory against the route acceptance checklist.
4. Verify dark mode only where the app currently supports it; avoid partial client-only dark styling that conflicts with global theme behavior.
5. Confirm non-client workspaces are unaffected by client-specific CSS/component changes.

**Acceptance:** All pages and control states are accounted for, no information is dropped, no mobile action is unreachable, and the palette matches existing LexDraft tokens.

## Global acceptance criteria

- The complete client experience has a coherent premium visual language derived from the current Apple reference's spacious composition and typography, while retaining LexDraft's own warm-paper/cyan palette.
- A persistent top navigation is present on desktop, and all seven authenticated destinations remain directly discoverable.
- Every route, piece of information, button, link, field, placeholder/helper, notice, confirmation, status, and empty/error/loading state in the inventory is represented.
- Existing APIs, route guards, permission decisions, content visibility, submission semantics, polling cadence, signing consent, payment behavior, and legal/security disclosures are preserved.
- Responsive design supports desktop, tablet, and mobile without clipped controls or lost navigation.
- Accessibility remains intact or improves: semantic structure, keyboard operation, focus indication, labelled controls, announcements, and readable contrast.
- Client-specific implementation does not unintentionally change partner/lawyer UI.

## Source files to review during implementation

- `src/components/client/ClientLayout.tsx`
- `src/pages/client/ClientDashboardPage.tsx`
- `src/pages/client/ClientServicesPage.tsx`
- `src/pages/client/ClientRequestsPage.tsx`
- `src/pages/client/ClientMatterPages.tsx`
- `src/pages/client/ClientWorkspacePages.tsx`
- `src/pages/client/ClientFulfillmentPanel.tsx`
- `src/pages/client/ClientAccountPage.tsx`
- `src/pages/client/ClientHelpPage.tsx`
- `src/pages/ClientRegistrationPage.tsx`
- `src/pages/ClientEmailVerificationPage.tsx`
- `src/pages/ResetPasswordPage.tsx`
- `src/components/auth/LoginPage.tsx` (shared login; scope any client treatment)
- `src/index.css`, `src/App.css`, and `src/App.tsx` (tokens, shared styles, route coverage)

## Out of scope

- Changing brand colors to Hyer's palette or copying its jet imagery, logo, aviation copy, or exact component geometry.
- Changing client permissions, document visibility, backend/API contracts, payment providers/modes, legal workflows, or authentication rules.
- Reworking partner/lawyer workspaces except where a shared stylesheet requires a scoped compatibility adjustment.
