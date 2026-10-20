# Client agreement intake and autofill: Phase 0 audit

Date: 20 October 2026. Scope: the Phase 0 page in `LexDraft_Client_Intake_Field_Builder_and_Autofill_Phased_Plan.pdf` supplied by the user.

## Result and readiness

The repository audit, declared-field inventory, custom-control register, source navigation trace, version-risk matrix and isolated English compiler/export baselines are captured. The audit makes **no application behavior changes**, does not apply migrations, and does not access a database or send email.

Phase 1 may begin from this evidence. The inventories are **not a publishable schema**: client ownership, dependency policies, alias reconciliation and adapter code must be implemented/reviewed in Phase 1. Live authenticated UI/persisted production export baselines and Office-rendered DOCX checks are not completed by this source audit; retain these as explicit baseline follow-ups before end-to-end or layout sign-off. No claim is made that every sample is a legally complete or validator-approved agreement.

## Evidence package

All evidence is under `docs/evidence/client-intake-phase0/`.

| File | Purpose |
|---|---|
| `FIELD_REGISTER.md` | Every declared configuration input plus custom renderer root/child and alias notes. |
| `agreement-config-manifest.json` / `.csv` | IDs, state paths, labels, types, options, required flags, conditions, defaults, validation metadata, row fields and compiler/source references. |
| `custom-control-register.json` | 32 observed custom input roots/transforms with actual children and mapping notes. |
| `rendered-control-evidence.json` | JSX control sites, source lines, value/handler attributes and surrounding markup. |
| `state-interfaces.json` | Actual typed state members and source lines, including internal members that are NOT user inputs. |
| `default-state-snapshots.json` | Defaults at audit execution time. Some source defaults depend on the clock. |
| `source-hashes.json` | Hashes of configuration/type/renderer sources read by the inventory capture. |
| `SOURCE_INVENTORY_SUMMARY.md` | Counts with an explicit warning against treating them as selectable-field totals. |
| `baselines/` | Nine synthetic state fixtures, HTML snapshots, browser previews/PDFs, current Word visual copies and capture indexes. |

### Declared configuration counts

| Agreement | Declared rows | JSX input/custom-control source sites |
|---|---:|---:|
| House Rental | 83 | 20 |
| Agreement of Sale | 49 | 22 |
| Gift Deed | 46 | 16 |
| Release Deed | 59 | 28 |
| Mortgage Deed | 38 | 16 |
| Trust Deed | 29 | 15 |
| Will | 21 | 11 |
| Lease Agreement | 33 | 9 |
| Special Power of Attorney | 32 | 8 |
| Total | 390 | 145 |

These are source evidence counts, not final client field counts. A single JSX site can render many fields/rows. Some config rows are aliases replaced by repeaters; some grids repeat metadata; some state members have no current UI control. No runtime field-count guarantee is inferred from these numbers.

## 1. Current request-to-document trace

| Step | Current source and behavior | Intake/autofill implication |
|---|---|---|
| Publish listing | `src/pages/PartnerClientCatalogManager.tsx` loads `/partner/client-catalog`, edits metadata, toggles PUBLIC/HIDDEN; published editing is read-only. | Add builder here in Phase 3. Current screen does not manage intake fields. |
| Catalog projection | `server/src/services/client-catalog.policy.ts` returns approved public listing metadata and intakeVersion. | Add a separately validated public intake schema projection. Do not expose template content/source keys. |
| Client submission | `ClientServicesPage.tsx` authenticated POST sends `answers: {}`; public route collects contact details. | Current page does not collect agreement-specific answers. Full intake needs a new renderer/save contract. |
| Initial validation | `client-requests.service.ts` calls `validateClientRequestAnswers(definitions, input.answers, false)`. | Required intake fields are intentionally bypassed for legacy initial contact flow. Change only under new schema/version policy. |
| Corrections | Own-answer PATCH requires NEEDS_INFORMATION, validates saved intakeSnapshot, overwrites answers, returns SUBMITTED. | Retain current state transition; append answer revisions instead of losing originals. |
| Partner inbox | List projection turns fields into label-keyed answers. | Duplicate labels can collide. Review must use stable field IDs and nested structure, retaining labels for display only. |
| Conversion | `convertPartnerRequest()` authorizes org/template/client/assignee and uses serializable transaction. Creates client/matter/task and grants client access. | Reuse transaction; pin accepted submission revision at conversion. |
| Partner handling | PARTNER mode resolves current active BOSS; LAWYER mode requires active EMPLOYEE in org. | Both required handling paths already exist. No account-switching shortcut is needed. |
| Basic handoff | `buildClientRequestTaskHandoff()` maps sourceKey into JSON requirements; intake-only answers become notes. | Reuse compatibility only. Not a complete nested or versioned autofill protocol. |
| Task opening | `EmployeeDashboard.openAssignedTask` and `LawyerWorkbench` retain task/template and route to document or wizard. | Reuse; align all entry points and task-bound navigation. |
| Generator entry | Some static generator cards clear selectedTaskId for Mortgage/Trust/Will. | Task context can be lost if those cards are used from task-bound flow. Record as Phase 5 navigation fix. |
| Draft state | Generic generator initializes defaults and preserves dirty keys; PDF generator accepts initialValues. Dedicated wizards initialize their own state. | Add explicit merge/provenance path; none currently parses requirements into full wizard state. |
| Persist | Wizards call generateDocument with task/client/matter/template values; document service enforces existing staff/template/assignment rules. | Add provenance without replacing these checks or advancing status implicitly. |
| Review onwards | Current draft/version/review/release/signature services remain separate. | Autofill has no authority to approve, release, sign or complete work. |

