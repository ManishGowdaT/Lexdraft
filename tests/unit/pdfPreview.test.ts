import { describe, expect, it } from 'vitest';
import { mapOccurrenceToViewport } from '../../src/components/templates/TemplatePartnerReview';

describe('PDF preview coordinate mapping', () => {
  it('maps persisted top-left PDF coordinates through the same flipped PDF.js viewport transform', () => {
    const box = mapOccurrenceToViewport(
      { x: 72.024, y: 120.62, width: 430.306, height: 14.04 } as any,
      { page: 1, width: 744.15, height: 1052.4, scale: 1.25, pdfHeight: 841.92, transform: [1.25, 0, 0, -1.25, 0, 1052.4] },
    );
    expect(box.left).toBeCloseTo(90.03, 2);
    expect(box.top).toBeCloseTo(150.78, 2);
    expect(box.width).toBeCloseTo(537.88, 2);
    expect(box.height).toBeCloseTo(17.55, 2);
  });

  it('keeps rotated-page boxes positive and bounded after viewport transformation', () => {
    const box = mapOccurrenceToViewport(
      { x: 10, y: 20, width: 30, height: 40 } as any,
      { page: 1, width: 100, height: 200, scale: 1, pdfHeight: 100, transform: [0, 1, 1, 0, 0, 0] },
    );
    expect(box.width).toBe(40);
    expect(box.height).toBe(30);
    expect(box.left).toBe(40);
    expect(box.top).toBe(10);
  });
});
