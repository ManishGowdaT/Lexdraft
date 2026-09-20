# Gift Deed Dedicated Workflow Revised Implementation Plan

## Task and constraint

Implementation approach updated per the user's latest direction (2026-09-19): build a dedicated, code-authored Gift Deed guided wizard modeled on the existing Release Deed wizard, compiler, and document lifecycle. This is no longer the immutable-PDF-overlay architecture described in the earlier sections below. The earlier PDF-first requirements remain historical source-fidelity requirements, not the renderer being implemented. A code-authored HTML template cannot guarantee pixel-identical reproduction of the supplied 11-page source; it must not be represented as such.

The Gift Deed has its own stable ID, `tpl_gift_deed`, wizard state, code-authored HTML compiler, and entry points. It is not Manual DOCX Selection and is not a variant of Release Deed. The existing Release Deed field `acquisitionType: 'gift_deed'` means a Gift Deed as prior title history; it is not a Gift Deed instrument. That field and all existing Release Deed behavior remain unchanged.

## Source of truth and inspection status

The user identifies the authoritative reference as an 11-page Gift Deed. The supplied DOCX's extracted text and PDF pages confirm: title `GIFT DEED`; execution date/place; one Donor; one Donee; definitions for each; three WHEREAS paragraphs; “NOW THIS DEED OF GIFT WITHNESSETH AS FOLLOWS”; 12 numbered operative clauses; a Schedule Property section; witness section; Donor and Donee signatures/names; possession/acceptance wording; and a `DRAFTED BY:` heading. Preserve the PDF's wording, spelling, capitalization, punctuation, clause sequence, colors, page flow, and layout without silent corrections.

Three local references exist: the original `C:\Users\Manish gowda\Downloads\Gift deed - .doc` (26,624 bytes), supplied `C:\Users\Manish gowda\Downloads\Gift deed - .docx` (26,635 bytes), and supplied `C:\Users\Manish gowda\Downloads\Gift deed - .pdf` (121,710 bytes). The PDF was rendered and all 11 A4 pages were visually inspected. It is the current visual source of truth; the `.docx` is a structural/text companion, not a proven visual equivalent. Its text normalized against PDF text matches apart from PDF page-number strings and whitespace; this does not establish layout parity. The original `.doc` itself has not been independently rendered, so the PDF is treated as the user's original export based on the conversation context. PDF SHA-256: `D8B730A8644CCC5224EF58B58E8491B734EB6D2D161D686384DA131E40B68841`; DOCX SHA-256: `8EC9A1CCD4BA76DDFE1512B593CA45927CF0E5B542B3EB5ABD2D1CBA87C11E18`.

The DOCX structure has A4 geometry, a 3.5-inch top margin, 1-inch other margins, predominantly justified body paragraphs, 82 tab elements, 9 cached rendered-page-break markers, no tables, and manual tab/space positioning in party/address/signature blocks. Its metadata reports 11 pages. The inspected source PDF also visibly has intentional-looking but uneven whitespace, fully justified lines with stretched word spacing, red/orange runs on selected source text, and open signature/witness areas across pages 10–11. Thus the odd spacing is present in the provided PDF reference too; it cannot be attributed solely to DOCX conversion. Do not "repair" these characteristics by guessing. A PDF-first source-preserving template is the strongest way to retain this baseline.

**Phase 0 run status (2026-09-19):** The user-provided PDF was rendered locally to 11 page images and every page was inspected. Page inventory: (1) title/execution and Donor block; (2) Donee block and first recital start; (3) first recital continuation and remaining recitals; (4) operative heading, clause 1, clause 2 start; (5) clause 2 continuation and clauses 3–5 start; (6) clauses 5–8; (7) clause 8 continuation and clauses 9–10; (8) clauses 11–12 and schedule start; (9) schedule continuation and four boundaries; (10) execution/witness area and Donor/Donee signatures with acceptance text start; (11) acceptance continuation, repeated Donee signature, `DRAFTED BY:`. Page-level field occurrence coordinates still need a checked mapping before implementation. Structural DOCX extraction confirms 90 paragraph nodes/no tables/one section and text-level parity with the PDF after whitespace normalization except the PDF's 11 page-number strings. Text extraction substitutes `�` for typographic quote characters in a few spans; the rendered PDF shows the quote glyphs, so this is not confirmed as document corruption.

