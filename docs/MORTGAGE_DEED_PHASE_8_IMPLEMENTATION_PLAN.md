# Mortgage Deed Phase 8 Implementation Plan — Canonical Content Persistence

## Objective

Carry the Phase 3 Mortgage Deed HTML compiler output through the existing document-generation and draft-save paths without losing its legal text, trusted stylesheet, or page structure. Add a minimal Save Draft action so a populated Mortgage Deed can be generated, persisted, reopened, and compared with the live HTML preview.

Phase 8 is the first persistence integration. It does not implement Submit for Partner Review, Client Review, signing, or complete lifecycle regression; those remain Phase 9.

## Architecture and fidelity boundary

This phase continues the selected HTML-compiled wizard path. The formal Mortgage Deed spec requires a six-page PDF master; the user-selected implementation plan instead chose a flowing HTML compiler. A saved/reopened Mortgage document is therefore a canonical HTML document and may reflow from the source PDF. Do not claim exact six-page master fidelity.

The Phase 3 browser visual QA could not launch because Playwright returned `spawn EPERM`. Reopened HTML can be compared structurally and textually in this phase, but print pagination and visual equivalence remain unverified until an available browser/rendering environment is used.

## Key current-path findings

- `MortgageDeedWizard.tsx` currently has no generation/save action. Phase 4 intentionally omitted persistence. The Phase 8 real save criterion therefore requires adding a minimal Save Draft workflow in that component.
- Gift Deed sends its compiler output in `variables.__content__` to `generateDocument`, serializes the form state into variables, then selects the new document and opens the Document Editor.
- `documents.service.ts` currently requires `__content__` for some guided IDs but does not include Mortgage. It may otherwise fall through generic placeholder expansion, clause renumbering, unresolved-placeholder scanning, and `sanitizeHtml`.
- The generic `sanitizeHtml` permits only fragment tags and does not retain the full `<html>/<head>` shell, `<style>`, or the Mortgage root marker. The Mortgage compiler depends on document-level A4 styles and its stable marker, so the generic sanitizer is insufficient for this document.
- The existing canonical-wizard sanitizer can preserve a document shell only when given an exact trusted stylesheet policy. Use that shared sanitizer instead of creating a new sanitizer implementation.
- `documents.controller.ts` has template-specific canonical checks for save-draft requests. Mortgage must be added there so the editor cannot replace the full canonical shell with an arbitrary fragment and so safe content is mirrored back to `variables.__content__`.
- `getDocument` has recovery logic that can reopen full canonical content from `variables.__content__` when document content was previously stripped. Mortgage should follow that pattern.
- The template is now registered idempotently under the shared `MORTGAGE_DEED_TEMPLATE_ID`. No migration or additional template registration belongs in Phase 8.

## Required trusted HTML policy

Use the existing `sanitizeCanonicalWizardHtml` flow with a Mortgage-specific trusted-style policy, not the fragment-only `sanitizeHtml` function.

1. Move the current Mortgage compiler CSS byte-for-byte into `shared/mortgageDeedStyles.ts` as `MORTGAGE_DEED_CSS`.
2. Export `MORTGAGE_DEED_HTML_POLICY` from that shared module with:
   - `markerAttribute: 'data-mortgage-deed-template'`
   - `markerValue: 'simple-mortgage-deed'`
   - `trustedStylesheet: MORTGAGE_DEED_CSS`
3. Update `MortgageDeedCompiler.ts` to import that CSS constant without changing its legal wording or layout declarations.
4. Use `isCanonicalWizardHtml` and `sanitizeCanonicalWizardHtml` with this exact policy at generation, save-draft, and reopen boundaries.
5. Reject submitted HTML with a missing/wrong marker or changed stylesheet. DOMPurify remains responsible for removing active content; the compiler's fixed CSS is restored from the trusted policy.

This reuses the existing whole-document sanitizer and avoids a separate ad hoc sanitizer. It does not assert PDF-master fidelity.

## Target files

Expected changes:

- `shared/mortgageDeedStyles.ts` — hold the compiler-owned CSS and `MORTGAGE_DEED_HTML_POLICY`.
- `src/utils/MortgageDeedCompiler.ts` — import shared CSS without changing legal text or CSS content.
- `src/components/agreements/MortgageDeedWizard.tsx` — add client/matter selection as needed, a minimal Save Draft button, and the standard generation-to-editor flow.
- `server/src/services/documents.service.ts` — require/canonical-check Mortgage `__content__`; avoid generic clause rewriting/template fallback; apply the canonical sanitizer; persist sanitized canonical output in both `content` and `variables.__content__`; restore canonical content on `getDocument` when required.
- `server/src/controllers/documents.controller.ts` — canonical-check and sanitize Mortgage editor draft saves, then update `variables.__content__` to the sanitized content.
- `tests/unit/MortgageDeedPersistence.test.ts` — focused compiler-to-sanitizer coverage using synthetic values.
- Additional focused service/controller tests only if the existing test harness can exercise those branches without a live database.
- `docs/MORTGAGE_DEED_PHASE_8_IMPLEMENTATION_PLAN.md` — append the execution record after implementation.

