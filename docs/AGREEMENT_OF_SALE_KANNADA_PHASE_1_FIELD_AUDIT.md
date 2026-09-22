# Agreement of Sale Kannada Translation — Phase 1 Field Audit

**Status:** Field-policy matrix approved for Phase 3 wiring after the user's `PROCEED` on 2026-09-21.  
**Note:** The approval accepts the audited policies and documented ambiguities; it does not approve Kannada legal wording.

## Audit basis

`src/types/agreementOfSaleWizardTypes.ts` defines **53 top-level** `AgreementOfSaleWizardState` fields and a nested `PaymentInstallment` with **7 fields**. The Agreement of Sale compiler composes several output values from those inputs; those derived strings are listed separately below and are not additional state fields.

The proposal follows the real House Rental policy behavior from Phase 0:

- `preserve` values are excluded from provider requests; they are not sent with a “do not translate” instruction.
- `translate` values are sent to the configured provider.
- `transliterate` is currently processed the same as `translate`, so it does not ensure script conversion without semantic translation.
- Unknown keys fail closed to `preserve`.
- House Rental classifies names, cities, and addresses as `translate` where the rationale expects Kannada script rendering, while amounts, dates, IDs, and control values are `preserve`.

## Proposed policy for every state field

| State scope | Field | Proposed policy | Rationale / handling |
|---|---|---|---|
| AgreementOfSaleWizardState | `executionDate` | preserve | Keep source date value; format it with Kannada static wording in the compiler. |
| AgreementOfSaleWizardState | `executionCity` | translate | Match House Rental's `signingCity` precedent; review the place-name rendering. |
| AgreementOfSaleWizardState | `vendorSalutation` | preserve | Controlled `Sri.` / `Smt.` value; map to approved Kannada honorific text in the renderer. |
| AgreementOfSaleWizardState | `vendorName` | translate | Match House Rental's actual name policy; provider output is expected to render the name in Kannada script. |
| AgreementOfSaleWizardState | `vendorRelationPrefix` | preserve | Controlled `S/o`, `W/o`, `D/o`, `C/o` token; use an approved Kannada mapping. |
| AgreementOfSaleWizardState | `vendorRelativeName` | translate | Person name; follow House Rental's actual name policy. |
| AgreementOfSaleWizardState | `vendorAge` | preserve | Numeric age. |
| AgreementOfSaleWizardState | `vendorPronoun` | translate | User-entered grammatical value used in legal clauses; Kannada rendering must be reviewed in context. |
| AgreementOfSaleWizardState | `vendorAddress` | translate | Free-text party address; match House Rental's address policy. Check embedded names and numbers. |
| AgreementOfSaleWizardState | `purchaserSalutation` | preserve | Controlled honorific; renderer supplies approved Kannada wording. |
| AgreementOfSaleWizardState | `purchaserName` | translate | Person name; follow House Rental's actual name policy. |
| AgreementOfSaleWizardState | `purchaserRelationPrefix` | preserve | Controlled relationship token; map in the localized renderer. |
| AgreementOfSaleWizardState | `purchaserRelativeName` | translate | Person name; follow House Rental's actual name policy. |
| AgreementOfSaleWizardState | `purchaserAge` | preserve | Numeric age. |
| AgreementOfSaleWizardState | `purchaserPronoun` | translate | User-entered grammatical value used in legal clauses; Kannada rendering must be reviewed in context. |
| AgreementOfSaleWizardState | `purchaserAddress` | translate | Free-text party address; match House Rental's address policy. Check embedded names and numbers. |
| AgreementOfSaleWizardState | `includePropertyOwnershipNarrative` | preserve | Boolean inclusion control; not document prose. |
| AgreementOfSaleWizardState | `propertyOwnershipNarrative` | preserve | Hidden/compiler-derived field; fixed Kannada wording should be composed from approved legal text and translated schedule values. |
| AgreementOfSaleWizardState | `includeTitleAcquisitionNarrative` | preserve | Boolean inclusion control. |
| AgreementOfSaleWizardState | `titleAcquisitionNarrative` | translate | User-entered legal recital. Review any embedded dates, amounts, names, or record references. |
| AgreementOfSaleWizardState | `includePriorAgreementNarrative` | preserve | Boolean inclusion control. |
| AgreementOfSaleWizardState | `priorAgreementNarrative` | translate | User-entered legal recital; likely to contain payment details/references, which require review. |
| AgreementOfSaleWizardState | `includeExtendedAgreementNarrative` | preserve | Boolean inclusion control. |
| AgreementOfSaleWizardState | `extendedAgreementNarrative` | translate | User-entered legal recital; review embedded dates and references. |
| AgreementOfSaleWizardState | `includeFamilyAgreementNarrative` | preserve | Boolean inclusion control. |
| AgreementOfSaleWizardState | `familyAgreementNarrative` | translate | User-entered legal recital; review names and legal references. |
| AgreementOfSaleWizardState | `includeSuccessionNarrative` | preserve | Boolean inclusion control. |
| AgreementOfSaleWizardState | `successionNarrative` | translate | User-entered succession recital; review names, dates, and succession/legal references. |
| AgreementOfSaleWizardState | `includeFreshAgreementNarrative` | preserve | Boolean inclusion control. |
| AgreementOfSaleWizardState | `freshAgreementNarrative` | translate | User-entered legal recital; review embedded references. |
| AgreementOfSaleWizardState | `includeAdditionalPaymentNarrative` | preserve | Boolean inclusion control. |
| AgreementOfSaleWizardState | `additionalPaymentNarrative` | translate | User-entered payment recital; compare all translated figures and payment references with source. |
| AgreementOfSaleWizardState | `totalSaleConsideration` | preserve | Numeric rupee amount. |
| AgreementOfSaleWizardState | `totalSaleConsiderationInWords` | translate | Natural-language amount wording; verify it still agrees with the numeric amount. |
| AgreementOfSaleWizardState | `advanceReceivedToDate` | preserve | Numeric rupee amount. |
| AgreementOfSaleWizardState | `advanceReceivedInWords` | translate | Natural-language amount wording; verify it still agrees with the numeric amount. |
| AgreementOfSaleWizardState | `paymentInstallments` | preserve | Array container; do not stringify or submit the full object list as one translation string. Translate only the nested field listed below. |
| AgreementOfSaleWizardState | `surveyNumber` | preserve | Survey/land-record identifier. |
| AgreementOfSaleWizardState | `extentDescription` | preserve | Mixed numeric extent and unit string; exact preservation protects the described area. Localize surrounding labels separately. |
| AgreementOfSaleWizardState | `village` | translate | Place name; follow House Rental's place-name rendering precedent and review spelling. |
| AgreementOfSaleWizardState | `hobli` | translate | Place name; follow House Rental's place-name rendering precedent and review spelling. |
| AgreementOfSaleWizardState | `taluk` | translate | Place name; follow House Rental's place-name rendering precedent and review spelling. |
| AgreementOfSaleWizardState | `district` | translate | Place name; follow House Rental's place-name rendering precedent and review spelling. |
| AgreementOfSaleWizardState | `boundaryEast` | preserve | Legally identifying free text may contain owners, survey references, or parcel details. Localize the direction/boilerplate outside this value. |
| AgreementOfSaleWizardState | `boundaryWest` | preserve | Legally identifying free text may contain owners, survey references, or parcel details. Localize the direction/boilerplate outside this value. |
| AgreementOfSaleWizardState | `boundaryNorth` | preserve | Legally identifying free text may contain owners, survey references, or parcel details. Localize the direction/boilerplate outside this value. |
| AgreementOfSaleWizardState | `boundarySouth` | preserve | Legally identifying free text may contain owners, survey references, or parcel details. Localize the direction/boilerplate outside this value. |
| AgreementOfSaleWizardState | `witness1Name` | translate | Person name; match House Rental's actual name policy. |
| AgreementOfSaleWizardState | `witness1Address` | translate | Free-text witness address; match House Rental's address policy. Check embedded names and numbers. |
| AgreementOfSaleWizardState | `witness2Name` | translate | Person name; match House Rental's actual name policy. |
| AgreementOfSaleWizardState | `witness2Address` | translate | Free-text witness address; match House Rental's address policy. Check embedded names and numbers. |
| AgreementOfSaleWizardState | `requiresEsign` | preserve | Workflow toggle; not document prose. |
| AgreementOfSaleWizardState | `esignMethod` | preserve | Workflow enum (`aadhaar_mock` / `manual`); not document prose. |
| PaymentInstallment | `id` | preserve | Internal repeater-row key; not document text and never submitted for translation. |
| PaymentInstallment | `paymentMethod` | preserve | Enum (`cheque`, `dd`, `neft`, `cash`); renderer supplies the approved Kannada method wording. |
| PaymentInstallment | `amount` | preserve | Numeric payment amount. |
| PaymentInstallment | `amountInWords` | translate | Natural-language amount; verify it agrees with that row's numeric amount. It needs indexed synthetic field keys because rows are nested. |
| PaymentInstallment | `instrumentNumber` | preserve | Cheque/DD/UTR/transaction identifier. |
| PaymentInstallment | `date` | preserve | Payment date; localize display format separately without changing the date value. |
| PaymentInstallment | `bank` | preserve | Bank/branch proper name; preserve spelling as entered. |

