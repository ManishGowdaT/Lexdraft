# Phase 2 — Versioned persistence and APIs

Date: 20 October 2026. Status: backend implementation prepared; staging database and runtime acceptance remain open. This phase is not a production activation.

## Scope and protection

The new backend is gated by **both** `CLIENT_REQUESTS_ENABLED=true` and `CLIENT_INTAKE_ENABLED=true`. The new flag defaults to `false`; no actual environment file was changed. Keep it disabled until the partner and client screens in Phases 3–4 are integrated and the staging gates below pass. Existing clients cannot display structured intake merely by deploying this backend.

No production or development database was contacted or migrated in this implementation. Prisma validation and client generation used an explicitly non-routable local database placeholder. The additive migration must still be applied to a verified staging database before rollout. Existing startup scripts automatically apply pending migrations, so review the migration before deploying or running `server`'s `dev` script.

Existing catalog metadata, old intake JSON/version projections, public contact-only requests, legacy task requirements, approval, release, signing, payment and delivery flows retain their current contracts. No wizard, compiler, editor layout, export CSS, frontend screen or role/session middleware was modified. Only optional provenance parameters were added to generation/save schemas and transaction plumbing.

## Storage

| Model / extension | Purpose |
|---|---|
| `ClientIntakeConfiguration` | Organization/template scoped mutable builder draft, optimistic revision and current published pointer. |
| `ClientIntakeDefinition` | Append-only selected IDs/order/required policy, complete internal discovery and mapping snapshot, adapter/template version and source hash. |
| `ClientIntakeDraft` | Private owner-scoped partial answers/contact phone; revision checked saves and one submitted-request link. |
| `ClientIntakeSubmission` | Immutable original answers and subsequent corrections, checksum and author/time; per-request revision uniqueness. |
| `DocumentIntakePrefill` | Immutable task/submission/document-version provenance and selected leaf IDs. |
| `ClientRequest` | Nullable pinned definition, revision and original idempotent submission digest; old rows default to revision zero. |
| `WorkflowTask` | Nullable accepted submission FK, set atomically during conversion. |

Migration: `server/prisma/migrations/20261020150000_client_intake_versions/migration.sql`.

It adds tables and nullable/defaulted columns without deleting or rewriting existing answers. Foreign keys restrict deletion of referenced intake history; a document/version composite FK anchors provenance. SQL triggers reject updates/deletes of published definitions, submissions and provenance. Revision/bounds constraints complement application validation. The migration is transactional. These restrictions intentionally require a separate reviewed retention/anonymization process if intake history later needs deletion.

No eager history backfill is run. When enabled, a legacy correction captures the currently available pre-correction answers as a **legacy baseline**, then appends the correction. Legacy conversion captures the available baseline if needed. Earlier overwritten answers are not reconstructed or claimed as historical truth. New authenticated legacy submissions capture an original revision when the flag is enabled. Anonymous public contact-only requests keep their existing behavior.

## API contract

All paths below are under `/api`. New responses use `{status:'success', data:...}` and `Cache-Control: no-store`. Authenticated identity and tenant always come from existing authentication middleware and are rechecked in the service. New bodies use strict Zod schemas; no client-supplied key/type/path/mapping/tenant is accepted.

| Method / path | Allowed actor | Behavior |
|---|---|---|
| GET `/partner/client-intake/:templateId` | Partner | Exact authorized active template discovery plus saved builder draft. |
| PUT `/partner/client-intake/:templateId/draft` | Partner | `{expectedRevision,sourceHash,fields:[{fieldId,required}]}`; revision `0` creates. Incomplete dependencies may be saved privately; restricted/unknown/duplicate fields may not. |
| POST `/partner/client-intake/:templateId/publish` | Partner | `{expectedRevision,confirmPublicRelease:true}`; re-resolves source inside transaction, validates selection and client-safe condition projection, inserts immutable version and changes pointer atomically. Requires an already approved existing catalog/offering listing. |
| GET `/client/intake/:templateId` | Verified client | Published selected client-safe form; active catalog/offering and current source required. |
| POST `/client/intake-drafts` | Verified client | `{definitionId}`; only a currently published definition can start a draft. |
| GET `/client/intake-drafts` | Verified client | Own unsubmitted draft summaries, latest 100; no answer bodies in list. |
| GET `/client/intake-drafts/:id` | Owner client | Resume private answers with pinned form/revision. |
| PUT `/client/intake-drafts/:id` | Owner client | `{expectedRevision,answers,contactPhone}`; structural validation only; never creates a partner request. |
| POST `/client/intake-drafts/:id/submit` | Owner client | `{expectedRevision,idempotencyKey:UUID}`; full active/required/conditional checks, normalized valid phone, request + first submission + draft link + partner notifications atomically. |
| GET `/client/requests/:id/intake` | Owner client | Pinned selected form, current answers, response, status/revision and original/corrected answer history. |
| PATCH `/client/requests/:id/intake-answers` | Owner client | `{expectedRevision,answers}`; only while NEEDS_INFORMATION; append revision and return to SUBMITTED atomically. |
| GET `/partner/client-requests/:id/intake` | Partner | Stable-ID fields/answer revisions; no label-key collisions. |
| GET `/tasks/:id/client-intake` | Partner or assigned lawyer | Authorized immutable accepted submission, internal selected mappings and source/version metadata for Phase 5 preview; no document mutation. |

