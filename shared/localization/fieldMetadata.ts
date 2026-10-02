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

  // ── TRANSLATE / TRANSLITERATE: Party names & locations ──────────────────────
  { key: 'landlords',            policy: 'translate', reason: 'Landlord names transliterated into target script.' },
  { key: 'tenants',              policy: 'translate', reason: 'Tenant names transliterated into target script.' },
  { key: 'landlordName',         policy: 'translate', reason: 'Landlord name transliterated into target script.' },
  { key: 'tenantName',           policy: 'translate', reason: 'Tenant name transliterated into target script.' },
  { key: 'guarantorName',        policy: 'translate', reason: 'Guarantor name transliterated into target script.' },
  { key: 'propertyManagerName',  policy: 'translate', reason: 'Property manager name transliterated into target script.' },
  { key: 'bankAccountName',      policy: 'translate', reason: 'Bank account name transliterated into target script.' },
  { key: 'signingCity',          policy: 'translate', reason: 'City name transliterated into target script.' },

  // ── PRESERVE: numbers, dates, identifiers, credentials ────────────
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

// ─── Agreement of Sale (tpl_agreement_of_sale) ────────────────────────────────

const AGREEMENT_OF_SALE_FIELD_METADATA: FieldTranslationMetadata[] = [
  { key: 'vendors__{index}__name', policy: 'translate', reason: 'Additional vendor name for Agreement of Sale repeatable party entries.' },
  { key: 'vendors__{index}__relativeName', policy: 'translate', reason: 'Additional vendor relative name.' },
  { key: 'vendors__{index}__address', policy: 'translate', reason: 'Additional vendor address.' },
  { key: 'vendors__{index}__pronoun', policy: 'translate', reason: 'Additional vendor pronoun used in clauses.' },
  { key: 'vendors__{index}__salutation', policy: 'preserve', reason: 'Controlled vendor salutation token.' },
  { key: 'vendors__{index}__relationPrefix', policy: 'preserve', reason: 'Controlled vendor relationship token.' },
  { key: 'vendors__{index}__age', policy: 'preserve', reason: 'Vendor age is numeric.' },
  { key: 'purchasers__{index}__name', policy: 'translate', reason: 'Additional purchaser name for Agreement of Sale repeatable party entries.' },
  { key: 'purchasers__{index}__relativeName', policy: 'translate', reason: 'Additional purchaser relative name.' },
  { key: 'purchasers__{index}__address', policy: 'translate', reason: 'Additional purchaser address.' },
  { key: 'purchasers__{index}__pronoun', policy: 'translate', reason: 'Additional purchaser pronoun used in clauses.' },
  { key: 'purchasers__{index}__salutation', policy: 'preserve', reason: 'Controlled purchaser salutation token.' },
  { key: 'purchasers__{index}__relationPrefix', policy: 'preserve', reason: 'Controlled purchaser relationship token.' },
  { key: 'purchasers__{index}__age', policy: 'preserve', reason: 'Purchaser age is numeric.' },
  { key: 'executionCity', policy: 'translate', reason: 'Execution city name; follows House Rental signing-city behavior.' },
  { key: 'vendorName', policy: 'translate', reason: 'Vendor name; follows the existing House Rental name behavior.' },
  { key: 'vendorRelativeName', policy: 'translate', reason: 'Vendor relative name; follows the existing House Rental name behavior.' },
  { key: 'vendorPronoun', policy: 'translate', reason: 'User-entered grammatical value used in legal clauses.' },
  { key: 'vendorAddress', policy: 'translate', reason: 'Vendor address; follows the House Rental address behavior.' },
  { key: 'purchaserName', policy: 'translate', reason: 'Purchaser name; follows the existing House Rental name behavior.' },
  { key: 'purchaserRelativeName', policy: 'translate', reason: 'Purchaser relative name; follows the existing House Rental name behavior.' },
  { key: 'purchaserPronoun', policy: 'translate', reason: 'User-entered grammatical value used in legal clauses.' },
  { key: 'purchaserAddress', policy: 'translate', reason: 'Purchaser address; follows the House Rental address behavior.' },
  { key: 'titleAcquisitionNarrative', policy: 'translate', reason: 'User-entered natural-language legal recital.' },
  { key: 'priorAgreementNarrative', policy: 'translate', reason: 'User-entered natural-language legal recital.' },
  { key: 'extendedAgreementNarrative', policy: 'translate', reason: 'User-entered natural-language legal recital.' },
  { key: 'familyAgreementNarrative', policy: 'translate', reason: 'User-entered natural-language legal recital.' },
  { key: 'successionNarrative', policy: 'translate', reason: 'User-entered natural-language legal recital.' },
  { key: 'freshAgreementNarrative', policy: 'translate', reason: 'User-entered natural-language legal recital.' },
  { key: 'additionalPaymentNarrative', policy: 'translate', reason: 'User-entered natural-language payment recital.' },
  { key: 'totalSaleConsiderationInWords', policy: 'translate', reason: 'Amount in words; verify against the preserved numeric amount.' },
  { key: 'advanceReceivedInWords', policy: 'translate', reason: 'Amount in words; verify against the preserved numeric amount.' },
  { key: 'village', policy: 'translate', reason: 'Place name; follows House Rental place-name behavior.' },
  { key: 'hobli', policy: 'translate', reason: 'Place name; follows House Rental place-name behavior.' },
  { key: 'taluk', policy: 'translate', reason: 'Place name; follows House Rental place-name behavior.' },
  { key: 'district', policy: 'translate', reason: 'Place name; follows House Rental place-name behavior.' },
  { key: 'witness1Name', policy: 'translate', reason: 'Witness name; follows the existing House Rental name behavior.' },
  { key: 'witness1Address', policy: 'translate', reason: 'Witness address; follows the House Rental address behavior.' },
  { key: 'witness2Name', policy: 'translate', reason: 'Witness name; follows the existing House Rental name behavior.' },
  { key: 'witness2Address', policy: 'translate', reason: 'Witness address; follows the House Rental address behavior.' },
  { key: 'paymentInstallments__{index}__amountInWords', policy: 'translate', reason: 'Indexed payment amount in words; numeric amount stays preserved.' },
  { key: 'executionDate', policy: 'preserve', reason: 'Date value; display formatting is compiler-owned.' },
  { key: 'vendorSalutation', policy: 'preserve', reason: 'Controlled honorific token; localized mapping requires approved wording.' },
  { key: 'vendorRelationPrefix', policy: 'preserve', reason: 'Controlled relationship token; localized mapping requires approved wording.' },
  { key: 'vendorAge', policy: 'preserve', reason: 'Numeric age.' },
  { key: 'purchaserSalutation', policy: 'preserve', reason: 'Controlled honorific token; localized mapping requires approved wording.' },
  { key: 'purchaserRelationPrefix', policy: 'preserve', reason: 'Controlled relationship token; localized mapping requires approved wording.' },
  { key: 'purchaserAge', policy: 'preserve', reason: 'Numeric age.' },
  { key: 'includePropertyOwnershipNarrative', policy: 'preserve', reason: 'Boolean inclusion control.' },
  { key: 'propertyOwnershipNarrative', policy: 'preserve', reason: 'Hidden/compiler-derived value; ownership recital is composed from approved text and schedule fields.' },
  { key: 'includeTitleAcquisitionNarrative', policy: 'preserve', reason: 'Boolean inclusion control.' },
  { key: 'includePriorAgreementNarrative', policy: 'preserve', reason: 'Boolean inclusion control.' },
  { key: 'includeExtendedAgreementNarrative', policy: 'preserve', reason: 'Boolean inclusion control.' },
  { key: 'includeFamilyAgreementNarrative', policy: 'preserve', reason: 'Boolean inclusion control.' },
  { key: 'includeSuccessionNarrative', policy: 'preserve', reason: 'Boolean inclusion control.' },
  { key: 'includeFreshAgreementNarrative', policy: 'preserve', reason: 'Boolean inclusion control.' },
  { key: 'includeAdditionalPaymentNarrative', policy: 'preserve', reason: 'Boolean inclusion control.' },
  { key: 'totalSaleConsideration', policy: 'preserve', reason: 'Numeric rupee amount.' },
  { key: 'advanceReceivedToDate', policy: 'preserve', reason: 'Numeric rupee amount.' },
  { key: 'paymentInstallments', policy: 'preserve', reason: 'Nested row container; only indexed amount-in-words fields are eligible.' },
  { key: 'surveyNumber', policy: 'preserve', reason: 'Survey/land-record identifier.' },
  { key: 'extentDescription', policy: 'preserve', reason: 'Mixed numeric extent and unit; preserve exact text.' },
  { key: 'boundaryEast', policy: 'preserve', reason: 'Legally identifying property boundary text.' },
  { key: 'boundaryWest', policy: 'preserve', reason: 'Legally identifying property boundary text.' },
  { key: 'boundaryNorth', policy: 'preserve', reason: 'Legally identifying property boundary text.' },
  { key: 'boundarySouth', policy: 'preserve', reason: 'Legally identifying property boundary text.' },
  { key: 'requiresEsign', policy: 'preserve', reason: 'Workflow toggle.' },
  { key: 'esignMethod', policy: 'preserve', reason: 'Workflow enum.' },
  { key: 'paymentInstallments__{index}__id', policy: 'preserve', reason: 'Internal repeater-row key; never submitted for translation.' },
  { key: 'paymentInstallments__{index}__paymentMethod', policy: 'preserve', reason: 'Payment-method enum; rendered with approved fixed wording.' },
  { key: 'paymentInstallments__{index}__amount', policy: 'preserve', reason: 'Numeric payment amount.' },
  { key: 'paymentInstallments__{index}__instrumentNumber', policy: 'preserve', reason: 'Cheque/DD/UTR/transaction identifier.' },
  { key: 'paymentInstallments__{index}__date', policy: 'preserve', reason: 'Payment date; display formatting is compiler-owned.' },
  { key: 'paymentInstallments__{index}__bank', policy: 'preserve', reason: 'Bank/branch name; preserve as entered.' },
];

