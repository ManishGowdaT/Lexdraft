# Special Power of Attorney — Phase 1 Mapping Contract Verification

> **Rendering decision update:** The later approved “Pivot to HTML-Compiled Wizard” supersedes this document only where it describes PDF-master rendering, coordinate overlays, or PDF-only preview/final output. The approved PDFs and field map remain references for source wording, semantic inputs, and fixed/variable classification. PDF coordinates and page geometry are archival source-reference metadata; the HTML compiler does not use them to reproduce layout. Canonical field IDs and the fixed v1 recital/powers/stamp-duty content remain in force. Witness names are now explicit inputs; witness signature marks remain unsupported.

## Gate result

This is the corrected Phase 1 source contract only. It does not implement the SPA wizard UI. The approved sanitized PDF master is authoritative and verified as **3 pages, 612 × 1008 pt per page**. Packaged master SHA-256: `4C2074FC5C6E08EF776CAAB429DDF2655C010FD19A6D06E041A5939625087C22`.

The full machine-readable contract is in [`field-map.json`](<field-map.json>). Its coordinate convention is PDF points with a top-left origin. The map contains no sample client data. Under the approved HTML pivot, those coordinates are retained as source-audit metadata and are not used by preview or final output.

## Canonical user inputs — exactly one control per item

All inputs below are semantic/canonical inputs. Repeated rendering locations are listed separately and must not create additional controls.

| Group | Required/optional user inputs |
|---|---|
| Execution | `execution.date` (required), `execution.place` (required) |
| Principal | `principal.title` (optional), `principal.full_name`, `principal.relation_type`, `principal.relation_name`, `principal.age_years`, `principal.address_line_1`, `principal.address_line_2` (the rest required) |
| Attorney holder | `attorney.title` (optional), `attorney.full_name`, `attorney.relation_type`, `attorney.relation_name`, `attorney.age_years`, `attorney.address_line_1`, `attorney.address_line_2` (the rest required) |
| Case / authority | `case_context.appellant_name`, `case_context.appeal_number`, `case_context.authority_name`, `case_context.authority_short_name`, `case_context.authority_location`, `case_context.respondent_number`, `case_context.absence_reason` (all required) |
| Property schedule | `schedule.property_number`, `schedule.measurement`, `schedule.boundary_east`, `schedule.boundary_west`, `schedule.boundary_south`, `schedule.boundary_north` (all required) |
| Witnesses | `witnesses.witness_1_name`, `witnesses.witness_2_name` (both required) |

**Total: 31 canonical user inputs.** The two address lines are separate input values in the existing state contract. Each mapped value is represented exactly once. Relationship choices are limited to the already supported values; no additional legal variants are implied here.

Authority short name and authority location are explicit required inputs. Neither may be inferred from `authority_name`. Those exact canonical values populate their approved source positions; the appeal number is synchronized between the recital and Clause 9.

## Derived values — never separate controls

- `execution.day_number`, `execution.day_suffix`, and `execution.month_year` are generated from `execution.date`; ordinal suffix retains the marked superscript placement.
- `case_context.respondent_number` is split into its numeric and suffix spans; the suffix remains superscripted.
- `case_context.attorney_reference` is copied from `attorney.full_name` for the recital occurrence.
- `principal.gender` and `attorney.gender` are metadata only and do not affect v1 output.

## Fixed wording and conditional/unsupported content

- `case_context_case_specific_v1` is the single supplied, approved v1 recital variant. Its semantic values are required; the recital itself has no user-editable text control. No alternative clause wording is introduced.
- Fixed recital connectors, including `Whereas,`, `has filed an Appeal no.`, `before the`, `in which I am the`, `due to my`, `Hence it is my desire to appoint`, and `as my law full attorney to do the following acts and deeds.`, remain in the master. Only the mapped values replace source spans.
- Clause 9 fixed connectors (`vakalath in appeal no.`, `pending before the`, punctuation) remain untouched; only appeal number, explicitly entered authority short name, and explicitly entered authority location are filled.
- Powers 1–10, schedule labels, colon marks, stamp-duty wording, signature area, witness heading, and numbered `1.` / `2.` markers remain fixed source content. Only the two witness names are editable; no signature uploads or signature inputs are supported.
- Witness-name entry areas are blank source spans to the right of the fixed `1.` and `2.` markers. Witness names are user inputs; witness signature areas remain unsupported and are not exposed.

## Corrected source occurrences and coordinates

Every rectangle is `[x, y, width, height]` in points. Runtime geometry is in `shared/specialPowerOfAttorney.ts`; the JSON map enumerates all 34 editable occurrences. Main corrections:

