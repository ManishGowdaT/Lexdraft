-- =============================================================
-- Migration A: 20260824000001_baseline_schema_drift
-- =============================================================
-- Purpose  : Reconcile migration history with the live database.
--            All DDL in this file already exists in the live DB
--            (created previously via `db push`).
--
-- Existing DB : Mark as applied via:
--   prisma migrate resolve --applied 20260824000001_baseline_schema_drift
--   The SQL in this file DOES NOT execute on the existing DB.
--
-- Fresh DB    : Runs normally via `prisma migrate deploy` after
--               the two prior migrations (init, client_approval_email_log).
--
-- Safety      : Contains NO DROP, NO DELETE, NO TRUNCATE,
--               NO UPDATE, NO destructive ALTER.
--               Every statement is purely additive.
-- =============================================================

-- Step 1: Extend EntityType enum (existing: document, template, task, customization)
ALTER TYPE "EntityType" ADD VALUE 'invitation';
ALTER TYPE "EntityType" ADD VALUE 'user';

-- Step 2: Extend VariableType enum (existing: text, currency, date, number, multiline, address, select)
ALTER TYPE "VariableType" ADD VALUE 'textarea';
ALTER TYPE "VariableType" ADD VALUE 'multiselect';
ALTER TYPE "VariableType" ADD VALUE 'boolean';
ALTER TYPE "VariableType" ADD VALUE 'phone';
ALTER TYPE "VariableType" ADD VALUE 'email';

-- Step 3: Create digital signature enums
CREATE TYPE "SignatureRequestStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'EXPIRED');
CREATE TYPE "SignerStatus" AS ENUM ('PENDING', 'ACTIVE', 'SIGNED', 'DECLINED', 'EXPIRED');
CREATE TYPE "SignerType" AS ENUM ('INTERNAL_USER', 'EXISTING_CLIENT', 'EXTERNAL');
CREATE TYPE "SignatureType" AS ENUM ('DRAWN', 'UPLOADED', 'DIGITAL_CERTIFICATE');

-- Step 4: Add accountStatus to User (default 'active' matches existing rows)
ALTER TABLE "User" ADD COLUMN "accountStatus" TEXT NOT NULL DEFAULT 'active';

-- Step 4.2: Add documentType, sections, and wizardSteps to LegalTemplate
ALTER TABLE "LegalTemplate" ADD COLUMN "documentType" TEXT;
ALTER TABLE "LegalTemplate" ADD COLUMN "sections" JSONB;
ALTER TABLE "LegalTemplate" ADD COLUMN "wizardSteps" JSONB;

-- Step 5: Create DocumentReview (depends on: LegalDocument, DocumentVersion, User)
CREATE TABLE "DocumentReview" (
    "id"                TEXT         NOT NULL,
    "documentId"        TEXT         NOT NULL,
    "documentVersionId" TEXT         NOT NULL,
    "riskScore"         INTEGER      NOT NULL,
    "riskLevel"         TEXT         NOT NULL,
    "summary"           TEXT         NOT NULL,
    "categoriesJson"    JSONB        NOT NULL,
    "findingsJson"      JSONB        NOT NULL,
    "provider"          TEXT         NOT NULL,
    "model"             TEXT         NOT NULL,
    "createdById"       TEXT         NOT NULL,
    "createdAt"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"         TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DocumentReview_pkey" PRIMARY KEY ("id")
);

-- Step 6: Create WorkspaceInvitation (depends on: Organization, User)
CREATE TABLE "WorkspaceInvitation" (
    "id"              TEXT         NOT NULL,
    "organizationId"  TEXT         NOT NULL,
    "invitedByUserId" TEXT         NOT NULL,
    "email"           TEXT         NOT NULL,
    "name"            TEXT         NOT NULL,
    "role"            "UserRole"   NOT NULL,
    "tokenHash"       TEXT         NOT NULL,
    "expiresAt"       TIMESTAMP(3) NOT NULL,
    "acceptedAt"      TIMESTAMP(3),
    "revokedAt"       TIMESTAMP(3),
    "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"       TIMESTAMP(3) NOT NULL,
    CONSTRAINT "WorkspaceInvitation_pkey" PRIMARY KEY ("id")
);

-- Step 7: Create PasswordReset (no FK dependencies)
CREATE TABLE "PasswordReset" (
    "id"        TEXT         NOT NULL,
    "email"     TEXT         NOT NULL,
    "tokenHash" TEXT         NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt"    TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PasswordReset_pkey" PRIMARY KEY ("id")
);

-- Step 8: Create SignatureRequest (depends on: WorkflowTask, LegalDocument, DocumentVersion, User; enum from Step 3)
CREATE TABLE "SignatureRequest" (
    "id"                TEXT                    NOT NULL,
    "taskId"            TEXT                    NOT NULL,
    "documentId"        TEXT                    NOT NULL,
    "documentVersionId" TEXT                    NOT NULL,
    "status"            "SignatureRequestStatus" NOT NULL DEFAULT 'PENDING',
    "createdById"       TEXT                    NOT NULL,
    "expiresAt"         TIMESTAMP(3)            NOT NULL,
    "createdAt"         TIMESTAMP(3)            NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"         TIMESTAMP(3)            NOT NULL,
    CONSTRAINT "SignatureRequest_pkey" PRIMARY KEY ("id")
);

