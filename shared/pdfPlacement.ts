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
