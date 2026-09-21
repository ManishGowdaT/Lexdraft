# Mortgage Deed Phase 0 Reference Trace

**Status:** Phase 0 complete; no Mortgage Deed application code changed. This trace records repository behavior and checks the supplied references. It does not approve an implementation architecture or claim that any Mortgage Deed workflow has been built or exercised against a live database.

## Phase 0 result

The repository already contains a Gift Deed lifecycle trace at `docs/GIFT_DEED_CURRENT_LIFECYCLE_TRACE.md`. I cross-checked its main points against the current source files and confirmed the Gift Deed implementation is a code-authored HTML wizard. Its state is compiled to HTML for the live iframe preview and sent through the standard document-generation/persistence path.

There is a material architecture conflict in the Mortgage Deed inputs:

- `MORTGAGE_DEED_IMPLEMENTATION_SPEC.md` directs the implementation to use the approved PDF master and exact occurrence map, says not to rebuild the deed as HTML, and says not to change shared PDF renderer behavior.
- The pasted Mortgage Deed plan explicitly calls for the Gift Deed / Release Deed HTML compiler, says not to use the PDF-master approach, and proposes copying fixed legal text into an HTML compiler.

The Gift Deed trace confirms what exists in the repository; it does not resolve which Mortgage Deed source instruction should control. No renderer, legal wording, routing, seed, or shared workflow was changed in Phase 0. The Mortgage Deed renderer choice must be settled before Phase 1 implementation.

## Supplied source review

### Approved source and mapped fields

- The sanitized Mortgage Deed PDF reports **6 A4 pages** at **595.304 × 841.89 pt**. It is not an interactive AcroForm (`Form: none`); the supplied field-marked PDF shows the visual input targets.
- Both supplied PDFs have six pages. Visual review of all pages confirms the document order, fixed legal sections, and that the Schedule's four boundary rows appear together on page 6. Page 5 ends at “Bounded by:-”; page 6 begins with “On the East”, followed by West, South, and North, then market value, stamp duty, and witness/signature labels.
- The field map contains **37 canonical semantic fields** and **51 mapped occurrences**. The marker inventory is page 1: 24, page 2: 8, page 3: 9, page 4: 1, page 5: 3, page 6: 6. All 37 fields are marked required in the map.
- Repeated property-number and principal amount locations are derived from canonical values. Loan amount in numeric form and words are separate canonical inputs. Market value numeric and words are separate fields. Mortgagee relation type is split across two marked rectangles in its source line and must still be treated as one semantic value, not duplicate inputs.
- The four boundary values target separate blank areas on page 6 to the right of the existing labels and colons. The map says not to cover those fixed labels.
- The source has no witness-name blanks. `WITNESSES:`, `1.MORTGAGOR`, and `2.MORTGAGEE` are fixed wording; no witness-name controls are supported by this source in v1.
- The corrected DOCX text extraction preserves the source clauses and shows the boundary list after “Bounded by:-”. Text extraction alone cannot verify page layout. Its rendering could not be checked here because the DOCX renderer requires LibreOffice `soffice.exe`, which is unavailable on PATH. The sanitized PDF was visually reviewed and confirms the approved six-page layout and page-6 boundary grouping.
- The spec names `mortgage deed(2).docx` as its source, but that filename is not present in Downloads. The available DOCX references are `MORTGAGE_DEED_CORRECTED_ALIGNED.docx` and `mortgage deed.docx`. This filename discrepancy is recorded rather than assuming they are interchangeable.
- PDF text extraction returns a replacement glyph for the quoted phrase around “due date”; this is an extraction/font issue and is not evidence that the visible legal wording should be changed.

### Fixed wording and implementation constraints from the supplied materials

The implementation spec and field map identify the definitions and mortgage covenants, Karnataka Stamp Act Article 34(b) sentence, and witness/role labels as fixed source content. They require mapped spans to preserve surrounding connectors and labels, value-fit validation instead of shrinking, no generated amount-in-words substitution, no sample-data defaults, and the boundary rows to stay grouped on page 6. The supplied plan also says not to modify other agreement workflows. These are recorded source constraints; this phase does not change any workflow.

## Current Gift Deed reference trace

The following patterns were confirmed in the current repository. Paths and line references are from this checkout on branch `feature/client-review`.

