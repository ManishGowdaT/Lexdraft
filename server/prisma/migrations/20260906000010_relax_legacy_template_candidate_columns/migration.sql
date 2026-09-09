-- The legacy TemplateCandidate columns remain for existing data, but current
-- Prisma writes use sourceText/signalType. Allow new rows to omit the legacy
-- fields without deleting or rewriting their historical values.

ALTER TABLE "TemplateCandidate"
  ALTER COLUMN "text" DROP NOT NULL;

ALTER TABLE "TemplateCandidate"
  ALTER COLUMN "detectionMethod" DROP NOT NULL;
