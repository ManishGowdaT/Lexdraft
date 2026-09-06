CREATE TABLE IF NOT EXISTS "TemplateAsset" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TemplateAsset_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "TemplateAsset_templateId_filename_key"
  ON "TemplateAsset"("templateId", "filename");
CREATE INDEX IF NOT EXISTS "TemplateAsset_templateId_idx"
  ON "TemplateAsset"("templateId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'TemplateAsset_templateId_fkey'
  ) THEN
    ALTER TABLE "TemplateAsset"
      ADD CONSTRAINT "TemplateAsset_templateId_fkey"
      FOREIGN KEY ("templateId") REFERENCES "LegalTemplate"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
