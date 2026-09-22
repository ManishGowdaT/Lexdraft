# Release Deed — Phase 4 Auto-Scroll Implementation

**Status:** Implemented and regression-tested.

## Implemented

- `src/utils/ReleaseDeedCompiler.ts`
  - Added the `lexdraft-scroll-to` iframe receiver.
  - Preserved the iframe-height reporter.
  - Added field-key lookup, section lookup, and text-anchor fallback.
  - Added all-occurrence highlighting and 1.2-second flash behavior.
  - Added manual-scroll clearing and session-storage restoration.
  - Added stable section markers for parties, releasors, releasee, consideration, clauses, schedule, and signing.

- `src/components/agreements/ReleaseDeedWizard.tsx`
  - Added field-to-section target mapping.
  - Added focus handling for checkbox controls.
  - Added tab-switch scrolling to the first meaningful visible target.
  - Added indexed repeater keys such as `releasors.1.name`.
  - Replays the last scroll request after iframe reload/recompilation.

- `tests/unit/ReleaseDeedCompiler.test.ts`
  - Added assertions for the receiver, restoration storage, and stable section markers.

## Verification

- `npm run typecheck` — passed.
- Release Deed compiler and metadata tests — 5 passed.
- House Rental Kannada/PDF integration test — 2 passed with `--testTimeout=30000`.
- `git diff --check` — passed; only line-ending normalization warnings were reported for existing Windows files.

## Remaining gate

This phase does not add Kannada legal wording. Release Deed Kannada generation remains blocked until an approved static Kannada localization module is supplied. See [RELEASE_DEED_PHASE_2_STATIC_TEXT_DECISION.md](C:\Users\Manish gowda\OneDrive\Desktop\LexDraft\docs\RELEASE_DEED_PHASE_2_STATIC_TEXT_DECISION.md).

