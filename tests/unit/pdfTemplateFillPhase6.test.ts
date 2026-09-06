import { PDFDocument, StandardFonts } from '../../server/node_modules/pdf-lib';
import { describe, expect, it } from 'vitest';
import { fillMasterPdf, FillVariable } from '../../server/src/services/pdfTemplateFill.service';

async function masterPdf(): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([400, 300]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  page.drawText('Vendor: __________', { x: 20, y: 250, size: 12, font });
  page.drawText('Purchaser: __________', { x: 20, y: 200, size: 12, font });
  return Buffer.from(await pdf.save());
}

const variable = (key: string, y: number): FillVariable => ({
  key, label: key, type: 'text', required: true, defaultValue: null,
  occurrences: [{ page: 1, x: 75, y, width: 110, height: 16, sourceText: '__________', riskType: null, requiresManualReview: false, reviewedByPartner: true, safeReplacementConfirmed: false }],
});

describe('Phase 6 immutable master PDF fill engine', () => {
  it('fills every occurrence from one client value and preserves page count', async () => {
    const vendor = variable('vendor', 34);
    vendor.occurrences.push({ ...vendor.occurrences[0], y: 134 });
    const result = await fillMasterPdf(await masterPdf(), [vendor, variable('purchaser', 84)], { vendor: 'Acme Legal', purchaser: 'Buyer Co' });
    const pdf = await PDFDocument.load(result);
    expect(pdf.getPageCount()).toBe(1);
    expect(result.length).toBeGreaterThan(0);
  });

  it('fails closed for unconfirmed or out-of-bounds mappings', async () => {
    await expect(fillMasterPdf(await masterPdf(), [{ ...variable('vendor', 34), occurrences: [{ ...variable('vendor', 34).occurrences[0], reviewedByPartner: false }] }], { vendor: 'Acme' })).rejects.toThrow(/safely partner-confirmed/);
    await expect(fillMasterPdf(await masterPdf(), [{ ...variable('vendor', 34), occurrences: [{ ...variable('vendor', 34).occurrences[0], x: 390 }] }], { vendor: 'Acme' })).rejects.toThrow(/outside the master PDF/);
  });

  it('fails closed when text cannot fit the mapped region', async () => {
    const tiny = { ...variable('vendor', 34), occurrences: [{ ...variable('vendor', 34).occurrences[0], width: 4, height: 5 }] };
    await expect(fillMasterPdf(await masterPdf(), [tiny], { vendor: 'A value that cannot fit' })).rejects.toThrow(/does not fit/);
  });

  it('supports multiline values with shrink-to-fit', async () => {
    const address = { ...variable('address', 34), type: 'multiline', occurrences: [{ ...variable('address', 34).occurrences[0], width: 140, height: 30 }] };
    const result = await fillMasterPdf(await masterPdf(), [address], { address: '12 Main Street\nBengaluru' });
    expect((await PDFDocument.load(result)).getPageCount()).toBe(1);
  });

  it('formats normalized dates from source convention and preserves the persisted baseline', async () => {
    const date: FillVariable = {
      ...variable('agreementDate', 34),
      type: 'date',
      occurrences: [{
        ...variable('agreementDate', 34).occurrences[0],
        width: 210,
        height: 10,
        sourceText: '5th day of March, 2020',
        fontSize: 14,
        baselineY: 44,
      }],
    };
    const result = await fillMasterPdf(await masterPdf(), [date], { agreementDate: '2026-09-08' });
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const document = await pdfjs.getDocument({ data: new Uint8Array(result) }).promise;
    const content = await (await document.getPage(1)).getTextContent();
    const item = content.items.find((entry: any) => entry.str === '8th day of September, 2026') as any;
    expect(item).toBeTruthy();
    expect(item.transform[4]).toBeCloseTo(75, 1);
    expect(300 - item.transform[5]).toBeCloseTo(44, 1);
  });
});
