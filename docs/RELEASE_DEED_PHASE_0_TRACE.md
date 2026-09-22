# Release Deed — Phase 0 Trace

**Status:** Complete for review. No application code was changed during this phase.

**Scope:** Trace the existing House Rental bilingual translation pipeline and click-to-scroll pipeline end to end, then compare those seams with the current Release Deed implementation. This is the prerequisite audit for adding Kannada translation and reliable preview auto-scroll to the Release Deed template.

**Audit date:** 2026-09-22

## 1. Baseline and change boundary

The audit was performed on branch `feature/client-review`. The worktree already contains unrelated Agreement of Sale and document-guide changes. Those changes were preserved. Phase 0 added only this documentation artifact.

The existing implementation plan is [RELEASE_DEED_KANNADA_AUTO_SCROLL_IMPLEMENTATION_PLAN.md](C:\Users\Manish gowda\OneDrive\Desktop\LexDraft\docs\RELEASE_DEED_KANNADA_AUTO_SCROLL_IMPLEMENTATION_PLAN.md).

## 2. House Rental Kannada translation trace

### 2.1 User language selection and wizard boundary

`src/components/agreements/HouseRentalWizard.tsx` owns the House Rental language state. It initializes `language` to `DocumentLanguage.EN`, selects the template/version, and passes the current wizard state into `useTranslatedDocumentValues` with:

- `templateId: 'tpl_house_rental'`
- the selected template version, or `latest`
- the selected `DocumentLanguage`
- the wizard state as the field-value map

The same wizard compiles the preview with `compileHouseAgreementWithCustomVariables(state, customVariables, language, version, translatedValues)`. Save is blocked while translation is loading or failed. On save it serializes the wizard state together with `__content__`, then calls `generateDocument` with the selected version, language, and the translation snapshot metadata.

`src/components/generation/DocumentGenerator.tsx` also contains a language selector and uses the translation hook for House Rental generation. The audited Release Deed path does not enter this component; it has its own wizard save path.

### 2.2 Hook, debounce, request, and frontend blocking

`src/hooks/useTranslatedDocumentValues.ts` is the frontend orchestration layer.

1. English or a disabled hook clears translated values and returns an idle state.
2. For a non-English language it filters the current values through `filterTranslatableFields`.
3. It debounces changes by 800 ms and sends an authenticated `POST /translation/translate` request through `src/services/api.ts`.
4. The request includes `language`, `templateId`, `templateVersion`, and the filtered `fields` object.
5. A 15-second abort timeout protects the request.
6. A complete response becomes `translatedValues` and `translationStatus: ready`.
7. A provider/network failure clears the translated values and becomes `failed`.
8. `isBlockingGeneration` remains true for non-English generation while translation is loading, failed, or has an incomplete snapshot.

The hook exposes `snapshot` and `retranslate`, so the generated document can carry the exact translation evidence used for compilation rather than silently translating again during save.

### 2.3 Field policy and fail-closed behavior

`shared/localization/fieldMetadata.ts` defines the policy registry and field filtering rules.

- `translate` means natural-language translation.
- `preserve` means verbatim retention for values such as numbers, dates, identifiers, contact values, and controlled options.
- `transliterate` is intended for script conversion without semantic translation, but the current implementation treats it the same as `translate`; it is marked as a future-use policy.
- Unknown fields fail closed to preservation.

The House Rental registry marks natural-language fields and addresses as translatable. Names and cities are currently marked `translate` with reasons describing transliteration, so the present system does not provide a distinct transliteration provider path. Numeric/date/identifier/enum/boolean fields are preserved. Indexed Agreement of Sale payment keys have explicit normalization; House Rental derived names and additional-clause keys are added by the field filter.

`isFieldTranslatable` and `filterTranslatableFields` are shared by the client hook and server translation service. This keeps the set of fields sent to the provider and the set hashed into the snapshot aligned.

### 2.4 Server route, provider selection, prompt, and fallback

`server/src/routes/translation.routes.ts` mounts `POST /api/translation/translate` and applies authentication plus translation rate limiting. It validates the language, template id/version, and field count/value length before calling the service.

Provider selection is in the same route module, in this priority order:

1. `GOOGLE_TRANSLATION_API_KEY` → Google Cloud Translation provider.
2. `GEMINI_TRANSLATION_API_KEY` → Gemini provider.
3. `MYMEMORY_API_KEY` → MyMemory provider.
4. No credentials → `NoOpTranslationProvider`.

