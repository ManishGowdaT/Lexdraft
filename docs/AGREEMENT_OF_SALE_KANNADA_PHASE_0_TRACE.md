# Agreement of Sale Kannada Translation — Phase 0 Trace

**Phase:** 0 of the attached Master Prompt  
**Result:** Source trace complete; no code or database was changed.  
**Next gate:** Stop for user review. Phase 1 has not started.

## 1. Language selector and end-to-end flow

`src/components/agreements/HouseRentalWizard.tsx` component `HouseRentalWizard` owns `language`, initially `DocumentLanguage.EN` (line 527). It passes the language, template ID/version, and raw state to `useTranslatedDocumentValues` (around lines 532–550). Its toolbar renders English and Kannada options (around lines 931–940).

The same component calls `compileHouseAgreementWithCustomVariables(state, customVariables, language, version, translatedValues)` to produce the live HTML (around lines 703–710). Saving calls `generateDocument` with the selected language and returned snapshot (around lines 867–883). Before save it blocks while translation is loading or failed (around line 851 and nearby validation).

## 2. Field metadata and policy behavior

`shared/localization/fieldMetadata.ts` contains the House Rental registry and policy helpers:

- `getFieldPolicy(templateId, fieldKey)` returns the explicit entry and otherwise defaults to `preserve` (around line 156).
- `isFieldTranslatable` returns true for both `translate` and `transliterate`; `preserve` is false (around line 170).
- `filterTranslatableFields` sends only non-empty eligible values (around line 205). Therefore `preserve` values are excluded from the provider payload rather than sent with “do not translate” instructions.
- `transliterate` is explicitly marked “reserved for future use; currently treated same as translate.” It does not invoke a separate transliteration operation.
- House Rental's names and place names (`landlords`, `tenants`, `landlordName`, `tenantName`, `signingCity`) are classified as `translate`, with rationale comments that the desired rendering is transliteration. Addresses and descriptive fields are also translated. Amounts, dates, phones, identifiers, enums, and yes/no controls are preserved.
- The only indexed object expansion in the shared filter is for `additionalClausesList`, which is converted to keys like `additionalClausesList__0` (around lines 234–250). There is no general flattening for arrays of objects.

**Implication for Agreement of Sale:** its `paymentInstallments` is an array of objects. Passing the raw array through the current hook will not translate a nested `amountInWords` field correctly. That limitation must be handled explicitly in a later, approved phase; it is not solved by the existing House Rental path.

## 3. Translation request, provider instruction, and failures

`server/src/routes/translation.routes.ts` registers `POST /translation/translate` and calls `TranslationService.translateFields` with `templateId`, `templateVersion`, `language`, and `fields` (around lines 48–68 and 117–151). Provider selection order is:

1. Google Cloud Translation if `GOOGLE_TRANSLATION_API_KEY` is configured.
2. Gemini if `GEMINI_TRANSLATION_API_KEY` is configured.
3. MyMemory if `MYMEMORY_API_KEY` is configured.
4. NoOp otherwise; the route logs that translation is unavailable, and the service returns HTTP 503 for Kannada unless the NoOp override is enabled.

The active deployed provider cannot be determined from source alone because deployment environment credentials were not inspected.

`TranslationService.translateFields` validates the language, re-applies `filterTranslatableFields`, uses the server cache, and batches cache misses (`server/src/services/translation/translation.service.ts`, around lines 124–224). The cache is in memory, capped at 2,000 entries, with a 60-minute TTL; cache keys hash source text rather than keeping source text in the key.

Policy handling is by filtering before the provider call. Google Cloud Translation receives source text in `q`, `source: 'en'`, target language, and `format: 'text'` (`server/src/services/translation/google.provider.ts`, `GoogleCloudTranslationProvider.translateBatch`). It has no custom legal prompt. Gemini's `GeminiTranslationProvider.translateBatch` prompt asks it to act as a professional legal-document translator, translate each supplied English string to the target language, and return a JSON array in the same order (around lines 347–365). Neither provider receives a `preserve` or `transliterate` instruction because those fields are filtered out or treated as ordinary translatable text first.

