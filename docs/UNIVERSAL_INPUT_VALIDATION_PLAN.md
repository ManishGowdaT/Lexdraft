# Universal input validation and amount words

## Audit (22 October 2026)

The nine source wizards and generated intake discovery describe actual controls, stable mappings, conditions and repeated roles. Intake uses `shared/clientIntake/mapping.ts` on the server and in `intakeFormPolicy.ts`; this is the shared enforcement point. Text validation currently checks length only. Numeric checks are generic; several age inputs are text. The guided client renderer coerces number controls immediately and only shows submission errors. `shared/amountToWords.ts` already provides INR/lakh/crore, decimals and Kannada; Sale, Mortgage, Trust and Lease call it, but client intake does not. House Rental, Gift, Release and SPA have no matching words inputs and must not gain any.

Staff validators vary: House checks required/email/phone; Sale/Release implement local checks; Gift/Lease/Mortgage/SPA/Will have existing typed validators; Trust combines required checks and compile issues. Existing legal/date/range rules remain authoritative. Documents persist compiler HTML and agreement-specific variable contracts, not a universal raw form payload; server enforcement must use actual submitted variables, never parse arbitrary prose or add invented required inputs. Rich-text document content cannot safely be validated as form fields.

## Implementation phases

1. Add a reviewed stable-field semantic policy and pure validators. Names: Unicode letters/marks, spaces, initials, apostrophes and hyphens; only actual person-name inputs, with entity-capable rental names kept permissive. Numeric text: strict finite decimal/integer parsing with existing limits. Dates: real ISO calendar dates. Reuse existing phone format. Leave addresses, IDs, dimensions, clauses and organization/property names unrestricted beyond existing bounds.
2. Integrate semantic checks into shared intake validation, preserving draft envelopes and historical submissions. Return actionable field errors. Add non-aggressive blur errors to existing client renderer without layout changes.
3. Add stable-ID amount/words pairs for the existing Sale, Mortgage, Trust and Lease inputs, including Sale installments. Update client answers immediately on valid numeric edits only when words are empty or still match the previous automatic value; preserve deliberate overrides and omitted/unpublished words inputs.
4. Integrate the same reviewed validation into staff wizard validation gates and existing error presentation. Preserve entered values and existing navigation/required checks. Reuse server variable contracts for persisted/generation validation; do not validate HTML as names or quantities.
5. Test all nine metadata sets, Unicode and punctuation, numeric boundaries, invalid dates, permissive addresses/IDs, conditional/repeating inputs, conversion/override behavior, intake server enforcement and wizard regressions. Run type/build checks and relevant browser suites. Record results and any remaining limitations honestly.

## Boundaries

No layout redesign, legal clauses/compiler changes, workflow/role/permission changes, database changes or migrations. Preserve saved answers, version fingerprints, mappings and source definitions. Earlier uncommitted builder changes are retained.

## Implementation report

### Delivered

- Added shared semantic rules keyed by reviewed stable field IDs/state paths. Actual person inputs accept Unicode names, initials, apostrophes and hyphens and reject digits. Addresses, property descriptions, legal prose, identifiers, trust/property/company names and unknown Studio text inputs retain their existing capabilities. Individual landlord/guarantor checks respect the existing identity-type selection; company-capable and unspecified rental identities are not treated as people.
- Added strict finite-number, whole-age, existing positive amount/count/rate and real-calendar-date checks. Mortgage rates retain the existing optional percent suffix and are not arbitrarily capped at 100. Existing agreement validators still enforce their own required and legal/cross-field rules.
- Integrated format checks into all nine staff wizard validation gates. Existing error state, tab navigation and repeated-field keys are reused; blur validation does not reject each keystroke. Numeric controls retain invalid typed text for correction rather than silently clearing/truncating it. House Rental now checks the full form before generation as well as tab navigation.
- Client intake uses the same semantic checks on the frontend and submission service. Errors remain attached to the relevant repeated entry, with server messages including section/row context. Drafts retain the existing transport shape; original submitted snapshots are not rewritten. Previously accepted answers remain usable in historical autofill, while new submissions/corrections are validated.
- Added immediate client amount-to-words updates for the existing Sale scalar/installment, Mortgage, Trust and Lease pairs. Only selected/published, active words fields are updated. Repeated rows use their existing identity. Deliberate words edits survive subsequent numeric edits. Staff pair handlers preserve manual wording too. INR, paise rounding, lakh/crore and existing Kannada output remain intact; no new words fields or compiler formats were introduced.
- Added matching declared-type validation to the generic document generator and legacy client response form, with server checks for supplied template variables and legacy intake answers. Unknown text is not classified by its label.
- Refreshed source fingerprints without changing field definitions. An explicit reviewed compatibility transition accepts the previous immutable publication contract only when organization, template, version, field metadata and template content/variables still match. Older supported publication compatibility is retained. Partner selections and stored answers are not migrated or overwritten.

### Files changed for this request

Shared rules and mapping:

- `shared/inputValidation.ts`
- `shared/legacyIntakeValidation.ts`
- `shared/amountToWords.ts`
- `shared/clientIntake/inputPolicy.ts`
- `shared/clientIntake/agreementInputValidation.ts`
- `shared/clientIntake/mapping.ts`
- `shared/clientIntake/submission.ts`
- `shared/clientIntake/prefill.ts` (historical semantic compatibility only; mappings unchanged)
- `shared/clientIntake/builtin.generated.json` (source fingerprints only)

Frontend:

- All nine `src/components/agreements/*Wizard.tsx` components
- `src/utils/agreementInputErrors.ts`, `src/utils/agreementBlurValidation.ts`
- `src/utils/wizardValidation.ts`, `src/utils/willValidation.ts`
- `src/components/common/NumericInput.tsx`
- `src/components/generation/DocumentGenerator.tsx`
- `src/components/client-intake/ClientAgreementIntakeForm.tsx`, `IntakeFormFields.tsx`, `intakeFormPolicy.ts`, `intakeAmountWords.ts`
- `src/pages/client/ClientRequestsPage.tsx`

Server and source compatibility:

- `server/src/services/documents.service.ts`
- `server/src/services/client-request-validation.ts`
- `server/src/services/client-intake-compatibility.ts`
- `server/src/services/client-intake-validation-transition.json`
- `server/src/services/client-intake-policy-transition.json`
- `scripts/client-intake/generate.cjs`, `scripts/client-intake/reviewed-renderers.json`

Verification:

- `tests/unit/universalInputValidation.test.ts`
- `tests/unit/clientIntakePresentation.test.ts` and synthetic `tests/fixtures/client-intake-ui/*.json` values
- `tests/e2e/client-ui/agreement-intake.spec.ts`
- `tests/e2e/client-ui/universal-staff-validation.spec.ts`
- `playwright.validation-ui.config.ts`
- This plan/report.

Previously modified builder UI, reverse-selection helpers, schemas and related tests remain separate earlier work in the working tree.

### Verification results

- **272 scoped unit tests passed across 19 suites**, including all-nine source discovery, Unicode/invalid/boundary cases, immutable publication compatibility, historical aliases, client/server submission checks, conversion/override behavior, prefill, source compilers, persistence, authorization and builder regressions.
- **96 client browser cases passed** across 1440px desktop, 820px tablet and 390px mobile: all-nine drafts/resume/review/submission, repeating entries, conditional fields, corrections, retry idempotency, keyboard focus and the four conversion-enabled agreements.
- **54 staff browser smoke cases passed**: all nine wizards in both Partner and Lawyer sessions across the same three viewports, no page errors or page-width overflow, plus Trust person-name validation.
- **15 existing partner request/catalogue browser regressions passed** across desktop/tablet/mobile.
- **12 focused staff rechecks passed** on the final build: Mortgage and Trust in both roles and all three viewports, including retaining `50a` for correction and showing inline feedback. These overlap the 54 smoke cases and are not counted as additional distinct workflows.
- Production frontend build and server TypeScript checks passed. Intake source parity and diff whitespace checks passed. Existing bundle-size and lint warnings remain; no claim of a warning-free repository is made.

### Limits and release notes

- Browser APIs and database-facing unit tests use synthetic fixtures/mocks. No live database, migrations, backend startup or deployment was performed. Deploy frontend and backend changes together; no database migration is needed for this change.
- Rich-text legal editing remains free-form. It is not safe to classify numbers/names inside arbitrary legal prose using input rules; typed wizard/intake/template controls are the validation boundary. Unknown or entity-capable text inputs keep their existing rules.
- Staff browser coverage includes render/responsiveness and representative interaction checks, not an exhaustive end-to-end submission of every staff field. Accessibility coverage is representative keyboard/error-description testing, not a full screen-reader certification.
- The entire repository unit run is **not green**: a broader attempt encountered unrelated SMTP authentication, PDF/fixture and existing Mortgage default-contract expectations, and was stopped when tests reached external SMTP dependencies. These tests were not changed to conceal failures. The scoped suites listed above are the verified regression gate for this work.
- Existing invalid private drafts remain editable. Structured numeric values must have valid transport types before the existing draft endpoint can save them; failed saves preserve the current form values. Historical submitted answers are not silently corrected.

### Final gate commands

`npm run build`, `npm --prefix server run typecheck`, `node scripts/client-intake/generate.cjs --check`, `git diff --check`, the 19 scoped Vitest suites, `playwright.intake-ui.config.ts`, `playwright.validation-ui.config.ts`, and `playwright.requests-ui.config.ts` were exercised. The scoped unit gate was rerun after the final Mortgage control and source-fingerprint fix: **272/272 passed**. The complete client suite rerun passed **96/96**; staff and request totals are **54/54** and **15/15**, with **12/12** final staff numeric rechecks.

Implementation phases 1–5 above are completed for the typed agreement/intake/generator input boundary. Release still requires deployment and live-environment smoke verification; the broader unrelated repository suite remains outside a clean regression claim.
