import JSZip from 'jszip';
import path from 'path';
import { normalizePageSetup } from '../../../shared/pageSetup';
import { readWordLayout, WordLayoutNode } from './wordLayout.service';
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
export async function wordFromHtml(html: string, pageSetup?: unknown, _reference = false): Promise<Buffer> {
  if (!html || html.length > 4 * 1024 * 1024 || html.includes('[MANUAL_DOCX_GENERATED_DOCUMENT]')) throw new AppError('An editable Word source is unavailable for this version.', 409);
  const root = await readWordLayout(html, pageSetup);
  const px = (value?: string) => Number.parseFloat(value || '') || 0;
  const twips = (value?: string) => Math.round(px(value) * 15);
  const colour = (value?: string) => {
    const rgb = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(value || '');
    return rgb ? rgb.slice(1).map(v => Number(v).toString(16).padStart(2, '0')).join('').toUpperCase() : '000000';
  };
  const run = (text: string, style: Record<string, string>) => {
    const font = (style.fontFamily || 'Times New Roman').split(',')[0].replace(/["']/g, '').trim();
    const size = Math.max(2, Math.round(px(style.fontSize || '16px') * 1.5));
    const decoration = style.textDecorationLine || '';
    const properties = `<w:rFonts w:ascii="${escape(font)}" w:hAnsi="${escape(font)}" w:eastAsia="${escape(font)}" w:cs="${escape(font)}"/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/>`
      + (Number(style.fontWeight) >= 600 || style.fontWeight === 'bold' ? '<w:b/>' : '')
      + (style.fontStyle === 'italic' ? '<w:i/>' : '')
      + (style.textTransform === 'uppercase' ? '<w:caps/>' : '')
      + (decoration.includes('underline') ? '<w:u w:val="single"/>' : '')
      + (decoration.includes('line-through') ? '<w:strike/>' : '')
      + `<w:color w:val="${colour(style.color)}"/>`
      + (style.backgroundColor && !['rgba(0, 0, 0, 0)', 'transparent'].includes(style.backgroundColor) ? `<w:shd w:fill="${colour(style.backgroundColor)}"/>` : '')
      + (['super','sub'].includes(style.verticalAlign) ? `<w:vertAlign w:val="${style.verticalAlign === 'super' ? 'superscript' : 'subscript'}"/>` : '')
      + (px(style.letterSpacing) ? `<w:spacing w:val="${twips(style.letterSpacing)}"/>` : '');
    return `<w:r><w:rPr>${properties}</w:rPr><w:t xml:space="preserve">${escape(text)}</w:t></w:r>`;
  };
  const runs = (node: WordLayoutNode, inherited: Record<string, string>): string => {
    if (node.tag === '#text') return run(/pre/.test(inherited.whiteSpace || '') ? node.text || '' : (node.text || '').replace(/[\t\r\n ]+/g, ' '), inherited);
    if (node.style.display === 'none') return '';
    if (node.tag === 'br') return '<w:r><w:br/></w:r>';
    const style = { ...node.style };
    // Text decoration propagates through inline descendants in CSS.
    if (inherited.textDecorationLine && inherited.textDecorationLine !== 'none') style.textDecorationLine += ' ' + inherited.textDecorationLine;
    return node.children.map(child => runs(child, style)).join('');
  };
  const paragraphXml = (node: WordLayoutNode, left = 0, right = 0, prefix = '') => {
    const style = node.style;
    const align = ({ justify: 'both', start: 'left', end: 'right' } as Record<string, string>)[style.textAlign] || style.textAlign;
    const indent = twips(style.textIndent);
    const line = style.lineHeight !== 'normal' && px(style.fontSize) ? Math.round(px(style.lineHeight) / px(style.fontSize) * 240) : 240;
    const properties = `<w:spacing w:before="${Math.max(0, twips(style.marginTop))}" w:after="${Math.max(0, twips(style.marginBottom))}" w:line="${line}" w:lineRule="auto"/>`
      + (['left','right','center','both'].includes(align) ? `<w:jc w:val="${align}"/>` : '')
      + `<w:ind w:left="${Math.round(left * 15) + twips(style.marginLeft)}" w:right="${Math.round(right * 15) + twips(style.marginRight)}"${indent < 0 ? ` w:hanging="${-indent}"` : ` w:firstLine="${indent}"`}/>`
      + (/avoid/.test(style.breakInside) ? '<w:keepLines/>' : '')
      + (/avoid/.test(style.breakAfter) || /^h[1-6]$/.test(node.tag) ? '<w:keepNext/>' : '')
      + (/page|always/.test(style.breakBefore) ? '<w:pageBreakBefore/>' : '');
    return `<w:p><w:pPr>${properties}</w:pPr>${prefix ? run(prefix, style) : ''}${node.children.map(child => runs(child, style)).join('')}</w:p>`
      + (/page|always/.test(style.breakAfter) ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' : '');
  };
  const blockTags = /^(p|h[1-6]|div|section|main|ul|ol|li|table)$/;
  const blocks = (node: WordLayoutNode, left = 0, right = 0): string => {
    if (node.style.display === 'none') return '';
    if (node.tag === '#text') return node.text?.trim() ? `<w:p>${run(node.text, root.style)}</w:p>` : '';
    if (/(?:^|\s)stamp-paper-space(?:\s|$)/.test(node.attributes.class || '') && node.height > 0) {
      // An empty HTML box still reserves physical space. A fixed-height Word
      // cell preserves that space and its outline without rasterizing the deed.
      const width = Math.round(node.width * 15);
      const height = Math.round(node.height * 15);
      const borderSize = Math.max(2, Math.round(px(node.style.borderTopWidth) * 6));
      const border = node.style.borderTopStyle === 'none' ? 'nil' : 'single';
      const borders = ['top', 'left', 'bottom', 'right'].map(edge => `<w:${edge} w:val="${border}" w:sz="${borderSize}" w:color="${colour(node.style.borderTopColor)}"/>`).join('');
      const before = twips(node.style.marginTop);
      const topGap = before > 0 ? `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="${before}" w:lineRule="exact"/></w:pPr></w:p>` : '';
      const content = node.children.map(child => runs(child, node.style)).join('');
      const box = `<w:tbl><w:tblPr><w:tblW w:w="${width}" w:type="dxa"/><w:tblInd w:w="${Math.round(left * 15) + twips(node.style.marginLeft)}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders>${borders}</w:tblBorders><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="${width}"/></w:tblGrid><w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="${height}" w:hRule="exact"/></w:trPr><w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr><w:p><w:pPr><w:spacing w:before="0" w:after="0"/><w:jc w:val="center"/></w:pPr>${content}</w:p></w:tc></w:tr></w:tbl>`;
      const bottomGap = `<w:p><w:pPr><w:spacing w:before="0" w:after="${Math.max(0, twips(node.style.marginBottom) - 1)}" w:line="1" w:lineRule="exact"/></w:pPr></w:p>`;
      return topGap + box + bottomGap;
    }
    const columns = node.children.filter(child => child.tag !== '#text' && child.style.display !== 'none');
    if (['grid', 'flex'].includes(node.style.display) && columns.length > 1 && columns.some(child => child.width < node.width * 0.95)) {
      const cells = columns.map(child => ({ ...child, tag: 'td', children: [child] }));
      return blocks({ ...node, tag: 'table', children: [{ ...node, tag: 'tr', children: cells }] }, left, right);
    }
    if (node.tag === 'table') {
      const rows: WordLayoutNode[] = [];
      const findRows = (n: WordLayoutNode) => { if (n.tag === 'tr') rows.push(n); else if (n === node || n.tag !== 'table') n.children.forEach(findRows); };
      findRows(node);
      const bordered = node.style.borderTopStyle !== 'none' || rows.some(row => row.children.some(cell => cell.style.borderTopStyle !== 'none'));
      return `<w:tbl><w:tblPr><w:tblW w:w="${Math.round(node.width * 15)}" w:type="dxa"/><w:tblInd w:w="${Math.round(left * 15) + twips(node.style.marginLeft)}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders>${['top','left','bottom','right','insideH','insideV'].map(edge => `<w:${edge} w:val="${bordered ? 'single' : 'nil'}" w:sz="4"/>`).join('')}</w:tblBorders></w:tblPr>${rows.map(row => `<w:tr>${row.children.filter(cell => ['td','th'].includes(cell.tag)).map(cell => {
        const span = Number(cell.attributes.colspan) || 1;
        const cellBody = cell.children.some(child => blockTags.test(child.tag)) ? cell.children.map(child => blocks(child)).join('') : paragraphXml(cell);
        return `<w:tc><w:tcPr><w:tcW w:w="${Math.round(cell.width * 15)}" w:type="dxa"/>${span > 1 ? `<w:gridSpan w:val="${span}"/>` : ''}<w:tcMar>${['top','right','bottom','left'].map(edge => `<w:${edge} w:w="${twips(cell.style['padding' + edge[0].toUpperCase() + edge.slice(1)])}" w:type="dxa"/>`).join('')}</w:tcMar></w:tcPr>${cellBody || '<w:p/>'}${cell.children.some(child => child.tag === 'table') ? '<w:p/>' : ''}</w:tc>`;
      }).join('')}</w:tr>`).join('')}</w:tbl>`;
    }
    if (/^(p|h[1-6]|li)$/.test(node.tag) || !node.children.some(child => blockTags.test(child.tag))) return paragraphXml(node, left, right);

    const isPage = /(?:^|\s)(?:page|[\w-]+-page)(?:\s|$)/.test(node.attributes.class || '');
    const childLeft = left + (isPage ? 0 : px(node.style.marginLeft) + px(node.style.paddingLeft));
    const childRight = right + (isPage ? 0 : px(node.style.marginRight) + px(node.style.paddingRight));
    let output = /page|always/.test(node.style.breakBefore) ? '<w:p><w:pPr><w:pageBreakBefore/></w:pPr></w:p>' : '';
    let inline: WordLayoutNode[] = [];
    const flush = () => { if (inline.some(child => child.tag !== '#text' || child.text?.trim())) output += paragraphXml({ ...node, children: inline }, childLeft, childRight); inline = []; };
    node.children.forEach(child => {
      if (!blockTags.test(child.tag)) { inline.push(child); return; }
      flush();
      if (child.tag === 'li') {
        const index = node.children.filter(n => n.tag === 'li').indexOf(child);
        const prefix = node.tag === 'ol' ? `${Number(child.attributes.value) || (Number(node.attributes.start) || 1) + index}. ` : '\u2022 ';
        output += paragraphXml(child, childLeft, childRight, prefix);
      } else output += blocks(child, childLeft, childRight);
    });
    flush();
    if (/page|always/.test(node.style.breakAfter)) output += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
    return output;
  };
  // The paper wrapper defines the editor's content margins, not an extra indent.
  const findPaper = (node: WordLayoutNode): WordLayoutNode | undefined =>
    /(?:^|\s)(?:page|[\w-]+-page)(?:\s|$)/.test(node.attributes.class || '') ? node : node.children.map(findPaper).find(Boolean);
  const paper = findPaper(root);
  const setup = normalizePageSetup(pageSetup);
  if (paper) {
    for (const edge of ['top','right','bottom','left'] as const) {
      const padding = px(paper.style['padding' + edge[0].toUpperCase() + edge.slice(1)]);
      if (padding > 0) setup.marginsPx[edge] = padding;
    }
  }
  const zip = packageDocument(blocks(root), setup);
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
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
