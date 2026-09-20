# Special Power of Attorney — Implementation Plan

## Objective

Add a built-in Special Power of Attorney template with a guided, step-based authoring experience modeled on the existing `GiftDeedWizard`, while preserving the supplied source document’s legal wording and approved master layout. Generated documents must continue through LexDraft’s existing save, vault, assignment, lawyer editing, partner review, approval, and applicable downstream flows. This plan does not authorize changes to unrelated templates or to shared PDF rendering behavior.

## Source materials and authority

User-supplied references reviewed:

- `C:\Users\Manish gowda\Downloads\special power of attorney.docx` — source wording and paragraph/run structure.
- `C:\Users\Manish gowda\Downloads\SPECIAL_POWER_OF_ATTORNEY_SANITIZED_TEMPLATE.pdf` — approved sanitized master, verified at 3 pages and 612 × 1008 pt, with sample values removed.
- `C:\Users\Manish gowda\Downloads\SPECIAL_POWER_OF_ATTORNEY_FIELD_MARKED_TEMPLATE.pdf` — visual reference for marked variable regions.
- `C:\Users\Manish gowda\Downloads\special_power_of_attorney_field_map.json` — proposed field contract and coordinates; it is a draft map, not safe to consume unchanged.
- `C:\Users\Manish gowda\Downloads\SPECIAL_POWER_OF_ATTORNEY_IMPLEMENTATION_SPEC.md` — requested immutable-master/shared-`fillMasterPdf` architecture and QA requirements.

The approved PDF master is authoritative for page count, page dimensions, coordinates, fixed wording, editable spans, continuation positions, layout, and pagination. The user confirmed the supplied sanitized and marked PDFs as the approved 3-page master at 612 × 1008 pt. Record these verified values in mapping/configuration metadata. The DOCX is a source-comparison reference, not authority to force the PDF into a different page count or layout. The marked PDF and JSON help locate intended data but must be checked against the approved master. Never place the sample parties’ personal data into defaults, fixtures shipped to production, template text, or generated output.

## Findings that affect implementation

The approved master is verified as 3 pages at 612 × 1008 pt. It includes the title/execution details, principal and attorney-holder identity/address blocks, a case-specific recital, ten fixed powers, a mixed case reference in clause 9, a property schedule, Karnataka-specific stamp-duty text, specimen-signature space, and two witness slots. Treat the approved master’s page count and dimensions as mapping metadata; do not create a fourth page or force the DOCX/generated output into a different count.

The supplied map needs correction before it can drive rendering:

1. Several fields share overlapping rectangles (e.g. title/name and relation type/name) although the renderer needs disjoint replacement spans or one composed field per source span.
2. `attorney.address` points to the principal’s page-1 rectangle. Both address blocks span two source lines, while the map represents only one line for each.
3. The map’s schedule boundary fields point to page 2 label positions. The actual boundary colons/value slots continue on page 3; the supplied map gives zero-height page-3 rectangles.
4. Red-marked recital lines contain both variable facts and fixed legal wording. The sanitized PDF removes those red regions, so blindly filling the field map could omit source wording. The same mixed-span issue applies to execution, identity, relation, age/address, and schedule text.
5. Witness and specimen-signature supplemental inputs have no complete, validated layout contract. They must not be overlaid into guessed positions.
6. The recital is case-specific; no generic replacement text is supplied. Karnataka Article 41(f) stamp-duty wording is also jurisdiction-specific. Neither may be silently generalized or presented as universally applicable.

Consequently, Phase 1 must establish a corrected, reviewed source-span contract before UI/compiler implementation. Do not bypass `fillMasterPdf` occurrence safety checks or falsely mark mappings partner-reviewed to make generation work.

## Architecture decision

Use a dedicated SPA wizard component and typed form state, matching the user’s requested guided workflow and the local `GiftDeedWizard` pattern. For final document creation, follow the supplied spec’s immutable sanitized-PDF master and shared `fillMasterPdf`/existing persistence lifecycle. The wizard may compile canonical field values and composed source-span replacements, but must not create a parallel PDF renderer or rebuild the document in HTML/canvas. Preview and generated PDF must use the same corrected field/occurrence contract.

The source-specific powers 1–10 and Article 41(f) wording remain fixed for source variant v1. The case recital must require its supported case inputs unless a separately counsel-approved variant is added. Do not offer arbitrary clause editing or infer legal substitutions. Witness/signature input controls are deferred unless their source placement and existing signature-asset workflow are verified.

## Scope

In scope:

- A dedicated SPA typed model, validation/configuration, deterministic source-span composer, wizard UI, and PDF preview of every page of the approved master.
- Stable built-in template registration and version metadata, organization-safe and idempotent.
- Reuse of the existing PDF master storage, shared fill service, document generation, save/vault, and task/review lifecycle.
- Focused tests and regression checks proving other template flows remain unchanged.

Out of scope:

- Changes to Gift Deed, Release Deed, Manual DOCX Selection, or other template content/behavior.
- A new general-purpose PDF renderer, global changes to `fillMasterPdf`, schema migration, payment/signature feature changes, or redesign of review permissions.
- Legal advice, legal certification, or inventing jurisdiction-specific/transaction-specific language.
- Deploying to Render/Supabase or changing production data/configuration.

