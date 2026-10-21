-- Add the schema-declared uniqueness required by intake_prefill_version_fkey.
-- The older 20260824000002 migration contains only commented-out index SQL.
-- Intentionally ordered before 20261020150000; do not edit applied history.
-- Duplicate versions must be reviewed manually; this never deletes/merges data.
BEGIN;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "DocumentVersion"
    GROUP BY "documentId", "versionNumber" HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'DocumentVersion contains duplicate document/version pairs. Review duplicates before retrying; no records were changed.'
      USING ERRCODE = '23505';
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS "DocumentVersion_documentId_versionNumber_key"
  ON "DocumentVersion"("documentId", "versionNumber");

COMMIT;
