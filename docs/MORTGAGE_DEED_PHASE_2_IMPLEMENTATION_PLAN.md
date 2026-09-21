# Mortgage Deed Phase 2 Implementation Plan

## Objective

Create a dedicated Mortgage Deed wizard configuration that groups the 37 canonical state fields into the six source-data sections and a final Review / Preview section. Define readable labels, question/control metadata, field-map identity, and deterministic validation without adding UI or choosing a document renderer.

## Architecture boundary

Phase 0 identified a conflict between the PDF-master implementation specification and the pasted HTML-compiler plan. Phase 1 intentionally created renderer-neutral types. Phase 2 remains renderer-neutral: the configuration describes canonical user inputs, not HTML spans, PDF rectangles, renderer code, or persisted document content.

The approved source PDF and field map remain the reviewed visual and field contract. Do not copy legal clauses into this config. Do not modify any other agreement or shared document workflow. The unresolved renderer decision must be recorded before Phase 3 implementation.

## Repository changes planned

Create:

- `src/config/agreements/mortgageDeedConfig.ts`
- `tests/unit/MortgageDeedConfig.test.ts`

Import only the dedicated Mortgage types, `MORTGAGE_CANONICAL_FIELD_IDS`, and `MORTGAGE_FIELD_STATE_PATHS` from `src/types/mortgageDeedWizardTypes.ts`. Do not change those types, shared wizard contracts, PDF assets, app routes, backend code, seeds, or legal wording in this phase.

## Seven-section configuration

The configuration has six data-entry sections and one review section. Every canonical field from the map appears once in the data-entry questions; the review section contains no editable canonical fields.

| Order | Section | Canonical inputs | Count |
|---|---|---|---:|
| 1 | Execution Details | `execution.day`, `execution.month`, `execution.year` | 3 |
| 2 | Mortgagor Details | `mortgagor.title`, `mortgagor.full_name`, `mortgagor.relation_type`, `mortgagor.relation_name`, `mortgagor.occupation`, `mortgagor.age_years`, `mortgagor.address` | 7 |
| 3 | Mortgagee Details | `mortgagee.title`, `mortgagee.full_name`, `mortgagee.relation_type`, `mortgagee.relation_name`, `mortgagee.occupation`, `mortgagee.age_years`, `mortgagee.address` | 7 |
| 4 | Property & Ownership | `property.number`, `property.name`, `property.location`, `property.acquisition_mode` | 4 |
| 5 | Loan & Repayment | `loan.purpose`, `loan.amount_numeric`, `loan.amount_words`, `repayment.due_date`, `interest.rate`, `interest.day`, `interest.month`, `repayment.installment_day`, `insurance.cover_amount` | 9 |
| 6 | Property Schedule | `property.measurement`, `property.boundary_east`, `property.boundary_west`, `property.boundary_south`, `property.boundary_north`, `property.market_value_numeric`, `property.market_value_words` | 7 |
| 7 | Review / Preview | No editable questions; summarize entered values for review | 0 |

Section IDs should be stable identifiers such as `execution`, `mortgagor`, `mortgagee`, `propertyOwnership`, `loanRepayment`, `propertySchedule`, and `review`. Keep the source boundary order East, West, South, North to match the field map and approved PDF.

## Question configuration contract

Define Mortgage-specific config types rather than changing `WizardQuestion` or `WizardTab`. Each data question should carry:

- `id`: one `MortgageCanonicalFieldId` from the reviewed field map.
- `statePath`: the corresponding value from `MORTGAGE_FIELD_STATE_PATHS`.
- `label`: clear user-facing field name; do not display raw field IDs.
- `sourceType`: the source-map type (`text`, `select`, `number`, `currency`, `date`, or `multiline`).
- `controlType`: intended semantic control (`text`, `select`, `number`, `currency`, `date`, or `textarea`), where it can be chosen without contradicting the source contract.
- `required`: `true` for all 37 fields, following the supplied field map.
- `validation`: explicit named rule(s) for type/range/date checks, separate from the source field type.
- `options`: only for select controls; values must preserve the abbreviations printed in the source.
- Optional `helpText` only where it clarifies a canonical-versus-derived rule; no hidden fields.

Use the state path mapping from Phase 1 rather than reconstructing snake_case-to-camelCase names in the config. Keep each canonical ID in one section only. Do not put occurrence markers such as `INPUT 1.1` in user-visible labels.

### Field metadata plan

- Execution day/month/year: required text values matching their separate source blanks. Do not combine into one execution-date field or silently reformat the values.
- Party title: required select, with only source-supported honorifics (`Sri.` and `Smt.`); do not add company/entity choices absent from this template.
- Party relation type: required select (`S/o.` and `W/o.`) for the source prefixes; keep the relation name in its own text field. Mortgagee relation type remains one question despite its two marked rectangles.
- Full names, relation names, occupation, property number/name/location/acquisition mode, purpose, interest day/month, installment day, amount words, measurement, boundaries, and market-value words: required text values.
- Party addresses: required multiline/textarea values; one value per party, not four line-by-line controls for the four mapped line areas.
- Party ages: required numeric whole years.
- Loan numeric amount, insurance cover amount, and market value numeric amount: required numeric/currency fields. Their word forms remain separate required fields where present.
- Repayment due date: required date value. Store/validate a calendar date; preserve the source wording/format decision for the renderer phase.
- Interest rate: the map calls this field `text`, while the implementation spec requires numeric validation. Preserve `sourceType: 'text'` and represent the positive numeric validation rule separately; do not silently change the field-map contract.
- No question for repeated property-number/principal occurrences, and no witness-name question. There are no conditional or optional canonical fields in this map.

