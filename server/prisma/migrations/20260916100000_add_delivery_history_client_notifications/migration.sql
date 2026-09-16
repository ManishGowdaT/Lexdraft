-- Delivery lifecycle history and client-facing notification persistence.
-- This migration is additive; existing payment, document, and workflow rows are unchanged.

CREATE TYPE "DeliveryEventActorType" AS ENUM ('SYSTEM', 'CLIENT', 'USER');

CREATE TABLE "DeliveryEvent" (
    "id" TEXT NOT NULL,
    "deliveryId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "fromStatus" "DeliveryStatus",
    "toStatus" "DeliveryStatus" NOT NULL,
    "actorType" "DeliveryEventActorType" NOT NULL,
    "actorUserId" TEXT,
    "note" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DeliveryEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ClientNotification" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "taskId" TEXT,
    "deliveryId" TEXT,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "metadata" JSONB,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ClientNotification_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "DeliveryEvent_deliveryId_createdAt_idx" ON "DeliveryEvent"("deliveryId", "createdAt");
CREATE INDEX "DeliveryEvent_organizationId_createdAt_idx" ON "DeliveryEvent"("organizationId", "createdAt");
CREATE INDEX "DeliveryEvent_actorUserId_idx" ON "DeliveryEvent"("actorUserId");
CREATE INDEX "ClientNotification_clientId_createdAt_idx" ON "ClientNotification"("clientId", "createdAt");
CREATE INDEX "ClientNotification_organizationId_createdAt_idx" ON "ClientNotification"("organizationId", "createdAt");
CREATE INDEX "ClientNotification_documentId_createdAt_idx" ON "ClientNotification"("documentId", "createdAt");
CREATE INDEX "ClientNotification_taskId_idx" ON "ClientNotification"("taskId");
CREATE INDEX "ClientNotification_deliveryId_idx" ON "ClientNotification"("deliveryId");
CREATE INDEX "ClientNotification_read_idx" ON "ClientNotification"("read");

ALTER TABLE "DeliveryEvent" ADD CONSTRAINT "DeliveryEvent_deliveryId_fkey"
  FOREIGN KEY ("deliveryId") REFERENCES "DocumentDelivery"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeliveryEvent" ADD CONSTRAINT "DeliveryEvent_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeliveryEvent" ADD CONSTRAINT "DeliveryEvent_actorUserId_fkey"
  FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ClientNotification" ADD CONSTRAINT "ClientNotification_clientId_fkey"
  FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClientNotification" ADD CONSTRAINT "ClientNotification_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClientNotification" ADD CONSTRAINT "ClientNotification_documentId_fkey"
  FOREIGN KEY ("documentId") REFERENCES "LegalDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClientNotification" ADD CONSTRAINT "ClientNotification_taskId_fkey"
  FOREIGN KEY ("taskId") REFERENCES "WorkflowTask"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ClientNotification" ADD CONSTRAINT "ClientNotification_deliveryId_fkey"
  FOREIGN KEY ("deliveryId") REFERENCES "DocumentDelivery"("id") ON DELETE SET NULL ON UPDATE CASCADE;
