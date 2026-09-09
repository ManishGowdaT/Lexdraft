ALTER TABLE "LegalTemplate" ADD COLUMN IF NOT EXISTS "extractionCompletedAt" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "TemplateCandidate" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "page" INTEGER NOT NULL,
    "x" DOUBLE PRECISION NOT NULL,
    "y" DOUBLE PRECISION NOT NULL,
    "width" DOUBLE PRECISION NOT NULL,
    "height" DOUBLE PRECISION NOT NULL,
    "sourceText" TEXT NOT NULL,
    "signalType" TEXT NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL,
    "surroundingContext" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TemplateCandidate_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "TemplateCandidate_templateId_candidateId_key"
  ON "TemplateCandidate"("templateId", "candidateId");
CREATE INDEX IF NOT EXISTS "TemplateCandidate_templateId_idx"
  ON "TemplateCandidate"("templateId");
CREATE INDEX IF NOT EXISTS "TemplateCandidate_page_idx"
  ON "TemplateCandidate"("page");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'TemplateCandidate_templateId_fkey'
  ) THEN
    ALTER TABLE "TemplateCandidate"
      ADD CONSTRAINT "TemplateCandidate_templateId_fkey"
      FOREIGN KEY ("templateId") REFERENCES "LegalTemplate"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
