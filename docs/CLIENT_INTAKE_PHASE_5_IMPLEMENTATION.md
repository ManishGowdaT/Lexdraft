# Phase 5 — Task-bound client autofill

Date: 21 October 2026.

Status: implementation complete for the nine supported dedicated agreements; production activation and runtime acceptance remain pending staging verification. Generic HTML/PDF/DOCX integration is wired but intentionally unavailable for unreviewed Studio field eligibility. Existing rich-text documents are protected from automatic regeneration.

## Delivered

### Explicit preview and apply

- Added shared `useClientSubmissionPrefill` and a native modal review dialog. The control is shown only for a task carrying an accepted intake submission; unassigned and ordinary legacy tasks retain their existing screen.
- Fetches the exact task's accepted immutable submission through the authorized staff API. It does not infer values from labels, free-text requirements, email addresses or another request.
- Preview identifies the accepted revision, the client value, the current wizard value, already-matching fields and conflicts. Linked legacy/derived values are also inspectable.
- Only empty, non-conflicting changes are selected by default. Existing values require explicit field selection and a replacement-confirmation checkbox. False and zero are treated as real values.
- Re-checks the latest state before apply. Edits made after preview cause a recoverable error rather than being overwritten. Reapply skips already-matching values.
- Missing optional client values do not clear lawyer values. Object repeaters merge by ordinal position within the same party role and retain extra existing lawyer rows. The dialog states this explicitly; it does not match parties by name or silently replace whole collections. Empty object collections create no writes; supported scalar collections can be explicitly applied as empty values with replacement confirmation if needed.
- Applying uses a cloned typed wizard state. Trusted field mappings are the only allowed write paths; client answer keys and row transport IDs are never used as state paths or permissions. Newly needed rows use blank/default state templates and stable local IDs, not copies of another party's entered data. Sparse rows are filled with default row shells rather than holes.
- Preserves clause layout, inserted clauses, compiled HTML and other non-input state. Existing wizard validators and compilers still run before generation. Autofill does not generate or release a document by itself.

### Agreement coverage

| Agreement | Integration |
|---|---|
| House Rental | Existing state updater, mapped scalar/repeater inputs, existing custom-variable hydration retained. |
| Agreement of Sale | Party/witness aliases and payment rows; deterministic amount words and language maps included in conflict planning. |
| Gift Deed | Donor/donee and witness rows plus exact scalar legacy aliases. |
| Release Deed | Releasor/releasee/witness rows; existing release relationship-note normalizer retained. |
| Simple Mortgage Deed | Canonical date to day/month-name/year, party aliases, witnesses and existing amount-in-words rules. |
| Trust Deed | Author row aliases, trustee/witness names and deterministic signature slots; extra rows retained. |
| Will | Nested beneficiary/guardian state and witness legacy aliases. |
| Lease Agreement | Nested parties, financial payment rows, witnesses and existing amount-in-words rules. |
| Special Power of Attorney | Exact assigned template record, principal/attorney/witness aliases and string-backed age conversion. |

Sale/Mortgage/Lease numeric-to-words behavior reuses `shared/amountToWords.ts`. Derived writes participate in preview/conflict confirmation. Contradictory selected sources targeting the same linked value are rejected until the handler chooses which source to apply. Translation pipelines continue reacting to changed raw values; existing server snapshot validation remains authoritative. Translation freshness still requires staging acceptance.

### Task identity and document safety

- Existing workbench task links already preserve selected task identity; audited those entry points.
- Matching Mortgage/Trust/Will generator shortcuts now retain task identity rather than clearing it. SPA resolves the assigned template rather than selecting the first active SPA record.
- Wizard/generator instances are keyed by task so a new task cannot inherit the previous task's local state or prefill receipt. PDF generator instances are also keyed by template/task.
- A saved task document disables autofill and the preview endpoint refuses regeneration. Existing workbench/editor revision flows remain the path for rich-text corrections. This phase does not introduce a new regenerate-and-overwrite path for previously edited HTML.
- The same authorized mapping path serves partners and assigned lawyers. Server checks active account/role, tenant, assignment, request/task/client/matter/template identity, immutable revision checksum, template/source compatibility and task/document state again at save time.
- Generation with prefill performs a task check inside the document transaction, then uses a conditional task-link write requiring no existing document. A concurrent task/document/assignment change rolls the transaction back.

### Provenance

