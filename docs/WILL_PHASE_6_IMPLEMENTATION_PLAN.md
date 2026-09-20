# Will Phase 6 Implementation Plan — Navigation Entry Points

## Purpose

Make the Will wizard discoverable through the existing guided-template entry points and ensure built-in Will selections route to `will_wizard` rather than falling through to the generic variable generator. This phase adds navigation only; it does not register the template, seed a database, or connect wizard save/review behavior.

## Current patterns inspected

- `src/components/generation/DocumentGenerator.tsx` maintains `guidedWizardTemplateIds`, uses it to exclude guided templates from the generic grid, computes the displayed template count from that list, and renders featured wizard cards.
- `src/components/workflow/WorkflowKanban.tsx` renders the task-assignment template `<select>` from active templates, with a special eligibility condition for manual DOCX templates in review-ready state.
- `src/components/workflow/LawyerWorkbench.tsx` and `src/components/dashboard/EmployeeDashboard.tsx` open unstarted tasks and route known guided template IDs to their wizard tabs.
- `src/components/templates/TemplateStudio.tsx` sends built-in guided template selections to their owning wizard; unknown IDs fall back to the generic Document Generator.
- `src/App.tsx` and `src/context/AppContext.tsx` already route the `will_wizard` view from Phase 5.

## Scope and planned files

Expected navigation-only edits:

1. **`src/components/generation/DocumentGenerator.tsx`**
   - Add `tpl_will` to the guided wizard ID set.
   - Add a featured Will card that navigates to `will_wizard` and matches the established guided-card interaction pattern.
   - Confirm `tpl_will` does not also render in the generic grid and that the displayed count remains correct without double-counting.
   - Keep card text accurate: it opens an HTML wizard/preview as currently implemented; do not call it a PDF-master preview.

2. **`src/components/workflow/LawyerWorkbench.tsx`**
   - In the unstarted-task action, route `templateId === 'tpl_will'` to `will_wizard` alongside other guided template IDs.
   - Preserve the selected task/template state established by the existing action; do not add task persistence or save logic.

3. **`src/components/dashboard/EmployeeDashboard.tsx`**
   - Add the matching `tpl_will` task-open route to `will_wizard`.
   - Preserve existing task selection behavior and avoid changing unrelated routes.

4. **`src/components/templates/TemplateStudio.tsx`**
   - Route the built-in `tpl_will` selection to `will_wizard`, so it does not fall through to the generic field generator.
   - Do not change template creation, review, approval, or activation behavior.

5. **`src/components/workflow/WorkflowKanban.tsx`**
   - Inspect the task-assignment template filter and keep active `tpl_will` eligible when Phase 7 registers it.
   - Add an explicit guided-template eligibility rule only if required by current filtering logic. Do not fabricate a template record or widen eligibility for unrelated inactive templates.

No backend or registration files should change in Phase 6. Update only the exact entry points above that need Will routing.

## Task-picker sequencing dependency

The pasted plan places navigation in Phase 6 and template registration/seed in Phase 7. The current assignment picker is populated from the application’s template records, so `tpl_will` cannot appear in a real picker until Phase 7 registers it. Phase 6 can establish and type-check the eligibility path, then the **actual picker appearance and selection must be confirmed immediately after Phase 7** using the registered template. Do not insert a temporary fake template or claim the Phase 6 picker acceptance is complete before registration.

The task launchers can be wired to recognize `tpl_will` now, but the Phase 4 wizard does not yet consume selected task data or save documents. Task-bound client/matter behavior and persistence must be handled in the later lifecycle integration phase; Phase 6 only changes which view opens.

## Implementation sequence

1. Re-read each current Gift Deed entry and the precise branch/filter before editing; preserve local changes in these components.
2. Add `tpl_will` to `DocumentGenerator`'s guided-ID list and create the featured card with a direct `setActiveTab('will_wizard')` action.
3. Review the generic list filter and template count so a registered Will appears once as a guided card and is excluded from the generic variable-field list.
4. Add `tpl_will` task-open routing in `LawyerWorkbench` and `EmployeeDashboard`, retaining current selected task/template behavior.
5. Add `tpl_will` routing to the guided-template handler in `TemplateStudio`.
6. Inspect `WorkflowKanban` assignment options. Keep `tpl_will` eligible when active; defer live appearance confirmation until Phase 7 registration rather than adding placeholder records or broadening the filter.
7. Search all relevant guided-template ID lists and task-selection branches for missed routing paths; confirm the Will's `will_wizard` ID is used consistently.
8. Run `npx tsc --noEmit`. Then verify the Generator card opens the routed component, the generic list does not duplicate the Will, and the task picker displays/selects the registered Will after Phase 7.
9. Report paths changed, entry paths confirmed, picker registration dependency, and test/typecheck output. Stop before Phase 7.

## Acceptance and stop gate

- A featured Will card is visible in Document Generator and selects `will_wizard`.
- Once registered, the Will is excluded from generic variable-template rows and counted exactly once.
- Template Studio's built-in Will selection routes to the Will wizard.
- Unstarted Will tasks opened from both the Lawyer Workbench and Employee Dashboard route to the Will wizard.
- The task-assignment picker includes an active `tpl_will` and can assign it after Phase 7 registration; it is not represented by mock data.
- Existing guided-template routes and eligibility rules remain unchanged.
- TypeScript passes, or the actual failure is reported. The live picker-appearance acceptance item is explicitly pending Phase 7 until a real template record exists.

## Exclusions

- No Will template seed or organization registration (Phase 7).
- No backend generation/content bypass, sanitizer changes, document save/reopen, Vault, review, client approval, or signing (Phase 8 and later lifecycle work).
- No new route ID, browser URL, sidebar entry, or app-shell routing change (completed in Phase 5).
- No fake template records, sample data, or broad inactive-template allowance.
- No task assignment API or task-bound document persistence changes.
- No edits to other agreement cards, picker options, or task routes beyond the Will ID branch.
