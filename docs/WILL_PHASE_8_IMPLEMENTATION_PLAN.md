# Will Phase 8 Implementation Plan — Backend Content Handling

## Purpose

Carry the Will wizard's compiled, self-contained HTML through document generation, draft saves, and reopen without losing its page shell or formatting. Validate canonical Will content before accepting it, preserve only compiler-owned CSS during sanitization, and retain the existing XSS protections. This phase stops after a real generate → save → reopen verification; the broader review, client approval, signing, and final lifecycle belong to Phase 9.

## Source plan requirements

- Add `tpl_will` to every backend wizard-content bypass/required-content path so the generic template fallback cannot create a different document when Will HTML is missing.
- Ensure the generic canonical wizard sanitizer can preserve Will output safely. Do not add a third one-off sanitizer function; generalize the existing canonical-policy approach shared with Lease Agreement.
- Verify formatting using an actual saved and reopened document, not only source inspection or a compiler preview.
- Run TypeScript checks for both frontend and backend.

## Current implementation findings

- `src/utils/WillCompiler.ts` emits a complete HTML document, uses the marker `data-will-template="will"`, and contains a local `willStyles` stylesheet. Field values are HTML-escaped by the compiler.
- `server/src/services/documents.service.ts` currently has special required-content checks and fallback branches for existing guided templates, routes generated HTML through a sanitizer, and contains document-read recovery logic for prior canonical templates.
- `server/src/controllers/documents.controller.ts` sanitizes draft content at the save-draft endpoint. It has template-specific canonical handling for Lease and marker-based routing for other wizard templates; Will needs a canonical validation path here as well.
- `server/src/utils/sanitize.ts` contains a `sanitizeCanonicalWizardHtml(html, policy)` helper that validates the compiler marker and exact stylesheet before preserving the whole-document shell and reinserting trusted CSS after DOMPurify sanitization.
- `server/src/repositories/documents.repository.ts` snapshots document content and variables on generation and draft save. Keep storage and version semantics unchanged; fix content handling before persistence.

## Planned changes

### 1. Share Will's compiler-owned stylesheet and policy

Expected files: `src/utils/WillCompiler.ts`, `shared/leaseAgreementStyles.ts` or a suitably named shared canonical-wizard policy module.

- Move/export the Will stylesheet as a shared compiler-owned constant and have the frontend compiler consume that same constant. Avoid copying a second CSS string into server code.
- Define a Will `CanonicalWizardHtmlPolicy` with:
  - marker attribute `data-will-template`
  - marker value `will`
  - the exact trusted stylesheet constant used by `compileWill`
- Keep the generic validator strict: require a complete HTML/head/body shell, the correct marker, and stylesheet byte-equivalence (allowing only the existing documented trim behavior).
- Do not trust arbitrary client-submitted `<style>` contents or loosen the generic sanitizer to preserve any stylesheet.
- Keep the shared helper reusable; avoid a Will-only sanitizer function in `server/src/utils/sanitize.ts`.

### 2. Enforce required canonical content during generation
Expected file: `server/src/services/documents.service.ts`.

- Add `tpl_will` to the guided-template required-content guard so missing `variables.__content__` returns a clear 422 and never generates from `{{__content__}}` or generic fallback/demo data.
- Validate submitted Will HTML against the canonical Will policy before document persistence. Reject missing, malformed, wrong-marker, or modified-stylesheet content with a 422.
- Add Will to any wizard bypass/fallback branches that would otherwise synthesize generic content or run ordinary variable replacement on the compiled document. Preserve the submitted canonical HTML as the document's source content; do not inject unrelated template clauses or replace compiler-owned markup.
- Route valid Will HTML through the shared `sanitizeCanonicalWizardHtml` path before storage.
- Do not add Will to an unrelated master-PDF fill or translation flow.

### 3. Preserve and validate draft saves
Expected file: `server/src/controllers/documents.controller.ts`.

- For `tpl_will`, validate the posted draft against the canonical Will policy and reject invalid content with 422.
- Sanitize valid draft content using the same shared canonical sanitizer before `saveDraft` creates its immutable version snapshot.
- Keep authorization, locking, task, and version checks unchanged.
- Ensure marker detection is not the sole authorization boundary: resolve the document by ID and organization and route by its stored `templateId`, as the current Lease-specific branch does.

