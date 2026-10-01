import { DeliveryEventActorType, DeliveryStatus, PaymentStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AppError } from '../middlewares/errorHandler';
import { createMockDeliveryNotification } from './mock-delivery-notification.service';
import { sendMockDeliveryUpdateEmail } from './email.service';

const ALLOWED_TRANSITIONS: Record<DeliveryStatus, DeliveryStatus[]> = {
  ADDRESS_REQUIRED: ['PAYMENT_PENDING', 'CANCELLED'],
  PAYMENT_PENDING: ['PAID', 'CANCELLED'],
  PAID: ['SCHEDULED', 'CANCELLED'],
  SCHEDULED: ['OUT_FOR_DELIVERY', 'CANCELLED'],
  OUT_FOR_DELIVERY: ['DELIVERED'],
  PICKUP_REQUESTED: ['READY_FOR_PICKUP', 'CANCELLED'],
  READY_FOR_PICKUP: ['COLLECTED', 'CANCELLED'],
  COLLECTED: [],
  DELIVERED: [],
  CANCELLED: []
};

/** Pure transition policy used by the service and regression tests. */
export function isMockDeliveryTransitionAllowed(from: DeliveryStatus, to: DeliveryStatus) {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

/** Advances the delivery through the mock lifecycle using a server-side allowlist. */
export async function advanceMockDeliveryStatus(params: {
  documentId: string;
  organizationId: string;
  actorUserId: string;
  toStatus: DeliveryStatus;
  note?: string;
}) {
  const delivery = await prisma.documentDelivery.findFirst({
    where: { documentId: params.documentId, organizationId: params.organizationId },
    include: {
      document: { select: { title: true } },
      client: { select: { contactEmail: true } },
      task: { select: { id: true, assignee: { select: { email: true } } } }
    }
  });
  if (!delivery) throw new AppError('No delivery request exists for this document.', 404);
  if (!delivery.isMock || delivery.provider !== 'mock_delivery') {
    throw new AppError('Only the mock delivery workflow is enabled for this application.', 422);
  }
  if (!isMockDeliveryTransitionAllowed(delivery.status, params.toStatus)) {
    throw new AppError(`Delivery cannot move from ${delivery.status} to ${params.toStatus}.`, 422);
  }

  if (params.toStatus === DeliveryStatus.SCHEDULED) {
    const paidOrder = await prisma.paymentOrder.findFirst({
      where: { documentId: params.documentId, organizationId: params.organizationId, status: PaymentStatus.PAID },
      select: { id: true }
    });
    if (!paidOrder) throw new AppError('A verified payment is required before scheduling delivery.', 422);
  }

  const result = await prisma.$transaction(async (tx) => {
    const updated = await tx.documentDelivery.updateMany({
      where: { id: delivery.id, status: delivery.status },
      data: {
        status: params.toStatus,
        ...(params.toStatus === DeliveryStatus.SCHEDULED && !delivery.estimatedDate ? { estimatedDate: new Date() } : {})
      }
    });
    if (updated.count !== 1) throw new AppError('Delivery changed before this action completed. Refresh and try again.', 409);

    const event = await tx.deliveryEvent.create({
      data: {
        deliveryId: delivery.id,
        organizationId: params.organizationId,
        fromStatus: delivery.status,
        toStatus: params.toStatus,
        actorType: DeliveryEventActorType.USER,
        actorUserId: params.actorUserId,
        note: params.note?.trim() || null,
        metadata: { mock: true }
      }
    });
    await createMockDeliveryNotification(tx, {
      deliveryId: delivery.id,
      documentId: delivery.documentId,
      taskId: delivery.taskId,
      clientId: delivery.clientId,
      organizationId: params.organizationId,
      status: params.toStatus
    });
    return { deliveryId: delivery.id, fromStatus: delivery.status, toStatus: params.toStatus, eventId: event.id, mock: true };
  });
  const partners = await prisma.user.findMany({ where: { organizationId: params.organizationId, role: 'BOSS' }, select: { email: true } });
  void sendMockDeliveryUpdateEmail({
    recipientEmails: [delivery.client.contactEmail, delivery.task?.assignee.email || '', ...partners.map(partner => partner.email)],
    documentTitle: delivery.document.title,
    status: params.toStatus,
    deliveryOption: delivery.option,
    recipientName: delivery.recipientName,
    address: typeof delivery.address === 'object' && delivery.address ? String((delivery.address as { formatted?: string }).formatted || '') : null,
    addressLabel: delivery.option === 'SELF_PICKUP' ? 'Pickup location' : undefined,
    ...(delivery.option === 'SELF_PICKUP' ? { address: delivery.pickupAddress, recipientName: delivery.pickupContactName } : {}),
    amountPaise: delivery.pricePaise,
    taskId: delivery.taskId,
    documentId: delivery.documentId
  }).catch(error => console.error('[Mock delivery email] Failed to dispatch update:', error));
  return result;
}