## Phases and gates

### Phase 0 — Source lock and complete content inventory

1. Preserve source files unchanged and record hashes/page geometry for the DOCX and both PDFs; confirm the approved master’s verified 3-page/612 × 1008 pt identity against the source document and marked reference.
2. Inventory every paragraph, run, fixed clause, red/sample span, page break, schedule label, signature/witness slot, and repeated/derived reference.
3. Reconcile DOCX source text with the sanitized and marked PDFs; record any conversion glyph discrepancies without silently correcting legal wording.
4. Record the exact current project baseline/worktree and trace Gift Deed entry → wizard → generation → persistence → assigned task → lawyer/partner workflow.

**Gate:** A reviewed content inventory identifies which exact source text is fixed and which spans are variable; source/reference discrepancies are documented. Mapping/configuration metadata records the approved master’s verified page count (3) and dimensions (612 × 1008 pt).

### Phase 1 — Corrected field and occurrence contract

1. Replace the draft coordinate map with a versioned mapping contract based on measured approved-master PDF coordinates, top-left origin, verified page dimensions/page count, and non-overlapping spans. The approved master is authoritative for coordinates and page geometry.
2. Represent mixed spans as fixed text + editable data + fixed text. Preserve connectors and labels; never erase a full red line where only part is client data.
3. Map both principal and attorney blocks independently, including all address lines, titles, relation markers/names, and ages.
4. Map the recital’s individual variable spans and derive attorney references from the canonical attorney data. Map clause 9’s case reference to the same canonical case data.
5. Correct schedule property number/measurement and all four boundary value positions across the page-2/page-3 continuation. Validate the colon-only page-3 slots and preserve their unusual positions.
6. Explicitly classify unsupported optional fields. Do not expose witness/signature inputs until usable positions and asset handling are established.
7. Mark every field’s label, type, requiredness, section/step, validation, maximum length, rendering transform, occurrence(s), font/style/line metrics, source variant, and privacy-safe sample-free metadata.

**Gate:** Automated contract validation proves all coordinates are finite, within the approved master’s page bounds, on the correct page, non-zero, and non-overlapping except explicitly modeled subspans. Metadata records the verified approved master page count and dimensions. Every visible variable slot has a mapping and every fixed source clause remains accounted for. No sample values are shipped in production metadata.

### Phase 2 — Master asset and shared PDF-fill compatibility

1. Verify the sanitized master’s fixed text, page count, and page dimensions against the supplied source document and marked reference. The approved PDF master remains authoritative for all layout and wording decisions. If sanitized redaction removed fixed legal text, produce a corrected sanitized master from the supplied source while keeping all sample/client values removed.
2. Store only the approved sanitized master under the existing template asset/storage convention; do not package the sample-filled source DOCX or marked PDF as a production master.
3. Confirm the existing `fillMasterPdf` contract can safely fill every approved occurrence with correct fonts, baselines, line metrics, date handling, pagination, and continuation behavior.
4. If an occurrence cannot be safely represented by the current service, stop and document the exact limitation. Do not modify shared renderer behavior as a convenience in this template task; obtain explicit scope approval for any necessary shared change.
5. Build a representative fill fixture using synthetic data only and render every page of the approved master for visual comparison.

**Gate:** The approved master contains the full fixed source wording, no sample PII, and retains the approved source page count and page dimensions. Shared fill succeeds without bypassing review gates or modifying unrelated page content.

### Phase 3 — Typed SPA state, field configuration, validation, and composition

1. Add a dedicated SPA type/config file; do not extend Gift Deed types or compiler.
2. Define canonical sections: execution; principal; attorney holder; case/authority; property schedule; confirmation/review.
3. Implement strict date, age, relation-option, length, requiredness, multiline-address, and case/reference validation. Preserve user-entered legal names/addresses and punctuation.
4. Compose the exact source spans deterministically from canonical inputs. Derive attorney references and clause 9 case reference from a single source of truth.
5. Keep powers 1–10 and source stamp-duty wording immutable for v1. No arbitrary clause toggles or unsupported fallback recital.
6. Add unit tests for validation, mixed-span boundaries, composed source text, derived references, escaping, missing data, and sample-value exclusion.

**Gate:** Every input maps to the corrected source contract; compiled values cannot leave sample names, stale case references, orphaned connectors, or blank required slots.

### Phase 4 — Dedicated guided wizard and preview

1. Add a dedicated `SpecialPowerOfAttorneyWizard` with step navigation, inline validation, accessible labels, back/continue behavior, and retained values.
2. Keep assigned-task client/matter locked to that task, following the established Gift Deed safeguards.
3. Render every page of the approved master in the PDF preview using the shared occurrence map and same values/composition that final generation will use. No separate HTML reconstruction.
4. Show applicable-case/jurisdiction limitations clearly in the wizard; do not imply the source clauses apply universally.
5. Gate save/submit until the required fields validate and preview has no unresolved mapped content.

