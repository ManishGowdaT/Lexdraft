# Client intake — Phase 7: migration and controlled rollout

## Current status and scope

Operational preparation implemented on 21 October 2026. **Deployment, migration, pilot activation and Phase 7 acceptance are pending.** Phase 6 still lacks staging lifecycle and production PDF/Word rendering acceptance. This is a release dependency, not an invitation to bypass validation.

This phase adds an offline readiness CLI, a read-only staging schema inspection script, an explicit disabled intake setting in the example environment, and this runbook. It does not change application behavior, roles, document compilation, signing, database schemas or actual environment settings. No database was contacted, backup taken, migration applied or deployment performed.

## Readiness tooling

From the repository root:

```powershell
npm run intake:rollout-check -- --init docs/evidence/client-intake-phase7/readiness.local.json
npm run intake:rollout-check -- --manifest docs/evidence/client-intake-phase7/readiness.local.json
```

The initialization command refuses to overwrite files and pins HEAD plus both intake migration hashes. The checker requires an explicit target/owner, a disabled intake flag, a pilot organization/template/partner scope, and all acceptance gates with reviewer IDs, timestamps and hash-matching local evidence files. Missing evidence fails closed with exit code 1. It never imports application configuration, reads `.env`, connects to a database or executes migration/deployment commands. Restricted/outside-workspace evidence paths are rejected.

`READY_FOR_OPERATOR_REVIEW` means the supplied attestations are complete, not that the checker verified their truth or authorized a deployment. Evidence must describe the exact deployed commit, target and observations. Reinitialize for a changed release commit; refresh any evidence invalidated by code, migration, template, runtime or font changes. Do not put credentials, connection strings, client answers or customer documents in the manifest or repository evidence. Use synthetic staging examples and operational IDs.

## Deployment sequence

1. **Select and verify target.** Record the immutable release commit, backend/frontend deployment IDs, staging project identity and operational owner. Verify the intended database independently in the hosting consoles. Do not identify a database by `org_apex`: that is a tenant ID, not an environment identifier.
2. **Back up and restore.** Back up the database plus persistent document assets using the actual hosting/storage driver. Retain an encrypted restricted copy outside the repository. Restore into a separate disposable environment and compare schema, record counts and referenced document availability. Record timestamp, backup reference, restore result and recovery time without credentials.
3. **Review migrations.** Review the whole pending migration set, not just the two intake migrations. Intake additions are `20261020150000_client_intake_versions` and `20261021010000_intake_prefill_paths`. Compare their hashes with the manifest. Validate lock duration, existing records, foreign keys, append-only triggers and provenance paths on the restored staging clone. Do not use `prisma migrate reset`, `db push`, or the seed script on shared data.
4. **Account for automatic migration startup.** `server/src/start.ts` runs `prisma migrate deploy` before loading the API. A normal backend deployment may therefore mutate the target even with `CLIENT_INTAKE_ENABLED=false`. Review/backup must precede deployment. Do not start the backend merely to inspect the database. Use `scripts/client-intake/staging-inspection.sql` only on the verified staging target; it is read-only, reports schema presence and does not prove behavior or repair missing objects.
5. **Legacy answers.** Existing conversion code `pinAcceptedIntake` can preserve the current legacy answer snapshot as an explicitly marked `legacyBaseline` revision. It cannot recover overwritten history. There is no approved bulk backfill in this phase. Inventory legacy requests and decide whether lazy baseline creation is sufficient; if a bulk backfill is needed, design/review a separate idempotent, tenant-scoped dry run before any write. Never invent a published intake definition, stable-field mapping or previous answers for legacy data.
6. **Deploy disabled.** Keep `CLIENT_INTAKE_ENABLED=false`; preserve the existing `CLIENT_REQUESTS_ENABLED` and `CLIENT_DOCUMENTS_ENABLED` settings unless their owners authorize a separate change. Confirm old requests/documents still work. Apply backend before frontend and verify readiness and old/new record compatibility. Do not assume disabling the feature avoids migration requirements.
7. **Verify synthetic staging flow.** Complete every readiness gate: discovery; publication; private drafts and corrections; partner self-handling; assigned lawyer handling; tenant/role isolation; reassignment/concurrent saves/retries; persisted content and exports; rejection/rework; individual email signing and signed storage. Validate the actual deployed container's fonts, LibreOffice/PDF pipeline and storage driver.
8. **Restrict the pilot before enabling.** The current intake flag is global. The manifest's pilot scope is documentation, **not runtime authorization**. Existing tenant checks and partner-only publication do not provide a partner allowlist. A selected-account production pilot requires verified server-enforced scope controls (or a dedicated isolated pilot deployment) before this gate can pass. Do not enable a shared production deployment based solely on a filled manifest. Keep unreviewed agreement/Studio formats unpublished/blocked.
9. **Publish explicitly.** Review selections for current adapter/source fingerprints and publish a new immutable definition for the validated agreement. Never relabel stale source hashes as compatible. Confirm source-drift errors leave submitted answers/history intact. Expand agreement-by-agreement only after acceptance.

