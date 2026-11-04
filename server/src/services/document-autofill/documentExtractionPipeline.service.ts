import JSZip from 'jszip';
import mammoth from 'mammoth';
import { ocrClient } from '../pdf-extraction/ocrClient.service';
import { ocrReadiness } from '../pdf-extraction/ocrReadiness.service';
import { AppError } from '../../middlewares/errorHandler';
import { positionedText } from './documentTextLayout';

export type ExtractedDocumentFormat = 'pdf' | 'docx' | 'image' | 'text';
export type ExtractedDocumentMethod = 'pdf-text' | 'pdf-ocr' | 'pdf-mixed' | 'docx-text' | 'image-ocr' | 'plain-text';
export interface ExtractedDocument {
  contractVersion: 1;
  format: ExtractedDocumentFormat;
  method: ExtractedDocumentMethod;
  text: string;
  pageCount?: number;
  blocks: Array<{ text: string; source: { kind: 'line'; line: number } }>;
  warnings: string[];
  supplementalText?: string;
}
const MAX_FILE_BYTES = 12 * 1024 * 1024;
const MAX_TEXT_CHARS = 160_000;
const MAX_PDF_PAGES = 20;
const MAX_ACTIVE_EXTRACTIONS = 2;
const MAX_RENDERED_IMAGE_PIXELS = 16_000_000;
const MAX_RENDERED_IMAGE_EDGE = 5_000;
const MAX_TOTAL_OCR_MS = 120_000;
const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export type IntakeFieldPath = (string | number)[];
export interface IntakeExtractionSuggestion { path: IntakeFieldPath; fieldId: string; label: string; value: string | number | boolean; sourceExcerpt: string; confidence: number }

