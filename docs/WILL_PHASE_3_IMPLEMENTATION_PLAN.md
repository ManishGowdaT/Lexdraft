# Will Phase 3 Implementation Plan — Document Compiler

## Purpose

Implement a deterministic, pure compiler that converts `WillWizardState` into the Will document content used by the proposed HTML wizard. This is the first phase that assembles legal text, so every fixed phrase must be checked against the corrected source and sample-free PDF. The compiler must not introduce legal wording, silently repair source wording, or expose sample transaction data.

## Architecture conflict — must remain visible

The supplied `WILL_IMPLEMENTATION_SPEC.md` says not to use an HTML reconstruction and requires an immutable PDF master filled by coordinates. The pasted phased plan deliberately chooses HTML compilation. Phase 3, as requested by that pasted plan, creates HTML output and therefore does not satisfy the PDF-master renderer requirement. This phase does not silently resolve the conflict or claim PDF fidelity. The user's phased plan currently selects HTML as the working direction; record the deviation in implementation notes and report it with the compiler result.

There is also a phase-numbering difference: the specification calls “Phase 3” typed state and validation, while the pasted nine-phase plan calls “Phase 3” the document compiler. The plans completed so far follow the pasted plan's sequence (Phase 1 types, Phase 2 configuration), so this document uses Phase 3 to mean compiler. The validation requirements in the specification remain applicable and must be scheduled/covered before users can generate documents; they are not implemented by this compiler-only phase.

## Sources and authority

1. **`will_field_map.json`** — semantic fields, requiredness, composition/derivation, and unsupported fields.
2. **`WILL_CORRECTED_ALIGNED.docx` and `WILL_SANITIZED_TEMPLATE.pdf`** — fixed source wording and layout/reference. The DOCX was text-extracted but not visually rendered in the prior review; the supplied PDFs were visually reviewed.
3. **`WILL_FIELD_MARKED_TEMPLATE.pdf`** — cross-reference only. It includes sample transaction details; do not copy those into static output, defaults, fixtures, or production metadata.
4. **Pasted implementation plan** — proposed HTML architecture and intended compiler outline. Where it conflicts with the corrected source or field map, flag the mismatch instead of substituting it silently.

Before implementation, reconcile every fixed paragraph in the pasted compiler outline against the corrected source text. The pasted plan says five trailing short `WHEREAS` clauses but enumerates four. Phase 0's corrected DOCX extraction showed four trailing fixed `WHEREAS` paragraphs after the ownership/enjoyment paragraphs. Confirm the exact paragraph inventory and wording against the corrected source and sanitized PDF, then record the reconciled count. Do not add a fifth clause to meet the pasted plan's count.

## Target and scope

Add a Will-only compiler module, following current naming conventions:

- `src/utils/WillCompiler.ts` — exported `compileWill(state: WillWizardState): string` and private formatting/escaping helpers.

Use the Phase 1 state model and Phase 2 configuration as inputs/contracts. Keep all helpers local to the Will compiler unless an existing shared helper is demonstrably compatible and requires no changes to other templates. Do not edit Gift Deed, Release Deed, SPA, Lease Agreement, House Rental, Agreement of Sale, or Manual DOCX Selection. Do not modify the Will state/config in this phase unless a real, documented contract mismatch blocks the compiler; do not widen unrelated shared types.

No UI, preview, routing, template registration, backend content bypass, sanitizer policy, or persistence is included. Do not run database or lifecycle operations.

## Compiler contract

- Pure/deterministic: same state always yields the same string; no clock, random values, network calls, storage reads, or mutations.
- Return one self-contained HTML document marked with a Will-specific root marker such as `data-will-template="will"`, for later editor/backend recognition. This marker is not a substitute for backend allowlisting in Phase 8.
- Keep formatting CSS local to the generated HTML or a Will-only stylesheet constant. Do not change shared Gift Deed styles or any unrelated compiler.
- Match the approved HTML direction while acknowledging that it reconstructs the source as HTML and is not the PDF master.
- Insert all user-entered values as escaped text. Never treat state values as HTML. Preserve multiline user text safely (for example escaped text with a deliberate newline-to-`<br>` or `white-space: pre-wrap` policy); do not collapse lines or allow markup/script injection.
- Use stable `data-field` identifiers for editable values consistent with the project compiler/editor conventions. Composite source occurrences can contain multiple field spans, but fixed words, punctuation, labels, and conjunctions around those spans must remain source wording.
- Empty values should render as intentional blank field markers if the shared editor needs them. The compiler must not silently invent a value or remove fixed source text because an input is empty.
- Escape attribute values and text values separately. Do not create malformed HTML from quotes, angle brackets, ampersands, Unicode, or newlines.

