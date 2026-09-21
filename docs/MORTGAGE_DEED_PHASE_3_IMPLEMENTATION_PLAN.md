# Mortgage Deed Phase 3 Implementation Plan

## Objective

Plan a deterministic Mortgage Deed HTML compiler that accepts only `MortgageWizardState` and returns a complete source-derived HTML document. The preview and later persisted/generated document must use this same compiler output. Phase 3 covers document composition, source wording, escaping, canonical/repeated values, layout rules, and compiler tests; it does not build the wizard UI or connect generation to the backend.

## Renderer choice and fidelity warning

This plan follows the HTML-compiled architecture explicitly named in the pasted Mortgage Deed plan. That choice conflicts with `MORTGAGE_DEED_IMPLEMENTATION_SPEC.md`, which directs the feature to fill the approved six-page PDF master and prohibits rebuilding it as HTML. The user-provided plan must be treated as a deliberate renderer deviation from that spec, not as a pixel-equivalent implementation.

An HTML document can preserve fixed wording and provide a live form preview, but dynamic text and browser pagination may reflow. It cannot promise the approved PDF's exact line breaks, occurrence rectangles, or six-page layout. Phase 3 must report rendered page count and any material layout difference. It must keep the four boundary rows together in sequence; it must not claim they remain on original PDF page 6 unless visual rendering proves that result.

The renderer decision remains a gate for executing this plan. If the approved-master PDF layout is still a hard requirement, stop before implementing the HTML compiler and replace this plan with a PDF-overlay compiler plan.

## Phase 0/1/2 findings that shape this phase

- The sanitized and field-marked Mortgage Deed references are six A4 pages. The corrected aligned DOCX moves the full boundary list to page 6. The DOCX itself could not be visually rendered in this environment, but both supplied PDFs were visually reviewed.
- `mortgage_deed_field_map.json` defines 37 required canonical inputs and 51 source occurrences. Repeated occurrences are not separate wizard state.
- The source has no witness-name inputs. The fixed `WITNESSES:`, `1.MORTGAGOR`, and `2.MORTGAGEE` labels stay fixed.
- Phase 1 added `src/types/mortgageDeedWizardTypes.ts`; Phase 2 added `src/config/agreements/mortgageDeedConfig.ts`. The Phase 2 validation rules and month-input policy are implemented and tested.
- The existing Gift Deed compiler is `src/utils/GiftDeedCompiler.ts`. Its CSS is currently a private constant in that file; there is no exported shared Gift Deed stylesheet/helper module. Do not modify Gift Deed to extract one. Mortgage Deed should own its compiler and CSS so this feature does not change existing templates.
- The spec names `mortgage deed(2).docx`, not present in Downloads. Phase 0 reviewed the supplied corrected aligned DOCX text and the sanitized PDF. This discrepancy must remain visible in source wording QA.

## Repository changes planned

Create:

- `src/utils/MortgageDeedCompiler.ts`
- `src/utils/mortgageDeedStyles.ts` (only if separating the Mortgage-specific CSS makes the compiler easier to review; otherwise keep a private `css` constant in the compiler, matching the current Gift Deed file organization)
- `tests/unit/MortgageDeedCompiler.test.ts`

Do not change Gift Deed, Release Deed, the shared renderer, app routing, backend services, seed data, document schema, or any other agreement workflow. Do not copy the source PDF/DOCX into application assets or embed party/property examples in defaults.

## Source wording and document structure

Use the corrected aligned DOCX text as the transcription companion and the sanitized PDF as the approved visual reference. Where extracted text has encoding artifacts, compare the rendered PDF image and DOCX text; do not convert extraction artifacts into legal edits. Before compiler implementation, make a clause-by-clause transcription checklist from the complete source. Copy fixed text exactly, including case, punctuation, spelling, connectors, and clause order. Do not paraphrase, silently repair grammar, renumber, or omit source content.

The compiler output must contain these source sections in order:

