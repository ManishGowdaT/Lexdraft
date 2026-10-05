import crypto from 'crypto';
import { resolveClientActionTokenHash } from './client-workspace-security.service';
import { ClientApprovalStatus, DeliveryEventActorType, PaymentStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AppError } from '../middlewares/errorHandler';
import { createTestOrder, fetchTestPayment, verifyCheckoutSignature } from './razorpayTestMode.service';
import { createMockDeliveryNotification } from './mock-delivery-notification.service';
import { sendMockDeliveryUpdateEmail } from './email.service';

async function getReviewContext(rawToken: string) {
  const tokenHash = await resolveClientActionTokenHash(rawToken, 'REVIEW', 'pay');
  const approval = await prisma.clientAgreementApproval.findUnique({
    where: { tokenHash },
    select: {
      tokenHash: true,
      status: true,
      expiresAt: true,
      documentId: true,
      taskId: true,
      clientId: true,
      document: { select: { organizationId: true, title: true } },
      client: { select: { contactEmail: true } },
      task: { select: { assignee: { select: { email: true } } } }
    }
  });
  if (!approval || approval.status !== ClientApprovalStatus.PENDING || new Date() > approval.expiresAt) {
    throw new AppError('This review link is invalid or has expired.', 404);
  }
  return approval;
}

export async function createRazorpayTestOrder(params: { rawToken: string; quoteId: string }) {
  const approval = await getReviewContext(params.rawToken);
  const quote = await prisma.paymentQuote.findFirst({
    where: {
      id: params.quoteId,
      documentId: approval.documentId,
      clientId: approval.clientId,
      organizationId: approval.document.organizationId,
      expiresAt: { gt: new Date() }
    }
  });
  if (!quote) throw new AppError('The payment quote is invalid or has expired.', 422);
  if (quote.totalPaise <= 0) throw new AppError('The payment quote amount is invalid.', 422);
  const delivery = await prisma.documentDelivery.findUnique({ where: { documentId: approval.documentId }, select: { option: true } });
  const quoteItems = Array.isArray(quote.lineItems) ? quote.lineItems as Array<{ code?: string }> : [];
  if (!delivery || delivery.option === 'SELF_PICKUP' || !quoteItems.some((item) => item.code === `DELIVERY_${delivery.option}`)) {
    throw new AppError('This quote no longer matches the selected fulfillment option. Request an updated summary.', 409);
  }

  const idempotencyKey = crypto.createHash('sha256').update(`${approval.tokenHash}:${quote.id}`).digest('hex');
  const existing = await prisma.paymentOrder.findUnique({ where: { idempotencyKey } }) || await prisma.paymentOrder.findFirst({ where: { quoteId: quote.id, documentId: approval.documentId, organizationId: approval.document.organizationId }, orderBy: { createdAt: 'desc' } });
  if (existing) {
    return { paymentOrderId: existing.id, razorpayOrderId: existing.providerOrderId, amountPaise: existing.amountPaise, currency: existing.currency, status: existing.status };
  }

  const providerOrder = await createTestOrder({
    amountPaise: quote.totalPaise,
    currency: quote.currency,
    receipt: `lexdraft-${quote.id}`,
    notes: { documentId: approval.documentId, quoteId: quote.id, mode: 'test' }
  });
  try {
    const order = await prisma.paymentOrder.create({
      data: {
        quoteId: quote.id,
        documentId: approval.documentId,
        taskId: approval.taskId,
        organizationId: approval.document.organizationId,
        providerOrderId: providerOrder.id,
        amountPaise: quote.totalPaise,
        currency: quote.currency,
        status: PaymentStatus.PENDING,
        idempotencyKey
      }
    });
    return { paymentOrderId: order.id, razorpayOrderId: order.providerOrderId, amountPaise: order.amountPaise, currency: order.currency, status: order.status };
  } catch (error: any) {
    if (error?.code === 'P2002') {
      const concurrent = await prisma.paymentOrder.findUnique({ where: { idempotencyKey } });
      if (concurrent) return { paymentOrderId: concurrent.id, razorpayOrderId: concurrent.providerOrderId, amountPaise: concurrent.amountPaise, currency: concurrent.currency, status: concurrent.status };
    }
    throw error;
  }
}

