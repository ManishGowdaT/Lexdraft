# Agreement Word Download Implementation Plan

## Objective

Add **Word (.docx)** beside every agreement PDF download/export option across Partner, Lawyer, Client, and authorized email review flows. Keep existing PDF routes, previews, signing, permissions, and workflow behavior intact. `.docx` is the standard Word format; `.docs` is not a Word file extension.

This document is a plan only. Implementation should follow the phases and acceptance gates below.

### Implementation status — 14 October 2026

Word downloads implemented for the staff agreement editor, client released document page, verified email review page, and manual DOCX template generation dialog. Existing PDF options remain present. Saved manual DOCX generation also accepts `format=docx`.

HTML snapshots export as editable OOXML. Existing source DOCX template generation reuses native package filling. PDF-based and sealed agreements export labelled visual/reference copies. Historical client/email downloads use their authorized snapshot or version-specific PDF; they never reconstruct an older agreement from current template values. No database migration, additional dependency, or environment variable was introduced. The options are enabled directly as requested.

Validation: frontend production build, backend compilation, 42 focused tests, production-compiled sample exports, and LibreOffice opening/rendering of editable and visual DOCX fixtures passed. Tenant/account/download permission checks and exact client release version were covered. Live deployment, browser end-to-end interaction, and Microsoft Word inspection remain deployment acceptance checks; no production service or data was modified.

## Findings from the current code

- Staff PDF downloads use `server/src/controllers/documents.controller.ts` and authenticated staff routes in `server/src/routes/documents.routes.ts`. They include ordinary and sealed PDF paths and enforce download permissions.
- `src/components/editor/LegalDocumentEditor.tsx` has PDF download and print/export behavior. Downloads must use the active account's existing authenticated request mechanism.
- Client download UI is in `src/pages/client/ClientMatterPages.tsx`. `getClientReleasePdf` in `server/src/services/client-portal.service.ts` authorizes a release and uses its exact document version; Word must preserve this boundary.
- Email review downloads use `/review/:token/pdf` in `server/src/routes/client-approval.routes.ts` and verification logic in `server/src/services/client-approval.service.ts`.
- `server/src/services/manualDocxGeneration.service.ts` already fills an original DOCX ZIP package and writes `generated.docx` before LibreOffice PDF conversion. This is the best reusable source for native Word exports.
- `server/src/services/manualDocxLifecycle.service.ts` currently renders using current document variables and the template source. Historical/client exports require an immutable source/model/value snapshot rather than current variables or a subsequently edited template.
- `src/components/templates/ManualDocxTemplateCreator.tsx` exposes Generate PDF actions. Template generation controllers return PDF buffers.
- PDF-template agreements use stored PDF assets and mapped PDF layout data; they do not automatically have a faithful editable Word source.

## Phase 0 — Complete inventory and export contract

1. Inventory every agreement download action: editor, vault/list/detail actions, generated agreement previews, client released documents, email approval pages, signing completion pages, delivery/payment pages, and manual template generation dialogs. Record file, handler, endpoint, version selection, permission, and source type.
2. Distinguish actual downloads from preview/print-only controls. Preserve preview and browser print; add Word to download menus, not to PDF viewers themselves.
3. Define shared export capabilities: available formats, exact version, signed status, source kind, and unavailable reason. Base capabilities on authorization and renderable data, never UI role alone.
4. Define contract tests and representative fixtures before changing production behavior.

**Gate:** all download surfaces mapped; expected behavior agreed for HTML, DOCX, PDF-only, historical, and signed documents.

## Phase 1 — Version-safe Word generation

Create a shared server export service accepting an already-authorized immutable document snapshot. It must not save drafts, change status, or regenerate signatures.

### Native DOCX templates

- Extract package filling into a function returning a DOCX buffer. Make the existing PDF function call that same function before its unchanged conversion stage.
- Preserve original paragraph/run formatting, tables, headers/footers, and page setup; keep package validation and size limits.
- For historical releases use version-bound field values, model mappings, page setup, and source bytes. Determine whether these are already persisted. If missing, add additive immutable snapshot storage and backfill only records with provable matching source/version data.
- Never silently export current data for an older client release. Unsupported old records get a clear unavailable reason until safely recovered.

### HTML agreements

- Generate genuine OOXML from sanitized persisted HTML using a maintained, license-reviewed library selected during implementation.
- Map headings, paragraphs, bold/italic/underline, alignment, lists/numbering, tables, page breaks, margins, paper size, and supported fonts/images.
- Support Kannada and other languages used by the project. Word pagination may differ across installed fonts; do not promise pixel-identical PDF layout.
- Block scripts, external resource fetching, unsafe URLs, and embedded active content. Limit document and image sizes.

### PDF-only templates