1. Centered title: `SIMPLE MORTGAGE-DEED`.
2. Execution statement with canonical execution day, month, and year.
3. Mortgagor identity block: title, name, relation type/name, occupation, age, multiline address, and fixed MORTGAGOR definition.
4. Mortgagee identity block: fixed `In favour of` and `2.` lines, title, name, relation type/name, occupation, age, multiline address, and fixed MORTGAGEE definition.
5. Definition recital, verbatim.
6. Property ownership recital with property number, property name, and location.
7. Property acquisition recital with acquisition mode.
8. Borrowing-purpose recital with purpose and the separate numeric/words loan amount.
9. Fixed `NOW THIS DEED WITNESSETH` text and consideration paragraph, retaining all fixed connectors and the source's principal amount occurrences.
10. Repayment and interest covenant with the canonical loan amount, due date, interest rate/day/month, installment day, and repeated principal references.
11. Mortgage security, redemption/release, default/sale, and cost clauses with exact source text and only their mapped canonical values.
12. Insurance covenant with insurance cover amount, followed by the fixed insurance claim clause.
13. `SCHEDULE`, `(Mortgaged under this deed)`, property number, and measurement.
14. Boundary block with the fixed labels/colons and four canonical values in East, West, South, North order.
15. Market value numeric/words, fixed Karnataka Stamp Act Article 34(b) sentence, execution close, and fixed witness/role labels.

The complete source clauses must be transcribed from the inspected reference, not generated from shortened summaries in this plan. Before acceptance, compare every fixed clause against the supplied source text inventory and report any spelling or punctuation mismatch rather than silently correcting it.

## Compiler contract

Implement a pure function:

```ts
export function compileMortgageDeed(state: MortgageWizardState): string;
```

Requirements:

- Deterministic output: the same state always returns byte-identical HTML.
- Return a complete HTML document with UTF-8 metadata, a clear Mortgage Deed title, and a stable root marker such as `data-mortgage-deed-template="mortgage-deed"`.
- Escape every user-supplied value (`&`, `<`, `>`, quotes, and apostrophes) before inserting it into text content. Never interpolate raw values into markup or CSS.
- Empty values render as visibly blank placeholders in the live preview; never render `undefined`, `null`, `NaN`, debug IDs, occurrence labels, or sample values.
- Preserve one semantic source per canonical field. Reuse the same `property.number`, `loan.amountNumeric`, and `loan.amountWords` wherever repeated in the deed. Keep market-value numeric/words distinct from principal amount values.
- Keep `mortgagee.relationType` a single canonical value even though its field map has two adjacent marked rectangles. Render it once in the source line; do not expose another input or duplicate semantic text.
- Render each party address as one canonical multiline value with safe line breaks. Never create four state values to mimic the four marked PDF address-line boxes.
- Use the existing `MORTGAGE_FIELD_STATE_PATHS` contract or explicit typed accessors; do not recreate the 37-field map in renderer-specific state.
- Do not generate amount words from numeric amounts, calculate legal dates that are not user-provided, add witness names, or introduce legal text not in the source.
- Do not silently shrink text to force a fixed page count. Use normal line wrapping and report pagination changes. If a source-derived content block cannot fit without collision, surface a compile/validation issue for later UI handling instead of clipping it.

## HTML layout plan

- Build a paper-like A4 preview with readable serif typography, source-derived headings and spacing, and print styles. The HTML remains responsive in the preview pane.
- Use semantic sections/paragraphs for fixed clauses and identifiable spans only for mapped values. IDs/classes must be internal implementation details and must not appear as visible field labels.
- Keep the four boundary rows in one logical block using `break-inside: avoid` / `page-break-inside: avoid` and preserve their source sequence. If their values exceed available space, flag overflow instead of splitting/overlapping the rows.
- Keep schedule heading, property details, boundaries, and market value in a cohesive schedule block. Use browser page flow; do not position values at PDF coordinates in this HTML path.
- Preserve all original fixed legal wording and order. Any HTML pagination/line-wrap difference from the 6-page master is an intentional renderer deviation and must be explicitly recorded with rendered evidence.
- Do not claim that Gift Deed CSS is shared. Reuse safe escaping/composition patterns by analogy only; keep Mortgage styles isolated and avoid edits to `GiftDeedCompiler.ts`.

## Canonical value mapping

Use every canonical value as listed here; all repeated text derives from the same state property:

| Canonical value | Compiler uses |
|---|---|
| `execution.day/month/year` | Execution statement and any exact source repetition |
| `mortgagor.*` | Mortgagor identity block |
| `mortgagee.*` | Mortgagee identity block |
| `property.number` | Ownership recital and Schedule |
| `property.name/location/acquisitionMode` | Ownership, acquisition, and security clauses where mapped |
| `loan.purpose` | Borrowing-purpose recital |
| `loan.amountNumeric/amountWords` | Borrowing, consideration, repayment, redemption and repeated principal clauses as identified in the field map |
| `repayment.dueDate` | Repayment covenant |
| `interest.rate/day/month` | Interest covenant |
| `repayment.installmentDay` | Installment covenant |
| `insurance.coverAmount` | Insurance covenant |
| `property.measurement` | Schedule measurement line |
| `property.boundaryEast/West/South/North` | Corresponding fixed boundary labels |
| `property.marketValueNumeric/Words` | Market value sentence |

