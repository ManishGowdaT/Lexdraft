import { DocumentLanguage } from './types';

/** Version reserved for the first reviewed Release Deed localization set. */
export const RELEASE_DEED_STATIC_CONTENT_VERSION = '1.0';

/**
 * Kannada content is intentionally absent until the fixed legal wording is
 * reviewed and approved. Keeping the registry explicit lets the wizard fail
 * closed instead of falling back to English or machine-translating clauses.
 */
export interface ReleaseDeedStaticContent {
  html: string;
  approvedBy: string;
  approvedAt: string;
}

export const RELEASE_DEED_TRANSLATIONS: Record<string, Partial<Record<DocumentLanguage, ReleaseDeedStaticContent>>> = {};

export function hasApprovedReleaseDeedKannadaContent(
  version = RELEASE_DEED_STATIC_CONTENT_VERSION,
): boolean {
  return Boolean(RELEASE_DEED_TRANSLATIONS[version]?.[DocumentLanguage.KN]);
}
