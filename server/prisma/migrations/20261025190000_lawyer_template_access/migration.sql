-- Preserve existing access; newly provisioned lawyers require an explicit grant.
BEGIN;
CREATE TYPE "TemplateAccessMode" AS ENUM ('ALL', 'SELECTED', 'NONE');
ALTER TABLE "User"
  ADD COLUMN "templateAccessMode" "TemplateAccessMode" NOT NULL DEFAULT 'ALL',
  ADD COLUMN "templateCategoryKeys" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "templateAccessRevision" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ALTER COLUMN "templateAccessMode" SET DEFAULT 'NONE';
ALTER TABLE "User" ADD CONSTRAINT "user_template_access_revision_nonnegative" CHECK ("templateAccessRevision" >= 0);
COMMIT;
