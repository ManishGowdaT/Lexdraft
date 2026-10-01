# Template-Aware Signing Process — Implementation Plan

## Goal

When a Partner starts signing from a workflow task, the signer setup must match that specific agreement and its actual execution block. The behavior must cover every supported agreement template, including guided agreements and manual templates, without defaulting to the original Residential Rental Agreement setup or treating ordinary clause text as signers.

## Findings and likely cause

The shared configuration lives in `src/components/signatures/SignatureConfigModal.tsx`:

- `extractRolesFromHtml` first reads `.sig-role` elements, but when it finds none it searches the entire document HTML for every word in a broad static role list (`Owner`, `Tenant`, `Landlord`, `Lawyer`, `Witness`, etc.). A mention in a clause can therefore be mistaken for an execution signer. The screenshot’s “Owner” and “Witness” suggestions are consistent with this fallback.
- If it detects no roles, the initial signer list falls back to the generic `Lawyer + Client + Witness` sequence, while the role suggestion chips use another generic property-oriented list. Neither fallback is chosen from the document template.
- All task types use the same `SignatureConfigModal` from `WorkflowKanban`. The task/document context currently supplies a title, document ID, client, and users, but no template-specific signing-role configuration.
- The backend replaces the document’s execution signature section with blocks for the configured signers. Incorrect signer detection therefore affects the actual final signed PDF, not only the modal display.

The screenshot header displays `sale`, which appears to be the task/document title. The modal role chips are inferred from document content; they are not evidence that the agreement is a rental agreement. The static fallback and broad whole-document scan should be replaced with template-aware role discovery.

## Intended behavior

1. Load the selected task and document, confirm they are linked, and resolve the document’s actual template before presenting signer setup.
2. For a supported guided template, show only signer roles relevant to that template’s execution block and available party fields. Use the actual document’s saved values for names/emails where available.
3. Do not infer signers from generic role words elsewhere in the agreement body.
4. Keep optional witnesses/guarantors optional unless the template’s execution rules require them. Permit the Partner to add or remove allowed signers and choose the signing order.
5. For manual/custom templates without trusted role metadata, show a neutral empty setup with an explicit add-signer action or use narrowly scoped extraction from a verified execution block. Never silently insert Residential Rental, Lawyer/Client/Witness, or another unrelated default sequence.
6. The final execution block and sequential email flow must use the same signer list and order shown in the setup modal.

## Implementation phases

### 1. Build the template signing-role inventory

- Enumerate all active built-in templates and guided agreement types, including House Rental, Agreement of Sale, Release Deed, Gift Deed, Trust Deed, Will, Mortgage Deed, Lease Agreement, Special Power of Attorney, and any other enabled template.
- For each, inspect the generated HTML execution/signature area and field/state model. Record the signing parties, optional witnesses/guarantors, available name/email fields, signing order rules, and any legal requirement that counsel has confirmed.
- Identify templates whose source document has no usable electronic signature area, or whose e-signature workflow needs a Partner decision before supported defaults can be set. Do not infer legal requirements from keyword presence.
- Include manual DOCX and custom templates separately; do not assign them built-in agreement roles based only on title text.

### 2. Add canonical per-template signing metadata

- Create a shared signing configuration keyed by stable `templateId` (with explicit versioning where signing structure changes). Each entry should describe signer roles, source name/email field keys or state mappings, signer type defaults, optional roles, allowed additions, and default order.
- Derive signer identity from the saved document/task/client data where fields exist. If an email is unavailable, require the Partner to provide it; do not substitute a stale or unrelated contact.
- Use one source of truth for detected roles, suggested role chips, initial signer rows, and the PDF execution block.
- Add explicit fallback behavior for unknown templates: no inferred signer rows; let the Partner add a signer and enter their role and contact details.

### 3. Replace whole-document keyword detection

- Remove the scan of all document text against the generic `COMMON_ROLES` list.
- Prefer trusted template metadata. For templates with no metadata, allow parsing only from a marked execution/signature section and recognized structural labels; exclude recitals, definitions, clause text, headers, and footers.
- Treat extraction as suggestions that the Partner confirms, not as authoritative signer identity.
- Deduplicate equivalent role labels carefully while preserving genuinely separate parties (for example, two witnesses or multiple sellers).

### 4. Make the modal task/document-aware and reset state safely

- Pass the task’s `templateId`, document version, and saved variables/content into the modal (or load them through a single authorized endpoint).
- Wait for task/document/template resolution before constructing signer rows; show a loading or actionable error state if any are missing or inconsistent.
- Reset all detected-role and signer state when document ID, template ID, or document version changes. Key the component by stable document identity/version if needed to prevent stale state reuse.
- Display the agreement/template name clearly so the Partner can confirm which signing setup is being configured.

### 5. Validate before creating a signature request

- Client-side checks: each signer has a valid name, email, role, unique order, and an allowed signer type. Apply template-specific required/optional role rules and show a concise error.
- Server-side checks: verify task and document organization, task-document-template-client-matter linkage, signer references to the existing organization user or task client, uniqueness of signing order, and any template-specific required roles.
- Do not allow a client ID or internal user ID from another organization, nor a document version that differs from the one being signed.
- Preserve current sequential activation/email behavior after the validated request is committed.

### 6. Render and preserve the correct final signature block

- Verify the injected signature block reflects configured names, roles, and order for every template.
- Preserve the agreement’s execution heading and surrounding content; ensure repeated role names do not cause signature injection to alter unrelated text.
- Define version behavior for edits after signing starts: existing signatures remain bound to their recorded document version, and a revised agreement requires the established cancel/restart or resubmission flow.

### 7. Verification and regression coverage

- Add a fixture or test case for every supported built-in template and verify its default signer rows against its execution block and source fields.
- Add false-positive cases where words such as “owner”, “client”, “lawyer”, or “witness” appear only in definitions/clauses; none should become signers.
- Verify unknown/manual templates start without an unrelated preset and can be configured explicitly.
- Test multiple parties, optional witnesses, missing emails, removed/added signer rows, sequential ordering, document/task mismatch, cross-organization IDs, and edits/restarts.
- Verify each signed PDF contains the selected signers in the configured order and retains the correct agreement text.

## Acceptance criteria

- Starting signing on any agreement opens a setup suitable for that agreement’s template and saved party data.
- Rental-only roles/defaults never appear for unrelated agreements unless they are genuinely configured for that template.
- Body mentions of a role cannot create a signer suggestion.
- Missing role metadata leads to a neutral, explicit configuration flow rather than a guessed default.
- The signer list, sequential notifications, and final PDF execution block match each other and the selected task/document.
- Task/document tenant and linkage validation is enforced on the server.

## Scope and legal-content gate

This change configures electronic signer roles and execution-block rendering. It must not silently alter the agreement’s legal text or assert that a witness or other party is legally required. Any template-specific requirement not evident in approved template metadata needs counsel/product confirmation before it becomes mandatory.
