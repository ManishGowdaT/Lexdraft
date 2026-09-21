# Lawyer Dashboard Document Live Tracker — Implementation Plan

## Goal

Add a **Document Live Tracker** inside the lawyer-facing **Assigned Cases & Instructions** dashboard section. It should show the actual document lifecycle status for each case assigned to the signed-in lawyer, including cases that have already moved from drafting into partner review or approval. Keep existing dashboard KPIs, partner views, and other agreement workflows unchanged.

## Reference interpretation

The provided screenshot is the lawyer-role dashboard rendered by `src/components/dashboard/EmployeeDashboard.tsx`: it contains the exact **Assigned Cases & Instructions** heading and the four document KPI cards. `src/components/workflow/LawyerWorkbench.tsx` is the partner-facing lawyer assignment/oversight view and is not the dashboard shown in the screenshot.

## Current behavior and cause

- `EmployeeDashboard.tsx` renders assigned tasks on the left and shows case title, client, due date, priority, instructions, and a generic “Document linked” label. It does not show the linked document's actual status.
- The dashboard's `myTasks` list is restricted to task states `assigned`, `in_progress`, and `draft_ready`. Cases disappear from this section after transition to `under_review` or `approved`; completed tasks are excluded too.
- The backend task repository already returns a task's linked document with `id`, `title`, `status`, `currentVersion`, and `pdfExportUrl` in `GET /api/tasks`.
- `src/services/dataRepository.ts` maps task responses in `mapTask`, but currently drops the nested `document` relation. The frontend `WorkflowTask` type has `documentId` but no linked document summary.
- `AppContext` silently refreshes tasks every eight seconds, so the existing data refresh can keep the tracker current without a new polling mechanism or endpoint.
- `GET /api/documents` limits employee documents to documents they authored. A tracker based only on that list would miss an assigned case's linked document if another firm user authored it. Prefer the task's organization- and assignee-scoped linked document summary already returned by the task API.

## Proposed dashboard behavior

Inside **Assigned Cases & Instructions**, add a clearly labeled **Document Live Tracker** list/table using all tasks assigned to the signed-in lawyer, not just active drafting tasks. Keep the existing active-task filter and KPI calculations for the current assigned-case summary unless the design explicitly needs to include completed cases in its count.

Each tracker row should show:

- Case/document title (linked document title when available, otherwise task title/template name).
- Client and target due date.
- Document status badge, when a linked document exists.
- Current document version when present.
- Workflow status as a separate secondary label when useful, so task status is not confused with document status.
- A direct open action: linked documents open in the existing Vault/editor flow; tasks without a document use the existing **Draft Document** action and guided-template route.

Use real API data only. Do not add mock tracker rows or infer a document from client, matter, template name, or “most recent” document.

### Status display rules

Map the existing `DocumentStatus` values explicitly:

| Stored document status | Dashboard label |
| --- | --- |
| `draft` | Draft |
| `under_review` | Under Review |
| `approved` | Approved & Sealed |
| `rejected` | Changes Requested |

When a task has no linked document, show **Not Generated** for document status and show its task status separately (for example, Assigned or In Progress). When task status is `completed`, show that as a workflow completion indicator; do not relabel it as a document status. Do not infer delivery, client-approval, or signature completion from `approved` alone.

## Planned code changes

1. **`src/types/index.ts`**
   - Add an optional, nullable linked-document summary to `WorkflowTask`, with the fields consumed by the tracker: `id`, `title`, `status`, `currentVersion`, and optionally `updatedAt` if the API exposes it.
   - Keep task `status` and document `status` separately typed; do not overload the existing `WorkflowTask.status` field.

2. **`src/services/dataRepository.ts`**
   - Extend `mapTask` to map the nested API `document` summary to the new optional frontend property.
   - Normalize missing or null relations safely. Preserve the existing `documentId` mapping and latest client-approval mapping.

3. **`server/src/repositories/tasks.repository.ts`**
   - Keep the existing task include, which already selects the linked document's status and version.
   - Add `updatedAt` only if the UI uses a “last updated” label. Do not expand the relation to full document content, variables, comments, or versions.
   - Preserve employee assignee and organization scoping provided by `listTasks`.

4. **`src/components/dashboard/EmployeeDashboard.tsx`**
   - Derive `myAssignedTasks` from all tasks assigned to the current employee, so under-review, approved, and completed cases remain trackable.
   - Keep `myTasks` (active states) for existing active-case counts and header copy to avoid changing KPI meanings.
   - Add the Document Live Tracker beneath the existing instructions/list within **Assigned Cases & Instructions**. Render clear loading/empty states, a compact status badge, version, client, and due date.
   - Add explicit status labels and styles for all `DocumentStatus` values. Use “Not Generated” when there is no linked document.
   - Reuse the existing open document/task handlers and preserve the current guided-wizard routes.
   - Keep the Partner dashboard branch and `LawyerWorkbench` untouched.

5. **Existing refresh path**
   - Rely on `AppContext`'s eight-second task refresh for updates. Do not add another timer, new endpoint, database table, or migration.
   - Confirm status updates after generation, draft save, submission, review decision, and completion appear on the dashboard at the next existing refresh; direct local state refresh after actions should continue to work as it does today.

## Implementation sequence

1. Recheck the exact EmployeeDashboard branch and current task DTO before editing; preserve unrelated worktree changes.
2. Add the typed linked-document summary and map the current `/tasks` response.
3. Add the dashboard's all-assigned-task source while retaining active KPI semantics.
4. Add the Document Live Tracker within the existing Assigned Cases & Instructions area with explicit document/task statuses.
5. Confirm all row actions use the linked document ID or the exact assigned task; never use title matching or a fallback document.
6. Run frontend and backend TypeScript checks and inspect the responsive dashboard at desktop and narrow widths.
7. Verify with real tasks covering: no document, draft, under review, rejected, approved, and completed. Confirm the tracker updates through the existing task refresh and excludes tasks assigned to other lawyers.
8. Report the files changed, status mapping, refresh behavior, and verification results.

## Acceptance criteria

- The lawyer dashboard visibly contains **Document Live Tracker** inside **Assigned Cases & Instructions**.
- Each assigned case displays its current linked document status, or **Not Generated** when there is no linked document.
- Cases remain visible in the tracker through `under_review`, `approved`, and `completed` workflow states.
- Task workflow state and document status are displayed distinctly.
- Document title/version/status come from the exact task's linked document relation; no document is guessed from the client or template.
- Opening a linked row opens that exact document; an ungenerated task opens its assigned template through the existing route.
- The existing eight-second refresh updates status without a new polling loop.
- Employee sees only tasks assigned to them; partner and unrelated agreement workflows retain current behavior.
- Empty and narrow-screen states remain understandable and usable.
- TypeScript checks pass; real lifecycle-state verification is reported with evidence or a clear environment limitation.

## Exclusions

- Changes to the partner oversight workbench, Workflow Kanban semantics, document review transitions, client approval, signing, delivery, or task lifecycle.
- New database schema, migration, endpoint, or document-content exposure in the task API.
- Replacing the existing dashboard KPI definitions or using mock/example tracker records.
- Inferring an unrelated document when `task.documentId` or its included document relation is absent.
