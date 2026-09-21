# Mortgage Deed Phase 4 Implementation Plan — Wizard UI

## Objective

Build the Mortgage Deed authoring wizard UI around the Phase 1 canonical state, Phase 2 field configuration/validation, and Phase 3 HTML compiler. Keep the 37 canonical values editable through seven configured sections, preserve entered state while navigating, and display the compiled deed preview from the first step onward.

Phase 4 builds only the component. Routing, Document Generator cards, task-template pickers, template registration, save/submit actions, server persistence, and any other workflow integration remain later phases.

## Architecture and fidelity boundary

This plan follows the HTML wizard direction in the pasted implementation plan and the selected architecture documented in Phase 3. It conflicts with the supplied `MORTGAGE_DEED_IMPLEMENTATION_SPEC.md`, which requires filling the approved six-page PDF master. The component will preview the HTML emitted by `compileMortgageDeed`; it must not be described as a PDF-master preview or as pixel-identical to the six-page approved PDF.

Phase 3 browser print QA is still incomplete because Playwright could not launch its browser (`spawn EPERM`). The wizard can integrate the compiler, but this phase must not claim verified print pagination, long-value fit, or boundary-block pagination. Keep this limitation visible in the implementation record and address visual QA when a supported browser/rendering environment is available.

## Phase 4 scope

### In scope

- Add `src/components/agreements/MortgageDeedWizard.tsx` as a Mortgage-only component.
- Initialize local state from a deep copy of `DEFAULT_MORTGAGE_STATE` so nested edits do not mutate the exported default.
- Render the seven sections, field labels, control types, choices, help text, and required indicators from `MORTGAGE_WIZARD_SECTIONS`.
- Implement immutable updates using each question's typed `statePath`, converting numeric controls to numbers and empty numeric controls to `null`.
- Validate on Continue and before navigating directly to a later section; preserve state when moving backward or forward.
- Recompile with `compileMortgageDeed(state)` on state changes and show its `srcDoc` in a read-only sandboxed iframe from step one onward.
- Provide a balanced form/preview layout at desktop size and a usable stacked or toggled preview on narrow screens.
- Keep labels human-readable. Field-map IDs may be used internally for state, errors, keys, or testing, but must not be displayed to users.
- Keep the four boundary controls separate, both party addresses multiline, and repeated fields represented once in the form.

### Out of scope

- App route registration or route changes (`App.tsx`); these are Phase 5.
- Document Generator cards, guided-template lists, task assignment picker, or lawyer workflow entry points; these are Phase 6.
- Seed/template registration or database changes; these are Phase 7.
- Generation, draft saving, partner review submission, client/matter selection, task linking, persistence, or content sanitization changes; these are Phase 8 and later lifecycle work.
- PDF-master drawing, coordinate overlays, edits to the Mortgage compiler's legal wording, and changes to Gift Deed, Release Deed, or shared workflow behavior.

## Repository findings

- `src/types/mortgageDeedWizardTypes.ts` defines the nested canonical state and blank defaults.
- `src/config/agreements/mortgageDeedConfig.ts` defines seven sections and all 37 canonical fields. Its current questions are marked required, with field-specific options and validation rules where applicable. The final `review` section has no editable questions and is informational.
- `validateMortgageSection` and `validateMortgageWizardState` already exist. Do not add a duplicate UI validator or change the validation policy in this phase.
- `src/utils/MortgageDeedCompiler.ts` exports `compileMortgageDeed(state)` and produces the live HTML document.
- `src/components/agreements/GiftDeedWizard.tsx` provides the current controlled-form, section navigation, iframe, and visual layout reference. Its save/client/task logic is explicitly not to be copied into this Mortgage-only UI phase.
- The project does not currently include React Testing Library or a DOM test environment. Do not add a new dependency solely for this component phase without first proving it is necessary; extract and unit-test any pure state-path/update helper if component interaction testing is unavailable.

## Target files

Expected changes:

