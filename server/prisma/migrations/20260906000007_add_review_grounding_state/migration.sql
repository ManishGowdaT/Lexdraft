ALTER TABLE "TemplateVariable" ADD COLUMN IF NOT EXISTS "candidateId" TEXT;
CREATE INDEX IF NOT EXISTS "TemplateVariable_templateId_candidateId_idx"
  ON "TemplateVariable"("templateId", "candidateId");

ALTER TABLE "TemplateCandidate" ADD COLUMN IF NOT EXISTS "classified" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "TemplateCandidate" ADD COLUMN IF NOT EXISTS "requiresManualMapping" BOOLEAN NOT NULL DEFAULT false;
