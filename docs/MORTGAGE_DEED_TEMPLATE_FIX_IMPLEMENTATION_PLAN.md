# Mortgage Deed Template Fix Implementation Plan

## Objective

Correct three user-reported Mortgage Deed issues:

1. Keep populated input values bold after draft save and document reopen.
2. Align the compiled deed with the corrected aligned DOCX and approved source layout, especially the party blocks and Schedule boundary rows.
3. Replace the hardcoded witness row text with editable Witness 1 and Witness 2 names.

This plan changes only the Mortgage Deed template, its editor handling, and focused verification. It does not alter other agreement workflows or unrelated legal wording.

## Current findings

- `src/utils/MortgageDeedCompiler.ts` wraps populated inputs in `.draft-var`; `shared/mortgageDeedStyles.ts` makes them bold and styles empty fields as normal-weight blanks.
- `src/components/editor/LegalDocumentEditor.tsx` recognizes Agreement of Sale, Release, Gift, SPA, Lease, Trust, and Will as canonical guided documents, but does not recognize Mortgage Deed. Mortgage content therefore falls through the generic fragment editor path on open. That path sanitizes it as a fragment, renumbers clauses, and does not load the canonical full-document stylesheet into the editing surface. This is the primary suspected cause of bold/layout changes after saving.
- The Phase 8 generation, save-draft controller, and reopen service now preserve the trusted Mortgage stylesheet and mirror canonical HTML under `variables.__content__`; the editor still needs its Mortgage canonical branch to complete that lifecycle.
- The Mortgage compiler currently uses justified paragraph text throughout, offsets party blocks, and renders `.boundary-value` as a separate block after the label. In the supplied screenshot, Schedule boundary labels, colons, and values fall on separate vertical lines. The corrected aligned DOCX keeps the four boundary entries together as individual label/value rows.
- The source DOCX ends with `WITNESSES:`, `1.MORTGAGOR`, and `2.MORTGAGEE`. The compiler hardcodes the last two rows. The user request now authorizes editable witness names even though the source contains no witness-name blanks.
- The corrected aligned DOCX was read for paragraph content and structure. Visual rendering was attempted but could not run because LibreOffice `soffice.exe` is unavailable on PATH. Phase 0 visually reviewed the supplied six-page sanitized and field-marked PDFs; use those alongside the corrected aligned DOCX as the layout references. Do not claim the DOCX itself was visually rendered in this environment.

## Scope and legal-text boundary

- Preserve every fixed Mortgage Deed clause and its order, punctuation, and wording, except the two requested witness rows: replace the fixed role strings `MORTGAGOR` and `MORTGAGEE` with the entered Witness 1 and Witness 2 names. Keep the `WITNESSES:` heading and `1.` / `2.` numbering.
- Add two application-only semantic fields: `witnesses.witness1Name` and `witnesses.witness2Name`. Do not rewrite the supplied source field-map JSON or imply these fields were present in the source PDF.
- Do not change the immutable source PDFs, shared sanitizers, other template compilers, template registration, task routing, database schema, or other agreement flows.
- Do not introduce automatic numeric-to-words conversion or sample names/default values.

## Implementation phases

### 1. Preserve canonical formatting through editor open and save

Target files:

- `src/components/editor/LegalDocumentEditor.tsx`
- `shared/mortgageDeedStyles.ts`
- `server/src/controllers/documents.controller.ts` (only if focused verification finds that the current mirror behavior needs adjustment)
- `tests/unit/MortgageDeedPersistence.test.ts` and a focused editor test if the current component test harness supports it

Changes:

1. Add Mortgage template ID/name/marker recognition using `MORTGAGE_DEED_HTML_POLICY` and `isCanonicalWizardHtml`.
2. Include Mortgage in `isCanonicalGuidedDocument`, canonical source selection, and canonical iframe editing. The editor must load the full sanitized document shell and trusted stylesheet, not pass it through `sanitizeHtml` or generic `renumberClauses`.
3. Ensure the editor's save action submits `documentElement.outerHTML` for Mortgage, just as it does for other canonical full-document templates.
4. Ensure saving mirrors the final sanitized HTML to `variables.__content__` while retaining the remaining Mortgage state variables. The server already has a Mortgage save-draft branch; keep that branch policy-scoped.
5. Keep the existing `.draft-var { font-weight: bold }` and `.draft-var.field-empty { font-weight: normal }` behavior through editor rendering, save, close, and reopen. Do not apply bold to fixed legal wording.
6. Confirm toolbar formatting and undo/redo do not accidentally strip the document-level Mortgage style policy or canonical root marker.

### 2. Match structure and alignment to supplied layout references

Target files:

- `src/utils/MortgageDeedCompiler.ts`
- `shared/mortgageDeedStyles.ts`
- `tests/unit/MortgageDeedCompiler.test.ts`
- `tests/unit/MortgageDeedPersistence.test.ts`

Changes:

