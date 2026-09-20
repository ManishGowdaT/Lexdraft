# Trust Deed — Phase 4 Implementation Plan: Wizard UI Component

## Goal

Build the interactive Trust Deed wizard component with all seven configured sections and a live document preview visible from the first step. Editing a field should update the preview immediately through `useMemo` and `compileTrustDeed`.

## Current foundations

- State and blank defaults: `src/types/trustDeedWizardTypes.ts`
- Seven-section question configuration: `src/config/agreements/trustDeedConfig.ts`
- HTML compiler and accounting-period guard: `src/utils/TrustDeedCompiler.ts`
- UI pattern reference: `src/components/agreements/GiftDeedWizard.tsx`

Phase 4 adds the component only. App route wiring is Phase 5; generator/workbench navigation is Phase 6; seed/template registration is Phase 7; server handling is Phase 8. Do not add navigation or persistence as part of this component phase.

## Planned file

Create `src/components/agreements/TrustDeedWizard.tsx`.

The component should:

- Keep a local `TrustWizardState` initialized from a deep clone of `DEFAULT_TRUST_STATE` so edits cannot mutate the exported constant.
- Read the seven steps from `TRUST_DEED_WIZARD_TABS`; show the current step number and title, a tab/step navigation bar, Back, and Continue controls.
- Render question groups and controls from the typed Trust Deed configuration, rather than maintaining a second field list in JSX.
- Compile the full document with `useMemo(() => compileTrustDeed(state), [state])` and show it in a persistent live-preview iframe beside the fields from Step 1 onward.
- Listen for the compiler's `lexdraft-iframe-height` message only when `event.source` matches the current preview iframe; clean up the listener on unmount.
- Render the final Review / Preview step even though it has no input groups. Explain that the live complete deed is visible in the preview pane. Do not implement a Save/Submit action in this phase.

## State path and control handling

Configuration uses stable nested paths (for example `author1.fullName`) and fixed one-based slot identifiers. The component must resolve and update those paths against the Phase 1 state contract:

- Nested scalar paths update only their target leaf while preserving sibling state.
- Slot paths such as `trusteeSignatures.3.name` target the record whose `slot` is `3`, not raw array index 3. Create/update at most one record per slot; keep blank optional trustee names empty or omit their record. Never add/remove arbitrary slots.
- Witness values always update exactly slots 1 and 2.
- `date`, `textarea`, `text`, and `number` controls use the appropriate input widgets. Numeric fields convert empty input to the zero placeholder and parse finite values without storing `NaN`.
- The two fixed witness fields and five fixed trustee signature fields remain visible; trustee fields are optional. No Add/Remove repeater controls are shown.
- Derived author signature names never appear as form inputs. Their live preview values remain derived by the compiler from author full names.
- For the accounting-period question, honor its `readOnly`/`staticText` metadata: show the approved standard wording as read-only and do not expose an off toggle while no approved alternate exists. If compiler issues are present, show a clear inline message instead of silently generating unsupported wording.
- The form should display required markers based on config. Any step gating should validate the current/prior steps without duplicating legal rules in the component; if more detailed validation is needed, keep it local and aligned with configured field IDs.

## Preview and interaction behavior

- The live preview is available immediately on the Execution Details step and remains visible while switching among all seven sections.
- Changes to execution date, author fields, corpus, trust setup, governance values, or witness/trustee slots cause the compiled preview to refresh on the next render.
- Initial blank state must produce a valid preview with visible empty spans/lines, not `undefined`, `null`, or placeholder/sample data.
- The preview panel should have its own scroll area; the input pane should scroll independently. Retain a responsive fallback for narrow screens where the preview can be opened below or after the form without removing it.
- Do not add client/matter assignment, save/submit actions, document creation, or route behavior; these depend on later phases.

## Screenshot proof

The phase plan requires screenshot evidence for live recompile behavior. Since application routing is intentionally Phase 5, capture it from a temporary local preview harness that mounts the component without changing `src/App.tsx` or production navigation. The evidence should show:

1. The first step with the preview already visible.
2. A field edited and the corresponding value reflected in the preview.
3. The fixed trustee/witness fields and final Review / Preview step available.

Keep only the screenshot evidence needed for review; remove temporary harness files after capture. Do not treat a static screenshot of the source code as proof of live behavior.

## Scope boundaries

Included:

- The new Trust Deed wizard UI component and its state/update/render behavior.
- Live `useMemo` compilation and preview iframe sizing.
- Component-level navigation across seven sections and configured form controls.
- Required screenshot evidence.

Excluded:

- `src/App.tsx` route changes (Phase 5).
- Document Generator, Lawyer Workbench, Employee Dashboard, or Template Studio entry points (Phase 6).
- Template seed/registration, backend sanitization/preservation, persistence, Vault/editor, review, and PDF delivery (Phases 7–9).
- Changes to Gift Deed, Release Deed, Will, Lease, or other workflows.

## Implementation sequence

1. Add `TrustDeedWizard.tsx` with local cloned state and typed config/compiler imports.
2. Implement state path resolution/update for scalar and fixed-slot fields; keep all arrays constrained to their defined slots.
3. Render every configured step/group/question, including read-only accounting wording and the field-free review step.
4. Add persistent live preview, `useMemo` compilation, iframe height reporting, and independent scrolling.
5. Add keyboard-accessible labels, tab buttons, disabled Back/Continue states, and inline compiler/config errors.
6. Run `npx tsc --noEmit` and review the component diff; do not change unrelated files to accommodate unrelated errors.
7. Use a temporary local preview harness to capture the required live-update screenshot, then remove the harness.
8. Verify the screenshot and document the interaction evidenced; do not begin App routing.

## Acceptance criteria

- All seven sections render and can be navigated.
- The live preview is visible from Step 1 and recompiles on every state change through `useMemo`.
- A captured UI screenshot demonstrates that editing a field changes the corresponding preview text.
- Five optional trustee signature inputs and two witness inputs remain fixed-count, with no repeaters.
- Author signature names are derived only and are never editable.
- Accounting-period wording is read-only until an approved alternate is configured; the compiler guard remains visible if state is invalid.
- No save/submit, routing, or server behavior is added.
- `npx tsc --noEmit` passes.

## Stop point

After the component, screenshot proof, type check, and diff review are complete, report the paths and findings. Stop and wait for the user's explicit `PROCEED` before beginning Phase 5 routing.
