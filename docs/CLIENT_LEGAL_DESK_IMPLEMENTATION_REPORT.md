# LexDraft — Legal Desk implementation report

21 October 2026. Implements `CLIENT_LEGAL_DESK_RESEARCH_AND_IMPLEMENTATION_PLAN.md`, which was saved before source edits. Continues the existing client implementation without replacing business workflows.

## Research and direction

Inspected all twelve supplied references using public web content and actual browser screenshots: Apple, Linear, Stripe, Ramp, Notion, Airbnb, Aesop, Bon Appétit, Lounge Lizard, Pentagram, Instrument and Ordinary Folk. The plan records individual observations, useful UX principles, rejected patterns and original translations to legal services. It also records inaccessible/incomplete media and the limits of desktop-only competitor inspection. No competitor account was created, and no brand asset/layout was copied.

The previous design made personal activity and decorative cover cards its main content. The Legal Desk instead makes service discovery useful before a client has any personal data. Its visual language is paper, evergreen ink, a restrained vermilion accent, editorial serif statements and compact functional Inter typography. It uses an asymmetric interactive service navigator, rather than a purple hero or repeated pastel legal illustrations.

## Phase outcomes

| Phase | Delivered |
| --- | --- |
| 1 — Reference research | Twelve inspected sites with comparative critique and explicit evidence limitations, documented in the plan |
| 2 — LexDraft audit | Actual overview/draft/catalog hooks, eligibility helpers, routes, shared client styles, landing identity, intake and detail workflows audited |
| 3 — Creative direction | Service-first Legal Desk, zero-data browsing, focused returning-client dossiers, practical neutral task screens |
| 4 — Implementation plan | Code-grounded plan saved before implementation, with component/file map, responsive strategy, preservation controls and acceptance gates |
| 5 — Implementation | New homepage catalog explorer; ID-only handoff into existing Services selection; decorative cover composition removed; service/agreement/document indexes and client tokens aligned |
| 6 — Rendered review | Screenshot review of initial/one/draft/action/many work states, service directories, guided intake and document review; contrast and selection-state refinements based on actual renders |

## User-visible behavior

- A verified new client can see actual published offerings on Home, search by title/category/description, filter categories, inspect an offering and open its existing request form.
- Selecting an explorer row only changes the displayed service. Following its link passes the offering ID to Services; Services resolves that ID against its freshly loaded offerings before selecting it. No request is automatically submitted, no field is filled from a decorative label and no draft is overwritten.
- A draft handoff takes precedence over a simultaneous service selection. Existing draft IDs, version/revision handling, correction history, save/resume and submission handlers remain.
- The primary homepage CTA continues to use `clientHomeAction` and existing eligibility: authorized information/review/signing first, then actual private draft/progress/document/request/services. No new permission, deadline or workflow status.
- Returning work appears as focused agreement dossiers and the existing request/document links. Requests and matters are linked by IDs; released versions remain distinct.
- The explorer distinguishes loading, catalog failure with independent retry, no published offerings and no matching results. All content is real API metadata or truthful guidance; there are no simulated client records, prices, recommendations, testimonials or legal guarantees.
- Public guest Services and the public landing page retain their previous presentation and behavior. Client intake fields, document content, compiler/export formats and transaction handlers were not redesigned.

## Exact files changed in this iteration

- New `src/components/client/ClientServiceDiscovery.tsx` — catalog presentation and selection, using existing `api.get('/client-services')`; aborts on unmount, retry/search/category/empty states.
- `src/pages/client/ClientDashboardPage.tsx` — Legal Desk introduction, real catalog discovery and existing work composition; removed cover-art imports/rendering.
- `src/pages/client/ClientServicesPage.tsx` — ID-only selection effect and numbered portal directory; request/draft/validation transport remains unchanged.
- `src/pages/client/ClientMatterPages.tsx` — removed decorative cover artwork from collections; existing list/detail data and action handlers preserved.
- `src/components/client/client-premium.css` — removed the prior Crafted chapters block, added explicitly scoped Legal Desk tokens/layouts and responsive presentation.
- `tests/e2e/client-ui/folio.spec.ts` — catalog fixtures, search/category/handoff/retry tests, dossier/directory assertions, contrast assertion and reader screenshots.
- `tests/e2e/client-ui/agreement-intake.spec.ts` — added light/dark Trust intake screenshots to existing state-preservation checks.
- New research/plan and this report.

