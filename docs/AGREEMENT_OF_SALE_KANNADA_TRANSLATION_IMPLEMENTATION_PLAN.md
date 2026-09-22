# Agreement of Sale Kannada Translation — Implementation Plan

**Status:** Plan only. No application code has been changed. Implementation must wait for review of this plan and approval of the Kannada legal boilerplate.

## Objective and scope

Add Kannada generation to the existing Agreement of Sale wizard (`tpl_agreement_of_sale`) by reusing the bilingual behavior already used by the Residential Rental Agreement wizard (`tpl_house_rental`). The language selector, translation status, failure behavior, live preview, save flow, translation snapshot validation, and PDF rendering should follow House Rental's established path. Agreement of Sale's existing five steps and its domain-specific fields remain Agreement of Sale fields.

“UI everything must be same” is treated as a full wizard-shell parity requirement: use House Rental as the visual and interaction reference for the header/toolbars, step navigation and progress, form/preview split, preview controls, translation status, and save/loading feedback. Keep Agreement of Sale's five domain-specific steps, fields, validation, and payment repeater; adapt their presentation to the House Rental shell. Do not change House Rental itself.

Do not change House Rental behavior or any other bilingual template.

## Phase 0 — House Rental bilingual trace

### 1. Language selector and flow

- `src/components/agreements/HouseRentalWizard.tsx`, `HouseRentalWizard`: owns `language` state, initially `DocumentLanguage.EN`, and renders the English/Kannada selector in the wizard toolbar.
- The component passes `language`, `templateId`, `templateVersion`, and raw wizard `fieldValues` to `useTranslatedDocumentValues`.
- The same `language` and returned `translatedValues` go into `compileHouseAgreementWithCustomVariables`; save passes the language and translation snapshot metadata to `generateDocument`.
- `shared/localization/types.ts` defines `DocumentLanguage.EN` / `DocumentLanguage.KN` and the displayed labels.

### 2. Field policy and actual behavior

- `shared/localization/fieldMetadata.ts`: `getFieldPolicy`, `isFieldTranslatable`, and `filterTranslatableFields` implement the policy registry. Unknown template fields fail closed to `preserve`.
- `preserve` fields are filtered out before provider translation; they are not sent in the translation payload.
- `translate` fields are sent to the translation provider.
- The type also has `transliterate`, but the code comment says it is reserved for future use. `isFieldTranslatable` treats it exactly like `translate`; there is no distinct transliteration-only operation.
- House Rental classifies names and place names as `translate` with comments that the expected result is transliteration. It also classifies its free-text addresses and narrative fields as `translate`, and dates, amounts, identifiers, enums, and toggles as `preserve`.
- `additionalClausesList` is explicitly flattened into indexed field keys by `filterTranslatableFields`; unknown array/object values do not get a general flattening treatment.

### 3. Translation service, provider, and failure behavior

- `server/src/routes/translation.routes.ts` exposes `POST /api/translation/translate`. Provider selection is Google Cloud Translation first, then Gemini, then MyMemory, then NoOp when no credentials are configured.
- `server/src/services/translation/translation.service.ts`, `TranslationService.translateFields`, filters input through `filterTranslatableFields`, checks a server in-memory cache, batches cache misses, and produces a snapshot. The provider receives only translatable field text; the field policy is not passed as a separate instruction.
- Google Cloud Translation and MyMemory translate the supplied texts directly. Gemini's `GeminiTranslationProvider.translateBatch` asks for a JSON array with one translated result per input, in the same order. None of these calls has a special transliteration policy.
- On provider failure, the service fills failed values with the originals and marks the snapshot failed. The hook treats that status as failed and blocks generation. A missing provider can return HTTP 503 unless the NoOp override is enabled.

### 4. Hook, cache, preview application

- `src/hooks/useTranslatedDocumentValues.ts`, `useTranslatedDocumentValues`, filters fields, debounces requests by 800 ms, cancels superseded requests, and calls the translation route. The hook keeps translated values and snapshot metadata in component state; its source does not implement a browser-side translation cache.
- The server service has an in-memory text cache. Translated values are resolved in `src/utils/HouseAgreementCompiler.ts`, `compileHouseAgreement`, through `tval`; the compiler remains synchronous and does not call a provider.
- House Rental recompiles the live preview when state, language, version, or translated values change. The UI displays translating, translated, and error status. Save is blocked while translation is loading or failed.