## Formatting and composition rules

### Execution date and place

- Use one canonical `state.execution.date` for both occurrences on page 1.
- Derive the written day/month/year and numeric date from that one value. Never accept independent date strings.
- Preserve the source's exact date phrasing/punctuation, as verified against the corrected source. The pasted plan's example form is `25 day of OCTOBER Two Thousand Twelve` and its numeric example is `25-10-2012`; treat those as a format example to verify, not as literal content or a sample default.
- Implement a deterministic date formatter for valid ISO `YYYY-MM-DD` values, with UTC-safe parsing so local timezone does not change the day. Validation belongs to Phase 3's companion validation? See **Validation boundary** below: this plan's compiler must be safe for incomplete/invalid state, but formal rejection rules and user-facing errors belong to the later validation phase named in the supplied plan as Phase 3 validation within its phase numbering conflict. For this repository's current phase sequence, defer comprehensive validation behavior to the dedicated validation step agreed by the user.
- If a date is absent or malformed, render an escaped empty/raw marker without throwing. Do not guess a date or convert an invalid value to a different date. This is defensive compiler behavior, not formal user-facing date validation.

### Testator identity and derived pronouns

- Compose title, full name, relationship type/name, age, and address into the source's fixed sentence structure, preserving punctuation and whitespace conventions from the corrected source.
- Keep age and address as separate typed fields even where the source mixes them in a single visual line/run.
- Derive all three attestation pronoun occurrences from `state.testator.pronounProfile` through one helper. All occurrences must use the same profile result.
- Confirm exact case and grammatical forms from the corrected source. The map calls them pronouns; the supplied plan illustrates `his/her`. Do not add gender-neutral wording, infer a profile from title, or present pronouns as independent inputs unless the supported source wording and a user-approved profile policy authorize it.
- For an unset profile, do not silently default to a gendered set. Render a visibly empty marker or use a documented safe fallback while the Phase 2/4 user flow ensures selection before saving; do not invent a legal phrase.

### Beneficiaries and guardian representation

- Compile beneficiary rows in current array order and number them from 1. Escape each value and use the first row as the map's `beneficiary.0.*` occurrence.
- Additional beneficiary rows are a deliberate generalization beyond the field map. The compiler may render them in HTML according to the pasted plan, but do not claim that the map/PDF coordinates support those additional occurrences. Report this limitation and do not apply repeater assumptions to a future PDF filler without approved mappings.
- Include the minor/guardian representation block only for rows with `isMinor === true`. Do not infer minor status from age.
- Compose guardian title/name/relationship components into the identity line, then include guardian address and relationship-to-testator as separate mapped values. Preserve approved punctuation and legal wording.
- When the row is not minor, omit its guardian representation text and do not leave orphan commas, parentheses, labels, or blank guardian lines.
- This behavior does not decide whether a guardian recital is legally required; that is an unresolved matter-specific rule.

### Variable recitals

- Keep the four state-backed variable blocks distinct: child/background, guardian appointment, property acquisition, and child enjoyment.
- Insert exactly the provided approved content as escaped text; do not add default clauses, paraphrase, grammar-correct, or normalize legal wording.
- The three map-required blocks remain represented even when blank in an incomplete draft. The guardian appointment block is conditionally included only when the configured minor-beneficiary rule is true and it contains content; do not leave an orphan `WHEREAS` fragment.
- Approved starter wording is not present in the supplied spec or field map. The pasted plan requires approved starting content but gives none. Do not invent it. Before claiming that configured defaults satisfy the pasted plan, obtain approved starter text. The compiler can support approved clause strings, but an empty initial value does not satisfy the requested pre-approved starters.
- If no minor exists, omit the guardian appointment paragraph entirely. If a minor exists and guardian appointment text is blank, omit the paragraph cleanly and report the unanswered legal rule; do not create a default.

### Schedule, closing, and witness heading

- Keep the `SCHEDULE` heading fixed and non-editable despite its red color in the source.
- Insert the property description and four distinct East/West/North/South boundary values at their verified source points.
- Retain all fixed closing and attestation wording verbatim, including source spelling/capitalization quirks unless a correction is visibly present in the approved corrected source.
- Render the `ATTESTING WITNESSES` heading and its surrounding fixed content only as supported by the corrected source. Do not create witness input fields, dummy names, invented blank coordinates, or extra witness rows. The field map marks witnesses `unsupported_v1`.

## Fixed-text reconciliation checklist

Before coding static text, prepare a source-to-compiler checklist covering:

