# Lease Agreement Phase 4 Implementation Plan

## Scope and stop gate

Implement the guided Lease Agreement UI in `src/components/agreements/LeaseAgreementWizard.tsx`. Follow the interaction and save/review shape of `src/components/agreements/GiftDeedWizard.tsx`, using the Phase 2 config, Phase 1 nested state/defaults, and Phase 3 compiler.

This phase builds the component and its local interaction only. Do not add the permanent App route, Document Generator card, task picker entry, template seed, or backend sanitizer/content-bypass changes; those are later phases. Do not modify Gift Deed, Release Deed, SPA, House Rental, Agreement of Sale, or Manual DOCX Selection.

The Phase 4 stop gate is: all seven tabs render; live preview reflects every edit from the first tab; optional values render without gaps or `undefined`; payment/witness repeaters work; same-person witness warnings appear; real screenshots show the required states; `npx tsc --noEmit` passes. Stop for the user's next `PROCEED` before Phase 5.

## Existing patterns and Lease-specific differences

Gift Deed currently provides the useful pattern: context-backed wizard state, config-driven tabs, per-tab validation, `useMemo` compilation, split form/preview layout, iframe height messages, client/matter selectors, and Save Draft / Save & Submit actions.

Lease needs nested path access because its state is grouped under `execution`, `lessor`, `lessee`, `premises`, `term`, `financials`, `utilities`, and `schedule`. Implement typed `getLeaseValue` and immutable `setLeaseValue` helpers for dotted scalar IDs. Do not flatten Lease state to imitate Gift Deed or change Gift Deed's component.

Two configured question IDs are structured collections, not scalar inputs:

- `financials.payments`: render a payment repeater with amount, payment method, and date controls per stable installment id.
- `witnesses`: render a name repeater with zero to two entries.

The component must special-case these IDs and not pass either array to a text input. The Review / Preview tab intentionally has no questions; its content is the compiled document, validation feedback, client/matter selection, and save actions.

## Component state and updates

1. Read `clients`, `matters`, `tasks`, `selectedTaskId`, `currentUser`, `theme`, `generateDocument`, `submitDocumentForReview`, `setSelectedDocumentId`, `setSelectedTaskId`, `setActiveTab`, and toast/client-creation helpers from `useApp()` as needed.
2. Initialize with a copy of `DEFAULT_LEASE_STATE` so edits never mutate the exported default. Start on tab index zero with an empty validation map.
3. If a task is already selected, prefill its client/matter exactly as Gift Deed does; do not let the draft change an assigned task's client or matter.
4. Use immutable nested updates. When updating a repeater entry, replace only the matching item by stable `id`; add and remove actions preserve all other state.
5. Keep Payment installment `amount` as a number when the input has a valid numeric value and as `''` while blank. Never store `NaN`, stringify a number into a sample, or renumber ids when deleting rows.
6. The default payment list is empty. Show a clear empty state and Add Payment button; adding the first blank row lets the required repeater be completed. Allow removing rows back to zero so the validator can display the required payment issue.
7. Witnesses may be added until there are two. Disable or hide Add Witness at two, and permit removing a witness back to zero. The validator remains the final guard if state is ever initialized with excess entries.

## Seven-tab rendering

Render the labels and order from `LEASE_AGREEMENT_WIZARD_TABS`:

1. **Execution Details** — execution date control.
2. **Lessor Details** — name, optional relation line, age, multiline address, optional mobile.
3. **Lessee Details** — name, optional relation line, age, multiline address, optional mobile.
4. **Premises & Lease Terms** — multiline premises address/composition, lease years, occupation date.
5. **Financial Terms** — canonical total amount, amount in words, variable payment rows, fixed Utilities Clause 4 include/omit switch.
6. **Schedule & Witnesses** — building description, two measurements, four boundaries, optional 0–2 witness names.
7. **Review / Preview** — compiled preview, current validation summary, client/matter selectors, Save Draft and Save & Submit buttons.

Use the control type from question metadata for ordinary inputs (`date`, `number`, `textarea`, `checkbox`, or text). Use the label, required flag, placeholder, and help text from configuration. Each visible input needs an associated `<label>`, and invalid fields should expose their error with `aria-invalid` / `aria-describedby`.

Keep optional relation/mobile controls visible but mark them optional. A blank optional field must remain blank in state and not create a validation error. Compiler behavior decides whether the legal output omits a line or retains a fixed label.

## Validation and navigation

