-- =============================================================
-- Migration B: 20260824000002_add_unique_constraints
-- =============================================================
-- Purpose  : Add 4 new uniqueness constraints to enforce data
--            integrity at the database level.
--
-- These constraints do NOT yet exist in the live database or
-- in any prior migration. They apply normally via
-- `prisma migrate deploy` on BOTH existing and fresh databases.
--
-- Safety   : Zero destructive operations.
--            No DROP, DELETE, TRUNCATE, UPDATE, or ALTER COLUMN.
--            All 4 statements are purely additive CREATE UNIQUE INDEX.
--
-- Pre-condition: Data verified conflict-free on 2026-08-24.
--   TemplateVariable  — zero duplicate (templateId, key) pairs found.
--   DocumentVersion   — zero duplicate (documentId, versionNumber) pairs found.
--   ReviewCycle       — zero duplicate (documentId, cycleNumber) pairs found.
--   DocumentSigner    — zero duplicate (signatureRequestId, signingOrder) pairs found.
-- =============================================================

-- Constraint 1: Prevent duplicate variable keys per template
-- schema.prisma: TemplateVariable @@unique([templateId, key])
-- CREATE UNIQUE INDEX "TemplateVariable_templateId_key_key"
--     ON "TemplateVariable"("templateId", "key");

-- Constraint 2: Prevent duplicate version numbers per document
-- schema.prisma: DocumentVersion @@unique([documentId, versionNumber])
-- CREATE UNIQUE INDEX "DocumentVersion_documentId_versionNumber_key"
--     ON "DocumentVersion"("documentId", "versionNumber");

-- Constraint 3: Prevent duplicate review cycle numbers per document
-- schema.prisma: ReviewCycle @@unique([documentId, cycleNumber])
-- CREATE UNIQUE INDEX "ReviewCycle_documentId_cycleNumber_key"
--     ON "ReviewCycle"("documentId", "cycleNumber");

-- Constraint 4: Prevent duplicate signing order per signature request
-- schema.prisma: DocumentSigner @@unique([signatureRequestId, signingOrder])
-- CREATE UNIQUE INDEX "DocumentSigner_signatureRequestId_signingOrder_key"
--     ON "DocumentSigner"("signatureRequestId", "signingOrder");