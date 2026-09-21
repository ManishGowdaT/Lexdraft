# Will Wizard Draft and Partner Review Actions — Implementation Plan

## Goal

Make an assigned Will task persistable from the final **Witnesses** step. A lawyer must be able to save the Will as a draft and submit it to the Partner for review. Check and address the corresponding partner-side entry path without changing the existing document editor lifecycle or other agreement workflows.

## User-visible problem

The supplied screenshot shows the lawyer opening an assigned Will task and reaching **Step 6 of 6 — Witnesses**. The step has the two witness fields and a live HTML preview, but its footer only offers **Back**. There is no way to save the completed form to the Document Vault or start Partner review.

## Findings and root cause

### Assigned lawyer path

1. `src/components/dashboard/EmployeeDashboard.tsx` opens an assigned task by setting `selectedTaskId` and `selectedTemplateId`, then routing `tpl_will` to `will_wizard`.
2. `src/components/workflow/LawyerWorkbench.tsx` has the same assigned-task route for `tpl_will`.
3. `src/App.tsx` renders the shared `<WillWizard />` for `will_wizard`.
4. `src/components/agreements/WillWizard.tsx` currently owns its form state locally. It does not call `useApp()`, read `selectedTaskId`, resolve the assigned task/client/matter, or call `generateDocument` or `submitDocumentForReview`.
5. Its final-step footer only renders the Back button; unlike `SpecialPowerOfAttorneyWizard`, there is no final-step **Save to Document Vault** panel, save handler, busy state, or success/error handling.
6. As a result, the user's witness edits and all other Will fields remain only in React state and are lost on navigation/reload. No Will document is created, so there is also no document to submit to Partner review.

This is a Will wizard integration gap, not a missing backend review endpoint. `AppContext` already exposes `generateDocument(...)` and `submitDocumentForReview(id)`, and the backend Will template/compiler path already accepts canonical Will HTML and task linkage.

### Partner-side comparison

- `WillWizard` is shared and does not branch on role. A Partner who opens an ungenerated assigned Will task through the same wizard sees the same missing save controls. The defect therefore affects the partner-side **drafting-from-task** path too.
- For a Will that has already been generated, the Partner opens `document_editor` and `src/components/editor/LegalDocumentEditor.tsx` supplies the existing partner actions: **Sign-off Action** for a document under review, and delivery/renewal actions for an approved document. That existing generated-document review/sign-off path is distinct and should remain unchanged.
- Lawyers in the editor already get **Save Draft** and **Submit Review** for an eligible generated document. That does not help while the assigned task is still in the Will wizard because the wizard has not generated or selected a document yet.

## Proposed behavior

### Lawyer drafting an assigned Will

- Keep the existing six steps, field validation, live preview, and fixed legal language unchanged.
- On the Witnesses step, show the assigned task's client and matter as read-only context, matching other guided document workflows.
- Provide two explicit actions:
  - **Save Draft to Vault**: validate the full Will, generate/link the document to the exact selected task, persist it as `draft`, then open that exact document in the existing editor or Vault flow.
  - **Save & Submit for Partner Review**: perform the same validation and generation/link operation, then call the existing review submission action for the returned document ID. Open the exact document after successful submission so its status and review state are visible.
- Disable both actions while an operation is in progress. Surface validation and API errors and show a success message only after the requested server operations succeed.
- Use the task's client, matter, priority, due date, task ID, template ID/version, and the compiled canonical Will HTML. Do not allow an assigned task to be saved against another client's matter.
- Clear `selectedTaskId` only after a successful save/navigation so a failed save can be retried against the same assignment.

### Partner drafting from an ungenerated assigned Will

- The shared wizard should provide a safe **Save Draft to Vault** path for a Partner as well, since an ungenerated Will also needs to exist before partner review/sign-off can happen.
- Do not offer **Submit for Partner Review** to a Partner. The Partner is the reviewer; after a document is submitted by a lawyer, the existing editor's **Sign-off Action** remains the approval/rejection control.
- If the wizard is also opened outside an assigned task, preserve a usable non-task drafting path by requiring/selecting a client and active matter as other wizards do. Avoid changing the access rules or status transitions for generated documents.

### Existing document paths

- Opening an assigned task that already has `documentId` should continue to open that document in the editor. Do not route an existing document back into a blank Will wizard.
- Keep editor behavior unchanged: lawyer draft/resubmission controls and partner sign-off/delivery controls continue to be governed by document status and role.

## Implementation scope

