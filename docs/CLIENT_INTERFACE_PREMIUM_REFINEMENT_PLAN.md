# Client Interface Premium Refinement Plan

## Goal

Make every authenticated Client screen feel like a deliberate part of the LexDraft application and visually consistent with the Partner/Lawyer workspace. The result should feel calm, capable, and polished through clear hierarchy, useful information density, consistent components, and careful interaction states—not through oversized marketing typography or decorative artwork.

This is a presentation-only plan. Preserve routes, permissions, account roles, tenant and matter scoping, API contracts, request lifecycle, legal content, consent, signing, payment, and delivery behavior.

## What the screenshots reveal

The current Overview and Services screens share the shell, but their page content still follows a separate visual language:

- Overview uses a very large welcome heading and equally large section headings. These compete with the request and case information users came to see.
- The summary area is three generic white cards with little hierarchy or indication of which work needs attention.
- The request list is a large undifferentiated panel. Items have limited separation, status is visually detached from the request title, and the most useful next action is easy to miss.
- Services repeats the same oversized document icon, category label, title, description, and bright action in every card. The cards are tall and spacious without adding useful context.
- Client-specific CSS still contains legacy immersive page rules and broad heading/section selectors. These compete with the shared workspace styles and make page-level sizing hard to reason about.
- The sidebar and header are reasonably aligned with staff pages, but page-level canvas, heading scale, card density, and action styling do not yet follow the same system.

## Visual direction

- Use the Partner/Lawyer workspace as the source of truth for page width, header and sidebar dimensions, content padding, heading scale, card borders, radius, shadows, buttons, and dark theme.
- Standardize page headers on the shared `PageHeader` component. Keep page titles near the staff dashboard scale; use compact section headings and restrained eyebrow labels.
- Use the existing shared `StatCard`, status, empty-state, button, and panel patterns where their behavior is appropriate for Clients.
- Keep the established LexDraft colors. Use the blue accent for selected navigation, primary actions, links, and small status markers. Reserve status colors for actual state.
- Prefer structured rows, compact metadata, and clear action placement over oversized cards, gradients, serif display type, illustrations, and repeated navigation tiles.
- Use motion sparingly: short color/shadow transitions and subtle hover elevation, with visible keyboard focus and reduced-motion support.

## Scope and safety boundaries

- Authenticated Client pages only; do not expose staff navigation or actions.
- Keep public `/services`, registration, verification, login, password reset, capability-link claim, and secure signing flows within their existing route and shell boundaries.
- Reuse existing data only. Do not add summary endpoints, infer permissions from UI, or introduce sample/fallback records.
- Retain loading, stale data, empty, error, retry, and submission states.
- Do not alter text with legal, consent, signing, payment, or delivery meaning.
- Keep all style changes scoped so public pages and Partner/Lawyer workspaces remain unaffected.

## Phase 0 — Baseline and visual contract

- Compare current Client pages against Partner and Lawyer pages at the same viewport sizes and themes.
- Inventory authenticated, public, and capability routes and identify their owning layouts and components.
- Trace CSS cascade for client canvas, `h1`/`h2`, section margins, card styles, buttons, and dark theme; identify legacy rules that conflict with shared components.
- Record baseline screenshots for desktop, tablet, and mobile, including loaded, empty, loading, and error states.
- Record a behavior checklist for every page before visual edits.

**Exit criteria:** route, component, style ownership, and behavior baseline are documented; the existing staff visual primitives and non-regression boundaries are identified.

## Phase 1 — Shared workspace visual foundation

- Set the Client content canvas, page padding, maximum width, and vertical rhythm to match the Partner/Lawyer workbench.
- Replace oversized Client heading and section rules with the common staff type scale; remove duplicate eyebrow pseudo-content and marketing-era sizing.
- Audit and remove obsolete immersive/landing-page selectors after confirming no public route depends on them.
- Align panels, borders, radii, shadows, focus rings, button heights, hover states, and dark-mode colors with shared components.
- Keep CSS scoped under the authenticated Client shell; ensure the public service catalogue remains isolated.

**Exit criteria:** Client page headers, panels, controls, and spacing use the shared visual scale without style leakage.

## Phase 2 — Overview redesign

- Keep the page header compact: “Welcome” title, one-line purpose, and unobtrusive Refresh action. Keep “Browse services” available as a clear primary action.
- Replace generic KPI cards with compact staff-style summary cards. Make each label and count accurate and link only to its corresponding Client workspace route.
- Add a visually clear “Needs your attention” area only when real API data indicates a pending client action; do not fabricate urgency.
- Reformat requests as compact rows/cards with title, lifecycle status, response or date where available, and the next valid action. Keep the list scannable at desktop and mobile widths.
- Present active matters as a consistent grid/list with progress, assigned legal-team information, and relevant next steps.
- Group recent updates and released documents into compact, clearly labeled panels; avoid repeating dashboard counts as decorative content.
- Preserve the existing secure-sharing explanation and all empty/error/retry behavior in a more compact placement.

**Exit criteria:** the first viewport prioritizes current activity and actionable work; request, matter, document, and update sections have consistent hierarchy and responsive behavior.

## Phase 3 — Services catalogue and request form

