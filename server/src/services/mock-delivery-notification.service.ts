import { Prisma } from '@prisma/client';

export function getMockDeliveryNotification(status: string) {
  const messages: Record<string, { title: string; message: string }> = {
    PAID: { title: 'Delivery payment received', message: 'Your mock delivery payment was recorded successfully.' },
    SCHEDULED: { title: 'Delivery scheduled', message: 'Your document delivery has been scheduled.' },
    OUT_FOR_DELIVERY: { title: 'Document out for delivery', message: 'Your document is marked as out for delivery.' },
    DELIVERED: { title: 'Document delivered', message: 'Your document has been marked as delivered.' },
    PICKUP_REQUESTED: { title: 'Self-pickup selected', message: 'Your self-pickup choice has been recorded. The firm will notify you when the agreement is ready for collection.' },
    READY_FOR_PICKUP: { title: 'Agreement ready for pickup', message: 'Your completed agreement is ready for collection at the firm pickup location.' },
    COLLECTED: { title: 'Agreement collected', message: 'Your agreement has been marked as collected.' },
    CANCELLED: { title: 'Delivery cancelled', message: 'Your document delivery request was cancelled.' }
  };
  return messages[status] || { title: 'Delivery status updated', message: `Your delivery status is now ${status.replace(/_/g, ' ').toLowerCase()}.` };
}

/** Persists a clearly mock client notification within the caller's transaction. */
export async function createMockDeliveryNotification(
  tx: Prisma.TransactionClient,
  params: { deliveryId: string; documentId: string; taskId?: string | null; clientId: string; organizationId: string; status: string }
) {
  const copy = getMockDeliveryNotification(params.status);
  return tx.clientNotification.create({
    data: {
      clientId: params.clientId,
      organizationId: params.organizationId,
      documentId: params.documentId,
      taskId: params.taskId || null,
      deliveryId: params.deliveryId,
      type: 'DELIVERY_STATUS_MOCK',
      title: `DEMO / MOCK — ${copy.title}`,
      message: copy.message,
      metadata: { mock: true, status: params.status }
    }
  });
}
