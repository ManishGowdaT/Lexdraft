# Client Interface UI Parity Implementation Plan

## Goal

Redesign the authenticated Client interface so it feels like part of the same LexDraft application as Partner and Lawyer workspaces: shared visual language, shared navigation shell, consistent controls, and matching interaction quality. Keep Client-specific terminology, navigation destinations, and simplified workflow. This is a UI migration; it must not change account roles, authorization, tenant/resource scoping, API contracts, signing consent, payment decisions, or request lifecycle behavior.

## Reference implementation in this repository

- Partner/Lawyer shell: `src/App.tsx` `WorkspaceLayout`, `src/components/common/Header.tsx`, and `src/components/common/Sidebar.tsx`.
- Client shell today: `src/components/client/ClientLayout.tsx` with its own top bar, expandable menu, full-width main area, and footer.
- Client design rules today: `src/components/client/client-ui.css`, imported by the Client shell and public service catalogue.
- Client pages: `src/pages/client/ClientDashboardPage.tsx`, `ClientServicesPage.tsx`, `ClientRequestsPage.tsx`, `ClientMatterPages.tsx`, `ClientWorkspacePages.tsx`, `ClientAccountPage.tsx`, `ClientHelpPage.tsx`, and `ClientFulfillmentPanel.tsx`.
- Existing interaction safeguards in `docs/CLIENT_PORTAL_UX_PLAN.md` remain applicable to behavior and data handling. This parity plan supersedes its visual no-change constraint only for the authenticated Client workspace.

## Design and safety decisions

1. Reuse the Partner/Lawyer shell and tokens where practical instead of maintaining a parallel design system. The authenticated Client experience gets the same header height, canvas, typography scale, border/radius vocabulary, button height/focus treatment, notification/toast conventions, and theme support.
2. Give Clients a dedicated sidebar containing only Client-appropriate links: Overview, Services, My requests, Matters, Documents, Account, and Help. Do not expose staff routes, firm analytics, team settings, drafting controls, or role-switch controls.
3. Preserve the Client name and Client account type in the header/account menu. Keep unified sign-in and the same logout path and session revocation behavior.
4. Use existing API data and actions. No new permissions, client-side grants, API changes, schema changes, database migrations, or seeded sample data are part of this UI plan.
5. Keep public Client registration, email verification, forgot/reset password, invitation/claim links, and public `/services` outside the authenticated staff-like shell. Their visual polish can be handled in a separate final phase without changing their flow.
6. Retain safe empty, loading, stale-data, error, and retry states. Never replace an actionable failure with an empty list or hide form values after a failed submission.
7. Keep document contents, legal text, consent wording, signatures, payment quotes, and delivery terms unchanged unless a separate product/legal decision authorizes a copy change.
8. Preserve responsive behavior, keyboard navigation, visible focus, reduced-motion preferences, and accessible labels throughout.

## Phase 0 — Baseline inventory and visual contract

- Capture the current shell and page inventory from routes and component ownership.
- Record current Partner/Lawyer shared tokens, header/sidebar behavior, mobile breakpoint, theme handling, loading/error components, and navigation semantics.
- Record current Client routes and route-specific behavior, including claim/signing/document decision/fulfillment forms.
- Mark public, authenticated, capability-link, and staff-only route boundaries.
- Identify all selectors in `client-ui.css` that assume the old full-width shell or globally affect `/services`.
- Establish a page-by-page screenshot and interaction checklist before implementation.

**Exit criteria:** every Client route and sensitive interaction is mapped to its owning page, shell, data source, and acceptance check; parity tokens and explicit non-regression boundaries are documented.

## Phase 1 — Shared Client workspace shell

- Add a Client shell variant that composes the established LexDraft header/sidebar primitives or well-factored shared equivalents.
- Add a Client-only navigation group and responsive mobile drawer; active route, keyboard focus, Escape, backdrop, and route-change close behavior must be consistent with staff shell.
- Add Client identity display, notifications where data is appropriate, theme control if supported consistently, and existing sign-out behavior.
- Keep app-wide dialogs, toasts, and command features only where they are safe and meaningful for Clients; do not expose staff search results or commands.
- Standardize content canvas, max-width/grid rules, fixed/sticky behavior, scroll ownership, and footer placement.
- Ensure `RequireClient` remains the route authorization boundary and redirects non-Clients to their own workspace.

