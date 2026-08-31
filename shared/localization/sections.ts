/**
 * shared/localization/sections.ts
 *
 * Canonical registry of stable, language-agnostic section IDs for templates.
 * Decouples custom clause insertion targets from localized heading display strings.
 */

export const SECTION_MAP: Record<string, string> = {
  'LEASED PROPERTY': 'leased-property',
  'TERM': 'term',
  'TERM AND RENT': 'term',
  'RENT': 'rent',
  'RENTAL DEPOSIT': 'rental-deposit',
  'QUIET ENJOYMENT': 'quiet-enjoyment',
  'LANDLORD IMPROVEMENTS': 'landlord-improvements',
  'TENANT IMPROVEMENTS': 'tenant-improvements',
  'ATTORNEY FEES': 'attorney-fees',
  'GOVERNING LAW': 'governing-law',
  'SEVERABILITY': 'severability',
  'AMENDMENT OF LEASE': 'amendment-of-lease',
  'ASSIGNMENT AND SUBLETTING': 'assignment-and-subletting',
  'MAINTENANCE': 'maintenance',
  'CARE AND USE': 'care-and-use',
  'RULES AND REGULATIONS': 'rules-and-regulations',
  'ADDITIONAL CHARGES': 'additional-charges',
  'PROPERTY MANAGER': 'property-manager',
  'INSPECTION REPORT': 'inspection-report',
  'GUARANTOR': 'guarantor',
  'ADDRESS FOR NOTICE': 'address-for-notice',
  'GENERAL PROVISIONS': 'general-provisions',
};

/**
 * Returns the stable section ID (e.g. 'term') matching the insertion target name,
 * or null if no mapping is defined.
 */
export function getSectionId(target: string): string | null {
  const cleanTarget = target.toUpperCase().replace(/[^A-Z]/g, '').trim();
  if (!cleanTarget) return null;

  // Sort keys by length descending to match longest key first
  const sortedKeys = Object.keys(SECTION_MAP).sort((a, b) => b.length - a.length);
  for (const key of sortedKeys) {
    const cleanKey = key.replace(/[^A-Z]/g, '');
    if (cleanTarget.includes(cleanKey) || cleanKey.includes(cleanTarget)) {
      return SECTION_MAP[key];
    }
  }
  return null;
}
