import { afterEach, describe, expect, it, vi } from 'vitest';
import JSZip from 'jszip';
import { createRequire } from 'node:module';
import { extractClientIntakeDocument } from '../../server/src/services/client-intake-document-extraction.service';
import { extractDocumentSource } from '../../server/src/services/document-autofill/documentExtractionPipeline.service';
import type { IntakeField } from '../../shared/clientIntake/types';
import { AGREEMENT_KEYS, discoverBuiltin } from '../../shared/clientIntake';
import { isRegisteredPartyField } from '../../shared/documentAutofill/registry';

const field = (id: string, label: string, control: IntakeField['control'] = 'text'): IntakeField => ({
  id, sourceId: id, label, section: 'Parties', group: 'Parties', control, owner: 'client', publishable: true,
  required: false, options: [], constraints: {}, conditions: [], dependencies: [],
  mapping: { statePath: `private.${id}`, templateKeys: [] }, children: []
} as unknown as IntakeField);
const upload = (text: string, fields: IntakeField[], answers: Record<string, unknown> = {}) => extractClientIntakeDocument({
  buffer: Buffer.from(text), filename: 'answers.txt', mimeType: 'text/plain', fields, answers
});
const require = createRequire(import.meta.url);
const mockOcr = (page: number, text: string) => vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(JSON.stringify(
  url.endsWith('/health') ? { status: 'ok', primary: 'rapidocr', loaded: true }
    : { page, runs: [{ text, bbox: [1, 1, 200, 20], confidence: 0.98 }] }
), { status: 200, headers: { 'content-type': 'application/json' } })));
const pdfFixture = async (write: (document: any) => void): Promise<Buffer> => {
  const PDFDocument = require('../../server/node_modules/pdfkit');
  const document = new PDFDocument(); const chunks: Buffer[] = [];
  document.on('data', (chunk: Buffer) => chunks.push(chunk));
  const completed = new Promise<Buffer>(resolve => document.on('end', () => resolve(Buffer.concat(chunks))));
  write(document); document.end();
  return completed;
};
afterEach(() => vi.unstubAllGlobals());

