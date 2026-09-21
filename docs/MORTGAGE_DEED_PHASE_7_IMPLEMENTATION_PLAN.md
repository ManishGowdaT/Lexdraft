# Mortgage Deed Phase 7 Implementation Plan — Template Registration

## Objective

Register the Simple Mortgage Deed under the established stable ID so active templates appear in the frontend and assignment picker. Registration must be create-if-missing, avoid duplicate rows/versions, and preserve any existing record with that ID.

The ID is `tpl_simple_mortgage_deed`, already exported by the Phase 6 frontend config. Phase 7 covers template metadata and idempotent registration only. Document content validation, sanitization, persistence format, generation, and save/reopen verification remain Phase 8.

## Important seed safety finding

`server/prisma/seed.ts` begins by deleting documents, tasks, template versions, templates, matters, clients, users, and organizations before rebuilding its sample dataset. Running `npm run prisma:seed` is therefore a destructive full-database reset, not a safe production registration command.

Phase 7 must not run the full seed against a real, shared, or production database. If its Mortgage seed entry is exercised, use only a disposable local test database. Idempotence of the Mortgage registration itself must be verified separately through the runtime `ensure` function and duplicate-safe tests; do not present the full seed command as production-safe or non-destructive.

## Current registration patterns

- `server/prisma/seed.ts` creates guided templates only when their ID is absent and adds an initial `TemplateVersion` for newly created templates. However, the overall script clears existing database data first.
- `server/src/services/documents.service.ts` has runtime `ensureGiftDeedTemplate`, `ensureTrustDeedTemplate`, `ensureWillTemplate`, and similar functions. These create a missing template for an organization and handle a concurrent unique-key race by catching Prisma `P2002`, re-reading, and returning only when the record exists.
- `server/src/controllers/templates.controller.ts` calls runtime ensures before returning the active template list. This is how older organizations see built-in templates in Document Generator and the dynamic task-assignment picker.
- `generateDocument` also ensures selected built-in templates before looking them up.
- The `LegalTemplate` model already supports this HTML wizard metadata. No schema migration or template-variable rows are needed to register the Mortgage Deed shell.
- Phase 6 changed the assignable task picker to depend on this active template data source, not a hardcoded ID list. Runtime list registration is therefore necessary for the template to appear in an existing organization before a task can be assigned.

## Shared template identity

Keep frontend and backend on one shared constant to prevent ID drift:

- Introduce `shared/agreementTemplateIds.ts` with `MORTGAGE_DEED_TEMPLATE_ID = 'tpl_simple_mortgage_deed'`.
- Re-export the constant from `src/config/agreements/mortgageDeedConfig.ts` to preserve all Phase 6 imports.
- Import the same shared constant in backend registration and controller/service call sites.
- Keep the string exactly aligned with the ID already expected by navigation and the eventual template record. Do not use an unrelated UUID or create a second alias.

## Template metadata

Create a minimal active guided HTML template record following the Gift Deed pattern:

- `id`: `MORTGAGE_DEED_TEMPLATE_ID`
- `name`: `Simple Mortgage Deed`
- `category`: `Real Estate`
- `description`: explain that it is a guided Simple Mortgage Deed wizard with borrower/lender, loan, schedule details, and live HTML preview; do not claim exact PDF-master fidelity
- `originalFileName`: stable non-user-data label such as `Simple_Mortgage_Deed_Wizard_v1.0`
- `contentTemplate`: `{{__content__}}`
- `version`: `1.0`
- `usageCount`: `0` on create only
- `status`: `active`
- `organizationId`: the existing organization being ensured

Do not register sample clients, party/property values, variable defaults, witness fields, PDF assets, or extra legal clause data. Leave `documentType` unset, matching the current Gift Deed template shell unless existing generic template conventions require otherwise. No Prisma model change is planned.

## Target files

Expected changes:

- `shared/agreementTemplateIds.ts` — define the cross-frontend/backend Mortgage template ID.
- `src/config/agreements/mortgageDeedConfig.ts` — re-export the shared ID while preserving Phase 6 imports.
- `server/src/services/documents.service.ts` — define/export an idempotent `ensureMortgageDeedTemplate(organizationId)` using the shared ID; call it before Mortgage-specific generation lookup. Do not change content validation/sanitization branches for Phase 8.
- `server/src/controllers/templates.controller.ts` — import and call the ensure function before listing active templates so existing organizations get the active template in Document Generator/task assignment.
- `server/prisma/seed.ts` — add the Mortgage template shell using the established create-if-missing template pattern and add its initial version only when that version is absent/newly created. Keep all default values generic and content-only.
- Focused backend/runtime or unit tests covering create, existing-row no-op, and concurrent `P2002` re-read behavior, using the repository's available test setup.
- `docs/MORTGAGE_DEED_PHASE_7_IMPLEMENTATION_PLAN.md` — append execution results after implementation.

Do not change document generation's canonical-content checks, HTML sanitizers, editor draft handling, wizard save behavior, shared renderer, PDF template tables/assets, or unrelated registration entries. Those belong to Phase 8 or other existing workflows.

