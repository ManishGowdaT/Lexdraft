-- Exact-version, revocable Client portal releases and authenticated approval audit.
ALTER TABLE "ClientMatterAccess" ADD COLUMN "canDecide" BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE "ClientDocumentRelease" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "matterId" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "documentVersionId" TEXT NOT NULL,
    "approvalId" TEXT,
    "organizationId" TEXT NOT NULL,
    "releasedById" TEXT NOT NULL,
    "canDecide" BOOLEAN NOT NULL DEFAULT false,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ClientDocumentRelease_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "ClientAgreementApproval" ADD COLUMN "decidedByUserId" TEXT;
CREATE UNIQUE INDEX "ClientDocumentRelease_userId_documentVersionId_key" ON "ClientDocumentRelease"("userId", "documentVersionId");
CREATE INDEX "ClientDocumentRelease_organizationId_userId_revokedAt_idx" ON "ClientDocumentRelease"("organizationId", "userId", "revokedAt");
CREATE INDEX "ClientDocumentRelease_matterId_userId_revokedAt_idx" ON "ClientDocumentRelease"("matterId", "userId", "revokedAt");
CREATE INDEX "ClientDocumentRelease_approvalId_idx" ON "ClientDocumentRelease"("approvalId");
ALTER TABLE "ClientDocumentRelease" ADD CONSTRAINT "ClientDocumentRelease_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClientDocumentRelease" ADD CONSTRAINT "ClientDocumentRelease_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClientDocumentRelease" ADD CONSTRAINT "ClientDocumentRelease_matterId_fkey" FOREIGN KEY ("matterId") REFERENCES "Matter"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClientDocumentRelease" ADD CONSTRAINT "ClientDocumentRelease_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "LegalDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClientDocumentRelease" ADD CONSTRAINT "ClientDocumentRelease_documentVersionId_fkey" FOREIGN KEY ("documentVersionId") REFERENCES "DocumentVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClientDocumentRelease" ADD CONSTRAINT "ClientDocumentRelease_approvalId_fkey" FOREIGN KEY ("approvalId") REFERENCES "ClientAgreementApproval"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ClientDocumentRelease" ADD CONSTRAINT "ClientDocumentRelease_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClientDocumentRelease" ADD CONSTRAINT "ClientDocumentRelease_releasedById_fkey" FOREIGN KEY ("releasedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ClientAgreementApproval" ADD CONSTRAINT "ClientAgreementApproval_decidedByUserId_fkey" FOREIGN KEY ("decidedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
