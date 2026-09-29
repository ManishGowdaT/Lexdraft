const LEGACY_CREDENTIALS_KEY = 'lexdraft_remembered_credentials';
const REMEMBERED_EMAIL_KEY = 'lexdraft_remembered_email';

/** Remove the old password-bearing value while preserving only its email field. */
export function migrateLegacyRememberedCredentials(): void {
  try {
    const legacy = localStorage.getItem(LEGACY_CREDENTIALS_KEY);
    if (!legacy) return;

    let email: string | null = null;
    try {
      const parsed: unknown = JSON.parse(legacy);
      if (parsed && typeof parsed === 'object' && 'email' in parsed && typeof parsed.email === 'string') {
        email = parsed.email;
      }
    } catch {
      // Malformed legacy data is discarded below.
    } finally {
      localStorage.removeItem(LEGACY_CREDENTIALS_KEY);
    }

    if (email) localStorage.setItem(REMEMBERED_EMAIL_KEY, email);
  } catch {
    // Browser storage is optional; never block application startup or sign-in.
  }
}

export function getRememberedEmail(): string | null {
  try {
    return localStorage.getItem(REMEMBERED_EMAIL_KEY);
  } catch {
    return null;
  }
}
