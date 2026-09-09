ALTER TABLE "TemplateCandidate"
  ADD COLUMN IF NOT EXISTS "lineMetrics" JSONB;

ALTER TABLE "TemplateVariableOccurrence"
  ADD COLUMN IF NOT EXISTS "lineMetrics" JSONB;
