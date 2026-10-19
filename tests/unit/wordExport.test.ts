import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { PDFDocument } from '../../server/node_modules/pdf-lib';
import { wordFromHtml, wordFromPdf, boundedWordExport } from '../../server/src/services/wordExport.service';
import { generateManualDocxBuffer } from '../../server/src/services/manualDocxGeneration.service';

describe('agreement Word exports', () => {
  it('preserves the empty stamp-paper box height, outline, and gap before the deed', async () => {
    const html = `<html><head><style>
      .stamp-paper-space { box-sizing:border-box; width:600px; aspect-ratio:763 / 321; display:flex; border:1px solid #c8d0d8; margin:0 0 24pt; }
    </style></head><body><div class="stamp-paper-space"></div><p>RELEASE DEED</p></body></html>`;
    const zip = await JSZip.loadAsync(await wordFromHtml(html));
    const content = await zip.file('word/document.xml')!.async('string');
    expect(content).toContain('<w:tblW w:w="9000" w:type="dxa"/>');
    expect(content).toContain(`<w:trHeight w:val="${Math.round(600 * 321 / 763 * 15)}" w:hRule="exact"/>`);
    expect(content).toContain('<w:cantSplit/>');
    expect(content).toContain('w:color="C8D0D8"');
    expect(content).toContain('w:after="479" w:line="1" w:lineRule="exact"');
    expect(content.indexOf('</w:tbl>')).toBeLessThan(content.indexOf('RELEASE DEED'));
    expect(content).not.toContain('<w:drawing>');
    const withoutBox = await JSZip.loadAsync(await wordFromHtml(html.replace('<div class="stamp-paper-space"></div>', '')));
    expect(await withoutBox.file('word/document.xml')!.async('string')).not.toContain('<w:trHeight');
  }, 20000);
  it('preserves stylesheet fonts, spacing, alignment, indents, and paper margins', async () => {
    const html = `<html><head><style>
      body { font-family: Cambria; font-size: 10pt; line-height: 1.6; }
      .mortgage-deed-page { padding: 20mm 22mm; }
      .heading { text-align: center; font-weight: bold; margin-bottom: 14pt; }
      .terms { text-align: justify; margin-left: 12mm; text-indent: 6mm; }
      .terms span { font-size: 14pt; color: rgb(180, 0, 0); text-decoration: underline; }
    </style></head><body><main class="mortgage-deed-page"><p class="heading">AGREEMENT</p><p class="terms">Editable <span>formatted terms</span></p></main></body></html>`;
    const zip = await JSZip.loadAsync(await wordFromHtml(html));
    const content = await zip.file('word/document.xml')!.async('string');
    expect(content).toContain('w:ascii="Cambria"');
    expect(content).toContain('<w:sz w:val="20"/>');
    expect(content).toContain('<w:sz w:val="28"/>');
    expect(content).toContain('<w:jc w:val="center"/>');
    expect(content).toContain('<w:jc w:val="both"/>');
    expect(content).toContain('w:after="280"');
    expect(content).toContain('w:line="384"');
    expect(content).toContain('w:left="680" w:right="0" w:firstLine="340"');
    expect(content).toContain('w:top="1134" w:right="1247" w:bottom="1134" w:left="1247"');
    expect(content).toContain('<w:color w:val="B40000"/>');
    expect(content).toContain('<w:u w:val="single"/>');
    expect(content).not.toContain('<w:drawing>');
  }, 20000);
  it('keeps boundary columns editable and retains explicit page breaks', async () => {
    const zip = await JSZip.loadAsync(await wordFromHtml(`<html><head><style>
      .boundary { display: grid; grid-template-columns: 30mm 4mm 1fr; }
      .next { break-before: page; }
    </style></head><body><div class="boundary"><span>East</span><span>:</span><span>Public road</span></div><p class="next">Schedule</p></body></html>`));
    const content = await zip.file('word/document.xml')!.async('string');
    expect(content).toContain('<w:tbl>');
    expect((content.match(/<w:tc>/g) || [])).toHaveLength(3);
    expect(content).toContain('Public road');
    expect(content).toContain('<w:pageBreakBefore/>');
    expect(content).not.toContain('<w:drawing>');
  }, 20000);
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
    const pdfBytes = Buffer.from(await pdf.save());
    const result = await boundedWordExport(() => wordFromPdf(pdfBytes));
    const zip = await JSZip.loadAsync(result);
    const content = await zip.file('word/document.xml')!.async('string');
    expect(content).toContain('Editable agreement terms');
    expect(content).toContain('Second page terms');
    expect(content).toContain('<w:t xml:space="preserve">');
    expect(content).not.toContain('<w:drawing>');
    expect(Object.keys(zip.files).some(name => name.startsWith('word/media/'))).toBe(false);
    expect(content).toContain('<w:pgSz w:w="12000" w:h="16000"/>');
    expect(content).toContain('<w:pgSz w:w="16000" w:h="12000" w:orient="landscape"/>');
  }, 20000);
  it('rejects scanned PDFs rather than returning uneditable page images', async () => {
    const pdf = await PDFDocument.create(); pdf.addPage();
    await expect(wordFromPdf(Buffer.from(await pdf.save()))).rejects.toThrow('without editable text');
  });
  it('rejects marker content rather than exporting a misleading agreement', async () => {
    await expect(wordFromHtml('[MANUAL_DOCX_GENERATED_DOCUMENT]')).rejects.toThrow('unavailable');
  });
});
