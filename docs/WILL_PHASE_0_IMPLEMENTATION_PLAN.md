# Will Phase 0 Implementation Plan

## Purpose

Phase 0 will confirm the current Gift Deed implementation as the reference lifecycle for the proposed Will wizard. The repository already contains `docs/GIFT_DEED_CURRENT_LIFECYCLE_TRACE.md`; revalidate that trace against the current source and update or supplement it only if a material path has changed or the trace is incomplete.

This document is the plan for Phase 0. It does not implement the Will wizard, add a Will template, change the reference trace, or run a database seed.

## Phase 0 scope and stop gate

Confirm, with current repository paths and function names, how Gift Deed travels through:

1. Document Generator entry and app routing.
2. Wizard state, configuration, validation, compiler, and live preview.
3. Template registration and template selection.
4. Save Draft / submit request, frontend API, backend generation, sanitization, and database persistence.
5. Vault selection, retrieval, editor rendering, reopening, and draft version saves.
6. Partner review, client review, approval/rejection, signing, final PDF, version history, audit activity, and access checks.

Confirm specifically that Gift Deed is HTML-compiled and does not use the immutable PDF-master fill path. Document this as a Gift Deed reference fact; it does not by itself authorize changing the Will renderer.

**Stop gate:** the Gift Deed reference trace is checked against the current source, any drift is corrected with evidence, and the HTML-versus-PDF architecture choice for Will is reported as a material deviation between the supplied documents. No Will implementation begins. Stop for the user's next `PROCEED`.

## Source material reviewed for planning

The attachments describe a Will based on a four-page A4 source. Their relevant facts and conflicts must remain visible in later phases:

| Source | Planning facts |
|---|---|
| `WILL_IMPLEMENTATION_SPEC.md` | Names `WILL_CORRECTED_ALIGNED.docx` as the approved master candidate; specifies four A4 pages and top-left coordinate mapping; says not to use HTML reconstruction and instead specifies an immutable PDF master and exact coordinate filling. It identifies the field map as authoritative for inputs and occurrences. |
| `will_field_map.json` | Declares template ID `tpl_will`, draft version `1.0.0-draft`, four-page A4 dimensions, red text as variable unless expressly fixed, and 24 semantic field entries: 16 required, three derived pronouns, and five optional fields. It identifies `SCHEDULE` as fixed despite red text and marks witnesses `unsupported_v1`. The provided bounding boxes were finite, non-zero, and within the declared page bounds in a static check; this is not a full PDF-to-map visual validation. |
| `WILL_SANITIZED_TEMPLATE.pdf` | Four pages and sample-free text. Its redacted variable spaces remain visibly blank; it is not itself proof that all mapped fields can be filled without layout changes. |
| `WILL_FIELD_MARKED_TEMPLATE.pdf` | Four pages showing marked input regions and the original sample transaction. It contains personal/sample values and is reference-only; do not copy those values into defaults, seeds, fixtures, or production metadata. |
| `WILL_CORRECTED_ALIGNED.docx` | Text extraction matches the corrected sample wording, including the sample testator, minor beneficiary/guardian, property recitals, boundaries, derived pronouns, and witness heading. It preserves the source's witness heading without editable witness coordinates. A visual render of this DOCX was not completed in this environment; the supplied PDFs were visually reviewed. |
| Pasted “Will Template — Complete Implementation Plan” | Defines nine gated phases and explicitly chooses an HTML-compiled wizard in place of the PDF-master renderer described by the spec. It says this is a deliberate architecture override, not a correction to the spec. It keeps the field map, legal wording, witness limitation, and derived pronoun requirements as source constraints. |

The pasted implementation plan also makes these proposed generalizations or unresolved points visible for later phases:

- It expands `beneficiary.0.*` into a repeatable beneficiary list. The field map only contains the index-0 occurrence; later phases must keep this labeled as a deliberate product generalization and decide how additional beneficiaries are represented in the HTML output.
- It proposes internal gender/profile state for pronouns, while requiring pronouns to be derived and not exposed as separate inputs. Do not assume a title or salutation reliably determines pronouns without a deliberate design decision.
- It requires pre-approved starting wording for variable recital blocks, but the supplied spec/map do not provide those approved defaults. Do not invent legal language to fill this gap; resolve before implementing recital defaults.
- It says five trailing short WHEREAS clauses are static but enumerates four after the ownership and child-enjoyment paragraphs. The corrected DOCX extraction shows four trailing fixed WHEREAS paragraphs. Later compiler work must reconcile the exact paragraph inventory against the corrected source.
- Witness-name fields remain unsupported in v1. The existence of the `ATTESTING WITNESSES` heading is not authorization to add witness inputs or blank coordinate slots.