Source: `server/src/routes/client-requests.routes.ts`, `server/src/schemas/client-requests.schemas.ts`, `server/src/services/client-requests.service.ts`, `client-request-validation.ts`, `client-request-handoff.ts`; frontend files identified above; `src/context/AppContext.tsx`; `server/src/services/documents.service.ts`.

## 2. Exact field discovery and renderer overrides

### House Rental

- Source questions: `HOUSE_WIZARD_TABS` in `houseRentalConfig.ts`; state in `houseWizardTypes.ts`; renderer in `HouseRentalWizard.tsx`.
- `landlords`, `tenants`, `additionalClausesList` are repeating strings, not rich person objects. Shared addresses/contact inputs remain separate.
- Utility rendering has eight underlying utility choices and conditional `listUtilOther`; avoid displaying the same grid repeatedly when traversing configuration rows.
- Furnishing grid exposes 12 specific quantity keys. No separate checked boolean is stored; +/- controls change quantity.
- `governingLaw` updates a label; readonly jurisdiction display must not become a client-editable field. `governingLawLabel` presentation must be reconciled with the actual derived display.
- `showIf` is executable source. Conditions are captured as text evidence, not executable JSON for clients.

### Agreement of Sale

- `AgreementPartyRepeater` has seven actual child controls: salutation, name, relationPrefix, relativeName, age, pronoun and address. `vendors`/`purchasers` synchronize first-party scalar aliases.
- Payment rows contain paymentMethod, amount, amountInWords, instrumentNumber, date and bank. Visibility changes by payment mode. Changing mode clears some row values.
- **amountInWords is auto-populated AND editable** in current UI; its translated values have separate state. It cannot automatically be classified as readonly just because a numeric amount exists.
- Witness rows carry name/address; internal IDs and per-language caches are not independent client fields.
- Compiler: `AgreementOfSaleCompiler.ts`; English HTML template imported via `?raw`; supported translation behavior must stay in existing pipeline.

### Gift Deed

- Donor/donee groups are replaced by `GiftPartyRepeater`, not rendered as ordinary config questions.
- Actual row inputs: salutation, name, relationPrefix, relativeName, age, address. Donor and donee required rules differ.
- **gender exists in the typed party state but is not a currently rendered input**. Do not invent a Gender field in the builder.
- Optional witness repeater accepts name/address and synchronizes first two scalar aliases; `witnessCount` enum is not a general cap on actual dynamic rows.
- `draftedBy` is a current input but needs staff-only ownership review; stampPaperSpace is a document layout control, not automatically client-publishable.

### Release Deed

- Releasor children: salutation, name, relationPrefix, relativeName, age, secondaryRelation, address, relationshipToReleasee.
- Releasees have salutation, name, relationPrefix, relativeName, age and address. First row maps to legacy releasee* fields.
- Optional witness rows have names only. Do not add witness address fields from another deed.
- Numerous recitals/consideration branches use explicit booleans. The builder must preserve their conditions and separate legal-choice ownership.

### Mortgage Deed

