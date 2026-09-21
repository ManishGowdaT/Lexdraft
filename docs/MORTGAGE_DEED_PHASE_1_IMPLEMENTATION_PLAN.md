# Mortgage Deed Phase 1 Implementation Plan

## Objective

Add an isolated TypeScript state contract for the Simple Mortgage Deed wizard. The contract will represent every canonical field in `mortgage_deed_field_map.json` once, keep repeated document occurrences derived from those values, and default to blank values. Phase 1 does not build a wizard, renderer, compiler, PDF overlay, route, template registration, or database change.

## Architecture decision and boundary

Phase 0 identified conflicting source directions:

- `MORTGAGE_DEED_IMPLEMENTATION_SPEC.md` and the marked field map specify a six-page A4 PDF master with exact occurrence positions, fixed legal wording, and no HTML reconstruction.
- The pasted complete plan specifies a Gift Deed / Release Deed style HTML compiler instead.

This phase is deliberately renderer-neutral. The canonical state and its field-ID mapping can be used by either architecture without modifying shared compiler contracts. Phase 1 must not add HTML-specific field markup or PDF-specific drawing/coordinate logic. The renderer decision remains a gate for later implementation phases; the approved source PDF remains the only visual source verified in Phase 0.

## Repository changes planned

Create one file:

- `src/types/mortgageDeedWizardTypes.ts`

Do not edit Gift Deed, Release Deed, other agreement types, shared document types, application routing, seeds, server code, PDFs, or legal text. Do not copy any source values or client/property sample data into defaults.

### Dedicated model

Define dedicated Mortgage Deed interfaces, independent of Gift Deed types:

```ts
interface MortgageExecution {
  day: string;
  month: string;
  year: string;
}

interface MortgageParty {
  title: string;
  fullName: string;
  relationType: string;
  relationName: string;
  occupation: string;
  ageYears: number | null;
  address: string;
}

interface MortgageProperty {
  number: string;
  name: string;
  location: string;
  acquisitionMode: string;
  measurement: string;
  boundaryEast: string;
  boundaryWest: string;
  boundarySouth: string;
  boundaryNorth: string;
  marketValueNumeric: number | null;
  marketValueWords: string;
}

interface MortgageLoan {
  purpose: string;
  amountNumeric: number | null;
  amountWords: string;
}

interface MortgageRepayment {
  dueDate: string;
  installmentDay: string;
}

interface MortgageInterest {
  rate: string;
  day: string;
  month: string;
}

interface MortgageInsurance {
  coverAmount: number | null;
}

interface MortgageWizardState {
  execution: MortgageExecution;
  mortgagor: MortgageParty;
  mortgagee: MortgageParty;
  property: MortgageProperty;
  loan: MortgageLoan;
  repayment: MortgageRepayment;
  interest: MortgageInterest;
  insurance: MortgageInsurance;
}
```

Export `DEFAULT_MORTGAGE_STATE` with every string set to `''` and every numeric field set to `null`. Do not add witness-name state. Do not generate amount-in-words from numeric amounts. Keep the interest rate a string because the field map classifies it as text; numeric validation and formatting policy belong to the later configuration/renderer phases.

### Canonical field identity and mapping

Export a literal `MORTGAGE_CANONICAL_FIELD_IDS` list and derive `MortgageCanonicalFieldId` from it. It must contain exactly the 37 field IDs in the source JSON. Add an exhaustive typed ID-to-state-path binding for those fields so the underscore IDs in JSON map explicitly to the camelCase state shape, for example:

| Field-map ID | State path |
|---|---|
| `execution.day` | `execution.day` |
| `mortgagor.full_name` | `mortgagor.fullName` |
| `mortgagee.relation_type` | `mortgagee.relationType` |
| `property.boundary_east` | `property.boundaryEast` |
| `loan.amount_numeric` | `loan.amountNumeric` |
| `repayment.due_date` | `repayment.dueDate` |
| `insurance.cover_amount` | `insurance.coverAmount` |
| `property.market_value_words` | `property.marketValueWords` |

