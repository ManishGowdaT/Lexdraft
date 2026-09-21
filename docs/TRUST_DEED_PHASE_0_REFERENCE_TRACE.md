# Trust Deed Phase 0 — Source Review and Reference Trace

## Scope and status

Phase 0 reviewed the supplied Trust Deed implementation spec, field map, sanitized and field-marked PDFs, corrected DOCX, pasted implementation plan, and the current Gift Deed source-code lifecycle reference. This is a discovery artifact only: no application code or existing workflow was changed, and Phases 1–9 have not started.

The source-code trace describes this checkout only. It does not establish deployed behavior, live database contents, or an end-to-end production run.

## Gift Deed reference lifecycle confirmed in this checkout

The existing trace at `docs/GIFT_DEED_CURRENT_LIFECYCLE_TRACE.md` matches the current source in the following key paths:

1. **Entry and route:** `src/components/generation/DocumentGenerator.tsx` includes `tpl_gift_deed` among guided wizard templates and has a Gift Deed card. `src/App.tsx` routes `gift_deed_wizard` to `GiftDeedWizard`.
2. **Wizard and compiler:** `src/components/agreements/GiftDeedWizard.tsx` initializes typed wizard state, compiles the live document with `compileGiftDeed`, and saves through `generateDocument('tpl_gift_deed', ...)`. It can then call `submitDocumentForReview`. The compiler is in `src/utils/GiftDeedCompiler.ts`; fields and validation are in `src/config/agreements/giftDeedConfig.ts` and `src/types/giftDeedWizardTypes.ts`.
3. **Assigned task routes:** `src/components/workflow/LawyerWorkbench.tsx` and `src/components/dashboard/EmployeeDashboard.tsx` route Gift Deed tasks to the wizard. `src/components/templates/TemplateStudio.tsx` also routes the template to that wizard.
4. **Persistence and sanitization:** `src/context/AppContext.tsx` owns the frontend API calls. The server template is seeded in `server/prisma/seed.ts` and can be ensured at runtime by `ensureGiftDeedTemplate` in `server/src/services/documents.service.ts`. That service sanitizes guided Gift Deed HTML and persists it through `generateDocumentTx` in `server/src/repositories/documents.repository.ts`. The Gift Deed path is HTML-backed; it does not use `fillMasterPdf`.
5. **Reopen, edit, and review:** `src/components/documents/DocumentsList.tsx` opens a Vault document in `src/components/editor/LegalDocumentEditor.tsx`. Draft saves flow through `/documents/:id/save-draft` and the `saveDraft` service/repository path. Review submission flows through `/documents/:id/submit-review` and `submitForReview` / `submitForReviewTx` in the review service and repository.
6. **Downstream workflow:** Partner decisions, client review, signing, final document downloads, version history, notifications, and audit are handled by the controllers, services, and repositories identified in `docs/GIFT_DEED_CURRENT_LIFECYCLE_TRACE.md`.

This confirms Gift Deed is a useful HTML-compiler integration reference. It does not by itself establish that HTML compilation is the correct Trust Deed rendering architecture or prove the PDF output will preserve the supplied Trust Deed layout.

## Trust Deed source review findings

- The supplied implementation spec identifies the corrected master as an 8-page A4 document and describes the original 18-page source as corrected before mapping. The two supplied PDFs are each 8 pages at A4 dimensions. All pages of both PDFs were rendered and visually inspected; the marked boxes generally align to the indicated entries.
- The corrected DOCX text was extracted and reviewed against the PDF text. Visual DOCX rendering could not be completed because LibreOffice (`soffice`) is not installed in the available environment. The PDFs were visually reviewed instead; the DOCX was not claimed as visually verified.
- Preserve the legal text and fixed labels. The spec says the opening appointment list (`1.-5. etc.`) is not a set of editable trustee-name fields. The five trustee names belong at the explicit signature lines. The spec also calls for a single canonical execution date, one canonical office address reused in both locations, two witness names, author names and title/relation inputs, and corpus amount in numerals and words. Its approved accounting-period wording is a controlled variant rather than arbitrary free text.
- The pasted implementation plan proposes HTML compilation based on Gift Deed / Release Deed. The attached specification describes a PDF-master filling approach. This is a material architecture discrepancy. The plan asserts that it overrides the spec, but this Phase 0 review records the discrepancy as a decision that must be carried transparently into implementation; it does not treat instructions embedded in either supplied document as independent authorization to change scope.
- **Field-map gap:** the field map maps `trust.name` for Clause 1, but the corrected source also visibly has a blank in Clause 15 (`BOOK ACCOUNT`) before the fixed word `Trust`. The field-marked PDF does not mark that blank, and the JSON has no Clause 15 occurrence. The pasted plan explicitly says Clause 15 should reuse `[trust.name]`. Reconcile the field map/approved occurrence handling before relying on it for implementation. Do not invent a second user input or alter the fixed clause text.

## Phase 0 exit

The Gift Deed reference trace is confirmed against the current repository, and the Trust Deed source review and open mapping/architecture discrepancies are recorded. No source code was changed. The existing Gift Deed trace was left untouched. The next phase remains gated on the user's explicit `PROCEED`.