**Phase 1 run status (2026-09-19):** Added an isolated Gift Deed state/config, field validation, source hash identity, and top-left PDF-point occurrence map under `src/config/agreements/giftDeedPdfSourceMap.ts`. The PDF SHA-256 and A4 page geometry were rechecked; mapped locations, Times New Roman 20.04 pt source text, and source colors were measured from the PDF text layer and visually checked against the page renders. The p. 10 witness numerals are blank, not proven name placeholders; no witness fields were added. No source PDF/PII asset was copied into the repository, and no renderer, route, UI, schema, or existing template was changed. Six focused contract/map tests pass. Relationship generalization, witness entry placement, date/name formatting transforms, sanitized production asset, and fill-fit proof remain review gates for later phases.

Repository baseline: branch `feature/client-review` was already one commit ahead of `origin/feature/client-review`. Focused test `npm exec vitest run tests/unit/ReleaseDeedCompiler.test.ts` passed (1 file, 2 tests). The frontend `npm run check` baseline: lint completed with existing warnings; frontend typecheck passed; Vitest had 3 failing tests / 116 total (113 passed): (1) `AgreementOfSaleCompiler.test.ts` expects `data-field="requiresEsign"`; (2) `documentTypesPhase8.test.ts` Agreement-of-Sale signal test timed out at 5 seconds; (3) `pdfTemplateFillPhase6.test.ts` immutable-master-PDF fill test timed out at 5 seconds. `npm run build` then succeeded with a large-chunk warning; `npm --prefix server run typecheck` passed; `git diff --check` passed. No application source, schema, seed, or runtime behavior was changed.

Before implementation, lock the supplied 11-page PDF as the visual master and its SHA-256/version as source identity. The DOCX text was normalized against the PDF and matches except for inserted page numbers/whitespace; the DOCX's layout is not approved as the master. The original `.doc` was not independently rendered, so any claim beyond the user-supplied PDF export remains unverified. Complete the field-to-page/paragraph/occurrence contract from the PDF, then establish and test exact field rectangles against this master before production generation.

## Repository inspection and baseline

- Existing dedicated wizard patterns: `HouseRentalWizard`, `AgreementOfSaleWizard`, and `ReleaseDeedWizard` under `src/components/agreements/`.
- Release Deed has its own state/config/compiler, app tab `release_deed_wizard`, Template Studio and Document Generator routes, task-opening routes, and backend handling under `tpl_release_deed`.
- `server/prisma/schema.prisma` already has `LegalTemplate`, `TemplateVariable`, `TemplateAsset` (binary `Bytes`), `TemplateVersion`, `LegalDocument` (JSON variables/content/version), and `DocumentAsset`. A Gift Deed source/state appears representable without a migration, subject to the final persistence design review.
- Existing document generation special cases include `ensureReleaseDeedTemplate`, canonical Release Deed HTML detection, the `{{__content__}}` wizard-generation branches, editor canonical-content recognition, and explicit wizard IDs in `DocumentGenerator`, `TemplateStudio`, `LawyerWorkbench`, and `EmployeeDashboard`. Every match must be audited individually before implementation; do not bulk-edit matches.
- A repository-wide `rg` check finds no dedicated Gift Deed workflow/template implementation: `gift_deed` appears only as the Release Deed acquisition-history option and in its unit test. This confirms the new instrument should be added independently without changing that existing option.
- Baseline branch at inspection: `feature/client-review`.
- Baseline worktree contained pre-existing untracked `TEMPLATE_IMPLEMENTATION_STANDARD.md`, Gift Deed plan, and unrelated PDF/report artifacts under `output/pdf/` and `tmp/pdfs/`. Preserve these; do not stage, delete, or overwrite them.
- Baseline verification: focused Release Deed compiler test passed (2 tests); full frontend suite result and build/typecheck outcomes are recorded in the Phase 0 run status above.

