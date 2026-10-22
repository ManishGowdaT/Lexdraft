# Partner intake builder — presentation refinement

## Inspection findings

`PartnerIntakeBuilder.tsx` contains the whole builder. Its host, `PartnerClientCatalogManager.tsx`, supplies the agreement selector and listing/intake tabs; that host stays unchanged.

Current presentation problems: tall cards repeat configuration text and consume roughly three rows per input; remove/reorder controls lack a consistent action column; counts, notices and toolbar compete with the main task; selected/excluded columns have equal width despite very different content; preview is separated from save/publish; nested borders and multiple text lines make large lists hard to scan.

## Plan

1. Refine the local header, status and next-step guidance. Use restrained navy, white and slate with semantic green/amber status accents.
2. Replace tall field cards with compact aligned rows: title/context, concise policy badges, required setting and a consistent action cluster. Keep configuration details available through disclosure; preserve every existing control and label.
3. Give selected fields more desktop width, quiet the excluded panel, clarify section headers/counts and empty states. Keep search/filter controls together and preserve native section/group disclosure.
4. Consolidate preview, save and publish in one sticky action area; retain the exact authorization, approval and disabled conditions. Make notices compact and actionable without hiding safeguards.
5. Add builder-scoped CSS only, including dark mode, focus states and mobile layouts. Test all-nine field-builder flows, keyboard dialogs, desktop/tablet/mobile layout and representative contrast; capture screenshots and inspect them.

Scope: builder component, its local stylesheet, directly related UI tests and this document. No changes to selection helpers, discovery, schemas, backend services, client UI, generators, autofill or other layouts. Existing in-progress changes from earlier requests are retained.

## Implementation completed

- Compact field rows replace tall cards. Required settings and reorder/remove controls align consistently; full configuration remains accessible in Field details.
- Selected fields receive more desktop space. Selected/excluded sections, counts, search and filters have a clearer hierarchy; mobile uses local, high-contrast panel tabs.
- Legal-review authorization and protected-control notices remain available with quieter presentation. Existing safeguards and selections are preserved.
- Preview, Save draft and Save & Publish share a sticky responsive action area with next-step guidance.
- Builder-scoped styles cover dark mode, focus states, narrow screens, bounded list scrolling and larger mobile icon targets.

### Files for this refinement

- `src/components/client-intake/PartnerIntakeBuilder.tsx`
- `src/components/client-intake/PartnerIntakeBuilder.css`
- `tests/e2e/client-ui/partner-field-builder.spec.ts`
- This report and `docs/evidence/partner-intake-visual-refinement/` screenshots.

### Verification

- Production build (TypeScript and Vite): passed. Existing large-bundle warning remains outside this task's scope.
- Builder Playwright suite: **45 passed**, covering all nine agreements across desktop, tablet and mobile; selection, restore/removal dependencies, authorization, saved exclusions, publication payloads, errors, filters and reflow.
- Existing catalogue/request Playwright regressions: **15 passed**.
- Six scoped unit suites: **127 passed**, covering builder selection, discovery, authorization, prefill, guided entries and presentation.
- Final screenshot-specific rerun: **3 passed**. Desktop light/dark and mobile screenshots visually inspected and retained below.
- Scoped lint, intake source parity check and diff whitespace check: passed.
- Representative text and active mobile tab contrast checked at >=4.5:1. Layout checks include 360, 390, 768, 820, 1024 and 1440px widths.

Screenshots: [Desktop light](evidence/partner-intake-visual-refinement/desktop-light.png), [Desktop dark](evidence/partner-intake-visual-refinement/desktop-dark.png), [Mobile](evidence/partner-intake-visual-refinement/mobile-light.png).

### Limits

Browser verification used mocked API fixtures; no live database or deployed environment was exercised. Representative accessibility checks are not a full screen-reader audit. No backend was started, migrations run or deployment performed. Earlier unrelated working-tree changes were retained without modification by this refinement.
