-- Reconcile the pre-existing TemplateCandidate table with the current Prisma model.
-- The legacy table uses text/detectionMethod; preserve every row and backfill the
-- current sourceText/signalType fields before enforcing their requiredness.

ALTER TABLE "TemplateCandidate"
  ADD COLUMN IF NOT EXISTS "sourceText" TEXT;

ALTER TABLE "TemplateCandidate"
  ADD COLUMN IF NOT EXISTS "signalType" TEXT;

ALTER TABLE "TemplateCandidate"
  ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- The table can be either the legacy shape (text/detectionMethod) or the
-- shape created by 20260906000004 (sourceText/signalType).  Do not reference
-- legacy columns directly: they do not exist on a fresh database.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'TemplateCandidate'
      AND column_name = 'text'
  ) THEN
    EXECUTE 'UPDATE "TemplateCandidate" SET "sourceText" = "text" WHERE "sourceText" IS NULL';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'TemplateCandidate'
      AND column_name = 'detectionMethod'
  ) THEN
    EXECUTE 'UPDATE "TemplateCandidate" SET "signalType" = COALESCE("detectionMethod", ''pattern'') WHERE "signalType" IS NULL';
  END IF;
END $$;

-- Preserve rows whose legacy value was null while satisfying the current
-- required Prisma fields.
UPDATE "TemplateCandidate"
SET "sourceText" = COALESCE("sourceText", ''),
    "signalType" = COALESCE("signalType", 'pattern');

ALTER TABLE "TemplateCandidate"
  ALTER COLUMN "sourceText" SET NOT NULL;

ALTER TABLE "TemplateCandidate"
  ALTER COLUMN "signalType" SET NOT NULL;
