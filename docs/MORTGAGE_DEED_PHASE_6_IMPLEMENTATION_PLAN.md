# Mortgage Deed Phase 6 Implementation Plan — Navigation Entry Points

## Objective

Expose the Phase 5 `mortgage_deed_wizard` through the same product entry points used for existing guided agreements. Add a featured Document Generator card, prevent the registered template from falling into generic variable generation, and route template/task selections to the Mortgage wizard.

The stable template ID for all entry-point recognition is `tpl_simple_mortgage_deed`. Phase 7 will register that template. Phase 6 must not seed/register it or create a fake template record just to make it appear in a data-driven picker.

## Current entry-point behavior

- `DocumentGenerator.tsx` has manually rendered featured wizard cards and a `guidedWizardTemplateIds` array used to exclude guided templates from the generic template grid and to calculate the available-template count.
- `WorkflowKanban.tsx` builds the assignable-template picker from active templates in app state. It does not maintain a static allowlist; an active Mortgage template returned by the existing template source should appear without a one-off Mortgage option.
- Both `LawyerWorkbench.tsx` and `EmployeeDashboard.tsx` branch on an assigned task's `templateId` to choose the correct guided wizard. Unknown IDs fall back to Document Generator.
- `TemplateStudio.tsx` has a template-selection branch for built-in wizards, so selecting a Mortgage template there should also open the Mortgage wizard rather than generic generation.
- Phase 5 already added the internal tab value and app view for `mortgage_deed_wizard`.

### Picker/registration dependency

The task assignment picker is database/app-state-driven. Because Phase 7 is responsible for creating the active `tpl_simple_mortgage_deed` record, Phase 6 can wire the task path and verify the picker behavior with an existing matching active record or controlled fixture, but it must not fabricate or persist that record. If no active record is present in the available environment, report the picker visibility check as dependent on Phase 7 registration instead of claiming the template is assignable already.

## Target files

Expected changes:

- `src/config/agreements/mortgageDeedConfig.ts` — export one stable `MORTGAGE_DEED_TEMPLATE_ID = 'tpl_simple_mortgage_deed'` constant for frontend entry points and later registration reuse.
- `src/components/generation/DocumentGenerator.tsx` — use that constant in the guided-template ID list; add an accessible featured Mortgage Deed card; ensure the generic grid does not offer the template separately.
- `src/components/workflow/LawyerWorkbench.tsx` — recognize the Mortgage template ID in assigned-task opening and select `mortgage_deed_wizard`.
- `src/components/dashboard/EmployeeDashboard.tsx` — route its assigned-task opening path in the same way.
- `src/components/templates/TemplateStudio.tsx` — route selection of this built-in guided template to the Mortgage wizard and clear stale selected task context as appropriate.
- `docs/MORTGAGE_DEED_PHASE_6_IMPLEMENTATION_PLAN.md` — append an execution record after implementation.
- Focused tests only where current test conventions can cover extracted routing/ID logic without introducing broad UI dependencies.

`WorkflowKanban.tsx` is read-only by default for this phase: its picker already lists every eligible active template. Modify it only if inspection or a focused test proves that an existing filter suppresses the registered Mortgage ID; do not add a hardcoded option outside its active-template data source.

Do not edit app routing, seeds, server services, database schema, template content handling, save/submit flows, or other agreement entry points. Routing already belongs to Phase 5; registration belongs to Phase 7; persistence belongs to Phase 8.

## Required behavior

### Document Generator

- Add `MORTGAGE_DEED_TEMPLATE_ID` to `guidedWizardTemplateIds` so an active Mortgage template is excluded from the generic field-driven template grid and counted only once.
- Add one distinct featured card labeled “Simple Mortgage Deed (Guided Wizard)” with brief factual copy indicating step-by-step entry and a live HTML draft preview. Do not claim exact PDF-master fidelity.
- Use a semantic `<button>` with an accessible name rather than a clickable non-semantic container. Preserve the current responsive and dark/light theme styling conventions.
- When the card opens the wizard, clear a stale selected task and selected generic template before selecting `mortgage_deed_wizard`, so a prior selection cannot leak into the new flow.
- Keep existing card ordering/availability unchanged except for adding the new card and count.

### Assigned task paths

- When a lawyer opens an assigned task whose `templateId` equals the shared Mortgage ID constant, set the current selected task/template using the same existing task-context calls, then navigate to `mortgage_deed_wizard`.
- Apply the equivalent branch in `EmployeeDashboard` for its assigned-task entry.
- Preserve current handling and ordering for all existing template IDs, documents already attached to tasks, and unknown templates.
- This phase only routes into the existing Phase 4 component. It does not make task details populate Mortgage fields or enable draft saving; those behaviors need a later lifecycle phase.