1. **`src/components/agreements/WillWizard.tsx` — task and action integration**
   - Integrate with `useApp()` for `selectedTaskId`, tasks, clients, matters, current user, templates, `generateDocument`, `submitDocumentForReview`, selected-document/tab navigation, and toasts.
   - Resolve and validate the selected task and initialize/display its client and matter. Handle a stale/missing selected task explicitly instead of silently creating an unrelated document.
   - Add a guarded save handler that validates every Will field, serializes the state and compiled canonical HTML using the exact format expected by `generateDocument`, and includes the assigned task metadata.
   - For **Save & Submit**, generate first and submit the returned document ID second. Stop and retain the task context if either stage fails. Avoid submitting an absent/stale document ID.
   - Add a final-step save panel and pending/error states. Keep navigation validation behavior separate from save validation so clicking **Save Draft** still validates the complete Will and focuses the first invalid field.
   - Ensure the save panel and client/matter controls fit the scrollable final step and narrow-screen layout.

2. **`src/App.tsx` and task launchers — route contract review**
   - Confirm both `EmployeeDashboard` and `LawyerWorkbench` set the selected task before opening the Will wizard.
   - Confirm linked-document tasks continue to open `document_editor` and that non-assigned wizard launchers clear stale task selection when appropriate.
   - Change launchers only if the current navigation state fails these checks; avoid broad routing refactors.

3. **`src/context/AppContext.tsx` / API boundary — reuse existing lifecycle**
   - Reuse `generateDocument` with its optional `taskId`; the server verifies task organization and links generated documents to the task.
   - Reuse `submitDocumentForReview`, which refreshes documents, tasks, logs, and notifications.
   - Inspect error semantics before implementation: these context actions catch and toast errors rather than consistently rejecting. Ensure the wizard can distinguish success from failure, either by a focused return-value improvement or a small typed result contract, so it never navigates away or announces successful submission after a failed request.
   - Do not add a parallel endpoint or duplicate server-side lifecycle unless inspection during implementation proves an existing invariant is missing.

4. **Partner and lawyer role policy**
   - Gate **Save & Submit for Partner Review** to non-Partner users.
   - Permit Partner draft generation only where the current task/template permissions allow it; preserve server authorization as the source of truth.
   - Keep the Partner's existing editor approval/sign-off flow as the action after a lawyer has submitted the document.

## Implementation sequence

1. Reconfirm the Will generation request shape and task/client/matter invariants at the frontend and backend boundary.
2. Wire the wizard to the selected assigned task and initialize the correct client/matter context.
3. Implement full-form validation and a single guarded document generation handler.
4. Add final-step **Save Draft to Vault** and lawyer-only **Save & Submit for Partner Review** actions.
5. Make context action success/failure observable to the wizard; retain task selection and entered form data after failures.
6. On success, select/open the generated document and confirm the linked task and document statuses refresh.
7. Confirm Partner behavior for an ungenerated task, an under-review document, and an approved document; keep editor behavior unchanged.
8. Run targeted type checks and manually verify the role/status flows with real app data. Do not alter other agreement wizards.

## Acceptance criteria

- On the final Witnesses step, a lawyer opening an assigned Will task sees **Save Draft to Vault** and **Save & Submit for Partner Review**.
- Saving draft creates a canonical Will document linked to the exact assigned task and leaves it in `draft` status.
- Submitting for review creates/links the canonical Will and transitions that document through the existing review endpoint to `under_review`; the linked task reflects the existing workflow transition.
- Required-field validation identifies the first invalid step and does not create or submit an invalid Will.
- Errors during generation or review submission do not clear the selected task, discard form data, or show false success.
- A Partner opening an ungenerated assigned Will can save a draft where permitted but does not see the lawyer-only **Submit for Partner Review** action.
- A Partner reviewing an existing submitted Will still uses the editor's existing **Sign-off Action**; approved document delivery controls remain intact.
- Tasks already linked to a document continue to open that document rather than a blank wizard.
- Live preview, witness names, Will compilation, and all fixed template wording remain unchanged.
- Other agreement workflows and their action controls are unaffected.

## Verification scenarios

| Actor and starting point | Expected result |
| --- | --- |
| Lawyer opens assigned Will with no linked document; valid input; Save Draft | One draft Will is created and linked to that task; opens the new document. |
| Lawyer opens assigned Will; valid input; Save & Submit | Will is created, submitted via existing review flow, and appears under Partner review. |
| Lawyer attempts save with missing required data | Wizard navigates to and focuses the first invalid field; no document is created. |
| Generation API fails | Form and selected task remain available; no success state/navigation. |
| Review API fails after generation | Draft remains linked and recoverable; show submission failure and do not claim it is under review. |
| Partner opens ungenerated assigned Will | Draft action is available when authorized; lawyer review-submission action is absent. |
| Partner opens submitted Will | Existing editor sign-off/rejection actions are available as dictated by document status. |
| Lawyer opens task already linked to a Will | Existing linked document opens in editor; no duplicate blank draft is generated. |

## Out of scope

- Reworking Will field definitions, validation rules, legal text, witness positioning, or preview layout.
- Replacing document editor controls or changing the existing review/sign-off state machine.
- Applying the Will save panel to other agreement wizards.
- Adding autosave, a new persistence format, database migrations, or new review endpoints without evidence they are required.
