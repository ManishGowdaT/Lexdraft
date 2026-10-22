# Client UI refinement report

Started 21 October 2026; final verification resumed 22 October 2026. Implements `client-ui-redesign-plan.md` following the user's instruction to proceed after the reference-browser limitation was reported.

## Scope and research boundary

All ten article URLs were attempted. Nine returned readable content; Hall of Zero Limits returned none. Reference-site visual browsing is disabled in Work settings; exact grid, typography, color, hover and motion observations remain unverified. `ui-research.md` distinguishes observed content structures from proposed design choices. No copied assets, code or branding and no new package dependency.

## Delivered phases

1. **Foundations:** client-only warm-paper tokens, native button category filter, pure display formatting helpers, focused tests. Existing mobile dialog/focus mechanics retained.
2. **Home and Services:** visible category controls in homepage discovery and catalog; guest catalog shares search/filter presentation. Existing ID handoff and request handlers retained. Compact refresh status, existing stage guide in homepage agreements, clearer attention and onboarding panels; shared fallback for empty/scaffold descriptions.
3. **Requests and Matters:** restrained section panels, useful display references in place of raw placeholders, consistent viewer-local date/time formatting and sentence-case statuses. Search still uses original codes. Existing correction forms, polling and task states unchanged.
4. **Documents and consequential tasks:** readable, stable review/signing/fulfillment panels and spacing. No action/permission/release/consent/TEST-payment disclosure removed or changed. PDF and Word actions retained.
5. **Account/Help/auth:** coherent account/help/claim panels and scoped login/register/verify styling. Unified login still resolves every role on the server; no staff workspace restyling.
6. **QA:** phase lint/typecheck/build checks, selected browser checks and final responsive/intake/staff regression runs. Final results recorded below when complete.

## Files changed in this request

- New `src/components/client/ClientCategoryFilter.tsx`.
- New `src/components/client/client-refinement.css`.
- `src/components/client/ClientLayout.tsx`: imports the scoped refinement layer only.
- `src/components/client/ClientListTools.tsx`: opt-in category buttons; other filters retain native semantics.
- `src/components/client/ClientServiceDiscovery.tsx`: category controls and description formatting.
- `src/components/client/clientFormatting.ts`: reference/description/date-time/status display helpers.
- `src/components/client/ClientRequestStatus.tsx`: unknown-status sentence-case fallback.
- `src/components/client/client-auth.css`: local visual tokens and readable auth forms.
- `src/pages/client/ClientDashboardPage.tsx`: compact status, stage guides, meaningful references.
- `src/pages/client/ClientServicesPage.tsx`: category filters/public discovery and fallback descriptions; transport untouched.
- `src/pages/client/ClientMatterPages.tsx`: meaningful reference and status display.
- `src/pages/client/ClientWorkspacePages.tsx`: consistent reference, date/time and status display only.
- `tests/e2e/client-ui/folio.spec.ts`: category semantics/color checks, guest/auth/claim cases and valid blank PDF fixture.
- New `tests/unit/clientFormatting.test.ts`: four pure presentation cases.
- Research, plan and this report.

Earlier intake/client changes are preserved. They were subsequently included in the existing `a266f68` commit; the resumed verification started with a clean working tree. No new backend/database/API/auth-context/routing/shared-field-definition/public-landing/package changes in this refinement. No production data or migrations run.

## Verification log

