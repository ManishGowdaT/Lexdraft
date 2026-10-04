ALTER TABLE "ClientRequest"
  ADD COLUMN "claimTokenHash" TEXT,
  ADD COLUMN "claimExpiresAt" TIMESTAMP(3),
  ADD COLUMN "portalCanDecide" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "portalCanPay" BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX "ClientRequest_claimTokenHash_key" ON "ClientRequest"("claimTokenHash");
ALTER TABLE "ClientMatterAccess" ADD COLUMN "canPay" BOOLEAN NOT NULL DEFAULT false;
