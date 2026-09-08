import fs from 'fs';
import { PDFDocument, PDFFont, StandardFonts, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { AppError } from '../middlewares/errorHandler';
import { formatPdfDate, isNormalizedIsoDate } from '../../../shared/legalDate';
import { afterFlowMetrics, isPdfPageContinuation, sourceLineHeight, splitValueLinesAcrossOccurrences, wrapTextLines } from '../../../shared/pdfPlacement';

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
  flowMetrics?: unknown;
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
  return wrapTextLines(value, width, (text) => font.widthOfTextAtSize(text, size));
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
  void boxHeight;
  const size = Math.max(5.5, preferredSize || 12);
  const lines = multiline ? preservedLines.flatMap((line) => wrapLines(line, font, size, boxWidth)) : wrapLines(value, font, size, boxWidth);
  if (!lines.every((line) => font.widthOfTextAtSize(line, size) <= boxWidth + 0.01)) {
    throw new AppError('PDF generation blocked: value does not fit the mapped occurrence.', 422);
  }
  return { size, lines };
}

function fitDateText(value: string, font: PDFFont, boxWidth: number, preferredSize?: number | null): { size: number; lines: string[] } {
  for (let size = Math.max(5.5, preferredSize || 12); size >= 5.5; size -= 0.5) {
    if (font.widthOfTextAtSize(value, size) <= boxWidth + 0.01) return { size, lines: [value] };
  }
  throw new AppError('PDF generation blocked: date cannot fit the mapped occurrence.', 422);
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

/**
 * Fills only partner-confirmed occurrence regions on immutable master bytes.
 * Extraction coordinates are top-left; pdf-lib coordinates are bottom-left.
 */
export async function fillMasterPdf(masterPdf: Buffer, variables: FillVariable[], values: Record<string, unknown>): Promise<Buffer> {
  const sourceDocument = await PDFDocument.load(masterPdf, { updateMetadata: false });
  const document = await PDFDocument.create();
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

  type Prepared = {
    variable: FillVariable;
    occurrence: FillOccurrence;
    pageWidth: number;
    pageHeight: number;
    layout: CanonicalLineLayout;
    font: PDFFont;
    lines: string[];
    size: number;
    lineHeight: number;
    sourceLineCount: number;
    extraHeight: number;
    dateField: boolean;
    shiftBefore: number;
  };
  const prepared: Prepared[] = [];
  const sourcePages = sourceDocument.getPages();

  for (const variable of variables) {
    const rawValue = validateValue(variable, values[variable.key]);
    if (!rawValue && !variable.required) continue;
    if (!variable.occurrences.length) throw new AppError(`PDF generation blocked: field ${variable.label} has no mapped occurrences.`, 422);
    type Segment = FillOccurrence & { pageHeight: number; font: PDFFont; original: FillOccurrence };
    const segments: Segment[] = [];
    for (const occurrence of variable.occurrences) {
      const page = sourcePages[occurrence.page - 1];
      if (!page) throw new AppError(`PDF generation blocked: page ${occurrence.page} does not exist.`, 422);
      segments.push({ ...occurrence, pageHeight: page.getHeight(), font: await getFont(occurrence), original: occurrence });
    }
    const dateVariable = variable.type.toLowerCase() === 'date';
    const orderedSegments = [...segments].sort((a, b) => a.page - b.page || a.y - b.y);
    const hasContinuation = orderedSegments.some((segment, index) => index > 0 && isPdfPageContinuation(orderedSegments[index - 1], segment));
    const allocatedLines = dateVariable ? new Map<Segment, string[]>() : splitValueLinesAcrossOccurrences(rawValue, segments, (segment, remaining) => wrapLines(remaining, segment.font, segment.fontSize || 12, segment.width));
    for (const occurrence of variable.occurrences) {
      const valueForOccurrence = variable.type.toLowerCase() === 'date'
        ? formatPdfDate(rawValue, occurrence.sourceText)
        : rawValue;
      const page = sourcePages[occurrence.page - 1];
      if (!page) throw new AppError(`PDF generation blocked: page ${occurrence.page} does not exist.`, 422);
      const pageWidth = page.getWidth();
      const pageHeight = page.getHeight();
      assertSafeOccurrence(occurrence, pageWidth, pageHeight);
      const layout = canonicalLineLayout(occurrence);
      const dateField = variable.type.toLowerCase() === 'date';
      const segment = segments.find((item) => item.original === occurrence);
      const preservedLines = dateField ? [valueForOccurrence] : (allocatedLines.get(segment!) || valueLinesForOccurrence(valueForOccurrence, layout));
      const font = segment!.font;
      const multilineSource = !dateField && (hasContinuation || layout.metrics.length > 1 || (!layout.metrics.length && /[\r\n]/.test(occurrence.sourceText)));
      const { size, lines } = dateField
        ? fitDateText(valueForOccurrence, font, occurrence.width, occurrence.fontSize)
        : fitText(valueForOccurrence, font, occurrence.width, occurrence.height, occurrence.fontSize, multilineSource, preservedLines);
      const sourceSize = occurrence.fontSize && occurrence.fontSize > 0 ? occurrence.fontSize : size;
      const lineHeight = occurrence.lineHeight || (layout.metrics.length > 1 ? sourceLineHeight(occurrence) : sourceSize * 1.15);
      const sourceLineCount = Math.max(1, layout.metrics.length || preservedLines.length || 1);
      const extraHeight = dateField ? 0 : Math.max(0, lines.length - sourceLineCount) * lineHeight;
      prepared.push({ variable, occurrence, pageWidth, pageHeight, layout, font, lines, size, lineHeight, sourceLineCount, extraHeight, dateField, shiftBefore: 0 });
    }
  }

  // Reflow is calculated in source top-origin coordinates. Every later band
  // moves as one unit, exactly like a word processor paragraph flow.
  const pageOffsets: number[] = [];
  const pageCounts: number[] = [];
  const pageContentBottoms: number[] = [];
  const hasReflow = prepared.some((item) => item.extraHeight > 0);
  for (let pageIndex = 0; pageIndex < sourcePages.length; pageIndex += 1) {
    const pageNumber = pageIndex + 1;
    const pageHeight = sourcePages[pageIndex].getHeight();
    let contentBottom = pageHeight;
    if (hasReflow) {
      const rendered = await getRenderedPage(pageNumber);
      const pixels = rendered.canvas.getContext('2d').getImageData(0, 0, rendered.canvas.width, rendered.canvas.height).data;
      contentBottom = 0;
      for (let row = rendered.canvas.height - 1; row >= 0 && contentBottom === 0; row -= 1) {
        for (let column = 0; column < rendered.canvas.width; column += 1) {
          const pixel = (row * rendered.canvas.width + column) * 4;
          if (pixels[pixel + 3] > 8 && (pixels[pixel] < 250 || pixels[pixel + 1] < 250 || pixels[pixel + 2] < 250)) {
            contentBottom = (row + 1) / rendered.scale;
            break;
          }
        }
      }
    }
    const occurrenceBottom = prepared.filter((item) => item.occurrence.page === pageNumber)
      .reduce((max, item) => Math.max(max, item.occurrence.y + item.occurrence.height), 0);
    pageContentBottoms[pageIndex] = Math.min(pageHeight, Math.max(contentBottom, occurrenceBottom));
  }
  for (let pageIndex = 0; pageIndex < sourcePages.length; pageIndex += 1) {
    const pageNumber = pageIndex + 1;
    const pageHeight = sourcePages[pageIndex].getHeight();
    const extra = prepared.filter((item) => item.occurrence.page === pageNumber).reduce((sum, item) => sum + item.extraHeight, 0);
    pageOffsets[pageIndex] = pageCounts.reduce((sum, count) => sum + count, 0);
    pageCounts[pageIndex] = Math.max(1, Math.ceil((pageContentBottoms[pageIndex] + extra) / pageHeight));
  }

  const shiftAt = (pageNumber: number, sourceY: number): number => prepared
    .filter((item) => item.occurrence.page === pageNumber && item.occurrence.y + item.occurrence.height <= sourceY + 0.001)
    .reduce((sum, item) => sum + item.extraHeight, 0);
  for (const item of prepared) item.shiftBefore = shiftAt(item.occurrence.page, item.occurrence.y);

  const outputPages: any[] = [];
  for (let i = 0; i < pageCounts.reduce((sum, count) => sum + count, 0); i += 1) {
    const sourcePageIndex = pageCounts.findIndex((count, index) => i >= pageOffsets[index] && i < pageOffsets[index] + count);
    outputPages.push(document.addPage([sourcePages[sourcePageIndex].getWidth(), sourcePages[sourcePageIndex].getHeight()]));
  }

  const drawSourceBand = async (sourcePage: any, pageHeight: number, sourceTop: number, sourceBottom: number, shift: number, pageOffset: number) => {
    if (sourceBottom <= sourceTop) return;
    const virtualTop = sourceTop + shift;
    const virtualBottom = sourceBottom + shift;
    const firstChunk = Math.floor(virtualTop / pageHeight);
    const lastChunk = Math.floor(Math.max(virtualTop, virtualBottom - 0.001) / pageHeight);
    for (let chunk = firstChunk; chunk <= lastChunk; chunk += 1) {
      const chunkTop = chunk * pageHeight;
      const partVirtualTop = Math.max(virtualTop, chunkTop);
      const partVirtualBottom = Math.min(virtualBottom, chunkTop + pageHeight);
      const partTop = partVirtualTop - shift;
      const partBottom = partVirtualBottom - shift;
      if (partBottom <= partTop) continue;
      const embedded = await document.embedPage(sourcePage, { left: 0, right: sourcePage.getWidth(), bottom: pageHeight - partBottom, top: pageHeight - partTop });
      outputPages[pageOffset + chunk].drawPage(embedded, { x: 0, y: pageHeight - (partVirtualBottom - chunkTop), width: sourcePage.getWidth(), height: partBottom - partTop });
    }
  };

  for (let pageIndex = 0; pageIndex < sourcePages.length; pageIndex += 1) {
    const pageNumber = pageIndex + 1;
    const sourcePage = sourcePages[pageIndex];
    const pageHeight = sourcePage.getHeight();
    const compositionBottom = pageContentBottoms[pageIndex];
    const points = prepared.filter((item) => item.occurrence.page === pageNumber)
      .map((item) => item.occurrence.y + item.occurrence.height)
      .filter((value) => value > 0 && value < compositionBottom)
      .sort((a, b) => a - b);
    const boundaries = [...new Set([0, ...points, compositionBottom])];
    for (let i = 0; i < boundaries.length - 1; i += 1) {
      const top = boundaries[i];
      const bottom = boundaries[i + 1];
      await drawSourceBand(sourcePage, pageHeight, top, bottom, shiftAt(pageNumber, top), pageOffsets[pageIndex]);
    }
  }

  const outputPageFor = (pageNumber: number, virtualY: number): { page: any; localY: number } => {
    const sourceIndex = pageNumber - 1;
    const chunk = Math.max(0, Math.min(pageCounts[sourceIndex] - 1, Math.floor(virtualY / sourcePages[sourceIndex].getHeight())));
    const localY = virtualY - chunk * sourcePages[sourceIndex].getHeight();
    return { page: outputPages[pageOffsets[sourceIndex] + chunk], localY };
  };
  const drawMappedRegion = (pageNumber: number, region: CleanupRegion) => {
    const sourcePage = sourcePages[pageNumber - 1];
    const pageHeight = sourcePage.getHeight();
    const start = region.y;
    const end = region.y + region.height;
    const boundaries = prepared.filter((item) => item.occurrence.page === pageNumber).map((item) => item.occurrence.y + item.occurrence.height).filter((value) => value > start && value < end);
    const cuts = [start, ...boundaries.sort((a, b) => a - b), end];
    for (let index = 0; index < cuts.length - 1; index += 1) {
      const top = cuts[index];
      const bottom = cuts[index + 1];
      const shift = shiftAt(pageNumber, top);
      const mapped = outputPageFor(pageNumber, top + shift);
      const height = bottom - top;
      mapped.page.drawRectangle({ x: region.x, y: pageHeight - (mapped.localY + height), width: region.width, height, color: rgb(1, 1, 1), opacity: 1, borderWidth: 0 });
    }
  };

  for (const item of prepared) {
    const rendered = await getRenderedPage(item.occurrence.page);
    const flowMetrics = Array.isArray(item.occurrence.flowMetrics)
      ? item.occurrence.flowMetrics.filter((metric): metric is Record<string, any> => Boolean(metric && typeof metric === 'object'))
      : [];
    const sourceBaseline = item.occurrence.baselineY ?? item.occurrence.y + item.occurrence.height;
    const afterRuns = afterFlowMetrics(flowMetrics as any, item.occurrence, sourceBaseline);
    if (item.extraHeight > 0 && afterRuns.length) {
      const lineTop = Math.min(...afterRuns.map((metric) => Number(metric.y)), item.occurrence.y);
      const lineBottom = Math.max(...afterRuns.map((metric) => Number(metric.y) + Number(metric.height)), item.occurrence.y + item.occurrence.height);
      const lineRight = Math.max(...afterRuns.map((metric) => Number(metric.x) + Number(metric.width)));
      const suffixStart = item.occurrence.x + item.occurrence.width;
      const suffixWidth = lineRight - suffixStart;
      if (suffixWidth > 0) drawMappedRegion(item.occurrence.page, { x: suffixStart, y: lineTop, width: suffixWidth, height: lineBottom - lineTop });
      for (const metric of afterRuns) {
        const afterOccurrence: FillOccurrence = { ...item.occurrence, ...metric };
        const afterFont = await getFont(afterOccurrence);
        const baseline = Number(metric.baselineY ?? metric.y + metric.height) + item.shiftBefore + item.extraHeight;
        const mapped = outputPageFor(item.occurrence.page, baseline);
        mapped.page.drawText(String(metric.text || ''), { x: Number(metric.x), y: item.pageHeight - mapped.localY, size: Number(metric.fontSize || item.size), font: afterFont, color: pdfColor(typeof metric.fillColor === 'string' ? metric.fillColor : item.occurrence.fillColor) });
      }
    }
    const regions = redCleanupRegions(rendered, item.occurrence, item.pageWidth, item.pageHeight);
    for (const region of (regions.length ? regions : fallbackCleanupRegions(item.occurrence, item.layout))) drawMappedRegion(item.occurrence.page, region);
    const sourceMetrics = item.layout.metrics;
    const usedBySource = new Map<number, number>();
    const firstBaseline = item.occurrence.baselineY ?? item.occurrence.y + item.size;
    for (const [index, line] of item.lines.entries()) {
      const sourceIndex = sourceMetrics.length ? Math.min(index, sourceMetrics.length - 1) : 0;
      const metric = (sourceMetrics[sourceIndex] || {}) as Record<string, any>;
      const sameSourceLine = usedBySource.get(sourceIndex) || 0;
      usedBySource.set(sourceIndex, sameSourceLine + 1);
      const baseline = (typeof metric.baselineY === 'number' ? metric.baselineY : firstBaseline + sourceIndex * item.lineHeight) + item.shiftBefore + (sameSourceLine * item.lineHeight);
      const mapped = outputPageFor(item.occurrence.page, baseline);
      const lineOccurrence: FillOccurrence = { ...item.occurrence, ...metric };
      const lineFont = index === 0 && !sourceMetrics.length ? item.font : await getFont(lineOccurrence);
      const lineSize = typeof metric.fontSize === 'number' && metric.fontSize > 0 ? metric.fontSize : item.size;
      mapped.page.drawText(line, { x: item.occurrence.x, y: item.pageHeight - mapped.localY, size: lineSize, font: lineFont, color: pdfColor(metric.fillColor || item.occurrence.fillColor), maxWidth: item.occurrence.width });
    }
  }
  return Buffer.from(await document.save({ useObjectStreams: false, addDefaultPage: false }));
}