function fail(message: string, status = 422): never { throw new AppError(message, status); }
function verifySignature(buffer: Buffer, ext: string): boolean {
  if (ext === '.pdf') return buffer.subarray(0, 5).toString() === '%PDF-';
  if (ext === '.docx') return buffer.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]));
  if (ext === '.png') return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (ext === '.jpg' || ext === '.jpeg') return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (ext === '.webp') return buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP';
  return ext === '.txt';
}
function capText(text: string): string { return text.split(String.fromCharCode(0)).join('').slice(0, MAX_TEXT_CHARS); }
async function extractPdf(buffer: Buffer): Promise<{ text: string; pageCount: number; ocrUsed: boolean; nativeTextLength: number; warnings: string[]; supplementalText: string }> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer), useSystemFonts: true, isEvalSupported: false, stopAtErrors: true, maxImageSize: MAX_RENDERED_IMAGE_PIXELS } as any);
  let text = '';
  const pageTexts: string[] = [];
  const warnings: string[] = [];
  const supplementalPages: string[] = [];
  let nativeTextLength = 0;
  let ocrReady: boolean | undefined;
  let ocrUsed = false;
  let pages = 0;
  try {
    const doc: any = await loadingTask.promise;
    pages = doc.numPages;
    if (!pages || pages > MAX_PDF_PAGES) fail(`PDFs must contain ${MAX_PDF_PAGES} pages or fewer.`);
    const startedAt = Date.now();
    for (let pageNumber = 1; pageNumber <= pages; pageNumber += 1) {
      const page = await doc.getPage(pageNumber);
      const content = await page.getTextContent();
      const runs = (content.items as Array<{ str?: unknown; transform?: number[]; width?: number; height?: number; hasEOL?: boolean }>)
        .filter(item => typeof item.str === 'string' && item.transform?.length === 6)
        .map(item => ({ text: String(item.str).slice(0, 5_000), x: item.transform![4], y: item.transform![5],
          width: item.width ?? 0, height: item.height ?? Math.abs(item.transform![3]), breakAfter: item.hasEOL }));
      const nativeText = capText(positionedText(runs));
      nativeTextLength += nativeText.trim().length;
      const damagedCharacters = [...nativeText].filter(character => {
        const code = character.charCodeAt(0);
        return code < 32 && ![9, 10, 13].includes(code) || code === 0xFFFD;
      }).length;
      const needsOcr = nativeText.trim().length < 40 || damagedCharacters > Math.max(2, nativeText.length * 0.005);
      let pageText = nativeText;
      if (needsOcr) {
        ocrReady ??= await ocrReadiness.waitUntilReady();
        if (!ocrReady) {
          if (!nativeText.trim()) fail('The document-reading service is unavailable. Ask your administrator to check the OCR service, or enter the details manually.', 503);
          warnings.push('The OCR service is unavailable. Suggestions use the readable PDF text only; verify them carefully.');
        } else {
        if (Date.now() - startedAt >= MAX_TOTAL_OCR_MS) fail('This scan took too long to process safely. Upload fewer pages or enter the details manually.', 422);
        const { createCanvas } = await import('@napi-rs/canvas');
        const viewport = page.getViewport({ scale: 2 });
        const width = Math.ceil(viewport.width); const height = Math.ceil(viewport.height);
        if (!width || !height || width > MAX_RENDERED_IMAGE_EDGE || height > MAX_RENDERED_IMAGE_EDGE || width * height > MAX_RENDERED_IMAGE_PIXELS) {
          fail('A scanned PDF page exceeds the safe image-rendering limit. Upload a lower-resolution copy or enter the details manually.', 422);
        }
        const canvas = createCanvas(width, height);
        try {
          await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
          const remainingMs = MAX_TOTAL_OCR_MS - (Date.now() - startedAt);
          if (remainingMs <= 0) fail('This scan took too long to process safely. Upload fewer pages or enter the details manually.');
          const result = await ocrClient.performOCR(pageNumber, canvas.toBuffer('image/png'), 2, Math.min(45_000, remainingMs));
          if (result.manualMappingRequired || !result.candidates.length) {
            if (!nativeText.trim()) fail('The OCR service could not read this scanned PDF page. Try a clearer copy or ask your administrator to check the document-reading service.');
            warnings.push('Some PDF characters could not be recovered by OCR. Suggestions use the readable PDF text; verify them carefully.');
          } else {
            const ocrText = positionedText(result.candidates.map(candidate => ({ text: candidate.text, ...candidate.bbox })));
            if (nativeText.trim().length >= 40) supplementalPages.push(ocrText);
            else pageText = ocrText;
            ocrUsed = true;
          }
        } finally { canvas.width = 0; canvas.height = 0; page.cleanup?.(); }
        }
      }
      pageTexts.push(pageText);
      text = capText(pageTexts.join('\n\n'));
      if (text.length >= MAX_TEXT_CHARS) break;
    }
  } finally {
    await loadingTask.destroy();
  }
  return { text: capText(text), pageCount: pages, ocrUsed, nativeTextLength, warnings: [...new Set(warnings)], supplementalText: capText(supplementalPages.join('\n')) };
}
async function extractImage(buffer: Buffer): Promise<string> {
  const { width, height } = rasterDimensions(buffer);
  if (!width || !height || width > 5000 || height > 5000 || width * height > 16_000_000) fail('Image dimensions exceed the supported limit.');
  if (!await ocrReadiness.waitUntilReady()) fail('The document-reading service is unavailable. Ask your administrator to check the OCR service, or enter the details manually.', 503);
  const { loadImage, createCanvas } = await import('@napi-rs/canvas');
  const image = await loadImage(buffer);
  const canvas = createCanvas(image.width, image.height);
  try {
    canvas.getContext('2d').drawImage(image, 0, 0);
    const result = await ocrClient.performOCR(1, canvas.toBuffer('image/png'), 1, 45_000);
    if (result.manualMappingRequired || !result.candidates.length) fail('Text could not be read reliably from this image. Try a clearer image or enter the details manually.');
    return capText(positionedText(result.candidates.map(candidate => ({ text: candidate.text, ...candidate.bbox }))));
  } finally { canvas.width = 0; canvas.height = 0; }
}
function rasterDimensions(buffer: Buffer): { width: number; height: number } {
  if (buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
  if (buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP') {
    if (buffer.subarray(12, 16).toString() === 'VP8X' && buffer.length >= 30) return { width: 1 + buffer.readUIntLE(24, 3), height: 1 + buffer.readUIntLE(27, 3) };
    if (buffer.subarray(12, 16).toString() === 'VP8L' && buffer.length >= 25 && buffer[20] === 0x2f) {
      const b1 = buffer[21]; const b2 = buffer[22]; const b3 = buffer[23]; const b4 = buffer[24];
      return { width: 1 + ((b2 & 0x3f) << 8) + b1, height: 1 + ((b4 & 0x0f) << 10) + (b3 << 2) + ((b2 & 0xc0) >> 6) };
    }
    if (buffer.subarray(12, 16).toString() === 'VP8 ' && buffer.length >= 30 && buffer[23] === 0x9d && buffer[24] === 0x01 && buffer[25] === 0x2a) {
      return { width: buffer.readUInt16LE(26) & 0x3fff, height: buffer.readUInt16LE(28) & 0x3fff };
    }
    fail('This WEBP encoding is not supported. Save it as PNG or JPG and retry.');
  }
  let offset = 2;
  while (offset + 9 < buffer.length) {
    if (buffer[offset] !== 0xff) { offset += 1; continue; }
    const marker = buffer[offset + 1]; const length = buffer.readUInt16BE(offset + 2);
    if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) return { height: buffer.readUInt16BE(offset + 5), width: buffer.readUInt16BE(offset + 7) };
    if (!length || offset + 2 + length > buffer.length) break;
    offset += 2 + length;
  }
  fail('Image dimensions could not be verified. Save it as PNG or JPG and retry.');
}
async function extractDocx(buffer: Buffer): Promise<string> {
  validateDocxArchive(buffer);
  const zip = await JSZip.loadAsync(buffer, { checkCRC32: false });
  if (!zip.file('word/document.xml')) fail('The uploaded file is not a supported Word document.');
  const result = await mammoth.extractRawText({ buffer });
  return capText(result.value || '');
}

