# Partner agreement field builder — audit and implementation plan

**Date:** 22 October 2026. **Status: planning only; application implementation is not authorized by this document.**

Request: every genuine input in the selected agreement must be discoverable, and the partner must be able to choose appropriate client inputs, including previously staff-review-only inputs. System, security, layout, calculated and workflow controls must remain protected. Preserve existing submissions, mappings, validation, approvals and published configurations.

## 1. Executive findings

1. The field locks are intentional policy, not an icon/disabled-button bug. `scripts/client-intake/generate.cjs` has an exact-ID factual-input allowlist (`clientIds`); most remaining editable controls default to `owner: lawyer`, `publishable: false`. The builder, shared selection validator and server all enforce that policy.
2. The inventory has **443 nodes: 357 publishable and 86 locked**, across **390 original configuration questions** and **145 JSX control/component sites**. Nodes include containers and children; neither node nor JSX-site counts equal the number of visible inputs in one wizard state.
3. Every configured question can be reconciled to a discovered node or preserved mapping/source alias. No duplicate stable IDs or exact state paths were found within an agreement. This is not sufficient to call the inventory fully usable: the **Will beneficiary container is incorrectly `text`, despite having ten child fields**, and several fields depend on locked controllers.
4. **14 publishable fields cannot form a valid selection because their controlling field is locked**: two Rental, one Gift and eleven Release inputs. The UI can show Add, add a partial selection and only later show publishing errors. These are practical accessibility defects in selection policy.
5. The mortgage stamp-paper input is classified as a lawyer field because internal detection checks the source ID and `q.path`, while this configuration uses a snake_case ID and a camelCase `statePath`. It must remain locked as layout, not be unlocked with legal inputs.
6. Most remaining locks are genuine contractual preferences, factual narratives or governance inputs. Proposed review disposition: **70 currently locked nodes become candidates for explicit partner-authorized collection**, subject to exact field review; **16 stay non-selectable**. The 70 count includes the Lease clause container and its child, not 70 distinct leaf inputs. This is a proposed classification, not an applied change or a legal determination.
7. Changing shared policy changes the generated source fingerprints for **all nine adapters**. `assertCurrent()` currently rejects historical definitions on a hash mismatch, including client intake access/new draft/submit and task prefill. **Compatibility is a release gate, not cleanup after unlocking.**
8. The builder already has useful search, sections, mobile panels, hierarchy-aware reordering, dependency inclusion/removal, preview, draft revisions and immutable publication. Keep those mechanisms; redesign its information architecture and alignment rather than replacing the workflow.

## 2. Evidence, method and limits

Artifacts created for this audit:

- [Full per-field inventory](evidence/partner-field-builder-audit/FIELD_INVENTORY.md): all 443 stable IDs, labels, controls, paths and current lock reasons.
- [Structured inventory and renderer evidence](evidence/partner-field-builder-audit/inventory.json): config coverage, duplicate checks, malformed containers and current JSX locations/bindings.
- [Reproducible documentation-only capture](evidence/partner-field-builder-audit/audit.cjs): reads local config, descriptors and renderer AST; writes only these evidence documents. No app, `.env`, network or database initialization.

Inspected the current nine wizard files, their actual generic render branches, custom party/payment/witness/furnishing controls, nested row bindings and conditional rendering—not configuration alone. Compared them with generated descriptors, existing custom-control evidence, shared validation/projection/mapping, server routes/services, current builder and its catalog wrapper. Current wizard hashes match `reviewed-renderers.json` for all nine.

**Limit:** this is a source-level audit, not an interactive execution of every possible branch. A config match proves representation, not semantic correctness or working client rendering. No database contents, actual template-variable rows, saved definitions or customer submissions were inspected. Studio findings below describe the code path, not live records. No browser screenshots, automated app tests, migrations or application modifications were performed in this planning task. Historical fixture passes do not override the Will defect demonstrated by the current descriptor.

## 3. Current inventory by agreement

| Agreement | Original questions | Root nodes | All nodes | Publishable | Locked | JSX sites |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| House rental | 83 | 83 | 95 | 76 | 19 | 20 |
| Agreement of Sale | 49 | 38 | 60 | 42 | 18 | 22 |
| Gift Deed | 46 | 37 | 51 | 46 | 5 | 16 |
| Release Deed | 59 | 55 | 70 | 45 | 25 | 28 |
| Mortgage Deed | 38 | 25 | 40 | 38 | 2 | 16 |
| Trust Deed | 29 | 15 | 22 | 15 | 7 | 15 |
| Will | 21 | 20 | 31 | 26 | 5 | 11 |
| Lease Agreement | 33 | 21 | 40 | 36 | 4 | 9 |
| Special Power of Attorney | 32 | 19 | 34 | 33 | 1 | 8 |
| **Total** | **390** | **313** | **443** | **357** | **86** | **145** |

Counts include legacy hidden/config-only entries and non-input metadata nodes; do not market all 443 as genuine client-answerable questions. A source JSX renderer can render many configured fields or dynamic rows. Repeated labels such as Full name under Donor and Donee are legitimate distinct paths, not duplicates.

### 3.1 House rental

