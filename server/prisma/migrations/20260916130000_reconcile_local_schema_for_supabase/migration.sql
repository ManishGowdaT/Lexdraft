-- Reconcile fresh Supabase installations with the established local LexDraft
-- schema. These are additive, legacy-compatible database objects only.

ALTER TYPE "EntityType" ADD VALUE IF NOT EXISTS 'invitation';
ALTER TYPE "EntityType" ADD VALUE IF NOT EXISTS 'user';
ALTER TYPE "VariableType" ADD VALUE IF NOT EXISTS 'textarea';
ALTER TYPE "VariableType" ADD VALUE IF NOT EXISTS 'multiselect';
ALTER TYPE "VariableType" ADD VALUE IF NOT EXISTS 'boolean';
ALTER TYPE "VariableType" ADD VALUE IF NOT EXISTS 'phone';
ALTER TYPE "VariableType" ADD VALUE IF NOT EXISTS 'email';

DO $$ BEGIN
  CREATE TYPE "SigningMode" AS ENUM ('MANUAL', 'DIGITAL');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "LegalDocument"
  ADD COLUMN IF NOT EXISTS "generatedPdfMetadata" JSONB;

ALTER TABLE "LegalTemplate"
  ADD COLUMN IF NOT EXISTS "documentType" TEXT,
  ADD COLUMN IF NOT EXISTS "sections" JSONB,
  ADD COLUMN IF NOT EXISTS "wizardSteps" JSONB,
  ADD COLUMN IF NOT EXISTS "visualMasterType" TEXT DEFAULT 'HTML',
  ADD COLUMN IF NOT EXISTS "masterFileUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "isScannedOrUnextractable" BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS "pageDimensions" JSONB;

ALTER TABLE "SignatureRequest"
  ADD COLUMN IF NOT EXISTS "signingMode" "SigningMode" NOT NULL DEFAULT 'DIGITAL';

ALTER TABLE "TemplateCandidate"
  ADD COLUMN IF NOT EXISTS "text" TEXT,
  ADD COLUMN IF NOT EXISTS "glyphSpans" JSONB,
  ADD COLUMN IF NOT EXISTS "layoutObstacles" JSONB;

ALTER TABLE "TemplateVariable"
  ADD COLUMN IF NOT EXISTS "clause" TEXT,
  ADD COLUMN IF NOT EXISTS "insertionStrategy" TEXT,
  ADD COLUMN IF NOT EXISTS "insertionTarget" TEXT,
  ADD COLUMN IF NOT EXISTS "occurrences" JSONB;

ALTER TABLE "TemplateVariableOccurrence"
  ADD COLUMN IF NOT EXISTS "glyphSpans" JSONB,
  ADD COLUMN IF NOT EXISTS "layoutObstacles" JSONB;

CREATE TABLE IF NOT EXISTS "DocumentReview" (
  "id" TEXT NOT NULL,
  "documentId" TEXT NOT NULL,
  "documentVersionId" TEXT NOT NULL,
  "riskScore" INTEGER NOT NULL,
  "riskLevel" TEXT NOT NULL,
  "summary" TEXT NOT NULL,
  "categoriesJson" JSONB NOT NULL,
  "findingsJson" JSONB NOT NULL,
  "provider" TEXT NOT NULL,
  "model" TEXT NOT NULL,
  "createdById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DocumentReview_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "WorkspaceInvitation" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "invitedByUserId" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "role" "UserRole" NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "acceptedAt" TIMESTAMP(3),
  "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "WorkspaceInvitation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "PasswordReset" (
  "id" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "usedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PasswordReset_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "DocumentReview_documentVersionId_key" ON "DocumentReview"("documentVersionId");
CREATE UNIQUE INDEX IF NOT EXISTS "DocumentReview_documentId_documentVersionId_key" ON "DocumentReview"("documentId", "documentVersionId");
CREATE UNIQUE INDEX IF NOT EXISTS "WorkspaceInvitation_tokenHash_key" ON "WorkspaceInvitation"("tokenHash");
CREATE INDEX IF NOT EXISTS "WorkspaceInvitation_organizationId_idx" ON "WorkspaceInvitation"("organizationId");
CREATE INDEX IF NOT EXISTS "WorkspaceInvitation_tokenHash_idx" ON "WorkspaceInvitation"("tokenHash");
CREATE UNIQUE INDEX IF NOT EXISTS "PasswordReset_tokenHash_key" ON "PasswordReset"("tokenHash");
CREATE INDEX IF NOT EXISTS "PasswordReset_email_idx" ON "PasswordReset"("email");
CREATE INDEX IF NOT EXISTS "PasswordReset_tokenHash_idx" ON "PasswordReset"("tokenHash");

DO $$ BEGIN
  ALTER TABLE "DocumentReview" ADD CONSTRAINT "DocumentReview_documentId_fkey"
    FOREIGN KEY ("documentId") REFERENCES "LegalDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "DocumentReview" ADD CONSTRAINT "DocumentReview_documentVersionId_fkey"
    FOREIGN KEY ("documentVersionId") REFERENCES "DocumentVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "DocumentReview" ADD CONSTRAINT "DocumentReview_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "WorkspaceInvitation" ADD CONSTRAINT "WorkspaceInvitation_organizationId_fkey"
    FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "WorkspaceInvitation" ADD CONSTRAINT "WorkspaceInvitation_invitedByUserId_fkey"
    FOREIGN KEY ("invitedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