| Source content | Page | Corrected rectangle(s) |
|---|---:|---|
| Execution day number / superscript / month-year / place | 1 | `[96.25,129.61,20.25,13.2]`; `[116.5,130.29,6.75,9.93]`; `[172.07,129.61,68.37,13.2]`; `[261.19,129.61,64.25,13.2]` |
| Principal title, name, relation type/name, age | 1 | `[72.1,186.41,22.33,13.2]`; `[94.43,186.41,88.35,13.2]`; `[72.1,202.01,23.63,13.2]`; `[99.89,202.01,91.73,13.2]`; `[147.68,217.61,16.11,13.2]` |
| Principal address lines | 1 | `[105.87,233.21,172.48,13.2]`; `[72.1,248.81,337.45,13.2]` |
| Attorney title/name, relation type/name, age | 1 | `[72.1,336.81,22.33,13.2]`; `[94.43,336.81,57.3,13.2]`; `[72.1,352.41,23.63,13.2]`; `[99.89,352.41,88.35,13.2]`; `[147.68,368.01,16.11,13.2]` |
| Attorney address lines (corrected to attorney rows) | 1 | `[105.87,383.61,172.48,13.2]`; `[72.1,399.21,337.45,13.2]` |
| Recital: appellant, appeal no., authority | 1 | `[135.19,504.11,141.04,13.2]`; `[427.04,504.11,69.42,13.2]`; `[97.62,522.01,315.95,13.2]` |
| Recital: respondent digit/suffix, absence reason, derived attorney name | 1 | `[72.1,539.91,8.06,13.2]`; `[80.15,540.59,7.8,9.93]`; `[210.95,557.81,97.56,13.2]`; `[72.1,575.71,64.19,13.2]` |
| Clause 9 appeal no. / authority short name / location | 2 | `[298.8,374.71,69.38,17.21]`; `[500,374.71,35.36,17.21]`; `[72.1,398.11,67,17.21]` |
| Schedule property number / measurement | 2 | `[443.59,685.51,78,17.21]`; `[143.34,718.91,108.42,17.21]` |
| Four boundary values after the colon-only source layout | 3 | East `[80,70.51,464,17.21]`; West `[80,103.91,464,17.21]`; South `[80,137.31,464,17.21]`; North `[80,170.71,464,17.21]` |
| Witness 1 / Witness 2 names after fixed number markers | 3 | Witness 1 `[88.1,508.11,451.52,17.21]`; Witness 2 `[88.1,675.51,451.52,17.21]` |

Witness coordinates were measured from the approved master’s extracted text boxes: fixed `1.` is `[72.1,512.32,12.21,13]` and fixed `2.` is `[72.1,679.72,12.21,13]` in top-left PDF coordinates. The editable boxes begin at x=88.1, preserving the markers with a 3.79 pt gap, and end at x=539.62, aligned to the source text’s right edge. The y positions use the established source-map top offset and align with each marker baseline. Page 3 is verified at 612 × 1008 pt; both boxes have positive dimensions and remain within page bounds.

The four page-3 boxes have finite positive height and width and start after the source colon at x=72.1; the colon is not cleared or reprinted. Page-1 line boxes use a tight 13.2 pt vertical extent to prevent neighboring editable-line rectangles from overlapping. The value text itself remains subject to the existing fit gate so no mapped value causes reflow.

## Required automated verification

`validateSpecialPowerOfAttorneyMapping()` and its unit test check finite coordinates/baselines, positive dimensions, approved page bounds, expected source page for page-specific values, and pairwise non-overlap of editable spans. Contract tests verify the 31 unique user-input IDs, one control each, 36 mapped occurrences, the fixed recital classification, and that only the specimen-signature area remains unsupported. These checks remain useful for auditing the PDF source map, but do not constrain HTML layout. The approved pivot uses fixed source clauses and canonical values in a separate HTML compiler; it does not use coordinate replacement. The shared `fillMasterPdf` implementation remains unchanged at this stage.

## Phase 1 file scope

- `shared/specialPowerOfAttorney.ts`: variable-only fill contract, canonical composition, explicit authority inputs, recital span split, boundary extents, mapping validator.
- `server/src/services/specialPowerOfAttorneyTemplate.service.ts`: align its SPA value-fit tolerance with the PDF filler’s exact mapped-width check; no renderer/filler behavior changed.
- `tests/unit/SpecialPowerOfAttorney.test.ts`: geometry, non-overlap, canonical input/derived-value contract.
- `tests/integration/SpecialPowerOfAttorneyPdfFill.test.ts`: approved page geometry and mapped-value fit regression assertions.
- `docs/templates/special-power-of-attorney/field-map.json`: corrected machine-readable source contract.

No Gift Deed, shared PDF filler, unrelated template, or SPA wizard UI files are part of this phase. The approved PDF master was not altered.

## Phase 1 gate status

The original PDF mapping gate passed its geometry/page/overlap checks and PDF fill integration checks. That historical result does **not** mean the HTML pivot is implemented or that HTML output retains the approved PDF layout. The pivot compiler is separately tested; live wizard integration and end-to-end document lifecycle are later phases.