Evidence: `HouseRentalWizard.tsx` `UtilityGrid`, `RepeaterField`, `QuestionRenderer` and the actual section loop; `houseRentalConfig.ts`; `houseWizardTypes.ts`.

- Landlords/tenants are **scalar name arrays**, not object-person repeaters. Additional clauses are also scalar text rows. Do not invent age/address children for these collections.
- Twelve actual `FURNISHING_ITEMS` quantity keys are represented under `furnishingDetails`; utility responsibility rows and `listUtilOther` are represented. Keep their exact values and conditions.
- Two otherwise eligible fields are stranded: `tenantNoticeAddress` needs locked `tenantAddressNotices`; `longformDate` needs locked `signingDateType`.
- Sixteen review candidates: `pets`, `smoking`, `subletting`, `terminationNotice`, `noticeNumber`, `noticePeriodUnit`, `noticeToEnter`, `terminationNoticeTime`, `terminationNoticeTimeUnit`, `landlordImprovements`, `listLandlordImprovements`, `tenantAddressNotices`, `inspectionReport`, `additionalClauses`, `additionalClausesList`, `signingDateType`.
- Keep `governingLawLabel` read-only/derived, `stampPaperSpace` layout-only, and `requiresEsign` workflow-only.
- No additional missing live business control established after reconciling generic controls, utility grid and furnishing inputs. Client/matter, language/template-version selectors and preview clause manipulation are staff context/editor controls, not omissions from client intake.

### 3.2 Agreement of Sale

Evidence: `AgreementPartyRepeater`, `PaymentInstallmentRepeater`, `Field`, group overrides and witness inputs in `AgreementOfSaleWizard.tsx`; `agreementOfSaleConfig.ts`.

- Vendors and purchasers each have seven true fields: salutation, name, relation prefix, relative name, numeric age, **editable pronoun**, address. Singular first-row aliases are deliberately represented once.
- Payments have six fields: mode, amount, editable words, instrument reference, date and bank. Instrument/bank are shown for non-cash; date has cash and non-cash render branches and is not simply non-cash-only. Witnesses have optional name/address rows and legacy aliases.
- `propertyOwnershipNarrative` has `showIf: () => false`; it is discoverable source metadata but **not a current live wizard input**. Keep it visible as “Not used by this wizard version,” unavailable for publication. Do not unlock solely because a field name sounds factual.
- Fifteen review candidates: `includePropertyOwnershipNarrative`; include/text pairs for `TitleAcquisition`, `PriorAgreement`, `ExtendedAgreement`, `FamilyAgreement`, `Succession`, `FreshAgreement`, `AdditionalPayment` narratives. Preserve the hidden property-ownership text exception. The first include toggle should explicitly explain that its legacy text child is not independently editable, rather than offering a dead child input.
- Keep `stampPaperSpace` and `requiresEsign` internal.
- **Required-policy mismatch:** the generated payment adapter creates `amountInWords` with `required: true`, whereas the custom renderer labels it optional and `hasInvalidPayment()` does not require it. `replace()` also defaults payment collection minimum to one although the config question is not required and the wizard's payment validation skips empty rows. Before changing anything, capture the actual selected-row/empty-row and per-method validation contract. Correct only new intake descriptors to match the source; do not edit the wizard validator or silently relax old snapshots. Monetary validation remains the lawyer wizard's final authority.
- Bilingual editor state such as `amountInWordsByLanguage` is a source translation/editor concern, not another client field to invent. Keep current aliases/derived-word behavior; do not promise full bilingual prefill from a new arbitrary translation input.

### 3.3 Gift Deed

Evidence: actual `GiftPartyRepeater`, `GiftField`, `GiftWitnessRepeater` and group replacement in `GiftDeedWizard.tsx`; `giftDeedConfig.ts`.

- Donors/donees each have six fields. Donee relation fields are optional in the actual renderer; donor equivalents are required. Preserve the distinction.
- `gender` exists in state but is not a separate rendered control: **do not add it**. Witness name/address rows are optional and dynamic.
- `relationshipToDonor` is currently publishable but depends on locked `includeRelationshipRecital`.
- Three review candidates: `includeRelationshipRecital`, `includePropertyNatureRecital`, `propertyNatureRecital`.
- Keep `draftedBy` staff provenance, not client identity input; keep `stampPaperSpace` internal.

### 3.4 Release Deed

Evidence: `ReleaseeRepeater`, `ReleasorRepeater`, `WitnessRepeater`, boolean `Field` switches and `showIf` branches in `ReleaseDeedWizard.tsx`; `releaseDeedConfig.ts`.

- Releasors have eight true row fields, releasees six, witness rows names only. No invented witness address. Retain optional secondary relation and relationship-to-releasee distinctions and existing first-releasee aliases.
- Nine acquisition-chain fields depend on locked `hasPriorOwnershipChain`: acquisition type/date, executing authority, document/book/volume/page references, registration date, subregistrar. Two deceased-owner fields depend on locked `hasOriginalOwnerDeceased`.
- Twenty-three review candidates: `hasPriorOwnershipChain`, `hasOriginalOwnerDeceased`, `modeOfDeath`, `khataMutationBasis`, `familyRelationshipNote`, `hasLitigation`, `priorInstrumentChallenged`, `trialCourtName`, `suitNumber`, `suitDismissalDate`, `appealNumber`, `appellateCourtName`, `mediationReferred`, `hasPropertyExchange`, `exchangePropertyDescription`, `lifeInterestGrantee`, `lifeInterestDuration`, `remainderBeneficiaries`, `hasMonetaryConsideration`, `monetaryAmount`, `monthlyMaintenance`, `maintenanceBeneficiary`, `maintenanceDuration`.
- These include actual factual declarations and legally consequential choices. Treat them as client-provided proposals under partner authorization, not verified findings of title, death, litigation or legal entitlement.
- Keep `includeStampPaper` and `requiresEsign` internal.