**Coverage:** 53 of 53 top-level state fields and 7 of 7 nested payment fields are listed above.

## Ambiguous fields and explicit decisions

1. **Names and transliteration:** the project prompt's typical policy is `transliterate`; the actual House Rental registry instead marks names as `translate` and explains that the desired output is transliteration. Because the shared implementation has no separate transliteration behavior, this proposal uses `translate` for target names and place names to match the real precedent. The provider may semantically translate a name; that cannot be ruled out by the policy label. If strict transliteration-only behavior is required, it needs a separately approved shared capability.
2. **Narrative recitals:** the seven user-entered recitals are `translate`, following the prompt's natural-language rule. The current system translates whole fields and cannot selectively preserve a date, survey number, cheque ID, amount, or proper name embedded inside a narrative. Such values need explicit review; placeholder protection would be a separate implementation requirement if exact embedded tokens must be guaranteed.
3. **Boundary descriptions:** these are `preserve` because their text can define property ownership boundaries and may mix proper names and record identifiers. Kannada direction phrases should be fixed localized boilerplate around the unchanged boundary value. If automatic Kannada translation of user-entered boundary prose is required, the policy needs a further legal/content decision or the field must be split into safer structured parts.
4. **Amount-in-words fields:** these are `translate`, while numeric values are `preserve`. Numeric and word amounts must be checked together; the translation service does not validate arithmetic or amount equivalence.
5. **Honorifics and relationship prefixes:** these controlled tokens are `preserve` inputs with a proposed deterministic Kannada display map. The Kannada map itself requires approval; it must not be inferred by translating the abbreviation in isolation.
6. **Extent description:** preserve the combined quantity/unit text as entered. This can leave English unit words in a Kannada document; translating it automatically could alter the described area. A structured amount/unit input would be needed for deterministic Kannada units.

