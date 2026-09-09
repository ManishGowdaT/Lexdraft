import { describe, expect, it } from 'vitest';
import { calculateManualLayout, wrapManualValue } from '../../shared/manualPdfLayout';

describe('manual PDF flexible layout', () => {
  it('wraps long values without dropping words', () => {
    const value = 'alpha beta gamma delta';
    const lines = wrapManualValue(value, 50, (text) => text.length * 8);
    expect(lines.join(' ')).toBe(value);
    expect(lines.length).toBeGreaterThan(1);
  });
  it('expands only until the nearest obstacle and fails closed', () => {
    const result = calculateManualLayout({ x: 10, y: 10, width: 100, height: 14 }, 'one two three four five six seven eight nine ten', 200, 200, [{ x: 0, y: 45, width: 200, height: 10 }], (text) => text.length * 8, 14);
    expect(result.rect.height).toBeLessThanOrEqual(33);
    expect(result.overflow).toBe(true);
    expect(result.lines.join(' ')).toContain('ten');
  });
});
