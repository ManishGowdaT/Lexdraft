export type AmountWordsLanguage = 'en' | 'kn';

const EN_ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
const EN_TEENS = ['Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const EN_TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const KN_0_19 = ['ಶೂನ್ಯ','ಒಂದು','ಎರಡು','ಮೂರು','ನಾಲ್ಕು','ಐದು','ಆರು','ಏಳು','ಎಂಟು','ಒಂಬತ್ತು','ಹತ್ತು','ಹನ್ನೊಂದು','ಹನ್ನೆರಡು','ಹದಿಮೂರು','ಹದಿನಾಲ್ಕು','ಹದಿನೈದು','ಹದಿನಾರು','ಹದಿನೇಳು','ಹದಿನೆಂಟು','ಹತ್ತೊಂಬತ್ತು'];
const KN_TENS: Record<number, string> = { 20:'ಇಪ್ಪತ್ತು',30:'ಮೂವತ್ತು',40:'ನಲವತ್ತು',50:'ಐವತ್ತು',60:'ಅರವತ್ತು',70:'ಎಪ್ಪತ್ತು',80:'ಎಂಬತ್ತು',90:'ತೊಂಬತ್ತು' };
const KN_SUFFIX: Record<number, string> = { 1:'ಒಂದು',2:'ಎರಡು',3:'ಮೂರು',4:'ನಾಲ್ಕು',5:'ಐದು',6:'ಆರು',7:'ಏಳು',8:'ಎಂಟು',9:'ಒಂಬತ್ತು' };

function englishUnderThousand(value: number): string {
  const parts: string[] = [];
  if (value >= 100) { parts.push(`${EN_ONES[Math.floor(value / 100)]} Hundred`); value %= 100; if (value) parts.push('and'); }
  if (value >= 20) { parts.push(EN_TENS[Math.floor(value / 10)]); value %= 10; }
  if (value >= 10) { parts.push(EN_TEENS[value - 10]); value = 0; }
  if (value > 0) parts.push(EN_ONES[value]);
  return parts.join(' ');
}
function englishIndian(value: number): string {
  const parts: string[] = [];
  for (const [size, name] of [[10000000,'Crore'],[100000,'Lakh'],[1000,'Thousand']] as const) {
    const group = Math.floor(value / size);
    if (group) { parts.push(`${group >= 1000 ? englishIndian(group) : englishUnderThousand(group)} ${name}`); value %= size; }
  }
  if (value) parts.push(englishUnderThousand(value));
  return parts.join(' ');
}
function kannadaUnderThousand(value: number): string {
  const parts: string[] = [];
  if (value >= 100) { parts.push(`${KN_0_19[Math.floor(value / 100)]} ನೂರು`); value %= 100; }
  if (value >= 20) {
    const tens = Math.floor(value / 10) * 10;
    parts.push(value % 10 ? `${KN_TENS[tens]} ${KN_SUFFIX[value % 10]}` : KN_TENS[tens]);
  } else if (value > 0) parts.push(KN_0_19[value]);
  return parts.join(' ');
}
function kannadaIndian(value: number): string {
  const parts: string[] = [];
  for (const [size, name] of [[10000000,'ಕೋಟಿ'],[100000,'ಲಕ್ಷ'],[1000,'ಸಾವಿರ']] as const) {
    const group = Math.floor(value / size);
    if (group) { parts.push(`${group >= 1000 ? kannadaIndian(group) : kannadaUnderThousand(group)} ${name}`); value %= size; }
  }
  if (value) parts.push(kannadaUnderThousand(value));
  return parts.join(' ');
}

/** Converts positive INR values to deterministic Indian-numbering words. Blank, zero, invalid, and negative values yield blank. */
export function amountToWords(value: number | string | null | undefined, language: AmountWordsLanguage = 'en'): string {
  if (value === null || value === undefined || String(value).trim() === '') return '';
  if (typeof value === 'string' && !/^(?:\d+(?:\.\d+)?|\.\d+|\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d{1,2}(?:,\d{2})*,\d{3}(?:\.\d+)?)$/.test(value.trim())) return '';
  const parsed = typeof value === 'number' ? value : Number(String(value).replace(/,/g, '').trim());
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > Number.MAX_SAFE_INTEGER) return '';
  const rounded = Math.round((parsed + Number.EPSILON) * 100) / 100;
  const rupees = Math.floor(rounded);
  const paise = Math.round((rounded - rupees) * 100);
  if (!rupees && !paise) return '';
  if (language === 'kn') {
    const rupeeText = rupees ? `${kannadaIndian(rupees)} ರೂಪಾಯಿ` : '';
    const paiseText = paise ? `${kannadaIndian(paise)} ಪೈಸೆ` : '';
    return [rupeeText, paiseText, 'ಮಾತ್ರ'].filter(Boolean).join(' ');
  }
  const rupeeText = rupees ? `Rupees ${englishIndian(rupees)}` : '';
  const paiseText = paise ? `${englishIndian(paise)} Paise` : '';
  if (rupeeText && paiseText) return `${rupeeText} and ${paiseText} only`;
  return `${rupeeText || paiseText} only`;
}

/** Preserve deliberate wording. Existing rounding, language and currency conventions stay unchanged. */
export function updateAmountWords(previousAmount: number | string | null | undefined, previousWords: string | undefined, nextAmount: number | string | null | undefined, language: AmountWordsLanguage = 'en'): string {
  if (nextAmount === null || nextAmount === undefined || String(nextAmount).trim() === '' || !Number.isFinite(Number(nextAmount)) || typeof nextAmount === 'string' && !/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(nextAmount.trim())) return previousWords ?? '';
  return previousWords?.trim() && previousWords !== amountToWords(previousAmount, language) ? previousWords : amountToWords(nextAmount, language);
}
