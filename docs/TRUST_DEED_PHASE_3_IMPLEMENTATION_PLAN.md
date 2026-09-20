# Trust Deed — Phase 3 Implementation Plan: Document Compiler

## Goal

Build a deterministic HTML compiler for the complete Trust Deed using the architecture selected in the user-provided implementation plan. It must preserve the supplied eight-page legal text, insert only the approved canonical values, and produce the same HTML structure for live preview and eventual saved document content.

This phase is limited to the compiler and its source-driven output checks. It does not connect the compiler to the wizard, persistence, sanitization, template registration, editor, or PDF delivery; those belong to later phases.

## Architecture and source decisions

- The attached specification describes a PDF-master filling approach, while the user-provided implementation plan explicitly selects HTML compilation following Gift Deed / Release Deed. Phase 3 follows that user-provided plan. The compiled HTML will not claim coordinate-level PDF-master fidelity.
- The field map omits a Clause 15 Trust Name occurrence, while the user-provided plan explicitly places the canonical `[trust.name]` there. The compiler should render the same canonical Trust Name in Clause 1 and Clause 15. Record this as a known map discrepancy; do not create a second field or alter fixed clause text.
- The sanitized PDF and corrected DOCX are the text authorities. Copy static clause wording from their extracted source text and visually resolve any extraction/OCR line-wrap oddities against the page images before coding. Do not transcribe long legal passages from memory or paraphrase them.
- The current Gift Deed stylesheet/helpers are module-private rather than shared exports. Reuse their established A4 typography, escaping, field-span, and preview-height behavior without editing Gift Deed or Release Deed. If a reusable shared module is needed, keep that refactor separate from Phase 3 unless it can be introduced without changing existing output.

## Planned file and exports

Create `src/utils/TrustDeedCompiler.ts`. It should export:

- `getTrustDeedCompileIssues(state: TrustWizardState)`, at minimum rejecting `accountingPeriod.useStandardPeriod === false` while no approved alternate is configured.
- `compileTrustDeed(state: TrustWizardState)`, returning a complete standalone HTML document and refusing to silently compile an unsupported accounting-period state.

The helper and compiler should use the Phase 1 contract from `src/types/trustDeedWizardTypes.ts` and question/field naming from `src/config/agreements/trustDeedConfig.ts`. No test/demo values belong in production defaults, exported constants, or compiled output unless supplied as state.

## Required document content and order

Compile these elements in order, matching the user-provided Phase 3 structure and preserving the source's static text exactly:

1. Centered title `TRUST DEED`.
2. Opening deed statement, the two author blocks, and corpus recital. Render the canonical execution date as day-only and month/year at its two documented occurrences. Render author title, full name, relation type/name, and address in the source positions. Render amount number and words with fixed source labels.
3. Full static `WHEREAS` paragraph about augmentation of the corpus.
4. Static trustee appointment introduction and fixed numbering `1.` through `5. etc.` with no names attached.
5. Fixed `NOW THIS DEED OF TRUST WITNESSETH AS FOLLOWS:` heading.
6. Clause 1 with `trust.name`.
7. Clause 2 with the canonical multiline `trust.officeAddress` represented at the source's two occurrences; no duplicate input is introduced.
8. Complete Clause 3: Objects (a) through (o), then the paragraph immediately following the objects.
9. Clause 4 with minimum/maximum trustee counts.
10. Clauses 5–9 verbatim: term of office, president, managing trustee (i–iii), vacancies, and termination of office (a, i–vi).
11. Clause 10 with meeting interval in months.
12. Clause 11 with notice days.
13. Clause 12 with quorum number, followed by the complete minute-book paragraph.
14. Clauses 13–14 verbatim, including all powers, functions, duties, sub-items, and expense sub-items.
15. Clause 15 with canonical `trust.name` inserted into its source blank, and the remainder of the bank-account clause verbatim.
16. Clause 16 verbatim.
17. Clause 17 with the approved standard accounting period wording when enabled.
18. Clauses 18–20 verbatim.
19. Closing statement verbatim.
20. Fixed `WITNESS:` heading and two numbered witness lines. Use only witness slots 1 and 2; unfilled values render as blank lines.
21. Fixed `Authors of the Trust.` block with two numbered derived signature names from `author1.fullName` and `author2.fullName`.
22. Fixed `Trustees.` block with exactly five numbered signature lines from slots 1–5. Missing values render blank; no `undefined`, omitted line, or dynamic sixth line.

