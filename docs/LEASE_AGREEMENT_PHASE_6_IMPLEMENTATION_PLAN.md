# Lease Agreement Phase 6 Implementation Plan

## Phase 6 scope and stop gate

Make Lease Agreement discoverable and correctly routed from the existing generator and task workflows. Required outcomes:

1. A featured Lease Agreement guided-wizard card opens `lease_agreement_wizard` from Document Generator.
2. Lease Agreement is not duplicated in Document Generator's generic template grid or counted twice.
3. An active Lease template is available in task assignment, and tasks using it open the Lease wizard from the employee-facing task surfaces while retaining the selected task context.
4. Existing direct “draft from template” entry points do not divert Lease into the generic variable form.

The phase is UI and navigation work only. Do not register/seed the Lease template, alter save behavior, or change backend handling. Those belong to Phases 7–8.

**Stop gate:** the featured card opens the wizard; its generic-grid exclusion/count are correct; the active Lease template appears in the task-assignment picker; a task associated with Lease routes to the wizard from both Employee Dashboard and Lawyer Workbench; `npx tsc --noEmit` passes. Stop for the user's next `PROCEED` after Phase 6.

## Current implementation facts

- Phase 5 added `lease_agreement_wizard` to `NavTab` and connected it to `LeaseAgreementWizard` in `App.tsx`.
- The stable template ID is exported as `LEASE_AGREEMENT_TEMPLATE_ID` from `src/config/agreements/leaseAgreementConfig.ts` (`tpl_lease_agreement`).
- `DocumentGenerator.tsx` has a hard-coded `guidedWizardTemplateIds` list. Guided IDs are filtered from the generic template grid, and the displayed template count adds that list's length separately. Lease is not yet in that list.
- `WorkflowKanban.tsx` populates the assignment picker from active templates (plus its separate manual-DOCX review-ready exception). There is no current guided-wizard exclusion in that picker. Once Phase 7 supplies an active Lease template record, the existing filter should naturally include it; verify the actual option rather than assuming this.
- Both `EmployeeDashboard.tsx` and `LawyerWorkbench.tsx` dispatch task template IDs through explicit wizard branches. Neither currently handles `tpl_lease_agreement`.
- `TemplateStudio.tsx` has a “draft from template” dispatcher, and `CommandPalette.tsx` sends selected templates to Document Generator. Audit these direct template entry points so Lease does not fall through to generic variable generation after it becomes registered.

## Files and planned changes

### 1. `src/components/generation/DocumentGenerator.tsx`

- Import `LEASE_AGREEMENT_TEMPLATE_ID` from the Lease config.
- Add it once to `guidedWizardTemplateIds`. This keeps it out of `templates.filter(... && !isGuidedWizardTemplate(...))` and increases the guided count by one through the existing count formula.
- Add a featured **Lease Agreement (Guided Wizard)** card alongside Gift Deed and the other guided cards. Follow their established color/layout treatment and include concise copy that describes the seven-step flow and live agreement preview.
- Make the card activate `setActiveTab('lease_agreement_wizard')`. Keep it independent of template-record readiness, like the existing built-in wizard cards; the Phase 7 template record is still required for saving.
- Make activation keyboard-accessible using a semantic button or an equivalent button role with Enter/Space handling, without nesting invalid interactive elements.
- Check the displayed template count with the Lease ID excluded from the generic grid and included exactly once in the guided count.

### 2. `src/components/dashboard/EmployeeDashboard.tsx`

- In the existing no-document task launch mapping, add a `tpl_lease_agreement` case that selects `lease_agreement_wizard`.
- Preserve the current `setSelectedTaskId(t.id)` and template selection setup so `LeaseAgreementWizard` receives the selected task and locks/prefills its client and matter as it already does.
- Keep linked-document tasks opening the document in the Vault; the new branch applies only to unfulfilled tasks.

### 3. `src/components/workflow/LawyerWorkbench.tsx`

- Add the matching Lease task-ID branch in the existing task “Open” dispatcher.
- Preserve the task selection and existing handling of linked documents.
- Confirm the branch is reachable for the lawyer's assigned task list, not only from the Partner task board.

### 4. `src/components/workflow/WorkflowKanban.tsx`

