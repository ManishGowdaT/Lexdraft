-- Explicitly marks all delivery records as belonging to the mock workflow.
-- Existing records are retained and defaulted to the only supported provider.

ALTER TABLE "DocumentDelivery"
  ADD COLUMN "isMock" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "provider" TEXT NOT NULL DEFAULT 'mock_delivery';
