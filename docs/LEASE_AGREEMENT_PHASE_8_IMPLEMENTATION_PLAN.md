# Lease Agreement Phase 8 Implementation Plan

## Phase 8 scope and stop gate

Preserve the Lease Agreement compiler's complete HTML through the real backend document lifecycle: guided generation, initial persistence, retrieval by Vault/editor, and a draft save followed by reopen. Use the HTML compiled by `compileLeaseAgreement` as the document source. Do not introduce the immutable PDF-master/coordinate-fill flow described in the supplied spec.

The compiler currently emits a full document with `<html>`, `<head>`, a `<style>` block, `<body>`, `data-lease-agreement-template="lease-agreement"`, `data-field` spans, and a script used for page sizing. The generic sanitizer is fragment-oriented and allowlists neither the document shell nor the marker, stylesheet, and data-field attributes. Phase 8 must test that behavior directly and preserve only the markup needed for the canonical Lease HTML document while continuing to remove active content.

**Stop gate:** using a real authenticated user and a disposable/local or otherwise explicitly designated non-production environment, generate a Lease document from the wizard, confirm the stored document retains the canonical shell, marker, CSS, field markup, and populated legal text; retrieve it through the normal document endpoint and reopen it in the editor; save a draft and reopen it again with the same formatting and values. Confirm malformed/untrusted active markup is not retained. Frontend and backend TypeScript checks pass. Report real evidence and limitations, then stop for the user's next `PROCEED` before Phase 9.

Phase 8 does not claim PDF output or the full review, client approval, signing, audit, and task lifecycle. Those are Phase 9.

## Current implementation trace and findings

- `src/utils/LeaseAgreementCompiler.ts` exports `compileLeaseAgreement(state)`. It escapes field values, emits `data-field` spans, and returns a full HTML page with a `<style>` block, the `data-lease-agreement-template="lease-agreement"` marker, and a page-height script.
- `src/components/agreements/LeaseAgreementWizard.tsx` compiles on state changes and sends the HTML as `variables.__content__` to `generateDocument`.
- `server/src/services/documents.service.ts`, `generateDocument`, requires `__content__` for Agreement of Sale, Release Deed, Gift Deed, and SPA, but not yet for `tpl_lease_agreement`. Its guided HTML fallback and final sanitizer dispatch recognize those other templates, but not Lease. Without the Lease ID in the required-content check, the generic legacy fallback could generate unrelated lease content.
- The generation branch ends with `sanitizeHtml(compiledHtml)` for Lease. `server/src/utils/sanitize.ts` allows common fragment tags and does not allow the full document shell or `<style>`. A direct sanitizer probe later showed DOMPurify's default data-attribute behavior can retain the Lease marker and `data-field` even though they are absent from `ALLOWED_ATTR`; the canonical helper must explicitly disable automatic data attributes and allow only its marker and field attributes.
- `server/src/controllers/documents.controller.ts`, `postSaveDraft`, chooses special sanitizers by markers and otherwise calls the generic sanitizer. Lease therefore loses its document shell, stylesheet, and marker during editor draft saves.
- `server/src/services/documents.service.ts`, `getDocument`, has recovery behavior for older Agreement of Sale, Release Deed, and Gift Deed records by recovering canonical HTML from `variables.__content__`; it has no Lease recovery path.
- `src/components/editor/LegalDocumentEditor.tsx` classifies canonical Agreement of Sale, Release Deed, Gift Deed, and SPA HTML, but not Lease. It selects canonical saved content for an iframe-based rendering path only for those recognized guided templates. Add Lease consistently so the saved source is reopened as intended.
- `src/utils/sanitize.ts` is also fragment-oriented. The editor's canonical-document detection and iframe/render selection must be checked together; do not assume that retaining backend markup alone proves reopen fidelity.
- The backend and frontend sanitizer modules currently duplicate the per-template shell/style-preservation pattern. A third one-off sanitizer would repeat that design. Test the generic sanitizer as the plan requests, then implement shared canonical-document preservation infrastructure with explicit allowed markers/tags/attributes and policy. Do not weaken the generic fragment sanitizer globally.

These are checkout observations, not proof of a running app or live persisted Lease record. Phase 7's seed was not run because the configured target was a remote Supabase database and the seed clears existing records. Phase 8 must use a safe designated environment and must not run the destructive seed against that remote target.

## Files and planned changes

### 1. Canonical document sanitization infrastructure

Inspect the implementations in `server/src/utils/sanitize.ts` and `src/utils/sanitize.ts` before editing. Establish a common pattern for preserving canonical compiled wizard documents without adding another isolated Lease-only routine.

