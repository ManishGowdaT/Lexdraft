-- Keep historical BYTEA data intact during the S3 migration. New records may
-- instead use storageKey to reference a private S3 object.
ALTER TABLE "TemplateAsset" ALTER COLUMN "data" DROP NOT NULL;
ALTER TABLE "TemplateAsset" ADD COLUMN IF NOT EXISTS "storageKey" TEXT;

ALTER TABLE "DocumentAsset" ALTER COLUMN "data" DROP NOT NULL;
ALTER TABLE "DocumentAsset" ADD COLUMN IF NOT EXISTS "storageKey" TEXT;
