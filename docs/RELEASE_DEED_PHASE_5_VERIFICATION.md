# Release Deed — Phase 5 Verification

**Status:** Contract and regression verification complete; Kannada generation is wired to static version `1.0` and remains subject to legal/content-owner review.

## Checks completed

- `npm run typecheck` — passed.
- Release Deed localization gate, field-policy, and compiler tests — 6 passed.
- House Rental Kannada/PDF integration regression — previously passed with the configured 30-second test timeout.
- Local Kannada PDF prerequisites remain available: Noto Sans Kannada regular/bold fonts and Chromium-compatible browser executables.

## Safety assertions

- Unknown Release Deed fields fail closed to `preserve`.
- Indexed repeater keys resolve consistently in flattened and compiler notation.
- Fixed legal clauses are not included in translation payloads.
- The Release Deed Kannada static registry exposes version `1.0` with explicit approval metadata.
- Kannada save/submit is blocked until the dynamic translation snapshot is complete.
- English Release Deed compilation and save path remain available.

## Remaining production requirement

Complete legal/content-owner review of the Kannada static map, then run the full browser/PDF evidence pass for dynamic translated values and saved-document reuse.

