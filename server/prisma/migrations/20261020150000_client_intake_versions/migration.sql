-- Additive migration. Validate against staging before production deployment.
BEGIN;

-- AlterTable
ALTER TABLE "ClientRequest" ADD COLUMN     "intakeDefinitionId" TEXT,
ADD COLUMN     "intakeRevision" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "intakeSubmissionHash" TEXT;

-- AlterTable
ALTER TABLE "WorkflowTask" ADD COLUMN     "acceptedIntakeSubmissionId" TEXT;

-- CreateTable
CREATE TABLE "ClientIntakeConfiguration" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "selection" JSONB NOT NULL,
    "sourceHash" TEXT NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "editedById" TEXT NOT NULL,
    "publishedDefinitionId" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClientIntakeConfiguration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClientIntakeDefinition" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "templateVersion" TEXT NOT NULL,
    "sourceHash" TEXT NOT NULL,
    "adapterVersion" TEXT NOT NULL,
    "discovery" JSONB NOT NULL,
    "selection" JSONB NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClientIntakeDefinition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClientIntakeDraft" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "definitionId" TEXT NOT NULL,
    "answers" JSONB NOT NULL,
    "contactPhone" TEXT NOT NULL DEFAULT '',
    "revision" INTEGER NOT NULL DEFAULT 1,
    "submittedRequestId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClientIntakeDraft_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClientIntakeSubmission" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "definitionId" TEXT,
    "revision" INTEGER NOT NULL,
    "answers" JSONB NOT NULL,
    "answersHash" TEXT NOT NULL,
    "legacyBaseline" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClientIntakeSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentIntakePrefill" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "documentVersion" INTEGER NOT NULL,
    "submissionId" TEXT NOT NULL,
    "sourceHash" TEXT NOT NULL,
    "mappingVersion" TEXT NOT NULL,
    "appliedFieldIds" JSONB NOT NULL,
    "actorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentIntakePrefill_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ClientIntakeConfiguration_templateId_key" ON "ClientIntakeConfiguration"("templateId");

-- CreateIndex
CREATE UNIQUE INDEX "ClientIntakeConfiguration_publishedDefinitionId_key" ON "ClientIntakeConfiguration"("publishedDefinitionId");

-- CreateIndex
CREATE INDEX "ClientIntakeConfiguration_organizationId_templateId_idx" ON "ClientIntakeConfiguration"("organizationId", "templateId");