Read-only references:

- `src/components/agreements/GiftDeedWizard.tsx` for `generateDocument` and Document Editor handoff.
- `server/src/utils/sanitize.ts` for `sanitizeCanonicalWizardHtml` and the currently insufficient generic `sanitizeHtml`.
- `server/src/controllers/documents.controller.ts` for existing Will/Trust/Lease draft preservation.
- `server/src/services/documents.service.ts` and `server/src/repositories/documents.repository.ts` for generation, transaction snapshots, and document loading.

Do not alter Prisma schema, migrations, template seed/registration, app routes, task picker, other agreement compilers/sanitizers, legal wording, or Partner/Client review and signing behavior.

## Minimal Mortgage Save Draft behavior

The Mortgage wizard currently cannot create a document, so add only the minimum UI integration required to persist a draft:

- On the final Review / Preview section, show client and matter selection consistent with Gift Deed. When opened from an assigned task, keep that task's client, matter, priority, due date, and task ID; do not permit the wizard to redirect the assigned task to another client/matter.
- For a non-task entry, require a selected client and an active matter belonging to that client before saving.
- Validate the complete Mortgage state with `validateMortgageWizardState` before calling the API. On errors, navigate to the first invalid section and show inline messages.
- Call the existing `generateDocument` context API using `MORTGAGE_DEED_TEMPLATE_ID`, the selected client/matter, standard priority/due-date/task metadata, and variables containing every canonical state value plus `__content__` equal to the current memoized `compileMortgageDeed(state)` HTML.
- Serialize non-string nested state values using the same variable encoding convention as the Gift Deed wizard. Do not recompute amounts-in-words or compile different server HTML.
- If the request succeeds, select the returned document and open the existing Document Editor. If it fails, remain in the wizard and show the error; do not navigate or claim success.
- Add only **Save Draft**. Do not add Submit for Review or any Partner/Client workflow action in Phase 8.

## Backend canonical-content handling

### Generation

- Add `MORTGAGE_DEED_TEMPLATE_ID` to the set of guided HTML IDs that require a non-empty `variables.__content__`; missing content must fail with a clear 422 response, never fall through to the generic lease/example HTML.
- Verify submitted content with `isCanonicalWizardHtml(content, MORTGAGE_DEED_HTML_POLICY)`. Reject a missing Mortgage root marker or nonmatching stylesheet.
- Since the Mortgage content is already fully compiled, preserve it as-is through generic variable substitution. Add Mortgage to any applicable clause-renumbering and unresolved-placeholder bypass conditions so legal wording, numbered role labels, and user text such as `{{...}}` are not rewritten/rejected as template placeholders. This bypass is safe only after the canonical marker and trusted stylesheet have been validated.
- Sanitize using `sanitizeCanonicalWizardHtml(content, MORTGAGE_DEED_HTML_POLICY)` and persist the resulting HTML as both `LegalDocument.content` and `variables.__content__`. Do not route through the PDF-master generator or generic fragment sanitizer.
- Keep the existing database transaction/version snapshot behavior unchanged.

### Draft save and reopen

- In `postSaveDraft`, if the target `templateId` is Mortgage, require canonical marker and trusted CSS, sanitize with the same policy, and merge the safe document back into `req.body.variables.__content__` while preserving all other variables.
- In `getDocument`, accept existing canonical `content`; if it is absent/stripped but `variables.__content__` is canonical, sanitize and restore that canonical HTML for the editor response. If neither source is canonical, do not silently present generic fragment HTML as a valid Mortgage deed; follow a clear error/fallback consistent with the established document-load contract.
- Confirm the editor can open the returned canonical HTML and its later draft save still passes the Mortgage branch.
- Do not change other template branches or weaken their marker/style validation.

## Test and verification plan

### Focused automated tests

Add Mortgage persistence tests with fictional inputs only:

