# Will Phase 4 Implementation Plan — Wizard UI

## Purpose

Build the interactive Will wizard component that edits `WillWizardState`, follows the six-section configuration, and shows a live preview from the Phase 3 `compileWill` output starting on the first step. Preserve wizard state while moving between steps, make beneficiary/guardian interactions clear, and prevent forward navigation past incomplete required sections.

The pasted implementation plan defines this phase as the Wizard UI component. App routing, Document Generator entry, task-template picker, template registration, and persistence remain later gated phases.

## Phase numbering and requirements

The Will spec calls Phase 3 “Typed Will state and validation,” while the pasted phased plan calls Phase 3 “Document Compiler.” Phases 1–3 completed to date follow the pasted plan. The specification's validation requirements have not yet been implemented, and the Phase 4 wizard needs them for forward validation. This plan includes implementing the Will-only state validator as a UI prerequisite, without changing shared validators or agreement flows. Document that numbering difference; do not imply Phase 3 validation was already completed.

The Will spec requires a PDF-master renderer, but the pasted plan deliberately selected HTML. Phase 4 will display the current HTML compiler output as such; do not label it a PDF preview or claim master fidelity.

## Target files

Expected Will-only changes:

- `src/components/agreements/WillWizard.tsx` — form, navigation, repeater interaction, and preview surface.
- `src/utils/willValidation.ts` — `validateWillState` plus typed validation issues, unless repository conventions favor keeping this small Will-only validator in the Will configuration module. Avoid adding validator code to generic shared question types.
- Existing `src/config/agreements/willConfig.ts` — adjust only if the UI integration reveals a concrete typed schema mismatch; preserve its one-source-of-truth role.

Read-only references:

- `src/types/willWizardTypes.ts`
- `src/config/agreements/willConfig.ts`
- `src/utils/WillCompiler.ts`
- `src/components/agreements/GiftDeedWizard.tsx` and `src/components/agreements/ReleaseDeedWizard.tsx` for wizard and iframe-preview patterns.

Do not edit shared wizard types or styles just to accommodate Will-only nested/repeater behavior. Do not change other agreement files, source documents, field map, or the compiler except to correct a verified Will-only integration defect.

## User experience

### Six-step flow

Render these six tabs in the same order and with the same labels as `WILL_WIZARD_TABS`:

1. Execution Details
2. Testator
3. Beneficiary / Guardian
4. Will Recitals
5. Schedule Property
6. Review / Preview

Keep state in the wizard component and preserve it when users move backward/forward. Initialize from a deep copy of `DEFAULT_WILL_STATE`; never mutate the exported default or nested objects in place. Use controlled inputs. The last step can show a read-only confirmation summary; the compiled HTML preview remains visible throughout the flow.

### Forward validation

- Previous/back navigation is always available (except at the first step).
- Continue validates fields in the current step and stays on that step with clear, inline messages when invalid.
- Direct tab clicks to a later step must validate every preceding step before navigating. Earlier completed steps remain revisitable.
- Provide a concise summary/toast for the first invalid field and focus or scroll it into view where accessible.
- Do not submit, save, create documents, or call backend APIs in this phase.

Implement a Will-only `validateWillState` covering the supplied spec's applicable rules:

- Required execution date and place; strict valid calendar date in the canonical `YYYY-MM-DD` format consumed by the compiler.
- Required testator identity components, positive whole-number age, and non-empty multiline address.
- At least one beneficiary row; required name, relationship, and positive whole-number age per row.
- Keep minor status explicit and never infer it from age. When a row is marked minor, display that row's guardian fields. Do not mark optional guardian fields required unless a source-approved legal rule requires that; record the current map's optional status.
- Required child/background, property acquisition, and beneficiary enjoyment recital inputs; guardian appointment is visible only if at least one beneficiary is marked minor. Do not invent or insert starter legal wording.
- Required property description and four boundary values.
- A selected pronoun profile before continuing past Testator; never infer it from title/salutation and never expose three separate pronoun controls.
- Any maximum length only where an approved limit exists. Do not invent character caps from PDF span dimensions; HTML can reflow and PDF-fit constraints do not apply to this HTML branch.

Keep validation pure and side-effect free. Do not move legal validation into JSX event handlers or alter the Phase 2 configuration to encode unrelated product behavior.

### Beneficiary repeater

- The initial Phase 1 state has an empty list; on wizard initialization, create one blank row to satisfy the Phase 2 configured minimum while leaving the exported default immutable.
- Add/remove rows using stable IDs with no personal data. Preserve input values when rows are added or removed; renumber in compiler output based on current order.
- Do not allow removing the last row if the config says at least one is required.
- Each row includes full name, relationship line, age, and an explicit minor checkbox.
- Show only that row's guardian inputs when its `isMinor` flag is true; clearing the flag must not delete entered guardian values without an explicit UX decision. Prefer retaining hidden values during edits, but ensure validation and compilation ignore them while the row is not minor.
- Make clear that additional beneficiaries are an HTML product generalization; the field map defines only the first indexed occurrence and does not authorize more PDF coordinates.
- Do not expose witness controls.

### Recitals and pronoun selection