### 5. Static legal wording

- House Rental's fixed clauses are not translated at runtime. Approved English and Kannada strings live in `shared/localization/houseRental.ts` in `HOUSE_RENTAL_TRANSLATIONS`, and `getHouseRentalStrings` resolves the version/language map.
- `compileHouseAgreement` inserts those fixed strings and uses `translatedValues` only for eligible dynamic values.
- The Agreement of Sale localization registry currently has no `tpl_agreement_of_sale` entry or Kannada variant. Its static legal wording is in `src/templates/agreement-of-sale/agreement-of-sale.html` and is compiled by `src/utils/AgreementOfSaleCompiler.ts`.

### 6. Translation snapshot and save/reopen

- `TranslationService.buildSnapshot` produces metadata: snapshot ID, language, template ID/version, hash of raw translatable values, provider, timestamp, and status. The snapshot does **not** contain the translated text.
- House Rental passes snapshot metadata to `generateDocument`. `server/src/services/documents.service.ts`, `generateDocument`, requires it for non-English generation and verifies language, template, version, and the hash of filtered translatable variables.
- The Kannada HTML itself is the saved document content. The server persists the generated content, raw variables, and document language; the saved HTML therefore carries the translation used at generation time. `getDocument` returns/sanitizes the saved canonical HTML when the document is reopened. Reopen does not need to translate the fields again.
- The existing Agreement of Sale wizard currently sends language `en`, does not use the hook, and does not pass a translation snapshot.

### 7. Preview, PDF, Kannada font, and environment limit

- House Rental's live preview is browser HTML. Agreement of Sale also previews compiled HTML in an iframe.
- PDF generation uses `server/src/services/pdf.service.ts`, `generatePdfFromHtml`, with Puppeteer and Chromium (`@sparticuz/chromium` in the Render/Linux path). For `kn`, it injects `Noto Sans Kannada` regular and bold `@font-face` declarations.
- `server/assets/fonts/NotoSansKannada-Regular.ttf` and `server/assets/fonts/NotoSansKannada-Bold.ttf` are present in the local workspace. The PDF service checks several runtime paths for those files.
- The client preview does not currently show a bundled Kannada font declaration in the Agreement of Sale template; preview glyph rendering therefore depends on the viewer's installed fonts unless a client font is added. The actual deployed Render runtime and a production Kannada PDF have not been inspected from this workspace. These require a rendered artifact after implementation/deployment; source presence alone is not proof of deployment font availability.

### Phase 0 evidence commands and observed results

Commands used during this trace included:

```text
rg -n "language|useTranslatedDocumentValues|translationSnapshot" src/components/agreements/HouseRentalWizard.tsx src/hooks/useTranslatedDocumentValues.ts
rg -n "translate|preserve|transliterate|filterTranslatableFields|additionalClausesList" shared/localization/fieldMetadata.ts server/src/services/translation/translation.service.ts
rg -n "getHouseRentalStrings|HOUSE_RENTAL_TRANSLATIONS|const KN" shared/localization/houseRental.ts src/utils/HouseAgreementCompiler.ts
rg -n "translationSnapshot|if \(data.language|generatePdfFromHtml|NotoSansKannada" server/src/services/documents.service.ts server/src/services/pdf.service.ts
rg -n "tpl_agreement_of_sale|agreement.of.sale" shared/localization
```

Observed source results: House Rental has a language state and hook; Agreement of Sale has no matching localization registry entry; the shared policy code has only an indexed special case for `additionalClausesList`; the PDF service has Kannada font injection and the two font files are present locally.

## Phase 1 — Proposed Agreement of Sale field policies

Use the exact state keys in `src/types/agreementOfSaleWizardTypes.ts`. Policies apply to raw input values before rendering. Generated legal labels and derived strings should be rendered from the approved localized template, not submitted as AI-translation fields.