### 4. Preserve canonical content on reopen
Expected file: `server/src/services/documents.service.ts`.

- Inspect the existing document-read path (`getDocument` and its canonical recovery branches).
- Ensure Will documents return their stored canonical HTML intact after safe sanitization. If legacy versions can have content only in `variables.__content__`, recover it only when it passes the Will policy; do not replace unrelated or malformed documents.
- Ensure the reopen response uses the current stored document content/version, not stale wizard state or regenerated sample content.
- Preserve the existing `pdfExportUrl` behavior used for canonical wizard HTML; this phase does not generate a PDF.

### 5. Keep all other flows scoped

- Preserve existing Agreement of Sale, Release Deed, Gift Deed, Lease, and SPA behavior while generalizing the canonical policy helper.
- Do not change clause semantics, Will text, wizard validation, task assignment, review workflow, client approval, signing, or PDF/master-template generation.
- No sample data, defaults, fabricated records, or legal text changes.

## Implementation sequence

1. Trace all `__content__`, guided-template, sanitizer, save-draft, and get-document branches in the current source before editing; preserve unrelated worktree changes.
2. Move/export the compiler-owned Will CSS through a shared module and add the Will policy using the existing canonical wizard policy type.
3. Update `WillCompiler` to consume the shared CSS constant without changing the rendered HTML or text.
4. Add `tpl_will` to the generation required-content/bypass conditions; validate canonical payloads and route through the generic policy-based sanitizer.
5. Update the save-draft endpoint to route by stored template ID, validate and sanitize Will content, and return 422 for invalid canonical content.
6. Add safe Will canonical-content handling to the document read/reopen path, including guarded legacy recovery only if supported by current storage behavior.
7. Review restore-version and any alternate save route to ensure they cannot reintroduce content loss; make only the narrow changes required for canonical preservation.
8. Run frontend and backend TypeScript checks (`npx tsc --noEmit` in the root/frontend project and `npm run typecheck` in `server`).
9. With an authorized test organization/client and non-production database, generate a real Will document, save a draft checkpoint, reopen it through the API/UI, and compare the compiler preview, stored `content`, saved `DocumentVersion.content`, and reopened HTML.
10. Inspect the saved/reopened output for the full `<html>/<head>/<body>` shell, exact compiler stylesheet, Will marker, representative typography/layout classes, paragraph breaks, and multiple beneficiaries; confirm user text remains escaped and unsafe tags/attributes do not survive.
11. Report exact files changed, typecheck results, stored/reopened content evidence, and any environment limitation. Stop before Phase 9.

## Verification and acceptance criteria

- Missing `__content__` for `tpl_will` is rejected with 422; no generic fallback document is produced.
- Canonical HTML with the expected Will marker and exact trusted CSS is accepted and sanitized while preserving its complete document shell and formatting.
- Modified/untrusted stylesheet, wrong marker, malformed shell, or non-canonical Will content is rejected or safely sanitized according to the canonical policy; arbitrary CSS is never reinserted as trusted CSS.
- Generation persists full canonical HTML in `LegalDocument.content` and its initial `DocumentVersion.content`.
- Save Draft creates a new version with complete canonical HTML; reopen returns the same visible formatting and content.
- `variables.__content__` legacy recovery is used only when stored content is not canonical and the recovery payload independently passes Will canonical validation.
- Existing canonical wizard sanitizer behavior remains intact.
- Frontend and backend TypeScript checks pass, or actual failures are reported.
- Real generate → save → reopen evidence is captured; no mock record is used to claim acceptance.

## Exclusions

- Full Phase 9 workflow: Partner Review, Client Review, approval/rejection, signing, task assignment end-to-end, audit-history review, and final document comparison.
- PDF master-template registration, PDF filling, PDF export, and print-layout certification.
- Reworking or rewriting Will legal wording or adding clauses/fields.
- Broad sanitizer allow-list relaxations or trusting arbitrary styles from the browser.
- Any database reset or destructive seed execution; use an isolated authorized test database and test fixtures with non-sensitive data.
