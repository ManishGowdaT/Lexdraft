# LexDraft premium client experience — implementation plan

Date: 21 October 2026. Status: approved for implementation by the user, including the context-aware primary action amendment below.

### Approved primary action amendment

Home has one dominant CTA. Resolve existing eligible information/review/signing tasks first using `clientNextSteps` ordering and existing expiry/designation rules; then a real saved intake draft, active agreement progress, a released document, a pending request, or Request a document for a new client. Preserve other actions as secondary links. Drafts use the existing draft endpoint and resume via Services; no invented status, permission, deadline or draft. Loading/errors must not masquerade as an empty account. Destination APIs remain authoritative.

## 1. Scope and evidence

This is a client presentation redesign, not a new legal workflow. Preserve routes, API contracts, access checks, legal content, intake definitions, answer transport, validation, request states, drafts, corrections, approvals, signature authority, payments and fulfillment. Staff interfaces and the public landing page are excluded. Existing uncommitted guided-intake work is the baseline and must be preserved.

Inspected the actual client layout, header tools, overview, Services, Requests, intake workspace, matter/document pages, claim/signing pages, fulfillment panel, Account, Help, eligibility/stage helpers, CSS, landing identity, route declarations and existing test inventory. Findings below are source-grounded; this planning pass did not conduct a live usability study or run a new browser audit. Breakpoints, visual contrast and interaction proposals must be verified during implementation.

Reference research:

