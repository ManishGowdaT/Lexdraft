# Assigned Client Read-Only for Lawyers — Implementation Plan

## Implementation status (1 October 2026)

Implemented in the current workspace:

- Added a shared read-only assigned client/matter summary that shows a loading state until the selected task is available.
- Applied the task-bound display to Agreement of Sale, Release Deed, Gift Deed, House Rental, Mortgage Deed, Lease Agreement, Trust Deed, Will, Special Power of Attorney, Document Generator, and its PDF template generator path.
- Hid client/matter selectors and client creation controls in assigned-task contexts; standalone Partner flows retain their selectors.
- Added task-loading and client/matter consistency guards before generation in the affected flows.
- Confirmed the server already validates task-linked generation against the task’s organization, template, client, and matter. Draft saves accept no client/matter fields, so edits cannot relink the document.

Verification completed: frontend and server `npm run typecheck`, plus `git diff --check`, pass. Automated tests were not run.

## Goal

When a Partner assigns a template task to a lawyer, the lawyer may view the task’s client and matter but must not change either or create/select a different client from that task flow. The Partner chooses the client and matter while creating the task. This must hold across all agreement templates and document generation entry points.

## Findings

The task model already carries `clientId` and `matterId`, and several forms initialize their state from the assigned task. The UI is inconsistent about making that context read-only:

- Already locked or shown as read-only in some paths: `LeaseAgreementWizard`, `SpecialPowerOfAttorneyWizard`, `WillWizard`, `TrustDeedWizard`, and task-linked `PdfTemplateGenerator`.
- Selectors remain editable in task-linked or generation flows in `AgreementOfSaleWizard`, `ReleaseDeedWizard`, `GiftDeedWizard`, and `HouseRentalWizard`; `MortgageDeedWizard` shows a read-only task summary in one branch but must be checked across all entry paths.
- `DocumentGenerator` has both task-linked generation and standalone client/matter selectors. Its behavior must be checked from task selection through all child generator routes so the task context cannot be dropped or bypassed.
- Current save handlers often compare selected client/matter against the task, which is a useful validation fallback, but it does not meet the read-only UI requirement and varies by template.

## Intended behavior

1. **Assigned task:** Use the client and matter on the task as the source of truth. Lawyers see those values as read-only text or disabled controls, with clear labels. They cannot switch clients, switch matters, open a create-client modal, or change the task linkage.
2. **Partner task setup:** The Partner selects or creates the client/matter when assigning the task. After assignment, the agreement’s client and matter stay bound to the task.
3. **Unassigned draft:** Preserve the existing standalone behavior for Partners. Separately audit lawyer access to unassigned creation routes; do not silently treat a missing task as authorization to select any client.
4. **Server enforcement:** Client and matter IDs submitted with a task-linked document must match the task’s organization, template, client, and matter. A forged browser request must not let a lawyer relink a task or document to another client.

## Implementation phases

### 1. Inventory all template and generation entry points

- Enumerate every agreement wizard under `src/components/agreements`, including House Rental, Agreement of Sale, Release Deed, Gift Deed, Lease Agreement, Trust Deed, Will, Mortgage Deed, and Special Power of Attorney, plus any other active or manual templates.
- Trace how each route receives `selectedTaskId`, loads its task, initializes client/matter, renders selectors or create-client actions, and calls `generateDocument` / save APIs.
- Trace `DocumentGenerator` and `PdfTemplateGenerator` from task selection through save. Identify places where a child view receives a task ID but not the canonical assigned client/matter.
- Record each selector, modal, and callback that can mutate client/matter. Include responsive/mobile and last-step save panels, not only the first visible form section.

### 2. Establish one canonical assignment context

- Add or reuse a shared task-context helper/component that resolves a loaded task into immutable `{ taskId, clientId, matterId, templateId }` context.
- While a `selectedTaskId` is present but its task has not loaded, show a loading/disabled state and prevent saving. Do not fall back to the first client or an editable selector.
- With a loaded task, derive the displayed client/matter directly from the task rather than local editable state. Keep the linked task ID through generation and save.
- For task-linked templates, render a consistent read-only client and matter summary. Remove/disable client creation actions in that context. Do not rely on `disabled` alone if the current component has another state-changing control.
- Preserve client and matter selection for authorized Partner standalone creation flows that have no assigned task.

### 3. Apply the lock consistently across templates

- Update Agreement of Sale, Release Deed, Gift Deed, and House Rental selectors and create-client buttons to use the canonical assignment context.
- Audit Mortgage Deed, Trust Deed, Will, Lease Agreement, and Special Power of Attorney for secondary selectors, wizard transitions, reopen/edit paths, and stale local state that could display or save a different client.
- Update Document Generator and PDF Template Generator so task context remains locked through the generated document path. For task-linked work, no template-specific child screen may re-enable client/matter selection.
- Keep standalone Partner flows working as today, including client creation where currently supported.

### 4. Enforce task/client linkage on the server

- Audit document create/update/save endpoints and task-document linking services.
- Require a task-linked document request to match the task’s `organizationId`, `templateId`, `clientId`, and `matterId`; require the authenticated lawyer to be the assigned user wherever the endpoint allows employee writes.
- Reject mismatches with a clear `403` or `422`, and do not mutate task/document linkage on rejected requests.
- Verify that document editing preserves the document’s client and matter and cannot change them through variables or generic update payloads.
- Keep Partner permissions and existing tenant isolation intact.

### 5. Verification and regression coverage

- For every active template, verify an assigned lawyer sees the correct client/matter, cannot change either, cannot create/select another client, and saves the document against the assigned task.
- Test task/user data loading delays, missing task IDs, invalid task/template combinations, and reopening a linked draft.
- Exercise API requests with altered client/matter IDs, a different task ID, and cross-organization IDs; verify rejection and no data changes.
- Confirm the Partner can still choose/create a client and matter during task assignment and use standalone Partner generation when no task is selected.
- Regression-check existing document save, Partner review, client approval, signing, and final document behavior for representative task-linked templates.

## Acceptance criteria

- For every template assigned to a lawyer, the assigned client and matter are visible but not editable anywhere in that task’s workflow.
- The lawyer cannot open a client-creation path from an assigned-task template screen or change client/matter by switching wizard tabs or generator modes.
- A task-linked document remains tied to the Partner-selected client, matter, template, and task after save and reopen.
- Backend requests cannot bypass these constraints by changing submitted IDs.
- Partner task assignment and authorized standalone Partner client selection continue to work.

## Scope boundary

This plan targets client/matter selection within assigned agreement work. It does not change access to the agreement’s legal content fields, nor does it remove existing standalone Partner client-management capabilities. Any broader rule that lawyers may never select a client in any unassigned workflow should be decided separately after the entry-point inventory identifies those flows.
