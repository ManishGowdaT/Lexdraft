-- The historical baseline recorded several additive objects as comments.
-- Provision the signature objects required by later migrations on fresh databases.
DO $$ BEGIN
  CREATE TYPE "SignatureRequestStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'EXPIRED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "SignerStatus" AS ENUM ('PENDING', 'ACTIVE', 'SIGNED', 'DECLINED', 'EXPIRED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "SignerType" AS ENUM ('INTERNAL_USER', 'EXISTING_CLIENT', 'EXTERNAL');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "SignatureType" AS ENUM ('DRAWN', 'UPLOADED', 'DIGITAL_CERTIFICATE');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "User"
ADD COLUMN IF NOT EXISTS "accountStatus" TEXT NOT NULL DEFAULT 'active';

CREATE TABLE IF NOT EXISTS "SignatureRequest" (
  "id" TEXT NOT NULL,
  "taskId" TEXT NOT NULL,
  "documentId" TEXT NOT NULL,
  "documentVersionId" TEXT NOT NULL,
  "status" "SignatureRequestStatus" NOT NULL DEFAULT 'PENDING',
  "createdById" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SignatureRequest_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "DocumentSigner" (
  "id" TEXT NOT NULL,
  "signatureRequestId" TEXT NOT NULL,
  "userId" TEXT,
  "clientId" TEXT,
  "signerName" TEXT NOT NULL,
  "signerEmail" TEXT NOT NULL,
  "signerRole" TEXT NOT NULL,
  "signerType" "SignerType" NOT NULL,
  "signingOrder" INTEGER NOT NULL DEFAULT 1,
  "status" "SignerStatus" NOT NULL DEFAULT 'PENDING',
  "signatureType" "SignatureType",
  "signatureData" TEXT,
  "signedAt" TIMESTAMP(3),
  "declinedAt" TIMESTAMP(3),
  "declineReason" TEXT,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "deviceInfo" TEXT,
  "location" TEXT,
  "tokenHash" TEXT,
  "expiresAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DocumentSigner_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "DocumentSigner_tokenHash_key" ON "DocumentSigner"("tokenHash");
CREATE INDEX IF NOT EXISTS "SignatureRequest_taskId_idx" ON "SignatureRequest"("taskId");
CREATE INDEX IF NOT EXISTS "SignatureRequest_documentId_idx" ON "SignatureRequest"("documentId");
CREATE INDEX IF NOT EXISTS "SignatureRequest_documentVersionId_idx" ON "SignatureRequest"("documentVersionId");
CREATE INDEX IF NOT EXISTS "DocumentSigner_signatureRequestId_idx" ON "DocumentSigner"("signatureRequestId");
CREATE INDEX IF NOT EXISTS "DocumentSigner_tokenHash_idx" ON "DocumentSigner"("tokenHash");
CREATE INDEX IF NOT EXISTS "DocumentSigner_userId_idx" ON "DocumentSigner"("userId");
CREATE INDEX IF NOT EXISTS "DocumentSigner_clientId_idx" ON "DocumentSigner"("clientId");

ALTER TABLE "SignatureRequest" ADD CONSTRAINT "SignatureRequest_taskId_fkey"
  FOREIGN KEY ("taskId") REFERENCES "WorkflowTask"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SignatureRequest" ADD CONSTRAINT "SignatureRequest_documentId_fkey"
  FOREIGN KEY ("documentId") REFERENCES "LegalDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SignatureRequest" ADD CONSTRAINT "SignatureRequest_documentVersionId_fkey"
  FOREIGN KEY ("documentVersionId") REFERENCES "DocumentVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SignatureRequest" ADD CONSTRAINT "SignatureRequest_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DocumentSigner" ADD CONSTRAINT "DocumentSigner_signatureRequestId_fkey"
  FOREIGN KEY ("signatureRequestId") REFERENCES "SignatureRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DocumentSigner" ADD CONSTRAINT "DocumentSigner_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DocumentSigner" ADD CONSTRAINT "DocumentSigner_clientId_fkey"
  FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;