| Wizard fields | Proposed policy | Handling |
|---|---|---|
| `executionDate` | preserve | Keep the entered date/reference value intact; localize surrounding wording in the Kannada template. |
| `executionCity` | translate | Follow House Rental's `signingCity` precedent; review the Kannada script form. |
| `vendorSalutation`, `purchaserSalutation` | preserve | Controlled `Sri.` / `Smt.` values; map to approved Kannada honorifics in the localized renderer. |
| `vendorName`, `purchaserName`, `vendorRelativeName`, `purchaserRelativeName` | translate | Follow House Rental's actual name policy; provider output is expected to render the name in Kannada script. This is not a distinct transliteration guarantee. |
| `vendorRelationPrefix`, `purchaserRelationPrefix` | preserve | Controlled `S/o`, `W/o`, `D/o`, `C/o` tokens; map through an approved Kannada renderer table. |
| `vendorAge`, `purchaserAge` | preserve | Numeric values. |
| `vendorPronoun`, `purchaserPronoun` | translate | These affect sentence meaning and need Kannada equivalents; validate output against the clause context. |
| `vendorAddress`, `purchaserAddress`, `witness1Address`, `witness2Address` | translate | Match House Rental's explicit address policy. Review names/numbers embedded in addresses. |
| `includePropertyOwnershipNarrative`, `includeTitleAcquisitionNarrative`, `includePriorAgreementNarrative`, `includeExtendedAgreementNarrative`, `includeFamilyAgreementNarrative`, `includeSuccessionNarrative`, `includeFreshAgreementNarrative`, `includeAdditionalPaymentNarrative` | preserve | Boolean inclusion controls; never submit for translation. |
| `propertyOwnershipNarrative` | preserve | Hidden and compiler-generated from schedule fields; it should not be sent as a blank or stale user narrative. Kannada version is composed from approved static wording plus localized/transliterated property values. |
| `titleAcquisitionNarrative`, `priorAgreementNarrative`, `extendedAgreementNarrative`, `familyAgreementNarrative`, `successionNarrative`, `freshAgreementNarrative`, `additionalPaymentNarrative` | translate | User-entered legal recital text; preserve the raw English source and apply the translated value only in generated Kannada HTML. |
| `totalSaleConsideration`, `advanceReceivedToDate` | preserve | Numeric currency amounts; render the amount numerically without changing the value. |
| `totalSaleConsiderationInWords`, `advanceReceivedInWords` | translate | Natural-language amount text; compare it against the numeric value before signing. |
| `surveyNumber` | preserve | Survey/record identifier. |
| `extentDescription` | preserve | Mixed numeric area/unit string; retain exactly as entered and localize the surrounding legal labels. |
| `village`, `hobli`, `taluk`, `district` | translate | Follow House Rental's place-name/address precedent; check proper-name rendering. |
| `boundaryEast`, `boundaryWest`, `boundaryNorth`, `boundarySouth` | translate | Free-text boundary descriptions. The compiler supplies Kannada direction/boilerplate labels; only user-entered boundary text goes through the field policy. |
| `witness1Name`, `witness2Name` | translate | Follow House Rental's actual party-name policy; review each rendered name. |
| `requiresEsign`, `esignMethod` | preserve | Workflow controls, not document prose. |
| `paymentInstallments[].amount` | preserve | Numeric currency value. |
| `paymentInstallments[].amountInWords` | translate | Natural-language amount text; send as indexed synthetic fields such as `paymentInstallments__0__amountInWords`. |
| `paymentInstallments[].instrumentNumber`, `paymentInstallments[].date`, `paymentInstallments[].bank`, `paymentInstallments[].paymentMethod` | preserve | Cheque/DD/UTR identifiers, dates, institution names, and method enum; the renderer localizes the static method wording. |

### Policy/architecture caveats to approve

1. House Rental marks names as `translate`, despite comments describing expected transliteration. The current `transliterate` policy is behaviorally identical. This plan follows the real House Rental behavior and does not claim provider-enforced transliteration. If strict transliteration-only behavior is required, that needs a separately scoped shared translation change and must be reviewed before implementation.
2. `paymentInstallments` is an array of objects. The existing shared filter only expands House Rental's string list. Correct Kannada translation of installment `amountInWords` needs an Agreement-of-Sale-specific flattening adapter and narrowly guarded indexed policy support. The adapter must include the same synthetic raw values in the request and saved variables so server snapshot hashing matches; all other installment members remain excluded/preserved. This is the smallest needed shared-path extension and must not change House Rental's behavior.
3. `scheduleDescription`, auto-generated `propertyOwnershipNarrative`, amount display strings, boundary labels, payment-method wording, and pronoun-specific boilerplate are compiler-derived. They must be composed by the Kannada renderer from approved strings and translated input fields. Do not send a pre-composed legal paragraph to the provider and risk translating numbers or identifiers.