- Bring the page header and catalogue grid to the same width, title size, and spacing as staff pages.
- Make catalogue cards shorter and consistent in height. Reduce repeated icon/category emphasis; align document name, short description, and one clear action.
- Provide useful hover/focus feedback without making the entire catalogue feel like promotional tiles.
- Style the selected-service form with common field labels, control heights, validation, primary/secondary actions, and a concise confirmation state.
- Preserve current service filtering, contact data, validation, idempotency, retry behavior, and request submission semantics.

**Exit criteria:** catalogue and form feel like native workspace tools while public guest catalogue remains visually coherent and functionally independent.

## Phase 4 — Requests, matters, and document workspaces

- Standardize request rows, status chips, Partner responses, dates, converted matter links, and “provide information” actions.
- Standardize matter list and detail hierarchy: status/progress, legal-team ownership, document count, signing, quotes/payments, and delivery state.
- Align released-document lists and detail/review pages with consistent metadata panels and clear, correctly scoped actions.
- Keep each route's loading, empty, forbidden, stale, and retry state visually consistent.
- Preserve exact server-authorized records, document versions, and existing decision flows.

**Exit criteria:** the Client's daily work routes use a consistent list/detail system and preserve all current behavior and access boundaries.

## Phase 5 — High-consequence, account, and help pages

- Align secure signing, claim, fulfillment, payment/delivery, and review panels to the shared visual system while retaining explicit consent, confirmation, and irreversible-action clarity.
- Align Account and Help pages to shared section/panel patterns, including password-reset request feedback and secure-sharing guidance.
- Keep capability tokens and secure links out of decorative elements, persistent storage, and analytics.

**Exit criteria:** sensitive actions remain unmistakable and secure; account and help screens match the same workspace conventions.

## Phase 6 — Responsive, accessibility, and visual regression

- Review every authenticated Client page at desktop, tablet, and mobile sizes; ensure the first viewport has useful information and no card/row overflows.
- Verify keyboard order, focus rings, accessible names, screen-reader landmarks, touch target sizes, zoom/reflow, contrast, and reduced motion.
- Review hover, focus, active, disabled, loading, stale, empty, error, and success states for controls on every route.
- Compare screenshots against Partner/Lawyer pages using the same viewport and theme; revise only Client-scoped presentation.
- Run code-level checks first, then mocked browser tests; do not use a live database or production account for visual verification.

**Exit criteria:** page hierarchy, responsive behavior, accessibility, and mocked Client workflows pass the documented review; Partner/Lawyer and public route screenshots show no regression.

## Route coverage

| Client route/surface | Planned work |
|---|---|
| `/client` / `/client/overview` | Overview, activity summaries, requests, matters, updates |
| `/client/services` | Catalogue and authenticated request form |
| `/client/requests` | Request lifecycle, Partner response, additional information |
| `/client/matters` | Shared matter list |
| `/client/matters/:matterId` | Matter progress, documents, signing, payment/delivery information |
| `/client/documents` | Released document list |
| `/client/documents/:releaseId` | Document preview and review/decision controls |
| `/client/signatures/:signerId` | Secure consent, signing, and decline flow |
| `/client/claim/:token` | Secure request connection and fulfillment |
| `/client/account` | Profile and password-reset request |
| `/client/help` | Help and secure-sharing guidance |
| Public `/services`, registration, verification, login, reset | Preserve shell boundaries; include only scoped visual regression checks |

## Recommended implementation order

1. Complete Phase 0 audit and approve visual contract.
2. Implement Phase 1 foundation and validate it on one representative Client route.
3. Implement Phase 2 Overview and Phase 3 Services as the first visible improvement.
4. Continue through Phases 4 and 5, one route family at a time.
5. Finish with Phase 6 visual, accessibility, and behavior regression checks.

## Implementation status

- **Phase 0 complete:** compared the supplied Overview and Services screenshots with the workspace page patterns and traced the conflicting immersive CSS. The staff reference components and role/public route boundaries are documented above.
- **Phase 1 implemented:** authenticated Client page headings now use the shared `PageHeader` hierarchy and staff-scale type sizing. Client routes use the shared workspace content width and spacing; new presentation styles remain under the authenticated Client shell.
- **Phase 2 implemented:** replaced the Overview promotional artwork and duplicate navigation with three linked workspace metrics, a data-driven response-needed callout, and aligned request rows. Existing request, matter, release, and update data/actions remain in place.
- **Phase 3 implemented:** Services uses the shared page header and a compact three-column catalogue on desktop, with smaller document markers and a clearer request action. Public `/services` retains its independent route and guest submission behavior.
- **Phase 4 visual alignment applied:** request rows are grouped for scanning; matter, document, detail, and signing pages use the shared page-header scale and Client card conventions. Existing status, access, decision, and lifecycle behavior is unchanged.
- **Phase 5 visual alignment applied:** Account and Help use the shared page-header hierarchy; case and signing views use the same header and content rhythm. Consent and sensitive action copy was not changed.
- **Phase 6 verification:** `npm run typecheck`, `npm run build`, `npm run lint`, and all 9 mocked tests in `playwright.client-ui.config.ts` passed. Lint exits successfully with existing repository warnings; the production build retains its existing large-chunk advisory. Manual screenshot comparison across every route/theme and live staging smoke checks remain rollout follow-up items.
