CREATE TYPE "ClientRequestStatus" AS ENUM ('SUBMITTED', 'UNDER_REVIEW', 'NEEDS_INFORMATION', 'CONVERTED', 'REJECTED', 'WITHDRAWN');

CREATE TABLE "ClientServiceOffering" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "templateId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "published" BOOLEAN NOT NULL DEFAULT false,
  "intakeVersion" INTEGER NOT NULL DEFAULT 1,
  "intakeFields" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ClientServiceOffering_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ClientRequest" (
  "id" TEXT NOT NULL,
  "requesterUserId" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "offeringId" TEXT NOT NULL,
  "status" "ClientRequestStatus" NOT NULL DEFAULT 'SUBMITTED',
  "idempotencyKey" TEXT NOT NULL,
  "serviceTitleSnapshot" TEXT NOT NULL,
  "intakeVersionSnapshot" INTEGER NOT NULL,
  "intakeSnapshot" JSONB NOT NULL,
  "answers" JSONB NOT NULL,
  "contactPhone" TEXT NOT NULL,
  "partnerResponse" TEXT,
  "reviewedById" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "convertedAt" TIMESTAMP(3),
  "convertedClientId" TEXT,
  "convertedMatterId" TEXT,
  "convertedTaskId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ClientRequest_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ClientAccess" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "clientId" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "grantedById" TEXT NOT NULL,
  "relationshipVerifiedAt" TIMESTAMP(3) NOT NULL,
  "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ClientAccess_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ClientMatterAccess" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "matterId" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "grantedById" TEXT NOT NULL,
  "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ClientMatterAccess_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ClientServiceOffering_organizationId_templateId_key" ON "ClientServiceOffering"("organizationId", "templateId");
CREATE INDEX "ClientServiceOffering_organizationId_published_idx" ON "ClientServiceOffering"("organizationId", "published");
CREATE UNIQUE INDEX "ClientRequest_convertedClientId_key" ON "ClientRequest"("convertedClientId");
CREATE UNIQUE INDEX "ClientRequest_convertedMatterId_key" ON "ClientRequest"("convertedMatterId");
CREATE UNIQUE INDEX "ClientRequest_convertedTaskId_key" ON "ClientRequest"("convertedTaskId");
CREATE UNIQUE INDEX "ClientRequest_requesterUserId_idempotencyKey_key" ON "ClientRequest"("requesterUserId", "idempotencyKey");
CREATE INDEX "ClientRequest_organizationId_status_createdAt_idx" ON "ClientRequest"("organizationId", "status", "createdAt");
CREATE INDEX "ClientRequest_requesterUserId_createdAt_idx" ON "ClientRequest"("requesterUserId", "createdAt");
CREATE UNIQUE INDEX "ClientAccess_userId_clientId_key" ON "ClientAccess"("userId", "clientId");
CREATE INDEX "ClientAccess_organizationId_userId_revokedAt_idx" ON "ClientAccess"("organizationId", "userId", "revokedAt");
CREATE UNIQUE INDEX "ClientMatterAccess_userId_matterId_key" ON "ClientMatterAccess"("userId", "matterId");
CREATE INDEX "ClientMatterAccess_organizationId_userId_revokedAt_idx" ON "ClientMatterAccess"("organizationId", "userId", "revokedAt");

ALTER TABLE "ClientServiceOffering" ADD CONSTRAINT "ClientServiceOffering_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClientServiceOffering" ADD CONSTRAINT "ClientServiceOffering_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "LegalTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClientRequest" ADD CONSTRAINT "ClientRequest_requesterUserId_fkey" FOREIGN KEY ("requesterUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ClientRequest" ADD CONSTRAINT "ClientRequest_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ClientRequest" ADD CONSTRAINT "ClientRequest_offeringId_fkey" FOREIGN KEY ("offeringId") REFERENCES "ClientServiceOffering"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ClientAccess" ADD CONSTRAINT "ClientAccess_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClientAccess" ADD CONSTRAINT "ClientAccess_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClientAccess" ADD CONSTRAINT "ClientAccess_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClientAccess" ADD CONSTRAINT "ClientAccess_grantedById_fkey" FOREIGN KEY ("grantedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ClientMatterAccess" ADD CONSTRAINT "ClientMatterAccess_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClientMatterAccess" ADD CONSTRAINT "ClientMatterAccess_matterId_fkey" FOREIGN KEY ("matterId") REFERENCES "Matter"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClientMatterAccess" ADD CONSTRAINT "ClientMatterAccess_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClientMatterAccess" ADD CONSTRAINT "ClientMatterAccess_grantedById_fkey" FOREIGN KEY ("grantedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
