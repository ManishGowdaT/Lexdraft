# LexDraft — Universal Party-Level OCR Autofill

## Codebase analysis and phase-wise implementation plan

**Status:** Phases 0–7 implemented; Phase 8 automated validation run; pre-release gates remain  
**Prepared:** 26 October 2026  
**Scope:** Contextual document extraction and reviewed autofill in client intake and partner/lawyer agreement drafting.

## 1. Executive summary

LexDraft already has a safe-starting-point OCR path for Client Agreement Intake. It accepts a bounded set of files, extracts text from digital PDFs and DOCX, sends images and scanned PDFs through the configured OCR service, uses published intake metadata to validate candidate values, and requires explicit client review before applying. It does not retain the uploaded document. The feature currently appears once above the intake form and is not party-contextual. Repeater matching only works for explicitly numbered, label/value lines, and the mapper does not reliably identify real identity-document layouts or party ownership.

The partner and lawyer agreement wizards do not share a document-to-form autofill feature. Their party groups, stable row IDs, validation, aliases, conditional controls, and persistence are implemented differently across nine built-in wizards. Client intake metadata is the strongest reusable, versioned field contract, but it represents only fields safe and permitted for client collection; it is not a complete staff-wizard schema. Therefore, a universal solution needs a shared processing/review engine and small metadata/state adapters, not one agreement-specific OCR implementation and not an assumption that client and staff fields are identical.

**Recommendation:** Establish one centralized **Agreement Party & Field Metadata Registry** as the sole source for eligible party sections, repeatable party entries, their fields, safe mappings, and supported capabilities. A shared contextual action renderer discovers all eligible party scopes from this registry at runtime, so every existing and newly added repeated entry receives **Upload & Autofill** automatically. Use one shared extraction, party-matching, suggestion-review, and apply engine for Client, Partner, and Lawyer workflows. No agreement-specific upload button, OCR service, or inline field mapping should be created. Agreement registrations supply data-only metadata/adapters to the registry; incomplete or ambiguous registrations fail closed and require explicit review. Keep the current top-level client **Fill from a document** as an optional bulk-import path during rollout. It may suggest values across published fields, but must never silently apply, cross-assign a party, or bypass the same review and overwrite rules. Do not reuse the template-upload AI extraction path for personal identity documents. Keep OCR and semantic field extraction separate: the current OCR provider returns recognized text, not trusted field/value records.

## 2. Codebase findings

### 2.1 Existing client intake and OCR path

| Area | Existing module | Finding and planning consequence |
|---|---|---|
| Client form orchestration | `src/components/client-intake/ClientAgreementIntakeForm.tsx` | Owns draft/request lifecycle and currently renders one `ClientIntakeDocumentUpload` before the section workspace. Preserve save, resume, correction, submission and request state transitions. |
| Client sections/fields | `src/components/client-intake/ClientIntakeWorkspace.tsx`, `src/components/client-intake/IntakeFormFields.tsx`, `src/components/client-intake/intakePresentation.ts` | Sections and dynamic fields are rendered from published field metadata; this is the right place to attach group/party context, without exposing unselected internal fields. |
| Current upload/review UI | `src/components/client-intake/ClientIntakeDocumentUpload.tsx` | One global upload, suggestions, checkbox acceptance, and confirmation before replacing a populated answer. A modal review and explicit apply already exist; evolve this into shared contextual UI rather than duplicate it. |
| Upload endpoints and auth | `server/src/routes/client-intake.routes.ts` | Client-only authenticated endpoints for active draft and correction-request extraction; in-memory Multer, 12 MB, one file, rate limit and `no-store`. Draft/request ownership context is loaded before extraction. Reuse these checks; add staff endpoints under existing staff auth rather than broadening client routes. |
| Published field scope | `server/src/services/client-intake.service.ts`, `shared/clientIntake/selection.ts`, `shared/clientIntake/submission.ts` | Client extraction context comes from the saved draft or request’s published definition/snapshot. Client must continue to see and populate published fields only. Submission rejects unpublished answer keys; stable `_rowId` exists for intake repeaters. |
| Field metadata | `shared/clientIntake/types.ts` | JSON field contract includes stable IDs/source IDs, section/group, control, owner, publishability, conditions, dependencies, constraints and state/template mapping. It lacks a universal semantic party role, field sensitivity, and extraction-specific aliases/normalizers. Add only reviewed, versioned metadata needed for reliable extraction. Never use display labels as write keys. |
| Mapping/validation | `shared/clientIntake/mapping.ts`, `shared/clientIntake/conditions.ts`, `shared/clientIntake/inputPolicy.ts`, `shared/inputValidation/*` | Stable state paths and typed controls exist; `validateInputValue` covers primitive metadata and does not replace complete agreement wizard validation. Reuse for intake candidates, then rerun existing validation after application. |
| Repeating answer shape | `shared/clientIntake/submission.ts` | Object repeaters retain `_rowId`; server validates uniqueness. Mapper must resolve selected party by row ID, not current visual index or name. |
| Current extraction | `server/src/services/client-intake-document-extraction.service.ts` | Supports PDF, DOCX, PNG, JPG/JPEG, WebP and TXT; PDF max 20 pages; image max 16 MP / 5000 px; text capped at 160k chars; DOCX archive bounds. Matching is exact normalized label/ancestor plus separator. Repeater support only handles explicit numbered group labels. It is not a universal OCR semantics layer. |
| OCR service | `server/src/services/pdf-extraction/ocrClient.service.ts`, `server/src/services/pdf-extraction/pdfExtractor.service.ts` | Existing provider transport returns OCR text candidates and has timeouts; PDF pipeline renders scan pages. It can be reused as a format/OCR adapter. It does not provide party identification, identity-document parsing, or field confidence calibrated for autofill. |
| Template extraction (not reusable as-is) | `server/src/services/templates.extraction.service.ts`, `server/src/routes/templates.routes.ts`, `server/src/controllers/templates.controller.ts` | Template upload parses document text and sends it to configured LLM providers to generate template schema. This is for partner-authored template creation, not client PII. Do not route identity documents through it. |
| Prefill opposite direction | `shared/clientIntake/prefill.ts`, `server/src/services/client-intake.service.ts` | Existing mapping transfers accepted client-submission values into staff wizard state and protects existing values/conflicts. It is the reverse data direction. Reuse compatible stable-path/validation concepts, not its source or authorization semantics as OCR code. |
| Wizard registry/routing | `src/App.tsx`, `src/components/generation/DocumentGenerator.tsx`, `src/components/access/TemplateAccessBoundary.tsx` (verify exact current import/path during Phase 0 implementation) | Partner and lawyer launch code-authored wizards through role/template access boundaries. Some task-bound generator paths can clear task context; integration must preserve task, template and role context and keep existing access checks authoritative. |
| Wizard state and party controls | `src/components/agreements/*Wizard.tsx`, `src/types/*WizardTypes.ts`, `src/config/agreements/*Config.ts` | Nine distinct state/rendering architectures, custom repeaters and legacy scalar aliases. A shared UI is feasible, but each architecture needs a narrow reviewed adapter until metadata coverage is complete. |
| Wizard validation/save | Agreement-specific validators and compilers under `src/components/agreements/`, `src/utils/`, `src/services/`; server persistence in `server/src/services/documents.service.ts` and `server/src/routes/documents.routes.ts` | Apply suggestions to existing wizard state and preserve current validation/save calls. OCR must not generate, approve, release, sign, or change task/document status. |
| Current tests/evidence | `tests/unit/clientIntakeDocumentExtraction.test.ts`, `tests/unit/clientIntakeDiscovery.test.ts`, `tests/unit/clientIntakePrefill.test.ts`, `tests/e2e/client-ui/agreement-intake.spec.ts`, `docs/CLIENT_INTAKE_PHASE_0_AUDIT.md`, `docs/evidence/client-intake-phase0/` | Existing source audit covers the nine agreements and key custom controls. Use it to seed coverage but revalidate current state during execution. |

