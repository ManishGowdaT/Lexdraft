import JSZip from 'jszip';
import { DOMParser } from '@xmldom/xmldom';
import path from 'path';
import { normalizePageSetup } from '../../../shared/pageSetup';
import { sanitizeHtml } from '../utils/sanitize';
import { AppError } from '../middlewares/errorHandler';

export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const escape = (value: string) => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!);
const xml = (body: string) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${body}`;
const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const packageRelation = 'http://schemas.openxmlformats.org/package/2006/relationships';
const paragraph = (text: string) => `<w:p><w:r><w:t xml:space="preserve">${escape(text)}</w:t></w:r></w:p>`;
const pdfPageSection = (size: { width: number; height: number }, nextPage = false) => `<w:sectPr>${nextPage ? '<w:type w:val="nextPage"/>' : ''}<w:pgSz w:w="${Math.round(size.width * 20)}" w:h="${Math.round(size.height * 20)}"${size.width > size.height ? ' w:orient="landscape"' : ''}/><w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr>`;
let activeExports = 0;

/** Bounds expensive Word rendering without changing the existing PDF pipeline. */
export async function boundedWordExport(operation: () => Promise<Buffer>): Promise<Buffer> {
  if (activeExports >= 2) throw new AppError('Word exports are busy. Please try again shortly.', 429);
  activeExports++;
  try { const result = await operation(); if (result.length > 40 * 1024 * 1024) throw new AppError('Word export is too large.', 413); return result; }
  finally { activeExports--; }
}

function packageDocument(body: string, setupInput?: unknown, sectionProperties?: string): JSZip {
  const setup = normalizePageSetup(setupInput);
  const twips = (mm: number) => Math.round(mm * 1440 / 25.4);
  const margins = setup.marginsPx;
  const zip = new JSZip();
  zip.file('[Content_Types].xml', xml('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'));
  zip.file('_rels/.rels', xml(`<Relationships xmlns="${packageRelation}"><Relationship Id="rId1" Type="${R}/officeDocument" Target="word/document.xml"/></Relationships>`));
  const finalSection = sectionProperties || `<w:sectPr><w:pgSz w:w="${twips(setup.widthMm)}" w:h="${twips(setup.heightMm)}"/><w:pgMar w:top="${Math.round(margins.top * 15)}" w:right="${Math.round(margins.right * 15)}" w:bottom="${Math.round(margins.bottom * 15)}" w:left="${Math.round(margins.left * 15)}"/></w:sectPr>`;
  zip.file('word/document.xml', xml(`<w:document xmlns:w="${W}" xmlns:r="${R}" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>${body}${finalSection}</w:body></w:document>`));
  return zip;
}

/** Editable OOXML with no external resources, macros, or HTML altChunk dependencies. */
export async function wordFromHtml(html: string, pageSetup?: unknown, reference = false): Promise<Buffer> {
  if (!html || html.length > 4 * 1024 * 1024 || html.includes('[MANUAL_DOCX_GENERATED_DOCUMENT]')) throw new AppError('An editable Word source is unavailable for this version.', 409);
  const parsed = new DOMParser().parseFromString(`<div>${sanitizeHtml(html)}</div>`, 'text/html');
  const children = (n: any): any[] => Array.from(n.childNodes || []);
  const tag = (n: any) => String(n.tagName || '').toLowerCase();
  const runs = (n: any, bold = false, italic = false, underline = false): string => {
    if (n.nodeType === 3) return `<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="24"/>${bold ? '<w:b/>' : ''}${italic ? '<w:i/>' : ''}${underline ? '<w:u w:val="single"/>' : ''}</w:rPr><w:t xml:space="preserve">${escape(n.nodeValue || '')}</w:t></w:r>`;
    if (tag(n) === 'br') return '<w:r><w:br/></w:r>';
    const style = n.getAttribute?.('style') || '';
    return children(n).map(c => runs(c, bold || ['strong', 'b', 'th'].includes(tag(n)) || /font-weight:\s*(bold|[6-9]00)/i.test(style), italic || ['em', 'i'].includes(tag(n)) || /font-style:\s*italic/i.test(style), underline || /text-decoration:\s*underline/i.test(style))).join('');
  };
  const blocks = (n: any): string => {
    const t = tag(n);
    if (t === 'table') {
      const rows: any[] = []; const find = (v: any) => { if (tag(v) === 'tr') rows.push(v); else children(v).forEach(find); }; find(n);
      return `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${['top','left','bottom','right','insideH','insideV'].map(edge => `<w:${edge} w:val="single" w:sz="4"/>`).join('')}</w:tblBorders></w:tblPr>${rows.map(row => `<w:tr>${children(row).filter(c => ['td','th'].includes(tag(c))).map(cell => `<w:tc><w:p>${runs(cell)}</w:p></w:tc>`).join('')}</w:tr>`).join('')}</w:tbl>`;
    }
    if (/^(p|h[1-6]|li)$/.test(t)) {
      const align = /text-align:\s*(center|right|justify)/i.exec(n.getAttribute?.('style') || '')?.[1];
      const prefix = t === 'li' ? `${tag(n.parentNode) === 'ol' ? children(n.parentNode).filter(c => tag(c) === 'li').indexOf(n) + 1 + '.' : '•'} ` : '';
      return `<w:p><w:pPr><w:spacing w:after="120"/>${align ? `<w:jc w:val="${align === 'justify' ? 'both' : align}"/>` : ''}</w:pPr>${prefix ? `<w:r><w:t xml:space="preserve">${prefix}</w:t></w:r>` : ''}${runs(n, /^h/.test(t))}</w:p>`;
    }
    if (n.nodeType === 3) return (n.nodeValue || '').trim() ? paragraph(n.nodeValue) : '';
    return children(n).map(blocks).join('');
  };
  const notice = reference ? paragraph('WORD REFERENCE COPY — The signed PDF is the authoritative artifact. Editing this copy does not amend the signed agreement.') : '';
  return packageDocument(notice + blocks(parsed.documentElement), pageSetup).generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

/** Extract native editable text for PDF-only sources, preserving page boundaries. */
export async function wordFromPdf(pdf: Buffer): Promise<Buffer> {
  if (pdf.length > 25 * 1024 * 1024) throw new AppError('This PDF is too large for Word export.', 413);
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const standardFontDataUrl = path.join(path.dirname(require.resolve('pdfjs-dist/package.json')), 'standard_fonts').replace(/\\/g, '/') + '/';
  const task = pdfjs.getDocument({ data: new Uint8Array(pdf), standardFontDataUrl });
  try {
    const document = await task.promise;
    if (document.numPages > 40) throw new AppError('Word exports support up to 40 pages.', 413);
    let body = '';
    let finalSection = '';
    for (let i = 1; i <= document.numPages; i++) {
      const page = await document.getPage(i);
      const view = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const lines: string[] = [];
      let line = '';
      let previousY: number | undefined;
      for (const item of content.items) {
        if (!('str' in item)) continue;
        const y = item.transform[5];
        if (previousY !== undefined && Math.abs(y - previousY) > 2 && line) {
          lines.push(line); line = '';
        }
        line += (line && !/\s$/.test(line) && !/^\s/.test(item.str) ? ' ' : '') + item.str;
        previousY = y;
        if (item.hasEOL) { lines.push(line); line = ''; previousY = undefined; }
      }
      if (line) lines.push(line);
      if (!lines.some(text => text.trim())) {
        throw new AppError('This PDF contains scanned pages without editable text. Use the original Word source to export an editable document.', 409);
      }
      body += lines.map(paragraph).join('');
      if (body.length > 16 * 1024 * 1024) throw new AppError('Word export contains too much text.', 413);
      const dimensions = { width: view.width, height: view.height };
      if (i < document.numPages) body += `<w:p><w:pPr>${pdfPageSection(dimensions, true)}</w:pPr></w:p>`;
      finalSection = pdfPageSection(dimensions);
      page.cleanup();
    }
    return packageDocument(body, undefined, finalSection).generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  } finally { await task.destroy(); }
}