- AppContext generation accepts an optional typed intake receipt; all existing calls without it keep their previous request contract.
- A successful prefill records the accepted submission, source hash, adapter version, selected original field IDs and concrete applied paths including repeater indices, aliases and deterministic derived writes.
- Preview authorization/source compatibility is refreshed before generation and checked again inside persistence. An incompatible template version or wrong client/matter/task is rejected.
- Server validates applied paths against proposals rebuilt from the immutable definition and accepted answers. Arbitrary paths, missing original fields and duplicate paths are refused.
- Provenance insertion remains in the same transaction as document/version creation. It does not automatically approve, release or sign a document. Original client answers are never mutated by staff edits.
- Provenance records that these source values were applied; subsequent lawyer edits are legitimate and remain in the existing document-version history. It does not claim arbitrary later HTML must equal the original client answers.

## Additive database change

New migration: `server/prisma/migrations/20261021010000_intake_prefill_paths/migration.sql`.

It adds nullable JSON `DocumentIntakePrefill.appliedPaths`, bounded to a JSON array when supplied. Historical rows remain unchanged with NULL paths. New receipts require concrete paths. Published/submission/provenance append-only protections from Phase 2 remain intact.

**No database was contacted or migrated.** Prisma schema validation/client generation used an explicitly non-routable local placeholder. Review and apply Phase 2 and this migration on verified staging before enabling intake. Existing server startup/dev scripts apply pending migrations automatically, so review before running them or deploying.

## Mapping compatibility and source pins

Built-in adapter version is now `1.1.0`. Reviewed renderer pins were refreshed after reviewing the wizard integration changes. The source fingerprint now includes the actual prefill implementation and deterministic amount-word rules.

Regeneration was compared against the pre-Phase-5 descriptor tree: **all nine agreements retain identical discovered field definitions**. Inputs, labels, validation metadata, conditions and mappings were not replaced with a generic form.

This intentionally changes source hashes. Any earlier published intake using the old adapter must be reviewed and republished before new submission/autofill with this release; older answers/history stay readable. Do not bypass the hash check or silently relabel an old definition as compatible. No production intake was activated during implementation.

## Files

- New `shared/clientIntake/prefill.ts`: pure proposal/conflict/apply engine.
- New `src/hooks/useClientSubmissionPrefill.tsx`: authorized loading, preview, apply and generation receipt.
- `shared/clientIntake/types.ts`: receipt contract including concrete paths.
- All nine `src/components/agreements/*Wizard.tsx`: small hook/control/generation integration; original controls and compilers retained.
- `src/components/generation/DocumentGenerator.tsx`, `PdfTemplateGenerator.tsx`: shared integration and task preservation. Reviewed Studio eligibility remains default-deny, so unsupported generic/PDF/DOCX mappings cannot be activated through this UI.
- `src/App.tsx`, `src/types/index.ts`, `src/services/dataRepository.ts`, `src/context/AppContext.tsx`: task instance boundaries, accepted-submission metadata and optional receipt transport.
- `server/src/services/client-intake.service.ts`, `server/src/schemas/client-intake.schemas.ts`, `server/src/repositories/documents.repository.ts`: save-time authority/path checks and transactional task linking/provenance.
- Prisma schema and the additive migration above.
- `scripts/client-intake/generate.cjs`, `reviewed-renderers.json`, `shared/clientIntake/builtin.generated.json`: reviewed source/version updates.

## Verification

- Prisma schema validation and local client generation.
- Frontend and backend TypeScript checks.
- Scoped lint on new/shared modules and reviewed diff/whitespace checks. Existing wizard/generator lint warnings were left unchanged rather than broadening this feature change.
- Deterministic metadata regeneration/source parity and comparison of all nine field trees.

Automated tests were not added or run. No live database/API, browser E2E, Office rendering or deployment validation was performed. Static checks do not prove transactional race behavior or PDF/Word layout fidelity.

## Remaining release gates / next phase

1. Validate both migrations against verified staging with existing rows and append-only constraints. Keep `CLIENT_INTAKE_ENABLED=false` in production until the full workflow is accepted.
2. Republish reviewed staging selections for adapter 1.1.0. Verify source drift, unsupported versions and unreviewed Studio controls fail closed.
3. Exercise every supported agreement through client submission, self-handling and lawyer assignment, preview/apply/save and existing review/release/signing stages.
4. Check nested/default rows, aliases, date/age conversion, false/zero, empty values, extra lawyer rows, conflicting amount words and idempotent reapply.
5. Check edits after preview, task switching, reassignment/account suspension/template changes between preview/save, double generation and forced transaction failures.
6. Confirm no cross-task receipt or answer reuse and no automatic overwrite of saved rich-text documents. Verify authorized manual edits after autofill retain correct version/provenance history.
7. Verify translation snapshot freshness, keyboard/modal/focus behavior, narrow/wide layouts and recoverable errors.
8. **Phase 6** must prove compiler, preview, persisted document, PDF and Word fidelity against Phase 0 evidence. No alignment guarantee is claimed by Phase 5.

Phase 6 verification can proceed. Final runtime/production sign-off remains pending these gates. No Render setting needs to change now.