### 2.2 Agreement and party model differences that affect the design

`docs/CLIENT_INTAKE_PHASE_0_AUDIT.md` and its evidence inventory show that the nine built-ins are not uniform forms. Counts below are discovery evidence, not field totals or a claim of legal completeness.

| Agreement | Party/repeater characteristics requiring adapter review |
|---|---|
| House Rental | Landlords and tenants are repeatable strings, not person objects; shared address/contact fields are elsewhere. Utility and furnishing controls are custom grids. |
| Sale | Vendor/purchaser party repeater has seven child inputs and synchronizes legacy first-party aliases. Payment rows have payment-mode-dependent fields; witnesses carry name/address. |
| Gift Deed | Donor/donee custom repeater, optional witness rows, legacy aliases. Typed `gender` is not an actual rendered input and must not be invented. |
| Release Deed | Releasor/releasee repeaters have different child fields; witness entries have names only; legal recital choices are conditional. |
| Mortgage Deed | Mortgagor/mortgagee rows, first-row aliases, custom date conversion into day/month/year, separate extra-row validation, witness slots. |
| Trust Deed | Dynamic authors replace fixed author1/author2 controls; trustee and witness repeaters have bounded/minimum row behavior and aliases. |
| Will | Beneficiary/guardian row conditions, explicit minor flag (do not infer from age), witness repeater and fixed witness aliases. |
| Lease Agreement | Lessors/lessees are repeatable party rows with role-specific mapping; payment, clause, and witness repeaters have distinct policies. |
| Special Power of Attorney | Principal/attorney repeaters and witness entries; state uses flat aliases; template identity is organization-derived and must be resolved from the authorized record. |

Personal-information sections also occur outside party repeaters (for example document execution/contact information). The contextual action should be attached only where a reviewed adapter can declare scope and safe fields. It should not appear merely because a section heading contains “details”.

### 2.3 Important security and compatibility observations

- Current upload is memory-only and does not attach or retain source documents, but images and scanned PDFs are transmitted to `OCR_SERVICE_URL`; provider retention is governed by that service. The product must disclose this and allow manual entry when OCR is unavailable.
- Extension/MIME and signatures are checked in the extraction service; request middleware imposes size/count limits. Strengthen content sniffing and parser resource isolation in the security phase. Current observations do not establish antivirus scanning.
- The client endpoint is scoped to the authenticated client’s own draft/request and published fields. Staff integration must enforce active organization, role, template/category access, and assignment/task permissions using existing services; never trust a client-supplied party, template, task, or state path.
- No OCR operation should change a published intake definition, original client submission, request state, approval, document version, assignment, or signing state.
- OCR may read identity numbers, dates of birth, and home addresses. Retain neither uploaded files nor extracted text in logs, traces, analytics, or error messages. Only reviewed values move into existing form state.

## 3. Target behavior and product decisions

1. A user invokes **Upload & Autofill** from a specific eligible personal section or a specific repeated party card. The dialog clearly says which agreement, party role and entry it will update.
2. The upload document may contain additional parties; the user first selects/confirm the matching person when extraction has more than one plausible party. If identity is ambiguous, no party-bound values are offered for application.
3. The system derives allowed fields from the active form schema and current context. Client intake uses only the published field tree; staff wizards use reviewed wizard-adapter metadata and existing role/task/template access. Internal, calculated, readonly, hidden/conditional, or unsupported fields cannot receive suggestions unless explicit metadata permits it.
4. Extraction creates a canonical, temporary suggestion set with field ID, target context, candidate value, source location/excerpt, confidence/provenance, validation outcome, and existing-value conflict. It is not itself a form update.
5. The user can inspect/edit/accept/reject each candidate. Populated targets default to unselected. Replacing a current value requires an explicit selection and clear confirmation. Applying any accepted set is atomic at the selected party/entry level, then runs the existing validators and normal dirty/save lifecycle.
6. A row’s stable identity—not index, label, or party name—anchors a review session. If a row is deleted or the form changes while processing/reviewing, application is rejected and the user is asked to reopen the current entry.
7. The existing client top-level action remains during rollout as **bulk review** across the published form. It shares the same engine and review rules; it is not silently redirected to whichever party was last edited.
8. New agreements automatically get contextual actions only when their registered metadata passes capability checks. Legacy agreements without sufficient identity/party mapping continue manual entry and display no misleading button until their adapter is reviewed.

## 4. Proposed architecture

```mermaid
flowchart TD
  A[Client intake field tree / staff wizard state] --> B[Reviewed agreement adapter]
  B --> C[Context: agreement, section, party role, stable row ID, allowed fields]
  C --> D[Shared Upload & Autofill UI]
  D --> E[Authenticated scoped upload endpoint]
  E --> F[File gate: size, signature, content type, safety checks]
  F --> G[Format adapters]
  G --> G1[PDF text extraction]
  G --> G2[Existing OCR service for image/scanned pages]
  G --> G3[DOCX text extraction]
  G --> G4[Future isolated converters]
  G1 --> H[Canonical document text/structure]
  G2 --> H
  G3 --> H
  G4 --> H
  H --> I[Schema-aware candidate extractor]
  C --> I
  I --> J[Party resolver + deterministic field mapper]
  J --> K[Type, condition, sensitivity, validation and conflict checks]
  K --> L[Temporary suggestion response; no state mutation]
  L --> M[Shared accessible review dialog]
  M --> N{User confirms selected suggestions}
  N -->|Client| O[Client intake answer state]
  N -->|Partner/Lawyer| P[Existing wizard state through adapter]
  O --> Q[Existing save/resume/correction/submission flow]
  P --> R[Existing wizard validation and save/review flow]
  S[Existing auth, ownership, assignment and template access] --> E
  S --> P
```

### 4.1 Central Agreement Party & Field Metadata Registry (required architectural center)

The registry is not a collection of agreement-specific UI components. It is a validated, centralized catalog of reviewed metadata registrations that the shared UI, extractor, resolver, authorization layer, and form adapters consume.