**Exit criteria:** all authenticated Client routes use one consistent shell on desktop/tablet/mobile; no staff-only destination or action appears in Client navigation; existing logout still clears local state and requests server revocation.

## Phase 2 — Shared visual primitives and design tokens

- Align page headings, breadcrumbs/back links, cards, panels, status badges, empty states, alerts, tables/lists, dialogs, form rows, and primary/secondary/danger buttons with staff workspace conventions.
- Reuse global design tokens and existing accessible components where possible; remove duplicate Client-only overrides only after equivalent parity is confirmed.
- Standardize type scale, spacing, content density, borders, elevation, hover/pressed/focus/disabled states, and light/dark theme contrast.
- Create Client-safe variants only where staff components contain forbidden actions or role-specific assumptions.
- Respect `prefers-reduced-motion`; keep hover and route transitions restrained and consistent.

**Exit criteria:** all Client pages can be built from consistent primitives; no broad CSS selector unintentionally changes public service or legal-document rendering.

## Phase 3 — Overview and Services

### Overview (`/client`)

- Align the welcome/header region and refresh action to the staff page-header pattern.
- Rework summary, recent requests, matters/next actions, documents, notifications, and showcase/quick links into the shared grid and card system.
- Keep current copy and existing links/actions unless separately approved.
- Provide coherent first-time/no-data, loading, refresh-in-progress, stale-data, and API-error states.

### Services (`/client/services` and public `/services`)

- Align authenticated catalogue cards and request form to shared page/card/form/button components.
- Keep public `/services` visually coherent but independent of authenticated shell and current-user context.
- Preserve available-document filtering, request selection, contact information display, input validation, loading/error handling, and submission confirmation.
- On submit failure, keep entered values and a clear retry path; prevent duplicate submissions.

**Exit criteria:** overview and catalogue look native to the same product, remain responsive, and preserve all existing service request behavior.

## Phase 4 — Requests and matters

### My requests (`/client/requests`)

- Standardize request cards/list rows, lifecycle status, Partner response, submitted date, converted matter link, and “provide information” action.
- Standardize additional-information form, validation feedback, saving/disabled state, focus return, cancellation, and retry behavior.
- Preserve existing polling/focus/online recovery and do not erase last-loaded requests on transient errors.

### Matters and matter detail (`/client/matters`, `/client/matters/:matterId`)

- Align matter cards, case status, counts, details, and released-document rows to shared cards and status patterns.
- Make navigation hierarchy, back links, responsive layout, loading/error/retry, and empty states consistent.
- Keep records limited to server-authorized matters and releases.

**Exit criteria:** request and matter workflows retain their current API lifecycle and scope while the visual hierarchy and interaction states are consistent.

## Phase 5 — Documents, review, signing, claim, and fulfillment

### Documents/release detail (`/client/documents`, `/client/documents/:releaseId`)

- Align document list, version/review status, preview layout, and decision controls to shared components.
- Preserve exact released version and resource-scope checks, decision confirmation dialog, reason capture, focus trap/return, and irreversible-action messaging.

### Signing (`/client/signatures/:signerId`)

- Align the secure signing page shell, document preview, consent panel, drawn signature canvas, sign/decline actions, and response states.
- Preserve consent text, signer identity checks, exact document version, and disabled/signing-in-progress states.

### Claim (`/client/claim/:token`) and fulfillment panels

- Align secure connection and delivery/payment quote panels while keeping capability token handling, payment provider behavior, fulfillment state, and terms unchanged.
- Never expose capability tokens in analytics, logs, decorative links, or persistent client storage.

**Exit criteria:** these high-consequence screens gain visual parity without changing legal content, who can act, what version is acted on, or the backend action contracts.

## Phase 6 — Account, help, and public auth pages

### Account (`/client/account`) and Help (`/client/help`)

- Align account detail, password reset request feedback, help topics, and contact guidance with shared section/card patterns.
- Maintain verified-email display and generic password-reset response behavior.

### Public registration, verification, and reset

- Separately align `/client/register`, `/client/verify-email`, `/login`, and `/reset-password/:token` to the LexDraft auth visual system while retaining the single unified login page.
- Preserve verification, password policy, generic account-existence responses, loading/error states, and safe return paths.

**Exit criteria:** account/help and public auth visuals feel consistent without changing identity, recovery, or verification security.

## Phase 7 — Accessibility, responsive, and visual regression audit

