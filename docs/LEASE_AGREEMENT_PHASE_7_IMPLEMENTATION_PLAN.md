# Lease Agreement Phase 7 Implementation Plan

## Phase 7 scope and stop gate

Register the code-authored Lease Agreement template so existing and newly seeded organizations can see and select `tpl_lease_agreement`. Follow the built-in Gift Deed registration pattern: seed registration, a duplicate-safe on-demand fallback when templates are listed, and a duplicate-safe fallback before document generation.

**Stop gate:** the seed completes and is rerun twice without duplicate-record failures on a disposable local database; the Lease template exists once with the expected metadata and version `1.0`; the authenticated frontend template list shows it; the task-assignment picker from Phase 6 shows the active record; frontend and backend type checks pass. Stop for the user's next `PROCEED` after Phase 7.

Phase 7 registers metadata and availability only. Compiled Lease HTML preservation, backend sanitizer/bypass behavior, save/reopen, and PDF rendering are Phase 8 or later.

## Existing registration pattern and safety finding

Gift Deed registration currently appears in three places:

1. `server/prisma/seed.ts` creates `tpl_gift_deed` as an active Real Estate HTML wizard record with `contentTemplate: '{{__content__}}'`, version `1.0`, and an initial `TemplateVersion` snapshot.
2. `server/src/services/documents.service.ts` exports `ensureGiftDeedTemplate(organizationId)`. It checks for an organization-scoped record, creates it if missing, catches Prisma `P2002`, and verifies a concurrent create exists for that organization. `generateDocument` calls it before loading the template.
3. `server/src/controllers/templates.controller.ts` calls the ensure helper from `GET /api/templates`, which lets older organizations discover the built-in wizard without first running the seed.

Use this same pattern for Lease. Keep the ID `tpl_lease_agreement` consistent with `LEASE_AGREEMENT_TEMPLATE_ID` in the frontend config. The current Workflow Kanban picker lists active template records without a guided-template exclusion, so the API fallback should make Lease visible there once it is active.

**Seed warning:** `server/prisma/seed.ts` starts by deleting documents, tasks, templates, clients, users, and other records before rebuilding the database. Running it twice is destructive both times. Only run the required repeat-seed verification against a confirmed disposable local database. Do not point the seed command at production, shared, or user data. If the configured database target cannot be confirmed as disposable, leave the seed unrun and report that environment limitation rather than risking its data.

## Files and planned changes

### 1. `server/prisma/seed.ts`

- Import no frontend-only code into the server seed; use the canonical literal ID `tpl_lease_agreement` in this server file.
- Add a Lease registration block beside the Agreement of Sale, Release Deed, and Gift Deed built-in blocks.
- Match the Gift Deed metadata pattern:
  - `id: 'tpl_lease_agreement'`
  - `name: 'Lease Agreement'`
  - `category: 'Real Estate'`
  - A concise description identifying the seven-step guided wizard, payment installments, schedule, witnesses, and live preview.
  - `originalFileName: 'Lease_Agreement_Wizard_v1.0'`
  - `contentTemplate: '{{__content__}}'`
  - `version: '1.0'`, `usageCount: 0`, `status: 'active'`, and the seeded organization ID.
- Treat `existingLeaseAgreement` and `templateLeaseAgreement` like Gift Deed's `existingGiftDeed` / `templateGiftDeed` values, so the later version seed uses the correct template ID.
- Add one initial `TemplateVersion` row with `version: '1.0'`, `variablesSnapshot: []`, `versionText: '{{__content__}}'`, a Lease-specific initial-version summary, and the seeded partner as editor. Follow the seed's existing guard so the version is not inserted twice if the surrounding registration flow changes.
- Do not add sample parties, addresses, payments, or legal text to the metadata. The runtime wizard supplies `__content__`.
- Do not change the seed's global clear/rebuild semantics in this phase; account for them by restricting repeat runs to a disposable database.

### 2. `server/src/services/documents.service.ts`

- Add a local `LEASE_AGREEMENT_TEMPLATE_ID = 'tpl_lease_agreement'` constant beside the built-in wizard IDs.
- Add and export `ensureLeaseAgreementTemplate(organizationId)` following `ensureGiftDeedTemplate`:
  - Return when an organization-scoped record with that ID already exists.
  - Otherwise create the same active Real Estate metadata used by the seed, including `contentTemplate: '{{__content__}}'` and version `1.0`.
  - Catch only Prisma `P2002`; re-query the same ID in the same organization and swallow the conflict only if that row now exists. Rethrow other errors and unconfirmed conflicts.