// ─── Release Deed (tpl_release_deed) ─────────────────────────────────────────

/**
 * Release Deed policy matrix.
 *
 * Repeater values are flattened for translation as
 * `releasors__{index}__field`. The compiler keeps dot notation in its
 * `data-field` markers (`releasors.0.field`); getFieldPolicy() normalizes both
 * forms to this metadata pattern.
 */
const RELEASE_DEED_FIELD_METADATA: FieldTranslationMetadata[] = [
  // ── TRANSLITERATE: names and places; semantic identity must not change ────
  { key: 'releasors__{index}__name', policy: 'transliterate', reason: 'Releasor name; render in the target script without semantic translation.' },
  { key: 'releasees__{index}__name', policy: 'transliterate', reason: 'Releasee name; render in the target script without semantic translation.' },
  { key: 'witnesses__{index}__name', policy: 'transliterate', reason: 'Witness name; render in the target script without semantic translation.' },
  { key: 'releasors__{index}__relativeName', policy: 'transliterate', reason: 'Releasor relative name; render in the target script without semantic translation.' },
  { key: 'releasees__{index}__relativeName', policy: 'transliterate', reason: 'Releasee relative name; render in the target script without semantic translation.' },
  { key: 'releaseeName', policy: 'transliterate', reason: 'Releasee name; render in the target script without semantic translation.' },
  { key: 'releaseeRelativeName', policy: 'transliterate', reason: 'Releasee relative name; render in the target script without semantic translation.' },
  { key: 'originalOwnerName', policy: 'transliterate', reason: 'Original owner name; render in the target script without semantic translation.' },
  { key: 'deceasedOwnerName', policy: 'transliterate', reason: 'Deceased owner name; render in the target script without semantic translation.' },
  { key: 'khatadharName', policy: 'transliterate', reason: 'Current khatadhar name; render in the target script without semantic translation.' },
  { key: 'lifeInterestGrantee', policy: 'transliterate', reason: 'Life-interest grantee name; render in the target script without semantic translation.' },
  { key: 'maintenanceBeneficiary', policy: 'transliterate', reason: 'Maintenance beneficiary name; render in the target script without semantic translation.' },
  { key: 'executionCity', policy: 'transliterate', reason: 'Execution city; render in the target script without semantic translation.' },
  { key: 'scheduleCity', policy: 'transliterate', reason: 'Schedule city; render in the target script without semantic translation.' },
  { key: 'executingAuthority', policy: 'transliterate', reason: 'Authority name; render in the target script without semantic translation.' },
  { key: 'subRegistrarOffice', policy: 'transliterate', reason: 'Sub-registrar office name; render in the target script without semantic translation.' },

  // ── TRANSLATE: user-entered narrative and descriptive text ────────────────
  { key: 'releasors__{index}__address', policy: 'translate', reason: 'Releasor residential address; translate descriptive address text.' },
  { key: 'releaseeAddress', policy: 'translate', reason: 'Releasee residential address; translate descriptive address text.' },
  { key: 'releasees__{index}__address', policy: 'translate', reason: 'Releasee residential address; translate descriptive address text.' },
  { key: 'releasors__{index}__secondaryRelation', policy: 'translate', reason: 'Secondary relationship description entered by the user.' },
  { key: 'releasors__{index}__relationshipToReleasee', policy: 'translate', reason: 'Relationship-to-releasee description entered by the user.' },
  { key: 'familyRelationshipNote', policy: 'translate', reason: 'Natural-language family relationship recital.' },
  { key: 'priorInstrumentChallenged', policy: 'translate', reason: 'Natural-language litigation recital.' },
  { key: 'exchangePropertyDescription', policy: 'translate', reason: 'Natural-language exchange-property recital.' },
  { key: 'remainderBeneficiaries', policy: 'translate', reason: 'Natural-language remainder-beneficiary description.' },
  { key: 'lifeInterestDuration', policy: 'translate', reason: 'Natural-language life-interest duration.' },
  { key: 'maintenanceDuration', policy: 'translate', reason: 'Natural-language maintenance duration.' },
  { key: 'propertyDescription', policy: 'translate', reason: 'Natural-language schedule property description.' },
  { key: 'khataMutationBasis', policy: 'translate', reason: 'Natural-language basis for the khata entry.' },

  // ── PRESERVE: dates, identifiers, numbers, controls, and legal tokens ─────
  { key: 'executionDate', policy: 'preserve', reason: 'Date value; display formatting is compiler-owned.' },
  { key: 'releasors__{index}__salutation', policy: 'preserve', reason: 'Controlled salutation token; preserve until approved Kannada mapping exists.' },
  { key: 'releasors__{index}__relationPrefix', policy: 'preserve', reason: 'Controlled S/o/W/o/D/o token; preserve until approved Kannada mapping exists.' },
  { key: 'releasors__{index}__age', policy: 'preserve', reason: 'Numeric age.' },
  { key: 'releaseeSalutation', policy: 'preserve', reason: 'Controlled salutation token; preserve until approved Kannada mapping exists.' },
  { key: 'releasees__{index}__salutation', policy: 'preserve', reason: 'Controlled salutation token; preserve until approved Kannada mapping exists.' },
  { key: 'releaseeRelationPrefix', policy: 'preserve', reason: 'Controlled S/o/W/o/D/o token; preserve until approved Kannada mapping exists.' },
  { key: 'releasees__{index}__relationPrefix', policy: 'preserve', reason: 'Controlled S/o/W/o/D/o token; preserve until approved Kannada mapping exists.' },
  { key: 'releaseeAge', policy: 'preserve', reason: 'Numeric age.' },
  { key: 'releasees__{index}__age', policy: 'preserve', reason: 'Numeric age.' },
  { key: 'acquisitionType', policy: 'preserve', reason: 'Controlled acquisition enum rendered by compiler-owned wording.' },
  { key: 'acquisitionDate', policy: 'preserve', reason: 'Date value; display formatting is compiler-owned.' },
  { key: 'docNumber', policy: 'preserve', reason: 'Registered-document identifier.' },
  { key: 'bookNumber', policy: 'preserve', reason: 'Registration-book identifier.' },
  { key: 'volumeNumber', policy: 'preserve', reason: 'Registration-volume identifier.' },
  { key: 'pageNumbers', policy: 'preserve', reason: 'Registration page reference.' },
  { key: 'registrationDate', policy: 'preserve', reason: 'Date value; display formatting is compiler-owned.' },
  { key: 'hasPriorOwnershipChain', policy: 'preserve', reason: 'Boolean inclusion control.' },
  { key: 'hasOriginalOwnerDeceased', policy: 'preserve', reason: 'Boolean inclusion control.' },
  { key: 'dateOfDeath', policy: 'preserve', reason: 'Date value; display formatting is compiler-owned.' },
  { key: 'modeOfDeath', policy: 'preserve', reason: 'Controlled death-mode enum.' },
  { key: 'hasLitigation', policy: 'preserve', reason: 'Boolean inclusion control.' },
  { key: 'trialCourtName', policy: 'preserve', reason: 'Court name; preserve as a legally identifying proper noun.' },
  { key: 'suitNumber', policy: 'preserve', reason: 'Suit/case identifier.' },
  { key: 'suitDismissalDate', policy: 'preserve', reason: 'Date value; display formatting is compiler-owned.' },
  { key: 'appealNumber', policy: 'preserve', reason: 'Appeal/case identifier.' },
  { key: 'appellateCourtName', policy: 'preserve', reason: 'Court name; preserve as a legally identifying proper noun.' },
  { key: 'mediationReferred', policy: 'preserve', reason: 'Boolean inclusion control.' },
  { key: 'hasPropertyExchange', policy: 'preserve', reason: 'Boolean inclusion control.' },
  { key: 'hasMonetaryConsideration', policy: 'preserve', reason: 'Boolean inclusion control.' },
  { key: 'monetaryAmount', policy: 'preserve', reason: 'Monetary amount; preserve exact entered value.' },
  { key: 'monthlyMaintenance', policy: 'preserve', reason: 'Monetary amount; preserve exact entered value.' },
  { key: 'siteNumber', policy: 'preserve', reason: 'Site/plot identifier.' },
  { key: 'stageBlock', policy: 'preserve', reason: 'Property location identifier.' },
  { key: 'layoutExtension', policy: 'preserve', reason: 'Layout/property identifier.' },
  { key: 'eastWestMeasure', policy: 'preserve', reason: 'Property measurement; preserve exact value and units.' },
  { key: 'northSouthMeasure', policy: 'preserve', reason: 'Property measurement; preserve exact value and units.' },
  { key: 'totalBuiltUpArea', policy: 'preserve', reason: 'Property measurement; preserve exact value and units.' },
  { key: 'boundaryEast', policy: 'preserve', reason: 'Legally identifying boundary text; preserve pending content-owner approval.' },
  { key: 'boundaryWest', policy: 'preserve', reason: 'Legally identifying boundary text; preserve pending content-owner approval.' },
  { key: 'boundaryNorth', policy: 'preserve', reason: 'Legally identifying boundary text; preserve pending content-owner approval.' },
  { key: 'boundarySouth', policy: 'preserve', reason: 'Legally identifying boundary text; preserve pending content-owner approval.' },
  { key: 'includeStampPaper', policy: 'preserve', reason: 'Controlled workflow option.' },
  { key: 'requiresEsign', policy: 'preserve', reason: 'Workflow toggle.' },
  { key: 'esignMethod', policy: 'preserve', reason: 'Workflow enum.' },
  { key: 'releasors__{index}__id', policy: 'preserve', reason: 'Internal repeater-row identifier; never submit for translation.' },
];