- Centered title and opening statement.
- Testator declaration and transition sentence.
- Beneficiary block labels and minor/guardian conditional block.
- Each variable and fixed recital in source order.
- `SCHEDULE` heading, property-description prefix, and boundary labels/order/punctuation.
- Closing declaration, testator attestation, derived pronoun locations, and witness heading.
- Exact number of static trailing `WHEREAS` paragraphs. Resolve the pasted plan's five-versus-four discrepancy against the corrected source and supplied sanitized PDF; do not use field-marked sample wording as the authority for a correction.

Retain this checklist in the implementation review notes or the compiler's comments where useful. Do not store it in template metadata or expose source technical details to end users.

## Planned implementation sequence

1. Re-read the relevant corrected DOCX text and the corresponding sanitized PDF pages. Record the fixed paragraph inventory and exact phrase reconciliation, especially the trailing `WHEREAS` count.
2. Review `GiftDeedCompiler.ts` and `ReleaseDeedCompiler.ts` for safe escaping, `data-field` conventions, date parsing, and standalone HTML structure. Reuse only compatible techniques; do not copy Gift Deed legal wording or mutate shared styles.
3. Implement local escaping, field-marker, multiline, date, and pronoun helpers in `src/utils/WillCompiler.ts`.
4. Implement pure, deterministic section compilers for execution, testator, beneficiaries/guardians, recitals, schedule, and attestation, then compose the full document in verified source order.
5. Keep all fixed source text verbatim and make dynamic pieces identifiable through stable field markers. Include no witness input fields or sample values.
6. Review the generated output against a sample-free case with unrelated synthetic values. Verify all dynamic values are escaped and no sample transaction data appears.
7. Compile output examples for: (a) one adult beneficiary and no guardian paragraph; (b) a minor beneficiary with guardian details and guardian recital content. These should use explicitly synthetic values and approved recital text only. If no approved starter text has been supplied, report that constraint and use clearly labeled neutral test strings only in local verification; do not treat them as legal defaults or ship them in the compiler.
8. Verify all three pronoun occurrences for each supported profile and ensure unset profile does not silently select one.
9. Run `npx tsc --noEmit` and report the actual output. Run any requested or plan-prescribed compiler checks only; do not add a test framework or modify unrelated tests without explicit user direction.
10. Stop after compiler completion. Report exact path, source reconciliation and remaining conflicts, typecheck result, and any blocked acceptance items. Wait for the user's next `PROCEED` before Phase 4.

## Acceptance and stop gate

- `compileWill` is pure and returns a complete, self-contained HTML document.
- The output is derived exclusively from `WillWizardState`; no sample values, unapproved clause defaults, or independent date/pronoun inputs are added.
- Every user value is escaped, multiline behavior is deliberate, and field markers are stable.
- Both written and numeric date occurrences derive from the canonical date.
- All three pronoun occurrences stay synchronized; unset profile does not silently become male/female.
- Adult rows have no guardian residue; minor rows render only their own guardian block; the guardian recital has no orphan prefix when hidden or empty.
- The schedule heading is fixed, boundaries remain distinct, witness inputs remain absent, and fixed wording matches the corrected source.
- The five-versus-four trailing recital discrepancy is reconciled and documented.
- Beneficiary repeater rows after index 0 are reported as beyond the field map's occurrence support.
- TypeScript check passes, or its exact limitation/failure is reported.

**Do not claim full Phase 3 legal-content acceptance while approved recital starter wording is unavailable or the source paragraph inventory remains unresolved.** The implementation can be structurally complete while those items remain explicit blockers for the applicable acceptance claim.

## Phase exclusions

- No form validation module or config validation changes in this compiler phase. The Will spec requires date, age, requiredness, address, minor/guardian, boundary, and maximum-length validation; plan that work before the wizard can submit generated documents. Do not treat defensive compiler behavior as satisfying the spec's validation requirements.
- No wizard UI, live preview, app route, Document Generator card, task-assignment integration, template/seed registration, server bypass, sanitizer, save/reopen, review, client approval, or signing changes.
- No PDF rendering, coordinate filling, PDF field mapping, or master asset modification.
- No sample-derived defaults, witness controls, new legal clauses, or title-to-pronoun inference.
- No changes to other agreement templates or shared styles.

## Open decisions carried forward

- Supply/approve the exact starter wording for the four variable recital blocks before defaults can satisfy the pasted plan.
- Confirm the final static paragraph inventory and exact source wording, including four versus five trailing `WHEREAS` clauses.
- Confirm the approved grammatical profile options and how unset/unsupported profiles should be handled in the final document.
- Confirm whether guardian appointment recital is optional or required when one or more beneficiary rows are marked minor.
- Confirm policy and output treatment for more than one beneficiary; field map supports only the first occurrence.
- The PDF-master requirement versus HTML proposal remains a documented renderer conflict.
