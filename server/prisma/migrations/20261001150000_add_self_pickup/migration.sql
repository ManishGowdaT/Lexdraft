ALTER TYPE "DeliveryOption" ADD VALUE 'SELF_PICKUP';
ALTER TYPE "DeliveryStatus" ADD VALUE 'PICKUP_REQUESTED';
ALTER TYPE "DeliveryStatus" ADD VALUE 'READY_FOR_PICKUP';
ALTER TYPE "DeliveryStatus" ADD VALUE 'COLLECTED';

ALTER TABLE "Organization"
  ADD COLUMN "pickupAddress" TEXT,
  ADD COLUMN "pickupContactName" TEXT,
  ADD COLUMN "pickupContactPhone" TEXT,
  ADD COLUMN "pickupInstructions" TEXT;

ALTER TABLE "DocumentDelivery"
  ADD COLUMN "pickupAddress" TEXT,
  ADD COLUMN "pickupContactName" TEXT,
  ADD COLUMN "pickupContactPhone" TEXT,
  ADD COLUMN "pickupInstructions" TEXT;
