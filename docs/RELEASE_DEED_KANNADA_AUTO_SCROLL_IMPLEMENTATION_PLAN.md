# Release Deed — Kannada Translation and Click-to-Scroll Implementation Plan

## Scope and approval boundary

This is an implementation plan only. It does not authorize application-code changes until the plan and the Phase 0 findings are reviewed and approved.

Target template: `tpl_release_deed` / Release Deed.

The work has two related but separable feature tracks:

1. Kannada document generation using the existing bilingual architecture.
2. Click-to-scroll and tab-switch scrolling in the Release Deed live preview using the established iframe message contract.

The existing English Release Deed path, House Rental translation behavior, House Rental auto-scroll behavior, and other bilingual templates must remain behaviorally unchanged.

## Current repository findings

The following findings are based on the current source tree and should be treated as the starting point for Phase 0:

- Release Deed already has a dedicated wizard, state, config, compiler, route, seed/registration, editor recognition, and unit tests:
  - `src/types/releaseDeedWizardTypes.ts`
  - `src/config/agreements/releaseDeedConfig.ts`
  - `src/components/agreements/ReleaseDeedWizard.tsx`
  - `src/utils/ReleaseDeedCompiler.ts`
  - `tests/unit/ReleaseDeedCompiler.test.ts`
- The Release Deed preview is an iframe using `srcDoc={compiledHtml}`. Dynamic values are marked with `data-field`, including indexed repeater keys such as `releasors.0.name`.
- `ReleaseDeedWizard` already sends `{ type: 'lexdraft-scroll-to', fieldKey, smooth: true, flash: true }` on field focus.
- `ReleaseDeedCompiler` currently emits the iframe-height reporter but not the established scroll receiver, target resolution, highlight, or scroll-position restoration logic. It also has no `targetId`/`targetText` map and no tab-change scroll effect.
- Release Deed currently compiles English only and calls `generateDocument(..., 'en')` from `ReleaseDeedWizard`; it has no language selector, translation hook, translated-value input, or translation snapshot passed to generation.
- `shared/localization/fieldMetadata.ts` currently registers only House Rental and Agreement of Sale. Unknown template/field combinations fail closed to `preserve`.
- House Rental uses versioned pre-translated static strings in `shared/localization/houseRental.ts`, while eligible user values are translated through `useTranslatedDocumentValues` and the translation API. Agreement of Sale adds a stronger precedent: approved, versioned Kannada static legal content in `shared/localization/agreementOfSale.ts`, with AI translation limited to approved field values.
- The server already validates non-English translation snapshots in `server/src/services/documents.service.ts`, including language, template ID, template version, and the SHA-256 hash of eligible raw values.
- PDF generation uses headless Chrome/Chromium in `server/src/services/pdf.service.ts`; for Kannada it injects Noto Sans Kannada regular and bold fonts before printing.
- The Release Deed lifecycle already requires canonical `__content__` for generation and sanitizes/reopens it through `sanitizeReleaseDeedHtml` in `server/src/services/documents.service.ts` and `server/src/utils/sanitize.ts`.

## Worktree and environment limitation

The worktree is already dirty with unrelated Agreement of Sale Kannada/auto-scroll changes and other user artifacts. Implementation must preserve those changes and must not reset, overwrite, or clean them. The plan therefore requires a baseline capture of `git status`, focused test results, typecheck results, and the exact files changed by the approved implementation.

The current environment has code-level evidence for the Kannada font injection, but final browser/PDF glyph verification still requires a runtime with the actual configured Chrome/Chromium executable and the two Noto Sans Kannada font files available. If that runtime is unavailable, the final verification report must identify the missing dependency rather than claiming PDF completion.

## Phase 0 — Exhaustive reference trace and baseline

### 0A. Trace House Rental bilingual behavior

Before touching Release Deed, document the real implementation with paths, functions, command output, and screenshots where applicable:

1. Language selector and state flow in `src/components/agreements/HouseRentalWizard.tsx`.
2. `useTranslatedDocumentValues` in `src/hooks/useTranslatedDocumentValues.ts`: debounce, field extraction, API request, caching behavior, status transitions, failure behavior, and generation blocking.
3. Field policy enforcement in `shared/localization/fieldMetadata.ts`: `translate`, `preserve`, and `transliterate`, including the current important limitation that `transliterate` is currently treated the same as `translate` by `isFieldTranslatable` and the provider.
4. API/provider path:
   - `server/src/routes/translation.routes.ts`
   - `server/src/services/translation/translation.service.ts`
   - `server/src/services/translation/google.provider.ts`