// ─── Registry: maps template ID → field metadata list ────────────────────────

const FIELD_METADATA_REGISTRY: Record<string, FieldTranslationMetadata[]> = {
  tpl_house_rental: HOUSE_RENTAL_FIELD_METADATA,
  tpl_agreement_of_sale: AGREEMENT_OF_SALE_FIELD_METADATA,
  tpl_release_deed: RELEASE_DEED_FIELD_METADATA,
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
  if (templateId === 'tpl_agreement_of_sale') {
    const indexedMatch = fieldKey.match(/^paymentInstallments__(\d+)__(.+)$/);
    if (indexedMatch) {
      const patternKey = `paymentInstallments__{index}__${indexedMatch[2]}`;
      return metadata.find((m) => m.key === patternKey)?.policy ?? 'preserve';
    }
  }
  if (templateId === 'tpl_release_deed') {
    const indexedMatch = fieldKey.match(/^releasors__(\d+)__(.+)$/) ?? fieldKey.match(/^releasors\.(\d+)\.(.+)$/);
    if (indexedMatch) {
      const patternKey = `releasors__{index}__${indexedMatch[2]}`;
      return metadata.find((m) => m.key === patternKey)?.policy ?? 'preserve';
    }
  }
  const entry = metadata.find((m) => m.key === fieldKey);
  return entry ? entry.policy : 'preserve';
}

