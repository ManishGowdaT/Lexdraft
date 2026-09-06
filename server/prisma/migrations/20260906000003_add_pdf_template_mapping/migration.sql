-- PDF template processing metadata and grounded variable occurrences.
-- Nullable LegalTemplate fields preserve the existing HTML/Puppeteer workflow.
ALTER TABLE "LegalTemplate" ADD COLUMN IF NOT EXISTS "processingStatus" TEXT;
ALTER TABLE "LegalTemplate" ADD COLUMN IF NOT EXISTS "processingError" TEXT;
ALTER TABLE "LegalTemplate" ADD COLUMN IF NOT EXISTS "masterPdfUrl" TEXT;
ALTER TABLE "LegalTemplate" ADD COLUMN IF NOT EXISTS "maskedPdfUrl" TEXT;

ALTER TABLE "TemplateVariable" ADD COLUMN IF NOT EXISTS "section" TEXT NOT NULL DEFAULT 'General';
ALTER TABLE "TemplateVariable" ADD COLUMN IF NOT EXISTS "stepOrder" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "TemplateVariable" ADD COLUMN IF NOT EXISTS "detectionMethod" TEXT NOT NULL DEFAULT 'pattern';
ALTER TABLE "TemplateVariable" ADD COLUMN IF NOT EXISTS "confidence" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "TemplateVariable" ALTER COLUMN "required" SET DEFAULT true;

CREATE TABLE IF NOT EXISTS "TemplateVariableOccurrence" (
    "id" TEXT NOT NULL,
    "templateVariableId" TEXT NOT NULL,
    "page" INTEGER NOT NULL,
    "x" DOUBLE PRECISION NOT NULL,
    "y" DOUBLE PRECISION NOT NULL,
    "width" DOUBLE PRECISION NOT NULL,
    "height" DOUBLE PRECISION NOT NULL,
    "sourceText" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TemplateVariableOccurrence_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "TemplateVariableOccurrence"
  ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX IF NOT EXISTS "TemplateVariableOccurrence_templateVariableId_idx"
  ON "TemplateVariableOccurrence"("templateVariableId");
CREATE INDEX IF NOT EXISTS "TemplateVariableOccurrence_page_idx"
  ON "TemplateVariableOccurrence"("page");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'TemplateVariableOccurrence_templateVariableId_fkey'
  ) THEN
    ALTER TABLE "TemplateVariableOccurrence"
      ADD CONSTRAINT "TemplateVariableOccurrence_templateVariableId_fkey"
      FOREIGN KEY ("templateVariableId") REFERENCES "TemplateVariable"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
