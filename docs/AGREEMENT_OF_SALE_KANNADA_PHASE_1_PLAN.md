# Agreement of Sale Kannada Translation — Phase 1 Audit Plan

## Objective

Audit every user-facing field in `AgreementOfSaleWizardState` and the nested `PaymentInstallment` model. Propose one explicit policy per field: `translate`, `preserve`, or `transliterate`, using the actual House Rental policy behavior traced in Phase 0.

## Scope

- Read-only inspection of Agreement of Sale types, wizard configuration, compiler, existing House Rental field metadata, and shared field-filter behavior.
- Produce a field-by-field proposed policy table and document mixed/ambiguous values, derived fields, and repeat-row handling.
- No code changes and no static Kannada clause translation in this phase.

## Audit steps

1. Extract every field from `AgreementOfSaleWizardState` and `PaymentInstallment`; check required/default/UI behavior in the config and compiler.
2. Compare each field category with House Rental's actual metadata precedents.
3. Classify non-prose values (IDs, dates, amounts, enums, booleans) as `preserve`; classify natural-language descriptions as `translate`; explicitly identify fields that mix legal prose with identifiers or values that need consistency checks.
4. For proper names, record the mismatch between the prompt's typical `transliterate` policy and House Rental's actual `translate` policy, and explain the consequence of current shared behavior.
5. Record generated/compiler-only values separately so they are not mistakenly sent as raw user fields.
6. Create `docs/AGREEMENT_OF_SALE_KANNADA_PHASE_1_FIELD_AUDIT.md` with the full matrix, evidence commands/results, and policy caveats.

## Stop gate

After delivering the field audit, stop and wait for the user's review. Do not begin Phase 2 or translate/write static Kannada legal boilerplate until the user approves the proposed field policies and the required legal-text approval path.