- `src/components/agreements/MortgageDeedWizard.tsx`
- `tests/unit/MortgageDeedWizard.test.ts` only if pure typed UI helpers are extracted and can be meaningfully tested in the current Vitest environment
- `docs/MORTGAGE_DEED_PHASE_4_IMPLEMENTATION_PLAN.md` execution record after implementation

Read-only references:

- `src/components/agreements/GiftDeedWizard.tsx`
- `src/config/agreements/mortgageDeedConfig.ts`
- `src/types/mortgageDeedWizardTypes.ts`
- `src/utils/MortgageDeedCompiler.ts`

Do not edit `App.tsx`, `DocumentGenerator.tsx`, `LawyerWorkbench.tsx`, `GiftDeedWizard.tsx`, shared wizard types, server services, Prisma schema/seed, or existing agreement routes in this phase.

## UI design and interaction requirements

### State and field binding

- Use `structuredClone(DEFAULT_MORTGAGE_STATE)` (or a complete typed factory) for a fresh nested state instance.
- Read each question with its `statePath`; update exactly that nested leaf immutably. Do not cast every nested question to a top-level key as the Gift Deed wizard does.
- Keep string fields as strings. Convert age, loan amount, insurance amount, and market value controls to finite numbers as the user enters them; map a cleared number input to `null`. Do not store `NaN`.
- Date controls use the configured `YYYY-MM-DD` value directly. Execution day/month/year remain independent fields; preserve the month string rather than normalizing it.
- Render `select` options from config, including the source-approved title and relation choices. Do not add options or preselect a choice.
- Render `textarea` controls for both addresses. Keep newline input in the one canonical address value.
- Use one control per canonical ID. Do not add repeated controls for property number, loan amount, amount words, market values, or the two marked mortgagee relation-type rectangles.
- Show the configured `required` status. Do not invent optional fields or optionality.

### Seven-section navigation

Render sections and labels in the exact order from `MORTGAGE_WIZARD_SECTIONS`:

1. Execution Details
2. Mortgagor Details
3. Mortgagee Details
4. Property & Ownership
5. Loan & Repayment
6. Property Schedule
7. Review / Preview

- Back remains available after the first section and never discards values.
- Continue validates the current section and stays in place on errors with a readable message beside each invalid field.
- Direct selection of a later section validates all earlier sections before moving forward. Previously completed sections remain reachable.
- Identify the first invalid section and focus/scroll it into view where practical. Clear a field's visible error when that field is edited; recompute section errors when navigating.
- The final Review / Preview section is a local read-only confirmation surface. It may summarize the deed inputs and explain that the live HTML preview is beside it, but it must not add save, submit, client, matter, or task controls.
- The top-level Back action may return to the existing Document Generator tab, matching the current wizard convention; it must not require this phase to register a route.

### Live HTML preview

- Call `compileMortgageDeed(state)` through `useMemo` or an equivalent state-driven update.
- Place the resulting HTML in an iframe's `srcDoc`; do not render compiled HTML via `dangerouslySetInnerHTML` or allow editing inside the preview.
- Start the preview on Execution Details and update it after every canonical value change, including multiline addresses, numeric fields, and each boundary.
- Use an iframe title such as “Live Simple Mortgage Deed Preview”. Keep iframe scripts disabled with a restrictive sandbox; compiler output must not require script messaging for core display.
- On large screens, show the form and preview side by side, with separate scroll regions so the surrounding app remains usable. On smaller screens, stack the preview below the form or provide a clearly labeled preview toggle; do not silently remove the preview.
- The compiler's A4 HTML may reflow. Do not imply that the live HTML preview has the approved PDF's exact page count or layout.

### Accessibility and responsive behavior

- Associate every visible label with its input using stable internal IDs and `htmlFor`.
- Include required markers in accessible text, not just color. Associate inline errors with controls using `aria-describedby` and set `aria-invalid` when appropriate.
- Make tab buttons keyboard-operable, expose the selected step (`aria-current` or suitable tab semantics), and keep button focus visible.
- Ensure horizontal section navigation can be reached on narrow screens and the iframe remains scrollable without clipping the application shell.
- Use the existing project theme tokens/patterns where practical; keep Mortgage-specific behavior local to this component.

## Implementation sequence

