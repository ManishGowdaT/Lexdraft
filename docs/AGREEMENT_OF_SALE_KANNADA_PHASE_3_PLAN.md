# Agreement of Sale Kannada Translation — Phase 3 Implementation Plan

**Status:** Phase 3 wiring and the reviewed v1.0 Kannada fixed-text variant are integrated. Kannada compiler preview is enabled; full wizard save/reopen/PDF verification is still pending.  
**Target:** `tpl_agreement_of_sale`  
**Reference:** Residential Rental Agreement bilingual flow (`tpl_house_rental`).

## Objective

Wire the existing Agreement of Sale wizard and compiler into the shared bilingual translation, snapshot, save/reopen, and PDF paths. Match the full House Rental wizard shell and translation interactions while retaining Agreement of Sale's five domain-specific steps, validation, and payment repeater. Do not modify House Rental or other bilingual templates.

## Gate status

The user approved the Phase 1 field-policy matrix and Phase 2 static-text approach by replying `PROCEED` on 2026-09-21. On 2026-09-22, after being asked to approve or correct the Kannada wording draft, the user replied `PROCEED`; this was recorded as approval for implementation. The v1.0 Kannada HTML and phrase bundle are registered in `shared/localization/agreementOfSale.ts`.

The static text registry requires a matching template variant, compiler phrase templates, controlled-token mappings, and approval metadata. Missing or incomplete content fails closed rather than using the English template under a Kannada label.

## Source locations confirmed in Phase 0/1

- `src/components/agreements/AgreementOfSaleWizard.tsx` — `AgreementOfSaleWizard`, current five-step UI, live iframe preview, and English-only `generateDocument` call.
- `src/config/agreements/agreementOfSaleConfig.ts` — state-driven question groups and step labels.
- `src/types/agreementOfSaleWizardTypes.ts` — 53 wizard-state fields plus the 7-field `PaymentInstallment` model.
- `src/utils/AgreementOfSaleCompiler.ts` — `compileAgreementOfSale`, `paymentParagraph`, `historicalPaymentSchedule`, `propertyOwnershipWhereas`, `fieldValues`, and the currently unused bilingual arguments of `compileAgreementOfSaleWithCustomVariables`.
- `src/templates/agreement-of-sale/agreement-of-sale.html` — English fixed legal HTML and layout/preview markers.
- `shared/localization/fieldMetadata.ts` — fail-closed policy registry/filter and current `additionalClausesList` indexed expansion.
- `shared/localization/agreementOfSale.ts` — Agreement-of-Sale-scoped, version-specific approved Kannada content registry and completeness gate.
- `src/utils/agreementOfSaleTranslationValues.ts` — flattens only the approved indexed nested payment `amountInWords` fields for translation and snapshot hashing.
- `src/hooks/useTranslatedDocumentValues.ts` — shared translation request/status/snapshot hook.
- `server/src/routes/translation.routes.ts` and `server/src/services/translation/translation.service.ts` — shared translation request and snapshot creation.
- `server/src/services/documents.service.ts` — non-English snapshot validation and saved content/language persistence.
- `server/src/controllers/documents.controller.ts` and `server/src/services/pdf.service.ts` — language-aware PDF download and Kannada font injection.

## Planned implementation sequence

The following wiring and approved-content bundle are now in place:

- The wizard now has an English/Kannada selector, House Rental-aligned blue styling, translation status, and a blocked Kannada preview message.
- The shared hook is enabled only when the selected version has a complete Kannada content bundle; version `1.0` is now complete.
- Save sends the selected language and matching snapshot metadata, plus the same synthetic payment raw values used by the translation hook. It blocks on missing content, pending/failed translation, missing snapshot, or compiler errors.
- The compiler keeps the English output path and accepts translated values plus approved Kannada templates and generated phrase patterns. Unknown or incomplete approved content throws and is caught as an unavailable preview; English fallback is forbidden.
- `npx tsc --noEmit` passes. A focused Kannada compiler test passes, and a realistic sample HTML preview rendered with Kannada script. Full wizard save/reopen/PDF and deployed-font checks remain pending.

### A. Add Agreement of Sale field metadata

1. Add a `tpl_agreement_of_sale` metadata entry for the Phase 1 approved field policies.
2. Keep all policy lookups fail-closed. Do not add a default-to-translate behavior.
3. Add an Agreement-of-Sale-only indexed policy for `paymentInstallments__{index}__amountInWords`. Do not change the existing `additionalClausesList` behavior.
4. Treat payment row IDs, payment methods, numeric amounts, dates, instrument numbers, and bank names as preserve values. They must not enter provider batches.
5. Add a small Agreement-of-Sale field-flattening adapter that exposes only the approved nested translatable values as stable synthetic keys. Use the same adapter for the hook input and saved variables so the server hash check sees the same raw values.

### B. Add approved static Kannada wording

