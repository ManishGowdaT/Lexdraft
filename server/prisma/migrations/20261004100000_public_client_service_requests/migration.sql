-- Allow visitors to submit a minimal service request without creating a
-- CLIENT account. Existing authenticated requests retain their User link.
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'client_request';

ALTER TABLE "ClientRequest"
  ADD COLUMN "contactName" TEXT,
  ADD COLUMN "contactEmail" TEXT,
  ADD COLUMN "publicSubmissionKey" TEXT;

UPDATE "ClientRequest" AS request
SET "contactName" = client_user."name",
    "contactEmail" = client_user."email"
FROM "User" AS client_user
WHERE request."requesterUserId" = client_user."id";

ALTER TABLE "ClientRequest"
  ALTER COLUMN "requesterUserId" DROP NOT NULL,
  ALTER COLUMN "contactName" SET NOT NULL,
  ALTER COLUMN "contactEmail" SET NOT NULL;

CREATE UNIQUE INDEX "ClientRequest_publicSubmissionKey_key"
  ON "ClientRequest"("publicSubmissionKey");

