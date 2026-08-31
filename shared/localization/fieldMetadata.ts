/**
 * shared/localization/fieldMetadata.ts
 *
 * Single source of truth for per-field translation policy.
 *
 * Each field must carry exactly one of:
 *   'translate'      — Natural-language text that should be translated.
 *   'preserve'       — Must be transmitted verbatim (names, numbers, dates,
 *                      emails, phones, IDs, bank details, keys, etc.).
 *   'transliterate'  — Script-conversion only (no semantic change). Reserved
 *                      for future use; currently treated same as translate.
 *
 * ADDING A FIELD:
 *   1. Add an entry to the appropriate template's record below.
 *   2. Do NOT default unknown fields to 'translate'. Fail closed → 'preserve'.
 */

export type FieldTranslationPolicy = 'translate' | 'preserve' | 'transliterate';

export interface FieldTranslationMetadata {
  /** The field key exactly as it appears in wizard state / template variables. */
  key: string;
  policy: FieldTranslationPolicy;
  /** Human-readable rationale (developer documentation only). */
  reason: string;
}

// ─── House Rental Agreement (tpl_house_rental) ────────────────────────────────

const HOUSE_RENTAL_FIELD_METADATA: FieldTranslationMetadata[] = [
  // ── TRANSLATE: free-text natural-language fields ──────────────────────────
  {
    key: 'describeProperty',
    policy: 'translate',
    reason: 'Free-text property description entered by user in English.',
  },
  {
    key: 'listLandlordImprovements',
    policy: 'translate',
    reason: 'Free-text list of landlord improvements.',
  },
  {
    key: 'listUtilOther',
    policy: 'translate',
    reason: 'User-provided name of a custom utility.',
  },
  {
    key: 'furnishedList',
    policy: 'translate',
    reason: 'Free-text list of furnished items.',
  },
  {
    key: 'otherOccupantsList',
    policy: 'translate',
    reason: 'Descriptive list of other occupants (non-party individuals).',
  },
  // additionalClausesList items are handled as `additionalClausesList__0`, etc.
  // They are produced by the service from state.additionalClausesList[].

  // ── ADDRESS FIELDS: explicit per-field policy ─────────────────────────────
  // Policy decision: All address fields are set to 'translate' because they
  // are free-text location descriptions that benefit from Kannada rendering in
  // official Karnataka legal documents.
  // To change any address to 'preserve' or 'transliterate', update here only.
  {
    key: 'propertyAddress',
    policy: 'translate',
    reason: 'Property location address — explicit translate policy.',
  },
  {
    key: 'landlordAddress',
    policy: 'translate',
    reason: 'Landlord address — explicit translate policy.',
  },
  {
    key: 'tenantCurrentAddress',
    policy: 'translate',
    reason: 'Tenant current address — explicit translate policy.',
  },
  {
    key: 'tenantNoticeAddress',
    policy: 'translate',
    reason: 'Tenant post-tenancy notice address — explicit translate policy.',
  },
  {
    key: 'landlordNoticeAddress',
    policy: 'translate',
    reason: 'Landlord notice address — explicit translate policy.',
  },
  {
    key: 'guarantorAddress',
    policy: 'translate',
    reason: 'Guarantor address — explicit translate policy.',
  },
  {
    key: 'rentAddress',
    policy: 'translate',
    reason: 'Rent payment address (if different from landlord address).',
  },

  // ── PRESERVE: names, numbers, dates, identifiers, credentials ────────────
  { key: 'landlords',            policy: 'preserve', reason: 'Proper names — never translate.' },
  { key: 'tenants',              policy: 'preserve', reason: 'Proper names — never translate.' },
  { key: 'landlordName',         policy: 'preserve', reason: 'Proper name.' },
  { key: 'tenantName',           policy: 'preserve', reason: 'Proper name.' },
  { key: 'guarantorName',        policy: 'preserve', reason: 'Proper name.' },
  { key: 'propertyManagerName',  policy: 'preserve', reason: 'Proper name.' },
  { key: 'bankAccountName',      policy: 'preserve', reason: 'Bank account holder name.' },
  { key: 'bankAccountNumber',    policy: 'preserve', reason: 'Bank account number — identifier.' },
  { key: 'rent',                 policy: 'preserve', reason: 'Currency amount.' },
  { key: 'securityDepositAmount',policy: 'preserve', reason: 'Currency amount.' },
  { key: 'leaseStartDate',       policy: 'preserve', reason: 'ISO date — preserve format.' },
  { key: 'fixedEndDateEnd',      policy: 'preserve', reason: 'ISO date.' },
  { key: 'possessionDate',       policy: 'preserve', reason: 'ISO date.' },
  { key: 'longformDate',         policy: 'preserve', reason: 'Signing date.' },
  { key: 'tenantPhone',          policy: 'preserve', reason: 'Phone number.' },
  { key: 'landlordPhone',        policy: 'preserve', reason: 'Phone number.' },
  { key: 'tenantEmail',          policy: 'preserve', reason: 'Email address.' },
  { key: 'landlordEmail',        policy: 'preserve', reason: 'Email address.' },
  { key: 'signingCity',          policy: 'preserve', reason: 'City name used in legal attestation.' },
  { key: 'rentPayDay',           policy: 'preserve', reason: 'Numeric day of month.' },
  { key: 'noticeNumber',         policy: 'preserve', reason: 'Numeric notice period.' },
  { key: 'terminationNoticeTime',policy: 'preserve', reason: 'Numeric time value.' },
  { key: 'specifySecurityDepositDeadline', policy: 'preserve', reason: 'Deadline string (e.g. "30 Days").' },
  { key: 'governingLaw',         policy: 'preserve', reason: 'State code — enum value.' },
  { key: 'leaseTermType',        policy: 'preserve', reason: 'Enum value.' },
  { key: 'rentPaymentPeriod',    policy: 'preserve', reason: 'Enum value.' },
  { key: 'furnished',            policy: 'preserve', reason: 'Enum value.' },
  { key: 'pets',                 policy: 'preserve', reason: 'Enum value.' },
  { key: 'smoking',              policy: 'preserve', reason: 'Enum value.' },
  { key: 'subletting',           policy: 'preserve', reason: 'Enum value.' },
  { key: 'terminationNotice',    policy: 'preserve', reason: 'Yes/no control.' },
  { key: 'guarantorRequired',    policy: 'preserve', reason: 'Yes/no control.' },
  { key: 'inspectionReport',     policy: 'preserve', reason: 'Yes/no control.' },
  { key: 'securityDeposit',      policy: 'preserve', reason: 'Yes/no control.' },
  { key: 'renewalTermOther',     policy: 'preserve', reason: 'Duration string.' },
  { key: 'rentPaidByOtherDescription', policy: 'preserve', reason: 'Payment method name.' },
];