`server/src/services/translation/translation.service.ts` applies the shared field filter, hashes the raw filtered values, checks a 60-minute/2,000-entry cache, and batches provider calls. Non-English NoOp translation is blocked unless `ALLOW_NOOP_TRANSLATION=true`. Provider failure falls back to the raw values but marks the snapshot `failed`; the frontend therefore blocks generation rather than treating an unverified fallback as a successful Kannada document.

The Gemini implementation in `server/src/services/translation/google.provider.ts` uses a legal-document prompt that requests one Kannada translation per input string and a JSON array in the same order. It has a primary/fallback model path and JSON parsing fallback. Google Cloud Translation has bounded retries; MyMemory returns the source value on provider error. These provider-specific fallbacks are represented in snapshot status/provider metadata and are not a substitute for a complete approved translation.

### 2.5 Static boilerplate strategy

House Rental static text is not sent through the field-by-field provider. `shared/localization/houseRental.ts` contains version-aware English and Kannada static strings. `src/utils/HouseAgreementCompiler.ts` selects those strings through `getHouseRentalStrings`, while dynamic values come from `translatedValues` only when their field policy allows it.

`src/utils/HouseAgreementCompiler.ts` keeps the compiler pure and synchronous. It wraps dynamic values with `data-field` markers, emits `<html lang="...">`, and combines the translated dynamic values with the selected static language dictionary.

Agreement of Sale provides the stronger current precedent for approved static content: `shared/localization/agreementOfSale.ts` gates Kannada static HTML/content through an approved-content registry before the wizard allows Kannada compilation. There is currently no corresponding Release Deed Kannada static dictionary, approved Kannada template file, or Release Deed translation registry.

### 2.6 Snapshot, save, reopen, and download path

The server creates a `TranslationSnapshot` in `translation.service.ts` containing `snapshotId`, language, template id/version, the SHA-256 hash of filtered raw values, provider, timestamp, status, and translations. The route returns translations plus snapshot metadata to the client.

`server/src/services/documents.service.ts` validates a non-English snapshot before generation:

- snapshot language must match the request;
- snapshot template id and effective version must match;
- the current filtered variables hash must equal `rawValuesHash`.

The generated `LegalDocument` and each `DocumentVersion` store `content`, `variables`, `language`, and version metadata through `server/src/repositories/documents.repository.ts`. For canonical guided documents, `src/components/editor/LegalDocumentEditor.tsx` reloads the saved canonical HTML rather than retranslating live values. Release Deed save/reopen therefore needs its canonical `__content__` to already contain the selected language; the current Release Deed wizard always saves English content.

For HTML documents, `server/src/controllers/documents.controller.ts` selects the latest version/content and calls `generatePdfFromHtml(htmlContent, doc.language, pageSetup)`. `server/src/services/pdf.service.ts` injects Noto Sans Kannada regular/bold when the document language is Kannada, then renders through Puppeteer/Chromium. The local audit confirmed:

- `server/assets/fonts/NotoSansKannada-Regular.ttf` exists;
- `server/assets/fonts/NotoSansKannada-Bold.ttf` exists;
- Google Chrome exists at `C:\Program Files\Google\Chrome\Application\chrome.exe`;
- 32-bit Edge also exists at `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`.

## 3. House Rental click-to-scroll trace

### 3.1 Focus trigger and outbound message

`src/components/agreements/HouseRentalWizard.tsx` connects `QuestionRenderer` focus events to `scrollToFieldInPreview`. That helper stores the last focused field and posts this message to the preview iframe:

```text
{
  type: 'lexdraft-scroll-to',
  targetId,
  targetText,
  fieldKey,
  smooth,
  flash
}
```

The field map supplies section ids/text for governing law, term, parties, signatures, and custom-variable insertion targets. Validation navigation only scrolls the left question panel; preview scrolling is driven by field focus.

### 3.2 Iframe receiver and fallback resolution

The receiver is embedded by `src/utils/HouseAgreementCompiler.ts`. It listens for `message` events where `event.data.type === 'lexdraft-scroll-to'`, persists the target in `sessionStorage`, and resolves the target in this order:

1. Find the target section by `targetId`, `data-section`, `sec-*`, or `clause-*`, then find its `[data-field=fieldKey]` child.
2. Search globally for `[data-field=fieldKey]`.
3. Resolve the section or id from `targetId`.
4. Search visible semantic classes (`.section-heading`, `.clause`, `.preamble-this`, `.party-name`, `.draft-var`) for `targetText`.

The receiver restores the active target or prior scroll position on DOM ready, load, and delayed retries. Manual user scrolling clears the active target and stores the current scroll position.

### 3.3 Highlight and multi-occurrence behavior