| Concern | Current Gift Deed implementation |
|---|---|
| Dedicated state/defaults | `src/types/giftDeedWizardTypes.ts:1-69` defines a dedicated state and blank defaults. `witnessCount` defaults to `2`, so the reusable pattern is a dedicated model, not the Mortgage plan's all-empty values verbatim. |
| Section configuration/validation | `src/config/agreements/giftDeedConfig.ts:1-140` provides wizard sections, field labels, required flags, conditional questions, and validation. |
| Compiler and preview HTML | `src/utils/GiftDeedCompiler.ts:1-133` compiles the current state deterministically. CSS is embedded in that compiler file; there is no separate `shared/giftDeedStyles.ts` in this checkout. `GiftDeedWizard.tsx:38-39, 50-59, 80-82` derives HTML with `useMemo`, places it in iframe `srcDoc`, listens for iframe height messages, and validates step navigation. |
| Save / submit | `GiftDeedWizard.tsx:60-76` validates, serializes state plus `__content__`, calls `generateDocument('tpl_gift_deed', ...)`, optionally calls `submitDocumentForReview`, then opens the editor. The selected task's client, matter, priority, due date, and task ID are passed through. |
| Submit result caveat | The current Gift Deed wizard awaits `submitDocumentForReview` but does not check its returned boolean before navigating and showing its own success toast. The helper in `src/context/AppContext.tsx:710-742` returns `false` on failure and displays an error. A future Mortgage implementation should explicitly handle this result rather than copying that reporting behavior blindly. |
| Repeat save / edit semantics | The Gift Deed wizard calls `generateDocument` for each save action; it does not reopen an existing document's wizard state or call `saveDocumentDraft` in that wizard. Existing documents are edited in `LegalDocumentEditor`, whose draft save/version-history lifecycle is separate. This distinction should be considered when choosing Mortgage persistence behavior. |
| Entry points and task routing | `src/App.tsx:22, 54, 101` imports/routes the wizard and marks it self-scrolling. `DocumentGenerator.tsx:90, 616-617` lists the template among guided IDs and exposes the featured card. `LawyerWorkbench.tsx:221-222` routes `tpl_gift_deed` tasks to `gift_deed_wizard`. |
| Registration | `server/prisma/seed.ts:232-237, 453` creates Gift Deed only when absent and adds its initial version only for a newly created template. `server/src/services/documents.service.ts:82-96, 451` lazily creates it for an organization and tolerates a concurrent unique-create race. |
| Persisted content / reopen | `server/src/services/documents.service.ts:318-320, 710, 837-838` recognizes, requires, and sanitizes Gift Deed HTML. `generateDocumentTx` in `server/src/repositories/documents.repository.ts:237+` creates the document, version snapshot, and optional task link in one transaction. The server load path can restore canonical HTML from saved variables if document content is not canonical; the editor handles later edits and draft versions. |

The checked-in `docs/GIFT_DEED_CURRENT_LIFECYCLE_TRACE.md` supplies the wider review, client-delivery, signing, audit, and permission path references. Those are source-code traces, not evidence that external email, live database, public review links, or signing integrations were executed in this phase.

## Evidence and commands

Commands run for this read-only phase:

```powershell
pdfinfo.exe C:\Users\Manish gowda\Downloads\MORTGAGE_DEED_SANITIZED_TEMPLATE.pdf
pdftoppm.exe -png -r 65 C:\Users\Manish gowda\Downloads\MORTGAGE_DEED_SANITIZED_TEMPLATE.pdf tmp/pdfs/mortgage-phase0/sanitized
pdftoppm.exe -png -r 65 C:\Users\Manish gowda\Downloads\MORTGAGE_DEED_FIELD_MARKED_TEMPLATE.pdf tmp/pdfs/mortgage-phase0/marked
$map = Get-Content C:\Users\Manish gowda\Downloads\mortgage_deed_field_map.json -Raw | ConvertFrom-Json
$map.fields.Count
($map.fields | ForEach-Object { $_.occurrences.Count } | Measure-Object -Sum).Sum
```

The `pdfinfo` result reported six A4 pages and no AcroForm. `pdfplumber` text extraction was run across all six pages of both PDFs; `python-docx` extracted the corrected DOCX text. The field map was parsed and counted with PowerShell. Repository routes, compiler, wizard, registration, sanitization, and persistence were located with `rg` and checked in source. Contact sheets are in `tmp/pdfs/mortgage-phase0/sanitized-contact.png` and `tmp/pdfs/mortgage-phase0/marked-contact.png`.

## Environment limitations

- The corrected DOCX could not be rendered for visual comparison because `soffice.exe` is unavailable. Its text was extracted; the sanitized and marked PDFs were rendered and visually inspected.
- No Mortgage Deed implementation, live database, email, client-review link, or signing action was run. Phase 0 is a reference trace only.
- The working tree already contains unrelated changes from earlier tasks. This phase added only this trace file and temporary PDF review artifacts; no existing application code was changed.

## Phase 0 gate

The Gift Deed reference trace is confirmed against real repository paths. The Mortgage Deed source contract and six-page boundary alignment are reviewed. **Do not start Phase 1 until the PDF-master versus HTML-compiler conflict is resolved by explicit user direction.**
