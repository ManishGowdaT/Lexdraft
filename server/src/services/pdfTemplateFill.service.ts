import { PDFDocument, PDFFont, StandardFonts, rgb } from 'pdf-lib';
import { AppError } from '../middlewares/errorHandler';
import { formatPdfDate, isNormalizedIsoDate } from '../../../shared/legalDate';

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
  fontSize?: number | null;
  baselineY?: number | null;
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

function fitText(value: string, font: PDFFont, boxWidth: number, boxHeight: number, preferredSize?: number | null, sourceText = ''): { size: number; lines: string[] } {
  const singleLineSource = !/[\r\n]/.test(sourceText);
  const preferredStart = singleLineSource
    ? preferredSize || 12
    : Math.min(preferredSize || 12, Math.max(5.5, boxHeight * 0.78));
  for (let size = preferredStart; size >= 5.5; size -= 0.5) {
    const lines = wrapLines(value, font, size, boxWidth);
    const verticalLimit = singleLineSource ? Math.max(boxHeight, size * 1.15) : boxHeight;
    if (lines.length * size * 1.15 <= verticalLimit + 0.01 && lines.every((line) => font.widthOfTextAtSize(line, size) <= boxWidth + 0.01)) {
      return { size, lines };
    }
  }
  throw new AppError('PDF generation blocked: value does not fit the mapped occurrence.', 422);
}

function standardFontFor(fontName?: string | null): StandardFonts {
  const name = String(fontName || '').toLowerCase();
  if (name.includes('courier')) return name.includes('bold') ? StandardFonts.CourierBold : StandardFonts.Courier;
  if (name.includes('times') || name.includes('serif')) {
    if (name.includes('bolditalic') || (name.includes('bold') && name.includes('italic'))) return StandardFonts.TimesRomanBoldItalic;
    if (name.includes('bold')) return StandardFonts.TimesRomanBold;
    if (name.includes('italic') || name.includes('oblique')) return StandardFonts.TimesRomanItalic;
    return StandardFonts.TimesRoman;
  }
  if (name.includes('bolditalic') || (name.includes('bold') && name.includes('italic'))) return StandardFonts.HelveticaBoldOblique;
  if (name.includes('bold')) return StandardFonts.HelveticaBold;
  if (name.includes('italic') || name.includes('oblique')) return StandardFonts.HelveticaOblique;
  return StandardFonts.Helvetica;
}

function pdfColor(value?: string | null) {
  const match = /^#?([0-9a-f]{6})$/i.exec(String(value || ''));
  if (!match) return rgb(0, 0, 0);
  const hex = match[1];
  return rgb(parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255);
}

/**
 * Fills only partner-confirmed occurrence regions on immutable master bytes.
 * Extraction coordinates are top-left; pdf-lib coordinates are bottom-left.
 */
export async function fillMasterPdf(masterPdf: Buffer, variables: FillVariable[], values: Record<string, unknown>): Promise<Buffer> {
  const document = await PDFDocument.load(masterPdf, { updateMetadata: false });
  const fonts = new Map<StandardFonts, PDFFont>();
  const getFont = async (fontName?: string | null) => {
    const standardFont = standardFontFor(fontName);
    const cached = fonts.get(standardFont);
    if (cached) return cached;
    const embedded = await document.embedFont(standardFont);
    fonts.set(standardFont, embedded);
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
      const font = await getFont(occurrence.fontName);
      const { size, lines } = fitText(valueForOccurrence, font, occurrence.width, occurrence.height, occurrence.fontSize, occurrence.sourceText);
      const bottomY = pageHeight - occurrence.y - occurrence.height;
      page.drawRectangle({ x: occurrence.x, y: bottomY, width: occurrence.width, height: occurrence.height, color: rgb(1, 1, 1), opacity: 1, borderWidth: 0 });
      const lineHeight = size * 1.15;
      const firstBaseline = occurrence.baselineY == null
        ? bottomY + occurrence.height - size
        : pageHeight - occurrence.baselineY;
      lines.forEach((line, index) => page.drawText(line, { x: occurrence.x, y: firstBaseline - index * lineHeight, size, font, color: pdfColor(occurrence.fillColor), maxWidth: occurrence.width }));
    }
  }
  return Buffer.from(await document.save({ useObjectStreams: false, addDefaultPage: false }));
}
