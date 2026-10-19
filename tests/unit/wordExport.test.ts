import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { PDFDocument } from '../../server/node_modules/pdf-lib';
import { wordFromHtml, wordFromPdf, boundedWordExport } from '../../server/src/services/wordExport.service';
import { generateManualDocxBuffer } from '../../server/src/services/manualDocxGeneration.service';

describe('agreement Word exports', () => {
  it('creates editable Unicode OOXML with formatting/tables and no executable or external resources', async () => {
    const bytes = await wordFromHtml('<h1>Agreement</h1><p style="text-align:center"><strong>Client &amp; Partner</strong> ಕನ್ನಡ <em>Terms</em></p><table><tr><td>Amount</td><td>500</td></tr></table><script>alert(1)</script><img src="http://localhost/private"/>');
    const zip = await JSZip.loadAsync(bytes);
    const content = await zip.file('word/document.xml')!.async('string');
    expect(content).toContain('ಕನ್ನಡ'); expect(content).toContain('Client &amp; Partner');
    expect(content).toContain('<w:b/>'); expect(content).toContain('<w:i/>'); expect(content).toContain('<w:tbl>');
    expect(content).not.toContain('alert(1)'); expect(content).not.toContain('localhost');
    expect(zip.file('[Content_Types].xml')).not.toBeNull();
  });
  it('preserves source DOCX runs and replaces fields without PDF conversion', async () => {
    const zip = new JSZip();
    zip.file('[Content_Types].xml', '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
    zip.file('_rels/.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    zip.file('word/document.xml', '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Name</w:t></w:r></w:p></w:body></w:document>');
    const result = await generateManualDocxBuffer(await zip.generateAsync({ type: 'nodebuffer' }), [{ key: 'name', sourceMappings: [{ sourcePart: 'word/document.xml', paragraphId: 'p-0', runId: 'r-0-0', startOffset: 0, endOffset: 4 }] }], { name: 'Manish' });
    const resultZip = await JSZip.loadAsync(result); const content = await resultZip.file('word/document.xml')!.async('string');
    expect(content).toContain('Manish'); expect(content).toContain('<w:b/>');
  });
  it('exports PDF text as editable runs instead of page images', async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage([600, 800]).drawText('Editable agreement terms');
    pdf.addPage([800, 600]).drawText('Second page terms');
    const result = await boundedWordExport(() => wordFromPdf(Buffer.from(await pdf.save())));
    const zip = await JSZip.loadAsync(result);
    const content = await zip.file('word/document.xml')!.async('string');
    expect(content).toContain('Editable agreement terms');
    expect(content).toContain('Second page terms');
    expect(content).toContain('<w:t xml:space="preserve">');
    expect(content).not.toContain('<w:drawing>');
    expect(Object.keys(zip.files).some(name => name.startsWith('word/media/'))).toBe(false);
    expect(content).toContain('<w:pgSz w:w="12000" w:h="16000"/>');
    expect(content).toContain('<w:pgSz w:w="16000" w:h="12000" w:orient="landscape"/>');
  });
  it('rejects scanned PDFs rather than returning uneditable page images', async () => {
    const pdf = await PDFDocument.create(); pdf.addPage();
    await expect(wordFromPdf(Buffer.from(await pdf.save()))).rejects.toThrow('without editable text');
  });
  it('rejects marker content rather than exporting a misleading agreement', async () => {
    await expect(wordFromHtml('[MANUAL_DOCX_GENERATED_DOCUMENT]')).rejects.toThrow('unavailable');
  });
});