1. Confirm the seven config sections, state paths, field types, validation rules, and compiler API against the current source. Treat Phase 2 as the source of truth; do not recreate the field list in JSX.
2. Add the isolated Mortgage Deed wizard component with deep-initialized nested state, typed path reads/updates, field rendering, section navigation, and inline validation.
3. Add the HTML preview surface driven by the current compiler output. Check that the iframe is present on the first step and remains synchronized after edits and navigation.
4. Add the local read-only final review surface and ensure no persistence or task APIs are imported/called.
5. Add unit coverage for any extracted pure state-path helper. If a supported interactive DOM/browser environment is available, cover the UI behaviors listed below without installing unnecessary dependencies.
6. Run `npm run typecheck` and focused Mortgage type/config/compiler tests. Inspect the diff to confirm the change is limited to the new Mortgage UI, focused tests, and this execution record.
7. Perform a browser check when an available supported browser is accessible. Verify first-step preview, one text update, one numeric update, address newlines, boundary updates, invalid Continue behavior, direct future-section validation, state retention, and the narrow-screen layout. If the browser launch restriction recurs, report the precise limitation and do not claim visual verification.

## Verification checklist

- All seven configured sections render in source order with human-readable labels.
- All 37 canonical fields have exactly one visible control each; review has no editable controls.
- Required indicators and config-provided help text/options are correct.
- The two address controls are multiline; numeric/date/select controls use the expected types; boundaries remain four separate inputs.
- Loan numeric/words and market numeric/words remain separately editable; repeated PDF occurrences do not create duplicate controls.
- No witness-name fields, sample defaults, field-map IDs, occurrence marker text, save/submit actions, or backend workflow calls appear.
- Live preview exists on step one and reflects representative text, number, address, and boundary edits.
- Continue and direct navigation enforce configured validation; Back/forward navigation retains nested state.
- Preview and wizard remain usable at desktop and narrow viewport sizes; no claim of PDF-master fidelity is made.
- `npm run typecheck` and focused Mortgage Deed unit tests pass.

## Acceptance criteria

- The component is isolated to the Mortgage Deed and uses existing state, config, validation, and compiler contracts.
- All seven sections render; the preview is visible from step one and updates with current state.
- The 37 canonical values are represented once as controls, with no duplicate repeated-value fields or witness-name controls.
- Required fields, inline errors, forward navigation, and state retention behave as planned.
- The final step is review-only; no document generation, saving, review submission, or task workflow is implemented.
- Focused checks pass, and the execution record states whether browser verification succeeded.
- No existing agreement flow or shared renderer behavior changes.

## Stop point

## Phase 4 execution record

Implemented in `src/components/agreements/MortgageDeedWizard.tsx` with the pure nested-state helpers in `src/utils/mortgageDeedWizardState.ts` and focused helper coverage in `tests/unit/MortgageDeedWizardState.test.ts`.

- The UI renders the seven configured sections and all 37 canonical controls from the Mortgage configuration, with human-readable labels, configured choices/help text, required indicators, inline validation, and separate boundary inputs.
- Nested updates are immutable. Numeric values are finite numbers or `null`; text and date inputs preserve their configured value format. Both addresses use multiline controls.
- Forward and direct later-section navigation validate earlier fields; Back preserves values. The final Review / Preview section is read-only and contains no save, submit, client, matter, or task actions.
- The compiled HTML is memoized from current state and shown in a sandboxed iframe. It is present alongside the form on desktop, with a preview toggle on narrow screens. Preview HTML is not described as the approved PDF layout.
- No route, template entry point, backend, shared renderer, or other agreement workflow was changed.
- `npm run typecheck` passed. Focused Mortgage Deed tests passed: 4 files, 21 tests. `git diff --check` passed.
- Browser interaction and responsive visual inspection were not performed; the current Playwright browser cannot launch in this environment (`spawn EPERM`). This does not verify the display behavior in a running app.

Phase 4 component work is complete subject to browser visual verification. Phase 4 does not authorize Phase 5 routing or navigation entry points. The Phase 3 HTML-versus-PDF fidelity limitation remains in force.