- Do not rename a PDF to DOCX or depend on unreliable automatic PDF-to-Word conversion.
- Build Word from a validated structured source if one exists. Where only PDF page assets exist, provide an explicitly labelled **Word visual copy** with page images and matching page dimensions, explaining that text is not editable. Validate multi-page size/readability.
- If an editable Word output is required for these templates, create a separate source-template conversion task; this is a fidelity constraint, not something a download button solves.

**Gate:** every supported source generates a valid DOCX; no changes to PDF output, saved content, or workflow. Snapshot gaps identified and handled explicitly.

## Phase 2 — Authorized endpoints

- Add a staff DOCX route alongside existing PDF routes, for example `GET /api/documents/:id/docx`, with validated optional version selection.
- Reuse staff organization, assignment/document visibility, and `download_documents` permission checks. Obtain authorization through shared existing policy rather than copying weaker checks.
- Add `GET /api/client/releases/:releaseId/docx` using the exact authorization/revocation and version rules of the released PDF. Confirm actual route naming against the inventory before implementation.
- Add an email review DOCX endpoint beside the PDF endpoint using the same token, security-code verification, expiry, revocation, and released-version validation. A signing token must not grant broader document access.
- Send the DOCX MIME type, safe attachment filename containing the version, private/no-store cache headers, and `nosniff`.
- Return existing structured error responses. Bound conversion execution and concurrency; clean isolated temporary directories. If exports exceed request limits, use a separately designed queued export flow.

**Gate:** authorized users get only their permitted version; unauthorized and expired/revoked access fail; concurrent account sessions remain isolated.

## Phase 3 — Download UI everywhere

- Use a consistent Download menu with **PDF (.pdf)** and **Word (.docx)**, preserving existing page styling and interactions.
- Apply it to every surface recorded in Phase 0, including generated agreements and email HTML pages where applicable. Keep existing PDF default actions working.
- Reuse the existing session-aware authenticated fetch/refresh path. Handle loading, double-click prevention, errors, file names, blob cleanup, keyboard navigation, and mobile menus.
- Surface format-specific limitations before download: signed reference copy, visual PDF-based copy, or unavailable historical source.
- Keep permission-disabled controls consistent. Hidden buttons alone must never substitute for server authorization.

**Gate:** all inventory items covered and the active account downloads the expected file/version.

## Phase 4 — Signed documents and integrity

- Keep the stored sealed PDF as the authoritative signed artifact and preserve its existing hash/verification behavior.
- Offer DOCX as **Word reference copy** with a visible statement that editing the copy does not amend the signed agreement. Do not describe a DOCX as cryptographically sealed unless a separate OOXML signing design is implemented.
- Bind reference copy content to the signature request's exact document version. Include signature representations only from authorized persisted records for that version; never infer signatures from another request/version.
- For PDF-native sealed agreements use a visual copy of the actual sealed PDF if a faithful structured source is unavailable.
- No changes to signer order, tokens, consent, signature completion, rejection/revision, delivery, payment, or email send behavior.

**Gate:** sealed PDF remains byte-identical; Word cannot be confused with the verified signed artifact.

## Phase 5 — Verification and controlled rollout

1. Verify native DOCX filling, HTML formatting, multilingual text, page setup, tables, multi-page documents, corrupt packages, and malicious HTML/resource references.
2. Verify tenant isolation, assigned lawyer access, Partner access, disabled downloads, release revocation, expired email tokens, historical version accuracy, and independent sessions.
3. Compare existing PDF behavior/output against baseline fixtures. Verify rejection/edit/resubmission and signing workflows remain intact.
4. Open generated DOCX fixtures in Microsoft Word and LibreOffice; inspect rendered pages and confirm editable content where advertised.
5. Verify backend/frontend builds and focused integration/browser flows, including errors, narrow screens, and simultaneous downloads.
6. Stage against the development database first. Release behind a default-off `ENABLE_WORD_DOWNLOADS` flag; enable only after gates pass. Document any additive snapshot migration and safe backfill separately.
7. Observe export failure rates, duration, memory, and output size without logging agreement contents/tokens. Roll back by disabling Word exports; PDF functionality remains available.

## Completion criteria

- Every agreement PDF download surface offers the appropriate Word alternative or an explicit, accurate unavailable reason.
- Word files are real DOCX packages with safe filenames and correct content/version.
- Existing access rules, account sessions, PDF exports, reviews, signatures, and delivery remain unchanged.
- Signed and PDF-only limitations are communicated clearly.
- Historical/template-source dependencies are verified before release; no destructive database operation or production-data rewrite is needed.

## Manual/deployment work expected

- Install the selected Word-generation dependency through the normal lockfile/build process.
- Apply an additive migration only if Phase 1 proves immutable source snapshots are missing; review the migration and backfill on development data first.
- Configure the Word feature flag when ready. Reuse existing storage settings; no new public storage bucket or public agreement URL is required.
- Have a reviewer open representative DOCX downloads in Microsoft Word before production enablement.
