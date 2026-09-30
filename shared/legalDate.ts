const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function ordinal(day: number): string {
  const suffix = day % 100 >= 11 && day % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[day % 10] || 'th';
  return `${day}${suffix}`;
}

function parseIsoDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return date.getFullYear() === Number(match[1]) && date.getMonth() === Number(match[2]) - 1 && date.getDate() === Number(match[3]) ? date : null;
}

export function isNormalizedIsoDate(value: string): boolean {
  return parseIsoDate(value) !== null;
}

/** Formats a valid ISO calendar date as a long English legal date without timezone drift. */
export function formatLongLegalDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return '';
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (date.getUTCFullYear() !== Number(match[1]) || date.getUTCMonth() !== Number(match[2]) - 1 || date.getUTCDate() !== Number(match[3])) return '';
  const day = date.getUTCDate();
  const suffix = day % 100 >= 11 && day % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[day % 10] || 'th';
  return `${day}${suffix} day of ${MONTHS[date.getUTCMonth()]}, ${date.getUTCFullYear()}`;
}

/** Formats normalized generator dates without changing their stored ISO value. */
export function formatPdfDate(value: string, sourceText = ''): string {
  const date = parseIsoDate(value);
  if (!date) return value;
  const month = MONTHS[date.getMonth()];
  return /\bday\s+of\b/i.test(sourceText) ? `${ordinal(date.getDate())} day of ${month}, ${date.getFullYear()}` : `${date.getDate()} ${month} ${date.getFullYear()}`;
}
