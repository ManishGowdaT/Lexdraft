CREATE TYPE "ClientCatalogVisibility" AS ENUM ('HIDDEN', 'PUBLIC');

ALTER TABLE "LegalTemplate"
  ADD COLUMN "clientCatalogVisibility" "ClientCatalogVisibility" NOT NULL DEFAULT 'HIDDEN',
  ADD COLUMN "clientTitle" TEXT,
  ADD COLUMN "clientDescription" TEXT,
  ADD COLUMN "clientCategory" TEXT,
  ADD COLUMN "clientIntakeVersion" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "clientIntakeFields" JSONB;

CREATE INDEX "LegalTemplate_organizationId_status_clientCatalogVisibility_idx"
  ON "LegalTemplate"("organizationId", "status", "clientCatalogVisibility");

ALTER TABLE "ClientRequest" ALTER COLUMN "offeringId" DROP NOT NULL;
ALTER TABLE "ClientRequest" ADD COLUMN "catalogTemplateId" TEXT;

UPDATE "ClientRequest" AS request
SET "catalogTemplateId" = offering."templateId"
FROM "ClientServiceOffering" AS offering
WHERE request."offeringId" = offering."id"
  AND request."catalogTemplateId" IS NULL;

ALTER TABLE "ClientRequest"
  ADD CONSTRAINT "ClientRequest_catalogTemplateId_fkey"
  FOREIGN KEY ("catalogTemplateId") REFERENCES "LegalTemplate"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "ClientRequest_organizationId_catalogTemplateId_idx"
  ON "ClientRequest"("organizationId", "catalogTemplateId");
