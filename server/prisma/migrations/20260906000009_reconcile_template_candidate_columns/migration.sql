-- Reconcile the pre-existing TemplateCandidate table with the current Prisma model.
-- The legacy table uses text/detectionMethod; preserve every row and backfill the
-- current sourceText/signalType fields before enforcing their requiredness.

ALTER TABLE "TemplateCandidate"
  ADD COLUMN IF NOT EXISTS "sourceText" TEXT;

ALTER TABLE "TemplateCandidate"
  ADD COLUMN IF NOT EXISTS "signalType" TEXT;

ALTER TABLE "TemplateCandidate"
  ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

UPDATE "TemplateCandidate"
SET "sourceText" = "text"
WHERE "sourceText" IS NULL;

UPDATE "TemplateCandidate"
SET "signalType" = COALESCE("detectionMethod", 'pattern')
WHERE "signalType" IS NULL;

ALTER TABLE "TemplateCandidate"
  ALTER COLUMN "sourceText" SET NOT NULL;

ALTER TABLE "TemplateCandidate"
  ALTER COLUMN "signalType" SET NOT NULL;
