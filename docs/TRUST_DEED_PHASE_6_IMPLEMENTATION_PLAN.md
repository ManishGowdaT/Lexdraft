# Trust Deed — Phase 6 Implementation Plan: Navigation Entry Points

## Goal

Make the Trust Deed wizard discoverable from Document Generator and available for assignment as a document task. Keep the wizard out of the generic variable based template grid, so users are directed to the guided Trust Deed flow.

## Source-plan requirement

The pasted implementation plan calls for a featured Document Generator card, filtering the guided template from the generic grid, and explicit verification in the task-assignment template picker. It names task-picker visibility as a stop criterion. Preserve that requirement during implementation; do not assume adding the card alone completes the phase.

## Current implementation findings

- The Document Generator has featured guided-wizard cards and a generic grid. `isGuidedWizardTemplate` plus `guidedWizardTemplateIds` controls the generic-grid exclusion. Trust Deed must be added to this list when its canonical template ID is established in Phase 7 (`tpl_trust_deed`).
- The generic grid card count is computed separately and also uses `guidedWizardTemplateIds`; update/check the count so Trust Deed is counted once, not omitted or double-counted.
- The task assignment picker is in `src/components/workflow/WorkflowKanban.tsx`. It lists active templates dynamically and does not currently have a Trust Deed-specific exclusion. Confirm that an active `tpl_trust_deed` record remains selectable there after Phase 7 registration.
- The Lawyer Workbench and Employee Dashboard open assigned tasks with explicit template-ID-to-wizard routing branches. `src/components/templates/TemplateStudio.tsx` also has guided-wizard routing in `handleDraftFromTemplate`. These existing paths should recognize `tpl_trust_deed` so Trust Deed assignments and template actions do not fall through to the generic Document Generator.
- Phase 5 already added the `trust_deed_wizard` route and typed tab.

## Planned files

### `src/components/generation/DocumentGenerator.tsx`

1. Add a featured Trust Deed guided-wizard card, following the neighboring agreement wizard cards in layout, keyboard accessibility, theme support, and styling.
2. On activation, clear stale selected task/template state where the neighboring guided cards do so, then set the active tab to `trust_deed_wizard`.
3. Add the Phase 7 canonical template ID (`tpl_trust_deed`) to `guidedWizardTemplateIds`, so it is filtered from the generic grid. Update the displayed available-template count if required by the current counting formula.
4. Confirm there is only one Trust Deed card and no generic Trust Deed entry.

### `src/components/workflow/WorkflowKanban.tsx`

Inspect the template picker filter and selection behavior. Ensure an active Trust Deed template is present and selectable for task assignment. Because template seed/registration is Phase 7, do not create a template record here or fake a picker option in production code. Add only picker logic that is necessary for guided template compatibility; otherwise record the dynamic active-template behavior and verify it after Phase 7.

### `src/components/workflow/LawyerWorkbench.tsx` and `src/components/dashboard/EmployeeDashboard.tsx`

Add the Trust Deed template ID branch beside the other guided template routes so opening an assigned Trust Deed task opens `trust_deed_wizard` instead of generic Document Generator. Preserve the existing task selection context setup.

### `src/components/templates/TemplateStudio.tsx`

Add the Trust Deed template ID branch to `handleDraftFromTemplate` so drafting from the registered Trust Deed template opens its guided wizard.

## Scope boundaries

Included: discoverability card, guided-template filtering, task-picker compatibility/verification, and existing task/template launch routes for Trust Deed.

Excluded: adding the template seed/record (Phase 7), backend content handling and persistence (Phase 8), wizard save/review behavior, changes to other agreement flows, and adding a fake or hard-coded template option to the assignment picker.

## Implementation sequence

1. Confirm the canonical template ID from the phase plan/spec is `tpl_trust_deed`; use the same constant or literal consistently with Phase 7 registration.
2. Add the accessible Trust Deed featured card and add its ID to the guided-template filter/count logic in Document Generator.
3. Add the template-ID-to-wizard route in the Lawyer Workbench, Employee Dashboard, and Template Studio guided launch handlers.
4. Inspect the Workflow Kanban task assignment picker filters and verify it will expose an active `tpl_trust_deed` record without treating it as a generic wizard failure. Do not manufacture the record during this phase.
5. Run `npx tsc --noEmit` and `git diff --check`.
6. Smoke-check the featured card opens the Trust Deed wizard, the generic grid does not show a duplicate Trust Deed entry, and route handlers target the Trust Deed wizard. Once Phase 7 registers the template, verify that Trust Deed appears in the task-assignment picker and can be selected.
7. Report any picker verification that is dependency-blocked by Phase 7 registration, then stop before Phase 7.

## Acceptance criteria

- Document Generator has a working, accessible Trust Deed guided-wizard card.
- Trust Deed is excluded from the generic variable template grid and is counted correctly in the generator's displayed template total.
- Opening an assigned Trust Deed task from Lawyer Workbench or Employee Dashboard routes to the Trust Deed wizard; launching the template from Template Studio does the same.
- The task-assignment picker supports the registered active Trust Deed template. No hard-coded fake template entry is introduced. If registration has not yet happened, the picker visibility check is explicitly deferred until Phase 7 and is not reported as passed.
- Existing guided wizard cards, assignment options, and other document workflows continue to behave as before.
- `npx tsc --noEmit` passes.

## Stop point

After the Document Generator card, guided-grid handling, launch routes, and applicable task-picker checks are complete, report changed files and verification results. Stop and wait for the user's explicit `PROCEED` before beginning Phase 7 Seed / Template Registration.
