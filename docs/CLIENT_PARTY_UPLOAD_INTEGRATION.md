# Client party upload integration

## Scope

Expose the existing shared document upload/review flow beside the published client party inputs, including newly added entries. Reuse OCR extraction and relationship-name corrections; do not change agreement definitions, published selections, database schemas, or submitted answer formats.

## Implementation

- Repeating people show a compact Upload action in the entry list or active entry heading, with the person's scope and entry number in its accessible name.
- Single-person fields (Will testator) show Upload beside the first published input for that person rather than in a separate top-level panel.
- Client Lease parties and Trust trustee rows use the intake's existing stable `_rowId`; legacy wizard restrictions no longer incorrectly block those client rows.
- House Rental retains string-array answers and collects only the existing name input. Its temporary OCR projection uses a selected index plus SHA-256 snapshot token. Draft extraction verifies the saved snapshot; applying verifies that the live list has not changed. Corrections support unsaved entries under the existing owned NEEDS_INFORMATION request boundary.
- The existing general document upload remains available for non-party fields. Per-person upload always requires review; existing answers require deliberate selection and overwrite confirmation.
- All endpoint ownership, organization, editable-state, publication and field-selection checks remain in place. No migration, new environment variable, or data backfill is required.

## Verification

Automated service tests cover every registered scope across all nine agreements, unpublished scalar fields, stale snapshots, and unsaved correction entries. Browser tests cover all nine client forms, responsive layouts, selecting a second person, overwrite cancellation/confirmation, saving/resuming, review, submission, and correction workflows. Final test results are reported with the completed change.

Final results: 44 browser checks passed across the full run and targeted reruns; 84 focused unit/service checks and 29 document-extraction checks passed. Frontend production build, backend typecheck, and diff whitespace check passed. Desktop and mobile screenshots were visually inspected. Initial cold-start timeouts were rerun successfully; the keyboard test was updated to include the new accessible Upload action in tab order. Browser API/OCR responses were mocked; no database records were changed by verification.