## Compiler-derived output — not additional raw-state policies

`src/utils/AgreementOfSaleCompiler.ts` derives output values such as `scheduleDescription`, `totalSaleConsiderationText`, `advanceReceivedText`, `vendorPronounCapitalized`, the auto-generated ownership recital, boundary direction labels, payment prose, and formatted dates. They should not be sent to the field translation endpoint as assembled English prose. The approved Kannada compiler/template should localize fixed words and compose them with eligible translated field values and preserved numbers/references. The hidden `propertyOwnershipNarrative` state value is not the ownership recital's source; `propertyOwnershipWhereas(state)` builds that paragraph from the schedule fields.

## Evidence commands and results

```text
Python extraction from src/types/agreementOfSaleWizardTypes.ts:
PaymentInstallment field_count=7
AgreementOfSaleWizardState field_count=53
```

The extracted keys were cross-checked against `src/config/agreements/agreementOfSaleConfig.ts` (visible questions/toggles) and `src/utils/AgreementOfSaleCompiler.ts` (field rendering, generated narrative, payment formatting). Relevant source locations include:

- `src/types/agreementOfSaleWizardTypes.ts`: `PaymentInstallment` lines 21–29; `AgreementOfSaleWizardState` lines 42–105.
- `src/config/agreements/agreementOfSaleConfig.ts`: Agreement of Sale step/field definitions, including hidden generated `propertyOwnershipNarrative` and the payment repeater.
- `src/utils/AgreementOfSaleCompiler.ts`: `paymentParagraph` / `historicalPaymentSchedule` around lines 46–125; `propertyOwnershipWhereas` around lines 170–187; `fieldValues` around lines 189–214; `compileAgreementOfSale` around line 238.
- `shared/localization/fieldMetadata.ts`: House Rental policies and policy helpers; names use `translate`; `transliterate` shares the same eligibility; only `additionalClausesList` has indexed expansion.

## Environment limitations

- This was a source and type-schema audit; no provider calls, UI edits, generated Kannada content, or legal translations were performed.
- No real Agreement of Sale Kannada wording exists yet to validate these proposed policies against a rendered document.
- A legally qualified reviewer must review translations of recital content and the eventual fixed Kannada clauses. This field-policy audit is not legal approval.

## Phase 1 review

The user proceeded after being asked to review or revise this matrix. The approved policy uses the existing House Rental behavior for names/place names (`translate`, with no separate transliteration-only capability), preserves numeric and legally identifying fields, and translates the listed free-text fields. Phase 2 addresses the separate fixed-text approval requirement.
