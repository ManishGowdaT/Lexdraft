import { describe, expect, it } from 'vitest';
import { formatLongLegalDate, formatPdfDate } from '../../shared/legalDate';

describe('PDF-native date formatting', () => {
  it('formats long legal dates with correct suffixes and strict calendar validation', () => {
    expect(formatLongLegalDate('2026-09-25')).toBe('25th day of September, 2026');
    expect(['2026-09-01', '2026-09-02', '2026-09-03', '2026-09-11', '2026-09-12', '2026-09-13', '2026-09-21', '2026-09-22', '2026-09-23', '2026-10-31'].map(formatLongLegalDate)).toEqual([
      '1st day of September, 2026', '2nd day of September, 2026', '3rd day of September, 2026',
      '11th day of September, 2026', '12th day of September, 2026', '13th day of September, 2026',
      '21st day of September, 2026', '22nd day of September, 2026', '23rd day of September, 2026', '31st day of October, 2026',
    ]);
    expect(formatLongLegalDate('2024-02-29')).toBe('29th day of February, 2024');
    expect(formatLongLegalDate('')).toBe('');
    expect(formatLongLegalDate('2026-02-30')).toBe('');
  });

  it('keeps ISO values normalized but renders legal source text naturally', () => {
    expect(formatPdfDate('2026-09-08', '5th day of March, 2020')).toBe('8th day of September, 2026');
    expect(formatPdfDate('2026-09-08', 'September 2020')).toBe('8 September 2026');
  });

  it('leaves invalid or already formatted values unchanged', () => {
    expect(formatPdfDate('2026-02-30', 'day of')).toBe('2026-02-30');
    expect(formatPdfDate('8 September 2026', 'day of')).toBe('8 September 2026');
  });
});