## Idempotent registration behavior

Implement `ensureMortgageDeedTemplate(organizationId)` as follows:

1. Look up `{ id: MORTGAGE_DEED_TEMPLATE_ID, organizationId }`; if found, return without updating metadata, status, version, usage count, or timestamps.
2. If absent, create the generic active shell with the metadata above.
3. If create throws Prisma `P2002`, re-read the same organization/ID pair. Return only if that row now exists; otherwise rethrow the original error.
4. Do not use an upsert with a non-empty update payload. Existing template content or status must never be overwritten by registration.
5. Call the ensure function from `getTemplates` before listing, and from `generateDocument` before selecting the template, following the existing built-in template pattern. This ensures both the Phase 6 picker and direct generation lookup see the template for existing organizations.
6. Seed entry: create only if the ID is absent, matching Gift Deed. Ensure its initial `1.0` `TemplateVersion` is inserted at most once. Do not append repeated version records on subsequent safe registration operations.

## Implementation sequence

1. Reconfirm seed reset behavior and template-list/generation ensure call sites before modifying backend code. Keep the destructive seed warning in view.
2. Add the shared template-ID module and re-export it from Mortgage config so Phase 6 entry points retain their current imports.
3. Implement and export the runtime `ensureMortgageDeedTemplate` create-if-missing helper, including the race-safe `P2002` re-read.
4. Invoke the ensure helper in the template-list controller and `generateDocument` entry path. Do not change HTML payload checks or sanitizer policy here.
5. Add a template-shell create-if-missing entry to `server/prisma/seed.ts` and an initial version guard, without touching other seeded records.
6. Add tests that prove: first registration creates one active shell; a second call leaves existing data unchanged and creates no duplicate version; a concurrent-creation simulation re-reads and returns when the row exists; an unrelated unique error with no matching row is rethrown.
7. Run frontend and backend typechecks and the focused registration tests. Verify no database migration is created.
8. Verify the frontend template list and task-assignment picker receive the active registered record using a disposable database or mocked list response. Never execute the destructive root seed against production or shared data.
9. If testing the full `prisma:seed` integration, use an explicitly disposable local database and record that the command resets its contents. For repeat tests, use two fresh disposable resets; use the runtime helper tests to establish non-destructive re-run behavior.
10. Review the final diff to confirm no existing template row is updated/deleted and no Phase 8 document content behavior was modified.

## Verification checklist

- Frontend and backend resolve the same `tpl_simple_mortgage_deed` ID.
- Runtime ensure creates the template when missing and does nothing to an existing row.
- Concurrent create collision is safe only when the expected row is confirmed on re-read.
- The list endpoint creates the template before listing it, so active users see it in the normal template list and assignment picker.
- Direct generation lookup ensures the same shell exists, without adding Mortgage-specific compiler/sanitizer behavior in this phase.
- Seed template/version entries are guarded against duplicate records. Full seed command is used only on a disposable local database because it deletes all current data.
- No sample variables, party/property defaults, migrations, PDF assets, or witness controls are registered.
- Frontend and backend typechecks and focused registration tests pass.
- Phase 8 persistence/content limitations remain explicit; this phase does not claim a saved document has been generated or reopened.

## Acceptance criteria

- The template is registered under the stable shared ID with active Real Estate metadata.
- Existing organizations see it through the normal template list and dynamic task picker.
- Repeated runtime registration calls do not duplicate or modify the existing record/version.
- A concurrency collision is handled safely and unrelated failures remain visible.
- Seed registration follows existing conventions and is tested only in a disposable database; production registration never invokes the destructive full seed.
- No template variables, migrations, content persistence, sanitizers, PDF assets, or other workflows are added in Phase 7.
- The execution record documents typechecks, focused tests, and the seed safety boundary.

## Stop point

## Phase 7 execution record

Implemented the shared template ID in `shared/agreementTemplateIds.ts`; `src/config/agreements/mortgageDeedConfig.ts` re-exports it so Phase 6 imports remain unchanged.

- Added `server/src/services/mortgageDeedTemplate.service.ts` with create-if-missing metadata, no update to existing rows, and safe Prisma `P2002` re-read behavior.
- The template-list endpoint ensures the active template before listing; `generateDocument` ensures it before the template lookup. The existing data-driven assignment picker will receive the template from the normal list response.
- Added a guarded Simple Mortgage Deed template shell and initial version entry to `server/prisma/seed.ts`. No variables, sample values, PDF assets, schema migration, or content/sanitizer changes were added.
- Added four registration tests for creation, repeated existing-row no-op, concurrent create, and unrelated/missing-row unique errors.
- Frontend typecheck passed. Backend typecheck passed. Focused Mortgage Deed tests passed: 5 files, 26 tests. `git diff --check` passed.
- The full Prisma seed was not run because it clears the database before reseeding. No live or shared database was modified. Runtime registration was tested with mocked Prisma calls; the actual active template list/picker was not checked against a database record.

Phase 7 registration code is complete. The destructive seed safety boundary remains: use it only with a disposable local database. Phase 8 content handling and real document generation/save/reopen operations are not included.
