-- AlterTable
ALTER TABLE "TemplateVersion" ADD COLUMN "version" TEXT NOT NULL DEFAULT '1.0';
ALTER TABLE "TemplateVersion" ADD COLUMN "variablesSnapshot" JSONB;