## Phase 2 — Static Kannada legal wording decision

Follow House Rental's pre-translated static-text approach. Add a Kannada Agreement of Sale HTML/template variant or a versioned localization map that preserves every field marker, optional `WHEREAS` insertion point, CSS class, page geometry, and preview-sync `data-field` marker used by `AgreementOfSaleCompiler`.

The fixed clauses are legal content. A qualified reviewer must supply or approve the Kannada wording for the full Agreement of Sale, including headings, recitals, operative clauses, schedule labels, signing text, and payment descriptions. Runtime AI translation of fixed clauses is not planned. The reviewer must also approve the Kannada honorific, relation-prefix, direction, payment-method, and pronoun wording tables.

**Gate:** no implementation of static Kannada clauses until the approved text is available. Record the approved source/version alongside the template translation map.

## Phase 3 — Planned implementation

1. Add a `tpl_agreement_of_sale` field metadata list with the Phase 1 policies. Unknown fields remain `preserve`.
2. Add a narrow indexed-payment adapter for `paymentInstallments__{index}__amountInWords`. Keep amounts, payment method, bank, date, and instrument reference out of the translation payload. Include the flattened raw keys in `generateDocument` variables so the existing server snapshot hash validates the same inputs.
3. Update `AgreementOfSaleWizard` to own `DocumentLanguage`, call `useTranslatedDocumentValues` with `tpl_agreement_of_sale`, and align the complete wizard shell with House Rental's UI: header/toolbars, step navigation/progress, form/preview split, preview toggle/status, and save/loading feedback. Keep Agreement-specific fields, five-step sequence, validation, and payment repeater. Add the same language selector and translation status/retry/loading/failure interactions as House Rental, and block saving while translation is pending or failed.
4. Update `AgreementOfSaleCompiler` to accept `language` and `translatedValues`; resolve only fields allowed by the Agreement of Sale policy. Render the approved Kannada static variant and dynamic values while keeping numeric/reference fields intact. Localize compiler-generated text (including the generated ownership recital, schedule description, payment labels, and boundaries) without translating a whole pre-composed paragraph.
5. Save the compiled Kannada HTML, `language: 'kn'`, translation snapshot, and the indexed raw values through the existing `generateDocument` API. Confirm the current document schema and API path need no schema migration.
6. Do not edit House Rental's translation files, compiler, fields, route, or existing metadata.

## Phase 4 — Verification plan

1. Run `npx tsc --noEmit` as required by the master prompt.
2. Exercise all five Agreement of Sale steps with realistic English input, switch to Kannada, and capture the live preview. Confirm field-by-field that names/places are rendered as expected, narrative fields translate, amounts/identifiers/dates remain unchanged, nested installment words translate, and all labels/clauses use approved Kannada text.
3. Save the Kannada document and reopen it. Confirm the saved HTML is reused and no translation request fires merely on reopen. Confirm the document language and generated content survive reload.
4. Download the Kannada PDF using the existing documents PDF route; inspect the actual glyphs, shaping, page breaks, line wrapping, signatures, boundaries, and font embedding. Confirm the deployed runtime can resolve both Noto Sans Kannada files; local file presence is not enough.
5. Switch to English and compare against the current Agreement of Sale output. Confirm English text, input behavior, preview sync, save, and PDF layout remain unchanged.
6. Re-run the House Rental English/Kannada path to confirm this feature did not affect it.
7. Keep the generated screenshots/PDF and concrete command outputs with the phase report. Report any deployment-only checks that cannot be completed locally.

## Current gate and environment limits

- This deliverable is an implementation plan only; no code or database state was modified.
- Phase 0 trace is complete. The policy matrix and static-text approach above are proposals for review, not approved legal content.
- Review this plan and provide approved Kannada legal wording before implementation begins. The UI plan assumes full House Rental wizard-shell parity while retaining Agreement of Sale's domain-specific steps and controls.
- The source and Kannada font assets can be inspected locally. Production PDF font availability and visual quality can only be confirmed with an actual generated artifact in the deployed environment.

