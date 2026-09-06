-- Preserve the source text baseline for stable PDF-native replacement.
ALTER TABLE "TemplateCandidate"
  ADD COLUMN IF NOT EXISTS "baselineY" DOUBLE PRECISION;

ALTER TABLE "TemplateVariableOccurrence"
  ADD COLUMN IF NOT EXISTS "baselineY" DOUBLE PRECISION;
