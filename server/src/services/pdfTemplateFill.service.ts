import fs from 'fs';
import { PDFDocument, PDFFont, StandardFonts, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { AppError } from '../middlewares/errorHandler';
import { formatPdfDate, isNormalizedIsoDate } from '../../../shared/legalDate';
import { sourceLineHeight } from '../../../shared/pdfPlacement';

export type FillOccurrence = {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  sourceText: string;
  riskType: string | null;
  requiresManualReview: boolean;
  reviewedByPartner: boolean;
  safeReplacementConfirmed: boolean;
  hasNonWhiteBackground?: boolean;
  isComplexBackground?: boolean;
  fillColor?: string | null;
  fontName?: string | null;
  fontFamily?: string | null;
  fontWeight?: number | null;
  fontStyle?: string | null;
  fontSize?: number | null;
  baselineY?: number | null;
  lineHeight?: number | null;
  lineMetrics?: unknown;
};

export type FillVariable = {
  key: string;
  label: string;
  type: string;
  required: boolean;
  defaultValue: string | null;
  occurrences: FillOccurrence[];
};

function validateValue(variable: FillVariable, raw: unknown): string {
  const value = raw === undefined || raw === null ? '' : String(raw);
  if (!value.trim() && variable.defaultValue?.trim()) return variable.defaultValue;
  if (variable.required && !value.trim()) throw new AppError(`Required field is missing: ${variable.label}.`, 400);
  if (variable.type === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    throw new AppError(`Invalid email value for ${variable.label}.`, 400);
  }
  if ((variable.type === 'number' || variable.type === 'currency') && value && !/^-?[\d,]+(?:\.\d+)?$/.test(value.trim())) {
    throw new AppError(`Invalid numeric value for ${variable.label}.`, 400);
  }
  if (variable.type.toLowerCase() === 'date' && value && !isNormalizedIsoDate(value)) {
    throw new AppError(`Invalid date value for ${variable.label}.`, 400);
  }
  return value;
}

function assertSafeOccurrence(occurrence: FillOccurrence, pageWidth: number, pageHeight: number): void {
  const values = [occurrence.x, occurrence.y, occurrence.width, occurrence.height];
  if (!values.every(Number.isFinite) || occurrence.x < 0 || occurrence.y < 0 || occurrence.width <= 0 || occurrence.height <= 0 ||
      occurrence.x + occurrence.width > pageWidth + 0.5 || occurrence.y + occurrence.height > pageHeight + 0.5) {
    throw new AppError('PDF generation blocked: occurrence coordinates are outside the master PDF page.', 422);
  }
  if (!occurrence.sourceText.trim() || !occurrence.reviewedByPartner || occurrence.requiresManualReview ||
      ((occurrence.riskType || occurrence.hasNonWhiteBackground || occurrence.isComplexBackground) && !occurrence.safeReplacementConfirmed)) {
    throw new AppError('PDF generation blocked: an occurrence is not safely partner-confirmed.', 422);
  }
}

function wrapLines(value: string, font: PDFFont, size: number, width: number): string[] {
  return value.split(/\r?\n/).flatMap((line) => {
    const words = line.split(/\s+/).filter(Boolean);
    if (!words.length) return [''];
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      const next = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) <= width || !current) current = next;
      else { lines.push(current); current = word; }
    }
    if (current) lines.push(current);
    return lines;
  });
}

type SourceMetric = Record<string, any>;

type CanonicalLineLayout = {
  metrics: SourceMetric[];
  groupSizes: number[];
};

function canonicalLineLayout(occurrence: FillOccurrence): CanonicalLineLayout {
  const sourceMetrics = Array.isArray(occurrence.lineMetrics)
    ? occurrence.lineMetrics.filter((metric): metric is SourceMetric => Boolean(metric && typeof metric === 'object'))
    : [];
  if (!sourceMetrics.length) return { metrics: [], groupSizes: [] };

  const ordered = sourceMetrics
    .map((metric, index) => ({ metric, index }))
    .sort((a, b) => {
      const aBaseline = Number.isFinite(a.metric.baselineY) ? a.metric.baselineY : a.metric.y;
      const bBaseline = Number.isFinite(b.metric.baselineY) ? b.metric.baselineY : b.metric.y;
      return aBaseline - bBaseline || (a.metric.x || 0) - (b.metric.x || 0) || a.index - b.index;
    });
  const groups: Array<{ metrics: SourceMetric[]; baseline: number }> = [];
  for (const item of ordered) {
    const baseline = Number.isFinite(item.metric.baselineY) ? item.metric.baselineY : item.metric.y;
    const current = groups[groups.length - 1];
    if (!current || Math.abs(baseline - current.baseline) > 1.5) groups.push({ metrics: [item.metric], baseline });
    else current.metrics.push(item.metric);
  }
  return {
    metrics: groups.map((group) => {
      const preferred = group.metrics.find((metric) => Number(metric.fontWeight) >= 700) || group.metrics[0];
      return { ...preferred, baselineY: group.baseline };
    }),
    groupSizes: groups.map((group) => group.metrics.length),
  };
}