## Source-derived field contract

The following candidate values were checked against the supplied PDF's extracted text and visually reviewed pages. They are an initial contract, not yet an approved legal form. Every editable item must be mapped to exact page/paragraph/character region and classified as static or editable. Static legal text stays static; do not make a candidate editable merely because it is colored or looks like a variable.

| Source area / PDF pages | Source-backed candidate values | Contract rules |
|---|---|---|
| Execution / p. 1, 10 | Execution date and place | Only expose fields mapped to source values; keep surrounding execution wording static. Place repeats; execution date is cross-referenced on p. 10 rather than restated. |
| Donor / p. 1, 10 | Name; father reference; age; multiline address | Exactly one Donor. One canonical name with occurrence-specific source formatting for party block/signature. |
| Donee / p. 2, 10, 11 | Name; spouse reference; age; multiline address | Exactly one Donee. One canonical name with repeated signature occurrences; no party repeater. |
| Title/property history / p. 2–3 | House-list/site identifiers; village/hobli/taluk; prior sale-deed and registration dates; document/book/page/volume/office details | Include only exact source-backed values. Preserve recital text and source sequence. |
| Relationship/gift intent/acceptance / p. 3–4, 10–11 | Daughter relationship appears in recital; gift and acceptance clauses are present | Relationship is a candidate field only if counsel approves generalization. No clause toggles; keep legal assertions static. |
| Schedule Property / p. 8–9 | Property identifiers/location; measurements/area; built/roof description; facility status; four boundaries | Map repeated values to one canonical field only where exact occurrences are confirmed. Preserve source schedule layout/labels. |
| Witness and execution / p. 10–11 | Two numbered witness positions; Donor/Donee signatures; possession/acceptance; `DRAFTED BY:` | The PDF visibly has numbered but unfilled witness positions; do not expose witness-name fields until counsel confirms the intended insertion area and source-faithful placement. No witness addresses/repeaters. `DRAFTED BY:` is not editable because no value is supplied. |

### Source fidelity and counsel-review observations

- The source visibly contains apparent spelling/wording items including `WITHNESSETH`, `SCHEDULE PROPRETY`, `morefully`, `infavour`, `lies pendants`, and `Bhruhat`. Preserve them in a verbatim source renderer unless counsel confirms a separate legal-copy correction. PDF text extraction emits `�` for some typographic quotes, while the rendered PDF visibly shows quote glyphs; treat that as an extraction encoding limitation, not proven source corruption.
- `DRAFTED BY:` appears without extracted text after it. Do not invent a drafter identity or make it a field until the authoritative rendered source is checked.
- The source contains named parties and a specific property/address/history. Treat these as source sample values, not defaults for a reusable template. Identify every personal/property value occurrence and replace only those verified occurrences through canonical fields.
- This is a source-fidelity and product-contract review, not a legal opinion on title, execution, registration, stamp duty, tax, or enforceability. Before making this a reusable production legal form, have Karnataka property counsel validate the legal sufficiency of the unchanged source and approve any proposed legal-text revisions separately.

### Source inventory (PDF visual review; exact field rectangles recorded in Phase 1)