## Field rendering and safety

- Escape user values for HTML before inserting them. Preserve fixed legal words, punctuation, numbering, connectors, and labels around each dynamic span.
- Mark dynamic spans with stable `data-field` IDs matching the field map where available. Repeated occurrences use the same canonical field ID, including the one date, office address, author name, and Trust Name.
- Empty fields should render blank (with a visible blank/underline treatment suitable for drafting) instead of printing `undefined`, `null`, sample data, or the string `0` as an unfilled numeric amount. Governance zero placeholders should be treated as unfilled values, not legal text.
- Keep the opening appointment list as literal fixed numbering; never attach trustee signature names there.
- For trustee and witness arrays, resolve values by their fixed `slot`, render every source line, and leave unfilled slots blank.
- Derive both author signature names from the corresponding `fullName`; do not add separate state or editable controls.
- If the accounting-period state is false and there is no approved alternate, return a clear validation issue and prevent compilation. Do not invent alternate wording or render a blank clause.
- Reuse Gift Deed/Release Deed conventions for A4 typography, text escaping, field markers, and iframe-height reporting. Keep the Trust Deed document marker unique, e.g. `data-trust-deed-template="trust-deed"`.

## Source transcription procedure

1. Use the sanitized eight-page PDF's extracted text for the full clause content, and compare the corrected DOCX text for completeness.
2. Inspect rendered PDF pages wherever extracted text contains odd spacing, wrap-induced word splits, OCR artifacts, or mismatches with the corrected DOCX.
3. Encode source text in readable constants/paragraph blocks grouped by clause, retaining original spelling, punctuation, capitalization, and sub-item labels. Only apply whitespace needed for HTML layout; do not rewrite the legal wording.
4. Before acceptance, compare all static clauses 3, 5–9, 12 remainder, 13–16, and 18–20 plus the opening and closing fixed text against source. Keep a traceable source-to-clause checklist in review notes if discrepancies must be resolved.

## Scope boundaries

Included:

- New Trust Deed compiler module with deterministic HTML output.
- Source text transcription, field insertion, blank-slot behavior, escaping, and unsupported accounting-period validation.
- A populated representative compile output and an unsupported accounting-period validation demonstration for review.

Excluded:

- Wizard UI, step navigation, field validation beyond compiler preconditions, live preview wiring, and save/submit buttons.
- API/server persistence, template seed/registration, sanitizers, editor detection, PDF export, signing, and workflow changes.
- Changes to the supplied DOCX/PDF/JSON source files or other agreement compiler behavior.

## Implementation sequence

1. Read and compare source text for each static clause; visually resolve extracted-text anomalies before encoding the wording.
2. Add the Trust Deed compiler helpers and complete ordered HTML document.
3. Add canonical field spans and fixed-slot rendering, including blank unfilled witness/trustee lines.
4. Add the unsupported accounting-period issue and compiler guard.
5. Run the requested sample-state compile checks: all fields populated, five trustee slots, both witnesses, safe escaping, no placeholders/sample leakage, static appointment numbering only, and accounting-period false rejected.
6. Run `npx tsc --noEmit`; review output and diff. Do not modify other workflows to accommodate unrelated errors.
7. Present the representative compiled output and the accounting-period rejection evidence. Because the full legal document is long, provide it as a reviewable local artifact and link it in the response rather than flooding the chat with an unreadable dump.

## Acceptance criteria

- `compileTrustDeed` returns a complete HTML document with all 22 elements in the required order.
- Static wording is copied from the supplied source, not reconstructed from memory; all objects, clauses, and sub-items are present.
- Every approved field is inserted in its intended location; repeated values share one canonical state value.
- Clause 15 repeats `trust.name` per the user-provided plan, with the JSON omission retained as a documented mapping discrepancy.
- The appointment list contains only fixed numbers. Final witness and trustee areas always contain exactly two and five lines respectively, even when values are empty.
- Values are escaped and empty/default placeholders do not leak as data.
- A false standard accounting-period flag is rejected until an approved alternate is configured.
- Representative output and rejection behavior are reviewable; `npx tsc --noEmit` passes.
- Only the Trust Deed compiler module and an explicitly requested sample-output review artifact change in this phase.

## Stop point

After the compiler, sample-output review, type check, and diff review are complete, report the paths and any source discrepancies. Stop and wait for the user's explicit `PROCEED` before starting Phase 4.