function valueLinesForOccurrence(value: string, layout: CanonicalLineLayout): string[] {
  const lines = value.split(/\r?\n/);
  const rawMetricCount = layout.groupSizes.reduce((sum, count) => sum + count, 0);
  if (rawMetricCount === lines.length && layout.groupSizes.some((count) => count > 1)) {
    const merged: string[] = [];
    let cursor = 0;
    for (const groupSize of layout.groupSizes) {
      merged.push(lines.slice(cursor, cursor + groupSize).join(' ').trim());
      cursor += groupSize;
    }
    return merged;
  }
  return lines;
}

function fitText(
  value: string,
  font: PDFFont,
  boxWidth: number,
  boxHeight: number,
  preferredSize?: number | null,
  multiline = false,
  preservedLines = value.split(/\r?\n/),
): { size: number; lines: string[] } {
  const singleLineSource = !multiline;
  const preferredStart = singleLineSource
    ? preferredSize || 12
    : Math.min(preferredSize || 12, Math.max(5.5, boxHeight * 0.78));
  for (let size = preferredStart; size >= 5.5; size -= 0.5) {
    const lines = singleLineSource ? wrapLines(value, font, size, boxWidth) : preservedLines;
    const verticalLimit = singleLineSource ? Math.max(boxHeight, size * 1.15) : boxHeight;
    if (lines.length * size * 1.15 <= verticalLimit + 0.01 && lines.every((line) => font.widthOfTextAtSize(line, size) <= boxWidth + 0.01)) {
      return { size, lines };
    }
  }
  throw new AppError('PDF generation blocked: value does not fit the mapped occurrence.', 422);
}

function standardFontFor(fontName?: string | null, fontFamily?: string | null, fontWeight?: number | null, fontStyle?: string | null): StandardFonts {
  const name = `${String(fontFamily || '')} ${String(fontName || '')}`.toLowerCase();
  const bold = fontWeight === 700 || /bold|black|heavy|semibold/.test(name);
  const italic = /italic|oblique/.test(String(fontStyle || '').toLowerCase()) || /italic|oblique/.test(name);
  if (name.includes('courier')) return name.includes('bold') ? StandardFonts.CourierBold : StandardFonts.Courier;
  if (name.includes('times') || name.includes('bookman') || name.includes('serif')) {
    if (bold && italic) return StandardFonts.TimesRomanBoldItalic;
    if (bold) return StandardFonts.TimesRomanBold;
    if (italic) return StandardFonts.TimesRomanItalic;
    return StandardFonts.TimesRoman;
  }
  if (bold && italic) return StandardFonts.HelveticaBoldOblique;
  if (bold) return StandardFonts.HelveticaBold;
  if (italic) return StandardFonts.HelveticaOblique;
  return StandardFonts.Helvetica;
}

function sourceFontFile(fontFamily?: string | null, fontWeight?: number | null, fontStyle?: string | null): string | undefined {
  const name = String(fontFamily || '').toLowerCase();
  const bold = fontWeight === 700;
  const italic = /italic|oblique/i.test(String(fontStyle || ''));
  const suffix = bold && italic ? 'BI' : bold ? 'B' : italic ? 'I' : '';
  const base = name.includes('bookman') ? `BOOKOS${suffix}.TTF`
    : name.includes('times') ? `times${suffix.toLowerCase()}.ttf`
      : name.includes('arial') || name.includes('helvetica') ? `arial${suffix.toLowerCase()}.ttf`
        : name.includes('courier') ? `cour${suffix.toLowerCase()}.ttf`
          : undefined;
  if (!base) return undefined;
  const candidate = `C:\\Windows\\Fonts\\${base}`;
  return fs.existsSync(candidate) ? candidate : undefined;
}

function pdfColor(value?: string | null) {
  const match = /^#?([0-9a-f]{6})$/i.exec(String(value || ''));
  if (!match) return rgb(0, 0, 0);
  const hex = match[1];
  return rgb(parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255);
}

type CleanupRegion = { x: number; y: number; width: number; height: number };

const RED_RENDER_SCALE = 4;
// Search slightly beyond the persisted text bbox for descenders and raster
// cells clipped by PDF.js rounding; masks themselves remain glyph-tight.
const RED_SCAN_PAD = 3;