- Execution (p. 1; closing clause p. 10): date `04.01.2020` in its source phrase and place Bengaluru; the closing execution text repeats place but refers to the date relationally (“day, month and year first above written”).
- Donor (p. 1 and signature p. 10): name appears as `S Ganesh` and `[Sri.S.Ganesh]`; father reference, age, and a multi-line address are also on p. 1. Use one canonical Donor name with occurrence-specific prefixes/punctuation, not duplicated independent fields.
- Donee (p. 2; signatures p. 10 and p. 11): name `Smt.Kavya Ganesh` appears in the party block and signature/acceptance area; spouse reference, age, and multi-line address appear on p. 2. Repeated name occurrences use one canonical value with source-specific formatting.
- Relationship (p. 3): the recital identifies the Donee as the Donor's daughter. The relationship is source content and a candidate field only if counsel approves generalization for reuse.
- Title history (p. 2–3): house-list/site identifiers and location appear in the first recital; sale deed date `23.11.1989`, registration `30.11.1989`, document `6031/1989-90`, Book 1, pages 162–165, Volume 3216, and Sub-Registrar office appear on p. 3.
- Operative body (pp. 4–8): exactly three recitals precede twelve clauses. Clause 1 is on p. 4; clause 2 spans pp. 4–5; clauses 3–5 span pp. 5–6; clauses 6–8 span pp. 6–7; clauses 9–10 are on p. 7; clauses 11–12 are on p. 8. Keep legal wording static unless a verified data occurrence exists; no clause toggles are indicated.
- Schedule (pp. 8–9): property identifiers/location recur from the first recital; dimensions 40 ft × 60 ft, area 2,400 sq. ft., built/roofing description, utilities/facility status, and four boundaries appear. Repeated semantic values should share a canonical field only where exact text occurrence mapping confirms it.
- Execution/signatures (pp. 10–11): p. 10 contains the WITNESSES heading and two numbered but blank positions, Donor and Donee labels/names, and the Donee acknowledgment starts; the acknowledgment continues on p. 11 with a repeated Donee signature and `DRAFTED BY:` heading. No witness-name inputs are enabled in Phase 1 because the PDF does not identify a text region; counsel must confirm placement before any such fields are added. `DRAFTED BY:` has no extracted value and is not a field by default.

### Mandatory clause-to-field matrix (must be completed before implementation)

For **every** editable value, record: exact source wording and page/paragraph/run location; field key and UI label; type; required/optional; validation/formatting; whether static or editable; occurrence locations; output position; and whether the occurrences share one canonical field. Separately inventory all static source paragraphs and all 12 numbered operative clauses so the renderer can prove none were removed, rewritten, reordered, or made conditional. Do not create generic clause toggles. Do not add party/witness repeaters merely because other templates use them.

## Required architecture

Use this source-preserving pipeline:

```text
Immutable, versioned, privacy-sanitized canonical Gift Deed PDF
        ↓
Reviewed page/paragraph map and exact PDF occurrence rectangles
        ↓
Dedicated Gift Deed fields and one canonical state
        ↓
GiftDeedWizard
        ↓
One deterministic immutable-PDF fill pipeline
        ├── Live Preview
        ├── Save Draft / reopen / edit
        ├── Vault and workflow document view
        └── Final PDF
```

- Do not hand-author a second legal deed as hardcoded HTML clauses. Use the source PDF as the visual master and substitute only approved mapped values in a privacy-sanitized canonical copy; static source wording and formatting remain source-owned.
- Do not build separate preview, saved-draft, editor-reopen, and final-PDF legal-content implementations. They must consume the same canonical source identity, mappings, and Gift Deed state.
- One canonical field maps to multiple verified source occurrences. Changing a Donor name, for example, updates the introduction and signature occurrences only where the source confirms those are the same semantic value.
- Reuse `server/src/services/pdfTemplateFill.service.ts` and the existing PDF preview primitives only after tests prove they preserve this source's vector/static page content, colors, spacing, and page flow. Preserve source page geometry, text, colors, order, numbering, schedule, witness/signature placement, and exact mapped rectangles. Do not reflow or rasterize the full deed unless a documented fidelity test proves that is necessary and acceptable.
- The uploaded source includes real party identities, ages, addresses, and property/title particulars. Never place the unredacted source or those values in a public code asset, seed default, or demo template. Produce and visually QA a privacy-sanitized master PDF that masks only the verified sample-data rectangles; keep the original PDF private and unchanged.
- Escape user values and validate mappings. Ambiguous or stale mappings fail safely; they must not silently alter adjacent wording.
- No Manual DOCX Selection UI, generic upload-extract flow, generic editor reconstruction, Release Deed-specific renderer, or Agreement-of-Sale-specific renderer is used. Low-level storage/conversion utilities may be reused only if they are format-appropriate and do not route Gift Deed through the Manual DOCX product flow or change its behavior.

## Phased implementation plan

### Phase 0 — Verify source, inspect integrations, lock the contract