/**
 * Returns true if the field should be translated (policy is 'translate' or
 * 'transliterate') for the given template.
 */
export function isFieldTranslatable(templateId: string, fieldKey: string): boolean {
  if (fieldKey.startsWith('additionalClausesList')) return true;
  const policy = getFieldPolicy(templateId, fieldKey);
  return policy === 'translate' || policy === 'transliterate';
}

/**
 * Normalizes field values (handles strings, JSON array strings like '["Name"]', and JS arrays)
 * so that rawValuesHash calculation is 100% deterministic between translation request and document generation.
 */
export function normalizeFieldValue(value: unknown): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.filter((x) => typeof x === 'string' && x.trim()).join(', ');
        }
      } catch {
        // Fall through
      }
    }
    return trimmed;
  }
  if (Array.isArray(value)) {
    return value.filter((x) => typeof x === 'string' && x.trim()).join(', ');
  }
  return String(value ?? '').trim();
}

/**
 * From a key→value map, returns only the entries that are translatable
 * for the given template and have non-empty normalized string values.
 */
export function filterTranslatableFields(
  templateId: string,
  values: Record<string, unknown>
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, rawVal] of Object.entries(values)) {
    if (isFieldTranslatable(templateId, key)) {
      const normalized = normalizeFieldValue(rawVal);
      if (normalized !== '') {
        result[key] = normalized;
      }
    }
  }

  // Ensure derived name fields exist if landlords/tenants arrays exist
  if (!result.landlordName && result.landlords) {
    result.landlordName = result.landlords;
  } else if (!result.landlordName && values.landlords) {
    const norm = normalizeFieldValue(values.landlords);
    if (norm) result.landlordName = norm;
  }

  if (!result.tenantName && result.tenants) {
    result.tenantName = result.tenants;
  } else if (!result.tenantName && values.tenants) {
    const norm = normalizeFieldValue(values.tenants);
    if (norm) result.tenantName = norm;
  }

  // Handle additionalClausesList items as additionalClausesList__0, additionalClausesList__1, etc.
  let clauses: string[] = [];
  if (Array.isArray(values.additionalClausesList)) {
    clauses = (values.additionalClausesList as string[]).filter(x => typeof x === 'string' && x.trim());
  } else if (typeof values.additionalClausesList === 'string' && (values.additionalClausesList as string).trim()) {
    try {
      const parsed = JSON.parse((values.additionalClausesList as string).trim());
      if (Array.isArray(parsed)) {
        clauses = parsed.filter(x => typeof x === 'string' && x.trim());
      }
    } catch {
      // ignore
    }
  }
  clauses.forEach((c, idx) => {
    if (c.trim()) {
      result[`additionalClausesList__${idx}`] = c.trim();
    }
  });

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