- [Lounge Lizard / Imagine case study](https://www.loungelizard.com/work/imagine/): accessible case-study text describes unified product storytelling, clearer journeys and credibility. Adopt the principle of one coherent service story; avoid copying its tech-core motif or healthcare positioning.
- [Bon Appétit](https://www.bamco.com/): accessible page content leads with a concise statement, user-oriented questions and themed service stories. Adopt purposeful editorial hierarchy and service discovery; do not carry a marketing site's background video/carousels into sensitive task completion.
- Both URLs were accessible through web extraction. Their animation, responsive composition and pixel-level appearance were not visually verified in this pass. No imagery, assets or layouts will be copied.

## 2. Existing experience: audit and root causes

| Area / source | Actual implementation | UX consequence / proposed correction |
| --- | --- | --- |
| `ClientLayout.tsx` | Persistent desktop sidebar with five workspace and two account/help routes; mobile drawer; theme/search/updates/account controls | Staff-workspace framing and navigation overhead for occasional clients. Replace with a quieter service navigation while retaining all destinations. |
| `ClientDashboardPage.tsx` | Welcome banner, four metrics, next steps, four matter cards, four request rows, legal team, updates and help panels | One agreement appears in multiple places; empty sections occupy attention. Build a state-sensitive, action-first home. |
| `ClientOverviewExperience.tsx` | Comment explicitly says same dashboard cards as staff; numeric summary dominates | Counts convey little to a first-time client. Remove metric strip from the homepage composition; retain access to its underlying lists. |
| `ClientStageTracker.tsx` | Six-stage snapshot inferred from current records, with explicit history disclaimer | Full stepper repeated on each card is dense and can imply historical completion. Use a concise current-stage sentence in summaries; keep honest snapshot details on the agreement page. Do not reinterpret the helper's rules. |
| `client-ui.css` + `client-premium.css` | Layered client overrides, legacy token aliases, broad `#client-main` heading/action selectors | Repeated polish through overrides has not established a coherent hierarchy. Consolidate client-owned presentation rules after tracing usages; preserve aliases used by current components. |
| `ClientServicesPage.tsx` | Search/category filter, repeated document tiles, drafts, dynamic intake and legacy contact form; also serves public `/services` | Repetitive catalog cards obscure choice; selected intake can compete with catalog framing. Separate discovery from focused intake visually, without changing selection or fallback logic. Public route must retain current presentation. |
| `ClientRequestsPage.tsx` | Search/status, full partner messages, per-row actions, selected intake/read-only submission or legacy response below list | Important responses may be far from selected request; generic records instead of a clear conversation context. Use compact summaries and a dedicated selected-request region. Preserve existing polling, retry and unsent-answer protection. |
| `ClientIntakeWorkspace.tsx` / guided entries | Section navigation, validation-derived readiness, one editor per repeating collection, action dock | Already addresses long forms. Retain this interaction architecture; align shell, typography and colors rather than rebuilding definitions or persistence. |
| `ClientMatterPages.tsx` | Separate matters/documents lists and document detail with PDF/HTML fallback, download formats, decision confirmation | Useful functions need a calmer reading hierarchy. Do not conflate version records or hide pending decisions behind decorative previews. |
| `ClientWorkspacePages.tsx` | Matter lifecycle is a sequence of boxed task, released-content, fulfillment and update sections; also claim and signing screens | Long reading path. Use local section navigation and a compact overview, retaining every real record and action. |
| `ClientHeaderTools.tsx` | Search over currently returned overview records; updates dialog; account dialog; shortcut and focus management | Powerful but workspace-oriented. Keep utilities discreet, preserve scope wording and do not advertise global server search. |
| Account / Help | Verified identity read-only, password-reset flow, guidance; no in-app messaging or tickets | Make these reassuring and easy to find. Do not invent profile editing, live chat, messaging, support SLAs or contact details. |

Brand opportunity: `LandingPage.tsx` uses warm paper (#f7f6f2), ink (#151718), restrained blue (#1975ad), serif editorial headings, Inter body, small radii and thin rules. The client currently uses a cooler navy dashboard banner, all-sans hierarchy and repetitive rounded panels. Connect the experiences through paper/ink/editorial proportions, with much denser functional screens than the landing page.

## 3. People and realistic journeys

1. **First-time individual:** needs one rental agreement, uncertain what happens next. Home → Services → select exact offering → complete published fields → save or review/send → confirmation/reference → request status. Explain that a request is not a generated or approved agreement.
2. **Returning occasional client:** resumes one unfinished form. Show Continue your saved draft when draft data is actually loaded; distinguish it from a submitted request. Never infer an unsaved draft from a request.
3. **Designated reviewer:** arrives from an authorized notification/link. Exact released version → read → approve/request changes → confirmation. View-only participants must see context without actionable approval controls.
4. **Signer:** may be a different person from the requester. Only the existing authorized signing destination/invitation determines ability to sign; no signing on behalf of other participants.
5. **Client with several matters:** finds urgent actions quickly, distinguishes active work from completed files and searches existing accessible records.

Primary design question on every screen: “What is this agreement, what is happening now, and what can I do next?” Secondary details remain available without dominating the first view.

## 4. Creative direction: the personal legal folio

An original editorial service experience: warm paper canvas, confident ink typography, narrow blue accents, horizontal rules, generous but measured margins, and a folio-like presentation of each agreement. Use typography, alignment and selected surface contrast instead of gradients, illustrations or a sea of cards.

Home concept at desktop:

```text
LexDraft       Home  Services  My agreements  Documents        Search  Updates  Account
────────────────────────────────────────────────────────────────────────────────────
YOUR LEGAL DOCUMENTS
A clear next step.                       Request a document →
[short personalized supporting sentence]

[If actionable: compact attention band with exact title + authorized action]

Rental agreement                         CURRENT STAGE
[agreement title and relevant metadata]  [plain-language status]
[one next action / view details]          [assigned team, if returned]
────────────────────────────────────────────────────────────────────────────────────
Other agreements / recent shared update, only when applicable
Help and sharing guidance                                   View all requests / matters
```

No oversized welcome hero, fake paper image, decorative statistics or motion background. A short serif heading creates character; functional text and controls stay in Inter. The agreement title is the visual anchor. Use “Your legal team” only with returned assignment data. Avoid “secure”, certification badges or guarantees beyond existing product facts.

### Concrete homepage behavior

| State | First content and primary action | Supporting content / guardrails |
| --- | --- | --- |
| No requests/documents | “Your next chapter starts here.” + Request a document | Brief three-step explanation: choose, share details, legal-team review. Services link, draft resume if independently loaded, help. No empty metric cards or fabricated recommendations. |
| One active agreement | Title, current snapshot, next meaningful action or “Your legal team is preparing your document” | One compact team/context area; request response and released files linked. Before matter conversion show request status instead. |
| Two/three agreements | Strongest currently eligible action first; two/three clean folio rows beneath | Distinct title, status, updated date and destination for each. Avoid three full six-stage trackers. |
| Many active/completed | Attention first, up to three active summaries; View all and compact completed-document links | Full searchable Requests/Matters/Documents remain reachable. Archive is a UI grouping, never a server state change. Do not label a matter completed unless returned status supports it. |
| Urgent information/review/sign | Attention band at top and existing eligible action destination | Reuse `clientNextSteps` ordering, expiry and designation checks. Information has no invented deadline. Multiple actions show first plus “View all actions”; none become inaccessible. |
| Loading/failure/stale | Small layout-matched skeleton or clear retry state | Never flash first-time onboarding before data resolves. Show stale timestamp/warning and preserve existing server rechecks; no false success or urgency. |

Request/matter deduplication is presentation-only: correlate exclusively through `convertedMatterId`/existing IDs. Do not merge unrelated agreements by title, email or date. Keep each request's answer/history access even when its accepted matter becomes the featured item. Distinguish released versions from distinct agreements.

## 5. Information architecture and navigation

- Desktop: replace permanent sidebar with top navigation: **Home, Services, My agreements, Documents**. My agreements opens existing `/client/matters`, with visible **Matters / Requests** route links in the collection header. `/client/requests` remains a first-class destination, reachable through that header, home links, search and information actions. Do not make clients discover Requests through an unlabeled dropdown.
- Account and Help remain available from account utilities and a persistent Help link; search, updates, theme and sign out preserved. Avoid a second prominent “Request” CTA on pages where it duplicates the primary form action.
- Tablet: collapse utilities and/or use compact navigation before any wrapping/clipping. Mobile: brand, menu, updates/account access; existing accessible drawer presents every route with text labels. No horizontally hidden primary navigation.
- Nested detail pages show an explicit back destination plus title. Local detail section links are anchors, not new application routes. Reuse existing scroll container intentionally: one page scroll owner, no accidental double scrollbars.
- Focus mode inside intake: retain way back, exact agreement title, save status, section navigation and existing action dock. No navigation change may silently discard answers; retain current guards, and audit in-app navigation paths before rollout.
- All URLs and auth guards in `App.tsx` stay unchanged. Renaming a navigation label must not rename a database concept or route.

## 6. Page-by-page transformation

### Home

Replace banner/metric-grid/dashboard-columns with the state model above. Keep manual refresh as a quiet labeled utility with timestamp. Reuse overview response and polling; no extra round trips for decorative counts. If drafts are surfaced, reuse the existing draft component/API and avoid duplicate draft fetches. Keep news/updates contextual to work rather than a permanently empty right column.

### Services and agreement selection

Editorial title “What would you like to prepare?”; concise description; visible search and category controls. Display actual offering title, category and supplied description in structured two-column entries at desktop, single column on mobile. A modest featured treatment is permitted only for a real item, never inferred popularity or legal suitability. No invented prices, turnaround times or recommended legal choices. Unavailable catalog and no search matches are distinct states. Draft resume becomes a compact Continue section. Selecting an offering transitions to focused intake while keeping its current component, selection identity, fallback and submission handlers. Scope all portal changes behind `isPortalClient`; public Services is unchanged.

### Requests

Attention-needed rows first only through a transparent UI grouping; preserve actual status and all searchable results. Rows show title, submitted date, status and response excerpt; full messages and every action remain available in a selected-request panel. On wide screens the panel sits alongside the list; on narrow screens it becomes a dedicated in-page detail view with Back to requests. Do not nest the long intake in a short drawer or modal. Keep location-state opening after submission/information reminders, full read-only answers, versioned corrections and legacy additional-information forms. Search/filter should not silently close dirty edits. Save errors stay beside the active response with clear retry.

### Matters / My agreements

A folio list emphasizing title and current context; search retained. Do not infer lifecycle progress from the list endpoint if it lacks lifecycle data. Use only supplied status, not N+1 lifecycle calls for every row. Active/completed grouping only where explicit response fields support it; otherwise retain neutral All matters. Empty state directs to Services and sharing help. Full request list is clearly linked.

### Matter detail

Title and current snapshot, contextual next actions, local navigation **Overview / Documents / Costs & delivery / Updates**. Prefer anchor sections to tabs so deep content stays searchable and progressively usable. Primary released version/action visible near top; all historical releases remain accessible in a version list. Condense assigned tasks into an expandable section; do not turn task snapshots into invented activity events. Keep notification chronology separate from snapshot stages. Costs, providers, mock indicators, delivery events and addresses remain readable. No invented payment due action from an arbitrary quote.

### Documents collection

Use an editorial library/list with title, exact version, review status and explicit Open action; preserve filters/search and their exact data scope. Separate pending authorized decisions visually from view-only and historical releases. Multiple versions of the same title remain distinct records keyed by release ID. Do not expose hidden content through visual previews or assume latest means authoritative.

### Document review

Reader-first page: exact version/title, preview taking the main area, compact decision region adjacent on desktop and before/after preview appropriately on mobile. Preserve PDF iframe, safe HTML fallback, download dropdown for PDF and DOCX, expiry/view-only information and confirm/reason requirements. Do not style legal HTML with page heading/typography rules; no export/layout changes. Mobile gets an accessible “Review actions” jump link rather than a sticky Approve button obscuring content. Errors remain near the decision, not only at the page top.

### Signing and claim

Signing keeps a restrained transaction layout: signer identity/version → exact content → signature canvas → existing consent → confirm action. Clear cancelled/expired/signed/declined states; preserve all authority and session checks. Keep decline reachable but visually secondary. Do not attach sticky gestures over the canvas or auto-check consent. Claim remains an explicit confirmation with existing token/verified-account controls. Public emailed signer page is outside this redesign; only client route presentation changes.

### Payments/fulfillment

Restyle the existing `ClientFulfillmentPanel` in context; retain delivery choices, server quote, provider checkout, verification, mocks and retries. Clear quote summary and state, no custom checkout or new payment behavior. Preserve the distinction between lifecycle summary and actionable fulfillment controls.

### Account / Help

Account becomes quiet identity and security sections, with unchanged verified-email/name limitations and password reset. Help uses scannable tasks and expandable guidance, not large repetitive cards. Keep factual limitations: no messaging/ticket service; no invented contact channels. Link guidance contextually from request, review and missing-access states.

### Intake alignment

Preserve guided sections, bounded repeater summaries, single-entry editor, required markers, original validation, drafts, review and correction modes. Align colors/typography/action styles through a client-owned wrapper. Shared default partner previews must remain visually and behaviorally unchanged. No form schema or compiler source touched; no new descriptors to compensate for the known Will beneficiary definition issue.

## 7. Design system specification

| Token / pattern | Proposed specification |
| --- | --- |
| Canvas/surface | Paper #F7F6F2; document/input surface #FFFFFF; subtle #EFEDE7 |
| Ink/muted/rule | #151718 / #5E6465 / #D9D8D1; test final rendered combinations before accepting |
| Accent | #196F9F with white action label; pale blue for context only. Confirm contrast in implementation; never rely on color alone. |
| Dark theme | Dedicated paper/ink inversion in client scope, not global `.dark` overrides; all status/action combinations tested |
| Display type | Existing Newsreader with Georgia fallback, 36–48px desktop / 28–34px mobile, regular/medium; home and selected page titles only |
| Functional type | Existing Inter; body 16px/1.5–1.65, labels/buttons 14–16px; metadata at least 13px; keep essential form instructions readable |
| Measure/layout | Functional content uses available page width; editorial text 60–72ch; 24–40px desktop gutters, 16–20px mobile; useful reading max-width rather than arbitrary narrow dashboard |
| Spacing | 4px base; 8/12/16 controls, 24/32 groups, 40/48 major sections. Compact form layouts retain touch targets. |
| Shapes | 4–8px functional radii; thin section rules; raised surfaces only for dialogs, form groups and key actions; avoid every paragraph in a box |
| Interaction | 120–180ms color/opacity transitions; optional small initial section reveal only if no layout shift; no scroll-jacking, autoplay or loading delays |
| Status | Existing enum-to-label and permission logic; text + icon/shape, consistent neutral/success/attention/error semantics |

Use `.client-workspace-shell` or another explicit portal ancestor for new tokens/rules. Avoid new global `h1`, `.prose`, `button`, `.dark` or `:root` styling. Existing CSS currently contains high-specificity selectors; replace obsolete rules in a controlled pass rather than appending a third premium stylesheet. No new font downloads, icon pack or animation dependency. No imagery is required for this direction.

## 8. Accessibility, responsive behavior and performance

- Target WCAG 2.2 AA: text 4.5:1, large text 3:1, meaningful control boundaries/focus 3:1; verify actual token pairs, overlays, hover/disabled and dark states. Do not claim certification from automated checks alone.
- One h1, logical h2/h3, landmarks and skip link. Native route links for navigation; tabs only where a real tab interaction is needed. Preserve Escape/focus-return behavior and use inert/background blocking for modal contexts where applicable.
- 44px touch-target design goal; usable at 320px width, 200% text zoom and 400% reflow. Long legal titles/emails/translated labels wrap. No clipped focus ring, body horizontal overflow or overlapping action docks.
- Mobile menus/dialogs respect safe-area insets, soft keyboard and browser chrome. Ensure canvas gestures remain signing-only and don't prevent page navigation.
- Honor reduced motion; no decorative motion required to understand status. Announce save/errors without repeatedly announcing polling refreshes.
- Preserve fetching cadence, abort/cancellation, error clearing for access failures and stale warnings. Avoid fetch-per-tile, duplicate overview loads, large preview images and loading nonessential document content before selection.
- Keep CSS additions within existing client imports; no new dependency. Measure build output and browser navigation performance against baseline; do not claim existing large bundle is solved by visual work.

## 9. Exact frontend change map and reuse boundary

| Files | Intended change / reuse |
| --- | --- |
| `src/components/client/ClientLayout.tsx` | Service navigation, main scroll structure, mobile drawer composition; reuse logout/theme/context and route links |
| `src/components/client/ClientHeaderTools.tsx`, `ClientChromeContext.ts` | Recompose utilities, retain search/update loading, shortcut and focus management; context contract preferably unchanged |
| `src/components/client/client-ui.css`, `client-premium.css` | Client-scope tokens, shell, typographic hierarchy and component rules; remove superseded declarations after usage audit |
| `src/components/client/ClientPrimitives.tsx`, `ClientListTools.tsx` | Unify page headings, buttons, empty/error states and search/filter composition |
| `src/pages/client/ClientDashboardPage.tsx`, `src/components/client/ClientOverviewExperience.tsx`, `ClientNextSteps.tsx` | State-sensitive home; retire homepage metrics from composition while preserving underlying navigation/features |
| `src/components/client/ClientStageTracker.tsx`, `ClientRequestStatus.tsx` | Compact presentation variants only; retain eligibility/stage/status rules |
| `src/pages/client/ClientServicesPage.tsx` | Portal-only discovery and focus mode; preserve public branch, handlers and fallback |
| `src/pages/client/ClientRequestsPage.tsx` | Compact collection + selected request, existing response/correction transport unchanged |
| `src/pages/client/ClientMatterPages.tsx` | Matters/documents lists and reader presentation, download and decision handlers retained |
| `src/pages/client/ClientWorkspacePages.tsx` | Matter anchors, claim/signing composition; reuse `useWorkspace` and existing guards/handlers |
| `src/pages/client/ClientFulfillmentPanel.tsx` | Presentation only, retain checkout/quote/verification behavior |
| `src/pages/client/ClientAccountPage.tsx`, `ClientHelpPage.tsx` | Identity/security/guidance composition; no new capabilities |
| `src/components/client-intake/ClientAgreementIntakeForm.tsx`, `ClientIntakeWorkspace.tsx`, `GuidedIntakeEntries.tsx`, `IntakeActionBar.tsx`, `client-intake.css` | Minimal client-scoped visual integration; retain state machine, data and guided-entry behavior |
| `tests/e2e/client-ui/workspace.spec.ts`, `agreement-intake.spec.ts` | Update UI assertions, extend state/viewport/regression coverage rather than weakening behavior checks |

Proposed new components, only after proving reuse is insufficient:

- `src/components/client/ClientHomeExperience.tsx`: presentation of resolved home states.
- `src/components/client/ClientAgreementFolio.tsx`: reusable title/status/action summary driven by existing records.
- `src/components/client/ClientActionRegion.tsx`: visual grouping around existing next-step data; no new eligibility engine.
- `src/components/client/ClientDetailNavigation.tsx`: accessible anchors for long details.
- `src/components/client/clientHomePresentation.ts`: pure, testable ID-based composition of already-authorized overview data. It must not redefine server status or access.
- `tests/unit/clientHomePresentation.test.ts`: zero/one/many, linkage, stale and ordering tests.

Read-only dependencies: `src/App.tsx`, `src/context/AppContext.tsx`, `src/services/api.ts`, `clientActionEligibility.ts`, intake policy/presentation helpers, shared intake definitions, public landing, server/Prisma. If a proposed change needs altering one of their business contracts, defer that change rather than expanding this task.

## 10. Implementation roadmap

Each phase is a small reviewable change with relevant checks before proceeding. No phase starts under this planning-only request.

### Phase 0 — Baseline and design contract

Capture screenshots of all client routes in light/dark and key zero/one/many/action states. Inventory imports/shared CSS consumers, fields/handlers, response contracts and existing tests. Record current build/performance and working-tree baseline so prior guided-intake changes are preserved. Create fixture state matrix and verify reference inspiration visually if available. Deliver annotated compositions for home, Services and focused intake with real labels; approve no fake capabilities. Gate: exact feature inventory and scoped styles strategy established.

### Phase 1 — Client foundation and navigation

Implement scoped paper/ink tokens, heading hierarchy, buttons/list/empty states and top/mobile navigation. Keep existing pages working through adapter classes while changing shell. Validate every existing destination, search/updates, theme, account and sign out. Gate: no staff/public visual differences; no clipping or unreachable Requests. Depends on Phase 0.

### Phase 2 — Task-oriented homepage

Implement state composer and home layouts; reuse next steps and existing status data. Remove only redundant metric prominence, not functionality. Prove safe deduplication and edge cases including documents without a matching matter summary. Gate: all five requested homepage states and loading/stale/access failure pass, every former useful destination still reachable. Depends on Phase 1.

### Phase 3 — Services and intake integration

Recompose catalog, drafts and focused intake. Apply visual tokens to current guided forms; keep field rendering/persistence intact. Gate: all nine agreement fixtures, repeaters, conditions, save/resume, review, correction and submit-payload parity pass; guest `/services` unchanged. Depends on Phase 1; can follow Phase 2 to keep a coherent release.

### Phase 4 — Requests and agreement collection

Implement selected-request layout and My agreements/Requests navigation. Preserve dirty response guards and read-only submissions; keep full lists and filters. Gate: information deep links, submitted highlighting, converted matter destinations, legacy response form and retry behavior pass at all viewports. Depends on Phases 1 and 3.

### Phase 5 — Matter detail and document library/reader

Implement local detail navigation, scoped task/history sections, readable version lists and reader actions. Gate: released content only, exact version decisions, view-only/expired states, rejection reason, PDF/DOCX downloads and fallback all pass. No legal content styling changes. Depends on Phases 1, 2 and 4.

### Phase 6 — Transaction screens and supporting pages

Align client signing, claim, fulfillment, Account and Help. Preserve consent, signature authority, amount/provider handling and password-reset behavior. Gate: no changed business payloads; all cancelled/expired/error/success states and keyboard paths pass. Depends on Phase 5.

### Phase 7 — Complete regression and release preparation

Consolidate redundant CSS only after usage audit; test staff/public screenshots, navigation, keyboard, dark theme, reduced motion and responsive behavior. Run existing relevant unit/browser tests and build; review diffs for forbidden directories. Stage rollout through normal frontend deployment after approval, with previous frontend artifact available for rollback. No feature-flag infrastructure or backend work is needed. Gate: acceptance matrix signed off; remaining manual checks disclosed.

## 11. Risks and preservation controls

| Risk | Control |
| --- | --- |
| Styling leaks to staff/public or legal preview | Explicit portal ancestor, no global tokens, shared component caller audit and screenshot comparison; Services public branch excluded |
| Losing request features while emphasizing matters | Route/action inventory, direct Requests link and IDs retained; include unconverted, converted and unlinked cases |
| False completion or duplicate agreements | Use explicit data, IDs and existing helpers; no title-based merging, guessed history or invented stage percentage |
| Form loses data when changing shell/detail selection | Keep parent keys/state stable; test unsaved navigation, draft revisions, correction mode and idempotent retry; no remount on mere styling changes |
| Stale records prompt an invalid action | Preserve stale warnings and server rechecks; UI labels never grant permission |
| Signature/approval conflated with account role | Reuse current designation/expiry checks and exact destinations; test non-designated participants |
| Long content moved into inaccessible overlays | In-page dedicated detail for forms, semantic anchors for detail, full messages accessible; no nested scroll trap |
| Visual redesign changes export alignment | Scope reader CSS; no HTML/compiler/export endpoints or document typography changed |
| Claiming communication features unavailable in backend | Show existing messages/notifications, no chat composer or made-up contact promises |
| Repeated visual override cycle | Token contract, component examples and replacing obsolete rules in controlled phases, not append-only styling |

Rollback is a frontend revert/redeploy by phase; no data migration required. Never revert prior guided-intake work accidentally. Existing known Will beneficiary definition mismatch remains outside scope and must be documented, not visually hidden.

## 12. Verification and measurable acceptance criteria

Automated first: reuse `playwright.client-ui.config.ts` and `tests/e2e/client-ui/workspace.spec.ts`, dedicated intake configuration/spec, existing request regression configuration/spec, and applicable routing/eligibility/security/intake unit tests. Add fixtures/tests for the home state model. Use mocked frontend APIs for repeatable UI testing; separately verify authorized staging flows with synthetic data when available. Do not run production writes as visual verification.

Required matrix:

- Home: zero, one request, one converted matter, two/three mixed stages, many active/completed, information/review/sign actions, simultaneous actions, view-only participant, expired action, loading/error/stale.
- Collections: actual search/filter semantics, no matches, long titles, multiple released versions, legacy request and current intake, deep links and browser back.
- Intake: all nine fixture contracts; one/two/five/ten repeated entries; original conditions/required values, validation focus, save/resume, review, correction/read-only, submission and retry identity.
- Review/sign/fulfillment: permitted/not permitted, rejected/accepted/expired/cancelled, preview failure, both download formats, consent/decline, provider failure/mocks and payment retry.
- Shell: every current client route reachable, account/help/theme/search/updates/logout, desktop/mobile focus restoration, no staff-role switch shortcuts introduced.
- Layout: 320/390/768/820/1024/1440/1920px; light/dark; 200% zoom and 400% reflow; keyboard-only and reduced motion. Manual screen-reader/real mobile keyboard checks recorded separately from automated assertions.

Acceptance:

1. No homepage metric-card grid; one clear primary task and genuine current work/context appear before secondary details. At 1440×900 and 390×844 the leading action or primary request CTA is visible without scrolling, except user font/zoom overrides where reflow takes priority.
2. One agreement is not shown as several independent cards for request/matter/document unless the distinct record relationship is clear. All associated records remain reachable.
3. Each existing client feature has a verified destination/action; zero removed routes or changed API payload shapes, field definitions, status transitions or authority checks.
4. Every collection supports zero/one/many and errors. No horizontal page overflow at 320px; no hidden buttons or covered last fields behind fixed controls.
5. No more than one entry editor per repeating collection; saved answer IDs/order and draft/correction payloads match baseline tests.
6. Critical keyboard paths work with visible focus, no trapped inline editors, logical headings and accessible labels. Contrast is measured, not assumed from token names.
7. No new runtime dependency, decorative network asset or fetch-per-record pattern. Build succeeds; no material performance regression attributable to the redesign, measured against Phase 0 baseline.
8. Partner/lawyer/public landing and guest Services baseline comparisons remain unchanged; only client-owned frontend implementation and corresponding tests/docs change.
9. Full relevant test results, screenshots, exact files changed and any unverified live/assistive-technology behavior are reported before claiming release readiness.

## Decision requested after review

Approve or revise the personal legal folio direction and phased scope. This document ends at planning. Application code, styles, dependencies, backend and database have not been changed by this planning task.
