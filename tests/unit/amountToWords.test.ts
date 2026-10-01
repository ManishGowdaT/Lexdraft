import { describe, expect, it } from 'vitest';
import { amountToWords } from '../../shared/amountToWords';

describe('amountToWords', () => {
  it('uses Indian numbering for rupees', () => {
    expect(amountToWords(5000)).toBe('Rupees Five Thousand only');
    expect(amountToWords(123456)).toBe('Rupees One Lakh Twenty Three Thousand Four Hundred and Fifty Six only');
    expect(amountToWords(12000000)).toBe('Rupees One Crore Twenty Lakh only');
  });

  it('renders paise to two decimal places', () => {
    expect(amountToWords(5000.5)).toBe('Rupees Five Thousand and Fifty Paise only');
    expect(amountToWords('12.34')).toBe('Rupees Twelve and Thirty Four Paise only');
    expect(amountToWords(0.999)).toBe('Rupees One only');
  });

  it('returns blank for blank, zero, invalid, and negative values', () => {
    for (const value of ['', 0, '0.00', 'invalid', -1, '-0.25', null, undefined]) {
      expect(amountToWords(value)).toBe('');
    }
  });

  it('supports Kannada output for Agreement of Sale', () => {
    expect(amountToWords(5000, 'kn')).toBe('ಐದು ಸಾವಿರ ರೂಪಾಯಿ ಮಾತ್ರ');
    expect(amountToWords(12.5, 'kn')).toBe('ಹನ್ನೆರಡು ರೂಪಾಯಿ ಐವತ್ತು ಪೈಸೆ ಮಾತ್ರ');
  });
});
