# Lease Agreement Phase 2 Implementation Plan

## Scope and exit gate

Implement the Lease Agreement configuration in `src/config/agreements/leaseAgreementConfig.ts`, using the `WizardTab`, `WizardGroup`, and `WizardQuestion` shapes from `src/types/houseWizardTypes.ts` and the state model in `src/types/leaseAgreementWizardTypes.ts`.

Phase 2 creates the seven tab definitions, question metadata, and config-level validation. It does not build the wizard UI, compiler, app routing, navigation, seed data, or backend content handling. Exit when all seven tabs are configured, the file compiles, and `npx tsc --noEmit` passes. Stop for the user's next `PROCEED` before Phase 3.

## Reference pattern

Mirror these parts of `src/config/agreements/giftDeedConfig.ts`:

- Import and use `WizardQuestion`, `WizardGroup`, and `WizardTab`.
- Define a strongly typed tab ID and typed question helper.
- Define a group helper to keep the tab schema readable.
- Export one tab array and one validation issue type/function.
- Use `showIf` only for genuinely conditional controls. Keep optional controls visible and mark them `required: false` where users may leave them blank.
- Return validation issues keyed by a stable question ID so Phase 4 can display and navigate to them.

Lease fields are nested state (`lessor.fullName`, `financials.totalLeaseAmount`, etc.), whereas `WizardQuestion.id` can be a string. Use dotted IDs as stable config keys and a typed path reader in the validator. Do not flatten or duplicate the state model to fit Gift Deed's flat keys.

## Tab and field configuration

Use these exact seven tab IDs and labels. Every control below binds to one field in `LeaseWizardState`.

| Tab ID | Label | Groups and controls |
|---|---|---|
| `executionDetails` | Execution Details | **Execution:** `execution.executionDate` (`date`, required). |
| `lessorDetails` | Lessor Details | **Lessor:** `lessor.fullName` (required); `lessor.relationLine` (optional); `lessor.age` (required); `lessor.address` (`textarea`, required); `lessor.mobile` (optional). |
| `lesseeDetails` | Lessee Details | **Lessee:** `lessee.fullName` (required); `lessee.relationLine` (optional); `lessee.age` (required); `lessee.address` (`textarea`, required); `lessee.mobile` (optional). |
| `premisesAndTerms` | Premises & Lease Terms | **Premises:** `premises.premisesAddress` (`textarea`, required), `premises.premisesComposition` (`textarea`, required). **Lease term:** `term.termYears` (required), `term.occupationDate` (`date`, required). |
| `financialTerms` | Financial Terms | **Amount:** `financials.totalLeaseAmount` (`number`, required), `financials.totalLeaseAmountWords` (required). **Payment installments:** `financials.payments` (`repeater`, at least one entry and no fixed upper count; each entry has amount, method, and date). **Utilities:** `utilities.useStandardUtilitiesClause` (`checkbox`, optional inclusion switch; no free-text clause editor). |
| `scheduleAndWitnesses` | Schedule & Witnesses | **Schedule:** `schedule.buildingDescription` (`textarea`, required), `schedule.eastWestMeasurement`, `schedule.northSouthMeasurement`, `schedule.boundaryEast`, `schedule.boundaryWest`, `schedule.boundaryNorth`, `schedule.boundarySouth` (all required). **Witnesses:** `witnesses` (`repeater`, optional, minimum 0 and maximum 2; each entry has a name). |
| `reviewPreview` | Review / Preview | No form questions. Phase 4 will render the compiled preview, validation summary, and save controls for this tab. Keep the tab in the config with `groups: []`; do not invent a readonly pseudo-field. |

All text controls should have human-facing labels and concise help text for ambiguous entries. Labels must not expose field-map IDs, occurrence numbers, or implementation diagnostics. Use the financial repeater entry labels `Amount`, `Payment method`, and `Payment date`. The witness repeater should label each entry `Witness 1` or `Witness 2` in the UI layer.

## Validation contract

