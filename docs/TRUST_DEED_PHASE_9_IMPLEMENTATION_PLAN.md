# Trust Deed — Phase 9 Implementation Plan

## Goal

Complete a safe, evidence-based end-to-end check of the Trust Deed workflow, from task assignment through final document generation. Phase 9 must also add the missing wizard lifecycle controls needed to run that check: the current Trust Deed wizard keeps its state in memory and has no save or submit actions.

The acceptance target is the existing HTML preview and generated document pipeline. This phase does not alter fixed legal wording, replace the supplied template, or change other agreement workflows.

## Source checklist

The supplied implementation plan defines these stages:

1. Create and open the wizard.
2. Fill all fields, all five trustee slots, and both witnesses.
3. Confirm live preview updates at every step.
4. Save a draft.
5. Reopen and confirm an exact match, especially the long static sections: objects (a–o) and the powers clause.
6. Edit and save again.
7. Submit for review.
8. Complete partner review.
9. Complete client review by approval or rejection.
10. Complete signing.
11. Confirm the final document matches the last-seen preview.
12. Confirm version history, status, and audit log.
13. Assign a task using this template to a test lawyer and confirm it reaches their workbench.

The source plan requires explicit notes for any stage that cannot be reached. Completion requires evidence for all 13 stages or documented limitations, followed by user confirmation that the feature is complete.

## Current implementation findings

- `TrustDeedWizard` compiles a live preview from local React state, but does not persist that state or show Save Draft / Submit for Review actions.
- The Trust Deed task routes and template registration were added in earlier phases, but registration has not been verified against a safe database.
- Phase 8 added Trust Deed generation and draft handling, but real database-backed save, reload, and lifecycle behavior have not been verified.
- The shared document editor already provides the broader draft, review, client review, signing, and version-history workflow used by other document types. Phase 9 should connect Trust Deed to those existing paths and fix only Trust Deed-specific gaps discovered by evidence.
- `server/prisma/seed.ts` can reset application data. It must not be run against a shared or production database.

## Scope

### Included

- Bind the wizard to the active task, client, matter, and current user when opened from a workbench.
- Add required-field validation and Save Draft / Submit for Review actions, using the existing document APIs and editor lifecycle.
- Persist the Trust Deed field state alongside the canonical generated content so reopening can restore the values and preview.
- Support editing and saving an existing Trust Deed draft without creating duplicate documents on retry or repeat submission.
- Verify the existing partner review, client review, signing, version history, status, and audit paths for Trust Deed.
- Correct Trust Deed-specific integration issues found during the run, preserving other document workflows.
- Record evidence and any environment limitation for each of the 13 stages.

### Excluded

- Changing fixed Trust Deed legal wording or the supplied template layout.
- Reworking the general workflow for other document types.
- Using production client information or sending real client communications as a test.
- Running destructive seed/reset commands against a shared database.

## Implementation and verification sequence

### 1. Safe test-environment preflight

1. Identify the configured database and confirm it is a disposable or dedicated non-production environment before writing any records.
2. Confirm the `tpl_trust_deed` template is registered and active. If registration is missing, use a non-destructive registration/migration path; do not run the destructive seed on a shared database.
3. Prepare synthetic test records: a test client, matter, partner, and test lawyer with the required roles and access.
4. Confirm outbound email/client notifications and signing integrations are sandboxed or disabled for the run. If no safe test mode exists, stop those external stages and record the limitation rather than contacting real users.
5. Capture the environment name and test record identifiers in the evidence log without recording secrets or real personal data.

### 2. Connect the wizard to document lifecycle