/** Validate the untrusted ZIP central directory before either DOCX parser opens the archive. */
function validateDocxArchive(buffer: Buffer): void {
  const signature = 0x06054b50;
  const searchStart = Math.max(0, buffer.length - 65_557);
  let eocd = -1;
  for (let offset = buffer.length - 22; offset >= searchStart; offset -= 1) {
    if (buffer.readUInt32LE(offset) === signature) { eocd = offset; break; }
  }
  if (eocd < 0 || buffer.length < 22) fail('This Word document has an invalid archive structure.');
  const disk = buffer.readUInt16LE(eocd + 4); const centralDisk = buffer.readUInt16LE(eocd + 6);
  const diskEntries = buffer.readUInt16LE(eocd + 8); const entryCount = buffer.readUInt16LE(eocd + 10);
  const centralSize = buffer.readUInt32LE(eocd + 12); const centralOffset = buffer.readUInt32LE(eocd + 16);
  const commentLength = buffer.readUInt16LE(eocd + 20);
  if (disk !== 0 || centralDisk !== 0 || diskEntries !== entryCount || entryCount < 1 || entryCount > 2_000
    || centralSize > 4 * 1024 * 1024 || centralOffset + centralSize > eocd || eocd + 22 + commentLength > buffer.length) {
    fail('This Word document exceeds the safe archive limits.');
  }
  let cursor = centralOffset; let totalUncompressed = 0; let hasDocument = false;
  const paths = new Set<string>();
  for (let index = 0; index < entryCount; index += 1) {
    if (cursor + 46 > centralOffset + centralSize || buffer.readUInt32LE(cursor) !== 0x02014b50) fail('This Word document has an invalid archive entry.');
    const flags = buffer.readUInt16LE(cursor + 8); const method = buffer.readUInt16LE(cursor + 10);
    const compressedSize = buffer.readUInt32LE(cursor + 20); const uncompressedSize = buffer.readUInt32LE(cursor + 24);
    const nameLength = buffer.readUInt16LE(cursor + 28); const extraLength = buffer.readUInt16LE(cursor + 30); const entryCommentLength = buffer.readUInt16LE(cursor + 32);
    const externalAttributes = buffer.readUInt32LE(cursor + 38);
    const entryEnd = cursor + 46 + nameLength + extraLength + entryCommentLength;
    if (!nameLength || entryEnd > centralOffset + centralSize || flags & 0x0001 || flags & 0x0040 || ![0, 8].includes(method)
      || uncompressedSize > 15 * 1024 * 1024 || compressedSize > MAX_FILE_BYTES) fail('This Word document contains an unsupported or unsafe archive entry.');
    const path = buffer.subarray(cursor + 46, cursor + 46 + nameLength).toString('utf8').replace(/\\/g, '/');
    if (path.startsWith('/') || /^[A-Za-z]:/.test(path) || path.split('/').some(part => part === '..') || paths.has(path)) fail('This Word document contains an unsafe archive path.');
    const unixMode = externalAttributes >>> 16;
    if ((unixMode & 0o170000) === 0o120000) fail('This Word document contains an unsupported symbolic link.');
    if (uncompressedSize > 0 && (compressedSize === 0 || uncompressedSize / compressedSize > 250)) fail('This Word document exceeds the safe compression ratio.');
    totalUncompressed += uncompressedSize;
    if (totalUncompressed > 30 * 1024 * 1024) fail('This Word document exceeds the safe decompressed-size limit.');
    if (path === 'word/document.xml') { hasDocument = true; if (uncompressedSize > 10 * 1024 * 1024) fail('The Word document content exceeds the safe processing limit.'); }
    paths.add(path); cursor = entryEnd;
  }
  if (!hasDocument) fail('The uploaded file is not a supported Word document.');
}