Export `LeaseAgreementValidationIssue` with a dotted `field` path, a stable code, and a human-readable message. Export `validateLeaseAgreementState(state)` and have it return every issue; Phase 4 can then filter issues to the visible/current tabs, following Gift Deed's validation flow.

- Required non-repeater values: execution date; Lessor and Lessee names, ages, and addresses; premises address and composition; term years and occupation date; total lease amount and amount in words; all schedule measurements, building description, and four boundaries.
- Optional values: both relationship lines per the pasted Lease plan, both mobiles, utility-clause switch, and 0–2 witness names. Blank optional values produce no issue.
- Execution, occupation, and every payment date: require a real ISO calendar date (`YYYY-MM-DD`), using the strict round-trip check used in Gift Deed configuration.
- Ages: require a whole number greater than zero, up to three digits, matching the existing Gift Deed age convention.
- Amounts: required total and each configured installment amount must be finite and greater than zero. The input state may use `''` before entry, as allowed by Phase 1 types.
- Repeaters: require at least one payment entry, validate every entry's amount, method, and date, and impose no fixed upper count. Validate witness list length at no more than two and validate each nonblank name's text length. This follows the payment clause's "following manner" wording and the pasted plan's variable payment list and 0–2 witnesses.
- Text lengths: cap entered strings at 3,000 characters, following the existing Gift Deed config limit. Apply this to multiline and repeated text values as well as scalar strings.
- Do not add a rule that installment amounts must sum to the canonical total in this phase; no such business rule was specified. Do not derive amount-in-words from the numeric amount.
- Do not add mobile-number format restrictions or measurement-unit rules; the provided sources do not specify a canonical format.

The validator should return stable paths such as `lessor.age`, `financials.totalLeaseAmount`, `financials.payments.<id>.amount`, and `witnesses.<id>.name`. It must never mutate the state or silently normalize user text.

## Explicit plan/spec differences

Keep these visible in code comments or the phase completion report; do not silently treat them as source-approved rules:

1. The field map marks `lessor.relationship_line` required, while the pasted Lease plan marks the relation line optional. Configure it optional per the pasted plan. The same optional relation control applies to the Lessee shape in Phase 1.
2. The spec says generalized payment schedules require an approved source variant; the pasted plan explicitly requires a variable-length structured repeater. Configure the repeater per the plan and keep its wording fixed in the later compiler.
3. The spec says omitting Utilities Clause 4 requires an approved template variant; the pasted plan explicitly defines `false` as omitting the clause. Configure only the boolean switch from Phase 1, with no alternate free-text wording. Record the approved clause/version policy as unresolved for product/legal review; Phase 2 must not add alternate wording.
4. `premises.premisesAddress` is intentionally reused for the recital and Schedule location text, as specified in the pasted plan, although the field map gives those occurrences separate semantic IDs.
5. Witness and signature coordinates in the field map are relevant only to the PDF strategy. Under the selected HTML plan, witness names are ordinary structured values while the lessor/lessee signature areas remain blank labels/lines unless the existing signing flow supports them.

## Implementation sequence

1. Add the Lease tab ID union if it is not already exported by the Phase 1 types module.
2. Create `leaseAgreementConfig.ts`; import the Lease state/types and shared wizard configuration types.
3. Define helpers for typed questions/groups and safe dotted-path value reads for validation.
4. Declare exactly seven tabs in the order above, including the question-free Review / Preview tab.
5. Implement validation over scalar fields, repeaters, and conditional/optional values, preserving dotted field paths.
6. Run `npx tsc --noEmit`; resolve only Phase 2 configuration/type issues.
7. Review the tab list and validator against this plan and all 30 field-map IDs. Report any deviation explicitly.

## Phase 2 completion report

Report:

- The config file path and the seven tab IDs/labels.
- The 30/30 field-map cross-check, including that signature areas are intentionally not ordinary text controls and repeated values map to canonical state.
- Validation behavior for required fields, dates, ages, amounts, text lengths, and repeaters.
- Any unresolved approval issue for payment or utilities variants.
- Exact `npx tsc --noEmit` result.

Do not start Phase 3 until the user sends `PROCEED`.