Structured requests use the existing partner review/conversion routes. Review and conversion require `expectedIntakeRevision` for a structured request. Conversion refuses requests awaiting client corrections. The request CAS includes the accepted revision; the task receives that exact immutable submission in the same transaction. Legacy conversion remains supported. The old answers endpoint refuses structured requests, and authenticated legacy submission cannot bypass a newly published structured form.

## Answer and client-schema contracts

Answers are keyed by stable field IDs. A group contains a child-ID keyed object; an object repeater contains an array of child-ID keyed objects; scalar repeaters retain scalar arrays. Reordering fields does not change IDs or mappings. The saved definition supplies the permitted tree and order.

`shared/clientIntake/submission.ts` implements bounded JSON validation, selected tree construction, client-safe projection and full nested validation. Limits: 64 KiB serialized answers, depth 16, 10,000 JSON nodes, 100 rows per collection (or stricter original limits), 2,000 characters per primitive text value and original field constraints. Drafts permit missing required values and incomplete repeaters; supplied values must still have supported shapes/types/options. Submission enforces required values, including correct handling of `false`/`0`, original row limits and original declarative conditions. Nonempty inactive answers are rejected with a correction message rather than silently erased.

The client schema omits internal mappings, aliases, source files, owner policy and unselected fields. Conditions use selected field-ID references instead of internal state paths. Unprojectable conditions block publication. Server validation reconstructs a temporary context only from trusted mapping paths; it never writes into document/wizard state. Unknown and prototype/content/layout keys fail closed.

The source fingerprint binds the reviewed Phase 1 adapter plus current template text and variable records. A changed template/source blocks new submission/prefill until a compatible intake is published; existing answers remain readable. A newly published selection does not change earlier drafts or requests pinned to a compatible previous version. Unsupported historical built-ins and unreviewed Studio eligibility remain locked. Studio fields are displayed for review, not automatically declared client-safe.

## Provenance extension

Generation and save accept optional `intakePrefill`:

```json
{
  "taskId": "task-id",
  "submissionId": "accepted-submission-id",
  "sourceHash": "64-character-sha256",
  "appliedFieldIds": ["agreement:stable-field-id"],
  "expectedDocumentVersion": 0,
  "confirmOverwrite": true
}
```

`expectedDocumentVersion` is zero for new generation and the current version for a saved document. The transaction validates active staff membership, lawyer assignment, task/request/client/matter/template identity, accepted revision and answer hashes, exact current source, document lock/version and selected leaf IDs. A save with provenance uses a version CAS. Provenance is inserted in the same transaction as the document/version save, and invalid provenance causes rollback. All existing calls without this optional object retain their previous path.

This records verified source and declared applied IDs; it does **not** implement wizard merge, alias synchronization, field conflict comparison or prove that arbitrary submitted document content matches those answers. Phase 5 must perform the reviewed merge and create this payload. Phase 6 must prove PDF/Word/layout fidelity using existing compilers. No alignment guarantee is claimed by Phase 2.

## Files

- `server/prisma/schema.prisma` and the additive migration above.
- `server/src/config/env.ts`, `server/src/app.ts`.
- New `server/src/routes/client-intake.routes.ts`, `server/src/schemas/client-intake.schemas.ts`, `server/src/services/client-intake.service.ts`.
- `shared/clientIntake/submission.ts` (direct import; Phase 1 contracts retained).
- `server/src/services/client-requests.service.ts`, `server/src/schemas/client-requests.schemas.ts`, `server/src/controllers/client-requests.controller.ts`: compatibility guards, history capture and accepted revision binding.
- `server/src/schemas/documents.schemas.ts`, `server/src/services/documents.service.ts`, `server/src/repositories/documents.repository.ts`: optional transactional provenance only.

## Verification and open acceptance gates

Performed without database access: Prisma schema validation, local Prisma client generation, backend and frontend TypeScript checks, scoped lint and whitespace review. New modules have no lint findings; the existing document service has three pre-existing unused-catch-variable warnings, left unchanged. Automated tests and browser E2E were not added or run in this phase.

Before activation, validate on an explicitly verified disposable/staging database:

1. Apply all migrations against the real existing schema shape; confirm old users, requests, documents and tasks remain readable and row counts are unchanged. Check migration lock duration/permissions and append-only trigger behavior.
2. Verify disabled-feature 503s; unauthenticated, wrong-role, wrong-tenant and other-client discovery/draft/history/prefill requests; stale DB role/account status and reassigned lawyer denial.
3. Confirm draft saves create no actionable request; validate nested repeaters/groups, conditional fields, dependency locks, bounds, invalid dates/options, zero/false and prototype/path attacks.
4. Exercise concurrent builder saves/publishes, source changes, same-key matching retries versus conflicting retries, double submits, corrections versus conversion and repeated conversion.
5. Force failure after each publication/submission/correction/conversion/provenance write and prove no partial relational state persists. Check existing storage-side effects separately for generation errors; external storage is not rolled back by PostgreSQL.
6. Verify original answers and corrections are immutable; old snapshots remain unchanged after republish; legacy baselines accurately indicate captured current data only.
7. Verify provenance cannot reference another task/client/matter/template/revision/document/version; locked and stale document saves fail; unchanged generation/save calls and current review/sign/export flows regress cleanly.
8. Integrate Phases 3–4 before enabling the flag in production. Keep Phase 0 authenticated export/Office baseline follow-ups and Phase 6 layout proof open.

### Next action

Phase 3 builder UI development can proceed using these contracts. Production activation and final Phase 2 runtime sign-off must wait for the staging migration and acceptance gates. No Render settings need changing now.