5. Static legal wording path in `shared/localization/houseRental.ts` and `src/utils/HouseAgreementCompiler.ts`.
6. Translation snapshot creation and generation validation in the hook, `translation.service.ts`, `AppContext`, document request schema, and `server/src/services/documents.service.ts`.
7. Save/reopen/download path and the Kannada PDF font injection in `server/src/services/pdf.service.ts`.

### 0B. Trace House Rental auto-scroll behavior

Record the exact behavior from `HouseRentalWizard` and `HouseAgreementCompiler`:

- focus trigger and field-map construction;
- `lexdraft-scroll-to` message shape;
- iframe receiver and fallback order: section/ID + field, global `data-field`, target ID, then text-anchor search;
- all-occurrence highlight and 1.2-second flash;
- content-aware scroll positioning and session-storage restoration;
- tab-switch behavior. If House Rental does not implement tab-switch scrolling, use the already-working Agreement of Sale tab-switch implementation as the approved reference and document the distinction;
- repeater and multi-occurrence behavior.

### 0C. Trace Release Deed independently

Confirm the actual Release Deed behavior rather than assuming it matches House Rental:

- five tabs: Parties, Title History, Consideration, Schedule Property, Witnesses & Signing;
- iframe preview and height message handling;
- existing field-focus postMessage calls;
- existing `data-field` markers and missing markers;
- the `releasors` repeater and all repeated name occurrences in signatures;
- current save payload and hard-coded English language;
- `tpl_release_deed` registration, canonical-content checks, sanitizer, editor reopen, PDF generation, and final download.

**Phase 0 gate:** produce a trace document with real paths/functions and baseline command output. Stop for review before adding Release Deed field metadata, Kannada strings, shared scroll infrastructure, or wizard wiring.

## Phase 1 — Release Deed field-by-field translation policy

Create a dedicated Release Deed metadata record in `shared/localization/fieldMetadata.ts`. Do not rely on the fail-closed default. The following is the proposed initial policy for review; legal/content owners must approve ambiguous entries before implementation.

### Proposed `transliterate` fields

These are person or place names whose semantic identity must not be translated:

- `releasors.{index}.name`
- `releasors.{index}.relativeName`
- `releaseeName`
- `releaseeRelativeName`
- `originalOwnerName`
- `deceasedOwnerName`
- `khatadharName`
- `lifeInterestGrantee`
- `maintenanceBeneficiary`
- `executionCity`
- `scheduleCity`
- `executingAuthority`
- `subRegistrarOffice`

The implementation must retain indexed repeater keys and normalize them to the metadata pattern, for example `releasors__{index}__name`, or use the project’s existing indexed-key convention after Phase 0 confirms the canonical shape. The current runtime behavior of `transliterate` must be reviewed: if script conversion is required rather than semantic translation, the provider contract needs an explicit mode or approved controlled mapping rather than silently calling ordinary translation.

### Proposed `translate` fields

These are natural-language descriptions or legal narratives supplied by the user:

- `releasors.{index}.address`
- `releaseeAddress`
- `releasors.{index}.secondaryRelation`
- `releasors.{index}.relationshipToReleasee`
- `familyRelationshipNote`
- `priorInstrumentChallenged`
- `exchangePropertyDescription`
- `remainderBeneficiaries`
- `lifeInterestDuration`
- `maintenanceDuration`
- `propertyDescription`
- `khataMutationBasis`

If counsel considers any address, boundary, or title-description text a legally identifying proper noun that must be preserved verbatim, move that specific field to `preserve` and record the decision; do not make that change silently.

### Proposed `preserve` fields

These must remain verbatim or be rendered by compiler-owned formatting:

- `executionDate`
- `releasors.{index}.salutation`
- `releasors.{index}.relationPrefix`
- `releasors.{index}.age`
- `releaseeSalutation`
- `releaseeRelationPrefix`
- `releaseeAge`
- `acquisitionType`
- `acquisitionDate`
- `docNumber`
- `bookNumber`
- `volumeNumber`
- `pageNumbers`
- `registrationDate`
- `dateOfDeath`
- `modeOfDeath`
- `suitNumber`
- `suitDismissalDate`
- `appealNumber`
- `monetaryAmount`
- `monthlyMaintenance`
- `siteNumber`
- `stageBlock`
- `layoutExtension`
- `eastWestMeasure`
- `northSouthMeasure`
- `totalBuiltUpArea`
- `boundaryEast`
- `boundaryWest`
- `boundaryNorth`
- `boundarySouth`
- `hasPriorOwnershipChain`, `hasOriginalOwnerDeceased`, `hasLitigation`, `mediationReferred`, `hasPropertyExchange`, `hasMonetaryConsideration`
- `includeStampPaper`, `requiresEsign`, `esignMethod`
- repeater row IDs and any internal state keys

`releaseeRelationPrefix` and `releasors.{index}.relationPrefix` require an explicit content decision. The safe default is preserve until approved Kannada mappings for controlled tokens such as `S/o`, `W/o`, and `D/o` exist. The same applies to salutation tokens.

### Derived/compiler-only values

Do not submit these as independent translations:

- generated family relationship summary;
- formatted dates;
- conditional recital inclusion booleans;
- fixed clause text;
- repeated signature occurrences;
- internal `__content__` HTML.

The compiler must translate approved source fields once and use the result at every intended occurrence. It must never send the complete compiled HTML or fixed legal clauses to the AI provider.

**Phase 1 gate:** field matrix reviewed and approved, including indexed repeater key convention, controlled token behavior, address/boundary policy, and fields whose output is compiler-derived.

## Phase 2 — Kannada static legal-text decision

Release Deed must follow the approved static-text precedent, not live AI translation of fixed legal wording.

### Proposed approach

Add a versioned, human-reviewed Release Deed localization module, likely:

- `shared/localization/releaseDeed.ts`

It should contain English and Kannada strings for the complete fixed document structure:

- title and execution preamble;
- `BY`, `IN FAVOUR OF`, party-definition wording, `WHEREAS`, and `NOW THIS DEED...` headings;
- all eight operative clauses currently in `OPERATIVE_CLAUSES`;
- static schedule labels and boundary labels;
- witness and signature wording;
- any controlled phrase variants needed by conditional recitals.

Each version must have a completeness check similar to Agreement of Sale. Kannada generation must fail closed when the approved static content is missing or incomplete. AI translation is limited to the Phase 1 `translate`/`transliterate` field values.

The legal/content owner must approve the Kannada wording. No implementation may treat an unreviewed machine translation of the operative Release Deed clauses as production-ready. The English `OPERATIVE_CLAUSES` text and its order must remain unchanged.

**Phase 2 gate:** approved Kannada static text, version identity, placeholder contract, and fallback/error behavior are documented. Stop if the legal text is not approved.

## Phase 3 — Implement Kannada support for Release Deed

### 3A. Shared metadata and translation pipeline

- Register `tpl_release_deed` in `shared/localization/fieldMetadata.ts`.
- Extend indexed-key normalization only as needed for Release Deed; preserve existing House Rental and Agreement of Sale behavior.
- Reuse `useTranslatedDocumentValues` and the existing `/api/translation/translate` endpoint. Do not add a Release-specific translation API.
- Pass only the approved field-value map to the hook, including flattened repeater values and any translation-specific derived field keys.
- Keep English as an immediate no-op and keep generation blocked for Kannada while translation is loading, failed, partial, or missing a valid snapshot.

### 3B. Release Deed wizard

Update `src/components/agreements/ReleaseDeedWizard.tsx` to:

- add `DocumentLanguage` state and an English/Kannada selector;
- call `useTranslatedDocumentValues` with `tpl_release_deed`, resolved template version, and the approved flattened field map;
- compile with `(state, language, translatedValues, staticContentVersion)`;
- show translation/static-content status and a retry action;
- block Kannada save when static Kannada text is unavailable or the snapshot is incomplete;
- pass the selected language and snapshot to `generateDocument`;
- persist the exact compiled Kannada `__content__` so reopen does not require a new live translation;
- preserve all current validation, client/matter selection, task behavior, and English save behavior.

### 3C. Release Deed compiler

Update `src/utils/ReleaseDeedCompiler.ts` to:

- accept `DocumentLanguage`, translated values, and the approved static content version;
- resolve each dynamic field through a policy-aware translated-value helper;
- preserve numeric/date/reference fields exactly, with compiler-owned date formatting;
- render Kannada static legal wording from `releaseDeed.ts` rather than translating `OPERATIVE_CLAUSES` at runtime;
- preserve every `data-field` marker, including repeated fields and indexed releasor fields;
- keep conditional recitals deterministic and reject incomplete controlled-token mappings instead of silently producing mixed-language legal text;
- set the document `lang` attribute correctly and keep HTML escaping intact.

### 3D. Persistence and generation integration

Use the existing guided-wizard lifecycle. Only change backend code if Phase 0 proves it is required:

- `server/src/services/documents.service.ts` should continue validating the Release Deed canonical content and non-English snapshot integrity;
- the snapshot’s template ID must be `tpl_release_deed`, its version must match the actual Release Deed version, and its hash must be computed from the same eligible raw fields submitted to translation;
- `sanitizeReleaseDeedHtml` must preserve Kannada text, styles, `data-field` markers, and the approved script-free document shell;
- the editor must reopen the saved Kannada `__content__` as-is, without retranslation;
- final PDF generation must use the same saved canonical content and `generatePdfFromHtml` font injection.

Do not add a generic HTML fallback, generic editor reconstruction, or Release-specific backend translation implementation.

## Phase 4 — Implement click-to-scroll for Release Deed

### 4A. Reuse the established scroll mechanism

The current scroll receiver is embedded in House Rental’s compiler. To avoid a second divergent implementation, extract the existing receiver into a shared preview-scroll script/helper only if the resulting House Rental output and behavior are byte/behavior equivalent. This is a structural refactor, not a UX change, and must be covered by House Rental regression evidence.

The shared mechanism must retain:

- message type `lexdraft-scroll-to`;
- optional `targetId`, `targetText`, `fieldKey`, `smooth`, and `flash` fields;
- target resolution order;
- all matching occurrence highlights;
- 1.2-second flash behavior;
- content-aware scroll positioning;
- manual-scroll clearing and session-storage restoration.

If extraction would change House Rental behavior, keep the existing House implementation untouched and use a narrowly generated Release Deed script that is proven identical in behavior; record the divergence and reason.

### 4B. Release Deed compiler markers and target map

In `ReleaseDeedCompiler.ts`:

- ensure every regular field has a stable `data-field` marker, including empty values;
- ensure all repeater markers are indexed consistently: `releasors.0.name`, `releasors.1.name`, etc.;
- add stable `data-section`/IDs for major sections and conditional recitals where a field may be absent;
- include the shared listener in the compiled iframe;
- retain the existing height reporter.

In `ReleaseDeedWizard.tsx`:

- keep focus-triggered messages for all input/select/textarea fields;
- add a Release Deed field-to-section map where a field needs a section/text fallback;
- add a tab-switch effect that scrolls to the first meaningful field on the selected tab, following the Agreement of Sale pattern;
- choose the first active conditional field for Title History and Consideration rather than scrolling to a hidden field;
- for Parties, target the first releasor name or execution date;
- for Schedule Property, target `propertyDescription` or `siteNumber`;
- for Witnesses & Signing, target the first signing/witness section marker;
- on repeater focus, send the exact indexed field key so the receiver targets the specific releasor entry;
- preserve all-occurrence highlighting for repeated fields such as a releasor’s name in the party block and signature block.

### 4C. Auto-scroll edge cases

The implementation must explicitly test and document:

- a field with no current value;
- a conditional field hidden by a toggle;
- a repeater second/third entry;
- a field rendered in multiple document locations;
- switching tabs before the iframe has finished loading;
- recompilation after translation changes;
- manual preview scrolling after a programmatic scroll;
- reload/reopen restoration behavior.

**Phase 4 gate:** Release Deed has the same message contract and receiver behavior as the approved reference, with no House Rental behavior change.

## Phase 5 — Focused tests and verification evidence

### Unit and integration tests

Add or extend focused tests for:

- Release Deed metadata completeness and policy lookup, including indexed repeater keys;
- policy filtering: only eligible values reach translation, and preserve fields remain verbatim;
- compiler English output unchanged;
- Kannada static-content completeness and placeholder substitution;
- names/places render using the approved transliteration behavior;
- numbers, dates, document identifiers, case numbers, measurements, and boundaries remain preserved;
- all eight operative clauses remain present and ordered in both languages;
- conditional recitals remain correctly included/excluded;
- repeated fields produce consistent translated output at all occurrences;
- Kannada generation blocks on missing/failed/incomplete translation snapshots;
- saved HTML reopens without a translation API call;
- Kannada PDF generation returns a non-empty PDF and uses the Noto Sans Kannada font path;
- scroll script contains the message receiver, fallback order, occurrence highlighting, and restoration behavior;
- indexed repeater focus messages target the correct `data-field` occurrence;
- tab-first-field mapping chooses visible/active fields.

Likely test locations:

- `tests/unit/ReleaseDeedCompiler.test.ts`
- a new Release Deed localization/translation test;
- a new Release Deed auto-scroll contract test;
- an integration test alongside `tests/integration/HouseAgreementCompilerKn.test.ts` for Kannada PDF output.

### Required runtime evidence

1. Start from the recorded dirty-worktree baseline and run focused Release Deed tests, typecheck, and build.
2. Generate a realistic English Release Deed and capture the preview for every tab.
3. Switch to Kannada and capture the preview showing:
   - Kannada fixed legal text;
   - names/places in the approved script form;
   - preserved amounts, dates, document/case numbers, measurements, and boundaries;
   - translated narrative fields.
4. Focus at least one field on every tab and capture the preview after each focus, showing scroll and highlight.
5. Focus the second repeater entry and confirm the preview reaches that specific entry while repeated occurrences behave according to the reference contract.
6. Switch tabs without focusing an input and confirm the preview moves to the new section.
7. Save Kannada, reopen the document, and prove the saved snapshot/content is reused without a fresh translation call.
8. Download the final Kannada PDF and inspect the actual glyphs, not just the HTML source; confirm no missing-glyph boxes and compare layout/alignment against English.
9. Switch the same wizard back to English and confirm the English output is unchanged.
10. Re-run House Rental Kannada and auto-scroll checks and confirm no regression.

Every verification claim must include command output, a stored snapshot/content inspection, or a real screenshot. “Verified” without evidence is not acceptable.

## Expected file impact after approval

### Likely new files

- `shared/localization/releaseDeed.ts` — approved, versioned static English/Kannada wording.
- A shared preview-scroll helper/script only if extraction can preserve House Rental behavior exactly.
- Focused Release Deed translation/localization/scroll tests.
- Optional focused test fixture for a complete Release Deed state.

### Likely existing files

- `shared/localization/fieldMetadata.ts`
- `src/components/agreements/ReleaseDeedWizard.tsx`
- `src/utils/ReleaseDeedCompiler.ts`
- `tests/unit/ReleaseDeedCompiler.test.ts`
- `src/hooks/useTranslatedDocumentValues.ts` only if the existing hook cannot represent Release Deed’s flattened repeater map; prefer no hook behavior change.
- `src/components/generation/DocumentGenerator.tsx` only if the Release Deed guided path is shown there but not wired to the same language/snapshot behavior; do not alter House Rental behavior.
- `server/src/services/documents.service.ts`, `server/src/utils/sanitize.ts`, or request schemas only if Phase 0 proves the existing canonical/snapshot path rejects the new Release Deed payload.

### Explicitly out of scope

- Changing House Rental legal text, translation policy, provider selection, or auto-scroll UX.
- Live AI translation of fixed Release Deed clauses.
- Rewriting the Release Deed into a generic template/editor path.
- Adding unsupported witness or party fields.
- Changing legal wording, clause order, conditional business rules, or existing English formatting.
- Broad refactors, database migrations, schema changes, or cleanup unrelated to this feature.

## Approval gates

Implementation must stop for review after each of these boundaries:

1. Phase 0: reference trace, Release Deed divergence report, and baseline evidence.
2. Phase 1: field-by-field policy matrix and controlled-token decisions.
3. Phase 2: counsel-approved Kannada static legal text and version contract.
4. Phase 3/4: code implementation, typecheck, and focused tests before runtime verification.
5. Phase 5: screenshots, snapshot proof, PDF glyph/layout evidence, and House Rental regression evidence.

No code implementation is approved by this document alone; explicit review approval is required before Phase 3 begins.