- Render four separately labeled textareas bound to the four recital state fields.
- Keep inputs blank by default unless the user later supplies approved starter wording. Do not put source sample text or invented legal language in placeholders.
- Keep guardian appointment recital hidden unless `hasMinorBeneficiary(state)` is true. If the predicate becomes false, hide it without erasing user text.
- Present one explicit, understandable profile selection needed for the attestation's “her/his” terms. Explain that it determines the wording used in the document; do not tie it automatically to the selected title. Require a choice before leaving the Testator step.
- No pronoun output fields appear in the form; `compileWill` supplies all three occurrences.

### Live preview

- Call `compileWill(state)` through `useMemo` or equivalent memoization using the current state. The live preview must exist on step one and update on every relevant edit, including nested guardian changes and repeater add/remove.
- Show the compiled HTML in a sandboxed iframe `srcDoc`, using the pattern and resize handling that fits current project conventions. Keep the preview read-only; do not use editable DOM injection or `dangerouslySetInnerHTML`.
- Set a descriptive title such as “Live Will Preview” and provide an accessible text/status cue that it updates from the current form.
- Keep form and preview side by side on wide screens and usable on narrow screens (stack or provide a clear preview toggle). Avoid hidden overflow that clips long legal content.
- Ensure the preview safely displays multiline values and hostile markup as text. The compiler owns escaping; the iframe should not enable scripts.
- Do not inject the supplied field-marked PDF sample, claim PDF-master rendering, or compare HTML pagination as if it were the source PDF.

### Save/review actions

- Do not implement Save Draft, Submit for Review, client selection, matter selection, backend requests, or task actions. Those depend on later lifecycle phases.
- Step six is a local read-only review/confirmation surface. Any save buttons are added only in the phase that integrates the document lifecycle.

## Validation and content decisions that remain unresolved

- The four variable recital blocks have no approved starter text. The UI can accept approved matter-specific content, but Phase 4 must not satisfy this by inventing defaults.
- Source sample beneficiary representation includes a `Kum./Sri.` honorific and guardian age, but the field map and current state do not model a separate beneficiary honorific or guardian age. The UI must not invent those values; report this gap and request source/product resolution before claiming full source parity.
- It is unresolved whether guardian details and/or guardian appointment recital become required when a minor row exists. Respect the current map's optional field status until an approved legal rule is provided; do not silently turn the optional field into a required legal clause.
- The configuration describes a multi-beneficiary repeater; additional occurrences remain unsupported by the PDF field map.
- The renderer conflict (HTML plan versus PDF-master spec) is unchanged.

## Implementation sequence

1. Review Gift Deed/Release Deed wizard patterns, Will types/config/compiler, current app styling tokens, and available accessibility helpers. Keep all implementation Will-specific.
2. Implement pure `validateWillState` and typed issues. Cover step grouping and cross-field minor/guardian rules without creating legal clause defaults.
3. Implement `WillWizard.tsx` with immutable state updates and one blank beneficiary row on initialization; render questions from `WILL_WIZARD_TABS` or a dedicated Will renderer that correctly handles nested paths and repeater rows.
4. Implement Previous/Continue/tab navigation, first-invalid feedback, and state retention.
5. Add guardian row show/hide behavior and global guardian recital visibility, retaining hidden values but excluding them from compilation while not applicable.
6. Add testator profile selection and ensure all three derived pronoun spans update through the compiler.
7. Add the live sandboxed `srcDoc` preview from `compileWill(state)` on every step and responsive layout.
8. Add the read-only Review / Preview summary with no persistence action.
9. Verify the real browser behavior for first-step preview, each input type, row add/remove/renumbering, conditional display, navigation errors, state retention, narrow layout, escaped text, and both pronoun profiles. Use synthetic test values only; no source sample data.
10. Run `npx tsc --noEmit` and report actual command output. Do not run database or backend lifecycle operations.
11. Stop after the UI component and validator. Report changed paths, completed interaction checks, typecheck result, limitations, and unresolved source/legal decisions. Wait for the user's next `PROCEED` before Phase 5.

## Acceptance and stop gate

- The Will wizard displays all six configured steps without changing unrelated templates.
- Entered state survives navigation; forward validation blocks incomplete steps and points to actionable errors.
- The beneficiary collection has a usable initial row, stable add/remove behavior, and correct per-row minor/guardian visibility.
- The guardian recital appears only when at least one beneficiary is minor; hidden text is retained but omitted from compilation when no longer applicable.
- Testator pronoun profile is a single required selection; derived pronouns update together and are not separate form fields.
- The live HTML preview is visible from step one and refreshes from the same state used by the form; it is not described as a PDF preview.
- No sample details, witness inputs, invented legal language, save/API calls, or unrelated agreement edits are introduced.
- Browser interaction checks and TypeScript check are reported with actual evidence; no live persistence/lifecycle claims are made.

## Explicit exclusions

- No App route or navigation entry, Document Generator card, or task-assignment picker work (later phases).
- No template seed or organization registration.
- No server generation/bypass/sanitizer changes, database writes, document Vault persistence, review, client approval, or signature flow.
- No change to the PDF master, field map, or renderer architecture.
- No witness fields, sample data, guessed recital defaults, title-based pronoun inference, or unapproved data fields.
- No edits to other agreement flows or shared wizard abstractions unless a separate approved phase requires them.
