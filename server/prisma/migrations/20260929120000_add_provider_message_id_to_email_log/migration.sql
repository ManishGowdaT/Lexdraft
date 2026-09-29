-- Expand step for the EmailLog provider-neutral message ID migration.
-- Preserve all existing provider IDs and keep resendId during the rollout so
-- old and new application instances can coexist and the app can be rolled back.
ALTER TABLE "EmailLog"
ADD COLUMN IF NOT EXISTS "providerMessageId" TEXT;

UPDATE "EmailLog"
SET "providerMessageId" = "resendId"
WHERE "providerMessageId" IS NULL
  AND "resendId" IS NOT NULL;