/** Bounded, memory-only document normalization shared by agreement autofill workflows. */
let activeExtractions = 0;
export async function extractDocumentSource(input: { buffer: Buffer; filename: string; mimeType: string }): Promise<ExtractedDocument> {
  if (activeExtractions >= MAX_ACTIVE_EXTRACTIONS) fail('Document processing is busy. Try again shortly or enter the details manually.', 503);
  activeExtractions += 1;
  try { return await extractDocumentSourceWithCapacity(input); }
  finally { activeExtractions -= 1; }
}

async function extractDocumentSourceWithCapacity(input: { buffer: Buffer; filename: string; mimeType: string }): Promise<ExtractedDocument> {
  const extension = input.filename.slice(input.filename.lastIndexOf('.')).toLowerCase();
  if (!input.buffer?.length) fail('Choose a non-empty document.');
  if (input.buffer.length > MAX_FILE_BYTES) fail('Choose a file no larger than 12 MB.', 413);
  const expected: Record<string, string[]> = { '.pdf': ['application/pdf'], '.docx': [DOCX_MIME], '.png': ['image/png'], '.jpg': ['image/jpeg'], '.jpeg': ['image/jpeg'], '.webp': ['image/webp'], '.txt': ['text/plain'] };
  if (!expected[extension] || !expected[extension].includes(input.mimeType) || !verifySignature(input.buffer, extension)) fail('Unsupported or invalid file. Use PDF, DOCX, PNG, JPG, WEBP, or TXT.');
  try {
    let text = '';
    let format: ExtractedDocumentFormat;
    let method: ExtractedDocumentMethod;
    let pageCount: number | undefined;
    let warnings: string[] = [];
    let supplementalText = '';
    if (extension === '.pdf') {
      const result = await extractPdf(input.buffer);
      text = result.text; pageCount = result.pageCount; format = 'pdf';
      warnings = result.warnings;
      supplementalText = result.supplementalText;
      method = result.ocrUsed ? (result.nativeTextLength > 0 ? 'pdf-mixed' : 'pdf-ocr') : 'pdf-text';
    } else if (extension === '.docx') {
      text = await extractDocx(input.buffer); format = 'docx'; method = 'docx-text';
    } else if (['.png', '.jpg', '.jpeg', '.webp'].includes(extension)) {
      text = await extractImage(input.buffer); format = 'image'; method = 'image-ocr'; pageCount = 1;
    } else {
      text = capText(input.buffer.toString('utf8')); format = 'text'; method = 'plain-text'; pageCount = 1;
      const invalidControls = [...text].filter(char => char.charCodeAt(0) < 9 || char.charCodeAt(0) > 13 && char.charCodeAt(0) < 32).length;
      if (invalidControls / Math.max(1, text.length) > 0.02) fail('This text file contains unsupported binary content.');
    }
    if (!text.trim()) fail('No readable text was found. You can continue by entering the details manually.');
    const blocks = text.split(/[\r\n]+/).map(line => line.trim()).filter(Boolean).slice(0, 5000)
      .map((line, index) => ({ text: line.slice(0, 5000), source: { kind: 'line' as const, line: index + 1 } }));
    return { contractVersion: 1, format, method, text, ...(pageCount === undefined ? {} : { pageCount }), blocks, warnings,
      ...(supplementalText ? { supplementalText } : {}) };
  } catch (error) {
    if (error instanceof AppError) throw error;
    fail('We could not safely read this document. Try a clearer or supported file, or enter the details manually.');
  }
}
