# Client intake guided-entry implementation

## Audit and design decisions

Plan saved before application changes: `CLIENT_INTAKE_GUIDED_ENTRY_PLAN.md`.

The previous disclosure-per-row pattern allowed every incomplete entry to open simultaneously. Validation repeated that expansion. Section steps alone therefore did not solve cognitive load, discoverability or finding incomplete people. The new client-only architecture uses a compact collection summary and exactly one editor body per collection.

## Changes

- `GuidedIntakeEntries.tsx`: top-level add control, bounded entry list, named edit/remove controls, current-entry heading, unfinished counts, previous/next entry navigation, done/finish-later workflow and private-save explanation. Populated removal confirms before deleting that row. New/opened entry headings receive focus; explicit checks focus the first invalid input. Changes are announced with a polite live region. Closed editors retain parent answers.
- `IntakeFormFields.tsx`: compact repeaters delegate to the guided component; existing expanded partner previews remain available. Original scalar/object transport and `_rowId` creation are retained. No entry ordering is changed.
- `intakePresentation.ts`: entry readiness is derived from the original client validator using root/row condition context. Container row-count errors are not assigned to each individual entry. This is UI status only, never a replacement for final validation.
- `ClientIntakeWorkspace.tsx`: visible unfinished section counts, semantic section-readiness progressbar, next-section destination and find-next-unfinished navigation. Private draft and final-send language is explicit; correction wording does not promise unavailable draft actions.
- `ClientAgreementIntakeForm.tsx`: answer review initially expands the first section; remaining sections can be expanded individually with their existing Edit actions. Persistence and submission handlers are unchanged.
- Updated browser regression scenarios and new unit checks for entry status, conditions and data preservation.

## UX/accessibility coverage

Visibility of status: current section/current entry, unfinished counts, ready-for-review summaries and explicit save/submit distinction.

Recognition over recall: every row has a numbered summary and named edit control. Add/find controls precede the editor, and collection summaries have bounded scrolling independent of row count. Users can leave incomplete entries and return later.

Error recovery: review still uses the unchanged full validation. A new validation request opens only one unfinished editor, rather than every invalid row. Find-unfinished and check-entry controls focus an invalid input. Final review/submission, draft persistence, expected revisions, correction history and retry identity remain the original handlers.

Keyboard and semantics: native buttons/lists/fieldset/legend, named inline editor region, heading focus on entry changes, focus recovery after removal/close, `aria-current`, existing `aria-required`/`aria-invalid` and live announcements. The editor is inline, so keyboard focus is not trapped. No formal WCAG 2.2 AA certification or actual screen-reader session is claimed by automated semantics tests.

## Scope and remaining boundaries

No legal definitions, mappings, validation requirements, compiler/document formatting, API, database or unrelated role workflows were changed. Existing draft/answer objects remain parent-owned; editor selection/check state is presentation only. Current validated repeater limits remain authoritative.

The existing Will beneficiary text-vs-collection descriptor defect remains documented in `CLIENT_AGREEMENT_FORM_UX_IMPLEMENTATION.md`. It requires a separately reviewed source-contract change; this redesign does not reinterpret it or claim structured beneficiary coverage.

Automated browser checks use synthetic actual-publication fixtures and mocked APIs, not real staging writes. Tests cover all nine current published agreement contracts and representative conditional combinations, including Sale cash/non-cash references. They do not exhaust every possible partner selection, locale, condition permutation, maximum-100-row collection, browser, mobile OS keyboard or assistive-technology combination. Five/ten-entry scenarios establish many-row behavior within limits; explicit one/two-entry scenarios cover initial progression. No claim is made that legal validation or export layout was re-certified by this UI change.

## Verification results

- 84 intake browser tests passed across desktop (1440 × 1000), tablet (820 × 1180), and mobile (390 × 844), covering all nine published agreement contracts, drafts/resume, review/submission, corrections, conditional answers, retries, keyboard focus and one/two/five/ten-entry workflows.
- 15 related partner request page regression tests passed across the same three layouts.
- 64 unit tests passed across presentation, discovery, prefill, authorization and guided-entry suites.
- TypeScript checking, scoped lint, nine-agreement source parity, production build and diff whitespace checks passed. The build retains its existing large-bundle advisory.
- Desktop, tablet and mobile screenshots were visually inspected, including ten-entry collections. The collection list stays bounded while one entry editor is open; mobile actions remain available in the docked action bar.
- Browser API responses were mocked. No live database, migration, environment or production data changes were made. Real email/backend integrations and manual screen-reader certification were not part of these checks.

## Reproduction

```powershell
npx vitest run tests/unit/clientIntakeGuidedEntries.test.ts tests/unit/clientIntakePresentation.test.ts tests/unit/clientIntakeDiscovery.test.ts tests/unit/clientIntakePrefill.test.ts tests/unit/clientIntakeAuthorization.test.ts
npx playwright test --config=playwright.intake-ui.config.ts
```

Use a frontend-only Vite server at 127.0.0.1:5174 for browser checks. The dedicated configuration does not start backend services or migrations. Screenshots are in Playwright's local test output.