Earlier uncommitted changes from the preceding guided-intake and client tasks are preserved. `AgreementArtwork.tsx` and its earlier test remain as unused prior work; they are no longer imported/rendered by client pages. No backend, database, migration, shared legal definition, API implementation, authentication context, application route, partner/lawyer component, public landing or package dependency file was changed in this iteration.

## Screenshot-driven fixes

1. Removed the previous rounded generic-button treatment from service choices after seeing it repeat across the explorer; selection now has a clear indexed row and pressed state.
2. Changed the selected-service stage to evergreen with a distinct editorial title. Actual screenshots exposed a legacy high-specificity heading color overriding the new light text. Fixed the selector and added a computed-color browser assertion; did not dismiss compilation as proof of contrast.
3. Set deliberate heading line breaks with italic emphasis, retaining a short open introduction rather than a colored hero panel.
4. Kept the guided form and reader functional. Captured intake in light/dark and the exact released-version reader/fallback to verify visual continuity without changing field or decision behavior.

## Verification evidence

- All 84 existing guided-intake browser cases passed across nine agreement contracts and desktop/tablet/mobile. Includes conditions, one/two/five/ten entries, stable row IDs/order, drafts, corrections, review/submission and retry identity.
- Nine Trust regression cases passed again while capturing light/dark intake screenshots on all three layouts; these overlap the 84 cases and are not additional distinct tests.
- All 15 partner request regression cases passed across desktop/tablet/mobile.
- All 84 selected unit tests passed across eight suites: homepage presentation, guided entries, intake presentation/discovery/prefill/authorization, client routing and portal access.
- Source parity passed for all nine agreements. Scoped lint and diff whitespace checks passed.
- Clean responsive client suite: **81/81 passed**. Together with intake and partner suites, **180 distinct browser cases passed**. After the final screenshot review caught dim dark-mode service links, a scoped color correction and computed-color assertion passed all three responsive directory cases again (overlapping cases, not additional distinct tests).
- Final production frontend build passed after all corrections: TypeScript and Vite, 1,961 modules; CSS 264.25 kB (gzip 40.26 kB), main JavaScript 3,042.00 kB (gzip 1,106.47 kB). Existing large-chunk advisory remains.
- Color-pair calculations: light text #EFF5E9 on evergreen #173D32 **10.80:1**; muted #52635B on canvas #F8F9F6 **6.03:1**; signal #AA3B29 on canvas **5.90:1**; dark accent #C4D9AC on dark canvas #101C18 **11.54:1**. This measures selected pairs, not every rendered state.

The initial client run had six failures because tests queried `input type="search"` as a textbox instead of its searchbox role. Those selectors were corrected. A later measured-heading assertion then exposed the CSS specificity issue described above. Final results count only corrected runs, not failed attempts.

Screenshot evidence is under `test-results/legal-desk-verified/` and `test-results/legal-desk-intake-visual/`, with synthetic fixture identities/content. Requested zero/one/draft/action/many states and Services/reader views are captured by the responsive client suite; Trust intake is captured separately.

Final dark-mode directory captures, after the contrast correction, are under `test-results/legal-desk-dark-final/`. Visually inspected desktop, tablet and mobile examples, including empty/draft/active/multiple agreements, Services, guided intake and document review. Final protected-path diff returned no backend/shared/auth/API/package changes; whitespace checks passed (Git line-ending notices only).

## Remaining limitations and release boundary

- Tests mock the API and never start the backend/migrations or write production data. Live email, payment checkout, actual customer service metadata and real authorization integrations still require approved staging smoke testing.
- No new image/network dependency was introduced. Existing overall bundle-size advisory remains; this redesign does not solve the project's pre-existing bundle splitting needs.
- Manual screen-reader testing, real-device keyboards, Safari/Firefox, 200%/400% zoom and every content/state/theme permutation were not exhaustively verified. Automated roles, keyboard focus, reduced-motion, dark theme, 320px supporting-page width and three main viewport checks are not WCAG certification.
- Competitor research is visual/content review, not user interviews, authenticated competitor onboarding or measured conversion testing. No claim is made that “premium” is objectively certified by passing tests.
- Existing Will beneficiary field-definition inconsistency remains outside this UI-only scope.
- If the firm publishes no services, the page truthfully shows guidance rather than inventing a catalog. The homepage catalog is composed after personal overview/draft resolution; the persistent Services destination remains available during personal overview errors.
- No deployment or database configuration is required by this code change. No deployment was performed. Rollback is a normal frontend revert/redeploy; there is no data migration to reverse.
