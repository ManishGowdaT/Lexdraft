import { describe, expect, it } from 'vitest';
import { afterFlowMetrics, lineBaselines, sourceLineHeight, splitValueLinesAcrossOccurrences } from '../../shared/pdfPlacement';

describe('PDF source placement metrics', () => {
  it('uses persisted source baseline and line spacing instead of CSS multipliers', () => {
    const occurrence = {
      y: 197.98,
      height: 145.99,
      sourceText: 'First\nSecond\nThird',
      fontSize: 14.04,
      baselineY: 207.02,
      lineHeight: 22.68,
    };
    expect(sourceLineHeight(occurrence)).toBe(22.68);
    expect(lineBaselines(occurrence)[0]).toBeCloseTo(207.02, 6);
    expect(lineBaselines(occurrence)[1]).toBeCloseTo(229.7, 6);
    expect(lineBaselines(occurrence)[2]).toBeCloseTo(252.38, 6);
  });

  it('falls back to source line slots when older occurrences lack lineHeight', () => {
    const occurrence = { y: 70, height: 30, sourceText: 'First\nSecond', fontSize: 14 };
    expect(sourceLineHeight(occurrence)).toBe(15);
  });

  it('selects only same-line fixed runs after the variable for safe inline reflow', () => {
    const occurrence = { x: 100, y: 200, width: 40, height: 12, sourceText: 'Old', baselineY: 210 };
    const metrics = [
      { text: 'Old', x: 100, y: 200, width: 40, height: 12, baselineY: 210 },
      { text: ' suffix', x: 145, y: 200, width: 45, height: 12, baselineY: 210 },
      { text: 'above', x: 145, y: 180, width: 35, height: 12, baselineY: 190 },
      { text: 'before', x: 50, y: 200, width: 45, height: 12, baselineY: 210 },
    ];
    expect(afterFlowMetrics(metrics, occurrence, occurrence.baselineY).map((metric) => metric.text)).toEqual([' suffix']);
  });

  it('allocates a page-continuation value once instead of repeating it on both pages', () => {
    const first = { page: 1, pageHeight: 792, y: 751, height: 10, sourceText: 'first fragment' };
    const second = { page: 2, pageHeight: 792, y: 75, height: 20, sourceText: 'second fragment' };
    const allocated = splitValueLinesAcrossOccurrences('line one line two line three', [first, second], (_occurrence, remaining) => remaining.split(' ').reduce<string[]>((lines, word, index) => { if (index % 2 === 0) lines.push(word); else lines[lines.length - 1] += ` ${word}`; return lines; }, []));
    expect(allocated.get(first)).toEqual(['line one']);
    expect(allocated.get(second)).toEqual(['line two', 'line three']);
  });
});
