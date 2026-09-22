# Release Deed — Phase 3 Kannada Scaffold

**Status:** Safe integration scaffold implemented; Kannada legal generation remains disabled until approved static content is supplied.

## Implemented

- Added `shared/localization/releaseDeed.ts` with version `1.0` and an explicit empty approval registry.
- Added Release Deed English/Kannada language state and selector in `ReleaseDeedWizard.tsx`.
- Flattened repeater values as `releasors__{index}__field` for the existing translation hook and snapshot hash contract.
- Wired the existing `useTranslatedDocumentValues` hook for future approved Kannada content.
- Passed language/version/snapshot data through the existing `generateDocument` call.
- Persisted flattened eligible values alongside the wizard state so the eventual snapshot hash can match server validation.
- Blocked Kannada save/submit unless approved static content and a complete translation snapshot both exist.
- Kept English compilation and save behavior unchanged.

## Deliberate fail-closed behavior

The static registry currently contains no Kannada content. Selecting Kannada therefore shows an unavailable-content warning, does not call the translation service, and disables both save actions. This prevents English fixed legal text from being stored with a Kannada language flag and prevents unreviewed machine translation from becoming a legal document.

## Verification

- `npm run typecheck` — passed.
- Release Deed compiler and field-policy tests — 5 passed.
- House Rental Kannada/PDF integration regression — 2 passed with `--testTimeout=30000`.

## Next required input

Populate the `RELEASE_DEED_TRANSLATIONS['1.0'].kn` entry with the approved Kannada static HTML, approval metadata, and placeholder-completeness evidence. Once that exists, the compiler can safely consume translated field values and the Kannada save path can be enabled.

