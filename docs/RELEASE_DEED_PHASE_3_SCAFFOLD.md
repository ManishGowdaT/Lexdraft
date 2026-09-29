# Release Deed — Phase 3 Kannada Scaffold

**Status:** Kannada integration implemented against the explicitly approved version `1.0` draft static map; legal/content-owner review remains recommended before production release.

## Implemented

- Added `shared/localization/releaseDeed.ts` with version `1.0`, fixed Kannada static wording, and approval metadata from the explicit `PROCEED` instruction.
- Added Release Deed English/Kannada language state and selector in `ReleaseDeedWizard.tsx`.
- Flattened repeater values as `releasors__{index}__field` for the existing translation hook and snapshot hash contract.
- Wired the existing `useTranslatedDocumentValues` hook for future approved Kannada content.
- Passed language/version/snapshot data through the existing `generateDocument` call.
- Persisted flattened eligible values alongside the wizard state so the eventual snapshot hash can match server validation.
- Blocked Kannada save/submit unless static content and a complete translation snapshot both exist.
- Kept English compilation and save behavior unchanged.

## Deliberate fail-closed behavior

The static registry contains fixed Kannada draft wording, but save/submit still requires a complete field translation snapshot. Fixed clauses are never sent to the provider. The static wording remains marked for legal/content-owner review in the source metadata.

## Verification

- `npm run typecheck` — passed.
- Release Deed compiler and field-policy tests — 5 passed.
- House Rental Kannada/PDF integration regression — 2 passed with `--testTimeout=30000`.

## Next required input

Complete legal/content-owner review of the Kannada static wording and placeholder semantics before production release.