1. Compare each compiler section against the corrected aligned DOCX paragraph order and the six-page source PDFs. Keep fixed legal text unchanged.
2. Rework the mortgagor and mortgagee blocks so short lines are left-aligned and fields remain adjacent to their labels. Avoid full justification inside identity lines, which can spread labels and blanks across the line.
3. Rebuild each boundary as one aligned row with a stable label, colon, and value column in East, West, South, North order. Do not render the value as a separate block under the label. Use a semantic row/grid or table layout with print-safe wrapping and no label overlap.
4. Match the source document's paragraph spacing, page padding, headings, and schedule alignment based on measured reference output; avoid arbitrary per-field vertical gaps.
5. Keep boundary entries together when possible. Long values may wrap within their value column without moving or covering labels.
6. Preserve populated input bolding and empty-field underline appearance in both preview and final rendered output.
7. Preserve exact trusted CSS identity through `MORTGAGE_DEED_HTML_POLICY`; update the trusted constant and compiler together so generation, editor save, and reopen accept the corrected styles.

### 3. Add editable witness names

Target files:

- `src/types/mortgageDeedWizardTypes.ts`
- `src/config/agreements/mortgageDeedConfig.ts`
- `src/utils/mortgageDeedWizardState.ts`
- `src/utils/MortgageDeedCompiler.ts`
- `src/components/agreements/MortgageDeedWizard.tsx`
- focused Mortgage type/config/compiler/wizard/persistence tests

Changes:

1. Add `witnesses.witness1Name` and `witnesses.witness2Name` to canonical app state, with blank defaults and no sample data.
2. Add two text inputs in a dedicated Witnesses step immediately before Review / Preview. Validate and serialize both values through the standard Mortgage state/compiler/save path.
3. Render the submitted names in the existing witness rows as `1. <name>` and `2. <name>`, retaining the fixed `WITNESSES:` heading and numbering. The hardcoded role words `MORTGAGOR` and `MORTGAGEE` must no longer appear as the two row values in generated documents.
4. Preserve blank state in the live preview until the user enters names. Decide validation as required fields: both witness names must be present to save, with inline errors and navigation back to the Witnesses section.
5. Treat witness fields as a new app-only extension; do not modify the supplied PDF field-map file or describe these as source-PDF fields.

## Verification plan

### Automated

- Run frontend and backend TypeScript typechecks.
- Extend Mortgage tests to confirm:
  - Witness fields default blank, validate, serialize, and compile in the correct order.
  - `WITNESSES:` and `1.` / `2.` remain; generated witness rows use entered names rather than hardcoded party labels.
  - Every populated `.draft-var` remains bold and each empty field remains normal-weight/underlined in the canonical stylesheet.
  - Mortgage is recognized as canonical by the editor path and canonical content selection uses the saved HTML rather than fragment sanitation/renumbering.
  - Full shell, marker, trusted CSS, legal wording, values, and aligned boundary row order survive generate → editor save → reopen sanitizer handling.
  - The stylesheet policy rejects tampered marker/CSS and sanitization still removes active script/event-handler content.
- Run the existing Mortgage suites plus Gift Deed, SPA, Lease, Trust, Will, shared canonical sanitization, and Manual DOCX regressions where present. Do not modify unrelated expected outputs to pass Mortgage.
- Run `git diff --check`.

### Visual and persistence QA

- Render the approved reference and generated Mortgage HTML/PDF at the same A4 print scale using an available browser/HTML-to-PDF renderer. If a DOCX renderer is available, render `MORTGAGE_DEED_CORRECTED_ALIGNED.docx`; otherwise use the corrected DOCX's extracted paragraph/run structure plus the supplied PDFs and state the rendering limit.
- Compare party blocks, covenant paragraph starts, Schedule title, all four boundary rows, market value, stamp-duty line, and witness rows. Inspect every output page for reflow, clipping, overlap, and bold-value retention.
- Populate fictional values, save a draft in a non-production tenant, close/reopen in the editor, and compare the displayed HTML and generated PDF to the pre-save preview. Do not use production client, property, or loan data for testing; do not run the destructive generic seed.
- If no non-production database or renderer is available, report that check as unavailable. Do not claim visual or real persistence verification without evidence.

## Acceptance criteria

- Populated inputs remain bold and empty inputs retain their blank-field appearance through draft save and reopen.
- Mortgage uses the canonical editor surface and does not lose its stylesheet, marker, document shell, or legal text in the editor.
- Party and Schedule alignment match the corrected aligned DOCX/source references as closely as the selected HTML rendering path allows; boundary labels, colons, and values align row-by-row without excessive gaps or overlap.
- Witness 1 and Witness 2 are editable wizard values and appear in the correct numbered rows; static `MORTGAGOR` / `MORTGAGEE` text is no longer emitted as witness names.
- The `WITNESSES:` heading and all unrelated fixed legal wording remain unchanged.
- Automated checks pass, and visual/database limitations are reported accurately.
- Other agreement workflows remain unchanged.

## Out of scope

- Changing the PDF-master versus HTML architecture decision or claiming exact six-page PDF fidelity.
- Editing legal clauses other than the two specifically requested witness row values.
- Partner review, client review, signing, or delivery workflow changes.
- Modifying the source PDF, corrected DOCX, or supplied field map.
- Any schema migration or production database operation.
