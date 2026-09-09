import { describe, expect, it } from 'vitest';
import { formatPdfDate } from '../../shared/legalDate';

describe('PDF-native date formatting', () => {
  it('keeps ISO values normalized but renders legal source text naturally', () => {
    expect(formatPdfDate('2026-09-08', '5th day of March, 2020')).toBe('8th day of September, 2026');
    expect(formatPdfDate('2026-09-08', 'September 2020')).toBe('8 September 2026');
  });

  it('leaves invalid or already formatted values unchanged', () => {
    expect(formatPdfDate('2026-02-30', 'day of')).toBe('2026-02-30');
    expect(formatPdfDate('8 September 2026', 'day of')).toBe('8 September 2026');
  });
});