1. Follow the established Will/Gift Deed wizard patterns for app context, task loading, client/matter association, document generation, and navigation to the editor.
2. On an assigned task, load its client and matter and ensure the resulting document remains linked to that task. For a standalone wizard launch, use the existing client/matter selection pattern.
3. Add Save Draft and Submit for Review actions. Keep the actions visible at the final wizard step and provide clear disabled/loading/success/error states.
4. Validate required Trust Deed fields before submission, including the five trustee slots and two witnesses where required by the existing schema. Do not modify the legal text to make validation pass.
5. Persist both canonical `__content__` and the structured Trust Deed field state using the established document variables/data path. Preserve Phase 8 sanitization and canonical rendering rules.
6. Track the generated document ID after the first save. Subsequent saves update that draft instead of creating duplicates; retries must not submit a second document accidentally.
7. After save or submission, open the document in the existing editor and use its established review lifecycle. Reopening an existing Trust Deed must retain the saved state and render the same content.

### 3. Repair Trust Deed-specific lifecycle gaps

Use the test run to identify any broken transition or missing record association in the existing generic workflow. Make the smallest Trust Deed-scoped correction needed for:

- lawyer draft save and submit;
- partner approve/reject and return-for-changes behavior;
- client review approval/rejection;
- signing status and final document generation;
- version snapshots, document status, and audit entries.

Do not broaden changes to other agreement types unless a shared defect makes the Trust Deed path impossible; if that occurs, isolate the fix and record the regression checks required for affected workflows.

### 4. Execute the 13-stage acceptance run

Use one synthetic Trust Deed and retain the same record through the workflow. Record the document ID and task ID so every later result can be tied to the initial wizard run.

| # | Stage | Evidence to capture |
|---|---|---|
| 1 | Create and open wizard | Test task/template identifiers; wizard opens with the correct client and matter. |
| 2 | Fill all fields, five trustees, two witnesses | Saved field-state summary confirming every configured slot is represented. |
| 3 | Live preview at every step | Screenshots or a step-by-step record showing field edits reflected in preview. |
| 4 | Save Draft | Document ID, draft status, and successful save response. |
| 5 | Reopen and compare | Reopened values plus exact text comparison for objects (a–o), powers clause, and other fixed sections. |
| 6 | Edit and save again | Changed test value, updated preview, same document identity, and a new version entry. |
| 7 | Submit for review | Submission result, status transition, and assigned reviewer. |
| 8 | Partner review | Partner decision and resulting status/audit event. |
| 9 | Client review | Sandbox approval or rejection and corresponding status/audit event. Exercise both outcomes only if the workflow supports safely resetting or creating a separate synthetic document. |
| 10 | Signing | Test signing result and final status, or explicit sandbox/integration limitation. |
| 11 | Final document comparison | Compare the last-seen preview with the generated final output for wording, populated values, omissions, and visual layout. Record any renderer-specific differences. |
| 12 | History/status/audit | Version list, current status, and audit events for save, edits, review, client action, and signing. |
| 13 | Assign to test lawyer | Assignment record and proof the task appears in the test lawyer’s workbench and opens the Trust Deed wizard. |

### 5. Evidence and completion report

Maintain a compact evidence table with pass/fail/blocked for each stage, the relevant synthetic document/task identifiers, and links or screenshots where available. Distinguish direct observations from inferred behavior. Never claim a stage passed based only on typechecking or mocked UI state.

If a stage is blocked, state the precise cause (for example: no safe database, missing sandbox email/signing integration, or unavailable role account), what was verified up to that point, and what configuration or access is needed to complete it.

## Acceptance criteria

- The wizard is reachable from both a standalone launch and an assigned Trust Deed task.
- All configured Trust Deed fields, five trustee slots, and two witnesses survive save and reopen.
- Live preview reflects edits; fixed legal wording remains unchanged.
- Draft save and review submission are available and do not create duplicate documents.
- Partner review, client review, signing, final generation, version history, status, and audit behavior are each confirmed with real evidence or an explicit limitation.
- The final generated output is compared with the last preview; any unavoidable HTML/PDF rendering differences are listed rather than described as an exact match.
- Assignment reaches the intended test lawyer’s workbench.
- Other agreement workflows continue to use their existing paths.
- No production data is reset or modified for testing.

## Stop criteria

Stop after all 13 stages have evidence, or after every remaining stage has a precise environment limitation and required next action recorded. Present the evidence summary and ask the user to confirm feature completion; do not label the feature fully verified while a stage remains unverified.