1. Read and visually inspect the complete supplied 11-page PDF. Compare its extracted text with the DOCX companion; record that the original legacy `.doc` was not independently rendered and treat the PDF as canonical per the user's export context.
2. Inventory title, execution text, single Donor, single Donee, their definitions, all three WHEREAS paragraphs, heading, all 12 operative clauses, property schedule, witness/signature blocks, possession/acceptance, and DRAFTED BY. Preserve exact content including the source spelling `WITHNESSETH` if confirmed.
3. Complete the PDF page/paragraph-to-field matrix and static-clause inventory. Identify repeated occurrences and map each semantic value once. Exact coordinate rectangles and source style details are locked in Phase 1 before renderer implementation.
4. Trace House Rental, Agreement of Sale, Release Deed, Manual DOCX Selection, seed/registration, Template Studio, Document Generator, task-opening routes, Save Draft, Document Vault, partner/client review, signing, and final-PDF paths.
5. Search the whole relevant source tree for `tpl_release_deed`, `tpl_agreement_of_sale`, `tpl_house_rental`, `{{__content__}}`, canonical-content checks, and wizard-specific generation branches. Record every occurrence, its behavior, and whether a Gift Deed counterpart is actually needed.
6. Record baseline `git status`, branch, and relevant tests/builds before code work. Preserve unrelated user changes.
7. Decide and record private storage for the untouched source, a privacy-sanitized immutable master PDF, hash/version identity, exact occurrence mapping, and how all lifecycle stages regenerate the same document.

**Gate:** The supplied PDF source and text inventory are verified; page-level field contract and static wording inventory are reviewed; PII-safe storage, PDF renderer reuse, and baseline findings are agreed. Exact mapping rectangles are tested and approved before they are used for generation. No implementation starts before explicit plan approval.

### Phase 1 — Dedicated Gift Deed model and registration contract

1. Add dedicated Gift Deed types/default state (likely `src/types/giftDeedWizardTypes.ts`) for only verified editable values.
2. Add dedicated field/step config (`src/config/agreements/giftDeedConfig.ts`) with one Donor and one Donee; do not expose witness fields until counsel confirms a source-faithful entry area. No arbitrary repeaters or clause flags.
3. Define canonical field keys, validation, multiline/max-length rules, PDF source occurrence IDs/rectangles, source font/color, and occurrence-specific prefixes/punctuation. No source field may be inferred from red text alone.
4. Define versioned Gift Deed source identity and connect it to `tpl_gift_deed`. Store only the privacy-sanitized master, with the untouched PDF private; prefer existing schema capability only if it preserves source hash/version and mapping integrity through the document lifecycle.

**Gate:** Tests prove defaults, validation, source occurrence relationships, and absence of fields/behaviors not in the contract.

### Phase 2 — Dedicated source-preserving renderer

1. Implement a narrow Gift Deed field-map module (for example `src/config/agreements/giftDeedPdfMap.ts`); do not author a separate HTML deed or DOCX reconstruction.
2. Reuse the immutable-master `fillMasterPdf` service with only exact, verified, source-version-bound regions; fail closed on missing, out-of-bounds, stale, or ambiguous mappings.
3. Keep static source pages intact; mask/replace only verified data regions while preserving original page count, page geometry, red/orange/black source styling as approved, schedule, and signature/witness positions.
4. Have the dedicated wizard preview and final PDF use one PDF fill contract. The dedicated wizard may reuse low-level PDF preview/fill utilities without routing users through Manual DOCX Selection or generic template-authoring UI.
5. Test realistic short/long values, wrapping, Unicode names, and multiline address/property descriptions. Reject values that would overlap static text or invalidate the page layout; do not silently shrink or rewrite legal text.

**Gate:** Renderer tests verify all 12 clauses and static content remain present and ordered; repeated occurrences update together; visual comparison against the canonical source passes.

### Phase 3 — Dedicated Gift Deed Wizard and preview

1. Add `src/components/agreements/GiftDeedWizard.tsx` with source-derived steps, one canonical Gift Deed state, field validation, and Save Draft/submit behavior following the established app pattern.
2. Show the complete legal document in the live preview; static legal wording remains visible, current values appear at mapped occurrences, and empty inputs do not remove static source content.
3. The preview uses the dedicated source-preserving renderer; it is not a simplified summary or independently authored HTML contract.
4. Keep Gift Deed-specific state/config/renderer isolated. Use shared presentation elements only where they are already generic and compatible without changing other wizards.