1. Add a versioned Kannada Agreement of Sale localization/template asset, using the Phase 2 approved wording.
2. Preserve the English and Kannada HTML contract: canonical `data-agreement-template` marker, `data-field` names, optional-WHEREAS placeholders, CSS geometry, title/schedule/signature structure, and iframe height/scroll synchronization hooks.
3. Localize all compiler-owned phrases and labels in that asset/map. Do not send fully composed static legal clauses through the translation API.
4. Add deterministic renderer mappings for approved honorifics, relationship prefixes, payment method labels, direction labels, and any supported pronouns. Keep identifiers and date/amount values intact.
5. Fail closed if Kannada static strings are unavailable for the selected version. Do not silently fall back to English while presenting the document as Kannada.

### C. Connect the wizard to the bilingual service

1. Add `DocumentLanguage` state defaulting to English and resolve the Agreement of Sale template version from the same source used by House Rental; avoid an arbitrary hard-coded version.
2. Call `useTranslatedDocumentValues` with `tpl_agreement_of_sale`, resolved version, current state plus the approved flattened repeater fields, and the selected language.
3. Pass language and translated values to the compiler. Compile the preview from the same values used for save.
4. Match House Rental's complete wizard-shell interaction/visual system: header/toolbars, step navigation/progress, form/preview split, language selector, translation status, retry/loading/error behavior, and save/loading feedback. Keep the Sale-specific five step labels, fields, and repeater.
5. Block save/submit while translation is loading or failed, and require a complete matching snapshot for Kannada generation.

### D. Compile and persist stable Kannada HTML

1. Extend `compileAgreementOfSale` / `compileAgreementOfSaleWithCustomVariables` to accept language and translated values and resolve only fields approved by the Agreement of Sale metadata.
2. Compose derived output safely: date display, `scheduleDescription`, generated ownership recital, amount display strings, payment prose, and boundary lead-ins must use approved Kannada static wording plus eligible values. Do not retranslate assembled paragraphs.
3. Retain HTML escaping and canonical markers so current sanitization and editor/reopen handling continue to recognize the document.
4. Include the same synthetic raw payment fields in request variables and pass the snapshot through the existing `AppContext.generateDocument` API. Save compiled HTML in `__content__`, set document language to `kn`, and let current backend snapshot validation verify the raw values.
5. Do not add a database migration unless implementation inspection shows the existing language/content fields cannot support the feature; the Phase 0 trace indicates they already exist.

### E. Keep House Rental isolated

- No edits to House Rental's wizard, compiler, static translation map, field policies, UI, or save path.
- Any change to shared `fieldMetadata.ts` must be guarded by `tpl_agreement_of_sale` and have tests proving House Rental field filtering is unchanged.
- Reuse the shared hook, route, service, snapshot, and PDF service; do not duplicate those systems.

## Verification planned after implementation

1. Run `npx tsc --noEmit`.
2. Exercise every Agreement of Sale step using representative values. Capture English and Kannada preview screenshots. Check translated narratives and amount words; unchanged numbers, dates, survey/instrument IDs, and bank names; and indexed payment rows.
3. Confirm save is blocked while translation is pending/failed and succeeds only with the matching snapshot.
4. Save and reopen the Kannada document. Confirm the persisted compiled HTML is reused and no new translation request is made just by reopening.
5. Download a Kannada PDF and inspect actual Kannada glyphs, shaping, page breaks, wrapping, alignment, and font embedding. Check the deployed runtime can find both Noto Sans Kannada font files; local file presence is insufficient.
6. Verify English Agreement of Sale output is unchanged and run House Rental English/Kannada regression checks.
7. Record screenshots and concrete command/test output. Do not claim English/Kannada layout equivalence without inspecting rendered artifacts.

## Environment and implementation limits

- Source code was changed for the Phase 3 implementation.
- `npx tsc --noEmit` passed.
- The app requires the selected template version to match a registered Kannada bundle. The wizard uses `1.0` when no template record is loaded; a different active version needs its own reviewed bundle.
- The local browser session reached the sign-in screen, and no backend listener was available, so the actual authenticated wizard, translation API, save/reopen snapshot behavior, and PDF route could not be exercised here.
- The focused Agreement of Sale compiler and persistence suites pass (8 tests). The `requiresEsign` test mapping was corrected because that checkbox controls the signature workflow and is not rendered as agreement text.
- `npm run build` reaches TypeScript build checks but remains blocked by existing errors in `MortgageDeedWizard.tsx` and `TrustDeedWizard.tsx`.
- Production Render font availability and visual PDF parity require a deployed/generated PDF and are not established by local source inspection.

## Gate

The v1.0 Kannada live compiler output is enabled with the user-approved wording. Phase 4 was partially verified with a rendered sample; save/reopen snapshot behavior, authenticated wizard screenshot, and PDF output still require an available sign-in/backend environment. House Rental source files were not modified.