- Keep `sanitizeHtml` as the existing safe fragment sanitizer for generic editor/template content.
- Add a narrowly scoped canonical-document helper in both runtimes, with the same preservation policy and separate DOMPurify imports as required by browser/server environments. The helper should accept an explicit canonical marker policy rather than allowing arbitrary `data-*` attributes globally.
- Preserve only the required document structure, safe semantic tags, `class`, safe inline `style`, `data-field`, and the specific Lease root marker. Keep `ALLOWED_DATA_ATTR` scoped; do not expose a blanket data-attribute allowance to generic callers.
- Remove `<script>`, event handlers, executable URLs, and other active elements. The compiler's page-sizing script is not legal document content and must not be required for preview/reopen fidelity.
- The current template-specific sanitizers extract CSS text and reinsert it after DOMPurify processing. Before reusing that technique, establish how the stylesheet is constrained. Accept only the known trusted compiler stylesheet (or apply a CSS parser/strict stylesheet allowlist); do not blindly reinsert attacker-controlled `<style>` text supplied through the API. Preserve the compiler CSS needed for page layout and typography while rejecting `@import`, URL-based resource loading, script-like CSS, and style-boundary injection.
- Keep server and browser policy equivalent for the Lease marker and required tags/attributes. Do not expand unrelated template behavior unless the new helper can safely replace the duplicated preservation implementation without changing their output.
- Confirm the helper still strips a hostile event handler, injected script, iframe/object/embed, and dangerous URL while retaining a harmless Lease field value that contains escaped special characters.

### 2. Generation path — `server/src/services/documents.service.ts`

Search all current built-in wizard branches before editing, including the template ID constants, `generateDocument` ensure-before-lookup, guided-content requirement, legacy fallback selection, unresolved placeholders, and final sanitizer dispatch.

- Add a Lease template ID constant only if the existing Phase 7 implementation does not already have one. Use `tpl_lease_agreement` consistently.
- If `data.templateId === 'tpl_lease_agreement'` and `variables.__content__` is absent or not a string, return the same kind of client-facing validation error as other guided wizards. Do not allow the generic Residential/House Rental fallback to create a Lease Agreement document under this ID.
- Pass the exact compiled `__content__` document through the canonical sanitizer helper and store it in `content` through `generateDocumentTx`.
- Preserve the existing serialized wizard values in `variables`, including `__content__`, so existing recovery/source conventions remain available. Do not invent a second legal-content source or rewrite the compiled clauses on the server.
- Do not alter House Rental fallback, other template-specific clauses, PDF-master generation, or unrelated template sanitizers.

### 3. Initial persistence and read recovery — `server/src/services/documents.service.ts`

- Ensure `getDocument` recognizes Lease by stable template ID and canonical marker, consistent with the existing built-in patterns.
- On a legacy/corrupted Lease record whose `content` no longer has the canonical marker and stylesheet, recover from `variables.__content__` only when it is a string and passes the canonical Lease marker/shell check. Sanitize the recovered source before returning it; set `pdfExportUrl: null` as the other HTML wizard recovery paths do.
- Do not treat any document with a user-injected Lease-looking fragment as canonical without the expected root marker and full-document structure.
- Confirm normal API serialization exposes the recovered `content` to the editor without weakening organization isolation, author/assignee access checks, or status permissions.

### 4. Draft-save path — `server/src/controllers/documents.controller.ts`

- Update `postSaveDraft` to route Lease canonical documents through the shared canonical sanitizer, based on the expected Lease marker, while generic drafts continue through `sanitizeHtml`.
- Preserve the controller's existing sanitization for Agreement of Sale, Gift Deed, SPA, and Release Deed. If the shared helper replaces their duplicated preservation behavior, verify equivalent safe output for each touched path and keep changes limited to sanitizer infrastructure required by this phase.
- Ensure a Lease draft save preserves the document shell, trusted stylesheet, marker, `data-field` spans, line breaks, and existing legal content, while removing active markup.
- `saveDraft` in `documents.service.ts` delegates to `saveDraftTx` in `server/src/repositories/documents.repository.ts`, which snapshots content and variables. Inspect this persistence boundary to confirm Phase 8 does not accidentally strip or reconstruct content after the controller sanitizes it.

### 5. Editor detection, reopen, and save — `src/components/editor/LegalDocumentEditor.tsx`

- Add Lease canonical detection using both `doc.templateId === 'tpl_lease_agreement'` and the expected root marker plus stylesheet check, following the editor's existing guided document classification.
- Include Lease in the canonical guided-document source selection so the iframe/editor displays the full document source after initial generation and after API retrieval.
- Add Lease to the iframe styling/presentation path only where required by its compiler CSS. Avoid applying generic editable DOM reconstruction if it discards the root stylesheet or field runs.
- Confirm the editor's Save Draft request submits the intended complete HTML and variables through `saveDocumentDraft` in `src/context/AppContext.tsx`; do not infer this from initial generation behavior.
- If editing the iframe updates document HTML, confirm serialization retains `<html>`, `<head>`, `<style>`, `<body>`, and the Lease marker before save. Do not change approval/review lifecycle controls in Phase 8.

### 6. API contracts and template identity

- Preserve the Phase 7 identity `tpl_lease_agreement` and the active HTML wizard registration. No new schema, database migration, PDF master, `documentType`, coordinate map, or template-variable rows are required.
- Do not change the frontend compiler's legal clauses or field map in Phase 8. If testing reveals a content/compiler defect, document it as a Phase 3 issue rather than silently altering legal text during backend handling.

## Implementation sequence

