# Party upload actions across all agreement wizards

## Scope and findings
- Releasee renders a legacy fallback row absent from the OCR discovery state.
- Sale, Gift, Mortgage, Trust, Will and SPA mount the shared upload panel above the wizard rather than beside each party.
- Lease party objects and House Rental scalar identity lines require staff-only adapters. Existing submitted answers, agreement definitions and generator formats must remain compatible.

## Implementation
1. Reuse one staff OCR controller through a wizard-local context and a compact party upload button. Place actions beside each party and witness heading, including newly added rows.
2. Materialize legacy object rows from existing field aliases in a temporary OCR state. Apply confirmed values back through those aliases; preserve edits and row identity, and reject deleted/changed rows.
3. Register Lease parties and Trust named signers with supported row adapters. Adapt House Rental's scalar party identity lines for staff OCR without changing its persisted string arrays or client intake contract.
4. Integrate all nine agreement wizards. Remove duplicate top-level upload panels. Keep task/category permissions, review, validation, overwrite confirmation, and document generation unchanged.
5. Verify discovery and apply behavior for every agreement, fallback rows, additional parties, row deletion and isolation. Run frontend/backend typechecks, focused tests, and responsive browser checks when available.

## Acceptance
- Each supported person entry exposes a small Upload action beside its heading.
- Releasee is available immediately, before typing into it.
- House Rental only fills its existing party identity input; it does not invent separate fields.
- No client publication prerequisite; each upload remains scoped to the chosen party and requires review.
- Existing data shapes and workflows remain compatible; no migration or deployment is performed.
