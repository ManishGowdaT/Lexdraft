export type PdfOccurrenceGeometry = {
  y: number;
  height: number;
  sourceText: string;
  fontSize?: number | null;
  baselineY?: number | null;
  lineHeight?: number | null;
};

export type PdfFlowMetric = {
  x: number;
  y: number;
  width: number;
  height: number;
  baselineY?: number | null;
  text?: string | null;
  [key: string]: unknown;
};

export type PdfOccurrenceSegment = {
  page: number;
  y: number;
  height: number;
  pageHeight?: number;
  sourceText: string;
};

/** True when two occurrence boxes are the visual continuation of one field. */
export function isPdfPageContinuation(first: PdfOccurrenceSegment, next: PdfOccurrenceSegment): boolean {
  if (next.page !== first.page + 1 || !first.pageHeight || !next.pageHeight) return false;
  const nearBottom = first.y + first.height >= first.pageHeight - Math.max(96, first.height * 4);
  const nearTop = next.y <= Math.max(120, next.height * 4);
  const noTerminalPunctuation = !/[.!?:;]$/.test(first.sourceText.trim());
  const notNewSection = !/^(whereas|between|in favour|schedule|agreement)\b/i.test(next.sourceText.trim());
  return nearBottom && nearTop && noTerminalPunctuation && notNewSection;
}

/** Allocates wrapped text once across a page-continuation chain. */
export function splitValueLinesAcrossOccurrences<T extends PdfOccurrenceSegment>(
  value: string,
  occurrences: T[],
  wrap: (occurrence: T, remaining: string) => string[],
): Map<T, string[]> {
  const result = new Map<T, string[]>();
  const ordered = [...occurrences].sort((a, b) => a.page - b.page || a.y - b.y);
  const hasContinuation = ordered.some((occurrence, index) => index > 0 && isPdfPageContinuation(ordered[index - 1], occurrence));
  if (!hasContinuation) {
    ordered.forEach((occurrence) => result.set(occurrence, wrap(occurrence, value)));
    return result;
  }
  let remaining = value;
  for (let index = 0; index < ordered.length; index += 1) {
    const occurrence = ordered[index];
    const lines = wrap(occurrence, remaining);
    const continues = index < ordered.length - 1 && isPdfPageContinuation(occurrence, ordered[index + 1]);
    const capacity = continues ? sourceLineCount(occurrence) : lines.length;
    const selected = lines.slice(0, Math.max(1, capacity));
    result.set(occurrence, selected);
    remaining = lines.slice(selected.length).join(' ');
  }
  return result;
}

/** Fixed text runs on the same source line and after the variable occurrence. */
export function afterFlowMetrics(
  metrics: PdfFlowMetric[],
  occurrence: Pick<PdfOccurrenceGeometry, 'y' | 'height'> & { x: number; width: number },
  baseline?: number | null,
): PdfFlowMetric[] {
  const sourceBaseline = baseline ?? occurrence.y + occurrence.height;
  const tolerance = Math.max(2, occurrence.height * 0.5);
  return metrics.filter((metric) =>
    Number(metric.x) >= occurrence.x + occurrence.width - 1
    && Math.abs(Number(metric.baselineY ?? metric.y + metric.height) - sourceBaseline) <= tolerance,
  );
}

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

/** Word-style wrapping at the source font size. The caller supplies native font metrics. */
export function wrapTextLines(value: string, width: number, measure: (text: string) => number): string[] {
  const output: string[] = [];
  for (const paragraph of value.split(/\r?\n/)) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (!words.length) { output.push(''); continue; }
    let current = '';
    for (const word of words) {
      const joined = current ? `${current} ${word}` : word;
      if (measure(joined) <= width) { current = joined; continue; }
      if (!current) {
        let segment = '';
        for (const character of word) {
          const candidate = `${segment}${character}`;
          if (!segment || measure(candidate) <= width) segment = candidate;
          else { output.push(segment); segment = character; }
        }
        current = segment;
        continue;
      }
      output.push(current);
      current = word;
    }
    if (current) output.push(current);
  }
  return output.length ? output : [''];
}
