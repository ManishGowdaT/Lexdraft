import JSZip from 'jszip';
import { DOMParser } from '@xmldom/xmldom';
import { createCanvas } from '@napi-rs/canvas';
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
const pdfPageSection = (size: { width: number; height: number }, nextPage = false) => `<w:sectPr>${nextPage ? '<w:type w:val="nextPage"/>' : ''}<w:pgSz w:w="${Math.round(size.width * 20)}" w:h="${Math.round(size.height * 20)}"${size.width > size.height ? ' w:orient="landscape"' : ''}/><w:pgMar w:top="0" w:right="0" w:bottom="0" w:left="0" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr>`;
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

/**
 * Embed each rendered PDF page at its original page size. Rebuilding legal
 * layout as editable paragraphs lets Word reflow it; full-page images keep the
 * downloaded agreement visually identical to its PDF counterpart.
 */
export async function wordFromPdf(pdf: Buffer): Promise<Buffer> {
  if (pdf.length > 25 * 1024 * 1024) throw new AppError('This PDF is too large for a Word visual copy.', 413);
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const standardFontDataUrl = path.join(path.dirname(require.resolve('pdfjs-dist/package.json')), 'standard_fonts').replace(/\\/g, '/') + '/';
  const task = pdfjs.getDocument({ data: new Uint8Array(pdf), standardFontDataUrl });
  const document = await task.promise;
  try {
    if (document.numPages > 40) throw new AppError('Word visual copies support up to 40 pages.', 413);
    const images: Buffer[] = []; const dimensions: { width: number; height: number }[] = [];
    let totalImageBytes = 0;
    let body = '';
    for (let i = 1; i <= document.numPages; i++) {
      const page = await document.getPage(i); const view = page.getViewport({ scale: 2 });
      if (view.width * view.height > 12_000_000) throw new AppError('PDF page dimensions are too large.', 413);
      const canvas = createCanvas(Math.ceil(view.width), Math.ceil(view.height));
      await page.render({ canvasContext: canvas.getContext('2d') as any, viewport: view, canvas: canvas as any }).promise;
      const image = canvas.toBuffer('image/png');
      images.push(image);
      totalImageBytes += image.length;
      if (totalImageBytes > 40 * 1024 * 1024) throw new AppError('Word visual copy is too large.', 413);
      dimensions.push({ width: view.width / 2, height: view.height / 2 });
      const widthEmu = Math.round(dimensions[i - 1].width * 12700);
      const heightEmu = Math.round(dimensions[i - 1].height * 12700);
      const sectionBreak = i < document.numPages ? pdfPageSection(dimensions[i - 1], true) : '';
      body += `<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="0" w:after="0"/>${sectionBreak}</w:pPr><w:r><w:drawing><wp:inline><wp:extent cx="${widthEmu}" cy="${heightEmu}"/><wp:docPr id="${i}" name="PDF page ${i}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${i}" name="Page ${i}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId${i}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${widthEmu}" cy="${heightEmu}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
      page.cleanup();
    }
    const finalSection = pdfPageSection(dimensions[dimensions.length - 1]);
    const zip = packageDocument(body, undefined, finalSection);
    images.forEach((bytes, index) => zip.file(`word/media/page${index+1}.png`, bytes));
    zip.file('word/_rels/document.xml.rels', xml(`<Relationships xmlns="${packageRelation}">${images.map((_, index) => `<Relationship Id="rId${index+1}" Type="${R}/image" Target="media/page${index+1}.png"/>`).join('')}</Relationships>`));
    return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  } finally { await task.destroy(); }
}