When a field key resolves, every matching `[data-field=fieldKey]` occurrence is highlighted. The receiver clears the prior `.draft-var-active`, adds the active class, and flashes a light blue background for 1,200 ms. It scrolls the relevant semantic parent into a comfortable viewport position, using smooth scrolling by default unless `smooth: false` is supplied.

This means a repeated field, such as a party name used in more than one clause/signature location, can highlight all matching occurrences. The House Rental wizard itself has no Release Deed-style repeater in the audited path, so repeater-specific indexed-field behavior still needs an explicit Release Deed decision.

### 3.4 Tab switching

House Rental does not have a verified tab-change preview-scroll effect in its wizard source; its preview scroll is focus-driven. Agreement of Sale has a separate precedent in `src/components/agreements/AgreementOfSaleWizard.tsx`: it maps the active tab to a first preview field and sends a delayed `lexdraft-scroll-to` message after tab changes. That precedent should be reused deliberately for Release Deed rather than assumed to exist globally.

## 4. Release Deed compatibility audit

### 4.1 What already exists

`src/components/agreements/ReleaseDeedWizard.tsx` already provides:

- an iframe preview using `srcDoc`;
- five tabs: parties, title history, consideration, schedule/property, and witnesses/signing;
- a repeater for releasors;
- focus callbacks for text, date, textarea, select, and yes/no fields;
- a `scrollToFieldInPreview` sender that posts `lexdraft-scroll-to` with `fieldKey`, `smooth: true`, and `flash: true`;
- resend of the last focused field on iframe load;
- an iframe-height message handler.

`src/utils/ReleaseDeedCompiler.ts` already emits `data-field` markers for dynamic fields and repeated releasor/signature values. It emits clause `data-section` markers for eight operative clauses. The existing unit tests cover conditional clauses and marker emission.

### 4.2 Missing scroll receiver and tab/repeater seams

The Release Deed compiler's `SCROLL_SCRIPT` currently reports only `lexdraft-iframe-height`. It does not listen for `lexdraft-scroll-to`, resolve target ids/text, restore position, or highlight/flash targets. Therefore the Release Deed wizard's existing sender currently has no in-iframe receiver.

The Release Deed wizard does not currently scroll the preview when a tab changes. Its tab buttons only change the active tab. The releasor repeater has no audited indexed target map or explicit behavior for scrolling to a newly added/edited member. Because the compiler repeats values, a generic field-key lookup could highlight multiple matches, but indexed field keys and occurrence selection need to be specified before implementation.

### 4.3 Missing Kannada seams

The Release Deed wizard currently:

- has no `DocumentLanguage` state or language selector;
- calls `compileReleaseDeed(state)` with no language or translated-value input;
- hardcodes English static headings/clauses in `ReleaseDeedCompiler.ts`;
- sends `generateDocument(..., 'latest', 'en')`;
- sends no translation snapshot;
- has no Release Deed field-policy metadata registration;
- has no Release Deed Kannada static dictionary or approved Kannada content artifact.

The server already knows the `tpl_release_deed` id and can persist canonical guided HTML in `__content__`. It sanitizes Release Deed HTML and stores language/content/version data. That server capability is useful groundwork, but it does not itself translate or localize Release Deed content.

## 5. Baseline verification

The following read-only checks passed before closing Phase 0:

- `npm run typecheck` — passed.
- `npx vitest run tests/unit/ReleaseDeedCompiler.test.ts tests/integration/HouseAgreementCompilerKn.test.ts --reporter=verbose` — 2 test files and 4 tests passed.
- The Kannada integration test successfully generated a non-empty PDF buffer and exercised Noto Sans Kannada font injection.

No UI screenshots were captured because Phase 0 is a source-and-runtime trace and no implementation or browser session was changed. Visual screenshots belong to the later implementation verification phase after Kannada content and Release Deed receiver behavior exist.

## 6. Phase 0 gate

Phase 0 is complete and ready for review. The central implementation boundary is now explicit:

- Translation can reuse the existing hook, policy filter, server route, snapshot validation, document persistence, and Kannada PDF font path.
- Release Deed still needs an explicit field-policy registry, approved static Kannada content strategy, language-aware compiler API, language-aware wizard save path, and snapshot handoff.
- Auto-scroll can reuse the existing `lexdraft-scroll-to` message contract, but Release Deed needs its own iframe receiver plus tab/repeater target mapping.
- Existing worktree changes were not modified.

Stop here for user review. Phase 1 should begin only after approval of the Release Deed field-policy and static-content decisions described in the implementation plan.
