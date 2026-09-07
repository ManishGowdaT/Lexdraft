export type PdfOccurrenceGeometry = {
  y: number;
  height: number;
  sourceText: string;
  fontSize?: number | null;
  baselineY?: number | null;
  lineHeight?: number | null;
};

export function sourceLineCount(occurrence: PdfOccurrenceGeometry): number {
  return Math.max(1, occurrence.sourceText.split(/\r?\n/).length);
}

export function sourceFontSize(occurrence: PdfOccurrenceGeometry): number {
  return Math.max(5.5, occurrence.fontSize || 12);
}

export function sourceLineHeight(occurrence: PdfOccurrenceGeometry): number {
  const lines = sourceLineCount(occurrence);
  if (occurrence.lineHeight && occurrence.lineHeight > 0) return occurrence.lineHeight;
  if (lines > 1) return Math.max(5.5, occurrence.height / lines);
  return sourceFontSize(occurrence) * 1.15;
}

/** Baselines in PDF.js top-origin coordinates, preserving the source rhythm. */
export function lineBaselines(occurrence: PdfOccurrenceGeometry, lines = sourceLineCount(occurrence)): number[] {
  const first = occurrence.baselineY ?? occurrence.y + sourceFontSize(occurrence);
  const lineHeight = sourceLineHeight(occurrence);
  return Array.from({ length: Math.max(1, lines) }, (_, index) => first + index * lineHeight);
}
