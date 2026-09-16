-- Add the account lifecycle field used by authentication and permissions.
-- IF NOT EXISTS keeps this safe for databases provisioned from older schemas.
ALTER TABLE "User"
ADD COLUMN IF NOT EXISTS "accountStatus" TEXT NOT NULL DEFAULT 'active';