**Proposed shape:** `shared/documentAutofill/registry.ts` (or the repository's established generated-registry convention) exposes read-only lookup/discovery APIs such as `getAgreementAutofillRegistration(agreement/template scope)`, `listEligiblePartyScopes(schema, role, publishedSelection?)`, `resolvePartyScope(scopeId, rowId, currentState)`, and `getAllowedFields(scope, workflowContext)`. Each agreement entry is declarative metadata plus references to a generic form adapter interface; entries may not contain OCR/extraction implementations or custom UI renderers.

The registry registration for a template/version declares:

- Stable agreement/template/version and adapter schema version.
- Eligible root sections and party roles, each with a stable `partyScopeId`, field collection path and generic UI placement descriptor.
- Repeater collection getter, row stable-ID getter, and row lifecycle policy. The shared renderer subscribes to the form's current row collection and renders an action for every eligible entry, including entries added after initial render. It handles add/remove/reorder without a bespoke OCR control.
- Stable field IDs and state paths, control types, reviewed semantic concepts/aliases, constraints, conditions/dependencies, sensitivity, field ownership, permitted workflow roles, and existing validation hooks.
- Generic read/write adapter methods for form state, including explicitly declared alias synchronization and transforms. They must not compile documents, mutate generated HTML, or encode agreement-specific OCR logic.
- Completeness and capability declarations (`supported`, `manualOnly`, or `blocked`) with a review reason. A registration with missing/duplicate IDs, unresolved path, ambiguous party role, incomplete repeater row identity, unsupported control, or condition closure cannot advertise contextual autofill.

Registry lifecycle and guarantees:

1. Agreement metadata is registered once at the agreement/template integration boundary. All three role surfaces query the same registry; role permissions filter capabilities but do not fork registration data.
2. A new repeated row automatically inherits the registration's scope and generic action through the row renderer. No per-row button insertion or OCR-specific row code is allowed.
3. Adding a new agreement requires a reviewed registry registration and a generic state-adapter implementation only if that agreement's state model is not already covered by a standard adapter. It must never require another OCR component, extraction endpoint/service, parser, or review dialog.
4. Registration validation runs in tests/build lint and at runtime lookup. Invalid or stale entries fail closed, leaving ordinary form entry available. Missing metadata must not be approximated from labels or component names.
5. Client discovery intersects registered metadata with the current published field selection and submission version. Partner/lawyer discovery intersects it with authenticated role, authorized template/task, assignment and current state. The registry itself grants no access.
6. Registry metadata is versioned alongside agreement/template mapping versions. A schema change that invalidates party/field mapping disables affected scopes until registration review; it must not silently map to a newer path.

This registry becomes the source of truth for the runtime question “where can the shared Upload & Autofill action appear, which fields may it suggest, and how can confirmed values safely reach this form state?” Existing `shared/clientIntake` discovery remains the source of published client-collectable fields; it is consumed by and cross-validated against registry metadata rather than replaced or broadened.

### 4.2 Shared module boundaries

Proposed modules (final names confirmed in Phase 0):

- `src/components/document-autofill/PartyUploadAutofillAction.tsx`: one generic compact contextual trigger, disclosure, busy/error state; rendered from registry-discovered scopes, never hardcoded into each agreement component.
- `src/components/document-autofill/DocumentAutofillReviewDialog.tsx`: shared accessible upload, party confirmation, candidate editing, conflict review, and apply/cancel UI.
- `src/hooks/useDocumentAutofill.ts`: client lifecycle and typed request/apply orchestration; no agreement logic.
- `shared/documentAutofill/registry.ts` and `registry.types.ts`: centralized Agreement Party & Field Metadata Registry, validated registration schema and generic scope discovery. This replaces dispersed per-agreement upload/action configuration.
- `shared/documentAutofill/types.ts`: JSON-only context, candidate, source, status and capability contracts. May share contracts with the registry to avoid duplicate definitions.
- `server/src/services/document-autofill/documentExtraction.service.ts`: adapter orchestration and canonical intermediate representation.
- `server/src/services/document-autofill/adapters/*`: strict MIME/signature-aware file adapters; begin with existing PDF/DOCX/image/TXT capabilities.
- `server/src/services/document-autofill/partyMapping.service.ts`: metadata-driven party resolution and field candidates.
- A generic `AgreementAutofillFormAdapter` interface and generic adapters for standard state shapes; only genuinely non-standard legacy state structures receive minimal registry-registered bridge adapters. These bridges expose get/set/row-ID operations and aliases only—no separate buttons, extraction logic, field matching, or dialog.

### 4.3 Metadata and mapping contract

Use stable field IDs and explicit paths, never inferred label-to-state writes. The common contract should provide:

| Contract property | Purpose |
|---|---|
| `schemaVersion`, `agreementKey`, `templateId`, `templateVersion`, `adapterVersion` | Reject stale/unsupported schemas and pin interpretation. |
| `fieldId`, `sourceId`, `statePath`, optional `templateKeys`, `transform` | Deterministic field-to-form mapping while preserving the existing compiler mapping. |
| `sectionId`, `sectionLabel`, `groupId`, `groupLabel` | Contextual action placement and review grouping. |
| `partyScopeId`, `partyRole` (normalized key), `partyCollectionPath` | Determine which party group and semantic role the user is editing. |
| `rowId` and `rowRevision` | Resolve the exact repeated entry; never use row index as identity. Intake `_rowId` already exists. Legacy wizard adapters should maintain ephemeral/stable UI IDs separately from generated agreement values. |
| `control`, `options`, constraints, normalizer, existing validator reference | Type-safe suggestions and permitted choice matching. |
| `condition`, dependencies and visibility rules | Avoid suggestions into inactive or unsupported fields; controller dependencies remain explicit. |
| `owner`, `publishable`, `sensitivity`, `extractionPolicy`, `editableByRole` | Exclude system/staff-only/calculated values and document sensitive-data handling. Client visibility continues to be derived from published selection, never this contract alone. |
| `identityAliases` / `semanticConcepts` | Reviewed synonyms for document parsing (e.g. date of birth); aliases are extraction hints only, not write paths. |
| `repeatPolicy` (`minRows`, `maxRows`, row resolver) | Enforce existing row rules; candidates cannot create/remove parties without a separate explicit user action. |

The contract is an extraction capability layer, not a new authorization grant. For client intake, server-side extraction context is built only from `selectedIntakeFields()` / the saved published version and accepted request revision. For staff workflows, derive fields from the authorized template and a reviewed wizard adapter. Any unmapped or ambiguous field remains manual.

### 4.4 Party matching rules

- For contextual upload, the selected party row is authoritative as the target. Document evidence is used to determine which named entity corresponds to that target, not to redirect suggestions to another row.
- If upload includes several named parties, show candidates with role/name cues and require user confirmation; if role match is unclear, block party-specific suggestions or present unassigned candidates for manual mapping.
- Use reviewed role synonyms/field concepts plus structural context, explicit labels and confidence thresholds. No fuzzy label matching directly writes state.
- Keep party resolver separate from field mapper. The resolver can say “unknown/ambiguous”; the field mapper only maps to stable metadata paths once context is resolved.
- Document-derived age must not be calculated from DOB unless the target field’s reviewed transform/validation policy permits it; never infer gender, legal relationship, consent, identity authenticity or legal choices.
- One source value may map to more than one field only where a reviewed adapter explicitly declares aliases and consistent transforms (for example existing first-party aliases). Conflicts are surfaced.

## 5. Format and processing strategy

### First safe release (reuse available support)

| Format | Current support | Planned handling |
|---|---|---|
| Digital PDF | Yes | Native text extraction, page-aware source locations; OCR only if native text is absent/insufficient. |
| Scanned PDF | Yes, via current PDF renderer + OCR service | Bound page count, pixel budget, processing time, concurrency and OCR calls; show page/source evidence. |
| PNG, JPG/JPEG, WebP | Yes | Validate true signature/dimensions, normalize safely, existing OCR transport. |
| DOCX | Yes | Keep archive-entry/uncompressed-size checks; extract text without executing macros or embedded content. |
| TXT | Yes | UTF-8/control-character checks and strict text cap. |

### Later format adapters (not promised until dependencies and sandbox are reviewed)

- **DOC:** legacy binary Word requires a sandboxed conversion service such as isolated LibreOffice; reject by default until macro/exploit containment, resource limits, and conversion QA exist.
- **RTF/ODT:** support only through a maintained parser/converter with safe mode, expansion bounds and corpus tests.
- **TIFF/HEIC:** add only after image decoder support, pixel/decompression-bomb bounds and color/rotation tests are verified in deployed runtime.
- No new package or external provider should be added without security/license/deployment review. Format adapters must emit the same canonical result and cannot bypass the field mapper or confirmation UI.

## 6. Phase-by-phase implementation plan

Each phase is gated: complete its acceptance criteria and tests before beginning the next. Phases 0–6 are complete; later phases remain gated on their own acceptance criteria. Across every phase, the centralized Agreement Party & Field Metadata Registry remains the only registration/discovery source for contextual actions and allowed mappings. No phase may introduce agreement-specific OCR UI or extraction services.

### Phase 0 — Audit and baselines

**Execution status (26 October 2026): COMPLETE for repository audit and synthetic evidence.** Refreshed current source/control inventory and all nine isolated synthetic compiler/layout baselines are documented in `docs/UNIVERSAL_PARTY_OCR_PHASE_0_AUDIT.md` and `docs/evidence/universal-party-ocr-phase0/`. Focused OCR/intake tests passed (3 files, 68 tests). The previous Client Intake audit package was left intact. Production OCR provider transport, region, retention, logging, uptime, and malware/parser-isolation controls could not be verified from this checkout and remain an external pre-release/Phase 7 follow-up.

**Existing evidence:** `docs/CLIENT_INTAKE_PHASE_0_AUDIT.md`, `docs/evidence/client-intake-phase0/`, agreement configs/types/renderers, current OCR tests.

**Tasks**

1. Reconfirm the current upload component, endpoint, feature flag, draft/request auth, OCR settings, parser versions/limits, and `no-store` behavior.
2. Inventory actual party/personal groups, custom renderer rows, stable IDs, aliases, conditional rules and wizard validation for all nine agreements; distinguish rendered inputs from config-only/internal state.
3. Trace partner and lawyer wizard launch paths, task/template/assignment checks, document save calls, and role-specific template access.
4. Define synthetic identity-document fixtures and capture current form/compiler output baselines. No client PII or production documents in fixtures.
5. Confirm production OCR service retention, transport security, logging, and availability characteristics before disclosing provider guarantees.

**Files/evidence:** Existing Phase 0 audit and evidence; `src/App.tsx`, `src/components/generation/DocumentGenerator.tsx`, `src/components/agreements/*Wizard.tsx`, `server/src/routes/client-intake.routes.ts`, `server/src/services/client-intake.service.ts`, OCR service files, existing unit/E2E tests. Add/update a focused audit matrix only.

**Risks:** Historical audit/source drift; confusing metadata declarations with real controls; provider retention unknown.

**Tests/acceptance:** All nine agreement adapters/party groups listed with exact current source paths and validation; auth/persistence traces documented for all three roles; supported file/runtime limits confirmed; baseline state and compiler output captured; no behavior or DB changes.

### Phase 1 — Party context and metadata contract

**Changes proposed:** Build the centralized Agreement Party & Field Metadata Registry and extend shared JSON contracts. Likely files: `shared/documentAutofill/registry.ts`, `registry.types.ts`, validation/lint and discovery APIs; `shared/clientIntake/types.ts`, generated built-in definitions, discovery/studio/selection validation and manifest generator; generic form adapter interface and the minimum reviewed legacy-state bridges. The registry—not individual wizard components—owns agreement party/field capability declarations.

**Tasks**

1. Define the central registry schema and stable registration keys, then implement a single generic registry lookup and eligible-scope discovery API.
2. Register reviewed party roles/scopes/fields, sensitivity, extraction eligibility, stable paths, typed normalizers, constraints, condition references and repeat policies from actual rendered controls; do not expose internal fields or duplicates from aliases/custom config grids.
3. Implement generic state adapters and only minimum bridges for non-standard state getters/setters, aliases and stable row IDs; registry registration must bind these adapters declaratively.
4. Add a runtime scope enumerator that discovers all eligible existing rows and updates when a row is added/removed/reordered. The shared UI renders actions from its output.
5. Add capability evaluation: action is shown only when active role, authorized template/task, published client field subset, party row and registered adapter are supported.
6. Fail closed on unknown contract versions, stale template versions, missing paths, duplicate IDs, incomplete row identity, unreviewed metadata or ambiguous party/field registration.

**Risks:** Registry drift from rendered controls; accidental parallel/dispersed registrations; stale manifest; treating derived controls as inputs; leakage of staff metadata to client; row lifecycle not reflected by generic scope discovery.

**Tests/acceptance:** Registry schema/lint and contract version tests; verify every contextual action originates from registry discovery; test automatic action appearance for newly added rows and removal when a row is deleted; stable path/alias tests; no generated document output changes; client projection contains only published safe fields; all nine agreement registrations pass capability checks or declare unsupported scopes with a clear reason. A synthetic future agreement is enabled by adding only a validated registration plus generic state adapter where needed—no new OCR component/service.

**Execution status (26 October 2026): COMPLETE for the Phase 1 metadata foundation.** Added a versioned, centrally validated registry for all nine agreements. Party field schemas are projected from the existing generated intake definitions and retain stable IDs/paths, control types, typed transform identifiers, constraints, conditions, dependencies, required rules and field aliases. Registry projection is limited to client-owned, publishable, non-readonly fields and additionally requires a trusted authorization result plus the saved published field ID subset. The generic immutable JSON adapter binds repeatable scopes declaratively and addresses rows by stable ID; no index fallback exists. Legacy string rows (House Rental), ID-less Lease party rows, and fixed Trust trustee slots are explicitly unsupported with explanations. Registry tests verify every agreement has a supported scope or clear unsupported reason and that dynamic row additions/removals are rediscovered. No UI, server endpoint, database, agreement definition, or business workflow changed in Phase 1. Current staff-only wizard fields outside the reviewed client-intake contract are intentionally unavailable until registered through a reviewed adapter. Verification: 75 focused registry/intake/OCR tests passed across four files; typecheck, targeted lint, and production frontend build passed. The build reports the existing large-chunk advisory.

### Phase 2 — Shared upload/review and format adapter pipeline

**Likely files:** Refactor `server/src/services/client-intake-document-extraction.service.ts` behind new `server/src/services/document-autofill/*`; reuse `ocrClient.service.ts` and `pdfExtractor.service.ts`; evolve `ClientIntakeDocumentUpload.tsx` into `src/components/document-autofill/*`; add shared hook/API wrapper that resolves scope metadata through the central registry. Preserve endpoint compatibility or version responses explicitly.

**Tasks**

1. Normalize supported files into canonical `ExtractedDocument` (pages/blocks/text, source locations, detected format, warnings); keep raw file and text in memory only. The pipeline accepts only a registry-resolved extraction context, not caller-supplied field definitions.
2. Provide adapters for current PDF, image, DOCX, TXT paths; provider capability and page budgets are explicit. Never call template-schema LLM extraction for private identity documents.
3. Move upload, progress, retry, cancellation, accessible review and explicit apply/cancel behavior into a shared UI. Bulk and contextual modes use the same UI and engine.
4. Return structured failures that do not include raw extracted content. Keep private responses `no-store`, rate limiting and upload limits.
5. Maintain the current client endpoint output during migration with a compatibility adapter, then version only if contract change is necessary.

**Risks:** OCR timeout/provider outage; malformed archives/PDFs; memory exhaustion; accidental text retention in logs; dependency/deployment drift.

**Tests/acceptance:** Existing extraction suite remains green; each supported format has valid/invalid fixtures; cleanup on every error path; bounded CPU/memory/page/text/archive use; no stored source file; no accidental OCR/LLM provider calls.

**Execution status (26 October 2026): COMPLETE for the shared pipeline and reusable review UI.** Added `server/src/services/document-autofill/documentExtractionPipeline.service.ts` with a versioned normalized document result, bounded source blocks and line locations, format/method metadata, and the existing bounded PDF/OCR, image/OCR, DOCX and TXT adapters. The Client Intake extraction service now acts as a compatibility adapter and continues returning the existing suggestions/count/message response; server-resolved fields and answers remain its inputs. Added a reusable accessible upload/review component and kept the current client upload component as the workflow-specific API/state adapter. Retry is available by reading the retained file again after an error, and in-flight browser requests can be aborted. Uploads and extracted content remain memory-only; no file persistence, new endpoint, database change, OCR/LLM template call, or workflow transition was introduced. Verification: 76 focused registry/intake/OCR tests passed across four files; frontend typecheck, backend build, and targeted lint passed. File-format adapters continue supporting PDF, DOCX, PNG, JPG/JPEG, WEBP, and TXT under existing limits. OCR provider region/retention and malware/parser isolation remain unverified external/security-phase follow-ups. Party-level resolution and registry-bound contextual upload actions remain Phase 4/5 work.

### Phase 3 — Schema-aware extraction, party resolution, mapping

**Likely files:** Central registry APIs plus new `server/src/services/document-autofill/partyMapping.service.ts` and schema-aware extractor; shared metadata/normalization; focused tests. Existing extraction `findSuggestions` should be replaced by or wrapped in the canonical candidate path without label-based writes.

**Tasks**

1. Resolve the requested agreement/party/field capability from the central registry before parsing. Parse text/OCR blocks into candidates with source location, confidence and extraction method; use deterministic parsers first (labels, structured identity formats, dates/address/ID patterns), with explicit locale-aware normalizers.
2. Resolve document entities to an explicit contextual party. Require user confirmation for multiple/ambiguous people. Never assume the document owner is the selected party.
3. Map only via reviewed field IDs, semantic concepts and transforms. Validate options, conditions, lengths, numeric ranges, dates and sensitivity policy.
4. For repeaters, target the selected stable row; do not append or overwrite additional rows from OCR. Bulk mode may present separate parties for deliberate selection and remains review-only.
5. Preserve source excerpts/page references in the ephemeral review response; do not store the source or extraction text.
6. Mark candidates unsupported/low confidence rather than producing speculative fields; no fabricated values.

**Risks:** Poor OCR quality; multiple IDs/parties in one document; field synonyms and locale-specific address/ID layout; accidental duplicate alias writes.

**Tests/acceptance:** Cross-party leakage tests; row reordering/deletion tests; duplicate/ambiguous label tests; low-confidence and type mismatch rejection; transforms/aliases validated; no suggestion bypasses current validators; existing values remain untouched until confirmed.

**Execution status (26 October 2026): COMPLETE for schema-aware candidate extraction and fail-closed party mapping.** Added `server/src/services/document-autofill/partyMapping.service.ts` and routed the existing Client Intake extraction compatibility service through it without changing its response envelope. The mapper parses exact, unique labels from normalized source blocks, retains line and extraction-method provenance, normalizes only supported field types (including canonical select options and explicitly requested `en-IN` dates), and applies existing `validateInputValue` rules. Internal, non-client, readonly, conditional, dependent, and unpublishable inputs are not suggested. Registry-declared party fields and all repeater descendants are excluded from bulk mapping. A separate mapper context accepts party values only with trusted server-resolved agreement/scope, explicit confirmation, and a current stable instance ID; suggestions carry the stable target instead of an array index. Unsupported legacy scopes remain fail-closed. Existing answers are never mutated and remain subject to the existing review/overwrite confirmation UI. Verification: 29 focused tests passed (client extraction, registry, and new party mapping tests); root TypeScript typecheck, backend TypeScript/Prisma build, and `git diff --check` passed. Contextual client upload UI/API integration is completed in Phase 4; partner wizard upload integration is completed in Phase 5. Document-entity identity selection remains a fail-closed limitation pending future explicitly registered identity metadata.

### Phase 4 — Client Intake contextual integration

**Likely files:** Generic registry-driven renderer in `src/components/document-autofill/*`; `src/components/client-intake/ClientIntakeWorkspace.tsx`, `IntakeFormFields.tsx`, `ClientAgreementIntakeForm.tsx`, `ClientIntakeDocumentUpload.tsx` migration to shared components; registry-backed extraction context builder in `server/src/services/client-intake.service.ts`; existing routes/schemas only if a context field is necessary.

**Tasks**

1. Render triggers only from registry-discovered eligible published personal/party scopes and each current repeated entry. The shared row renderer subscribes to additions/removals, so no per-agreement button markup is added.
2. Add context to extraction request using opaque stable row ID and field/group IDs only. Server resolves them from saved published definition/submission state and rejects mismatches.
3. Respect published fields, legal-review authorization and conditional visibility; never expose hidden/unselected internal fields through OCR response.
4. Keep top-level bulk action as optional reviewed import; communicate its broader scope and share conflict/party confirmation behavior.
5. Apply accepted values to existing `answers` shape and `_rowId`, update amount words/derived presentation through current helpers, and preserve dirty/save/resume/request-correction lifecycle.

**Risks:** Dynamic conditional forms, stale request revision, row deleted while extraction runs, answer snapshot has prior revision, legal-review policy boundaries.

**Tests/acceptance:** New client, saved/resumed draft, NEEDS_INFORMATION correction, published field subset, excluded fields, nested/group repeaters, party isolation, condition changes, overwrite confirmation, save and submission. No changes to client permission/status semantics or server submission workflow.

**Execution status (26 October 2026): COMPLETE for client-side contextual intake.** Added registry-derived upload actions for supported single-party scopes and every current stable-ID repeater row, using the shared review component. The upload request carries only scope/instance identifiers in headers; the client server path resolves the agreement, published field selection, authorized client fields, current rows, and supported scope from the owner's saved draft or owned `NEEDS_INFORMATION` request. New request-correction rows are accepted only as valid UUIDv4 identities within that request's registered selected scope; draft rows must exist in the saved draft (the client saves before extraction). Unsupported legacy scopes remain unavailable. Applying suggestions locates a repeater row by `_rowId` at apply time, so reorder/delete races do not write to a different row. Existing bulk import remains available, and existing-value review/confirmation, dirty state, amount-word synchronization, draft/resume, correction, and submission logic are retained. The returned public intake definition now includes its agreement key so the shared registry can render the proper actions; no field mappings or internal schemas are sent to the browser. Verification: all 104 focused intake/registry/autofill unit tests passed; root typecheck and backend build passed; the complete 33-test client agreement intake browser suite passed across all nine agreements, drafts, repeating rows, conditions, review, correction, and submission. A dedicated mobile viewport test also passed with no horizontal overflow. The default browser config's first run could not start because it probes API port 5000 while the dev API listens on 5001; rerunning with the repository's mocked-API browser config passed. No database migration or deployment action was required. Partner integration is complete in Phase 5; lawyer integration remains Phase 6.

### Phase 5 — Partner wizard integration

**Likely files:** Shared UI/hook and central registry; generic form adapter and minimum bridges for wizard components in `src/components/agreements/*Wizard.tsx`; partner task/template access services only where needed for authorized context. Confirm actual role identity values and routes from Phase 0. Wizard components must not each implement upload controls or mappings.

**Tasks**

1. Register supported wizard state/party scopes with the central registry and use the common contextual renderer. Per-wizard work is limited to registry metadata or a generic state bridge; do not add a per-agreement OCR trigger/service.
2. Resolve active organization/template/version/task and enforce existing partner and template authorization on the server.
3. Apply to wizard state using the adapter setter; preserve alias synchronization and derived amounts/dates.
4. Keep final wizard validator and existing save/review actions authoritative.

**Risks:** Partner role may resolve organization owner rather than selected actor; static template cards can drop task context; legacy alias/state changes.

**Tests/acceptance:** Partner can use shared flow on all mapped agreements; context cannot switch task/template/tenant; no approval/release/signing or document regeneration side effect; compiler HTML/variables match unchanged baseline when no values accepted.

**Execution status (26 October 2026): COMPLETE for partner wizard integration.** Added one partner-only contextual action component backed by the shared party registry and review UI, and mounted it alongside the existing client-prefill control in the eight partner wizards whose party state has supported stable identities (Sale, Gift, Release, Mortgage, Trust, Will, Lease, and Special Power of Attorney). The component loads the partner’s organization-scoped intake builder metadata and renders actions only for fields in the published client intake selection; every currently discovered stable party row receives its own action. The new authenticated partner extraction endpoint reuses the existing memory-only upload middleware, rate limiter, OCR/extraction pipeline, and registry-driven field mapping. Server context verifies BOSS role, organization/template ownership, active agreement, current published definition, stable party scope and row ID, and optional matching workflow task; it rejects tasks with an already-saved document. Applying reviewed values writes only to the selected stable row and synchronizes registered legacy aliases; existing values remain protected by the shared review component. No schema, database, field definition, document compiler, task state, approval, signing, or lawyer workflow was changed.

Limitations are fail-closed by existing registry metadata: House Rental landlord/tenant string rows, Lease lessor/lessee rows without stable IDs, and fixed Trust trustee slots do not show party upload actions. The partner wizard action requires the agreement’s client intake form to be published and an unsaved document workflow. It extracts values from the uploaded document but does not identify which of multiple people in a document is the intended party; review is scoped to the explicitly selected party entry, and the user must verify each suggestion.

Verification: focused shared registry/mapping/partner-apply unit suites passed (15 tests); root TypeScript typecheck, server build, frontend production build, targeted lint, and `git diff --check` passed. Browser automation of the partner wizard upload flow was not run in this phase. No deployment, migration, commit, or push was performed. Phase 6 (lawyer integration) remains next.

### Phase 6 — Lawyer wizard integration

**Likely files:** Same shared UI/hook/registry/adapters and generic wizard renderer; existing lawyer workbench/task/template access services. Do not alter partner/lawyer permission policy.

**Tasks**

1. Resolve lawyer scopes from the same central registry and reuse the same upload/review and extraction pipeline; do not fork lawyer OCR code or register a separate lawyer field map.
2. Resolve the assigned task, current document/template and active lawyer scope from authenticated server context.
3. Apply suggestions to an unsaved wizard state only; when an already-generated/saved draft is read-only or has editor changes, follow existing revision/edit rules and never replace saved document HTML.
4. Keep review submission, partner sign-off, client review and signing statuses unchanged.

**Risks:** Assignment changes while the upload is in flight; existing generated document locks; task-bound generator routing.

**Tests/acceptance:** Assigned lawyer access succeeds; unassigned/unauthorized lawyer denied; stale task/template rejected; values use current wizard validation and save route; no state/status progression from extraction.

**Execution status (26 October 2026): COMPLETE for assigned-lawyer wizard integration.** Extended the existing shared staff party-autofill component to render for lawyers in the same registered wizard scopes; it uses the same upload, extraction, review, overwrite confirmation, stable row mapping, and wizard state setter as partner workflows. Added authenticated lawyer metadata and extraction routes. The server resolves the active template and published client-intake definition from the lawyer’s organization, and requires an `EMPLOYEE` account assigned to the matching task in `assigned` or `in_progress` state and reuses the partner-configured template-category access policy. Tasks with an existing saved document are rejected, so OCR cannot replace saved document HTML or bypass the existing editor/version workflow. The UI rechecks the assigned-task authorization and published definition immediately before applying reviewed suggestions; reassigned tasks and changed intake publications fail closed. Registry mapping runs in lawyer mode but still exposes only published, client-collectable party fields. No task status, document version, review, approval, sign-off, client release, or signing state is changed.

Verification: 20 focused lawyer authorization, stable-row application, mapping, and registry tests passed; root typecheck, backend build, frontend production build, and `git diff --check` passed. Targeted browser automation was not run. Existing Vite large-chunk advisory remains. No database migration, deployment, commit, or push was performed. Phase 7 remains next.

### Phase 7 — Security, privacy, reliability and operational hardening

**Likely files:** upload middleware/routes, extraction adapters, logging/error boundaries, privacy copy and operational configuration docs. Avoid DB schema unless a separately approved requirement proves persistence is necessary.

**Tasks**

1. Recheck extension+MIME+magic bytes; enforce byte, archive-entry, decompressed-size, page/pixel, text, timeout and concurrency ceilings; reject encrypted/unsupported files safely.
2. Assess malware scanning and safe parser isolation. If no approved AV/sandbox exists, keep only formats/processors that meet reviewed controls and document residual risk; do not claim AV scanning exists.
3. Use authenticated scoped routes, CSRF/CORS protections as applicable, rate limits, `no-store`, no public storage, no raw PII logs/metrics, bounded memory cleanup and provider timeouts.
4. Validate every returned field/path server-side; reject client-crafted mapping context; output only candidates in authorized schema.
5. Validate OCR provider data-processing terms/retention, allowed region, credentials and failure mode. Provide manual entry when unavailable and clear provider disclosure before upload.
6. Add safe operational telemetry (counts, duration, format, status, provider result class only) without file name, extracted value, document ID, ID number or excerpt.

**Risks:** External OCR retention/region; archive/decompression attacks; sensitive diagnostics; DoS through concurrent OCR.

**Tests/acceptance:** Malformed/polyglot/oversize/zip-bomb/encrypted/PDF-bomb, rate-limit, authorization, no-store, cleanup, provider timeout, log-redaction, no retained document/text tests; security review signs off supported format list.

**Execution status (26 October 2026): CODE HARDENING COMPLETE; EXTERNAL SECURITY REVIEW REMAINS.** Applied bounded upload concurrency before multipart buffering, in-memory buffer zeroing after each extraction request, request cancellation cleanup, per-process extraction concurrency, strict DOCX central-directory checks before archive parsing, PDF page/text/render bounds, and short OCR request timeouts with bounded response parsing and schema validation. Added the registered party/task headers to the CORS allowlist and redacted intake draft/request, template, and task-associated extraction identifiers from safe request logs. No uploaded file or extracted text is persisted by this pipeline; no schema or workflow changes were made.

Verification (26 October 2026): Focused OCR, document extraction, authorization, and lawyer party-autofill suites passed (4 files, 39 tests) when run independently. Root typecheck, server build, frontend production build, and `git diff --check` passed. An initial parallel run had one existing native-PDF test exceed Vitest's 5-second timeout while builds were consuming resources; the independent rerun passed without changing test code. Targeted browser automation and full malicious-file fuzzing were not run. The existing frontend large-chunk advisory remains unrelated.

**Release limitations requiring manual verification:** The configured OCR provider's processing region, retention/deletion terms, and data-processing agreement are deployment/account settings that cannot be verified from this repository. No malware scanning or isolated parser sandbox is configured; supported formats therefore remain limited to the existing PDF, DOCX, PNG, JPG/JPEG, WEBP, and TXT allowlist, with resource limits and safe parser settings. Obtain provider/privacy and application security review before enabling uploads for production users. This phase does not claim malware scanning or external provider compliance.

### Phase 8 — End-to-end validation and future agreement onboarding

**Likely files:** `tests/unit/documentAutofill/*`, `tests/e2e/client-ui/*`, wizard-specific E2E suites, synthetic fixtures under a private test fixture directory, source registration docs. Do not use real identity documents.

**Test matrix**

| Dimension | Coverage |
|---|---|
| Agreement | House Rental, Sale, Gift, Release, Mortgage, Trust, Will, Lease, Special Power of Attorney; additionally a synthetic newly registered agreement adapter. |
| Role | Client intake, authorized partner, assigned lawyer; negative role/tenant/task cases. |
| Party target | Single party, multiple parties, selected repeated row, reordered/deleted row, extra document parties, unknown/ambiguous person. |
| Field behavior | Text/multiline/date/number/currency/select/boolean, aliases/transforms, nested group, conditions, inactive values, protected/calculated/staff-only fields. |
| Files | PDF native/scanned, PNG/JPEG/WebP, DOCX, TXT; malformed/unsupported/oversize/encrypted inputs. Add DOC/RTF/ODT/TIFF/HEIC only after adapter security approval. |
| User review | accept/reject/edit, existing value protected, overwrite confirm, cancel, low confidence, no match, extraction failure, retry/cancel. |
| Workflow | save draft, resume, client correction, submission, partner conversion/task handoff, wizard save/review; no unintended status transitions. |
| Device/accessibility | Desktop/tablet/mobile; keyboard-only and screen reader dialog/announcements; focus return; contrast and zoom. |

**Execution status (26 October 2026): AUTOMATED FEATURE MATRIX PASSED; RELEASE GATES REMAIN.** Added regression coverage for JPEG and WEBP image OCR, scanned-PDF OCR, client existing-answer review/overwrite confirmation, tablet navigation/overflow, deterministic offline browser loading (the Google Fonts stylesheet is stubbed in tests only), and onboarding a synthetic future agreement through a validated metadata registration plus the existing generic state adapter. Existing tests also cover native PDF, PNG, DOCX, TXT, malformed/encrypted/high-compression inputs, all nine agreement registrations and compiler/prefill baselines, stable repeated-party rows, authorization, and lawyer/partner apply behavior.

Verification: The latest focused rerun passed 8 unit suites (129 tests), including the synthetic future-registration test; the mocked client-intake browser suite passed all 35 tests with one retry allowed, exercising all nine agreement intake journeys plus mobile party upload, tablet layout, overwrite confirmation, desktop/dark-mode, keyboard, draft, review, correction, and submit paths. Root typecheck passed, and `git diff --check` passed with only existing CRLF notices. Backend and frontend builds passed in Phase 7; this phase changed tests and this plan only. E2E used an isolated Vite-only config with mocked API responses; the regular Playwright config starts the backend development script, which deploys Prisma migrations, so it was deliberately not used against the configured database. A new `npm run intake:check` rerun still fails closed on the renderer fingerprint for `AgreementOfSaleWizard.tsx`; the full source-fingerprint compatibility review remains outstanding.

**Pre-release gates not cleared:** The full standard unit suite and `node scripts/client-intake/generate.cjs --check` expose existing source-fingerprint drift: the eight wizard files modified in the earlier role integration phase have hashes that differ from `scripts/client-intake/reviewed-renderers.json`. The drift is currently limited to adding the shared staff autofill integration, but accepting new renderer hashes would regenerate the built-in source fingerprints and may affect saved intake configurations. This was not rebaselined without an explicit compatibility review. The broader unit run also loaded live SMTP credentials and attempted delivery to `.test` recipients; it was stopped to prevent further external email attempts. These are not Phase 8 feature-test failures, but the standard suite remains non-green until the fingerprint and test-isolation issues are resolved safely.

Production OCR-provider region, retention/deletion terms and data-processing agreement remain unverifiable from source and require deployment/account review. Full malicious-file fuzzing, production API integration against a disposable database, and human security/privacy sign-off remain outstanding. Therefore Phase 8's automated feature checks pass, but the overall release acceptance gate is still pending those items.

**Acceptance criteria**

1. One central Agreement Party & Field Metadata Registry and one shared upload/extraction/review/apply engine serve client, partner and lawyer; role differences exist only at trusted context resolution, published-field intersection and generic state-adapter boundaries.
2. Every supported party entry has an action only when its registry mapping is complete; every new repeat entry inherits it automatically from runtime scope discovery with no new button code.
3. Exact party isolation is demonstrated, and unknown/ambiguous ownership yields no automatic assignment.
4. Existing values are never overwritten without explicit per-value review and confirmation; no suggestion is persisted before application.
5. Existing intake publication scope, save/resume/submission, permissions, wizard validation, task states, generated artifacts and signing workflows are unchanged.
6. All supported file paths pass resource/security tests; unsupported formats are clearly rejected; no permanent uploaded-document/extraction-text storage or PII logs.
7. Compiler/document output and wizard regression baselines remain unchanged except for user-confirmed field values.
8. A synthetic future agreement becomes available by registering reviewed metadata and, only if necessary, a generic form-state adapter; no OCR UI, service, extraction logic or endpoint is added for that agreement.
9. User-facing provider-retention wording has been verified against actual deployment/provider policy.

## 7. File-by-file impact map (implementation candidate list)

| File/module | Expected change when approved |
|---|---|
| `shared/clientIntake/types.ts` and generated field manifest | Versioned extraction/party metadata where intake fields are involved; preserve current published projection boundaries. |
| `shared/clientIntake/discovery.ts`, `studio.ts`, `selection.ts`, generation scripts/evidence manifests | Validate and generate metadata from reviewed field sources; keep unsafe/unclassified fields unavailable. |
| `shared/documentAutofill/registry.ts`, `registry.types.ts`, validation/lint (new) | Central Agreement Party & Field Metadata Registry; the only registration/discovery source for party sections, repeaters, fields and contextual action capability across all agreements/roles. |
| `shared/documentAutofill/*` (new, subject to codebase convention) | Shared extraction context, source, candidate and result contracts; party resolver/mapping helpers; generic state adapter interface. No agreement-specific OCR implementation. |
| `server/src/services/document-autofill/*` (new) | Adapters, canonical extraction, party-specific mapping and validation orchestration. |
| `server/src/services/client-intake-document-extraction.service.ts` | Migrate current label matcher behind shared engine while maintaining an endpoint compatibility adapter. |
| `server/src/services/pdf-extraction/ocrClient.service.ts`, `pdfExtractor.service.ts` | Reuse current transport/rendering; make only bounded adapter-level changes if needed, not unrelated OCR template-recognition behavior. |
| `server/src/routes/client-intake.routes.ts`, `server/src/services/client-intake.service.ts` | Resolve published, owned client schema/revision/party context; preserve private upload controls and existing statuses. |
| New staff route/service integration | Add only the minimum authenticated endpoint(s) to resolve trusted partner/lawyer template/task context; use current auth and task/template services. Exact route home to be selected after Phase 0 route inventory. |
| `src/components/document-autofill/*`, `src/hooks/useDocumentAutofill.ts` | Shared contextual trigger, upload and review UX for all roles; use existing LexDraft visual tokens/accessibility patterns. |
| `src/components/client-intake/ClientAgreementIntakeForm.tsx`, `ClientIntakeWorkspace.tsx`, `IntakeFormFields.tsx`, current upload component | Add party/section context; retain global bulk flow and current form lifecycle. |
| `src/components/agreements/*Wizard.tsx`, `src/types/*WizardTypes.ts`, `src/config/agreements/*Config.ts` | Registration metadata and only necessary generic state bridge for legacy shapes; shared renderer owns action placement. No per-agreement button markup, OCR mapping logic, extraction service, or compiler/output redesign. |
| `src/components/generation/DocumentGenerator.tsx`, `src/App.tsx`, template access boundary | Preserve role/task/template context and render adapter capability; only modify if integration entry requires it. |
| `server/src/services/documents.service.ts`, `server/src/routes/documents.routes.ts` | Prefer no change. Change only if a current authorized context resolver cannot be reused; never weaken existing checks or add OCR-driven status transitions. |
| `tests/unit/*documentAutofill*`, existing intake/OCR/wizard tests, `tests/e2e/*` | Add synthetic parser/mapper/security/role/repeater regression coverage. |

No database schema or migration is planned for the initial implementation. Uploads and suggestions remain transient. If later product requirements require audit-persisting individual applied suggestion provenance, that must be proposed separately with data minimization/retention review and explicit approval.

## 8. Future-agreement onboarding convention

To enable an agreement without a new OCR component or service:

1. Add one reviewed, versioned registration to the central Agreement Party & Field Metadata Registry with a stable agreement/template identity and supported workflow roles/scopes.
2. Declare actual visible field IDs and mappings from the source wizard/field definition. Declare row source/getter/setter and stable identity behavior; use an existing generic adapter if possible.
3. Mark each field with safe input ownership, data type, validation, condition, normalized semantic concept, allowed role, sensitivity and extraction policy. Keep system/calculated/readonly fields locked.
4. Declare known aliases only as parsing hints and explicit state aliases only as adapter write synchronization.
5. Pass registry lint: unique IDs/paths; no missing party scope; no writable internal key; no ambiguous alias; complete repeater child map; condition/controller closure; validator reference exists; each claimed role has a trusted context resolver.
6. Add synthetic fixtures showing each party role, repeated rows (including rows added at runtime), one ambiguous multi-party document and existing-value conflict; compare compiler output before/after.
7. Registry capability remains off until the registration and security tests pass review. Unsupported fields remain manual while supported party sections can be enabled independently. No changes are needed in the OCR engine or shared UI.

## 9. Out of scope and non-regression boundaries

- No agreement template wording, document compiler layout, PDF/DOCX output, signing, approval, review or release workflow changes.
- No changes to client published field selection, business validation policy, permissions or authorization semantics.
- No OCR-triggered document generation, database persistence of uploaded files, new data table, or automatic partner/lawyer/client state transition.
- No separate OCR implementation per agreement or role; no reuse of template-schema LLM extraction for identity documents.
- No unsupported promise of accurate parsing for every document layout. Unsupported/ambiguous documents must fall back to manual entry.



## 10. Approval checkpoint

This plan is the active implementation record. Phases 0–7 are implemented and Phase 8's automated feature matrix has been run. The central Agreement Party & Field Metadata Registry remains the source of party/field capability and runtime action discovery, with one shared engine across current and future agreements and all three roles. Phase 8 is not marked fully accepted until renderer fingerprint compatibility, safe test isolation, provider-policy verification, and the remaining security review gates above are cleared.
