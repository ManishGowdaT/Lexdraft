# Intake migration failure recovery

## Current path: automatic Render startup, no paid shell required

Read-only inspection on 22 October confirmed that local `PRODUCTION_DATABASE_URL`
identifies a different database from local `DATABASE_URL`. Production has one
duplicate document/version pair (two version-2 rows). All non-identity fields,
including legal content, variables, page setup, change description and author,
match. Neither row has approval, signature, release or review references. The
unique index is absent, and only the prerequisite migration is recorded failed.
The failed SQL checksum matches the unchanged repository migration. No production
schema or record was modified during inspection.

`start.ts` now invokes `scripts/deploy-migrations.cjs` while the readiness gate
stays closed. It first invokes ordinary Prisma deployment, including Prisma's own
migration locking. Only P3009 or a failed application of this exact prerequisite
can trigger inspection/recovery, with a matching SQL checksum, followed by one
ordinary deployment retry. A lock timeout/network error cannot trigger recovery.
Unknown failed migrations stop startup. Applied migrations are never edited or rerun.

### One-time Render setting

Keep Render's existing `DATABASE_URL` set to the production connection (the same
value labelled `PRODUCTION_DATABASE_URL` in your local env). **Do not change local
`DATABASE_URL` and do not add a production fallback to application code.**

After reviewing the archival behavior below, add this **backend Render variable**:

```text
INTAKE_PREREQUISITE_RECOVERY=archive-identical-unreferenced
```

Push/deploy the updated startup code. No Render Shell, paid pre-deploy command,
manual Prisma command, or frontend environment change is needed. Adding this
value explicitly authorizes archival of identical unreferenced duplicate copies;
without it, duplicates are reported and recovery refuses to modify records.
Remove this variable after the first successful migration deployment. Normal
startup continues to run pending migrations on subsequent pushes without it.

### Exactly what the opt-in does

1. Confirm that unresolved failures refer only to the known prerequisite and the
   stored SQL checksum matches the unchanged migration file.
2. Acquire a write-blocking lock on DocumentVersion and every referencing table.
   Re-read duplicates and reference counts under these locks. Unexpected compound
   references, different content/metadata, or **any** references in a duplicate
   group abort recovery. No referenced version is chosen for removal.
3. Retain the earliest-created row (ID breaks ties). Copy each extra identical row
   **in full**, including its original ID and timestamp, into
   `lexdraft_migration_recovery.document_version_copies`. This private schema has
   PUBLIC access revoked and is outside the public API schema.
4. Remove an extra row from the active DocumentVersion table only after verifying
   the archive exactly matches it. This reduces duplicate history entries; it is
   not a permanent loss of the archived row. It does not renumber any version,
   edit document content, or alter approvals, signatures, releases or reviews.
5. Create/verify the exact unique index and commit archival + uniqueness together.
   Any SQL error rolls back this entire transaction. Only after successful commit,
   record the prerequisite applied through Prisma and deploy remaining migrations.

This is a narrowly scoped data repair, not a blanket P3009 bypass. Locks can block
writes during recovery (five-second lock timeout, two-minute transaction timeout).
The private archive is a recovery record, not a substitute for a database backup.
If Prisma resolution fails after commit, the archive and valid index remain;
recovery can verify them again on restart without archiving additional copies.

Successful logs should include `Archived 1 identical, unreferenced duplicate...`,
successful Prisma migration deployment and then `Starting the API...`. Set the
Render health-check path to `/api/status`; do not rely on port detection's “live”
message. Do not enable the intake rollout flags merely to clear migration errors.

The automatic path and refusal cases have local mocked tests. The backend build
is checked separately. End-to-end PostgreSQL repair and the Render deployment
have **not** been executed here; production inspection was read-only. Review the
deployment logs before claiming production recovery complete.

The manual inspection/recovery instructions below remain available as an
alternative, but are not required for the free-Render startup path above.

## Render failure of the prerequisite (22 October 2026)

`P3009` means an unresolved failed migration is recorded in the target database.
The preceding `25P02` transaction-aborted error is secondary: it does not prove
duplicates, permissions or a pooler problem. The prerequisite checks duplicates
and creates a unique index inside an explicit transaction. Its original error
must be inspected. Do not modify migrations already applied elsewhere.

The repository now provides a narrowly scoped recovery utility. Run from `server`
with the **intended Render database's** `DATABASE_URL` and the installed Prisma 5
dependencies, after deploying the updated code (or in a trusted local checkout).
Do not use a staging URL to repair production. Do not paste credentials into logs
or chat. Pause competing deploys/migration jobs during recovery.

```sh
npm run intake:migration:inspect
```

Inspection is read-only. It reports migration history/logs, duplicate-group count
and exact index validity without printing document contents or the connection
password. Review/redact logs before sharing. If it reports duplicate groups,
stop: a human must decide how historical versions should be corrected. The utility
does not delete or renumber any records. Missing tables, ownership/permission
errors and malformed indexes also need diagnosis rather than blind retries.

After confirming the target and backup/restore path, and **only if duplicateGroups
is zero**, run:

```sh
npm run intake:migration:repair
npx prisma migrate status
npx prisma migrate deploy
```

