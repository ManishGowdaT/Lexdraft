# Intake migration failure recovery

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