- `MortgageQuestion` already carries id, statePath, source/control types, validation and options.
- Actual date picker represents one ISO date; `executionDateValue()` and update logic map it to execution.day/month/year. Raw field-ID assignment would be wrong.
- Repeating mortgagors/mortgagees expose title, fullName, relationType, relationName, occupation, ageYears and address; first row aliases singular party.
- Additional-row validation is in the wizard in addition to `validateMortgageWizardState`; reusable server metadata must include both.
- Error/preview field names may be snake_case while state is camelCase. These are mapping differences, not interchangeable paths.
- Witness entries synchronize the first two legacy slots and support additional names.

### Trust Deed

- Configuration contains fixed author1/author2 and signer slots, but renderer uses dynamic authors, trustees and witnessEntries.
- Author children: title, fullName, relationType, relationName and address. Do not display both legacy author slots and the same repeater children.
- Trustee signature UI supports up to five rows. Witnesses retain at least two rows.
- Standard accounting-period wording is the only configured compile variant. Readonly/static legal fields must remain locked; an alternate period is not a free client choice.
- `corpus.amountWords` ownership/edit behavior must follow actual controls and validation, not a generic amount-name heuristic.

### Will

- Strong reusable metadata: id/path/sourceFields, rowFields, explicit showWhen and minItems.
- Beneficiary children and guardian child paths are preserved in the manifest. Minor/guardian conditions apply per row.
- Minor status is explicitly supplied; the source says not to infer it from age.
- WitnessEntries is a custom repeater; fixed witness1/2 questions are aliases. Future discovery must include the actual witness controls without duplicates.
- Legal recitals and stamp-space controls require staff-policy classification, not blanket client eligibility.

### Lease Agreement

- Repeating lessors/lessees render original party-group questions for each row: salutation, fullName, relationType, relationName, age, address and mobile.
- `relationLine` is present in state but is not an independent configured question. Do not add it as a new client input.
- Payment rows: amount, method, date; additional clause rows: text; witness rows: name. Preserve their generated IDs and validation paths.
- Validation requires at least one installment and witness. Current interface describes no fixed business maximum, but server limits still need bounded payload/row policy.

### Special Power of Attorney

- Input schema is local `fields` in the wizard. Shared `SPECIAL_POWER_OF_ATTORNEY_FILL_FIELDS` are output occurrence definitions and include derived values.
- Principal/attorney entries: title, name, relationType, relationName, age, addressLine1, addressLine2. First row maps to flat aliases.
- WitnessEntries retains at least two witnesses and supports more.
- Derived execution date fragments and attorney reference outputs are not standalone user inputs.
- Template ID is derived from organization and template key in `specialPowerOfAttorneyTemplate.service.ts`; resolve the actual tenant record, not a hardcoded tpl_* identifier.

## 3. Dependency and ownership register

Existing source does not consistently encode publication ownership. The following are proposed policy classifications for Phase 1 review, not current application permissions.

| Class | Examples | Phase 1 rule |
|---|---|---|
| Candidate client facts | Names, contact/address, agreed factual property/payment inputs, eligible repeater children | Eligible only after adapter ownership/validation/dependency review. |
| Staff/legal decisions | Legal recitals, additional clauses, draftedBy, legal branch toggles, pronoun/legal interpretation fields | Default locked; review each actual control before any client exposure. |
| System/linkage | Task, tenant, client/matter/document IDs; row IDs; approval/release/signing status | Never client-selectable or value-authoritative. |
| Derived/cache | Date fragments, synchronized aliases, translated caches, source occurrence output labels | Derive through current adapter/compiler; do not duplicate inputs. |
| Layout/editor controls | Stamp-paper area, clause ordering/deletion, __content__, page setup, preview tools | Staff/system controlled; never accept arbitrary values in client answers. |
| Readonly approved wording | Standard Trust accounting period; other readonly/static config | Locked with clear reason. |
| Mixed derived/editable | Sale installment amountInWords | Respect actual override behavior; define explicit policy rather than treating every amount-words value as calculated. |

Conditions must preserve controlling fields, exact options and hidden/cleared-value behavior. Selecting a dependent question requires a permitted controller or a reviewed resolver. Repeaters need child-level constraints and stable row identity. Options can depend on role (for example donor/donee relation choices). Client-required settings and final document-required validation remain distinct.

## 4. Template/version compatibility matrix

