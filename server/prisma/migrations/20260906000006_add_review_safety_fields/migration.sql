ALTER TABLE "TemplateVariableOccurrence" ADD COLUMN IF NOT EXISTS "riskType" TEXT;
ALTER TABLE "TemplateVariableOccurrence" ADD COLUMN IF NOT EXISTS "requiresManualReview" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "TemplateVariableOccurrence" ADD COLUMN IF NOT EXISTS "reviewedByPartner" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "TemplateVariableOccurrence" ADD COLUMN IF NOT EXISTS "safeReplacementConfirmed" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "TemplateVariableOccurrence" ADD COLUMN IF NOT EXISTS "hasNonWhiteBackground" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "TemplateVariableOccurrence" ADD COLUMN IF NOT EXISTS "isComplexBackground" BOOLEAN NOT NULL DEFAULT false;