- Compiled Mortgage HTML passes `MORTGAGE_DEED_HTML_POLICY` and the shared canonical sanitizer.
- Sanitized result retains the root marker, trusted stylesheet, all fixed legal sections, boundary order, field text, and complete HTML shell.
- Script elements, event handlers, and unsafe markup are removed; fixed compiler styles are restored from the trusted CSS constant.
- Generic `sanitizeHtml` is not used for this canonical full-document path.
- Missing `__content__`, wrong marker, or modified CSS are rejected before persistence.
- Canonical content bypasses generic fallback/renumbering/unresolved-placeholder mutation only after validation.
- Draft-save sanitization mirrors canonical `content` into `variables.__content__` while preserving other state variables.
- Reopen recovery selects the canonical saved content and preserves legal text/stylesheet.

If the current Vitest setup cannot exercise backend service/controller code without a live DB, test the shared policy/sanitizer directly and use the end-to-end staging check below for persistence behavior. Do not add an unsafe production DB test shortcut.

### Type and regression checks

Run frontend and backend typechecks and focused Mortgage suites. Run relevant existing suites for Gift Deed, Trust Deed, SPA, Lease Agreement, Will, shared HTML sanitization/document persistence, and Manual DOCX handling where available. Do not change existing expected outputs to make Mortgage pass.

### Real document save and reopen

- Use a non-production organization with a dedicated test client and matter, or an existing explicitly designated test tenant. Populate every canonical Mortgage field with synthetic fictional data; do not use a client's real identifying/property/financial information for a test record.
- Generate and save one real draft through the Mortgage wizard, then reopen it from the Document Editor/Document Vault.
- Compare reopened document content and `variables.__content__` with the submitted compiler output after the known canonical sanitization step. Confirm title, fixed clause text, all populated values, address line breaks, and four boundary rows are present and in order; confirm stylesheet and marker remain.
- Record document ID only in the execution record if it is from a disposable test environment; do not expose user data or database credentials.
- Do not run `server/prisma/seed.ts` against a shared or production database; Phase 7 documented that it clears existing database records.
- If no non-production/test tenant or working browser is available, complete automated checks and document the real save/reopen or visual-render step as blocked. Do not fabricate evidence or create a test deed using production client data.

## Acceptance criteria

- The Mortgage wizard can create a draft through the existing document-generation transaction path.
- Backend rejects missing/noncanonical Mortgage HTML and persists only content that matches the approved Mortgage marker and trusted stylesheet policy.
- The saved HTML retains legal text and style through generation, editor draft save, and reopen; the canonical source is mirrored under `variables.__content__`.
- No generic fragment sanitizer, example fallback, or clause renumbering alters a canonical Mortgage deed.
- Frontend/backend typechecks and relevant focused/regression tests pass.
- A populated Mortgage draft is saved and reopened in a non-production test environment, or that stage is explicitly marked unavailable with the evidence and reason.
- No Partner Review, Client Review, signing, PDF-master behavior, schema migration, seed execution, or unrelated template change is introduced.
- The HTML reflow limitation and any unverified browser visual QA are recorded; no pixel-identical six-page claim is made.

## Execution record — Phase 8 implementation

### Implemented

- Added `shared/mortgageDeedStyles.ts` and moved the compiler-owned stylesheet into it without changing the stylesheet declarations or legal body text.
- Added the Mortgage canonical marker/style policy and used the shared whole-document sanitizer at generation, editor draft-save, and reopen boundaries.
- Added canonical-content validation before generation, preventing missing/altered Mortgage HTML from entering the generic template fallback, clause renumbering, or unresolved-placeholder checks.
- Persisted sanitized canonical HTML in both document content and `variables.__content__`; draft saves mirror the sanitized editor content into that variable.
- Added reopen recovery from canonical `variables.__content__`; invalid Mortgage documents fail clearly rather than displaying generic fragment HTML.
- Added a final-step Save Draft action with client/matter selection for normal entry and immutable assigned-task client/matter/priority/due-date/task metadata.
- Added `tests/unit/MortgageDeedPersistence.test.ts` for canonical shell/style/text persistence and unsafe markup removal.

### Verification

- `npm run typecheck` — passed.
- `npm --prefix server run typecheck` — passed.
- Mortgage focused suites — 6 files, 28 tests passed.
- Relevant workflow regressions — 9 files, 47 tests passed (Gift Deed, SPA, Release Deed, Manual DOCX, and document type registration).
- `git diff --check` — passed. Git printed only line-ending normalization notices for pre-existing modified files.
- No real draft was generated or reopened because no designated non-production tenant/database and browser session were available in this execution. No production or shared database was used, and the destructive seed was not run.

### Remaining verification limits

- The HTML document can reflow and is not verified as pixel-identical to the six-page PDF master.
- Browser print pagination and live database save/reopen remain unverified; Phase 9 lifecycle verification remains separate.
