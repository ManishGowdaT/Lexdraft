import { PDFDocument, StandardFonts, rgb } from '../../server/node_modules/pdf-lib';
import { describe, expect, it } from 'vitest';
import { extractDocumentContent } from '../../server/src/services/pdf-extraction/pdfExtractor.service';
import { ExtractedCandidate } from '../../server/src/services/pdf-extraction/types';
import { classifyCandidates } from '../../server/src/services/ai/classify';
import { ClassificationProvider } from '../../server/src/services/ai/classify.types';
import { fillMasterPdf, FillVariable } from '../../server/src/services/pdfTemplateFill.service';
import { groupClassifications } from '../../server/src/services/templateClassificationPersistence.service';

async function makeFixture(kind: 'sale' | 'rental' | 'bracket'): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([612, 792]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const red = rgb(0.8, 0.05, 0.05);
  if (kind === 'sale') {
    page.drawText('AGREEMENT OF SALE - Vendor and Purchaser details', { x: 40, y: 730, size: 12, font });
    page.drawText('[VENDOR_NAME]', { x: 40, y: 680, size: 12, font, color: red });
    page.drawText('[PURCHASER_NAME]', { x: 40, y: 630, size: 12, font });
    page.drawText('Property address', { x: 40, y: 580, size: 12, font });
    page.drawLine({ start: { x: 40, y: 565 }, end: { x: 260, y: 565 }, thickness: 1 });
  } else if (kind === 'rental') {
    page.drawText('RENTAL AGREEMENT - parties and property information', { x: 40, y: 730, size: 12, font });
    page.drawText('[TENANT_NAME]', { x: 40, y: 680, size: 12, font, color: red });
    page.drawText('[PROPERTY_ADDRESS]', { x: 40, y: 662, size: 12, font, color: red });
    page.drawText('[TENANT_NAME]', { x: 40, y: 600, size: 12, font, color: red });
  } else {
    page.drawText('AGREEMENT DETAILS FOR THE PARTIES AND PROPERTY', { x: 40, y: 730, size: 12, font });
    page.drawText('[VENDOR_NAME]', { x: 40, y: 680, size: 12, font });
    page.drawText('[PURCHASER_NAME]', { x: 40, y: 630, size: 12, font });
    page.drawText('[PROPERTY_ADDRESS]', { x: 40, y: 580, size: 12, font });
  }
  return Buffer.from(await pdf.save());
}

function fallbackProvider(): ClassificationProvider {
  return {
    name: 'grok', model: 'mock-grok', classify: async (candidates) => candidates.map((candidate, index) => ({
      candidateId: candidate.candidateId,
      key: candidate.text.includes('TENANT') ? 'tenantName' : `field${index + 1}`,
      label: candidate.text.includes('TENANT') ? 'Tenant Name' : candidate.text.replace(/[\[\]]/g, '').trim(),
      type: candidate.text.includes('ADDRESS') ? 'address' : candidate.text.includes('\n') ? 'multiline' : 'text',
      required: true,
      section: candidate.text.includes('ADDRESS') ? 'Property' : 'Parties',
      confidence: 0.9,
    })),
  };
}