**Gate:** Field edits update every intended occurrence in the preview and do not alter unrelated text/layout. Save from the wizard is wired to the existing document lifecycle.

### Phase 4 — Discoverability and lifecycle integration

1. Add `tpl_gift_deed` and a dedicated app-tab identifier; wire the wizard in `src/App.tsx` and self-scrolling/layout configuration as needed.
2. Add Gift Deed to the same discovery surfaces as equivalent built-in templates: Document Generator, Template Studio, and task-opening controls in LawyerWorkbench/EmployeeDashboard where inspection shows a corresponding route is required.
3. Keep the canonical Gift Deed state/source identity attached through save, reopen/edit, Document Vault, task assignment, partner review, client review, approval/rejection, signing, and final PDF.
4. Add editor recognition or a dedicated document viewer path only if required to prevent generic HTML reconstruction. Do not cause Manual DOCX Selection or existing template editors to change.

**Gate:** End-to-end Gift Deed draft → reopen/edit → review → approval/rejection → signing/final PDF retains the same source and canonical state.

### Phase 5 — Safe template registration and backend generation

1. Register `tpl_gift_deed` using existing built-in template conventions; make seed/on-demand registration idempotent for the template, variables, source asset, and version snapshot.
2. Use `TemplateAsset` or another existing source-capable model only if validated for immutable canonical source/version identity. The current schema has a `Bytes` asset model; schema changes are not presumed necessary.
3. Add only the backend special-case logic actually required. For every search match from Phase 0, report the match and rationale; modify no Release Deed, Agreement of Sale, House Rental, generic generation, or Manual DOCX behavior.
4. Verify tenant scoping, authorization, draft ownership, source asset integrity, version selection, and audit metadata.
5. Ensure Save Draft and reopen call the same source-preserving renderer as preview and final PDF; no fallback to `{{__content__}}` generic HTML or generic editor reconstruction.

**Gate:** Re-running registration creates no duplicates or unintended changes; persisted and re-opened output is equivalent to the preview for the same state.

### Phase 6 — Regression, security, and production verification

1. Unit-test state/config, all 12 clauses, exact static wording, source mapping, repeated values, single-party structure, witness/signature/schedule preservation, special characters, long values, and missing fields.
2. Test persistence: create draft, reopen, edit a canonical value, save again, and assert all mapped occurrences update without content/layout drift.
3. Test lifecycle and tenant/security: create, submit, review, approve/reject, signing, final PDF, authorization failures, tenant isolation, and source-asset integrity.
4. Regression-test House Rental, Agreement of Sale, Release Deed, Manual DOCX Selection, generic document generation, Template Studio, Document Generator, Document Vault, partner/client review, signing, and final PDF for unchanged behavior where shared code is touched.
5. Run frontend/backend typechecks and builds, focused tests, relevant full suites, and safely repeatable seed tests against a disposable/test database only.
6. Generate one complete representative Gift Deed through the production-equivalent runtime; compare source vs live preview vs saved/reopened output vs final PDF for wording, order, paragraph structure, all 12 clause numbers, schedule, witness/signature layout, spacing/alignment, repeated values, and page flow.
7. Report exact changed files, every special-case branch inspected/changed/unchanged, commands/results, visual QA, unrelated failures, and deployment requirements. No production-ready claim while a feature-relevant check remains failing or unverified.

**Gate:** All feature requirements and visual/lifecycle checks pass, adjacent workflows remain unchanged, and evidence is recorded.

## Exact likely file list

### New files expected