- Phase 1: scoped lint, typecheck, build and three initial unit cases passed; initial sandbox temporary-file failure rerun successfully outside sandbox.
- Phase 2: scoped lint/typecheck/build, six responsive directory/discovery/handoff checks passed.
- Phase 3: scoped lint/typecheck/build and six correction/save-refresh browser checks passed.
- Phase 4/5: lint/typecheck/build passed. Task run 14/15 passed, one mobile quote assertion failed. Three traced repeats passed. The fixture PDF was header-only and invoked Chromium's error viewer; replaced with a valid blank PDF. No payment application change made. Subsequent nine quote/guest/auth/claim cases passed. Final suite is the clean result, not a sum of overlapping repeats.
- Final selected unit suites: **88/88 passed in nine suites**, covering display, homepage eligibility, intake presentation/discovery/prefill/authorization, guided repeat entries, routing and access.
- Saved completed production-run records confirm **87/87 client/public/auth**, **84/84 intake** and **15/15 partner** browser cases passed: **186 distinct cases** across desktop/tablet/mobile. All four `.last-run.json` records (including the separate control-contrast run) contain `status: passed` and no failed tests.
- Six focused discovery/guest/auth cases passed after the final control-boundary contrast adjustment; these overlap the cases above and are not counted as additional distinct tests. Guest/auth includes a 360px viewport.
- Earlier development-server runs were interrupted by a stylesheet hot reload, resetting a partner page and an open intake form. Those interrupted runs are excluded. The complete suites were restarted against the frozen production preview on port 5175; no backend was started.
- Scoped lint passed, with the pre-existing Fast Refresh mixed-export warning. Typecheck passed. Source parity verified for all nine agreements. Whitespace checks passed.
- Current production build rechecked 22 October: passed, 1,964 modules; CSS 276.57 kB (gzip 41.91 kB), main JavaScript 3,044.57 kB (gzip 1,107.28 kB). Existing large-chunk advisory remains.
- Screenshot review covered the zero/draft/action/one/many home states, directories, document review, guided intake and auth examples across the responsive evidence. Final control-contrast captures include tablet discovery and 360px dark login.
- Measured token contrast: primary white on #173D32 **12.00:1**; selected-service text **10.80:1**; muted #52635B on #F8F7F2 **5.94:1**; dark accent **11.54:1**; control boundary #688975 on white **3.87:1**. Decorative borders retain a lower-contrast treatment. These are selected pair measurements, not a complete accessibility certification.

Evidence folders: `test-results/client-refinement-production/`, `client-refinement-intake-production/`, `client-refinement-partner-production/`, and `client-refinement-control-contrast/` (relative to `test-results/`). All contain synthetic fixture data.

## Commit record

- `4c7a4d2`: isolated new presentation primitives, display helpers, auth styling, research and plan. Earlier overlapping page work deliberately remained separate at that point.
- `a266f68` (`ui`): already present on resumption; contains remaining page integration and earlier client/intake work. Verification did not reset or rewrite this commit.
- Final report/changelog update is documentation only. No push or deployment performed.

## Additional accessibility regression checks — 22 October 2026

- Added two browser scenarios, each run in the three configured projects: **six additional cases passed** against the existing production artifact. They extend the earlier 186-case coverage; the entire expanded suite was not rerun in this continuation.
- Category filters: native Space/Enter operation, pressed state, visible keyboard focus, identical filtered results and clear selection; horizontal reflow checked at 1440, 720, 360 and 320 pixels. Reduced-motion removes discovery entrance animation.
- Login: 320px layout, email-to-password Tab order and sampled rendered foreground/background contrast of the heading, descriptive text and sign-in button in light/dark themes. These sampled settled pairs exceed 4.5:1.
- Initial immediate theme-switch assertions sampled the existing 140ms transition and failed; polling the settled rendered state passed on all three projects. No application styling, auth handler, API or permission was changed.
- Test lint, typecheck and whitespace checks passed. Evidence: `test-results/client-refinement-accessibility-final/`.
- These are automated viewport-reflow checks, **not actual browser zoom, screen-reader or real-device certification**. Contrast helper is scoped to the sampled opaque surfaces, not a general compositing/accessibility scanner.

## Remaining limitations (unchanged)

- Reference visual/motion research incomplete for the reason above. Not a user study or audited competitor review.
- Tests use mocked APIs; live email, actual customer data, payments and real storage require staging smoke checks. No deployment performed.
- Manual screen-reader, Safari/Firefox, real mobile keyboards and exhaustive zoom/content permutations are not certified. Automated viewport/keyboard/contrast assertions do not establish complete WCAG compliance.
- Catalog owner TODO: replace scaffold seed descriptions with reviewed client-facing explanations. UI fallback does not mutate seed/database content or offer legal-suitability guarantees.
- Existing bundle-size advisory and the existing Fast Refresh warning for the mixed exports in `ClientWorkspacePages.tsx` remain. They are not new business failures.
- Existing Will beneficiary definition inconsistency remains outside this display-only scope.
- Individual phase commits were not manufactured from overlapping prior work. The isolated checkpoint and subsequent existing integration commit are recorded above.