- Call the ensure helper in `generateDocument` when `data.templateId === LEASE_AGREEMENT_TEMPLATE_ID`, before the tenant-scoped template lookup, just as Gift Deed does.
- Keep this strictly to template identity registration. Do not add Lease to canonical-HTML checks, sanitizer branches, guided-content bypasses, save/reopen behavior, or editor rendering here; those are Phase 8.

### 3. `server/src/controllers/templates.controller.ts`

- Import `ensureLeaseAgreementTemplate` from `documents.service.ts`.
- Call it in `getTemplates` for the authenticated organization alongside `ensureGiftDeedTemplate` and the existing SPA fallback, before `listTemplates` runs.
- Preserve the controller's current active/all-status authorization rules. The Lease record is active and should therefore be returned for employee and Partner template lists.
- Do not add a special-case frontend response or a task-picker-only record; normal template listing should expose the same database record everywhere.

No schema or migration change is expected: `LegalTemplate` already supports the required metadata and optional `documentType` field. Match Gift Deed's HTML wizard record shape; do not mark Lease as a PDF/manual-DOCX template or add invented `documentType`, variables, or processing states.

## Implementation sequence

1. Confirm Phase 6 uses the same template ID and filters guided Lease from the generic generator grid. Search for all Lease ID references before editing.
2. Add the Lease identity and initial version to the seed beside Gift Deed. Keep the same seed-created organization and partner references.
3. Add `ensureLeaseAgreementTemplate` with organization-scoped lookup and race-safe `P2002` confirmation.
4. Hook the ensure function into `GET /api/templates` and `generateDocument` before template lookup.
5. Compare the seed metadata and both runtime ensure definitions field by field. They must agree on ID, name, category, description, file label, content placeholder, version, usage count, and active status.
6. Check the configured database target before any seed run. Only if it is a disposable local database, run `npm --prefix server run prisma:seed`, repeat it twice, and check both command exits. Remember each invocation clears/rebuilds the database.
7. Inspect the seeded `LegalTemplate` and `TemplateVersion` rows. Confirm one Lease identity per seed organization, version `1.0`, active status, `{{__content__}}`, and an empty variables snapshot. Confirm a second seed has not produced duplicate rows or errors.
8. Start the app against that same seeded database, authenticate, and verify “Lease Agreement” is returned by `GET /api/templates`, appears once as the Document Generator guided entry, is absent from the generic variable-fill grid, and appears as the active task-assignment picker option. Confirm it is not presented as a PDF template requiring Partner PDF review.
9. Verify the old-organization fallback by using a disposable test organization/database with no Lease row and calling the template list endpoint twice. Confirm the first request creates it and the second request returns it without a duplicate-key failure. Verify `generateDocument` can resolve a missing Lease record through the same helper only with a valid authorized client/matter/task context; do not claim compiled content saves intact in this phase.
10. Run `npm --prefix server run typecheck` and `npx tsc --noEmit`. Resolve only Phase 7 metadata/registration/type issues.
11. Review the diff for no Lease sanitizer changes, no schema changes, and no modifications to other agreement behavior.

## Idempotency and error handling requirements

- Preserve the unique ID and perform an organization-scoped existence check before creation.
- On `P2002`, verify the expected record now exists in the same organization; do not blanket-swallow unique-key failures.
- Seed template and seed version logic must be safe under the repository's actual reset/rebuild script. Verify no duplicate identity/version rows after each of the two local reruns.
- Keep ensure metadata in sync across the seed and service. Any mismatch can make a seeded environment behave differently from an older organization that relies on the fallback.
- The GET fallback must run before `listTemplates`, otherwise the UI and task picker will not see the new record on older databases.

## Explicitly out of scope

- Any changes to `src/config/agreements/leaseAgreementConfig.ts` or `tpl_lease_agreement` identity.
- Any additions to `WorkflowKanban`'s picker filter unless testing reveals an actual filter exclusion; it already accepts every active template record.
- Backend sanitization, canonical Lease HTML detection, `__content__` preservation, guided-content bypass allowlists, PDF/editor rendering, or save/reopen claims; Phase 8 owns these.
- Template content, extracted variables, source sample values, legal clause changes, PDF assets, schema changes, or migrations.
- Running a destructive seed against a database that is not confirmed disposable.

## Phase 7 completion report

Report:

- Seed, service, and controller files changed and the registered template metadata.
- Results of the initial seed and two repeat runs, including the verified database environment; if unavailable or unsafe, say so and do not run it.
- Evidence that one active Lease template and its `1.0` history row exist and are returned by the frontend API.
- Evidence that the Document Generator and task-assignment picker show it once.
- Exact backend and frontend type-check results.
- A clear statement that generated HTML preservation and save/reopen are still unverified until Phase 8.

Do not start Phase 8 before the user sends `PROCEED`.