- `src/types/giftDeedWizardTypes.ts`
- `src/config/agreements/giftDeedConfig.ts`
- `src/components/agreements/GiftDeedWizard.tsx`
- `src/config/agreements/giftDeedPdfMap.ts` — static, source-version-bound occurrence map; no HTML deed reconstruction.
- A privacy-sanitized canonical Gift Deed PDF asset under a deliberate built-in template asset location or immutable storage for `tpl_gift_deed`; do not bundle or seed the unredacted original PDF.
- Focused tests, likely `tests/unit/GiftDeedPdfMap.test.ts` plus fill-service, state/config, routing, and lifecycle persistence tests.
- A narrowly scoped backend Gift Deed render/service module only if required by the single authoritative rendering path.

### Existing integration files likely to change (only where the trace requires)

- `src/context/AppContext.tsx` — dedicated tab ID.
- `src/App.tsx` — wizard route and self-scrolling layout.
- `src/components/generation/DocumentGenerator.tsx` — first-class discoverability/dispatch.
- `src/components/templates/TemplateStudio.tsx` — open built-in Gift Deed wizard.
- `src/components/workflow/LawyerWorkbench.tsx` and `src/components/dashboard/EmployeeDashboard.tsx` — reopen Gift Deed tasks into the correct wizard where applicable.
- `src/components/editor/LegalDocumentEditor.tsx` — only if required so reopening never reconstructs Gift Deed through the generic editor.
- `server/prisma/seed.ts` — safe template/source/version/field registration, if seed registration is needed.
- `server/src/services/documents.service.ts` — dedicated generation/lifecycle registration only where the audited paths require it.
- Targeted tests for persistence, routing, lifecycle, and regression.

### Explicitly out of scope

- Changes to House Rental, Agreement of Sale, Release Deed, or Manual DOCX Selection workflows or behavior.
- Reusing the Release Deed `gift_deed` acquisition option as the instrument implementation.
- Generic clause toggles, unsupported party/witness repeaters, invented legal language, silent legal copy edits, or an HTML-authored substitute deed.
- Database migrations unless the Phase 0 schema/contract review proves one necessary and an additive compatibility plan is approved.
- Broad refactoring or cleanup.

## Approval boundary

The pasted review explicitly says to stop after producing the revised plan and not implement until it is reviewed and explicitly approved. Phase 0 now has a visually inspected 11-page PDF source, page/section inventory, text comparison, baseline test/build findings, and a proposed PII-safe PDF-first path. Exact per-field PDF rectangles, sanitized-master QA, and any legal-copy corrections remain future gates; no source file or application code was edited. Wait for explicit approval of this revised plan before any code changes.

## Phase 2 attempt and safety gate (2026-09-19)

The user approved proceeding with the isolated renderer and asked that it follow the established agreement workflow. That workflow was traced: built-in immutable-PDF agreements use `fillMasterPdf` and the existing document persistence/download lifecycle; this phase must not alter those shared paths or other agreements.

**Phase 2 is not production-ready and is intentionally stopped before renderer integration.** A first sanitized raster candidate was generated and visually inspected. The inspection found source sample values still visible in mixed legal-recital paragraphs and fragments where some masks did not cover the complete value. The current map also confuses whole mixed-content lines with discrete field slots: personal/property values are embedded in the long recital/title-history text, while adjacent fixed legal wording must remain verbatim. The source uses the same red/orange styling for both variable-looking sample data and static recital text, so color alone cannot safely separate them. Enlarging masks to cover whole lines would remove source legal wording and violate the user's exact-text/layout requirement. The candidate also has mapping errors such as an incomplete age span. Therefore the candidate is rejected and must not be used, uploaded, seeded, or deployed.

The invalid generated master and its one-off builder were removed from the repository. The private source PDF was not changed. No renderer, route, UI, seed, schema, or existing agreement implementation was added or modified. The Phase 1 map/config remains a draft analysis artifact and is not a verified production map. Focused Phase 1 tests do not establish source-value removal or visual fidelity.

**Required gate to resume safely:** use an authoritative Gift Deed source with the sample person/property details already removed by the document owner/counsel while preserving the exact legal copy and layout, or obtain a counsel-approved per-span data/static-text specification for every sample occurrence (including the mixed recital and title-history paragraphs). Then independently verify every page for residual sample details, preserve static copy, validate field fit/overflow with dummy values, and only then implement the renderer using the existing immutable-PDF workflow. No existing agreement should be changed.