- Inspect the rendered assignment `<select>` and its active-template filter. Do not add a hard-coded Lease option: assignment must reference a real template record, and Phase 6 must not create a record that Phase 7 owns.
- Verify that an active record with ID `tpl_lease_agreement` and the expected display name is included. Do not weaken active/processing rules for other template categories.
- Confirm selecting the option is what is stored in `assignTask({ templateId, ... })` and that the resulting task preserves that ID.

### 5. `src/components/templates/TemplateStudio.tsx`

- In `handleDraftFromTemplate`, add an explicit Lease ID branch to open `lease_agreement_wizard` rather than falling through to `document_generator`.
- Leave template approval/activation rules untouched; Phase 7 owns Lease registration and seed behavior.

### 6. `src/components/common/CommandPalette.tsx`

- Audit the template-result action. When the selected result is Lease, route directly to `lease_agreement_wizard` and close the palette instead of setting it as a generic Document Generator selection.
- Preserve the existing generic behavior for all other templates.

Use the exported Lease template ID constant in the new comparisons where practical. Do not create a new shared router or refactor the existing wizard dispatchers in this phase.

## Template picker dependency and proof

Template registration is explicitly Phase 7, but the task picker is populated from app data and displays active records. Do not create a static or fake `tpl_lease_agreement` option in Phase 6; that could let users assign tasks against a missing database template.

- If the environment already has an active Lease template record, verify its actual visible option and selected value in the running picker.
- If it does not, inspect the existing filter and verify inclusion with a controlled non-production fixture that represents an active Lease record. Record that the ordinary persisted picker option cannot be observed until Phase 7 registers the template. Re-verify the live picker immediately after Phase 7.
- Do not report the task-picker criterion as fully verified from source inspection alone. Clearly distinguish fixture evidence from a live persisted record.
- Do not create a real assignment in a production/shared environment. Use a local disposable fixture or a designated test environment for assignment-flow evidence.

## Implementation sequence

1. Re-read current code in the files listed above and preserve unrelated working-tree changes.
2. Update the Document Generator guided-ID list, featured card, generic filtering behavior, and count.
3. Add Lease task routing to Employee Dashboard and Lawyer Workbench, preserving selected task/client/matter context.
4. Add Lease-specific dispatch in Template Studio and Command Palette so registered Lease templates do not route into the generic editor.
5. Inspect Workflow Kanban's actual picker data and filter; make no picker code change if the generic active-template filter already includes Lease.
6. Search all app source for `tpl_lease_agreement`, `LEASE_AGREEMENT_TEMPLATE_ID`, and existing wizard task-dispatch branches. Review every relevant occurrence to ensure no unhandled entry path remains.
7. Run `npx tsc --noEmit` and resolve only Phase 6 errors.
8. Verify the featured card activation, generic-grid absence/count, task picker visibility (live record or controlled fixture with an explicit limitation), and the Employee Dashboard/Workbench task launch paths. Confirm the new ID reaches the Lease wizard and that assigned task context remains selected.
9. Review the diff to ensure no seed, backend, save-pipeline, or unrelated agreement changes were included.

## Explicitly out of scope

- Adding or changing the `NavTab` union or App switch; Phase 5 completed that work.
- Adding template seeds, database records, migrations, or activation state; Phase 7 owns registration.
- Adding a hard-coded task-picker option for a template that is not in app data.
- Guided-content sanitizer/bypass changes, document-editor preservation, save/reopen verification, or PDF rendering; Phase 8 owns backend handling and Phase 9 owns full lifecycle verification.
- Modifying Gift Deed, Release Deed, SPA, House Rental, Agreement of Sale, Manual DOCX Selection, or shared wizard behavior.

## Phase 6 completion report

Report:

- Files changed and behavior added to the Document Generator card, generic filtering/count, and task launchers.
- Whether Template Studio and Command Palette route Lease directly to its wizard.
- Task-picker evidence and whether it came from a persisted active record or a controlled fixture; if no real record exists yet, state that Phase 7 must confirm live visibility.
- Confirmation that an assigned Lease task opens the Lease wizard with the selected task context preserved.
- Exact `npx tsc --noEmit` result and any limitations.

Do not start Phase 7 before the user sends `PROCEED`.
