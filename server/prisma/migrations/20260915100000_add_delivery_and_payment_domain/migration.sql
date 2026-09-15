CREATE TYPE "DeliveryOption" AS ENUM ('SAME_DAY', 'STANDARD', 'NEXT_DAY');

CREATE TYPE "DeliveryStatus" AS ENUM ('ADDRESS_REQUIRED', 'PAYMENT_PENDING', 'PAID', 'SCHEDULED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED');

CREATE TYPE "PaymentStatus" AS ENUM ('CREATED', 'PENDING', 'PAID', 'FAILED', 'CANCELLED', 'EXPIRED', 'REFUNDED');

CREATE TABLE "DocumentDelivery" (
    "id" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "taskId" TEXT,
    "clientId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "option" "DeliveryOption" NOT NULL,
    "pricePaise" INTEGER NOT NULL,
    "status" "DeliveryStatus" NOT NULL DEFAULT 'ADDRESS_REQUIRED',
    "cutoffTimezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "cutoffEvaluatedAt" TIMESTAMP(3),
    "estimatedDate" TIMESTAMP(3),
    "recipientName" TEXT,
    "recipientPhone" TEXT,
    "address" JSONB,
    "instructions" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DocumentDelivery_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PaymentQuote" (
    "id" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "taskId" TEXT,
    "clientId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "quoteVersion" INTEGER NOT NULL DEFAULT 1,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "lineItems" JSONB NOT NULL,
    "subtotalPaise" INTEGER NOT NULL,
    "discountPaise" INTEGER NOT NULL DEFAULT 0,
    "taxPaise" INTEGER NOT NULL DEFAULT 0,
    "totalPaise" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PaymentQuote_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PaymentOrder" (
    "id" TEXT NOT NULL,
    "quoteId" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "taskId" TEXT,
    "organizationId" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'razorpay_test',
    "providerOrderId" TEXT NOT NULL,
    "providerPaymentId" TEXT,
    "amountPaise" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "status" "PaymentStatus" NOT NULL DEFAULT 'CREATED',
    "idempotencyKey" TEXT NOT NULL,
    "verifiedAt" TIMESTAMP(3),
    "failureReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PaymentOrder_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PaymentEvent" (
    "id" TEXT NOT NULL,
    "paymentOrderId" TEXT NOT NULL,
    "providerEventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PaymentEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DocumentDelivery_documentId_key" ON "DocumentDelivery"("documentId");
CREATE UNIQUE INDEX "PaymentQuote_documentId_quoteVersion_key" ON "PaymentQuote"("documentId", "quoteVersion");
CREATE UNIQUE INDEX "PaymentOrder_providerOrderId_key" ON "PaymentOrder"("providerOrderId");
CREATE UNIQUE INDEX "PaymentOrder_providerPaymentId_key" ON "PaymentOrder"("providerPaymentId");
CREATE UNIQUE INDEX "PaymentOrder_idempotencyKey_key" ON "PaymentOrder"("idempotencyKey");
CREATE UNIQUE INDEX "PaymentEvent_providerEventId_key" ON "PaymentEvent"("providerEventId");

CREATE INDEX "DocumentDelivery_organizationId_idx" ON "DocumentDelivery"("organizationId");
CREATE INDEX "DocumentDelivery_clientId_idx" ON "DocumentDelivery"("clientId");
CREATE INDEX "DocumentDelivery_taskId_idx" ON "DocumentDelivery"("taskId");
CREATE INDEX "DocumentDelivery_status_idx" ON "DocumentDelivery"("status");
CREATE INDEX "PaymentQuote_organizationId_idx" ON "PaymentQuote"("organizationId");
CREATE INDEX "PaymentQuote_clientId_idx" ON "PaymentQuote"("clientId");
CREATE INDEX "PaymentQuote_taskId_idx" ON "PaymentQuote"("taskId");
CREATE INDEX "PaymentQuote_expiresAt_idx" ON "PaymentQuote"("expiresAt");
CREATE INDEX "PaymentOrder_organizationId_idx" ON "PaymentOrder"("organizationId");
CREATE INDEX "PaymentOrder_documentId_idx" ON "PaymentOrder"("documentId");
CREATE INDEX "PaymentOrder_taskId_idx" ON "PaymentOrder"("taskId");
CREATE INDEX "PaymentOrder_quoteId_idx" ON "PaymentOrder"("quoteId");
CREATE INDEX "PaymentOrder_status_idx" ON "PaymentOrder"("status");
CREATE INDEX "PaymentEvent_paymentOrderId_idx" ON "PaymentEvent"("paymentOrderId");

ALTER TABLE "DocumentDelivery" ADD CONSTRAINT "DocumentDelivery_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "LegalDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DocumentDelivery" ADD CONSTRAINT "DocumentDelivery_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "WorkflowTask"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DocumentDelivery" ADD CONSTRAINT "DocumentDelivery_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DocumentDelivery" ADD CONSTRAINT "DocumentDelivery_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PaymentQuote" ADD CONSTRAINT "PaymentQuote_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "LegalDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PaymentQuote" ADD CONSTRAINT "PaymentQuote_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "WorkflowTask"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PaymentQuote" ADD CONSTRAINT "PaymentQuote_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PaymentQuote" ADD CONSTRAINT "PaymentQuote_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PaymentOrder" ADD CONSTRAINT "PaymentOrder_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "PaymentQuote"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PaymentOrder" ADD CONSTRAINT "PaymentOrder_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PaymentEvent" ADD CONSTRAINT "PaymentEvent_paymentOrderId_fkey" FOREIGN KEY ("paymentOrderId") REFERENCES "PaymentOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;