## Monitoring and privacy

Before enabling, the operational owner must demonstrate dashboards/alerts covering publication validation failures, source/version conflicts, submission failures, unauthorized attempts, mapping/prefill failures, task conversion conflicts and export failures. Record the observation window, alert delivery, baseline and stop thresholds in staging evidence. A suggested initial stop condition is any confirmed cross-tenant access, lost submission, unauthorized edit or export truncation; investigate repeated failures before expansion.

Use fixed operation/error categories and opaque organization/template/request/task IDs where necessary. Never log answer bodies, names, addresses, phone/email, document HTML, signature tokens, signed URLs, raw validation payloads or raw thrown objects. Existing global HTTP/error logs are not proof of a privacy-reviewed intake monitoring implementation. This gate remains pending until instrumentation/redaction and log samples are reviewed. No telemetry vendor or retention policy is silently introduced here.

## Rollback drill

1. Stop expansion/publication and set `CLIENT_INTAKE_ENABLED=false` on the affected deployment; verify the restarted service rejects intake actions.
2. Preserve all published definitions, drafts, submissions, accepted pins, provenance, requests and document versions. Do not drop additive tables/columns or delete answers. Do not restore an old database backup over newer production writes as routine rollback.
3. Suspend the affected client listing using the existing catalogue controls if needed. Do not point to an older definition unless its source compatibility has been reviewed; changing a published pointer manually is not an approved rollback action.
4. Verify existing manually created tasks, documents, approvals, signing and fulfillment still operate. An in-flight autofill receipt may be refused while intake is disabled; rehearse recovery/reload without silently discarding staff edits or inventing provenance. Previously submitted intake requests may need feature restoration before conversion; do not bypass pin checks.
5. Prefer rolling forward with the feature disabled. A binary rollback must be checked against the additive schema and new records first. Record incident owner, affected IDs, preserved data and re-enable criteria.

## Partner/lawyer support handoff

- Missing fields: partner reviews the specific agreement's discovered inputs and publishes a compatible selection; internal/calculated fields remain unavailable to clients.
- Missing client information: use the existing needs-information/correction workflow; preserve original and corrected revisions.
- Source/template upgrade: review and republish; never force an incompatible old submission into a new mapping.
- Autofill conflict: review proposed concrete fields, retain staff edits unless explicitly confirming replacement, then verify the resulting agreement before review submission.
- Saved document: reopen the saved document for editing rather than regenerating from client answers. Only the assigned lawyer/authorized partner follows the existing review path.
- Signing: each intended signer uses their own email flow. Autofill does not grant a client authority to sign for other parties.

## Completion criteria

Phase 7 is complete only after a verified backup/restore, applied staging migrations, approved Phase 6 output evidence, both handling-mode pilots, runtime pilot scope enforcement, privacy-safe monitoring, rollback drill and operational handoff are documented for the target release. All remain pending until observed on the designated environment. No production-ready or zero-regression claim is made by local preparation alone.