### 3.5 Mortgage Deed

Evidence: `MortgageField`, `MortgagePartyRepeater`, `MortgageWitnessRepeater`, state conversion and actual witness section in `MortgageDeedWizard.tsx`; `mortgageDeedConfig.ts`; `mortgageDeedWizardState.ts`.

- Seven fields per mortgagor/mortgagee, name-only witnesses (minimum two), one date input mapped to execution day/month/year. Keep camelCase state paths distinct from snake_case field/error IDs.
- `property.acquisition_mode` is a genuine text input and a partner-review candidate, with mapping `property.acquisitionMode` retained.
- `witnesses.stamp_paper_space` maps to `witnesses.stampPaperSpace`: **misclassified lawyer rather than system**. Fix classification in the reviewed policy, keep locked. Regex matching only `sourceId` and `q.path` is insufficient.
- Do not split the execution date into three client controls or replace the `mortgageDate` transform. Do not add compiler-only amount/pronoun outputs as inputs.

### 3.6 Trust Deed

Evidence: `TrustAuthorsRepeater`, `TrustNamesRepeater`, `QuestionControl` and section overrides in `TrustDeedWizard.tsx`; `trustDeedConfig.ts`.

- Authors have five actual identity/address fields; trustee signature entries and witness entries contain names. Trustee rows cap at five; witness minimum is two. Preserve author1/author2 and one-based signer-slot aliases internally.
- Five review candidates: `governance.minTrustees`, `governance.maxTrustees`, `governance.meetingIntervalMonths`, `governance.noticeDays`, `governance.quorumNumber`.
- These are actual numeric controls, not security permissions. Client collection can be authorized while staff still verifies the governance decisions and existing cross-field constraints.
- `accountingPeriod.useStandardPeriod` is deliberately readonly/static approved wording in the actual renderer. Keep protected; do not create an editable legal variant. Keep stamp layout protected.

### 3.7 Will

Evidence: `renderField`, `renderRowField`, `renderRepeater`, `renderWitnessRepeater`, conditional checks and identity pairing in `WillWizard.tsx`; `WILL_BENEFICIARY_REPEATER` in `willConfig.ts`; `willWizardTypes.ts`.

- Ten true beneficiary row fields, including explicit `isMinor` and six guardian fields. Guardians are conditional **per row**, not once for the whole form; minor status is not inferred from age. Witnesses are name-only; retain first-two aliases.
- **Malformed adapter:** config uses `kind: 'repeater'` but `control(q)` only looks at `controlType/control/type`, defaulting to text. Generator creates children yet does not change `beneficiary.control` to repeater. `publicIntakeFields` exposes `type: text`; `IntakeFormFields` scalar branch ignores children; prefill visits a string leaf instead of structured beneficiary rows. This is a proven representation defect, not missing row labels.
- Existing `tests/fixtures/client-intake-ui/will.json` also has a synthetic string for `will:beneficiaries`. Therefore generic all-agreement UI tests can pass without testing actual minor/guardian/repeater behavior. Add descriptor-generated contract tests, not another manual fixture override.
- Four review candidates: `child-background`, `guardian-appointment`, `property-acquisition`, `child-enjoyment` (map to existing `recitals.*`). `guardian-appointment` depends on whether **some** beneficiary is minor; preserve the root collection predicate in addition to row guardians.
- Keep stamp layout protected. `testator.pronounProfile` is derived internal state; not a missing client input.
- Correcting only the **new version's descriptor** should use the existing client repeater and prefill code unchanged. **Do not convert saved historical string answers into beneficiary objects.** See the compatibility/release exception below; old malformed forms cannot be truthfully claimed to gain a working repeater without a new version.

### 3.8 Lease Agreement

Evidence: `renderPartyRepeater` and its group-question binding, payment/additional-clause/witness branches in `LeaseAgreementWizard.tsx`; `leaseAgreementConfig.ts`.

- Seven actual inputs per lessor/lessee: salutation, full name, relation type/name, age, address, mobile. `relationLine` is state/derived presentation, not a separately rendered question.
- Payments have amount/method/date; witnesses name only; extra clauses are object rows with text. Preserve array row identities internally.
- Three review candidate nodes: `utilities.useStandardUtilitiesClause`, `utilities.additionalClauses`, `utilities.additionalClauses.*.text`.
- Keep `execution.stampPaperSpace` internal. Partner authorization of a genuine predefined clause choice/text input is different from publishing arbitrary compiler instructions or clause-layout editor state.

### 3.9 Special Power of Attorney

Evidence: embedded `fields` literal, active-field loop, principal/attorney row rendering, pairing and explicit witnesses in `SpecialPowerOfAttorneyWizard.tsx`; shared SPA types/compiler interface.