describe('client agreement document extraction', () => {
  it.each(['pdf', 'docx'] as const)('checks an uploaded rental agreement in %s against Release Deed party fields', async format => {
    const discovery = discoverBuiltin({ organizationId: 'org', templateId: 'tpl_release_deed', templateVersion: '1.0' }, 'release');
    const scenarios = [
      {
        kind: 'clearly labelled party details',
        lines: ['RENTAL AGREEMENT', 'PARTY DETAILS', 'Full name: Alice Example', 'Age: 32',
          'Full address: 14 Oak Street, Bengaluru 560001',
          'The tenant Bob Sample agrees to pay rent to the landlord under this agreement.'],
        expected: { 'release:releasors.*.name': 'Alice Example', 'release:releasors.*.age': '32',
          'release:releasors.*.address': '14 Oak Street, Bengaluru 560001' },
      },
      {
        kind: 'details only in legal prose',
        lines: ['RENTAL AGREEMENT',
          'This agreement is made between Alice Example, aged 32 years, residing at 14 Oak Street, Bengaluru 560001, as landlord,',
          'and Bob Sample, aged 29 years, residing at 28 Pine Street, Bengaluru 560002, as tenant.'],
        expected: {},
      },
      {
        kind: 'two parties with competing field labels',
        lines: ['RENTAL AGREEMENT', 'LANDLORD', 'Full name: Alice Example', 'Age: 32',
          'Full address: 14 Oak Street, Bengaluru 560001', 'TENANT', 'Full name: Bob Sample', 'Age: 29',
          'Full address: 28 Pine Street, Bengaluru 560002'],
        expected: {},
      },
    ];
    for (const scenario of scenarios) {
      let buffer: Buffer;
      if (format === 'pdf') buffer = await pdfFixture(document => scenario.lines.forEach(line => document.text(line)));
      else {
        const zip = new JSZip();
        zip.file('[Content_Types].xml', '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>');
        zip.file('word/document.xml', `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${scenario.lines.map(line => `<w:p><w:r><w:t>${line}</w:t></w:r></w:p>`).join('')}</w:body></w:document>`);
        buffer = await zip.generateAsync({ type: 'nodebuffer' });
      }
      const answers = { existing: 'Preserve existing form answers' };
      const result = await extractClientIntakeDocument({ buffer, filename: `rental-agreement.${format}`,
        mimeType: format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        fields: discovery.fields, answers, agreement: 'release', partyTarget: {
          agreement: 'release', scopeId: 'releasors', instanceId: 'selected-releasor', authorizedTemplate: true,
          partyConfirmed: true, availableInstanceIds: new Set(['selected-releasor']),
        } });
      expect(Object.fromEntries(result.suggestions.map(item => [item.fieldId, item.value])), scenario.kind).toEqual(scenario.expected);
      expect(result.suggestions.every(item => item.partyTarget?.scopeId === 'releasors'
        && item.partyTarget.instanceId === 'selected-releasor'), scenario.kind).toBe(true);
      expect(answers).toEqual({ existing: 'Preserve existing form answers' });
    }
  });

  it('normalizes supported text uploads into the shared versioned document contract', async () => {
    const document = await extractDocumentSource({ buffer: Buffer.from('Full legal name: Alice Example\nAge: 23'), filename: 'answers.txt', mimeType: 'text/plain' });
    expect(document).toMatchObject({ contractVersion: 1, format: 'text', method: 'plain-text', pageCount: 1, warnings: [] });
    expect(document.blocks).toEqual([
      { text: 'Full legal name: Alice Example', source: { kind: 'line', line: 1 } },
      { text: 'Age: 23', source: { kind: 'line', line: 2 } },
    ]);
  });

  it('maps exact labeled answers to stable field IDs and does not expose internal mapping paths', async () => {
    const result = await upload('Full legal name: Manish Gowda\nAge: 23', [field('stable-name', 'Full legal name'), field('stable-age', 'Age', 'number')]);
    expect(result.suggestions.map(item => [item.fieldId, item.value])).toEqual([['stable-name', 'Manish Gowda'], ['stable-age', 23]]);
    expect(JSON.stringify(result)).not.toContain('private.');
  });

  it('does not guess when a label is ambiguous or an existing field already has multiple matches', async () => {
    const result = await upload('Name: One\nName: Two', [field('name', 'Name')]);
    expect(result.suggestions).toEqual([]);
  });

  it('rejects spoofed file extensions and MIME types', async () => {
    await expect(extractClientIntakeDocument({ buffer: Buffer.from('%PDF-1.7'), filename: 'file.pdf', mimeType: 'text/plain', fields: [field('x', 'Name')], answers: {} })).rejects.toMatchObject({ statusCode: 422 });
    await expect(extractClientIntakeDocument({ buffer: Buffer.alloc(0), filename: 'empty.txt', mimeType: 'text/plain', fields: [], answers: {} })).rejects.toMatchObject({ statusCode: 422 });
    await expect(extractClientIntakeDocument({ buffer: Buffer.alloc(12 * 1024 * 1024 + 1), filename: 'large.txt', mimeType: 'text/plain', fields: [], answers: {} })).rejects.toMatchObject({ statusCode: 413 });
  });

  it('extracts labeled values from a valid DOCX without changing its original text', async () => {
    const zip = new JSZip();
    zip.file('[Content_Types].xml', '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>');
    zip.file('word/document.xml', '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Full legal name: Alice Example</w:t></w:r></w:p></w:body></w:document>');
    const buffer = await zip.generateAsync({ type: 'nodebuffer' });
    const result = await extractClientIntakeDocument({ buffer, filename: 'answers.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', fields: [field('name', 'Full legal name')], answers: {} });
    expect(result.suggestions[0]).toMatchObject({ fieldId: 'name', value: 'Alice Example' });
  });

  it('reads split label/value cells from DOCX tables into the selected agreement party', async () => {
    const zip = new JSZip();
    zip.file('[Content_Types].xml', '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>');
    const cell = (text: string) => `<w:tc><w:p><w:r><w:t>${text}</w:t></w:r></w:p></w:tc>`;
    zip.file('word/document.xml', `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:tbl><w:tr>${cell('Full name')}${cell('Alice Example')}</w:tr><w:tr>${cell('Age')}${cell('32')}</w:tr><w:tr>${cell('Full address')}${cell('14 Oak Street, Bengaluru 560001')}</w:tr></w:tbl></w:body></w:document>`);
    const discovery = discoverBuiltin({ organizationId: 'org', templateId: 'tpl_release_deed', templateVersion: '1.0' }, 'release');
    const result = await extractClientIntakeDocument({ buffer: await zip.generateAsync({ type: 'nodebuffer' }), filename: 'party-details.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', fields: discovery.fields, answers: {}, agreement: 'release', partyTarget: {
      agreement: 'release', scopeId: 'releasees', instanceId: 'releasee-1', authorizedTemplate: true, partyConfirmed: true, availableInstanceIds: new Set(['releasee-1']),
    } });
    expect(result.suggestions.find(item => item.fieldId === 'release:releasees.*.name')?.value).toBe('Alice Example');
    expect(result.suggestions.find(item => item.fieldId === 'release:releasees.*.age')?.value).toBe('32');
    expect(result.suggestions.find(item => item.fieldId === 'release:releasees.*.address')?.value).toBe('14 Oak Street, Bengaluru 560001');
    expect(result.suggestions.every(item => item.partyTarget?.instanceId === 'releasee-1')).toBe(true);
  });

  it('rejects encrypted DOCX archive entries before opening the package', async () => {
    const zip = new JSZip();
    zip.file('[Content_Types].xml', '<Types/>');
    zip.file('word/document.xml', '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body/></w:document>');
    const buffer = await zip.generateAsync({ type: 'nodebuffer' });
    const central = buffer.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
    expect(central).toBeGreaterThan(0);
    buffer.writeUInt16LE(buffer.readUInt16LE(central + 8) | 1, central + 8);
    await expect(extractDocumentSource({ buffer, filename: 'encrypted.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })).rejects.toMatchObject({ statusCode: 422 });
  });

  it('rejects highly compressed DOCX entries before decompression', async () => {
    const zip = new JSZip();
    zip.file('[Content_Types].xml', '<Types/>');
    zip.file('word/document.xml', `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${'Repeated legal text '.repeat(20_000)}</w:t></w:r></w:p></w:body></w:document>`);
    const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 9 } });
    await expect(extractDocumentSource({ buffer, filename: 'compressed.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })).rejects.toMatchObject({ statusCode: 422 });
  });

  it('extracts text from a native PDF within the bounded page limit', async () => {
    const PDFDocument = require('../../server/node_modules/pdfkit');
    const document = new PDFDocument(); const chunks: Buffer[] = [];
    document.on('data', (chunk: Buffer) => chunks.push(chunk));
    const completed = new Promise<Buffer>(resolve => document.on('end', () => resolve(Buffer.concat(chunks))));
    document.text('Full legal name: Alice Example. This is a readable native PDF.'); document.end();
    const buffer = await completed;
    const result = await extractClientIntakeDocument({ buffer, filename: 'answers.pdf', mimeType: 'application/pdf', fields: [field('name', 'Full legal name')], answers: {} });
    expect(result.suggestions[0]).toMatchObject({ fieldId: 'name', value: 'Alice Example. This is a readable native PDF.' });
    const canonicalDocument = await extractDocumentSource({ buffer, filename: 'answers.pdf', mimeType: 'application/pdf' });
    expect(canonicalDocument).toMatchObject({ contractVersion: 1, format: 'pdf', method: 'pdf-text', pageCount: 1 });
    expect(canonicalDocument.blocks[0].source).toMatchObject({ kind: 'line', line: 1 });
  });

  it('uses the configured OCR client for supported image uploads', async () => {
    const { createCanvas } = require('../../server/node_modules/@napi-rs/canvas');
    const canvas = createCanvas(320, 80); canvas.getContext('2d').fillText('Full legal name: Alice', 5, 40);
    const image = canvas.toBuffer('image/png');
    mockOcr(1, 'Full legal name: Alice');
    const result = await extractClientIntakeDocument({ buffer: image, filename: 'answers.png', mimeType: 'image/png', fields: [field('name', 'Full legal name')], answers: {} });
    expect(result.suggestions[0]).toMatchObject({ fieldId: 'name', value: 'Alice' });
  });

  it.each([
    ['jpg', 'image/jpeg'],
    ['webp', 'image/webp'],
  ])('accepts bounded %s image uploads through the shared OCR adapter without re-encoding', async (extension, mimeType) => {
    const { createCanvas } = require('../../server/node_modules/@napi-rs/canvas');
    const canvas = createCanvas(320, 80);
    const image = canvas.toBuffer(mimeType === 'image/jpeg' ? 'image/jpeg' : 'image/webp');
    const requests: RequestInit[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/health')) return new Response(JSON.stringify({ status: 'ok', primary: 'rapidocr', loaded: true }), { status: 200 });
      requests.push(init!);
      return new Response(JSON.stringify({ page: 1, runs: [{ text: 'Full legal name: Alice', bbox: [1, 1, 200, 20], confidence: 0.98 }] }), { status: 200 });
    }));
    const result = await extractDocumentSource({ buffer: image, filename: `answers.${extension}`, mimeType });
    expect(result).toMatchObject({ format: 'image', method: 'image-ocr', text: 'Full legal name: Alice' });
    const form = requests[0].body as FormData;
    const file = form.get('file') as File;
    expect(file.type).toBe(mimeType);
    expect([...new Uint8Array(await file.arrayBuffer())]).toEqual([...image]);
  });

  it('uses the shared OCR adapter for scanned PDF pages while preserving page provenance', async () => {
    const PDFDocument = require('../../server/node_modules/pdfkit');
    const document = new PDFDocument(); const chunks: Buffer[] = [];
    document.on('data', (chunk: Buffer) => chunks.push(chunk));
    const completed = new Promise<Buffer>(resolve => document.on('end', () => resolve(Buffer.concat(chunks))));
    document.end();
    const buffer = await completed;
    mockOcr(1, 'Full legal name: Alice Example');
    const result = await extractDocumentSource({ buffer, filename: 'scan.pdf', mimeType: 'application/pdf' });
    expect(result).toMatchObject({ format: 'pdf', method: 'pdf-ocr', pageCount: 1 });
    expect(result.blocks[0]).toMatchObject({ text: 'Full legal name: Alice Example', source: { kind: 'line', line: 1 } });
  });

  it('preserves native Aadhaar-style lines and maps an unlabelled name and complete multiline address', async () => {
    const buffer = await pdfFixture(document => {
      for (const line of ['Aadhaar', 'Enrolment No.: XXXX/XXXXX/XXXXX', 'To', 'Alice Example', 'S/O: Robert Example',
        'Alice Example', 'DOB: 01-01-1990', 'MALE', 'Address:', 'S/O: Robert Example, 14 Oak Street,', 'Bengaluru, Karnataka, 560001']) document.text(line);
    });
    const discovery = discoverBuiltin({ organizationId: 'org', templateId: 'tpl_release_deed', templateVersion: '1.0' }, 'release');
    const result = await extractClientIntakeDocument({ buffer, filename: 'identity.pdf', mimeType: 'application/pdf', fields: discovery.fields, answers: {}, agreement: 'release', partyTarget: {
      agreement: 'release', scopeId: 'releasors', instanceId: 'party-1', authorizedTemplate: true, partyConfirmed: true, availableInstanceIds: new Set(['party-1']),
    } });
    expect(result.suggestions.find(item => item.fieldId === 'release:releasors.*.name')?.value).toBe('Alice Example');
    expect(result.suggestions.find(item => item.fieldId === 'release:releasors.*.address')?.value).toBe('S/O: Robert Example, 14 Oak Street,\nBengaluru, Karnataka, 560001');
    expect(result.suggestions.filter(item => item.fieldId === 'release:releasors.*.name')).toHaveLength(1);
    expect(result.suggestions.every(item => item.partyTarget?.instanceId === 'party-1')).toBe(true);
  });

  it('runs OCR for a scanned page even when another page has sufficient native text', async () => {
    const buffer = await pdfFixture(document => { document.text('This native PDF page contains enough readable text to exceed the threshold.'); document.addPage(); });
    mockOcr(2, 'Full legal name: Alice Example');
    const result = await extractDocumentSource({ buffer, filename: 'mixed.pdf', mimeType: 'application/pdf' });
    expect(result).toMatchObject({ format: 'pdf', method: 'pdf-mixed', pageCount: 2 });
    expect(result.blocks.some(block => block.text === 'Full legal name: Alice Example')).toBe(true);
  });

  it('reports an unavailable OCR service instead of returning a successful empty result for a scan', async () => {
    const buffer = await pdfFixture(() => {});
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ detail: 'Not Found' }), { status: 404 })));
    await expect(extractDocumentSource({ buffer, filename: 'scan.pdf', mimeType: 'application/pdf' })).rejects.toMatchObject({ statusCode: 503 });
    expect(fetch).toHaveBeenCalledTimes(4);
    expect(String(vi.mocked(fetch).mock.calls[0][0])).toMatch(/\/health$/);
  }, 10_000);

  it('never overwrites or mutates existing saved answers during extraction', async () => {
    const answers = { name: 'Already entered' };
    const result = await upload('Name: Suggested', [field('name', 'Name')], answers);
    expect(result.suggestions[0]?.value).toBe('Suggested');
    expect(answers.name).toBe('Already entered');
  });

  it('never maps numbered party labels to repeater rows by position', async () => {
    const name = field('party-name', 'Full legal name');
    const parties = { ...field('owners', 'Owners', 'repeater'), children: [name], collection: { kind: 'object' as const } } as unknown as IntakeField;
    const result = await upload('Owner 1 Full legal name: Alice\nOwner 2 Full legal name: Bob', [parties]);
    expect(result.suggestions).toEqual([]);
  });

  it.each(AGREEMENT_KEYS)('uses metadata IDs for the %s agreement without an agreement-specific map', async agreement => {
    const templateIds = ['tpl_house_rental', 'tpl_agreement_of_sale', 'tpl_gift_deed', 'tpl_release_deed', 'tpl_simple_mortgage_deed', 'tpl_trust_deed', 'tpl_will', 'tpl_lease_agreement', 'test-spa'];
    const scope = { organizationId: 'test-org', templateId: templateIds[AGREEMENT_KEYS.indexOf(agreement)], templateVersion: '1.0', ...(agreement === 'spa' ? { documentType: 'special_power_of_attorney' } : {}) };
    const discovery = discoverBuiltin(scope, agreement);
    const findTarget = (schema: IntakeField[], inRepeater = false, repeater?: IntakeField): { field: IntakeField; lineLabel: string; inRepeater: boolean } | undefined => {
      for (const item of schema) {
        if (item.control === 'group') { const nested = findTarget(item.children, inRepeater, repeater); if (nested) return nested; }
        else if (item.control === 'repeater') { const nested = findTarget(item.children, true, item); if (nested) return nested; }
        else if (item.control === 'text') return { field: item, lineLabel: inRepeater && repeater ? `${repeater.label.replace(/s$/, '')} 1 ${item.label}` : item.label, inRepeater };
      }
      return undefined;
    };
    const found = findTarget(discovery.fields);
    const target = found?.field;
    expect(target, `a text input should exist for ${agreement}`).toBeTruthy();
    const result = await upload(`${found!.lineLabel}: Sample Person`, discovery.fields);
    const isPartyField = isRegisteredPartyField(target!, agreement) || found!.inRepeater;
    expect(result.suggestions.every(item => item.fieldId !== target!.id || item.value === 'Sample Person')).toBe(true);
    if (isPartyField) expect(result.suggestions.some(item => item.fieldId === target!.id)).toBe(false);
  });
});