async function renderPageForRedCleanup(pdfDocument: any, pageNumber: number): Promise<{ canvas: any; scale: number }> {
  const page = await pdfDocument.getPage(pageNumber);
  const viewport = page.getViewport({ scale: RED_RENDER_SCALE });
  const canvasRuntime = await import('@napi-rs/canvas');
  const canvas = canvasRuntime.createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
  return { canvas, scale: RED_RENDER_SCALE };
}

function redCleanupRegions(
  rendered: { canvas: any; scale: number },
  occurrence: FillOccurrence,
  pageWidth: number,
  pageHeight: number,
): CleanupRegion[] {
  const { canvas, scale } = rendered;
  const x = Math.max(0, occurrence.x - RED_SCAN_PAD);
  const y = Math.max(0, occurrence.y - RED_SCAN_PAD);
  const right = Math.min(pageWidth, occurrence.x + occurrence.width + RED_SCAN_PAD);
  const bottom = Math.min(pageHeight, occurrence.y + occurrence.height + RED_SCAN_PAD);
  const left = Math.max(0, Math.floor(x * scale));
  const top = Math.max(0, Math.floor(y * scale));
  const width = Math.min(Math.ceil((right - x) * scale), canvas.width - left);
  const height = Math.min(Math.ceil((bottom - y) * scale), canvas.height - top);
  if (width <= 0 || height <= 0) return [];
  const pixels = canvas.getContext('2d').getImageData(left, top, width, height).data;
  const columns = Array.from({ length: width }, () => ({ minY: height, maxY: -1, count: 0 }));
  for (let index = 0; index < pixels.length; index += 4) {
    const pixel = index / 4;
    const column = columns[pixel % width];
    const row = Math.floor(pixel / width);
    const red = pixels[index];
    const green = pixels[index + 1];
    const blue = pixels[index + 2];
    const alpha = pixels[index + 3];
    // Include every chromatic red edge pixel while excluding grayscale ink.
    // The occurrence geometry is already red-field scoped, so strict channel
    // ordering is safer than dropping faint anti-aliased coverage.
    if (alpha <= 8 || red <= green || red <= blue) continue;
    column.minY = Math.min(column.minY, row);
    column.maxY = Math.max(column.maxY, row);
    column.count += 1;
  }
  const regions: CleanupRegion[] = [];
  let start = -1;
  let end = -1;
  const flush = () => {
    if (start < 0 || end < start) return;
    const active = columns.slice(start, end + 1).filter((column) => column.count > 0);
    if (!active.length) return;
    const minY = Math.min(...active.map((column) => column.minY));
    const maxY = Math.max(...active.map((column) => column.maxY));
    regions.push({ x: (left + start) / scale, y: (top + minY) / scale, width: (end - start + 1) / scale, height: (maxY - minY + 1) / scale });
  };
  for (let columnIndex = 0; columnIndex < columns.length; columnIndex += 1) {
    const active = columns[columnIndex].count > 0;
    if (active && start < 0) start = columnIndex;
    if (active) end = columnIndex;
    if (!active && start >= 0 && columnIndex - end > 2) {
      flush();
      start = -1;
      end = -1;
    }
  }
  flush();
  return regions;
}

function fallbackCleanupRegions(occurrence: FillOccurrence, layout: CanonicalLineLayout): CleanupRegion[] {
  const metrics = layout.metrics.filter((metric) =>
    Number.isFinite(metric.x) && Number.isFinite(metric.y) && Number(metric.width) > 0 && Number(metric.height) > 0,
  );
  if (metrics.length) return metrics.map((metric) => ({ x: metric.x, y: metric.y, width: metric.width, height: metric.height }));
  return [{ x: occurrence.x, y: occurrence.y, width: occurrence.width, height: occurrence.height }];
}

function drawCleanupRegion(page: any, region: CleanupRegion, pageHeight: number): void {
  page.drawRectangle({
    x: region.x,
    y: pageHeight - region.y - region.height,
    width: region.width,
    height: region.height,
    color: rgb(1, 1, 1),
    opacity: 1,
    borderWidth: 0,
  });
}

/**
 * Fills only partner-confirmed occurrence regions on immutable master bytes.
 * Extraction coordinates are top-left; pdf-lib coordinates are bottom-left.
 */