1. Confirm the current branch/worktree state and preserve unrelated uncommitted Phase 7 and prior-phase work. Inspect `git diff` before edits; make only Phase 8 changes.
2. Search for all relevant branches and sanitizer call sites: `tpl_lease_agreement`, `__content__`, `sanitizeHtml`, built-in canonical checks, `postSaveDraft`, `getDocument`, and `LegalDocumentEditor` source selection. Record every Lease-specific content path that needs support.
3. Compile representative Lease HTML using the existing compiler and directly compare the original, server-sanitized, and browser-sanitized results. Confirm the generic sanitizer removes shell/style/marker as expected and record the actual output; this is the evidence for the infrastructure decision.
4. Implement the scoped shared canonical-document preservation helper. Constrain the Lease marker and stylesheet policy, strip scripts/active content, and keep generic fragment handling unchanged. Verify equivalence for any existing canonical helper paths changed as a consequence.
5. Update generation so Lease requires string `__content__`, cannot reach the generic lease fallback, and persists the sanitized canonical HTML.
6. Update authenticated document retrieval recovery and `postSaveDraft` sanitation for Lease. Confirm role/organization checks remain before returning or mutating document data.
7. Update editor canonical detection and rendering/source selection for Lease. Confirm the exact HTML and variables passed into Save Draft.
8. Run focused sanitizer checks for expected preserved structure and malicious input rejection, plus `npm --prefix server run typecheck` and `npx tsc --noEmit`. Do not run broad test suites unless separately requested; use only the checks needed to establish the plan's gates.
9. Start the app against a confirmed disposable/local or designated non-production database with a Lease template record. Do not run `server/prisma/seed.ts` against the configured remote Supabase target. If no safe database or credentials are available, stop before writing and report the environment limitation.
10. In the running app, authenticate, fill a Lease wizard with distinct non-sample values, generate the document, inspect the returned/persisted HTML, select the same record from Vault, and reopen it in the editor. Save a draft and reopen again. Compare title, marker, style rules, legal text, field spans, line breaks, and visible pagination/typography against the pre-save preview.
11. Verify the negative case in a safe environment: missing `__content__` cannot generate a Lease record through the generic fallback; malicious script/event markup is removed; a non-Lease generic document still uses the fragment sanitizer.
12. Review the diff for no Phase 9 lifecycle work, no template/legal-text changes, and no unrelated agreement behavior changes.

## Verification evidence to capture

- Sanitizer comparison showing what the generic sanitizer did to Lease HTML and the preservation policy that replaced it.
- Real TypeScript command results for frontend and backend.
- A real generated document identity and an inspection summary of its saved HTML: full shell, Lease marker, safe CSS, `data-field` spans, and expected distinct user-entered content.
- Reopened Vault/editor evidence before and after a draft save, ideally screenshots at the same zoom/page setup plus inspection of the retrieved HTML. Mark screenshots as real running-app evidence; do not label a static compiler output as persistence evidence.
- Negative security/validation evidence for missing `__content__` and hostile active markup.
- Any environment limitation, especially unavailable safe database access, missing user credentials, or inability to start/authenticate the app. Do not claim a stage verified from source inspection alone.

## Idempotency, security, and compatibility requirements

- `tpl_lease_agreement` is the only identity used for Lease detection; do not use a display-name-only shortcut where an ID or compiler marker is available.
- Require a canonical full document and the expected marker before selecting the preservation path.
- Never return or reinsert arbitrary stylesheet or script content solely because the request contains a Lease marker.
- Keep sanitizer behavior in browser and server aligned for approved Lease HTML, but preserve strict fragment behavior for ordinary templates.
- Preserve organization isolation, author/assignee access control, draft lock checks, and version snapshot semantics.
- Do not “repair” malformed canonical content by falling back to a different lease template. Fail generation clearly when required guided content is missing.

## Explicitly out of scope

- Running the destructive Phase 7 seed against production/shared/remote data.
- PDF-master upload, coordinate maps, field fitting, or immutable-master rendering.
- PDF export fidelity, Partner Review, Client Review, approval/rejection, signing, final signed PDF, audit verification, and task assignment lifecycle; Phase 9 covers these.
- Changes to Lease legal wording, field map, default/sample values, wizard tab structure, compiler styling, or signature capture.
- Changes to Gift Deed, Release Deed, SPA, House Rental, Agreement of Sale, or Manual DOCX Selection except sanitizer helper refactoring strictly needed to avoid another one-off canonical sanitizer; any such output change must be reviewed and justified.
- Claims of end-to-end persistence based only on typechecking or local function inspection.

## Phase 8 completion report

Report:

- Sanitizer behavior found and the shared preservation approach used, including any CSS trust constraints.
- Files changed and the generation, persistence, retrieval, draft-save, and editor detection behavior added.
- Confirmation that required Lease content cannot fall through to generic lease generation and that hostile active content is stripped.
- Exact frontend/backend type-check outputs.
- Real evidence that the same Lease content survived generation, Vault retrieval/editor reopen, draft save, and a second reopen; if an environment prevented any stage, name it and say it remains unverified.
- A clear statement that full PDF/review/client/signing/task lifecycle verification remains Phase 9.

Do not start Phase 9 before the user sends `PROCEED`.