-- Step 9: Create DocumentSigner (depends on: SignatureRequest, User, Client; enums from Step 3)
CREATE TABLE "DocumentSigner" (
    "id"                 TEXT           NOT NULL,
    "signatureRequestId" TEXT           NOT NULL,
    "userId"             TEXT,
    "clientId"           TEXT,
    "signerName"         TEXT           NOT NULL,
    "signerEmail"        TEXT           NOT NULL,
    "signerRole"         TEXT           NOT NULL,
    "signerType"         "SignerType"   NOT NULL,
    "signingOrder"       INTEGER        NOT NULL DEFAULT 1,
    "status"             "SignerStatus" NOT NULL DEFAULT 'PENDING',
    "signatureType"      "SignatureType",
    "signatureData"      TEXT,
    "signedAt"           TIMESTAMP(3),
    "declinedAt"         TIMESTAMP(3),
    "declineReason"      TEXT,
    "ipAddress"          TEXT,
    "userAgent"          TEXT,
    "deviceInfo"         TEXT,
    "location"           TEXT,
    "tokenHash"          TEXT,
    "expiresAt"          TIMESTAMP(3),
    "createdAt"          TIMESTAMP(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"          TIMESTAMP(3)   NOT NULL,
    CONSTRAINT "DocumentSigner_pkey" PRIMARY KEY ("id")
);

-- Step 10: Unique indexes
-- DocumentReview: documentVersionId @unique
CREATE UNIQUE INDEX "DocumentReview_documentVersionId_key" ON "DocumentReview"("documentVersionId");
-- DocumentReview: @@unique([documentId, documentVersionId])
CREATE UNIQUE INDEX "DocumentReview_documentId_documentVersionId_key" ON "DocumentReview"("documentId", "documentVersionId");
-- WorkspaceInvitation: tokenHash @unique
CREATE UNIQUE INDEX "WorkspaceInvitation_tokenHash_key" ON "WorkspaceInvitation"("tokenHash");
-- PasswordReset: tokenHash @unique
CREATE UNIQUE INDEX "PasswordReset_tokenHash_key" ON "PasswordReset"("tokenHash");
-- DocumentSigner: tokenHash @unique (nullable)
CREATE UNIQUE INDEX "DocumentSigner_tokenHash_key" ON "DocumentSigner"("tokenHash");

-- Step 11: Non-unique indexes
CREATE INDEX "WorkspaceInvitation_organizationId_idx" ON "WorkspaceInvitation"("organizationId");
CREATE INDEX "WorkspaceInvitation_tokenHash_idx" ON "WorkspaceInvitation"("tokenHash");
CREATE INDEX "PasswordReset_email_idx" ON "PasswordReset"("email");
CREATE INDEX "PasswordReset_tokenHash_idx" ON "PasswordReset"("tokenHash");
CREATE INDEX "SignatureRequest_taskId_idx" ON "SignatureRequest"("taskId");
CREATE INDEX "SignatureRequest_documentId_idx" ON "SignatureRequest"("documentId");
CREATE INDEX "SignatureRequest_documentVersionId_idx" ON "SignatureRequest"("documentVersionId");
CREATE INDEX "DocumentSigner_signatureRequestId_idx" ON "DocumentSigner"("signatureRequestId");
CREATE INDEX "DocumentSigner_tokenHash_idx" ON "DocumentSigner"("tokenHash");
CREATE INDEX "DocumentSigner_userId_idx" ON "DocumentSigner"("userId");
CREATE INDEX "DocumentSigner_clientId_idx" ON "DocumentSigner"("clientId");

-- Step 12: Foreign key constraints
ALTER TABLE "DocumentReview"
    ADD CONSTRAINT "DocumentReview_documentId_fkey"
    FOREIGN KEY ("documentId") REFERENCES "LegalDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DocumentReview"
    ADD CONSTRAINT "DocumentReview_documentVersionId_fkey"
    FOREIGN KEY ("documentVersionId") REFERENCES "DocumentVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DocumentReview"
    ADD CONSTRAINT "DocumentReview_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "WorkspaceInvitation"
    ADD CONSTRAINT "WorkspaceInvitation_organizationId_fkey"
    FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "WorkspaceInvitation"
    ADD CONSTRAINT "WorkspaceInvitation_invitedByUserId_fkey"
    FOREIGN KEY ("invitedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SignatureRequest"
    ADD CONSTRAINT "SignatureRequest_taskId_fkey"
    FOREIGN KEY ("taskId") REFERENCES "WorkflowTask"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SignatureRequest"
    ADD CONSTRAINT "SignatureRequest_documentId_fkey"
    FOREIGN KEY ("documentId") REFERENCES "LegalDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SignatureRequest"
    ADD CONSTRAINT "SignatureRequest_documentVersionId_fkey"
    FOREIGN KEY ("documentVersionId") REFERENCES "DocumentVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SignatureRequest"
    ADD CONSTRAINT "SignatureRequest_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DocumentSigner"
    ADD CONSTRAINT "DocumentSigner_signatureRequestId_fkey"
    FOREIGN KEY ("signatureRequestId") REFERENCES "SignatureRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DocumentSigner"
    ADD CONSTRAINT "DocumentSigner_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DocumentSigner"
    ADD CONSTRAINT "DocumentSigner_clientId_fkey"
    FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;