- Audit at narrow mobile, tablet, and desktop widths; keyboard-only navigation; screen-reader names/landmarks; contrast; focus order; touch target sizes; zoom/reflow; and reduced motion.
- Confirm menus/dialogs restore focus, errors/status updates are announced, and forms remain usable with mobile keyboards.
- Review all Client-page hover, focus, active, loading, empty, error, disabled, and success states.
- Compare screenshots for all routes and representative states against Partner/Lawyer page patterns; update only Client styles/components.

**Exit criteria:** no route has clipped controls, inaccessible menus, missing focus, unreadable status, or style leakage into staff/public/legal content.

## Phase 8 — Verification and rollout

- Code-level first: typecheck, lint/format where configured, focused unit tests, route/authorization contracts, component tests, and production build.
- Then mocked frontend browser tests for all Client routes, mobile navigation, theme, empty/loading/error/retry/submission states, decision/signing dialogs, and sign-out.
- Run security/authorization regressions proving Client cannot reach staff routes/data and UI changes do not affect tenant/resource scope.
- No live database or production account changes for UI work. Do not use production credentials in browser fixtures.
- Stage rollout with a tested rollback path; after deployment, smoke-test authorized Client accounts, real API loading, file preview, request submission, approval, signing, and configured payment/delivery providers without using mock-payment evidence as proof of production readiness.

**Exit criteria:** all code-level checks pass before browser verification; focused Client browser coverage passes; staging smoke checks confirm real services and role boundaries.

## Route coverage checklist

| Route | Page purpose | Planned phase |
|---|---|---:|
| `/client` | Overview, activity, next actions | 3 |
| `/client/services` | Authenticated catalogue and request submission | 3 |
| `/services` | Public catalogue | 3, 6 |
| `/client/requests` | Request list, Partner messages, additional information | 4 |
| `/client/matters` | Shared matter list | 4 |
| `/client/matters/:matterId` | Matter detail and released items | 4 |
| `/client/documents` | Released document list | 5 |
| `/client/documents/:releaseId` | Preview and review/decision actions | 5 |
| `/client/signatures/:signerId` | Authenticated signing/decline | 5 |
| `/client/claim/:token` | Secure accepted-request connection | 5 |
| Fulfillment panel on matter/case | Quote, payment/delivery status | 5 |
| `/client/account` | Profile and password reset request | 6 |
| `/client/help` | Help and secure-sharing guidance | 6 |
| `/client/register` | Client onboarding | 6 |
| `/client/verify-email` | Email verification | 6 |
| `/login` | Unified sign-in | 6 |
| `/reset-password/:token` | Password reset completion | 6 |

## Out of scope

- Any role, permission, authorization, tenant, matter, or release-scope changes.
- Any server/API/database/schema/migration changes for presentation alone.
- New legal services, altered legal copy/consent, payment behavior, signing semantics, or request lifecycle transitions.
- Reintroducing role selection, account switching, staff shortcuts, or demo/test accounts in production UI.
- Replacing public capability links with weaker identity checks.

## Implementation status

- **Phase 0 complete:** route and component inventory recorded above; authenticated, public, capability-link, and staff boundaries were preserved.
- **Phase 1 complete:** authenticated Client routes now use a compact LexDraft app header and left sidebar matching the Partner/Lawyer shell proportions. The sidebar contains only Client links; mobile navigation is a focus-managed drawer. The header retains the Client identity, theme toggle, and existing sign-out action.
- **Phase 2 complete for the Client workspace:** shared sizing, page heading scale, spacing, card density, borders, button/focus behavior, responsive breakpoints, dark theme, and reduced-motion behavior are applied through the scoped Client stylesheet. Public catalogue styling remains separately scoped.
- **Phases 3–6 presentation pass complete:** existing Overview, Services, Requests, Matters, Documents, release detail, signing, claim, fulfillment, Account, Help, registration, verification, unified login, and reset screens retain their existing route-specific content/actions while the authenticated workspace pages now render inside the shared shell and use the shared visual rules. No legal content or action semantics changed.
- **Phase 7 responsive/a11y pass:** desktop and mobile shell navigation support visible focus, keyboard drawer trapping, Escape/backdrop close, route-change close, reduced motion, and scroll-to-top within the content pane. Further device/browser visual review remains appropriate before production release.
- **Phase 8 verification completed locally:** typecheck and production frontend build passed; all nine existing route/auth browser cases passed; all nine Client workflow browser cases passed using API mocks. No database, API, or production account was touched. Build output retains the existing large JavaScript chunk advisory.
