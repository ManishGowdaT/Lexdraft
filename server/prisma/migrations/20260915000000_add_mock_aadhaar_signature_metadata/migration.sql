ALTER TABLE "SignatureRequest" ADD COLUMN "isMock" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "SignatureRequest" ADD COLUMN "method" TEXT NOT NULL DEFAULT 'manual';
ALTER TABLE "SignatureRequest" ADD COLUMN "mockReference" TEXT;
ALTER TABLE "SignatureRequest" ADD COLUMN "mockVerifiedAt" TIMESTAMP(3);
ALTER TABLE "DocumentSigner" ADD COLUMN "isMock" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "DocumentSigner" ADD COLUMN "method" TEXT NOT NULL DEFAULT 'manual';
ALTER TABLE "DocumentSigner" ADD COLUMN "mockReference" TEXT;