- Use `validateLeaseAgreementState` from config; do not duplicate its date, age, amount, requiredness, or length rules in the component.
- Implement a `validateTo(endTabIndex)` helper parallel to Gift Deed. It validates all configured questions through the target tab and associates nested repeater issues with their parent repeater control.
- Direct navigation to a later tab validates preceding tabs first; Continue validates the current tab before advancing. Back is always available.
- Map issue paths such as `financials.payments.<id>.date` to the matching row/control so the user can identify and fix the specific entry. Map `witnesses.<id>.name` to the right witness row.
- Revalidate or clear only the edited field's issue when its value changes. On Save, validate every tab and move to the first tab containing an issue.
- The Preview tab itself has no input questions. Reaching it runs validation through Schedule & Witnesses and displays a clear list of remaining issues; it must not pretend an invalid draft is ready to save.

## Live preview

- Compute `const html = useMemo(() => compileLeaseAgreement(state), [state])` at the component top level so every keystroke/add/remove/toggle recompiles the document.
- Set the iframe's `srcDoc` to that exact HTML. Do not debounce the legal text update or compile a separate save-only version.
- On desktop, show the preview beside the current tab's form from the first step onward. On narrow screens, keep a visible Preview toggle/panel available from every step and show the full preview by default on Review / Preview.
- Listen for the compiler's `lexdraft-iframe-height` message and accept it only when `event.source` is the current iframe's `contentWindow`; clamp the height to a sensible minimum. Remove the listener on unmount.
- Use the iframe title `Live Lease Agreement Preview`. Screenshot proof must demonstrate a value entered on the first tab changing the preview without moving to Review.

## Repeaters and optional-person warning

### Payments

- Render each row with `Amount`, `Payment method`, and `Payment date`; allow any number of rows.
- Add/remove controls use stable IDs, do not bake row positions into data-field values, and show a visible 1-based row label that recomputes after removal.
- Validate per-row feedback at the field and repeater levels using the dotted issue paths.
- The compiler numbers entries by current display order, independent of their stable IDs.

### Witnesses

- Render `Witness 1` and `Witness 2` rows with name inputs only; witnesses are optional.
- Normalize names only for comparison: trim, collapse repeated whitespace, and compare case-insensitively. If a witness name matches either Lessor or Lessee full name, show a non-blocking warning beside that witness. Do not alter the entered value and do not treat this warning as a validator error.
- Do not warn for blank values or partial name matches; the requested safeguard is an exact normalized name match.

## Save actions and phase dependency

Keep the final-tab client/matter and Save Draft / Save & Submit interaction aligned with Gift Deed. Enforce client/matter selection and assigned-task consistency. Save the exact current compiler result as `__content__` together with the structured state; serialize nested state values according to the existing `generateDocument` variable type. On success, select the new document and open `document_editor`, matching Gift Deed.

The permanent route, Lease template registration, and server-side guided-content bypass/sanitization are not completed until Phases 5, 7, and 8. Therefore Phase 4's screenshot/type checks must not be presented as proof that Save Draft persists correct Lease HTML. Full save/reopen verification remains Phase 8. Keep errors from a missing/unregistered template explicit in the UI.

## Screenshot proof without permanent routing

Phase 4 requires screenshot evidence, while the durable App route is scheduled for Phase 5. Mount the new component temporarily through a small dev-only harness or a temporary local route, capture the required screenshots, then remove that temporary entry before Phase 4 is complete. Do not leave a hidden permanent route, alter Gift Deed routing, or claim a screenshot from another wizard as Lease proof.

Capture real browser screenshots showing:

1. The Lease wizard on Execution Details with an initially blank live preview and seven visible tab labels.
2. An execution date entered on the first tab, with that value immediately visible in the preview.
3. Financial Terms with at least four editable payment entries and the utilities switch.
4. Utilities off with the preview showing Clause 3 followed by continuously numbered Clause 4 and no utilities wording.
5. Optional relation/mobile/witness values blank, with no `undefined`, empty relation paragraph, or optional-field validation error.
6. A witness name matching the Lessor or Lessee and the non-blocking warning displayed.
7. Review / Preview showing the current compiled agreement, validation summary, client/matter/save controls.

Screenshots must be from the running local app/harness after actual interaction, not mockups or placeholders. Label the temporary harness or any unavailable app data honestly. Remove the temporary harness after capture and verify that only the planned Lease wizard file remains changed by Phase 4.

## Phase 4 completion report

Report the component path, the seven rendered tabs, the nested state/repeater behavior, witness warning behavior, and exact `npx tsc --noEmit` result. Link or show each required screenshot and name the UI state it proves. State clearly that persistence and backend sanitization remain unverified until their later phases. Do not start Phase 5 before the user sends `PROCEED`.