export async function fillMasterPdf(masterPdf: Buffer, variables: FillVariable[], values: Record<string, unknown>): Promise<Buffer> {
  const document = await PDFDocument.load(masterPdf, { updateMetadata: false });
  document.registerFontkit(fontkit as any);
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const sourcePdfJsDocument = await pdfjs.getDocument({ data: new Uint8Array(masterPdf), useSystemFonts: true }).promise;
  const renderedPages = new Map<number, Promise<{ canvas: any; scale: number }>>();
  const getRenderedPage = (pageNumber: number) => {
    let rendered = renderedPages.get(pageNumber);
    if (!rendered) {
      rendered = renderPageForRedCleanup(sourcePdfJsDocument, pageNumber);
      renderedPages.set(pageNumber, rendered);
    }
    return rendered;
  };
  const fonts = new Map<string, PDFFont>();
  const getFont = async (occurrence: FillOccurrence) => {
    const sourceFile = sourceFontFile(occurrence.fontFamily, occurrence.fontWeight, occurrence.fontStyle);
    if (sourceFile) {
      const key = `file:${sourceFile}`;
      const cached = fonts.get(key);
      if (cached) return cached;
      const embedded = await document.embedFont(fs.readFileSync(sourceFile), { subset: true });
      fonts.set(key, embedded);
      return embedded;
    }
    const standardFont = standardFontFor(occurrence.fontName, occurrence.fontFamily, occurrence.fontWeight, occurrence.fontStyle);
    const key = `standard:${standardFont}`;
    const cached = fonts.get(key);
    if (cached) return cached;
    const embedded = await document.embedFont(standardFont);
    fonts.set(key, embedded);
    return embedded;
  };
  const knownKeys = new Set(variables.map((variable) => variable.key));
  const unknownKeys = Object.keys(values).filter((key) => key !== '__content__' && !knownKeys.has(key));
  if (unknownKeys.length) throw new AppError(`Unknown PDF field(s): ${unknownKeys.join(', ')}.`, 400);

  for (const variable of variables) {
    const rawValue = validateValue(variable, values[variable.key]);
    if (!rawValue && !variable.required) continue;
    if (!variable.occurrences.length) throw new AppError(`PDF generation blocked: field ${variable.label} has no mapped occurrences.`, 422);
    for (const occurrence of variable.occurrences) {
      const valueForOccurrence = variable.type.toLowerCase() === 'date'
        ? formatPdfDate(rawValue, occurrence.sourceText)
        : rawValue;
      const page = document.getPage(occurrence.page - 1);
      if (!page) throw new AppError(`PDF generation blocked: page ${occurrence.page} does not exist.`, 422);
      const pageWidth = page.getWidth();
      const pageHeight = page.getHeight();
      assertSafeOccurrence(occurrence, pageWidth, pageHeight);
      const layout = canonicalLineLayout(occurrence);
      const preservedLines = valueLinesForOccurrence(valueForOccurrence, layout);
      const font = await getFont(occurrence);
      const multilineSource = layout.metrics.length > 1 || (!layout.metrics.length && /[\r\n]/.test(occurrence.sourceText));
      const { size, lines } = fitText(valueForOccurrence, font, occurrence.width, occurrence.height, occurrence.fontSize, multilineSource, preservedLines);
      const sourceSize = occurrence.fontSize && occurrence.fontSize > 0 ? occurrence.fontSize : size;
      const fitScale = Math.min(1, size / sourceSize);
      const rendered = await getRenderedPage(occurrence.page);
      const redRegions = redCleanupRegions(rendered, occurrence, pageWidth, pageHeight);
      const cleanupRegions = redRegions.length ? redRegions : fallbackCleanupRegions(occurrence, layout);
      for (const region of cleanupRegions) drawCleanupRegion(page, region, pageHeight);
      const bottomY = pageHeight - occurrence.y - occurrence.height;
      const lineHeight = occurrence.lineHeight || (layout.metrics.length > 1 ? sourceLineHeight(occurrence) : size * 1.15);
      const firstBaseline = occurrence.baselineY == null
        ? bottomY + occurrence.height - size
        : pageHeight - occurrence.baselineY;
      for (const [index, line] of lines.entries()) {
        const metric = (layout.metrics[index] || layout.metrics[layout.metrics.length - 1] || {}) as Record<string, any>;
        const lineOccurrence: FillOccurrence = { ...occurrence, ...metric };
        const lineFont = index === 0 && !layout.metrics.length ? font : await getFont(lineOccurrence);
        const lineSize = (typeof metric.fontSize === 'number' && metric.fontSize > 0 ? metric.fontSize : sourceSize) * fitScale;
        const baseline = typeof metric.baselineY === 'number' ? pageHeight - metric.baselineY : firstBaseline - index * lineHeight;
        page.drawText(line, { x: occurrence.x, y: baseline, size: lineSize, font: lineFont, color: pdfColor(metric.fillColor || occurrence.fillColor), maxWidth: occurrence.width });
      }
    }
  }
  return Buffer.from(await document.save({ useObjectStreams: false, addDefaultPage: false }));
}