If translation throws, the service returns original text for affected fields and marks the snapshot `failed`. The hook treats a non-complete result as failed, does not apply those fallback English strings as Kannada, and exposes `isBlockingGeneration`. The wizard blocks generation on loading/failure. Gemini also retries with its fallback model for a primary-model 429; Google retries configured transient HTTP statuses.

## 4. Hook, cache, and live preview application

`src/hooks/useTranslatedDocumentValues.ts`, `useTranslatedDocumentValues`:

- Filters fields using the metadata registry.
- Waits 800 ms after edits before requesting translations, aborts superseded requests, and has a 15-second request timeout.
- Calls the translation API and stores translated values, translation status, and snapshot metadata in React state.
- Returns `retranslate` for an immediate request. English clears translation state and makes no request.
- Blocks generation when a non-English translation is loading, failed, or has an incomplete snapshot.

It does not contain a client-side translation cache. The server `TranslationService` owns the in-memory cache described above. `src/utils/HouseAgreementCompiler.ts`, `compileHouseAgreement`, uses a local `tval` resolver that applies a returned value only when present and permitted by `isFieldTranslatable`; it makes no external request. The preview is recompiled when input/language/translated values change. The wizard shows translation status in the form/preview UI.

## 5. Fixed legal wording

House Rental's fixed legal wording is pretranslated, not sent to AI during document generation. `shared/localization/houseRental.ts` defines English and Kannada string maps (`EN`, `KN`, `HOUSE_RENTAL_TRANSLATIONS`) and `getHouseRentalStrings(language, templateVersion)`. `compileHouseAgreement` loads that map and uses its fixed strings (`t.docTitle`, clause text, labels, etc.) alongside translated dynamic field values. This is a data map of approved strings, not a second AI translation request.

The target Agreement of Sale currently has only the English static template in `src/templates/agreement-of-sale/agreement-of-sale.html`; `src/utils/AgreementOfSaleCompiler.ts`, `compileAgreementOfSale`, imports and compiles that template. The localization search found no `tpl_agreement_of_sale` mapping under `shared/localization`. Any Kannada fixed legal clauses therefore need a separately approved, pretranslated treatment before implementation.

## 6. Snapshot, persistence, and reopen behavior

`server/src/services/translation/translation.service.ts` defines `TranslationSnapshot` and `buildSnapshot`. Internally it includes a UUID, language, template ID/version, SHA-256 hash of sorted raw translation fields, translated values, provider, timestamp, and status. The route returns translations separately and strips translations from the snapshot metadata sent to the client.

The House Rental component passes the snapshot to `generateDocument`. `server/src/services/documents.service.ts`, `generateDocument`, requires a snapshot for non-English documents and validates language, template ID, resolved template version, and the hash of current translatable values (around lines 488–508). This snapshot is an integrity/provenance check; it is not the saved translation text and is not used to regenerate Kannada when reopening.

The compiled Kannada HTML is persisted as document `content`; the `LegalDocument` schema stores `content` and `language` (`server/prisma/schema.prisma`, `LegalDocument`). House Rental also includes its compiled HTML in `variables.__content__`. `getDocument` returns the saved content and sanitizes it; the Agreement of Sale path has canonical-HTML recovery from `variables.__content__` for older drafts (`server/src/services/documents.service.ts`, around lines 255–365). Thus the saved generated HTML is the stable translated rendering; reopening does not need a new field translation call. The translation snapshot metadata itself is validated at generation time and is not stored as the translated content.

## 7. Save, PDF rendering, fonts, and layout evidence

House Rental saves through `AppContext.generateDocument` and the authenticated document API; the server validates the snapshot, sanitizes compiled HTML, and persists the document language. The PDF endpoint in `server/src/controllers/documents.controller.ts`, `getDocumentPdf`, calls `generatePdfFromHtml(htmlContent, doc.language, pageSetup)` (around line 329).

`server/src/services/pdf.service.ts`, `generatePdfFromHtml`, launches Puppeteer with Chromium; source comments specify `@sparticuz/chromium` for Render/Linux and local Chrome/Edge discovery for Windows. For `language === 'kn'`, the service injects regular/bold `Noto Sans Kannada` font faces and applies that family across document elements (around lines 356–423). Both files exist locally:

```text
server/assets/fonts/NotoSansKannada-Regular.ttf  151,940 bytes
server/assets/fonts/NotoSansKannada-Bold.ttf     156,124 bytes
```

The Agreement of Sale browser template contains UTF-8 metadata and its own English serif CSS (`src/templates/agreement-of-sale/agreement-of-sale.html`, lines 3–10); no `Noto Sans Kannada` declaration was found under `src`. Browser preview therefore depends on fonts available on the user's device unless the app later bundles a browser font.

**What source evidence does not establish:** no live House Rental PDF was generated or compared here. The Kannada PDF service changes the font family for all elements, which can change glyph metrics, line wrapping, and page breaks. Therefore source inspection cannot confirm Kannada alignment is identical to English. The deployed Render container was not inspected, so local font-file presence does not prove the deployed files are present or load successfully. These need an actual Kannada preview/PDF and deployed-runtime check during the later verification phase.

## Agreement of Sale's current bilingual gap

`src/components/agreements/AgreementOfSaleWizard.tsx`, `AgreementOfSaleWizard`, currently compiles with `compileAgreementOfSale(state)` (around line 322) and saves with language `'en'` (around line 418). It has no `useTranslatedDocumentValues` hook or language selector. `src/utils/AgreementOfSaleCompiler.ts`, `compileAgreementOfSaleWithCustomVariables`, currently ignores the language and translated-values arguments. This is the implementation gap; this Phase 0 trace did not change it.

## Evidence commands and observed results

The following searches were run against the checked-out source:

```text
rg -n "const \[language|useTranslatedDocumentValues\(|compileHouseAgreementWithCustomVariables\(|generateDocument\(|Language:" src/components/agreements/HouseRentalWizard.tsx
```

Observed: state at line 527; hook at 541; compiler at 703; save at 867; language selector at 931.

```text
rg -n "transliterate|reserved for future|currently treated|additionalClausesList" shared/localization/fieldMetadata.ts server/src/services/translation/translation.service.ts
```

Observed: transliteration is future-use text; both `translate` and `transliterate` are eligible; indexed expansion is specifically implemented for `additionalClausesList`.

```text
rg -n "const provider =|translationService\.translateFields|CACHE_MAX_SIZE|CACHE_TTL_MS|buildSnapshot\(" server/src/routes/translation.routes.ts server/src/services/translation/translation.service.ts
```

Observed: Google/Gemini/MyMemory/NoOp provider priority; 2,000-entry/60-minute cache constants; translation route calls the service; service builds the snapshot after translation.

```text
rg -n "const KN|HOUSE_RENTAL_TRANSLATIONS|export function getHouseRentalStrings|const tval" shared/localization/houseRental.ts src/utils/HouseAgreementCompiler.ts
```

Observed: Kannada static map at `houseRental.ts` line 170; version/language registry at 326; resolver at 338; compiler resolver at `HouseAgreementCompiler.ts` line 165.

```text
rg -n "translationSnapshot|if \(data.language|export const getDocument|sanitizeAgreementOfSaleHtml|language: langKey" server/src/services/documents.service.ts
```

Observed: non-English snapshot validation is in `generateDocument`; generated content/language are persisted; `getDocument` restores older canonical Agreement of Sale content from the saved `__content__` value when needed.

```text
rg -n "generatePdfFromHtml\(htmlContent, doc.language|export async function generatePdfFromHtml|NotoSansKannada|fontStyles" server/src/controllers/documents.controller.ts server/src/services/pdf.service.ts
```

Observed: document PDF route supplies `doc.language`; PDF service injects the Kannada regular/bold font faces. A filesystem check confirmed both font assets are present locally.

## Environment limitations

- This was a source/local-filesystem audit only. No authenticated live product session, generated Kannada preview, or production Render shell was available for this Phase 0 run.
- The active translation provider depends on deployed secrets and could not be identified from source.
- The availability/load of Kannada fonts in the production container and in end-user browsers is unverified.
- English/Kannada pagination and alignment equivalence is unverified and must be assessed from actual rendered PDFs.

## Phase 0 stop

The seven requested source traces are documented. Stop here for user review. Do not begin the field-by-field Agreement of Sale audit (Phase 1) until the user reviews this trace.

