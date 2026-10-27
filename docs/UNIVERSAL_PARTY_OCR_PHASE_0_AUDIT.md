# Universal Party-Level OCR Autofill - Phase 0 Audit

**Date:** 26 October 2026  
**Result:** Local code and synthetic-baseline audit complete; production OCR provider verification remains open.  
**Safety boundary:** Documentation and synthetic evidence only. No application behavior, database, user data, or deployment configuration was changed.

## 1. Plan source and scope

The supplied `LexDraft_Universal_Party_Level_OCR_Autofill_Implementation_Plan.pdf` was read across all 14 pages. Its SHA-256 is `d71e98b3153eb354e33cea3c436c10e0744bbcd886a1468cc02e52737ca6fb93`, matching the repository PDF byte-for-byte. Phase 0 tasks and acceptance criteria were followed; no work from Phase 1 was started.

## 2. Current OCR intake path

| Concern | Verified current implementation |
|---|---|
| UI | `src/components/client-intake/ClientAgreementIntakeForm.tsx` renders one top-level `ClientIntakeDocumentUpload`; there are no party-level triggers yet. |
| Endpoints | `POST /client/intake-drafts/:id/document-extractions` and `POST /client/requests/:id/intake-document-extractions` in `server/src/routes/client-intake.routes.ts`. No partner/lawyer document-autofill endpoint or wizard integration exists. |
| Feature gate | `CLIENT_INTAKE_ENABLED=true` and `CLIENT_REQUESTS_ENABLED=true` are both required by `assertIntakeEnabled`; defaults are false in `server/src/config/env.ts`. |
| Route protection | Both extraction routes require authenticated `CLIENT`, private `no-store` response, client request rate limiting, one-file in-memory Multer upload, 12 MiB file limit, and no multipart text fields. |
| Ownership/schema | `getClientIntakeExtractionContext` verifies active CLIENT, organization, owner, active/unsubmitted draft, and current definition. `getClientRequestExtractionContext` verifies active CLIENT, organization, requester, `NEEDS_INFORMATION`, and current published definition. Fields are derived from saved selection; the client does not submit a mapping or state path. |
| Middleware order observation | Upload buffering happens before the service-level draft/request ownership lookup. Authentication and rate limiting precede it, and buffering is bounded, but a valid client can still cause up to the capped buffer to be allocated for an invalid/unowned identifier. Record this for Phase 7 hardening; it was not changed in this audit. |
| Formats | PDF, DOCX, PNG, JPG/JPEG, WebP and TXT. Extension/MIME allow-list is checked in the route and content signatures in `client-intake-document-extraction.service.ts`. Unsupported DOC, DOCM, RTF, ODT, TIFF and HEIC are rejected. |
| Processing bounds | Upload 12 MiB; PDF maximum 20 pages; image maximum 5000 px per dimension and 16 MP; extracted text capped at 160,000 characters; DOCX archive has entry and decompressed-size bounds. |
| Extraction | Digital PDF text uses PDF.js. If native text is under 40 characters, the existing PDF render/OCR pipeline is used. Images use `OCRClientService`; DOCX uses Mammoth/JSZip. Candidate matching is normalized label/ancestor plus `:`/`=`/dash; repeated entries require explicitly numbered group/field labels. This is not semantic identity-document or reliable party-ownership recognition. |
| Review/persistence | The UI requires user selection and an additional `window.confirm` before replacing populated answers. Extraction does not mutate or persist answers; applying updates normal form state. Upload is not attached to the request. |
| OCR destination | `OCR_SERVICE_URL` is optional and defaults in the OCR client to `http://127.0.0.1:8000`. The code can send image bytes to that configured URL but does not verify production scheme, service region, provider retention, or uptime. No production service environment was read. |

### Security/privacy follow-ups recorded (not fixed in Phase 0)

- The repository does not establish antivirus scanning or a dedicated parser sandbox for uploaded identity documents. Keep this in Phase 7 security review.
- Provider retention, region, contractual terms, and production transport security cannot be verified from this checkout. Do not promise them in client-facing copy until the deployed OCR operator confirms them.
- Never send identity documents through `server/src/services/templates.extraction.service.ts`: that template-authoring flow can call configured LLM providers and is not the PII extraction path.
- Current OCR call does not log its extracted text in `ocrClient.service.ts`; confirm the external OCR service's own retention/logging separately.

## 3. Role, access, and persistence trace

