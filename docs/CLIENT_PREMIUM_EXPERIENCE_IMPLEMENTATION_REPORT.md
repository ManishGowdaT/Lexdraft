# Personal Legal Folio — implementation report

21 October 2026. Frontend-only implementation of the approved premium client plan and context-aware primary CTA amendment.

## Phase outcomes

| Phase | Delivered | Verification |
| --- | --- | --- |
| 0 | Preserved existing guided-intake working tree, audited actual routes/styles/data, amended approved plan and established frontend-only test configuration | Baseline revealed a stale legacy-service fixture and an ambiguous heading selector; corrected test intent without changing API behavior. No complete pre-change visual/performance benchmark was captured. |
| 1 | Top client navigation replaces desktop sidebar; mobile drawer, account, search, updates, theme and logout retained. Paper/ink/blue token system and editorial heading hierarchy | TypeScript, existing desktop workflow checks, responsive navigation/utility tests |
| 2 | State-sensitive home replaces metric grid; one primary CTA from existing eligible next steps, actual private draft, active progress, released document or services. Other actions stay accessible. ID-based request/matter linkage prevents duplicate summaries | New pure presentation tests and eight homepage state fixtures; desktop/tablet/mobile primary CTA visibility checks |
| 3 | Two-column editorial service catalog; focused intake presentation; real homepage drafts resume through existing Services state. Public Services branch untouched | 84 existing guided intake browser tests passed across nine agreement contracts and three layouts; source parity check passed |
| 4 | Compact Requests summaries and expandable complete partner messages; selected response/submission opens focused in-page experience. Explicit My agreements / My requests navigation; agreement collection becomes a folio list | Existing request submission/retry/unsaved response tests; no schema/payload changes |
| 5 | Matter section links, expandable assigned-task detail, flatter lifecycle layout; reader/action anchors, exact version/download/decision controls retained | Reader tests cover PDF/DOCX choices, download, confirmed rejection, no-authority/expired reviews and HTML fallback |
| 6 | Signing reader/response layout with anchors and expandable decline; Account/Help/claim/fulfillment presentation aligned | Explicit consent/disabled-sign checks, decline payload, delivery quote payload, narrow account reset/help tests |
| 7 | Removed dead sidebar markup and retired primary legacy banner rules, reviewed change scope and production build | Final responsive and partner regression results recorded below |

## Primary CTA contract

`clientHomePresentation.ts` calls the existing `clientNextSteps` helper without modifying eligibility or ordering. An eligible information/review/sign action takes precedence over a saved draft; the existing task expiry ordering remains authoritative. Otherwise choose latest saved draft, active matter progress, released document, another shared matter, pending request, then services. No completion, deadline or signature authority is invented. A pending request opens Requests rather than a nonexistent matter. A released document is called “View your document”; it is not falsely described as completed. Draft-loading failure is visible and does not silently assume no draft. Destination APIs still recheck authorization.

## Files changed in this implementation

- `src/components/client/ClientLayout.tsx`
- `src/components/client/client-premium.css`
- New `src/components/client/clientHomePresentation.ts`
- New `src/components/client/ClientCollectionNavigation.tsx`
- New `src/components/client/ClientDetailNavigation.tsx`
- `src/pages/client/ClientDashboardPage.tsx`
- `src/pages/client/ClientServicesPage.tsx`
- `src/pages/client/ClientRequestsPage.tsx`
- `src/pages/client/ClientMatterPages.tsx`
- `src/pages/client/ClientWorkspacePages.tsx`
- `src/pages/client/ClientAccountPage.tsx`
- `src/pages/client/ClientHelpPage.tsx`
- New `tests/unit/clientHomePresentation.test.ts`
- New `tests/e2e/client-ui/folio.spec.ts`
- `tests/e2e/client-ui/workspace.spec.ts`
- New `playwright.folio-ui.config.ts`
- Approved plan amendment and this report.

The intake component/test changes already present at the start belong to the preceding guided-entry implementation; they were preserved rather than replaced. Fulfillment styling is scoped in client CSS; its checkout component and transport handlers were not edited. No server, database, migration, auth, routing, shared legal definition, public landing, staff component or dependency file was changed.

## Verification evidence

- Production build passed (`npm run build`). Existing large-chunk advisory remains; main JS 3,036.72 kB, gzip 1,105.35 kB. No new runtime dependency or decorative asset.
- 84 unit tests across eight suites passed: home presentation, guided entries, intake presentation/discovery/prefill/authorization, client routing and portal access.
- All 84 guided intake browser tests passed across desktop 1440×1000, tablet 820×1180 and mobile 390×844.
- Intermediate client checks passed: 45 homepage/workspace tests, five document/matter checks, three transaction/supporting-page checks and focused response tests.
- Source parity verified for all nine agreements. Diff whitespace checking passed. Scoped lint has the existing Fast Refresh advisory for `ClientWorkspacePages.tsx` exporting a hook/constants as well as components.
- Measured token contrast: blue #196F9F/white 5.50:1; muted #5E6465/paper 5.57:1; ink #151718/paper 16.63:1; dark accent #9DB4D3/dark canvas 9.32:1.
- Visual review includes desktop light/empty, desktop dark/mixed work and mobile mixed-work screenshots. Local screenshot artifacts are under `test-results/folio`.

Final combined run: **69/69 client folio/workspace tests passed** on desktop, tablet and mobile. **15/15 partner request regression tests passed** on the same layouts. Together with the 84 guided-intake cases, this is **168 passing browser cases**, plus **84 passing unit tests**. Final TypeScript project build checking and whitespace checking passed. Mobile dark screenshots were also visually reviewed. The first final-run attempt was discarded after the interrupted turn stopped Vite; the reported result is the clean rerun with the frontend running. Build checking also found an unreachable request-switch guard after the list became hidden during editing; that branch was removed and the existing active-form close/discard behavior remains covered.

## Boundaries and remaining release checks

- Browser tests intercept APIs; no database, live email, real payment transaction or production write occurred. Payment remains the pre-existing TEST provider/simulated delivery and is labeled accordingly.
- Keyboard focus, accessible names, reduced-motion preference, dark mode and 320px support-page width have automated coverage. This is not a formal WCAG certification. Manual screen reader, real mobile keyboard, 200%/400% zoom, Safari/Firefox and full dark-state permutations need separate release QA.
- No complete before/after screenshot comparison for every staff/public route or measured interactive performance benchmark was captured. Source scope is client-only; partner request regression adds practical shared-style coverage but does not prove every staff page.
- Existing Will beneficiary descriptor mismatch remains outside scope; no legal field definitions/mappings were changed to conceal it.
- Some legacy client CSS remains for untouched components; this is a scoped visual/composition migration, not wholesale stylesheet deletion.
- Request detail intentionally uses a focused in-page view instead of a side drawer, preserving space for complex dynamic forms. Existing form close/discard handling remains; no new universal in-app navigation blocker was added.
- No deployment performed. Before production release, review real authorized staging data and complete the manual checks above. Rollback is the normal frontend revert/redeploy; no data rollback is required.