export async function verifyRazorpayTestPayment(params: {
  rawToken: string;
  paymentOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}) {
  const approval = await getReviewContext(params.rawToken);
  const order = await prisma.paymentOrder.findFirst({
    where: { id: params.paymentOrderId, documentId: approval.documentId, organizationId: approval.document.organizationId },
    include: { quote: true }
  });
  if (!order) throw new AppError('Payment order not found.', 404);
  if (order.provider !== 'razorpay_test') throw new AppError('Unsupported payment provider.', 422);
  const deliverySelection = await prisma.documentDelivery.findUnique({ where: { documentId: order.documentId }, select: { option: true } });
  const quotedItems = Array.isArray(order.quote.lineItems) ? order.quote.lineItems as Array<{ code?: string }> : [];
  if (!deliverySelection || deliverySelection.option === 'SELF_PICKUP' || !quotedItems.some((item) => item.code === `DELIVERY_${deliverySelection.option}`)) {
    throw new AppError('This payment order no longer matches the selected fulfillment option.', 409);
  }
  if (order.status === PaymentStatus.PAID) return { paymentOrderId: order.id, status: order.status, mock: false };
  if (!verifyCheckoutSignature(order.providerOrderId, params.razorpayPaymentId, params.razorpaySignature)) throw new AppError('Payment signature verification failed.', 400);

  const payment = await fetchTestPayment(params.razorpayPaymentId);
  if (payment.order_id !== order.providerOrderId || payment.amount !== order.amountPaise || payment.currency !== order.currency) {
    throw new AppError('Payment details do not match the server quote.', 400);
  }
  if (!['captured', 'authorized'].includes(payment.status)) throw new AppError(`Payment is not successful (${payment.status}).`, 422);

  const verifiedAt = new Date();
  const result = await prisma.$transaction(async (tx) => {
    const updated = await tx.paymentOrder.updateMany({
      where: { id: order.id, status: { not: PaymentStatus.PAID } },
      data: { providerPaymentId: params.razorpayPaymentId, status: PaymentStatus.PAID, verifiedAt }
    });
    const delivery = await tx.documentDelivery.findUnique({
      where: { documentId: order.documentId },
      select: { id: true, status: true }
    });
    if (delivery && delivery.status !== 'PAID') {
      await tx.documentDelivery.update({ where: { id: delivery.id }, data: { status: 'PAID' } });
      await tx.deliveryEvent.create({
        data: {
          deliveryId: delivery.id,
          organizationId: approval.document.organizationId,
          fromStatus: delivery.status,
          toStatus: 'PAID',
          actorType: DeliveryEventActorType.SYSTEM,
          metadata: { mock: false, source: 'razorpay_test_verification' }
        }
      });
      await createMockDeliveryNotification(tx, {
        deliveryId: delivery.id,
        documentId: order.documentId,
        taskId: order.taskId,
        clientId: approval.clientId,
        organizationId: approval.document.organizationId,
        status: 'PAID'
      });
    }
    return updated.count;
  });
  const partners = await prisma.user.findMany({ where: { organizationId: approval.document.organizationId, role: 'BOSS' }, select: { email: true } });
  void sendMockDeliveryUpdateEmail({
    recipientEmails: [approval.client.contactEmail, approval.task?.assignee.email || '', ...partners.map(partner => partner.email)],
    documentTitle: approval.document.title,
    status: 'PAID',
    amountPaise: order.amountPaise,
    taskId: order.taskId,
    documentId: order.documentId
  }).catch(error => console.error('[Mock delivery email] Failed to dispatch payment update:', error));
  return { paymentOrderId: order.id, status: PaymentStatus.PAID, verifiedAt, updated: result };
}