// ─── Registry: maps template ID → field metadata list ────────────────────────

const FIELD_METADATA_REGISTRY: Record<string, FieldTranslationMetadata[]> = {
  tpl_house_rental: HOUSE_RENTAL_FIELD_METADATA,
  // Future: tpl_rental, tpl_nda, etc. — add here.
};

// ─── Helper functions ─────────────────────────────────────────────────────────

/**
 * Returns the explicit translation policy for a field.
 * FAIL CLOSED: unknown fields default to 'preserve' to prevent accidental
 * translation of sensitive data.
 */
export function getFieldPolicy(
  templateId: string,
  fieldKey: string
): FieldTranslationPolicy {
  const metadata = FIELD_METADATA_REGISTRY[templateId];
  if (!metadata) return 'preserve';
  const entry = metadata.find((m) => m.key === fieldKey);
  return entry ? entry.policy : 'preserve';
}

/**
 * Returns true if the field should be translated (policy is 'translate' or
 * 'transliterate') for the given template.
 */
export function isFieldTranslatable(templateId: string, fieldKey: string): boolean {
  const policy = getFieldPolicy(templateId, fieldKey);
  return policy === 'translate' || policy === 'transliterate';
}

/**
 * From a flat key→value map, returns only the entries that are translatable
 * for the given template and have non-empty string values.
 */
export function filterTranslatableFields(
  templateId: string,
  values: Record<string, string>
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(values)) {
    if (typeof value === 'string' && value.trim() !== '' && isFieldTranslatable(templateId, key)) {
      result[key] = value;
    }
  }
  return result;
}

/**
 * Returns all field keys that are marked 'translate' for a given template.
 */
export function getTranslatableFieldKeys(templateId: string): string[] {
  const metadata = FIELD_METADATA_REGISTRY[templateId];
  if (!metadata) return [];
  return metadata
    .filter((m) => m.policy === 'translate' || m.policy === 'transliterate')
    .map((m) => m.key);
}