| Workflow | Current access boundary | Persistence / implication |
|---|---|---|
| Client intake | Client-only route middleware plus service checks for active user, organization, draft/request owner, request state, current intake definition and published field selection. | Existing draft save, request correction and submission routes remain the only persistence path. OCR itself is read/extract only. |
| Partner wizard | `src/App.tsx` routes partner and lawyer to the same code-authored wizard components; partner is allowed by `src/components/common/TemplateAccessBoundary.tsx`. Backend staff services perform authenticated document/task checks. | Existing document services and wizard `generateDocument`/draft saves remain authoritative. No staff OCR route exists. |
| Lawyer wizard | `TemplateAccessBoundary` calls shared `templateIsAllowed` for employees; server-side `assertTemplateAccess` in `server/src/services/template-access.service.ts` enforces active organization/user and category policy where used. Task-bound services separately scope assigned work. | Wizard drafts save through existing document APIs. OCR must resolve the authenticated template/task and never advance assignment/review states. No staff OCR route exists. |

The exact frontend boundary path is `src/components/common/TemplateAccessBoundary.tsx` (correcting the tentative path noted in the plan). The registry itself must not grant access; staff extraction must call the existing backend authorization path and derive task/template/assignment context server-side.

## 4. Agreement source inventory and baselines

Current static inventory was refreshed from the nine agreement configurations, typed states, and wizard JSX. The refreshed evidence is isolated under `docs/evidence/universal-party-ocr-phase0/` so the older Client Intake Phase 0 evidence remains unchanged.

| Agreement | Declared configuration rows | Concrete/control renderer sites |
|---|---:|---:|
| House Rental | 83 | 20 |
| Sale | 49 | 22 |
| Gift Deed | 46 | 16 |
| Release Deed | 59 | 28 |
| Mortgage Deed | 38 | 16 |
| Trust Deed | 29 | 15 |
| Will | 21 | 11 |
| Lease Agreement | 33 | 9 |
| Special Power of Attorney | 32 | 8 |
| **Total** | **390** | **145** |

These are source counts, not client-publishable fields. Custom renderer children, aliases, internal values, conditional controls and full legal validation need adapter review before Phase 1 registration. Current party/repeater review must use the freshly captured `agreement-config-manifest.json`, `rendered-control-evidence.json`, `state-interfaces.json`, and `source-hashes.json` in the new evidence directory.

### Current party/repeater and validation map

The following renderer paths and validation entry points were rechecked in the current checkout on the audit date. They are evidence for Phase 1 registration, not permission to expose every field to clients or a field-level mapping approval.

| Agreement | Current personal/party collections and actual controls | Identity / mapping caveat | Existing validation path |
|---|---|---|---|
| House Rental | `landlords[]`, `tenants[]` and `additionalClausesList[]` are string repeaters; shared address/contact fields are elsewhere. Utility and furnishing inputs are custom grids. | String rows do not have stable per-row object IDs; do not treat row index as durable identity. Clause text and grid/system-derived controls need separate eligibility review. | `validateTabFields` in `src/utils/wizardValidation.ts`, run for current tab and full wizard in `HouseRentalWizard.tsx`. |
| Sale | Vendor and purchaser `AgreementPartyRepeater` rows have salutation, name, relation prefix/name, age, pronoun and address. Payment installment rows are conditional by method; witness rows have name/address. | Party rows synchronize first-party scalar aliases. Payment `amountInWords` is auto-updated but still editable. Row/alias duplication must be explicit. | `collectValidationErrors` in `AgreementOfSaleWizard.tsx`, plus `agreementInputErrors('sale', ...)`. |
| Gift Deed | Donor/donee `GiftPartyRepeater`; optional witness rows with name/address. | Donor/donee have different required rules and first-row legacy aliases. `gender` exists in state but is not rendered; do not register it as an input. | `validateGiftDeedState` plus `agreementInputErrors('gift', ...)` in `GiftDeedWizard.tsx`. |
| Release Deed | Releasor/releasee repeaters have distinct children; witnesses are name-only rows. | Releasee first row maps to legacy scalar fields. Witness address is not an input. Conditional recital/consideration booleans are legal choices, not inferred identity fields. | `collectValidationErrors` plus `agreementInputErrors('release', ...)` in `ReleaseDeedWizard.tsx`. |
| Mortgage Deed | Mortgagor/mortgagee repeaters have title, name, relation type/name, occupation, age and address; witness names support additional entries. | First party aliases exist. Execution date is one UI date mapped into day/month/year; additional-row checks extend `validateMortgageWizardState`. | `validateMortgageWizardState` plus local additional-row/witness checks and `agreementInputErrors('mortgage', ...)` in `MortgageDeedWizard.tsx`. |
| Trust Deed | Dynamic author rows; trustee-signature rows (up to five); witness rows (at least two). | Configured author1/author2 aliases must not duplicate rendered authors. Trustee/witness aliases and row IDs differ from compiler slot names. Static accounting-period/layout controls are not party facts. | Wizard `validate()` plus `agreementInputErrors('trust', ...)` in `TrustDeedWizard.tsx`. |
| Will | Beneficiary rows, conditional guardian child fields, and witness entries. | Minor is an explicit field; do not infer from age. Fixed witness aliases coexist with dynamic entries; guardian fields are conditional per beneficiary. | `validateWillState` / `validateWillThroughTab` in `src/utils/willValidation.ts`, called by `WillWizard.tsx`. |
| Lease Agreement | Lessor/lessee party rows plus separate payment, additional-clause and witness repeaters. | Lessor and lessee role must be preserved. `relationLine` is state-only, not a separate configured input. Existing minimum payment/witness rules remain authoritative. | `validateLeaseAgreementState` plus `agreementInputErrors('lease', ...)` in `LeaseAgreementWizard.tsx`. |
| Special Power of Attorney | Principal/attorney party entries; witness entries. | Party values have flat legacy aliases; template identity is organization-derived. Witness/execution date and attorney reference outputs include derived values and must not be extracted into arbitrary fields. | `validateSpecialPowerOfAttorneyState` plus `agreementInputErrors('spa', ...)` in `SpecialPowerOfAttorneyWizard.tsx`. |

