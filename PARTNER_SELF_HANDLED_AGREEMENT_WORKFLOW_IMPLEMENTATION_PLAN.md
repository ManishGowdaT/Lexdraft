# Partner Self-Handled Agreement Workflow — Implementation Plan

## Implementation status (1 October 2026)

Implemented in the current workspace:

- Workflow assignment now offers “Handle myself” for the current Partner while retaining associate lawyer assignment.
- The task service accepts employee assignment or self-assignment by the creating Partner; it rejects assigning a task to a different Partner.
- Workflow task cards identify a Partner’s own assignment.
- Trust Deed and Will wizard flows allow a Partner-owned task to save and send directly to the client. Other guided agreement wizards already save the linked task document into the editor, where the Partner client-send action is available.
- The existing client approval and signing paths remain in use.

Verification completed: frontend `npm run typecheck`, server `npm run typecheck`, and `git diff --check` all pass. Automated tests were not run.

## Problem and diagnosis

A Partner (`BOSS`) can create workflow tasks, edit agreements, send draft-ready agreements to a client, and start signing after client approval. The current assignment UI prevents a Partner from handling a task personally:

- `src/components/workflow/WorkflowKanban.tsx` builds `assignableLawyers` from `users` with role `employee`, initializes the assignee from that list, and makes a valid associate lawyer a required selection.
- The task creation API is Partner-only (`server/src/routes/tasks.routes.ts`), but its schema accepts any non-empty `assigneeId`. `server/src/services/tasks.service.ts` checks that the assignee belongs to the organization, but does not enforce the documented EMPLOYEE-only constraint. This means the UI and backend disagree; the normal UI path, not a deliberate backend role restriction, is blocking Partner self-assignment.
- Several guided agreement wizards explicitly disable Partner draft submission (for example Trust Deed and Will). That rule assumes every draft belongs to an associate and must pass Partner review. It needs an explicit path for a task assigned to the current Partner.
- The Partner can already send a `draft_ready` task to the client: `WorkflowKanban` renders that action for draft-ready tasks, and `sendAgreementToClient` restricts only an EMPLOYEE sending a task not assigned to them. The signing action is separately Partner-only and is available after client approval.

This plan adds a deliberate Partner self-handled lane while preserving the existing associate review lane and server-side tenant/access checks.

## Intended behavior

1. A Partner assigning a task can select an associate or “Handle myself”.
2. A self-handled task is assigned to the current Partner and retains the same client, matter, template, due date, notes, audit attribution, and document linkage as other tasks.
3. The Partner can create or reopen/edit the linked agreement and save a draft.
4. The Partner can submit their own draft directly to client review without requiring a second Partner review. The task enters `under_review`, and the existing client approval, notification, and token flow is used.
5. After client acceptance, the existing Partner signing action starts the signing process. Rejections return the task to an editable state with the existing review feedback flow.
6. Associate-assigned tasks continue to require the existing lawyer submission and Partner review flow.

## Implementation phases

### 1. Define task ownership and validation rules

- Confirm from `UserRole`, workflow status transitions, review records, and existing product language that a task may be assigned to either an `EMPLOYEE` or the assigning `BOSS` only. Do not allow a Partner to assign another Partner unless that is an explicitly supported collaboration feature.
- Add a server-side validation rule in `server/src/services/tasks.service.ts`: the assignee must belong to the organization and be either an employee or the requesting Partner themselves. Reject other Partner IDs with `422`.
- Pass the authenticated assigning user ID and role into task creation validation as needed. Keep the route Partner-only and keep organization checks intact.
- Update stale service comments and API documentation to describe both allowed assignee cases.

### 2. Add “Handle myself” to task assignment

- In `WorkflowKanban`, offer the current Partner as an assignee option, labeled clearly (for example, “Handle myself — {name}”), alongside associate lawyers.
- Default to the existing associate choice to avoid silently changing current assignment behavior. Permit the Partner to select themselves explicitly.
- Validate the selected value against the current Partner plus organization-scoped lawyers; retain all current client, active-matter, template, due-date, and assignment error handling.
- Ensure async loading of users does not reset a self-selection, and show Partner ownership in the task card without labeling that person as a lawyer.

### 3. Support the self-handled drafting and review transition

- Identify each agreement entry path that currently assumes an employee submits for Partner review (including `TrustDeedWizard`, `WillWizard`, and any task-linked equivalents discovered in implementation).
- For a task assigned to the current Partner, allow Save Draft and a direct “Save & Send to Client for Review” action. Keep the existing employee “Save & Submit for Partner Review” behavior unchanged.
- Persist the generated/edited document against the exact assigned task and preserve its client/matter/template identity; do not create a duplicate task or infer a task from document name.
- Set/advance the self-handled task to `draft_ready` before invoking the existing send-to-client service, or use an equivalent service operation that performs the transition and send consistently. Avoid UI-only status mutation.
- Check the status transition state machine and any document version/snapshot requirements so the send operation uses the latest saved version.

### 4. Keep authorization and signing secure

- Confirm server authorization permits the owning Partner to save/update the linked draft, send it for client review, and start signing only after required client approval.
- Enforce task and document organization ownership and task-document-client-matter-template linkage in all write endpoints.
- For EMPLOYEE callers, retain assignee-only access. For Partner callers, retain organization scoping and existing approval/signing prerequisites.
- Keep client notification, single-use review token, approval/rejection, and signature audit flows unchanged.

### 5. Verification and regression coverage

- Add focused tests for task creation validation: Partner self-assignment succeeds; employee assignment succeeds; assigning a different Partner fails; cross-organization assignees fail.
- Add UI coverage for selecting “Handle myself”, persistence of selection after user loading, and the Partner-owned task card.
- Add workflow coverage for Partner self-handled task: create → generate/edit/save → direct client review → client accept/reject → signing eligibility. Verify the latest saved document version is the one sent.
- Regression-check associate-owned tasks: lawyer submission still enters Partner review; Partner review still sends to client; employee access remains limited to assigned tasks.
- Verify API-level rejection of unauthorized task/document IDs and invalid status transitions, not only UI button visibility.

## Acceptance criteria

- A Partner can explicitly assign an agreement task to themselves.
- The Partner can finish editing, save the linked document, and send it to the client for approval without assigning it to a lawyer first.
- Client approval enables the same Partner-only signing action currently used by the existing flow.
- Associate assignment and review behavior is unchanged.
- The backend enforces allowed assignees, ownership, organization scope, document linkage, and status prerequisites.

## Scope notes

- This is a workflow capability change, not a change to client approval policy or signature ordering.
- The plan does not infer that partners should be allowed to assign tasks to other partners. That remains explicitly disallowed until a separate collaboration requirement is defined.
- Implementation should inspect all task-linked agreement wizards before changing shared submission behavior; only wizards with an actual partner self-handling blocker should be modified.
