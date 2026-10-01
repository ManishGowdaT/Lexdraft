-- The schema reconciliation migration already creates this enum and column on
-- normal installs. Keep this additive migration safe for databases where that
-- column is already present (including databases provisioned outside Prisma).
ALTER TABLE "SignatureRequest"
  ADD COLUMN IF NOT EXISTS "signingMode" "SigningMode" NOT NULL DEFAULT 'DIGITAL';