The full binding must cover all 37 IDs with no missing or duplicate keys. The binding identifies canonical semantic values only; it must not duplicate the 51 PDF occurrences as inputs or introduce occurrence-specific state. Occurrence-to-position handling is intentionally deferred until the renderer is selected.

### Canonical versus repeated/derived values

- `property.number` is one canonical value; its recital and Schedule uses share that value.
- `loan.amountNumeric` and `loan.amountWords` are distinct canonical values, as required by the field map. Repeated numeric and written principal occurrences reuse those same two values.
- `property.marketValueNumeric` and `property.marketValueWords` are separate canonical values; neither is a loan amount alias.
- The four boundary values remain independent canonical fields.
- `mortgagee.relationType` is one canonical value even though its marked source line has two mapped rectangles.
- Party address lines are not independent state fields; the address is one canonical multiline string per party.
- The source provides no witness-name blanks. Signature role labels remain fixed source content and are not state properties.

## Implementation sequence

1. Re-read the field map IDs and types from the supplied JSON; use the Phase 0 occurrence inventory as a cross-check.
2. Add the dedicated nested TypeScript interfaces and the blank `DEFAULT_MORTGAGE_STATE`.
3. Add the literal 37-ID catalog and exhaustive typed binding to the canonical state paths. Keep this file free of renderer, UI, storage, and shared document-contract imports.
4. Add a focused unit test file, `tests/unit/MortgageDeedTypes.test.ts`, covering field-ID completeness, unique binding keys, blank/null defaults, and absence of witness-name controls. Compare the exported ID list to an expected field-ID-only fixture (no coordinates or document values) derived from the reviewed JSON. Do not make CI tests depend on the developer's Downloads path; never embed values from the field-marked document.
5. Run frontend TypeScript checking and only the focused Mortgage Deed type-contract test. No seed, database, email, PDF generation, or workflow action is part of this phase.

## Acceptance criteria

- `MortgageWizardState` is dedicated and does not extend or modify Gift Deed or shared wizard types.
- Every one of the map's 37 canonical IDs resolves to exactly one state path; none is omitted or duplicated.
- Repeated occurrences remain occurrence metadata, not additional state fields or controls.
- `DEFAULT_MORTGAGE_STATE` contains no sample values and no witness names.
- `loan.amountNumeric` is never converted into `loan.amountWords` by this model.
- The four boundary fields are distinct; property number, loan amount, and market value follow the canonical/derived rules above.
- The field map JSON is not rewritten, and no renderer decision is encoded in these types.
- Frontend typecheck and focused unit test pass.
- No unrelated workflow or legal wording changes.

## Known issues to carry forward

- The PDF-master versus HTML-compiler conflict remains unresolved. Before the first renderer implementation phase, record the selected architecture explicitly. Do not treat this Phase 1 model as user approval for either renderer.
- The implementation spec refers to `mortgage deed(2).docx`, which was not found in Downloads during Phase 0; the available corrected aligned DOCX and sanitized PDF were reviewed instead. This filename discrepancy remains in the Phase 0 trace.
- Corrected DOCX visual comparison remains unavailable because LibreOffice `soffice.exe` is not installed/on PATH in this environment. Phase 0 visually inspected both six-page PDFs.

## Phase 1 execution record

Implemented the isolated state contract in `src/types/mortgageDeedWizardTypes.ts` and added focused coverage in `tests/unit/MortgageDeedTypes.test.ts`.

- The state model has blank string defaults and `null` numeric defaults, with no witness-name fields.
- The 37 exported canonical IDs and their 37 state-path bindings were compared directly with `mortgage_deed_field_map.json`: no missing, extra, or duplicate IDs or paths were found.
- Repeated PDF occurrences remain outside the state model; no compiler, renderer, route, registration, server, or other agreement files were changed for Phase 1.
- `npm run typecheck` passed.
- `npx vitest run tests/unit/MortgageDeedTypes.test.ts` passed: 1 test file, 4 tests.

The PDF-master versus HTML-compiler decision remains unresolved and is still a gate before renderer implementation. Phase 1 is complete; Phase 2 requires its own plan and explicit user approval.
