import { describe, expect, it } from 'vitest';
import { lineBaselines, sourceLineHeight } from '../../shared/pdfPlacement';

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
});