The supplied implementation plan is reference material for Phase 0, not authority to conceal its architecture deviation. Unless the user changes direction, carry its declared HTML proposal forward as the proposed direction and show that it differs from the PDF-master spec before any rendering work begins.

## Current trace candidate

The trace candidate is `docs/GIFT_DEED_CURRENT_LIFECYCLE_TRACE.md`. It already names these source areas, which Phase 0 must verify at their current locations:

- `src/components/generation/DocumentGenerator.tsx` — guided ID and Gift Deed entry card.
- `src/App.tsx` — `gift_deed_wizard` route to `GiftDeedWizard`.
- `src/components/agreements/GiftDeedWizard.tsx`, `src/config/agreements/giftDeedConfig.ts`, and `src/utils/GiftDeedCompiler.ts` — state, form/validation, compiled HTML, and preview.
- `server/prisma/seed.ts`, `server/src/services/documents.service.ts`, and `server/src/controllers/templates.controller.ts` — seeded identity and older-organization registration fallback.
- `src/context/AppContext.tsx`, `server/src/controllers/documents.controller.ts`, `server/src/services/documents.service.ts`, `server/src/utils/sanitize.ts`, `src/utils/sanitize.ts`, and `server/src/repositories/documents.repository.ts` — API, generation, content preservation, and persistence/version snapshots.
- `src/components/documents/DocumentsList.tsx`, `src/components/editor/LegalDocumentEditor.tsx`, and the document retrieval service — Vault selection, reopen, and editing.
- Review, client approval, signature, task, and document download paths cited in the trace — state transitions, final output, activity records, and authorization.

These are candidate paths from the existing trace, not presumed proof. Confirm each relevant function name and current call chain before reporting the trace as current. If the implementation differs, record the actual path and explain the difference rather than silently substituting a nearby function.

## Implementation sequence for Phase 0

1. Read `docs/GIFT_DEED_CURRENT_LIFECYCLE_TRACE.md` and search the current source for its template ID, tab name, wizard, compiler, API calls, and backend sanitizer branches.
2. Trace the user-visible entry to the wizard and its task launchers. Confirm state, configuration, validation, live compiler output, and the preview surface.
3. Trace identity registration, generation request, backend authorization and validation, sanitizer behavior, repository transaction, and stored fields. Confirm Gift Deed does not call `fillMasterPdf` in its HTML generation path.
4. Trace Vault selection, authorized document retrieval, editor source selection, canonical HTML display, Save Draft, version snapshot, and reopen behavior.
5. Trace submit-to-review, Partner decision, separate client review action, signing request/completion, final signed/sealed output, audit records, task/status transitions, and permission checks. Label any branch that cannot be confirmed from source alone.
6. Compare each statement in the existing trace to the checked source. Correct stale statements in that trace only if necessary; preserve unrelated local changes. If all statements remain current, reuse the file without duplicating it.
7. Report the architecture conflict: the spec requires a PDF-master renderer while the pasted phased plan selects HTML compilation. State what the current Gift Deed reference does and what the Will proposal changes; do not describe the HTML path as PDF-master fidelity.
8. Report the unresolved later-phase inputs listed above, especially approved recital starter text, the beneficiary repeater generalization, pronoun selection, and the corrected source's exact fixed WHEREAS count.
9. Stop before Phase 1. Do not add Will source files, template metadata, schema fields, sample fixtures, PDF assets, routes, or UI in Phase 0.

## Evidence and limitations

Phase 0 evidence is source evidence: current paths, function names, and verified call chains. Screenshots or source code alone do not prove that an external database, authenticated API, notification service, client review link, or signing provider is operational. Do not create a document or mutate a database during this source-trace phase.

The PDF pair has been visually reviewed as four-page references. The corrected DOCX text was extracted, but its visual render could not be completed because the packaged renderer could not locate LibreOffice on its PATH; the supplied PDFs were used for visual cross-reference. This does not block confirming the Gift Deed source trace, but it must not be reported as a visual render of the corrected DOCX.

## Phase 0 completion report

Report:

- Whether `docs/GIFT_DEED_CURRENT_LIFECYCLE_TRACE.md` was current, and any changes made to correct it.
- Verified current paths/function names for authoring, persistence/reopen, review, signing, final output, audit, and permissions.
- Confirmation that Gift Deed uses the compiled HTML lifecycle rather than the PDF-master fill branch.
- The Will renderer conflict between the supplied spec and pasted implementation plan, stated plainly.
- The field-map/source discrepancies and unresolved choices reserved for the relevant later phases.
- Any source-only limitation; do not claim live database or end-to-end behavior from repository inspection.

Do not start Phase 1 before the user sends `PROCEED`.
