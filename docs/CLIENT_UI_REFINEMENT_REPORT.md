# Client UI refinement report

21 October 2026. Implements `client-ui-redesign-plan.md` following the user's instruction to proceed after the reference-browser limitation was reported.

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

Earlier uncommitted intake/client changes are preserved. No new backend/database/API/auth-context/routing/shared-field-definition/public-landing/package changes. No production data or migrations run.

## Verification log

- Phase 1: scoped lint, typecheck, build and three initial unit cases passed; initial sandbox temporary-file failure rerun successfully outside sandbox.
- Phase 2: scoped lint/typecheck/build, six responsive directory/discovery/handoff checks passed.
- Phase 3: scoped lint/typecheck/build and six correction/save-refresh browser checks passed.
- Phase 4/5: lint/typecheck/build passed. Task run 14/15 passed, one mobile quote assertion failed. Three traced repeats passed. The fixture PDF was header-only and invoked Chromium's error viewer; replaced with a valid blank PDF. No payment application change made. Subsequent nine quote/guest/auth/claim cases passed. Final suite is the clean result, not a sum of overlapping repeats.
- Final selected unit suites: **88/88 passed in nine suites**, covering display, homepage eligibility, intake presentation/discovery/prefill/authorization, guided repeat entries, routing and access.
- Final build/browser/source-parity outcomes pending at report creation.

## Remaining limitations

- Reference visual/motion research incomplete for the reason above. Not a user study or audited competitor review.
- Tests use mocked APIs; live email, actual customer data, payments and real storage require staging smoke checks. No deployment performed.
- Manual screen-reader, Safari/Firefox, real mobile keyboards and exhaustive zoom/content permutations are not certified. Automated viewport/keyboard/contrast assertions do not establish complete WCAG compliance.
- Catalog owner TODO: replace scaffold seed descriptions with reviewed client-facing explanations. UI fallback does not mutate seed/database content or offer legal-suitability guarantees.
- Existing bundle-size advisory and the existing Fast Refresh warning for the mixed exports in `ClientWorkspacePages.tsx` remain. They are not new business failures.
- Existing Will beneficiary definition inconsistency remains outside this display-only scope.
- Existing working-tree changes overlap the edited page files. Preserve those; do not manufacture clean phase commits by resetting, stashing or sweeping unrelated earlier work into a commit. Record isolated checkpoint commit details separately.