- Seven true fields per principal/attorney; flat first-row aliases preserved. Age is numeric intake with the current numeric-string mapping into state, bounded 1–120 by the existing adapter. Witness names keep two-row minimum and 70-character limit.
- All supported business inputs are already selectable; stamp layout remains protected. No field-unlock expansion needed here.
- Do not add client/matter selectors, assignment IDs or editor language/preview controls to inventory as client-input fields.

## 4. Root causes and policy defects

### 4.1 Eligibility is conflated with ownership

Current `FieldOwner` identifies client/lawyer/partner/calculated/system, but both `PartnerIntakeBuilder.add()` and `validateSelection()` require `owner === 'client'` **and** `publishable`. A partner has no server-recognized way to authorize collection of a lawyer-reviewed declaration. `assertDiscovery()` also rejects a publishable field owned by anyone other than client. Changing one frontend condition is insufficient.

### 4.2 Generic restrictions hide different reasons

“Staff review is required” conflates genuine editable facts, legal drafting choices, staff attribution, layout and unsupported/hidden controls. Some publishable children require a restricted ancestor/controller; the builder attempts to add them before explaining the failure. Display collection policy and review policy separately from immutable ownership/mapping.

### 4.3 Config presence is not actual-control fidelity

Generic extraction misses `kind` for the Will container. Custom `replace()` specs can hard-code stronger required flags/minimums than the true custom renderer. Conversely a hidden config alias may still be a live input inside a custom repeater (Sale pronoun), so blanket exclusion of hidden config entries is also wrong. The trace is **config + renderer + validator + exact canonical mapping**, never label matching alone.

### 4.4 Studio is intentionally fail-closed

`discoverStudio()` accepts server-owned `clientEligible`, but `client-intake.service.ts` passes variable records without that flag; live extracted variables are consequently visible/unclassified/locked. Do not blindly unlock all Studio variables. The nine supported built-ins should be fixed first. Studio may expose only a server-reviewed typed scalar with an explicit safe key and no internal collision. Freeform/nested or extracted placeholders without a reviewed adapter remain visible with a precise reason. This task does not require a new general template schema editor or database migration.

### 4.5 Version/source compatibility is strict

The generator fingerprints the entire shared source graph and policy into every adapter. Updating generation/types can change all nine hashes. The server also binds actual template content and variable records into `sourceHash`. Current `assertCurrent()` compares equality, not compatibility. A broad “ignore hash” patch would silently weaken document integrity. A rollout must explicitly recognize reviewed old contracts while keeping actual template changes fail-closed.

## 5. Proposed partner-controlled collection policy

### 5.1 Categories

| Collection category | Partner action | Server safeguard |
| --- | --- | --- |
| Standard genuine input | + Add | Current stable ID/type/validation/condition/mapping; existing required policy |
| Genuine input requiring legal review | + Add; first use opens a concise authorization review | Exact reviewed server policy entry and persisted authorization for this selection; no arbitrary path/owner/eligibility supplied by browser |
| Calculated/static approved value | Discoverable in Internal/system filter, no Add | No selectable or writable mapping; explain controlling input where applicable |
| Staff attribution/security/workflow/layout | Discoverable with reason, no Add | Always forbidden regardless of partner confirmation |
| Hidden/non-rendered or unsupported | Discoverable with exact reason, no Add | Requires a supported source adapter, not a client-side override |

**Review candidates do not become unrestricted legal editing.** They collect what the client states or proposes. Existing assigned lawyer/partner verification, wizard validation, document versioning and partner release remain mandatory. Do not add an invented automated legal approval or alter downstream approval/signing states.

### 5.2 Minimum metadata design (JSON only, no migration)

- Add optional server-owned `collectionPolicy` metadata to `IntakeField`, e.g. `{ mode: 'standard' | 'partner_authorized' | 'forbidden', reviewReason?: string, policyVersion: string }`. Existing fields without metadata follow the **exact current policy**, not a newly permissive default.
- Preserve `owner` as the legal/source ownership concept. A reviewed lawyer-owned field may be collectable only under `partner_authorized`; never reinterpret `system`, `calculated`, `readonly` or arbitrary `unclassified` as collectable.
- Retain `publishable` as server-owned capability metadata, with a centralized helper resolving it together with policy/owner/control. Update `assertDiscovery` to accept only explicitly reviewed combinations. No blanket `owner !== system` rule.
- Extend `FieldSelection` with optional `reviewAuthorized: true` for review-required fields; persist it in existing configuration/definition **JSON**. Existing selections remain valid without it for legacy standard fields. New review-required selections need it; all source-classification data is re-resolved server-side. `createdById`/definition timestamps already identify publisher; avoid duplicating sensitive audit data or creating a new audit table.
- Centralize capability checks in a shared policy helper used by builder, `validateSelection` and server validation/projection. Maintain the current namespace/path hardening and selection scope checks. The JSON API accepts IDs/required/acknowledgment only, never paths/types/policy overrides.
- Client field projection must strip policy/source/mapping/authorization metadata. No client UI design/navigation changes, no field-key changes and no new privileges. Existing generic controls render only the published fields as before.

### 5.3 Authorization interaction