describe('Phase 8 document-type validation', () => {
  it.each([
    ['Agreement of Sale', 'sale' as const, ['color', 'placeholder', 'formatting']],
    ['Rental Agreement', 'rental' as const, ['color']],
    ['Black-text bracket placeholders', 'bracket' as const, ['placeholder']],
  ])('%s detects the expected signals and grounded regions', async (_name, kind, expectedSignals) => {
    const extraction = await extractDocumentContent(await makeFixture(kind));
    expect(extraction.pageCount).toBe(1);
    expect(extraction.allCandidates.length).toBeGreaterThan(0);
    for (const signal of expectedSignals) expect(extraction.allCandidates.some((candidate) => candidate.signalType === signal)).toBe(true);
    for (const candidate of extraction.allCandidates) {
      expect(candidate.page).toBe(1);
      expect(candidate.bbox.width).toBeGreaterThan(0);
      expect(candidate.bbox.height).toBeGreaterThan(0);
    }
  });

  it('uses Gemini-primary/Grok-fallback mocks without splitting merged candidates', async () => {
    const extraction = await extractDocumentContent(await makeFixture('rental'));
    const candidates = extraction.allCandidates;
    const gemini: ClassificationProvider = { name: 'gemini', model: 'mock-gemini', classify: async () => { throw new Error('simulated quota'); } };
    const result = await classifyCandidates(candidates, 'Rental Agreement', { providers: [gemini, fallbackProvider()] });
    expect(result.provider).toBe('grok');
    expect(result.fallbackUsed).toBe(true);
    expect(result.classifiedCount).toBe(candidates.length);
    expect(result.variables).toHaveLength(candidates.length);
    expect(result.variables.every((variable) => candidates.some((candidate) => candidate.candidateId === variable.candidateId))).toBe(true);
    expect(candidates.some((candidate) => candidate.text.includes('\n'))).toBe(true);
    expect(result.sections.map((section) => section.title)).toEqual(expect.arrayContaining(['Parties', 'Property']));
  });

  it('groups repeated semantic classifications into one variable with multiple grounded occurrences', () => {
    const candidates: ExtractedCandidate[] = [
      { candidateId: 'one', text: '[TENANT_NAME]', page: 1, bbox: { x: 1, y: 2, width: 40, height: 10 }, confidence: 0.9, signalType: 'placeholder' },
      { candidateId: 'two', text: '[TENANT_NAME]', page: 2, bbox: { x: 3, y: 4, width: 40, height: 10 }, confidence: 0.9, signalType: 'placeholder' },
    ];
    const grouped = groupClassifications(candidates, [
      { candidateId: 'one', key: 'tenantName', label: 'Tenant Name', type: 'text', required: true, section: 'Parties', confidence: 0.9 },
      { candidateId: 'two', key: 'tenantName', label: 'Tenant Name', type: 'text', required: true, section: 'Parties', confidence: 0.9 },
    ]);
    expect(grouped).toHaveLength(1);
    expect(grouped[0].candidates).toHaveLength(2);
  });

  it('keeps same-key party fields separate when bounded context identifies different roles', () => {
    const candidates: ExtractedCandidate[] = [
      { candidateId: 'vendor', text: '12 Main Street', page: 1, bbox: { x: 90, y: 120, width: 80, height: 10 }, confidence: 0.9, signalType: 'color', surroundingContext: 'IN FAVOUR OF: VENDOR' },
      { candidateId: 'purchaser', text: '12 Main Street', page: 1, bbox: { x: 90, y: 260, width: 80, height: 10 }, confidence: 0.9, signalType: 'color', surroundingContext: 'IN FAVOUR OF: PURCHASER' },
    ];
    const grouped = groupClassifications(candidates, [
      { candidateId: 'vendor', key: 'partyAddress', label: 'Party Address', type: 'address', required: true, section: 'Parties', confidence: 0.8 },
      { candidateId: 'purchaser', key: 'partyAddress', label: 'Party Address', type: 'address', required: true, section: 'Parties', confidence: 0.8 },
    ]);
    expect(grouped).toHaveLength(2);
    expect(grouped.map((group) => group.classification.key)).toEqual(['partyAddress', 'partyAddress2']);
    expect(grouped.map((group) => group.classification.label)).toEqual(['Party Address', 'Party Address (Purchaser)']);
  });

  it('keeps a property field together when its source continues across a page break', () => {
    const candidates: ExtractedCandidate[] = [
      { candidateId: 'property-1', text: 'Sy.No.63, measuring 3 Acres 20', page: 1, pageHeight: 792, bbox: { x: 296, y: 751, width: 227, height: 10 }, confidence: 0.9, signalType: 'color' },
      { candidateId: 'property-2', text: 'Lakkenahall Village, Solur Hobli of land, situated at', page: 2, pageHeight: 792, bbox: { x: 73, y: 75, width: 300, height: 20 }, confidence: 0.9, signalType: 'color' },
    ];
    const grouped = groupClassifications(candidates, [
      { candidateId: 'property-1', key: 'propertyDetails', label: 'Property Details', type: 'multiline', required: true, section: 'Property', confidence: 0.8 },
      { candidateId: 'property-2', key: 'propertyContinuation', label: 'Property Details', type: 'multiline', required: true, section: 'Property', confidence: 0.8 },
    ]);
    expect(grouped).toHaveLength(1);
    expect(grouped[0].candidates.map((candidate) => candidate.candidateId)).toEqual(['property-1', 'property-2']);
  });

  it('fills final PDFs from mapped master coordinates and fails closed on overflow', async () => {
    const master = await makeFixture('bracket');
    const extraction = await extractDocumentContent(master);
    const variables: FillVariable[] = extraction.allCandidates.slice(0, 2).map((candidate, index) => ({
      key: `field${index + 1}`, label: `Field ${index + 1}`, type: 'text', required: true, defaultValue: null,
      occurrences: [{ ...candidate.bbox, page: candidate.page, sourceText: candidate.text, riskType: null, requiresManualReview: false, reviewedByPartner: true, safeReplacementConfirmed: false }],
    }));
    const values = Object.fromEntries(variables.map((variable) => [variable.key, 'Confirmed value']));
    const finalPdf = await fillMasterPdf(master, variables, values);
    expect((await PDFDocument.load(finalPdf)).getPageCount()).toBe((await PDFDocument.load(master)).getPageCount());
    const tiny = [{ ...variables[0], occurrences: [{ ...variables[0].occurrences[0], width: 2, height: 3 }] }];
    await expect(fillMasterPdf(master, tiny, { [variables[0].key]: 'This value cannot fit safely' })).rejects.toThrow(/does not fit/);
  });
});
