-- CreateIndex
CREATE INDEX IF NOT EXISTS "RefreshToken_userId_idx" ON "RefreshToken"("userId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LegalDocument_organizationId_idx" ON "LegalDocument"("organizationId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LegalDocument_authorId_idx" ON "LegalDocument"("authorId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LegalDocument_clientId_idx" ON "LegalDocument"("clientId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LegalDocument_matterId_idx" ON "LegalDocument"("matterId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LegalDocument_templateId_idx" ON "LegalDocument"("templateId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LegalDocument_status_idx" ON "LegalDocument"("status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "WorkflowTask_organizationId_idx" ON "WorkflowTask"("organizationId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "WorkflowTask_assigneeId_idx" ON "WorkflowTask"("assigneeId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "WorkflowTask_assignedById_idx" ON "WorkflowTask"("assignedById");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "WorkflowTask_clientId_idx" ON "WorkflowTask"("clientId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "WorkflowTask_matterId_idx" ON "WorkflowTask"("matterId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "WorkflowTask_status_idx" ON "WorkflowTask"("status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ActivityLog_organizationId_idx" ON "ActivityLog"("organizationId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ActivityLog_userId_idx" ON "ActivityLog"("userId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Notification_userId_idx" ON "Notification"("userId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Notification_read_idx" ON "Notification"("read");