When adding a review-required field, show its understandable name, the precise review reason and any required parents/controllers/children that will also be included. The partner explicitly confirms the proposed collection set. Cancel adds nothing. Each review-required entry, including automatically included dependencies, must be acknowledged; do not silently authorize it merely because a standard child was added.

Selected rows carry a text badge “Client-provided · Staff verification required.” Preview and publication summary show all such fields. Reordering or changing requiredness does not need another warning unless the covered field set or source/policy changes. Source changes invalidate the **new configuration's** authorization and prompt review, not rewrite historical publication acknowledgments.

Use the current partner publication acknowledgment as the final release confirmation, with a count and disclosure of reviewed fields. It does not make the client a legal approver or signer. Existing PartnerIntakeReview and task prefill confirmation remain unchanged; do not redesign those screens in this task.

## 6. Dependencies, nested groups and requiredness

1. Compute a deterministic closure of selected field + ancestors + condition dependencies + document-required children. Keep exact IDs and distinguish container count from answerable leaf count.
2. Validate the whole proposed closure before mutating state. If any dependency is forbidden/unsupported, explain the blocker, including the affected child. Do not create a half-valid “added” state as a success.
3. Standard dependencies may auto-include with a summary. Review-required dependencies go through the same explicit authorization. Do not substitute default answers for a missing controller.
4. Search includes full group breadcrumb and labels, not labels alone. Matching a child retains a contextual parent row; don't flatten the same label into an ambiguous list.
5. Reorder only within the original parent/sibling domain. Preserve stable parent/child mappings, aliases and row collection shapes. Moving a top-level group must preserve its descendants' effective projection order.
6. Removing a controller/container shows exactly which **selected** fields will also be removed. Existing code counts the transitive set, including fields not selected; correct the count in the builder presentation. Keep deterministic dependency removal.
7. Required checkboxes reflect source-required versus source-optional/configurable rules. No partner override can relax a required active child or require an inactive branch globally. “Required when shown” distinguishes conditional rules.
8. Do not create mandatory unanswered fields in a valid branch by forcing the hidden guardian fields for adult beneficiaries. Preserve root `some` and row-scoped minor conditions.
9. No arbitrary recursion or dynamic executable predicates: keep existing depth/size limits, safe path parsing, enum values and answer envelopes. Unsupported dependencies are blockers, never evaluated browser code from the database.

## 7. Builder UX/layout audit and proposed design

### Current issues grounded in code

- Both field panels are forced into equal `lg:grid-cols-2`; each list caps height at `min(45dvh,26rem)` inside the existing catalog/page scroll. This creates short nested scroll areas, repeated section headers and a crowded selected editor.
- Available fields are flattened; a child displays group/control text but not its precise parent path. Selected lists instead recursively indent cards, producing inconsistent relationships and shrinking available text width.
- Every selected card repeats Remove, Required and Up/Down controls in two flex rows. Long labels, conditional text and rule explanations shift action placement unpredictably. Repeated names have ambiguous accessible action labels.
- Locked/added buttons are disabled icon-only controls. Disabled controls cannot receive normal focus, and the same lock presentation does not explain why a genuine input cannot be delegated.
- `preview` is not reset on template change, nor are search/mobile-panel state. The keyed wrapper usually remounts on template ID, but robust internal reset behavior and explicit scroll/focus remain needed if reuse changes. Avoid claiming a live cross-template state leak without reproduction.
- Preview expands below both lists with repeated entries and can move publish actions far from selected context. Sticky footer can overlap final content unless its height is accounted for.
- Required, conditional and staff-review states are primarily secondary metadata, not a coherent policy explanation. Issue lists may show machine field IDs in dependency messages.
- `save` and `publish` have good pending/revision protection but footer buttons don't consistently mirror `listingBusy`; `persist()` guards it silently. Display the blocked reason and disabled state consistently. Existing source reload protection and dirty callback must be retained.
- The parent `PartnerClientCatalogManager` already separates Listing details and Client intake fields. Do not expand scope into redesigning the inbox or listing metadata form.

### Proposed scoped structure

**Header:** selected agreement, source version, published version, saved/unsaved state. Show `selected inputs`, `review-required`, `blocked` counts with definitions; no technical total masquerading as client questions.

**Toolbar:** field search; section selector; filter chips All / Standard / Needs authorization / Selected / Internal & unavailable. Internal fields remain discoverable; default list contains genuine inputs so the partner isn't forced to scroll through system records. Filter counts and no-match recovery are accessible text.

**Desktop workspace:** a local section rail plus available-list and selected-editor columns when width permits; otherwise a section selector with two balanced panels. Use container-aware sizing, `minmax(0,...)`, selected minimum width ~340px, gap 20–24px. Usable list height grows to remaining viewport with a sensible minimum; avoid simultaneously scrolling page, dialog and three lists. Keep selected scroll independent only where genuinely helpful. Do not freeze the whole partner shell or resize other pages.

**Available row:** content column (label, breadcrumb, compact type/condition/review badges) and a stable 44px action column. Selecting a repeater opens its child inventory; preserve section/group hierarchy. “Why unavailable?” is a focusable explanation, while Add is disabled for forbidden fields. Every action includes the ancestor context in its accessible name.

