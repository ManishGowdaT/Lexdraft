# Trust Deed — Phase 7 Implementation Plan: Seed and Template Registration

## Goal

Register the guided Trust Deed template as `tpl_trust_deed` so the existing Document Generator routes and task-assignment picker can resolve a real active template record. Make registration safe when the seed is rerun and provision the built-in record for organizations that predate the seed update.

## Source-plan requirement

The pasted implementation plan requires registration under the stable ID `tpl_trust_deed`, following Gift Deed's actual registration pattern, and guarding against duplicate-record errors on rerun. Its stop criteria require successful seed execution, two clean reruns, frontend visibility, and a user `PROCEED` before Phase 8.

## Current repository findings

- `src/config/agreements/trustDeedConfig.ts` already exports `TRUST_DEED_TEMPLATE_ID = 'tpl_trust_deed'`.
- Phase 6 uses this ID in the Document Generator's guided-template filtering, task launch routes, Template Studio, and Command Palette. The `WorkflowKanban` picker is data-driven and lists active templates.
- Gift Deed registration is in `server/prisma/seed.ts`; its template is created only when a record with that ID is absent, and its initial `TemplateVersion` is conditionally added only for a newly created template.
- Runtime registration helpers for Gift Deed and Will are in `server/src/services/documents.service.ts`. The template-list endpoint in `server/src/controllers/templates.controller.ts` calls those helpers before returning templates.
- **Seed safety:** `server/prisma/seed.ts` starts by deleting application records, including documents, tasks, templates, clients, users, and organizations. A seed run is destructive to its target database. Do not run it until the configured database target is verified as isolated and disposable. If that cannot be established safely, complete code changes and type checks, but report seed executions and picker verification as blocked rather than risking existing data.
- The supplied spec requests a PDF-master workflow while the accepted phased plan and implemented wizard use HTML compilation. Phase 7 should register only the identity and metadata required by the current code-authored HTML wizard; it must not imply that the corrected PDF master has been registered or is being filled.

## Planned changes

### 1. Seed registration — `server/prisma/seed.ts`

- Add a `tpl_trust_deed` lookup/create block alongside the guided Gift Deed, Will, and Lease entries.
- Use the existing built-in wizard metadata shape, with stable ID `tpl_trust_deed`, name `Trust Deed`, a concise guided-wizard description, `contentTemplate: '{{__content__}}'`, version `1.0`, usage count `0`, active status, and the seed organization ID. Use the category supported by the existing Trust Deed configuration/product conventions; do not add PDF/master asset fields.
- Preserve an existing record on rerun; do not overwrite administrator-edited metadata.
- Add the initial `TemplateVersion` row only when the Trust Deed template is first created, using the existing built-in wizard convention and a clear Trust Deed v1.0 change summary.
- Do not add sample trust/author/trustee/witness data, template variables for compiler-owned fields, a generated document, or master-PDF assets.

### 2. Existing-organization provisioning — `server/src/services/documents.service.ts`

- Add a server-side Trust Deed template ID constant and `ensureTrustDeedTemplate(organizationId)` following the Gift Deed runtime helper.
- Return an existing organization-scoped Trust Deed record unchanged; create the minimal active HTML-backed record only when absent.
- Handle Prisma unique-constraint races consistently with the existing helper: on `P2002`, re-query the organization-scoped record and return only if it exists; rethrow otherwise. Do not swallow other errors.
- Keep this helper limited to template metadata. Do not add Trust Deed compiled-content validation, sanitization, generation, or save logic in Phase 7; those are Phase 8 work.

### 3. Template-list provisioning — `server/src/controllers/templates.controller.ts`

- Import and call `ensureTrustDeedTemplate` alongside the existing built-in template ensure helpers before the organization-scoped template list is fetched.
- Confirm the returned active template remains visible under the existing endpoint's status and organization filters.
- Preserve existing ordering, role filters, and other template behavior.

### 4. Phase 6 picker and navigation verification

- Confirm the registered active template appears as a selectable option in the Workflow Kanban task-assignment picker, which currently filters active template rows.
- Confirm `tpl_trust_deed` is excluded from the generic Document Generator grid and its featured Trust Deed card remains available.
- Confirm task/template launch branches route to `trust_deed_wizard`.
- Do not add a hard-coded or fabricated picker option.

## Implementation sequence

1. Recheck the current Gift Deed and Will seed blocks, conditional `TemplateVersion` creation, runtime ensure helpers, and template-list provisioning before editing.
2. Inspect schema uniqueness and organization scoping for `LegalTemplate` and `TemplateVersion`; keep duplicate handling consistent with the actual schema and working neighboring implementation.
3. Add the idempotent Trust Deed seed record and conditionally create its initial version row.
4. Add `ensureTrustDeedTemplate` and invoke it from the template-list endpoint.
5. Search all `tpl_trust_deed` references and confirm they match the canonical ID and Phase 6 route.
6. Run the server TypeScript check and `git diff --check`.
7. Before executing any seed, inspect the resolved database configuration and establish that it targets an isolated disposable database. Since the seed clears application tables, do not use an existing/shared/development database containing data to preserve.
8. If a safe disposable database is available, run the seed once and rerun it twice; verify one template record and one initial version row, then call the template-list API and select the real template in the task picker. If not available, do not seed; report the exact limitation and leave runtime verification for a safe environment.
9. Stop before Phase 8.

## Acceptance criteria

- The seed creates one active `tpl_trust_deed` record with the intended minimal wizard metadata and does not overwrite an existing record.
- Initial template-version history is created once for a newly seeded template and does not duplicate on reruns.
- The runtime ensure helper provisions the record for an existing organization where appropriate and safely handles only the expected unique-race condition.
- The template-list endpoint returns the active Trust Deed template.
- With a real registered record, the task-assignment picker displays and selects it; the Phase 6 routes continue to open `trust_deed_wizard`.
- The seed completes successfully and two reruns complete without duplicate-record errors on a verified disposable database. If a safe target is unavailable, this runtime acceptance criterion remains explicitly unverified; no potentially valuable database is used.
- No content sanitizer, generated-document persistence, PDF master, sample field data, or unrelated template behavior is added.
- Server TypeScript checking and `git diff --check` pass, or any pre-existing/environment failure is reported precisely.

## Exclusions

- Trust Deed HTML acceptance/sanitization and wizard-content bypass handling (Phase 8).
- Saving, reopening, editing, Vault, review, signing, delivery, or PDF generation.
- PDF master or field-map upload/registration; this phase only registers metadata for the current HTML wizard.
- Changes to Gift Deed, Will, Lease Agreement, or unrelated template registration beyond using them as reference patterns.

## Stop point

After registration code, server checks, and all safe runtime verification are complete, report the changed files and separate confirmed results from anything blocked by the destructive seed's environment requirements. Stop and wait for the user's explicit `PROCEED` before Phase 8 Backend Content Handling.