| Path | Current behavior | Readiness / required treatment |
|---|---|---|
| Generic HTML | Generator offers versionHistory; server loads versionText/variablesSnapshot when a requested version exists. | Snapshot intake + mapping + content identity. Inspect historical version fallback: missing historical record currently leaves current content selected. New autofill must fail explicitly. |
| Built-in wizards | Several save calls use fixed `1.0` or a static content version; compilation is code-authored. | Pin compiler/mapping definition version too. DB version text alone cannot replay old compiler code. |
| Built-in tenant identity | Several ensure functions use fixed global template IDs plus organization filter; schema id is global. | Potential cross-tenant creation conflict requires review; not proved against deployed data. Use actual authorized record, not global-id assumptions. |
| SPA | Organization-derived UUID plus documentType/template key, source master hash and occurrences. | Preserve organization identity and distinguish input version from fill geometry. |
| Reviewed PDF | Current occurrences and assets drive PDF generation; generator supports values. | Verify historical asset/occurrence snapshots, not only variable text. Historical fidelity is not established by schema alone. |
| Manual DOCX | Current model/blocks and asset pipeline differ from code-authored wizard state. | Use supported reviewed fields; version its source model/assets; no blanket promise of generic repeater support. |
| Translation | Non-English document generation verifies translation snapshot template/version/language. | Applying client answers invalidates stale translated values; regenerate using existing approved translation pipeline. |
| Existing rich-text draft | Staff may have free edits and clause layout changes. | Preview conflicts; explicit regeneration/new version where permitted. No silent HTML replacement. |

Evidence: `documents.service.ts` historicalVersion lookup and generation branches; wizard generateDocument calls; `DocumentGenerator.tsx` version logic; Prisma TemplateVersion/TemplateVariableOccurrence/LegalDocument; SPA template service and shared definition.

## 5. Baseline capture and export scope

Synthetic English state fixtures are passed into the **existing compilers**, preserving their source CSS. No production/client data is used. Each agreement has state JSON, compiled HTML, full-page preview PNG and browser-print PDF. Browser networking is disabled during capture.

| Agreement | Browser baseline PDF pages | Word embedded page images |
|---|---:|---:|
| House Rental | 6 | 6 |
| Sale | 3 | 3 |
| Gift | 5 | 5 |
| Release | 3 | 3 |
| Mortgage | 4 | 4 |
| Trust | 8 | 8 |
| Will | 2 | 2 |
| Lease | 4 | 4 |
| SPA | 3 | 3 |

All 38 PDF pages were rendered to contact sheets and inspected at overview scale; PDFs contain synthetic markers. This establishes current sample artifacts, not a zero-defect alignment certification. Page counts are fixture/runtime-specific and are not fixed agreement requirements. Intentional stamp-paper blank areas and signature spacing must be preserved, not treated as defects merely because they are white.

### Word behavior discovered

Current staff download, client approval and client release Word paths call `wordFromPdf`. It embeds a rendered image per PDF page into a DOCX, preserving visual layout; **it is not an editable paragraph-level agreement export**. `wordFromHtml` also exists, but is not the current cited download route behavior.

The baseline script executes the actual `wordFromPdf` implementation in isolation. Import initialization is separated from application runtime: unused HTML sanitizer is blocked and AppError construction is locally substituted to avoid loading env/logger. The PDF conversion body and OOXML assembly are unchanged. Embedded image and drawing counts match all baseline PDF page counts. No Microsoft Word/LibreOffice rendering was performed, and no production export endpoint was called.

### Baseline limitations carried forward

1. These are compiler/browser snapshots, not manually populated authenticated wizard sessions or persisted production-service PDFs.
2. Fixture generation populates representative synthetic values and selects source options; it does not certify every legal validation branch or minimum-party requirement.
3. Multi-party, extreme-length, translated, fixed-PDF master and manual-DOCX combinations require the Phase 6 matrix; default fixtures do not prove them.
4. Browser fonts/pagination can differ from Render. Recheck the target container and actual export route before layout sign-off.
5. Existing layout quirks belong in the baseline; no compiler/export fixes are included in Phase 0.

## 6. Test inventory and execution scope

Reusable intake tests: `clientRequestHandoff`, `clientRequestValidation`, `clientRequestSchemas`, `clientRequestSubmission`; integration: `clientRequestsFeatureGate`, `clientRequestsDatabase`.