**Selected editor:** group headers with counts; child rows use a bounded indentation and readable breadcrumbs instead of nesting whole bordered cards. A stable action cluster aligns Required, Move up/down, Remove. Long labels wrap without moving controls into another field. Expanded details show constraints, conditional dependencies, review requirement and read-only mapping information (no manual mapping editor). Empty, stale, unsupported and validation issue states have explicit recovery actions.

**Tablet/mobile:** at ~900–1100px depending on container, switch to Available / Selected navigation with retained search/selection and clear counts. At 360px use one content column, full-width toolbar, 44px controls and a wrapped action cluster. Keep true field hierarchy in both views, and move focus to the selected row after add if the view changes.

**Preview:** scoped accessible drawer/dialog using the existing `publicIntakeFields` + `IntakeFormFields` projection; no new client renderer. Trap focus, Escape closes, restore trigger focus, label preview and keep sample answers isolated. At small widths use a full-height panel; fixed actions must not obscure content. Conditional/repeater preview behavior remains identical to the existing engine.

**Publication footer:** stable Save draft / Preview / Save & Publish region with revision, validation count and persistent error/notice area. Focus errors/first actionable issue, clear duplicate busy labels, indicate “Current client form stays live until publication.” Keep `listingPublished`, `listingBusy`, pending guard, dirty callbacks and 409 conflict reload semantics.

**Accessibility/design:** use the partner's existing neutral/slate visual system, not client green/editorial styles. Scope CSS under a new builder root only. Minimum text contrast 4.5:1, meaningful boundaries/focus 3:1, no status by color alone, keyboard add/remove/reorder, polite announcements with accurate counts, reduced motion; no dependency, custom cursor or drag-only reordering.

## 8. Backward compatibility — mandatory release gate

### 8.1 Preserve immutable records

Never update/delete existing `ClientIntakeDefinition.discovery/selection`, `ClientIntakeDraft.answers`, client request answer snapshots or submission-history rows. Publishing creates a new immutable definition; new clients get the newly published version. Existing drafts stay attached to their original definition. Existing fields keep their stable IDs, enum values, transforms, aliases and mapping paths.

### 8.2 Policy-only expansion must not break old published forms

Before changing policy/types/generator hashes, retain the reviewed old adapter artifact and source hash. Implement a **narrow reviewed compatibility resolver** in the intake service, not `if hash differs, accept`:

1. Exact current hash retains the present fast path.
2. For an explicitly supported legacy adapter, reconstruct its former server hash using the archived trusted adapter hash plus **current actual template text and sorted variable records**, using the same canonical envelope as the current service. It must equal the stored definition's hash. This detects real template/variable drift even though shared policy changed.
3. Verify organization/template/version and compare selected-field mapping/type/options/condition/constraints/aliases against a reviewed compatibility rule. Policy expansion may be compatible; a control-shape or unsafe-target change is not automatically compatible.
4. Keep validating old answers using their immutable original schema and preserve existing prefill proposal construction from that schema. Do not rewrite submission/source receipts, switch a draft to the current definition or silently apply new required fields.
5. Unrecognized versions/template changes still fail closed with the existing reload/republish response. No client-supplied “legacy” flag.

The specific archived-artifact storage format is source-controlled JSON/module within the intake adapter area, not another mutable database table. Avoid changing client routes or the actual prefill mapping algorithm. Compatibility must cover every existing `assertCurrent()` call site, including task preview/assignment/prefill—not just the GET form endpoint.

### 8.3 Will malformed historical answers are an explicit exception

A policy-only compatibility exception cannot turn an old text `beneficiaries` answer into a meaningful structured collection. New definitions need the correct repeater shape. Existing text data stays visible and preserved under the old definition; no invented beneficiary conversion, replacement or automatic migration. Before rollout, run a **read-only** check for actual published Will definitions/drafts/submissions using the malformed shape, and document how staff completes those cases through their existing manual wizard flow.

If preserving their existing *working* prefill behavior requires changing the prefill algorithm or transforming saved answers, **stop and obtain separately scoped approval**; that is prohibited by the present request. This plan cannot promise automatic recovery of malformed historical Will data within a field-builder-only change. No new schema or destructive migration is justified.

### 8.4 Legacy newly forbidden controls

Mortgage layout is already locked in current generated data, so no current valid configuration can select it through normal validation. Still inspect existing definitions read-only before enforcing assumptions. If an older published schema contains unsafe controls, preserve historical answers/read-only audit and stop new publication of those fields. Do not silently grant continued unsafe writes or delete the stored data to achieve a green rollout.

## 9. Exact modules and scope of potential changes

