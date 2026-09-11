-- The legacy TemplateCandidate columns remain for existing data, but current
-- Prisma writes use sourceText/signalType. Allow new rows to omit the legacy
-- fields without deleting or rewriting their historical values.

-- Fresh databases use sourceText/signalType and do not contain the legacy
-- text/detectionMethod columns. Relax those columns only when they exist.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'TemplateCandidate'
      AND column_name = 'text'
  ) THEN
    EXECUTE 'ALTER TABLE "TemplateCandidate" ALTER COLUMN "text" DROP NOT NULL';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'TemplateCandidate'
      AND column_name = 'detectionMethod'
  ) THEN
    EXECUTE 'ALTER TABLE "TemplateCandidate" ALTER COLUMN "detectionMethod" DROP NOT NULL';
  END IF;
END $$;