Stable row IDs are not consistent across these forms. Several object repeaters already carry row IDs, while House Rental string repeaters do not. A future registry must mark the latter unsupported for exact row-scoped autofill until a non-output identity adapter is reviewed. It must never fall back to a row index as a long-lived identifier.

Synthetic compiler baselines were regenerated for all nine built-ins. Each has current `.state.json`, `.html`, `.preview.png`, and `.pdf` artifacts. HTML SHA-256 values match the previous isolated baselines for all nine agreements. This confirms compiler output was unchanged by the wizard-source drift detected below; it is not a live authenticated UI, production PDF service, or Office-rendering certification.

## 5. Source drift from the earlier audit

Comparing `docs/evidence/client-intake-phase0/source-hashes.json` with the current checkout found hash drift in all nine wizard TSX files. Associated type/config sources in that hash register matched. The refreshed inventory now records current hashes and current control sites in `docs/evidence/universal-party-ocr-phase0/`. Because the older custom-control register contains hand-authored wizard line numbers, it must not be treated as current without rechecking those paths. The previous audit remains untouched.

The existing synthetic compiler HTML hashes nevertheless match across all nine agreements. This is useful as the current baseline for future regression comparisons, not proof that all current wizard controls and validators were identical to October 20.

## 6. Verification performed

- Focused unit tests: `npm test -- --run tests/unit/clientIntakeDocumentExtraction.test.ts tests/unit/clientIntakeDiscovery.test.ts tests/unit/clientIntakePrefill.test.ts` — **3 files passed, 68 tests passed**.
- Static source inventory — **9 agreements, 390 declared rows, 145 control sites; 28 source files hashed; no missing hashed source files**.
- Synthetic layout/compiler capture — **9 of 9 generated**, all nine HTML hashes match the previous baseline.
- The tests and baseline generator did not start the application, load a production `.env`, connect to a database, apply migrations, send email, or call a production OCR service.

## 7. Phase 0 outcome and remaining gate

**Completed:** local repository audit, current route/feature/auth/parser review, role routing/access trace, refreshed nine-agreement source inventory, synthetic compiler/layout baselines, and focused OCR/intake regression tests.

**Outstanding external verification:** the production `OCR_SERVICE_URL` target/operator must confirm HTTPS transport, hosting/region, data retention, logging, availability and security controls (including malware scanning or parser isolation). This cannot be inferred from repository code or the supplied PDF. No live environment or identity documents were accessed.

Phase 0 is complete for codebase and synthetic evidence. Its external provider assurance remains an explicit pre-release follow-up and Phase 7 input. No Phase 1 registry or feature code has been started.