| File/module | Planned change | Scope boundary |
| --- | --- | --- |
| `scripts/client-intake/generate.cjs` | Replace accidental allowlist defaults with explicit reviewed collection policy; correct stamp classification, Will `kind`, source-backed required/container metadata | No wizard clauses/compiler edits |
| New `scripts/client-intake/field-policy.*` (JSON/CJS) | Exact agreement/path review register and immutable policy version | Never editable from client request payload |
| `shared/clientIntake/builtin.generated.json` | Regenerate reviewed descriptors only after compatibility baseline saved | No hand edits to generated JSON |
| `shared/clientIntake/types.ts` | Optional policy/selection acknowledgment metadata | Existing JSON shapes/default semantics preserved |
| New `shared/clientIntake/collectionPolicy.ts` | Central capability resolution for current/legacy policy | No role/auth replacement |
| `shared/clientIntake/selection.ts` | Use policy helper, validate acknowledgments and structural invariant for new containers | Keep scope, duplicates, requiredness and dependencies |
| `shared/clientIntake/index.ts` | Export the shared helper | No unrelated utilities |
| `server/src/schemas/client-intake.schemas.ts` | Allow validated per-selection acknowledgment, still strict body | No client-asserted policy/mapping/owner |
| `server/src/services/client-intake.service.ts` | Re-resolve policy on draft/publication, persist JSON acknowledgment, narrowly handle reviewed legacy compatibility | Retain transactions, authorization and immutable records |
| New intake legacy compatibility/artifact module | Trusted former adapter hash/envelope and explicit compatibility checks | No general hash bypass or answer migration |
| `shared/clientIntake/submission.ts` | Only if needed to strip newly added metadata / dispatch reviewed contracts | Existing answers/projection/condition semantics unchanged; prefer existing projection |
| `shared/clientIntake/studio.ts` | Clarify precise locked reason / reviewed scalar policy only if necessary | No broad Studio unlocking or general schema editor |
| `src/components/client-intake/PartnerIntakeBuilder.tsx` | Hierarchical inventory, atomic Add closure, review authorization, selected management, preview, footer and errors | Core draft/revision/publication flow retained |
| New builder-local components/helpers/CSS in `src/components/client-intake/` | Section/search toolbar, field row, selected group, policy explanation, scoped preview dialog | No edits to client-wide CSS/nav or partner-wide shell |
| `src/pages/PartnerClientCatalogManager.tsx` | Only host integration if necessary for builder sizing/props | Listing/inbox behavior/design untouched |
| Existing discovery/authorization/prefill unit suites | Policy, completeness, legacy and mapping non-regression cases | No compiler rewrites |
| New builder policy/component/browser tests | Actual discovery-derived fixtures, all nine agreements, layout and keyboard | Do not use manually corrected Will fixtures as source proof |

**Read-only references:** all nine wizard/config/type files, original validators, `shared/clientIntake/{mapping,prefill,conditions}.ts`, `IntakeFormFields.tsx`, `PartnerIntakeReview.tsx`, routes, Prisma models, compiler inputs and existing phase-0/6 evidence. Editing them is not presumed necessary. Any required alteration to actual autofill behavior, legal wording/compiler or client design is an explicit scope exception and must be reported first.

**Database:** existing configuration/definition JSON and publisher identity/timestamps are sufficient. No schema migration planned. If implementation discovers an unavoidable database change, explain it separately before proceeding; do not bundle it into the builder redesign.

## 10. Phased implementation proposal

### Phase 0 — Freeze baseline, audit and compatibility evidence

Deliver the inventory and this plan; inspect actual published/draft contract versions read-only only when implementation is authorized and the intended environment is confirmed. Preserve archived old descriptors/hash envelope. Add a true-input coverage ledger with source line/path/validator/dependency/policy disposition for each semantic control. Establish source-derived fixtures for dynamic rows.

**Acceptance:** all nine source/config/custom-renderer paths accounted for; 14 dependency locks and Will mismatch reproducible; no claims of runtime coverage from JSX counts; historical compatibility risks classified. No application data modified.

### Phase 1 — Policy and compatibility foundation (no broad unlock yet)

Introduce centralized fail-closed collection policy with legacy default behavior. Add optional field acknowledgment to strict schema and JSON persistence. Implement/test reviewed old-hash compatibility using actual template hash binding. Preserve all existing authorization and immutable versioning.

**Acceptance:** existing snapshots pass unchanged; foreign IDs/scopes, stale versions, unsupported controls and forged acknowledgments are rejected. Existing forms/drafts/assignment/prefill remain usable for truly compatible policy-only updates; actual template content/variable changes remain blocked. No migration.

### Phase 2 — Review exact input dispositions and correct new descriptors

Review the 70 candidates individually against source controls/validators; enable partner-authorized collection only for reviewed paths. Correct mortgage layout classification and new Will container shape without changing mappings. Resolve actual Sale minimum/required mismatch through source-backed new metadata. Keep 16 non-input/internal cases protected and explain them. Generate all nine definitions and inspect diff.

**Acceptance:** no unsupported/phantom fields; no duplicate/renamed IDs; 14 stranded fields can be selected with acknowledged controller closure; Will new schema is an object repeater with conditional guardians; no saved answer changes. Any legacy Will handling requiring prohibited autofill changes blocks that portion pending separate approval.

### Phase 3 — Builder interaction/policy UX

Implement searchable hierarchy and policy filters, atomic Add/dependency preview, explicit review authorization, clear required/conditional labels, contextual action names and selected-only removal counts. Preserve draft persistence, required rules, sibling reordering and conflict recovery.

**Acceptance:** every genuine eligible field has an Add path; system fields never do; no partial successful Add when a dependency is forbidden; repeated party names stay unambiguous; acknowledged fields persist across draft reload and are revalidated server-side.

### Phase 4 — Builder layout and preview