## Validation design

Export a pure `validateMortgageWizardState(state)` function returning stable issues with canonical field ID, code, and user-readable message. Add a pure section-level helper (or equivalent) that filters those issues by the fields in one configured section so the UI phase can block forward navigation while allowing backward navigation.

Rules:

1. Required validation follows the field map: all 37 canonical inputs must be present before final save. The review section has no validation fields.
2. Execution day, month, and year remain separate source values. Check day/year numeric shape and validate that the combined day/month/year represents a real date, without changing their stored text values. Define the accepted month spelling/abbreviation policy from source examples before coding; do not silently normalize it.
3. Repayment due date must be a real calendar date in the config's normalized input format, not merely a parseable string.
4. Ages must be whole numbers greater than zero. Numeric monetary inputs and insurance cover must be finite positive values; interest rate must be finite and positive. Reject negative values, `NaN`, and infinity.
5. Do not derive `loan.amountWords` or `property.marketValueWords` from numeric values. Both words fields remain independently required.
6. Do not introduce character limits until source geometry has been measured and the selected renderer defines safe-fit rules. This phase validates semantics, not field fit.
7. Validate property-number, mortgage amount, interest, and market value as distinct semantic data; do not alias fields with similar legal wording.

Keep validation side-effect free: no DOM access, API calls, toast calls, date coercion in state, or mutations of the provided object.

## Test plan

Add focused unit tests in `tests/unit/MortgageDeedConfig.test.ts`:

- Assert the configuration has the seven sections in the required order and that the final review section has no questions.
- Flatten data-question IDs and assert exactly 37 entries, each ID occurs once, and the set equals `MORTGAGE_CANONICAL_FIELD_IDS`.
- Assert each question's `statePath` equals `MORTGAGE_FIELD_STATE_PATHS[id]` and every question is required.
- Assert four independent boundary controls appear in East/West/South/North order.
- Assert no witness-name control and no repeated-occurrence/marker IDs are present.
- Validate a complete constructed state, then test missing required values, invalid execution and repayment dates, zero/negative/non-finite numeric values, and valid values.
- Assert numeric-to-words values remain separate, and validation does not mutate its input.
- Test section-level issues are attributed to the correct canonical IDs.

Use synthetic test values only. Do not use names, addresses, loan amounts, or property particulars from the marked reference document.

## Acceptance criteria

- Seven configured sections exist in the required order; six contain exactly the 37 mapped canonical fields and the review section is informational only.
- No canonical field is missing, duplicated, renamed in the field ID, or represented by multiple questions for repeated occurrences.
- Required flags and source/control types reflect the Phase 0 field-map review, including the source-text/numeric-validation distinction for interest rate.
- Validation is pure and enforces the rules above without mutating state or generating legal text.
- No witness-name, sample-data, internal marker, coordinate, renderer, persistence, or route behavior is introduced.
- Focused Mortgage Deed configuration tests and `npm run typecheck` pass.
- Other agreement workflows and shared types remain unchanged.

## Phase 1 dependency and open gate

Phase 1 is implemented in `src/types/mortgageDeedWizardTypes.ts` with four passing tests in `tests/unit/MortgageDeedTypes.test.ts`; its field IDs and state paths were checked against the supplied JSON. The Phase 0 issue remains: PDF-master versus HTML-compiler architecture is unresolved. Phase 2 can define configuration without choosing that architecture, but Phase 3 compiler/renderer planning must not proceed as an implementation until the architecture is explicitly settled.

## Phase 2 execution record

Implemented the section and field configuration in `src/config/agreements/mortgageDeedConfig.ts` and added `tests/unit/MortgageDeedConfig.test.ts`.

- The seven sections contain each of the 37 canonical fields exactly once; Review / Preview is informational with no editable fields.
- Field IDs and state paths reuse the Phase 1 mapping. Source field types, required status, select choices, and distinct canonical/repeated values are represented in the config.
- Validation is pure and covers required fields, execution and repayment dates, positive whole-number ages, positive finite monetary values, and numeric interest rate input. Numeric amount words remain independent.
- The source leaves execution month blank without a filled example. The config accepts numeric months, full English month names, common three-letter English abbreviations, and an optional trailing period on abbreviations. It validates the date using a normalized lookup but preserves the user's original month text in state.
- `npm run typecheck` passed.
- `npx vitest run tests/unit/MortgageDeedTypes.test.ts tests/unit/MortgageDeedConfig.test.ts` passed: 2 files, 13 tests.
- No UI, compiler, PDF renderer, seed, backend, or other agreement code was changed.

Phase 2 is complete. The PDF-master versus HTML-compiler choice remains unresolved and must be settled before Phase 3 compiler/renderer implementation. Phase 3 requires its own plan and explicit user approval.