### Template Studio selection

- If the selected registered template has the Mortgage ID, route to `mortgage_deed_wizard` instead of `document_generator`.
- Clear stale selected-task context where consistent with other built-in guided wizards.
- Do not change template approval/activation behavior or use Template Studio as a template registration substitute.

### Task assignment picker

- Leave its data source intact. An active template returned by `templates` is already eligible and rendered in the `WorkflowKanban` select.
- Do not add a hardcoded option, mock `LegalTemplate`, or client-side-only template row. Those would permit task assignment to a template not actually registered in the backend.
- Verify the Mortgage entry appears when an active template record with the reserved ID is present. If no such record exists before Phase 7, record the dependency clearly; do not run seeds or make server/database changes in Phase 6.

## Implementation sequence

1. Reconfirm all current entry-point patterns and the phase-5 tab value.
2. Export the shared stable template ID constant from the Mortgage config and replace repeated new literals with that constant.
3. Update Document Generator guided-template filtering/count and add one accessible featured card that resets stale selection context before opening the wizard.
4. Add Mortgage-specific task branches to Lawyer Workbench and Employee Dashboard before their generic fallback, preserving selection of the assigned task/template.
5. Add the Mortgage selection branch in Template Studio without changing other built-in template behavior.
6. Inspect the WorkflowKanban eligibility predicate. Keep it unchanged if it already admits any active registered Mortgage template; if a precise existing exclusion is found, make the smallest targeted correction and explain it in the execution record.
7. Run `npm run typecheck` and focused Mortgage Deed unit tests. If routing decisions are factored into a pure helper, add tests for the Mortgage ID and unchanged fallback cases.
8. Verify the card-to-wizard route and task-template route in an available app/browser harness. If the active Mortgage template record is unavailable, verify routing branches by isolated/static tests and record picker visibility as pending Phase 7, without inventing a backend record.
9. Review the diff to confirm it contains entry-point changes only and does not alter route definitions, data registration, generic document generation, or any other agreement's workflow.

## Verification checklist

- The featured Mortgage Deed card opens the Phase 5 wizard tab and clears stale selected task/template state.
- The generator's guided-template list includes the shared Mortgage template ID so no duplicate generic card appears.
- The available template count adds the Mortgage guided card exactly once.
- Lawyer and employee task openings route matching Mortgage tasks to the wizard while preserving existing task context.
- Template Studio routes the matching Mortgage template to the wizard.
- Existing active-template filtering in the assignment picker includes the matching template; no phantom option or template record is introduced.
- Existing Gift Deed, Trust Deed, Will, Lease, Release Deed, and other routes remain unchanged.
- `npm run typecheck` and focused Mortgage Deed checks pass.
- Any UI/browser verification and the Phase 7 picker-registration dependency are reported accurately.

## Acceptance criteria

- A user can open the Mortgage wizard from the featured Document Generator card.
- The reserved template ID is recognized by guided-template filtering, lawyer task routing, employee task routing, and Template Studio selection.
- An already active Mortgage template appears in the existing assignment picker through the normal template data source.
- The new navigation surfaces do not add, seed, or persist a Mortgage template row and do not enable generation or save/review actions.
- Existing agreement availability and workflows are unchanged.
- Verification results and any registration dependency are recorded.

## Stop point

## Phase 6 execution record

Implemented the shared `MORTGAGE_DEED_TEMPLATE_ID` constant in `src/config/agreements/mortgageDeedConfig.ts` and used it across the frontend entry points.

- Document Generator now excludes the ID from the generic field-driven grid, counts the guided card once, and shows an accessible Simple Mortgage Deed card that clears stale task/template selection before opening the wizard.
- Lawyer Workbench and Employee Dashboard route matching assigned tasks to `mortgage_deed_wizard` while keeping the existing task/template selection calls.
- Template Studio routes the Mortgage template to the wizard and clears stale selected task/template state.
- `WorkflowKanban.tsx` was not modified: the existing assignable-template picker already includes all active backend templates. No Mortgage template record is registered yet, so actual picker visibility is pending Phase 7 registration; no fake option or seed was added.
- `npm run typecheck` passed. Focused Mortgage Deed tests passed: 4 files, 22 tests, including the stable template-ID assertion. `git diff --check` passed.
- No app routes, seed/database changes, persistence behavior, or other agreement workflows were changed.

Phase 6 entry-point wiring is complete. The picker entry will become available when Phase 7 registers the active template. Phase 6 does not authorize Phase 7 template registration or Phase 8 document persistence/content handling.