No separate field should be created for a repeated occurrence. The full 51-occurrence to canonical-ID mapping remains traceable in the supplied field map; the compiler consumes canonical values and does not depend on PDF occurrence coordinates.

## Test and visual-verification plan

Add focused `tests/unit/MortgageDeedCompiler.test.ts` using synthetic, clearly fictional values only. Cover:

- Complete HTML shell and stable Mortgage Deed root marker.
- Exact section order and presence of every fixed clause/heading from the source-derived checklist.
- Escaping of HTML-special characters in names, addresses, purpose, and boundaries.
- No `undefined`, `null`, `NaN`, debug field IDs, `INPUT n.n` markers, or sample defaults in empty-state output.
- Each canonical field is inserted in its proper source position; repeated property/principal uses reflect the same input values.
- Separate numeric and words values for loan amount and market value; changing numeric values does not produce/alter words.
- Mortgagee relation type is inserted only once semantically; there are no witness-name controls/content.
- Four boundary labels and values are in East/West/South/North order inside one logical boundary container.
- Determinism and no mutation of the passed state.
- Normal and intentionally long synthetic names, addresses, loan/market amounts, measurements, and boundaries do not collide in rendered output. Values wrap or the compiler reports a safe-fit issue; the code must not shrink text silently.

Render the compiled normal and long-value HTML in a browser/HTML-to-PDF QA harness at print scale. Inspect every rendered page. Record page count and compare the text/section sequence to the six-page PDF. Confirm no collisions, missing clauses, split boundary block, or sample/debug content. This visual rendering checks the HTML design only; it does not demonstrate integration with the app's final PDF path, which belongs to later phases.

Run:

```powershell
npm run typecheck
npx vitest run tests/unit/MortgageDeedTypes.test.ts tests/unit/MortgageDeedConfig.test.ts tests/unit/MortgageDeedCompiler.test.ts
```

Do not run seed, DB migrations, live generation, email, partner/client review, signing, or full workflow tests in Phase 3.

## Acceptance criteria

- Compiler function is pure, deterministic, escaped, and consumes the Phase 1 state model.
- The complete deed structure and all fixed legal clauses appear in source order; no clause was paraphrased or silently corrected.
- All mapped canonical values appear where required; repeated values derive from one state property; amount-in-words remain independent inputs.
- The field map's 37 canonical inputs are all represented; no witness-name, sample-data, or occurrence-marker fields are introduced.
- Empty compiler output contains no undefined/null/debug text.
- Four boundaries remain one grouped East/West/South/North block in visual QA, with no label/value overlap.
- Normal and long synthetic inputs are rendered and inspected; pagination differences from the approved PDF are recorded. No pixel-identical or six-page claim is made unless the visual evidence proves it.
- Focused tests and frontend TypeScript check pass.
- No changes are made to existing agreement workflows or shared renderer behavior.

## Stop point

## Phase 3 execution record

Implemented in `src/utils/MortgageDeedCompiler.ts` with focused tests in `tests/unit/MortgageDeedCompiler.test.ts`.

- The compiler emits a standalone A4-flowing HTML deed, consumes the Phase 1 state, safely escapes user values, keeps numeric and words amounts independent, groups boundaries East/West/South/North, and includes no witness-name inputs.
- Fixed clause wording follows the corrected aligned DOCX, including source typos and punctuation; no legal wording was silently corrected. The unmarked “situated at” gap in the ownership recital was not assigned an invented field; the canonical location is inserted at the mapped security-clause occurrence.
- `npm run typecheck` passed.
- Focused Phase 1–3 Vitest run passed: 3 files, 18 tests (including the 37-field compiler coverage added during Phase 3 closeout).
- Browser print rendering was attempted with the installed Playwright browser but the browser process could not launch (`spawn EPERM`). Therefore page count, per-page visual inspection, long-value collision inspection, and boundary-block pagination are not verified. This remains a Phase 3 visual QA limitation.
- No app routes, shared renderer, database, seed data, or other agreement workflows were changed.

This completes the Phase 3 compiler implementation, but does not complete browser visual QA and does not authorize Phase 4. The selected HTML architecture can reflow and is not claimed to match the formal six-page PDF master pixel-for-pixel. Any later integration must preserve this limitation unless the project returns to the PDF-master architecture.