Repair requires an unresolved failure for **20261020140000**. It obtains a table
lock, rechecks duplicates, executes the unique-index statement separately so the
original error is preserved, verifies the exact valid unique index, commits, and
only then runs Prisma `migrate resolve --applied` for that prerequisite. This is
the documented manual-completion recovery approach, not a migration bypass.
The table lock temporarily blocks writes; schedule a maintenance window. Lock
acquisition times out after five seconds; the transaction times out after two
minutes. Any SQL/verification failure prevents resolution. If resolution fails
after commit, the index remains in place; inspect and retry deliberately.

If another migration (for example 20261020150000) is separately recorded failed,
stop and inspect that migration using the workflow below; this command does not
mark unrelated migrations applied or automatically resolve them. Redeploy/restart
the API after successful deployment of all pending migrations. Readiness should
then pass at `/api/status`.

### Render environment

No new variable clears P3009. Keep the existing secrets and feature settings.

| Variable | Value / action |
| --- | --- |
| `DATABASE_URL` | Supabase **Session pooler** connection from Connect, port **5432**, same project as production, URL-encoded password, `sslmode=require`. Or a reachable direct DB connection. Do not use transaction port 6543 / `pgbouncer=true` for this recovery. |
| `NODE_ENV` | `production` |
| `ALLOWED_ORIGIN` | `https://lexdraft-frontend.onrender.com` |
| `FRONTEND_URL` | `https://lexdraft-frontend.onrender.com` |
| `CLIENT_REQUESTS_ENABLED` | `true` if deploying the approved client requests feature |
| `CLIENT_INTAKE_ENABLED` | `true` only after migration and staging acceptance gates; keep current rollout setting during recovery |
| `CLIENT_DOCUMENTS_ENABLED` | Preserve the approved existing setting |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Preserve existing secrets; do not rotate as a migration fix |
| `MAIL_PROVIDER`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_FROM`, `SMTP_USER`, `SMTP_PASS` | Preserve working backend SMTP settings; provider is `smtp` |

Render supplies `PORT`; the logs already show port 10000 binding successfully.
`DIRECT_URL` is **not read** by this project's datasource, so adding it alone has
no effect. Supabase's session pooler on 5432 supports server-based Prisma use;
the host shown in the error is not by itself evidence of a wrong connection.
The Prisma upgrade notice is unrelated; keep the locked Prisma version.

For a manually configured Render service, set its health-check path to
`/api/status` (already present in `render.yaml`). Port detection can report “live”
while the readiness gate is still returning 503. Do not bypass that gate or run
`start:api` to conceal unapplied migrations.

This utility has mocked safety tests; it has not been run against the user's
Render/Supabase database. Remote repair remains an operator step until its output
and successful migration deployment are confirmed.

## Code finding

The intake migration adds a foreign key to `DocumentVersion(documentId, versionNumber)`. PostgreSQL requires a matching unique key. The Prisma schema declares it, but the corresponding CREATE UNIQUE INDEX in the older `20260824000002_add_unique_constraints` migration is commented out. This is a migration-chain defect; the exact cause on an existing database still requires its original SQL error and index inspection.

Added `20261020140000_intake_document_version_prerequisite` before the intake migration. It creates the missing unique index, stops on duplicate version pairs and never deletes or merges records. No old migration was edited. Creating the index can lock writes: schedule it appropriately on larger/shared databases and validate staging first. A same-named but malformed/invalid existing index requires DBA review; IF NOT EXISTS does not repair it.

## Inspect first — Supabase SQL editor, intended target only

```sql
SELECT migration_name, started_at, finished_at, rolled_back_at, logs
FROM public._prisma_migrations
WHERE migration_name = '20261020150000_client_intake_versions'
ORDER BY started_at DESC;

SELECT indexname, indexdef FROM pg_indexes
WHERE schemaname = 'public' AND tablename = 'DocumentVersion';

SELECT COUNT(*) AS duplicate_groups FROM (
  SELECT 1 FROM public."DocumentVersion"
  GROUP BY "documentId", "versionNumber" HAVING COUNT(*) > 1
) duplicates;

SELECT to_regclass('public."ClientIntakeDefinition"') AS intake_definition_table;
SELECT column_name FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'ClientRequest'
  AND column_name IN ('intakeDefinitionId', 'intakeRevision', 'intakeSubmissionHash');
```

The transaction-aborted message is a secondary error; obtain the first SQL failure. Migration logs can contain operational details: redact them before sharing. If the recorded error differs from a missing matching unique constraint, investigate that error before retrying.

## Retry only after verification and backup

The intake migration explicitly wraps its statements in BEGIN/COMMIT. Verify its changes rolled back; do not assume absence of partial/manual changes. If intake objects/columns remain unexpectedly, stop and inspect all affected schema objects. Do not mark the migration applied just to bypass failure.

After confirming the intended target, a backup/restore path, zero duplicates, the original error and fully rolled-back intake changes, use the repository's installed Prisma 5 CLI from `server`:

```powershell
npx prisma migrate resolve --rolled-back 20261020150000_client_intake_versions
npx prisma migrate deploy
```

`resolve --rolled-back` changes migration bookkeeping; it does not undo SQL. `deploy` runs **all** pending migrations, including the new prerequisite and both intake migrations. Review the complete pending set first. Never run reset, destructive seed or force-push as recovery. Keep intake disabled until the release gates pass.

No database queries, resolution, migrations or runtime tests were performed by the agent for this repair. Only local migration-chain inspection and whitespace checking were performed. Live recovery remains pending.
