/**
 * Normalizes a phone number by stripping spaces, hyphens, and parentheses.
 */
export function normalizePhone(phone: string): string {
  return phone.replace(/[\s\-()]/g, '');
}

/**
 * Validates a normalized phone number.
 * Must start with optionally "+" and contain 7 to 15 digits.
 */
export function validatePhone(phone: string): boolean {
  const normalized = normalizePhone(phone);
  return /^\+?[0-9]{7,15}$/.test(normalized);
}

export function validateEmailSyntax(email: string): boolean {
  if (!email) return false;
  const trimmed = email.trim();
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  return emailRegex.test(trimmed);
}