**Gate:** A complete synthetic record previews on every page of the approved master without overflow, overlap, sample residue, missing fixed wording, or changed page dimensions/page count.

### Phase 5 — Registration and existing document lifecycle integration

1. Choose a stable unique template ID (proposed `tpl_special_power_of_attorney`) and register it idempotently for each organization using established built-in template behavior.
2. Persist only the new template’s metadata, approved master asset, field occurrences, and version snapshot. Avoid a schema migration unless repository inspection proves one is required; any schema expansion is a separate approval gate.
3. Add only the necessary app tab/route and template entry points (Document Generator, assigned-task open paths, and any existing template selector path relevant to this wizard).
4. Call the existing document generation API with the correct template ID, version, canonical values, organization/client/matter/task IDs, and priority/due date.
5. Ensure save draft and submit-for-review actions follow established behavior; preserve author ownership, task association, version history, authorization, audit, and partner review.
6. Verify generated SPA PDFs remain readable/editable through the same document editor and later approval/rejection and client-facing paths as comparable templates.

**Gate:** The template is selectable/assignable and saves through the normal lifecycle; tenant scoping, ownership, review permissions, and historical document handling remain intact.

### Phase 6 — Safe registration, privacy, and failure handling

1. Make registration safe on repeat calls and concurrent requests; do not rewrite existing rows/assets unexpectedly.
2. Ensure no personally identifying source examples appear in UI defaults, logs, tests shipped as production fixtures, or generated documents.
3. Fail closed on unknown values, absent/unreviewed occurrences, invalid coordinates, missing master assets, unsupported clause variants, and invalid required fields.
4. Test interrupted storage/DB registration behavior and confirm retries do not create duplicate templates or orphaned records.
5. Confirm no new environment variables, dependencies, or deployment commands are needed; document any actual requirement if discovered.

**Gate:** Security and tenant-boundary tests pass; failure paths are actionable and do not silently create partial/unsafe documents.

### Phase 7 — Verification and release readiness

1. Run focused tests for the contract/map, compiler/composer, wizard validation, and persistence/generation path.
2. Run relevant existing tests for Gift Deed and shared PDF filling/document lifecycle, then full frontend/backend typecheck/build and applicable test suites.
3. Render and visually inspect every generated page for at least: short values, long names, two-line addresses, long boundary values, non-ASCII text, and changed case/attorney references.
4. Compare against the approved sanitized master: approved page count/dimensions, fixed wording, page breaks, clause sequence, boundary continuation, signature/witness geometry, and absence of source samples. Do not compress or repaginate content to force a presumed page count.
5. Exercise end-to-end: template selection → fill/preview → save draft → assigned lawyer opens/edits → submit → partner review/approve/reject → applicable existing downstream actions.
6. Run regression checks for unchanged Gift Deed, Release Deed, other PDF templates, Manual DOCX Selection, and unrelated document workflows.
7. Report exact changed files, verification commands/results, any baseline failures, remaining legal/configuration limitations, and manual deployment steps. Do not label production-ready if a gate is incomplete.

**Gate:** All required tests and visual checks pass; no unapproved shared behavior or unrelated template changes are present. Legal review of the source’s applicability remains separate from software QA.

## Expected narrow implementation surface

Likely new files (final list subject to the Phase 0 search):

- `src/types/specialPowerOfAttorneyTypes.ts`
- `src/config/agreements/specialPowerOfAttorneyConfig.ts`
- `src/utils/SpecialPowerOfAttorneyCompiler.ts` (source-span/value composer, not a new PDF renderer)
- `src/components/agreements/SpecialPowerOfAttorneyWizard.tsx`
- Focused tests under `tests/unit/` and relevant integration tests.

Potentially touched existing files, only when the corresponding integration is demonstrated necessary:

- `src/context/AppContext.tsx`, `src/App.tsx`
- `src/components/generation/DocumentGenerator.tsx`
- `src/components/templates/TemplateStudio.tsx`
- `src/components/dashboard/EmployeeDashboard.tsx`, `src/components/workflow/LawyerWorkbench.tsx`
- `server/src/services/documents.service.ts`, template registration/seed code, and narrowly scoped PDF asset setup.

Do not change `server/src/services/pdfTemplateFill.service.ts`, Prisma schema/migrations, existing template compilers, or unrelated workflow components unless a verified compatibility blocker is found and separately approved.

## Acceptance checklist

- [ ] Corrected field map passes geometry, overlap, source-span, and no-sample-data checks.
- [ ] Sanitized master is complete, sample-free, source-faithful, and retains the approved page count and dimensions.
- [ ] SPA wording/powers/order remain source-derived; no unapproved legal wording is invented.
- [ ] Case recital and clause 9 references remain synchronized with canonical case inputs.
- [ ] Preview and generated PDF use the same values and field mapping.
- [ ] Every generated page renders correctly for normal and long inputs.
- [ ] Template registration is idempotent and organization-scoped.
- [ ] Assignment, lawyer editing, partner review, vault, versioning, and downstream behavior follow existing workflow.
- [ ] Existing Gift Deed and other template flows pass regression checks.
- [ ] Build/test results and known limitations are reported accurately.
