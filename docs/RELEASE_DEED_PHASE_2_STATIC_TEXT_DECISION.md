# Release Deed — Phase 2 Static Text Decision

**Status:** Contract documented; production Kannada wording is not approved or available in the workspace.

## Decision

Release Deed Kannada generation must use a versioned, human-reviewed static localization module. Fixed legal wording must not be sent to the translation provider and must not be machine-translated at runtime.

The planned module is:

```text
shared/localization/releaseDeed.ts
```

The initial content version should be `1.0`. Kannada generation must remain unavailable until the module contains a complete, explicitly approved Kannada set for that version.

## Required static-content inventory

The approved module must cover every fixed string in the current English compiler, including:

- document title and execution preamble;
- `BY`, `IN FAVOUR OF`, and party-definition wording;
- the two “Hereinafter referred to as” blocks;
- all conditional `WHEREAS` recital phrases and controlled labels;
- `NOW THIS DEED OF RELEASE WITNESSTH AS FOLLOWS:-`;
- all eight operative clauses, in the existing order;
- schedule title and schedule labels such as site, stage/block, layout, city, measurements, and boundaries;
- witness and signature wording;
- conditional consideration, litigation, exchange, life-interest, maintenance, and title-history variants;
- placeholder contracts for dynamic field values and every repeated signature occurrence.

The English clause text and order must remain unchanged. Any correction to the legal wording is a separate legal/content change, not a localization implementation detail.

## Placeholder contract

Dynamic values remain compiler-owned placeholders. Static localization must not embed user data or pretranslate `__content__`. The compiler will insert translated/preserved values into the localized static structure and retain all `data-field` markers.

The approved content module must provide a completeness check that verifies:

1. every required static key exists for English and Kannada;
2. every language/version entry has the same clause count and ordering;
3. every required placeholder appears in the expected static fragment;
4. no unresolved placeholder or mixed-language fallback is allowed for Kannada;
5. the content version is carried into the compiler and generation checks.

## Fail-closed behavior

Until an approved Kannada module is supplied:

- English Release Deed behavior remains unchanged.
- Kannada Release Deed compilation/save must remain blocked.
- The wizard must report that approved Kannada static legal text is unavailable.
- The translation provider must never receive fixed legal clauses or complete HTML.
- A machine-translated draft, if produced for review outside the product, must not be treated as production content.

## Current blocker

The workspace contains no approved Kannada Release Deed document or wording source. Only the English source in `src/utils/ReleaseDeedCompiler.ts` is available. The next implementation step requires an approved Kannada translation for the inventory above, or explicit authorization to stage a non-production draft that remains fail-closed and cannot be saved as a Kannada legal document.

