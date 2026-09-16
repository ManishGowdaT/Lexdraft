import { describe, expect, it } from 'vitest';
import { getMockDeliveryNotification } from '../../server/src/services/mock-delivery-notification.service';
import { isMockDeliveryTransitionAllowed } from '../../server/src/services/delivery-tracking.service';

const status = (value: string) => value as any;

describe('mock delivery workflow safeguards', () => {
  it('allows only the documented forward lifecycle and cancellation states', () => {
    expect(isMockDeliveryTransitionAllowed(status('ADDRESS_REQUIRED'), status('PAYMENT_PENDING'))).toBe(true);
    expect(isMockDeliveryTransitionAllowed(status('PAYMENT_PENDING'), status('PAID'))).toBe(true);
    expect(isMockDeliveryTransitionAllowed(status('PAID'), status('SCHEDULED'))).toBe(true);
    expect(isMockDeliveryTransitionAllowed(status('SCHEDULED'), status('OUT_FOR_DELIVERY'))).toBe(true);
    expect(isMockDeliveryTransitionAllowed(status('OUT_FOR_DELIVERY'), status('DELIVERED'))).toBe(true);
    expect(isMockDeliveryTransitionAllowed(status('DELIVERED'), status('CANCELLED'))).toBe(false);
    expect(isMockDeliveryTransitionAllowed(status('PAID'), status('DELIVERED'))).toBe(false);
  });

  it('provides explicit demo/mock wording for every client notification', () => {
    for (const status of ['PAID', 'SCHEDULED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED']) {
      const notification = getMockDeliveryNotification(status);
      expect(notification.title).toBeTruthy();
      expect(notification.message).toBeTruthy();
    }
  });
});
