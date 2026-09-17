-- Legacy-compatible candidate metadata present in the established local schema.
ALTER TABLE "TemplateCandidate"
  ADD COLUMN IF NOT EXISTS "detectionMethod" TEXT;
