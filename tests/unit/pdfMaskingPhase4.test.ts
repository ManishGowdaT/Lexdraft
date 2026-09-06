import { describe, expect, it } from 'vitest';
import { PDFDocument } from '../../server/node_modules/pdf-lib';
import { createMaskedPdf } from '../../server/src/services/pdfMasking.service';

describe('Phase 4 masked preview generation', () => {
  it('creates a preview from the master PDF without changing page count or dimensions', async () => {
    const source = await PDFDocument.create();
    const page = source.addPage([600, 800]);
    page.drawText('Original agreement text', { x: 40, y: 700 });
    const master = Buffer.from(await source.save());
    const masked = await createMaskedPdf(master, [{
      candidateId: 'candidate-1',
      page: 1,
      bbox: { x: 40, y: 80, width: 120, height: 20 },
      text: 'Original',
      signalType: 'placeholder',
      confidence: 0.9,
    }]);
    const document = await PDFDocument.load(masked);
    expect(document.getPageCount()).toBe(1);
    expect(document.getPage(0).getWidth()).toBe(600);
    expect(document.getPage(0).getHeight()).toBe(800);
  });
});
