-- Preserve source appearance metadata for PDF-native preview and final fill.
-- All fields are nullable so existing reviewed templates and their mappings remain valid.
ALTER TABLE "TemplateCandidate"
  ADD COLUMN IF NOT EXISTS "fillColor" TEXT,
  ADD COLUMN IF NOT EXISTS "fontName" TEXT,
  ADD COLUMN IF NOT EXISTS "fontSize" DOUBLE PRECISION;

ALTER TABLE "TemplateVariableOccurrence"
  ADD COLUMN IF NOT EXISTS "fillColor" TEXT,
  ADD COLUMN IF NOT EXISTS "fontName" TEXT,
  ADD COLUMN IF NOT EXISTS "fontSize" DOUBLE PRECISION;