Agreement tests cover compiler/config/state/persistence/field metadata/localization/clause controls/autoscroll/stamp-paper for various agreements. Export tests: `wordExport.test.ts`, `wordDownloadAuthorization.test.ts`. E2E fixtures/specs must be selected by supported agreement and lifecycle during later implementation; no assumption is made that an existing test proves full client-intake autofill.

No application tests, database tests, login sessions or email sends were run. Evidence checks executed: nine config imports; all declared field snapshots and renderer sites captured; nine existing compilers executed on synthetic states; nine local browser PDFs/previews rendered; nine actual Word visual-copy conversions; PDF text/page and DOCX embedded-image/drawing consistency checks.

## 7. Findings to resolve by phase

| ID | Finding | Planned resolution |
|---|---|---|
| F01 | Config rows and real controls differ in multiple agreements. | Phase 1 adapters from actual inputs and custom-control register. |
| F02 | No consistent ownership/required-policy metadata; unsafe blanket publication. | Phase 1 default-deny classification/dependency policies. |
| F03 | Client page sends empty answers; initial required validation intentionally bypassed. | Phase 4 renderer + new version-aware submission validation; legacy path preserved. |
| F04 | Basic schema/12-field limits cannot handle complete nested intake. | Phase 1 structured contract; Phase 2 bounded server schema. |
| F05 | Corrections overwrite answers; request does not pin full compiler/mapping revision. | Phase 2 immutable versions/revisions. |
| F06 | Label-keyed partner projection can collide; requirements is lossy/legacy text. | Phase 2 structured detail and task submission relation; Phase 4 review. |
| F07 | Static generator actions may clear task; no full requirements hydration. | Phase 5 explicit task-bound prefill and navigation audit. |
| F08 | Historical version/assets/compiled wizard fidelity is not guaranteed by version string. | Phase 1 compatibility definition; Phase 2/5 fail-closed checks. |
| F09 | Typed state can include non-inputs (Gift gender, Lease relationLine). | Phase 1 exact source-to-control inventory; no invented questions. |
| F10 | Sale words input is editable despite auto-generation. | Phase 1 explicit override/ownership policy; retain actual behavior. |
| F11 | Current Word downloads are PDF-image visual copies. | Preserve current export contract; Phase 6 test actual route. Editable Word is separate scope. |
| F12 | Tenant-specific SPA IDs and global built-in IDs have different resolution semantics. | Phase 1 resolve authorized actual template; investigate fixed-ID collision risk before multi-tenant publishing. |

## 8. Phase 0 exit assessment

| Deliverable | Status |
|---|---|
| Nine-agreement source inventory | Captured: declared definitions + actual-control sites + explicit custom overrides. |
| Nested/repeating inputs and aliases | Registered; no final selectable-field total claimed. |
| Validation/defaults/options/conditions | Metadata and source captured. Wizard-only rules identified; complete normalized server policy is Phase 1 work. |
| Ownership register | Proposed classifications and unsafe/unclassified blockers recorded. Publication remains denied until policy is implemented. |
| Template/version and navigation trace | Captured with explicit compatibility/navigation risks. |
| Compiler layout/export reference fixtures | Nine synthetic English HTML/preview/PDF/Word sets captured. |
| Exact manually entered UI / persisted endpoint export baseline | Follow-up pending; current isolated snapshots are not a substitute. |
| Office-rendered DOCX / translated and extreme-input visual validation | Pending before layout sign-off; belongs in full Phase 6 matrix. |
| Runtime/database changes | None. |

The **code-level Phase 0 audit is complete**. Do not describe the full UI/export verification gate as complete. Phase 1 metadata/adapter work can proceed using this register while the exact UI/export baseline follow-ups remain explicitly tracked. No manual environment change or migration is required to begin Phase 1.

## 9. Reproduction

Run from repository root with existing dependencies:

```powershell
node docs/evidence/client-intake-phase0/capture-source-inventory.cjs
node docs/evidence/client-intake-phase0/write-field-register.cjs
node docs/evidence/client-intake-phase0/capture-layout-baselines.cjs
node docs/evidence/client-intake-phase0/capture-word-baselines.cjs
```

The source loader explicitly blocks application/server imports. The layout script currently names the discovered local Chromium path; another workstation must set its available executable path before capture. Sandbox restrictions may require approval for the local renderer; this is not an application permission change. Word capture resolves installed server dependencies without loading env or database clients. Regeneration overwrites evidence snapshots only, not application source or client data.