Implement local responsive workspace, aligned row action slots, bounded nested indentation, section navigation, mobile Available/Selected panels, accessible isolated preview and footer. Reuse partner design tokens. No other screen redesign.

**Acceptance:** 360/390/768/1024/1440px no horizontal overflow, meaningful panel widths and no obscured final row/footer; 1/10/100 selected inputs, long labels and deep groups remain usable; keyboard add/remove/reorder/dialog works, focus restored, reduced motion respected, both themes meet measured contrast.

### Phase 5 — End-to-end regression and controlled release

Use mocked frontend + isolated backend test database/integration environment. Run discovery, selection, authorization, snapshot compatibility and unchanged mapping tests for all nine; preview selected dynamic forms, draft/publish/reload and staff request flow without changing those screens. Use existing layout baselines to compare equal wizard state before/after intake policy changes.

**Acceptance:** compiler inputs and generated output for identical state are unchanged; unknown/unpublished/system fields cannot enter answers; old forms/answers unchanged; failed publish leaves prior live form intact; precise changelog and rollback documented. Release only after compatibility matrix passes. No production write/deploy is included in the planning request.

## 11. Detailed verification matrix for implementation

- **Inventory:** config-to-runtime adapters and custom-control path coverage across all nine; zero duplicate IDs and unintended path collisions; no speculative type-only fields; inspect checkbox/switch/button controls as well as input/select/textarea sites.
- **Policy:** each of 70 proposed nodes explicitly reviewed; each of 16 protected nodes remains unavailable; every policy flag server-owned. Direct HTTP attempts to override owner/type/path/security fail.
- **Review authorization:** normal Add unchanged; review Add cancel adds nothing; confirm covers each restricted dependency; forged/missing acknowledgment rejected; revocation removes approval; unrelated fields not silently authorized.
- **Dependency closure:** nested parent, root controller, row controller and `some` minor predicate; cycles/unsupported dependencies rejected; removal affects selected dependents only; repeated children preserve identity/order.
- **Required:** cannot relax source-required active input, optional configurable flag correct; no forced required inactive guardian; source min/max retained; Sale payment optional words/minimum tested against real wizard contract.
- **Mappings:** exact stable IDs, canonical paths, first-row/row aliases, numeric strings, mortgage date and deterministic amount words unchanged; same submitted facts produce same prefill proposal and compiler input. Label changes never alter destinations.
- **Versions:** open old form → save → new publish → resume/submit old valid draft; old submitted correction/history; old task prefill; policy-only rollout vs true template edit; 409 conflict and simultaneous publication; no historical snapshot mutation.
- **Will:** new definition creates at least one beneficiary row; adult/minor combinations, multiple guardians, guardian recital `some`, row reorder/removal, witnesses, exact answer shape. Old malformed string preserved and explicitly classified, not auto-converted.
- **UI:** empty/loading/error/503/stale/source update, no matching fields, zero selection, large selection, long lock reason, nested breadcrumb, unavailable old selected field; mobile panel persistence and precise focus; preview sample answers never saved as client answers.
- **Security:** organization/template/version isolation, BOSS-only config, client answer whitelist, enum and size/depth bounds, dangerous paths/prototype keys, `__content__`, `clauseLayout`, internal row/database IDs and workflow permission fields rejected. Existing transport `_rowId` remains a bounded technical repeater key, not a client-selectable agreement field.
- **Scope:** diff guard for client design/navigation, partner dashboard, lawyer workbench, public landing, compilers, legal assets, auth and Prisma migrations. Any necessary out-of-scope fix is separately reported.

## 12. Risks, rollout and rollback

| Risk | Mitigation / release gate |
| --- | --- |
| Broad unlock exposes system fields | Exact reviewed path registry; owner/control veto; backend tests for all protected IDs |
| Policy hash change breaks all forms | Legacy envelope reconstruction and selected semantic compatibility before generation rollout |
| Client legal proposal treated as approved wording | Explicit partner collection authorization; existing human/wizard/document review retained |
| Will old string vs new object shape | Immutable old data; new version only; read-only impact scan; no silent conversion or unsupported promise |
| Parent/child Add yields broken form | Atomic closure with policy-aware explanation and preview |
| UI cleaner but features lost | Inventory/search/selected/preview/draft/publish/reorder/required/error matrix; no deletion of locked inventory |
| Studio untrusted placeholder becomes writable | Built-ins first; extracted/unknown variables remain fail-closed until typed server review |
| Output alignment regresses | No compiler/style/layout changes; unchanged-state output comparisons and mapping contract checks |

Roll out behind the existing intake availability controls only after compatibility verification; do not introduce unrelated account permissions. Backup published definition identifiers and keep an immutable prior release artifact. Rollback is the prior application artifact; preserve all immutable definitions and answers. A new publication that depends on the new policy cannot be guaranteed usable by an old binary, so retain the compatible reader/policy version or explicitly pause **new publication** during rollback. Do not delete or rewrite data as rollback.

## 13. Planning deliverable boundary

This task added only this plan and documentation-only evidence files. It did **not** unlock fields, modify application code, change schemas, run migrations, alter client UI/autofill/compilers, touch saved answers or deploy. Proposed changes require the user's later implementation instruction. Reference evidence is reproducible from current source, with runtime and live-record verification reserved for the implementation acceptance gates.
