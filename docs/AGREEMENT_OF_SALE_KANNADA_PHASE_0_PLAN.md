# Agreement of Sale Kannada Translation — Phase 0 Execution Plan

## Objective

Trace the existing Residential Rental Agreement bilingual system end-to-end, using the actual source in this repository. Use the findings to determine what the Agreement of Sale Kannada work must reuse or adapt.

## Scope and safety

- Read-only inspection of source files, configuration, and locally available font assets.
- No code changes, template edits, database writes, translation API calls, generated documents, or work on Phase 1.
- Do not assume that paths or behavior described by earlier plans are authoritative; locate and cite the actual implementation.
- Do not modify House Rental or any other existing bilingual template.

## Audit sequence

1. Trace the House Rental language selector from wizard state through the translation hook, compiler, preview, and save call.
2. Read the field metadata implementation and House Rental policy list; establish what `translate`, `preserve`, and `transliterate` actually do, including array handling and unknown-field behavior.
3. Trace the translation route, provider selection, provider request instructions, server filtering/cache, and failure/fallback behavior.
4. Trace the React hook's debounce, request lifecycle, returned translations, status, and how the compiler applies translated values.
5. Identify how fixed legal clauses are localized and whether they are pretranslated or translated at runtime.
6. Trace snapshot creation, hash validation, persisted generated HTML, and document reopen behavior; distinguish snapshot metadata from stored translated content.
7. Trace Kannada PDF generation, page/font configuration, local font availability, and limits on confirming deployed rendering/layout from this workspace.

## Evidence and deliverables

- Record exact source paths and function/component names for each check.
- Include search commands and concise observed results; do not call behavior “verified” unless source or runtime evidence supports it.
- Mark local-source findings separately from behavior that requires a live browser, generated PDF, or deployed environment.
- Deliver `docs/AGREEMENT_OF_SALE_KANNADA_PHASE_0_TRACE.md` with all seven findings and limitations.

## Stop gate

After the Phase 0 trace is delivered, stop and wait for the user's review before starting Phase 1. Phase 1 will audit Agreement of Sale fields and propose translation policies; it is outside this execution.
