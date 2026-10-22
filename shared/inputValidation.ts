/** Semantic rules are assigned to reviewed stable inputs, never guessed from labels. */
export type InputRule = 'person' | 'phone' | 'email' | 'age' | 'positiveInteger' | 'positiveRate' | 'amount' | 'positiveAmount';
export function validateSemanticInput(rule: InputRule | undefined, value: unknown): string | undefined {
  if (!rule || value === null || value === undefined || String(value).trim() === '') return;
  const text = String(value).trim();
  if (rule === 'person' && (!/\p{L}/u.test(text) || !/^[\p{L}\p{M}\p{Zs}\u200c\u200d.'’ʼ\-‐‑–]+$/u.test(text))) return 'Enter a name using letters, spaces, initials, apostrophes or hyphens; numbers are not allowed.';
  if (rule === 'phone' && !/^\+?[0-9]{7,15}$/.test(text.replace(/[\s\-()]/g, ''))) return 'Enter a phone number containing 7 to 15 digits.';
  if (rule === 'email' && !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(text)) return 'Enter a valid email address (for example, name@example.com).';
  if (rule === 'age' && (!/^\d+$/.test(text) || !Number.isSafeInteger(Number(text)) || Number(text) <= 0)) return 'Enter age as a whole number greater than zero.';
  if (rule === 'positiveInteger' && (!/^\d+$/.test(text) || !Number.isSafeInteger(Number(text)) || Number(text) <= 0)) return 'Enter a whole number greater than zero.';
  if (rule === 'positiveRate') {
    const numeric = text.replace(/\s*%$/, '');
    if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(numeric) || !Number.isFinite(Number(numeric)) || Number(numeric) <= 0) return 'Enter a positive numeric rate (for example, 12 or 12.5%).';
  }
  if ((rule === 'amount' || rule === 'positiveAmount') && (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(text) || !Number.isFinite(Number(text)) || Number(text) > Number.MAX_SAFE_INTEGER || Number(text) < 0 || rule === 'positiveAmount' && Number(text) === 0)) return rule === 'positiveAmount' ? 'Enter a valid amount greater than zero using numbers only.' : 'Enter a valid amount using numbers only (zero or greater).';
}

export function validCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00.000Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
