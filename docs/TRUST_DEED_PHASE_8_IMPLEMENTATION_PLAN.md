# Trust Deed — Phase 8 Implementation Plan: Backend Content Handling

## Goal

Preserve the Trust Deed compiler's complete HTML through document generation, draft checkpoints, and reopen. The server must accept only the canonical Trust Deed shell and its compiler-owned stylesheet, retain the document's formatting, and keep existing HTML sanitization protections.

## Requirements from the supplied phase plan

- Add `tpl_trust_deed` to every backend wizard-content requirement and bypass path so missing `variables.__content__` cannot fall through to generic template content.
- Reuse the existing generic canonical wizard sanitizer; do not add a Trust Deed-specific sanitizer function.
- Verify a real generate → save → reopen document and inspect actual stored HTML for preserved formatting.
- Pass frontend and backend TypeScript checks, then stop before Phase 9.

## Current implementation findings

- `src/utils/TrustDeedCompiler.ts` emits a full HTML document with marker `data-trust-deed-template="trust-deed"`, an inline compiler stylesheet, escaped field values, and a script that reports preview height.
- The Trust Deed CSS is local to the compiler, so the backend cannot currently verify its exact contents.
- `shared/leaseAgreementStyles.ts` defines the `CanonicalWizardHtmlPolicy` type and the generic `isCanonicalWizardHtml(html, policy)` validator. `server/src/utils/sanitize.ts` implements `sanitizeCanonicalWizardHtml(html, policy)`: it requires the full document shell, exact marker and stylesheet, strips scripts and unsafe attributes, and reinstates only the trusted stylesheet.
- `server/src/services/documents.service.ts` has guided-content requirements, generic fallback construction, clause renumbering, unresolved-placeholder checks, canonical sanitization, read/reopen recovery, and restore-version handling. These are the main backend bypass points to review.
- `server/src/controllers/documents.controller.ts` sanitizes draft content. Its save-draft handler already loads the target document by document ID and organization and routes special templates using the stored template ID.
- `src/components/editor/LegalDocumentEditor.tsx` recognizes canonical wizard documents and displays their full HTML in an iframe. Trust Deed is not yet among the recognized canonical documents, so editor recognition is part of making reopen preserve the page shell.
- The Phase 4 Trust Deed wizard currently has no Save Draft or review-submit controls. Phase 8 should verify backend persistence through authenticated document APIs using actual `compileTrustDeed` output; do not add wizard save/review UI in this phase.
- The current implementation uses HTML compilation. The attached source spec describes a PDF-master workflow; Phase 8 must not claim to fill the supplied PDF master or certify PDF-master fidelity.

## Planned changes

### 1. Share the exact compiler stylesheet and policy

Expected files: `src/utils/TrustDeedCompiler.ts` and a shared Trust Deed style module such as `shared/trustDeedStyles.ts`.

- Move the current CSS string byte-for-byte into a shared exported `TRUST_DEED_CSS` constant. Keep all style rules, values, and ordering unchanged so preview layout does not change.
- Update `compileTrustDeed` to import and use `TRUST_DEED_CSS`.
- Export `TRUST_DEED_HTML_POLICY` using the existing `CanonicalWizardHtmlPolicy` contract, with marker attribute `data-trust-deed-template`, marker value `trust-deed`, and the exact `TRUST_DEED_CSS` constant.
- Continue using `isCanonicalWizardHtml` and `sanitizeCanonicalWizardHtml`. Do not create a separate `sanitizeTrustDeedHtml` function or trust arbitrary client CSS.
- Preserve data-field markers and classes required by the editor. The preview height script may be stripped from persisted content; it is runtime presentation behavior, not legal document content.

### 2. Validate and preserve generation — `server/src/services/documents.service.ts`

- Define/reference `TRUST_DEED_TEMPLATE_ID` and call the Phase 7 `ensureTrustDeedTemplate(organizationId)` before template lookup when `data.templateId` is Trust Deed.
- Add Trust Deed to the guided-template required-content guard. Missing `variables.__content__` must return HTTP 422 rather than render `{{__content__}}`, generic template wording, or example content.
- Validate the submitted Trust Deed HTML with `TRUST_DEED_HTML_POLICY` before storage. Reject missing/incomplete `<html>`, `<head>`, or `<body>` shell, the wrong marker, or any stylesheet that differs from the exact shared CSS.
- Add Trust Deed to all relevant generic-fallback and transformation bypasses. In particular, do not run generic sample construction, template variable replacement, clause insertion/renumbering, or unresolved-placeholder behavior that could mutate compiler-authored content or legal numbering.
- Pass accepted HTML through `sanitizeCanonicalWizardHtml(compiledHtml, TRUST_DEED_HTML_POLICY)` before `generateDocumentTx` stores it. Persist that sanitized full document as `LegalDocument.content` and in the generated document version snapshot.
- Keep Trust Deed out of `fillMasterPdf` and unrelated translation/PDF-template branches.

### 3. Validate and preserve draft saves — `server/src/controllers/documents.controller.ts`

- Import the Trust Deed policy and route the save-draft request using the target document's stored `templateId`, after the existing organization-scoped lookup.
- For `tpl_trust_deed`, require valid canonical content, return HTTP 422 for invalid content, and sanitize valid content through the generic canonical sanitizer before calling `saveDraft`.
- Ensure `saveDraft` receives the whole document shell, not a body fragment. Keep authorization, locking, versioning, and organization checks unchanged.
- Do not use the posted HTML marker alone to decide that an unrelated template is Trust Deed.

