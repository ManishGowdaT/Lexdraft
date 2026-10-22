# Client agreement intake UX — implementation record

21 October 2026. Plan saved before code changes in `CLIENT_AGREEMENT_FORM_UX_IMPLEMENTATION_PLAN.md`.

## Implemented phases

1. Added `intakePresentation.ts`: a pure view model built from contiguous, currently active, published section runs. Published field order, schema objects and answers are not mutated. Progress is explicitly answered-input counts, not legal completeness.
2. Extended `IntakeFormFields.tsx` with opt-in compact rendering. Client fields use responsive columns; groups and long text use full width. Repeated entries have keyboard-operable native disclosures, person/value summaries, stable existing row identities, protected removal and focus management. Validation opens affected rows, marks controls and links existing help/error text. Partner previews keep the default expanded layout.
3. Added `ClientIntakeWorkspace.tsx`: desktop section navigation, tablet/mobile section picker, focused headings, contact step, docked navigation/save/review controls and answered/unsaved state. Updated `ClientAgreementIntakeForm.tsx` to use the workspace and grouped review with edit-section links. API/validation feedback is focused and scrolled into view. Reload resets presentation state. Read-only answers, revision history, correction and retry paths remain available.
4. Added `IntakeActionBar.tsx`: viewport-docked actions measured to the form width, with ResizeObserver-based height reservation so controls remain visible without covering final fields.
5. Added scoped `client-intake.css`, publication-derived synthetic fixtures, unit tests and a frontend-only browser configuration/spec. Existing client primary-action styling is reused to avoid dark-label/dark-background conflicts from the client theme.

## Scope boundaries

No backend, Prisma model/migration, source agreement definition, field mapping, requirement, public-validation rule, API route or payload shape was modified. Existing manual private save, expected revisions, unsaved guards, active-only submission filtering and same-attempt idempotency remain in the parent handlers. Conditional values remain in editable/draft state when hidden; only the existing active-answer function filters the submitted copy. Source parity verification covers all nine agreements.

Only client intake components are redesigned; Services cards, unrelated client pages, partner assignment and document generation remain unchanged. Shared renderer additions default to expanded preview behavior.

## Test design and reproduction

Unit tests: `tests/unit/clientIntakePresentation.test.ts`, plus existing discovery, prefill and authorization suites. Public fixtures are built with the actual discovery, selection validation and public projection functions; synthetic complete answers pass both the unchanged frontend and backend validators before fixtures are written. Fixtures omit fields that cannot be published because of locked dependencies, exactly as publication requires.

```powershell
npx vitest run tests/unit/clientIntakePresentation.test.ts tests/unit/clientIntakeDiscovery.test.ts tests/unit/clientIntakePrefill.test.ts tests/unit/clientIntakeAuthorization.test.ts
```

For deliberate fixture regeneration, set `CLIENT_INTAKE_WRITE_UI_FIXTURES=true` only for the presentation test command; generated files are synthetic, with no customer data.

Run a frontend-only Vite server on `127.0.0.1:5174`, then:

```powershell
npx playwright test --config=playwright.intake-ui.config.ts
```

The browser spec intercepts every API request. It never starts a backend, applies migrations or writes staging/customer records. Desktop is 1440×1000; tablet 820×1180; mobile 390×844. Coverage includes all nine agreement selections, section switching/focus, private save/resume, missing-value review, complete valid submissions, repeated Trust/Gift/Sale parties, collapsed row retention, stable row IDs, removal, save failure, retries, conditional Sale payment references, correction revision payloads and read-only history. Screenshots are written to Playwright's test output for complex forms.

## Final verification results

- **75/75 browser tests passed** in the final run across desktop, tablet and mobile, including assertions that save/review actions remain inside the viewport.
- **61/61 unit/regression tests passed** across presentation, discovery, prefill and mocked authorization.
- Frontend TypeScript, scoped lint, diff whitespace and all-nine-agreement source parity checks passed.
- Production frontend build passed. Vite reports a large-chunk warning; bundle splitting is outside this form-only change.
- Desktop, tablet and mobile screenshots were inspected, including repeated-party layouts, validation and docked actions.

## Existing limitation found during inspection

The current generated Will descriptor declares `will:beneficiaries` as a **text** control even though it has object-collection metadata and child fields. Both existing validators and the renderer follow that declared control. This UI change deliberately does not reinterpret it as a repeater or change its transported value. The source discovery adapter needs a separately reviewed correction, new source fingerprint/publication and compatibility handling before structured client beneficiary collection can be claimed. The nine-agreement browser coverage validates the current published contracts, not an assumed corrected Will contract.

Browser tests use synthetic published selections and mocked persistence. They do not prove live database concurrency, real customer documents, translated content, all possible partner selections, all browser/screen-reader combinations or PDF/Word rendering. Document generation and export code were not touched.
