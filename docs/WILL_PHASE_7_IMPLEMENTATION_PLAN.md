# Will Phase 7 Implementation Plan — Template Registration

## Purpose

Register the built-in Will wizard as the stable template `tpl_will`, following the existing Gift Deed registration and lazy-provisioning patterns. This makes the active Will template available to template listings and task assignment pickers for existing and newly seeded organizations. Phase 7 only registers template metadata; document generation and lifecycle integration remain in Phase 8 and later.

## Source of truth and constraints

- Follow the phase sequence in the supplied Will implementation plan and the existing Gift Deed behavior in this repository.
- Use the stable ID `tpl_will` consistently with the Phase 6 navigation paths.
- Keep the registration HTML-backed (`contentTemplate: '{{__content__}}'`) to match the current Will wizard/compiler architecture. This does not satisfy the source specification's PDF-master-template requirement; resolving that architecture difference is outside this registration phase.
- Add only static template metadata. Do not seed example testator/beneficiary details, legal clauses, field defaults, or generated documents.
- Do not change generation sanitization, content preservation, save/reopen behavior, review, signing, or Vault flows; those belong to Phase 8 or later.

## Current patterns to follow

- `server/prisma/seed.ts` registers Gift Deed with a stable ID and creates its initial version-history row only when the template did not already exist.
- `server/src/services/documents.service.ts` contains `ensureGiftDeedTemplate(organizationId)`, including organization-scoped lookup and recovery from Prisma unique-constraint races (`P2002`).
- `server/src/controllers/templates.controller.ts` ensures built-in templates before returning the template list.
- `src/components/workflow/WorkflowKanban.tsx` builds task assignment options from active templates. With a registered active Will record, its existing filter should make it selectable.

## Planned changes

### 1. Prisma seed registration — `server/prisma/seed.ts`

- Add `tpl_will` using the same idempotent lookup/create structure as Gift Deed.
- Use these metadata values unless the existing schema or neighboring built-in registration conventions require a compatible adjustment:
  - `name`: `Will`
  - `category`: `General`
  - `description`: concise explanation that it is the guided Will wizard
  - `originalFileName`: `Will_Wizard_v1.0`
  - `contentTemplate`: `{{__content__}}`
  - `version`: `1.0`
  - `usageCount`: `0`
  - `status`: `active`
  - `organizationId`: the seeded organization
- Add the initial `TemplateVersion` row only when the template is first created, using the existing Gift Deed version-history convention. A rerun must not add duplicate version rows or overwrite administrator edits.
- Do not populate PDF/master-template columns, wizard defaults, or sample user data in this phase.

### 2. Existing-organization provisioning — `server/src/services/documents.service.ts`

- Add a Will template ID constant and `ensureWillTemplate(organizationId)` using the Gift Deed helper as the direct model.
- Look up by both stable ID and organization. Return an existing organization-scoped record unchanged.
- Create the minimal active HTML-backed record only when absent.
- If a concurrent request causes Prisma `P2002`, query again for the organization-scoped record and return it; rethrow if no matching record exists. Do not swallow unrelated database errors.
- Keep the helper narrowly scoped to registration; do not add Will-specific content interpretation or generation behavior.

### 3. Template-list provisioning — `server/src/controllers/templates.controller.ts`

- Import and call `ensureWillTemplate` alongside the existing built-in ensure helpers before listing templates.
- Confirm the ensured template is returned through the existing organization-scoped template-list API and remains active so Phase 6 navigation and task assignment can use it.
- Preserve existing ordering and filtering behavior unless the API currently hides active built-ins; if so, make only the smallest Will-compatible adjustment supported by the current pattern.

### 4. Picker and navigation integration check

- Inspect `WorkflowKanban`'s active-template filter after registration is wired. Avoid adding a special case if an active `tpl_will` is already eligible.
- Confirm the Phase 6 generator card and guided-template routes still refer to `tpl_will` and open `will_wizard`.
- Verify that the actual task-assignment picker can display/select the real registered Will record; do not use a temporary or fabricated record.

## Implementation sequence

1. Recheck the live Gift Deed seed, version-history insertion, ensure helper, and template-list controller before editing. Preserve unrelated local changes.
2. Add the idempotent Will seed record and conditional initial version-history row.
3. Add the organization-scoped runtime ensure helper with the same unique-race recovery pattern as Gift Deed.
4. Call the ensure helper from the template-list endpoint so existing organizations get the built-in record.
5. Search for all `tpl_will` references and confirm Phase 6 entry points use the same stable ID.
6. Run the server TypeScript check. Before any seed run, inspect the seed's database effects and confirm it targets an isolated, disposable database: `server/prisma/seed.ts` begins by deleting all application data, including users, organizations, templates, and documents. Never run it against a shared or valuable development database. On an approved disposable database, run it three times total (initial run plus two reruns).
7. Inspect the resulting organization-scoped template and version counts; call the template-list API and verify the active record is returned; verify it appears and can be selected in the task picker.
8. Report changed files, seed rerun results, listing/picker visibility, and any environment limitation. Stop before Phase 8.

## Verification and acceptance criteria

- The first seed run completes successfully and registers one active `tpl_will` per seeded organization.
- Two further seed reruns complete without errors, duplicate template rows, or duplicate initial version rows.
- Existing records are not overwritten on reruns.
- Template-list provisioning creates the Will record for an organization that lacks it and safely handles the unique-constraint race.
- The template-list API returns the active Will template.
- The task-assignment picker displays the real Will record and allows it to be selected.
- Phase 6 navigation continues to route the Will selection to `will_wizard`.
- No sample personal data, generated document, legal content, or PDF asset is added.
- Server typecheck passes, or the precise pre-existing/environment failure is reported.

## Exclusions

- HTML compilation, preservation of compiled Will HTML through generation, or sanitizer bypass/changes (Phase 8).
- Saving/reopening generated documents, task-bound document persistence, client/matter association, Vault, review, approval, signing, or PDF rendering.
- Uploading or registering the PDF master template and field map; this phase follows the currently implemented HTML wizard architecture.
- Adding sample clauses, default testator/beneficiary values, or fake task-picker records.
- Changing generic template eligibility for inactive or unrelated templates.