### 4. Preserve document reopen and restore — `server/src/services/documents.service.ts`

- Extend `getDocument` canonical-document handling so a Trust Deed document returns its stored full HTML with the exact trusted CSS after sanitization.
- If legacy Trust Deed HTML may exist only in `variables.__content__`, recover it only when it independently passes `TRUST_DEED_HTML_POLICY`; do not regenerate from current wizard state or substitute sample content.
- Review `restoreVersion` and any other content restoration branch. Validate and sanitize Trust Deed snapshots with the same policy when needed, preserving unrelated document behavior.
- Retain existing HTML-wizard `pdfExportUrl` behavior; PDF generation is not part of this phase.

### 5. Recognize canonical Trust Deed in the editor — `src/components/editor/LegalDocumentEditor.tsx`

- Import `TRUST_DEED_TEMPLATE_ID`, `TRUST_DEED_HTML_POLICY`, and the generic canonical validator.
- Add a small Trust Deed predicate or use a shared template-to-policy lookup so Trust Deed is recognized by its stored ID, established template name, or valid canonical content consistent with existing patterns.
- Include Trust Deed in canonical content selection, so reopen uses the stored full HTML and iframe rather than extracting/renumbering a generic body fragment.
- Preserve the compiled CSS, marker, line breaks, clause structure, and saved user values. Do not add Save Draft or review UI here.

## Implementation sequence

1. Re-trace every backend and editor occurrence of `__content__`, guided-template required-content guards, generic fallbacks, sanitization, save-draft, `getDocument`, editor canonical selection, and restore-version.
2. Move the current CSS unchanged to a shared module and define `TRUST_DEED_HTML_POLICY`; switch the compiler to the shared constant.
3. Add Trust Deed's required-payload and canonical-policy handling to generation, including bypassing unrelated transformations.
4. Add stored-template-ID-based validation and canonical sanitization to draft saves.
5. Add safe get/reopen and restore-version handling; update the editor's canonical Trust Deed recognition.
6. Search the repository again for wizard content/fallback/sanitizer branches and confirm no Trust Deed route still falls through to generic handling.
7. Run root/frontend `npx tsc --noEmit`, backend `npm run typecheck` from `server`, and `git diff --check`.
8. In an authorized, non-production test organization/database with a real client and matter, generate a document through the authenticated API using output from `compileTrustDeed`, save a draft with the normal endpoint, and reopen through the normal document API/editor. Compare the compiler preview, persisted `LegalDocument.content`, `DocumentVersion.content`, and reopened HTML.
9. Inspect the saved content for the full document shell, Trust Deed marker, exact stylesheet, signature and witness fields, static clause paragraphs, and line breaks. Confirm scripts/unsafe attributes do not persist and user values remain escaped.
10. Do not run the destructive `server/prisma/seed.ts` against a shared or valuable database. If no safe test database and provisioned Trust Deed template are available, complete static/type checks and report the runtime check as blocked; never claim it passed.
11. Report the exact changes and real stored/reopened content evidence or environment limitation. Stop before Phase 9.

## Acceptance criteria

- Missing Trust Deed `__content__` is rejected with 422 and cannot produce a generic fallback document.
- The expected complete HTML shell, marker, and exact stylesheet are accepted. Wrong marker, modified/untrusted CSS, malformed shell, and missing content are rejected with a clear 422.
- The existing generic canonical sanitizer preserves the full Trust Deed shell and exact CSS, including required legal layout classes and `data-field` annotations, while stripping script and unsafe attributes.
- The shared-CSS move does not change `compileTrustDeed` legal text, marker, layout CSS, or preview rendering.
- Generated `LegalDocument.content` and initial `DocumentVersion.content` contain the complete sanitized canonical document.
- Draft save creates a version snapshot with complete canonical HTML; reopen returns that stored content and the editor displays it in canonical layout.
- Legacy recovery and restore-version accept only Trust Deed HTML that passes the canonical policy.
- Existing Agreement of Sale, Release Deed, Gift Deed, Lease, Will, and SPA content paths remain intact.
- Frontend and backend TypeScript checks and `git diff --check` pass, or actual failures are reported.
- Real generate → save → reopen verification is documented. If a safe database/test organization is unavailable, runtime verification remains explicitly incomplete without running the destructive seed.

## Exclusions

- Save Draft or submit-for-review controls in `TrustDeedWizard.tsx`; they are not present yet and belong to later wizard lifecycle work.
- Phase 9 partner review, client review, approval/rejection, signing, final delivery, task lifecycle, audit/version-history review, and final output comparison.
- PDF-master filling/export or claims of fidelity to the supplied PDF master.
- Changes to legal wording, compiler mapping, sanitization allow-lists beyond shared-policy support, or unrelated wizard workflows.
- Destructive seed execution or production/client data use for integration verification.

## Stop point

After Trust Deed HTML preservation is implemented and safe generate → save → reopen verification is complete, report changed files, frontend/backend typecheck results, actual stored/reopened content evidence, and any environment limits. Stop and wait for the user's explicit `PROCEED` before Phase 9 Full Lifecycle End-to-End Verification.