-- CreateIndex
CREATE UNIQUE INDEX "ClientIntakeDefinition_organizationId_templateId_version_key" ON "ClientIntakeDefinition"("organizationId", "templateId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "ClientIntakeDraft_submittedRequestId_key" ON "ClientIntakeDraft"("submittedRequestId");

-- CreateIndex
CREATE INDEX "ClientIntakeDraft_organizationId_ownerId_updatedAt_idx" ON "ClientIntakeDraft"("organizationId", "ownerId", "updatedAt");

-- CreateIndex
CREATE INDEX "ClientIntakeSubmission_organizationId_requestId_idx" ON "ClientIntakeSubmission"("organizationId", "requestId");

-- CreateIndex
CREATE UNIQUE INDEX "ClientIntakeSubmission_requestId_revision_key" ON "ClientIntakeSubmission"("requestId", "revision");

-- CreateIndex
CREATE INDEX "DocumentIntakePrefill_organizationId_taskId_idx" ON "DocumentIntakePrefill"("organizationId", "taskId");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentIntakePrefill_documentId_documentVersion_key" ON "DocumentIntakePrefill"("documentId", "documentVersion");

-- AddForeignKey
ALTER TABLE "ClientIntakeConfiguration" ADD CONSTRAINT "ClientIntakeConfiguration_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientIntakeConfiguration" ADD CONSTRAINT "ClientIntakeConfiguration_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "LegalTemplate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientIntakeConfiguration" ADD CONSTRAINT "ClientIntakeConfiguration_editedById_fkey" FOREIGN KEY ("editedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientIntakeConfiguration" ADD CONSTRAINT "ClientIntakeConfiguration_publishedDefinitionId_fkey" FOREIGN KEY ("publishedDefinitionId") REFERENCES "ClientIntakeDefinition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientIntakeDefinition" ADD CONSTRAINT "ClientIntakeDefinition_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientIntakeDefinition" ADD CONSTRAINT "ClientIntakeDefinition_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "LegalTemplate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientIntakeDefinition" ADD CONSTRAINT "ClientIntakeDefinition_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientIntakeDraft" ADD CONSTRAINT "ClientIntakeDraft_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientIntakeDraft" ADD CONSTRAINT "ClientIntakeDraft_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientIntakeDraft" ADD CONSTRAINT "ClientIntakeDraft_definitionId_fkey" FOREIGN KEY ("definitionId") REFERENCES "ClientIntakeDefinition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientIntakeDraft" ADD CONSTRAINT "ClientIntakeDraft_submittedRequestId_fkey" FOREIGN KEY ("submittedRequestId") REFERENCES "ClientRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientIntakeSubmission" ADD CONSTRAINT "ClientIntakeSubmission_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientIntakeSubmission" ADD CONSTRAINT "ClientIntakeSubmission_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "ClientRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientIntakeSubmission" ADD CONSTRAINT "ClientIntakeSubmission_definitionId_fkey" FOREIGN KEY ("definitionId") REFERENCES "ClientIntakeDefinition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientIntakeSubmission" ADD CONSTRAINT "ClientIntakeSubmission_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentIntakePrefill" ADD CONSTRAINT "DocumentIntakePrefill_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentIntakePrefill" ADD CONSTRAINT "DocumentIntakePrefill_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "WorkflowTask"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentIntakePrefill" ADD CONSTRAINT "DocumentIntakePrefill_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "LegalDocument"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentIntakePrefill" ADD CONSTRAINT "DocumentIntakePrefill_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "ClientIntakeSubmission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentIntakePrefill" ADD CONSTRAINT "DocumentIntakePrefill_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientRequest" ADD CONSTRAINT "ClientRequest_intakeDefinitionId_fkey" FOREIGN KEY ("intakeDefinitionId") REFERENCES "ClientIntakeDefinition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkflowTask" ADD CONSTRAINT "WorkflowTask_acceptedIntakeSubmissionId_fkey" FOREIGN KEY ("acceptedIntakeSubmissionId") REFERENCES "ClientIntakeSubmission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ClientIntakeConfiguration" ADD CONSTRAINT "intake_config_revision_positive" CHECK ("revision" > 0);
ALTER TABLE "ClientIntakeDefinition" ADD CONSTRAINT "intake_definition_version_positive" CHECK ("version" > 0);
ALTER TABLE "ClientIntakeDraft" ADD CONSTRAINT "intake_draft_bounds" CHECK ("revision" > 0 AND octet_length("answers"::text) <= 131072);
ALTER TABLE "ClientIntakeSubmission" ADD CONSTRAINT "intake_submission_revision_positive" CHECK ("revision" > 0);
ALTER TABLE "ClientRequest" ADD CONSTRAINT "intake_request_revision_valid" CHECK ("intakeRevision" >= 0 AND ("intakeDefinitionId" IS NULL OR "intakeRevision" > 0));
ALTER TABLE "DocumentIntakePrefill" ADD CONSTRAINT "intake_prefill_version_fkey" FOREIGN KEY ("documentId", "documentVersion") REFERENCES "DocumentVersion"("documentId", "versionNumber") ON DELETE RESTRICT;

-- Preserve published contracts, original answers, corrections and provenance even
-- if a future application path accidentally tries to overwrite or delete them.
CREATE FUNCTION lexdraft_intake_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Intake history is append-only' USING ERRCODE = '23514';
END;
$$;
CREATE TRIGGER intake_definition_append_only BEFORE UPDATE OR DELETE ON "ClientIntakeDefinition"
  FOR EACH ROW EXECUTE FUNCTION lexdraft_intake_append_only();
CREATE TRIGGER intake_submission_append_only BEFORE UPDATE OR DELETE ON "ClientIntakeSubmission"
  FOR EACH ROW EXECUTE FUNCTION lexdraft_intake_append_only();
CREATE TRIGGER intake_prefill_append_only BEFORE UPDATE OR DELETE ON "DocumentIntakePrefill"
  FOR EACH ROW EXECUTE FUNCTION lexdraft_intake_append_only();

COMMIT;

