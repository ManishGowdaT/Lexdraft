# Reusable Live Preview Clause Controls — Audit and Implementation Plan

**Status:** Lease Agreement and Agreement of Sale proof implementations completed; other templates remain unchanged pending separate approval.

## Mandatory visual and behavior requirements

These requirements apply to every template adapter and are release-blocking acceptance criteria:

- Render compact `+` and `Delete` controls **inside the live preview document**, adjacent to the exact clause they affect. Do not place clause controls in the outer wizard form or add a large editor panel.
- `+` inserts a clause immediately after its anchor in the same section. `Delete` removes only the identified clause. Every operation targets a stable, non-user-facing clause ID; never expose those IDs in the UI.
- Derive displayed clause numbers from the current ordered clause position. Never store the number as editable clause text.
- Reflect add, delete, and edit operations immediately in the visible preview.
- Persist inserted/edited/deleted clause state across wizard step navigation, preview re-rendering, draft save, reopening a saved draft, and final generation.
- Preserve original default legal wording exactly. Original clauses are read-only unless the selected template explicitly marks a clause editable. Do not set the whole document to `contentEditable`.
- Build saved/exported output from the same normalized clause state used to render the visible preview. Preview controls may be omitted from export rendering, but no preview-only DOM mutations may become the source of truth.
- Match the reference interaction: compact inline controls beside each supported clause; no external editor panel; 44×44 CSS-pixel minimum hit targets while keeping the visual controls compact.

## How to reuse this plan

For each implementation request, provide:

- `TARGET_TEMPLATE`: one template name or ID from the registry below.
- `NUMBERING_SCOPE`: section-scoped or document-wide numbering.
- `ALLOW_ROLLOUT`: false by default. This plan implements only `TARGET_TEMPLATE`; do not propagate it to other templates without separate approval.

The shared clause-control core should be reused. Only the selected template's adapter and preview/export integration should be changed in that run. A template that uses a PDF or DOCX source needs its own format adapter; do not force it through an HTML-only solution.

## Step 1 — Current architecture audit

The nine guided templates compile preview HTML in template-specific compiler functions and show it in `iframe srcDoc`. There is no shared clause preview renderer today. Most wizard state is field-oriented; default legal clauses are emitted by compilers as HTML strings rather than stored as stable `{ id, text }` clause entries. Existing repeaters represent particular form data (witnesses, payments, title history, etc.), not a general clause model.

| Template | Preview render method | Clause data structure | Preview/export share same data source? | Numbering |
|---|---|---|---|---|
| Residential House Rental (`tpl_house_rental`) | `HouseRentalWizard` calls `compileHouseAgreementWithCustomVariables`; compiled HTML is shown in an iframe. | Default clauses are assembled by the compiler from field state and HTML fragments. `additionalClausesList` is a string-array repeater, but it contains only user-added provisions, not the defaults. | **Yes for the guided wizard:** the wizard passes its compiled HTML in `__content__`; the server saves/uses that content. The generic Document Generator also has a legacy/fallback House Rental compilation path. | **Mixed:** the compiler's `makeCounter()` numbers its emitted clauses; generic custom insertions are renumbered. Some headings and numbering outside those generated clauses are literal. |
| Agreement of Sale (`tpl_agreement_of_sale`) | `AgreementOfSaleCompiler` fills the raw HTML template `src/templates/agreement-of-sale/agreement-of-sale.html`; preview is an iframe. | Default legal text is static HTML with interpolated field spans. Payment installments and title-history rows are generated from arrays, but neither is a general list of editable legal clauses. | **Yes for the guided wizard:** `compiledHtml` is sent as `__content__` and becomes the generated document's content. | **Mixed, mostly hardcoded:** legal clause numbers are embedded in the HTML template; repeatable schedules derive row numbering from arrays. |
| Release Deed (`tpl_release_deed`) | `compileReleaseDeed` builds a full HTML document; preview is an iframe. | Operative wording lives in a compiler constant array and is mapped to HTML. It is not a mutable `{id,text}` model. Releasors and other form repeaters are separate data. | **Yes:** compiled HTML is passed as `__content__` to document generation. | **Mixed:** operative clauses are iterated and receive stable section markers; visible numbering/section labels are also authored in the compiler/template text. Releasor and witness rows are mapped from arrays. |
| Gift Deed (`tpl_gift_deed`) | `compileGiftDeed` constructs full HTML; preview is an iframe. | Operative provisions are built from an array of HTML fragments. Clause numbers are embedded in the fragments; the array is not structured clause records. | **Yes:** compiled HTML is passed as `__content__`. | **Hardcoded/mixed:** operative numbers are literal in the fragment strings, with conditional fragments; witness labels are fixed. |
| Simple Mortgage Deed (`tpl_mortgage_deed`) | `compileMortgageDeed` constructs full HTML; preview is an iframe. | Legal text is static interpolated HTML. Party, property, and witness state is structured, but operative paragraphs are not a clause array. | **Yes:** compiled HTML is sent as `__content__`; the server persists it for the HTML wizard path. | **Mostly hardcoded:** party and witness numbers and legal prose are literal in compiler markup. |
| Trust Deed (`tpl_trust_deed`) | `compileTrustDeed` joins HTML from opening, intro, governance, and ending compiler functions; preview is an iframe. | Clauses are static text/constants with interpolation. Trustee/appointment data can be repeatable, but the provisions are not held as editable clause records. | **Yes:** the wizard passes the same compiled HTML to `saveDocumentDraft`/generation; server validates and persists the canonical content. | **Mostly hardcoded:** clause numbers occur in the authored text/constants; list rows such as appointments are rendered from their own data. |
| Will (`tpl_will`) | `compileWill` constructs full HTML; preview is a sandboxed iframe. | Recitals and legal provisions are static/interpolated HTML. Beneficiaries are structured array entries; they are not general clauses. | **Yes:** the wizard passes `compiledHtml` in `__content__`; it is the HTML source persisted for editing/export. | **Mixed:** section headings are literal; beneficiary/schedule records are generated from arrays; witness numbering is literal. |
| Lease Agreement (`tpl_lease_agreement`) | `compileLeaseAgreement` constructs HTML; preview is an iframe. | Default clauses are compiler constants/fragments. There is an existing `{id, text}` array for optional `utilities.additionalClauses`; payments and witnesses also have repeatable state. This is the closest existing clause repeater, but it does not cover default clauses or preview controls. | **Yes:** compiled HTML is passed in `__content__` to generation. | **Programmatic with fixed offsets:** compiler helper `numberedClause()` renders numbers; insertion offsets account for optional utility and custom clauses. |
| Special Power of Attorney (`special_power_of_attorney`) | Client imports the shared `compileSpecialPowerOfAttorney` from `shared/specialPowerOfAttorneyCompiler.ts`; preview is an iframe. | Default recitals and operative powers are constants interpolated into HTML. Powers are a fixed source array, mapped to numbered HTML; no editable general clause objects. | **Yes:** compiled HTML is supplied in `__content__`; server validates the compiled document and persists it. | **Mixed:** powers are numbered programmatically from their array index; witness labels and other section text are literal. |
| Other built-in/custom HTML templates in Document Generator | `DocumentGenerator` resolves the selected template's content/variables and renders HTML into the preview surface. | Template HTML plus variable metadata; clause data, if any, is embedded in the template body rather than represented as a shared mutable clause list. | **Yes at the template/value level, with separate client/server compilation:** preview and backend use the same template content and variables, but the render/placeholder passes are not one shared renderer. | **Template-authored:** numbering is part of the saved template HTML unless the generic insertion/renumbering helpers act on it. |
| Manual DOCX templates | `DocumentGenerator` renders normalized `manualDocxModel.blocks` into the preview DOM. | Model has structured blocks and field metadata; blocks contain HTML, not clause records. | **No, not as rendered data:** preview renders model blocks; final generation fills the original `source.docx` using the model/field mapping, then creates the PDF. The DOCX source/model is the shared semantic input, but preview HTML is not the export source. | **Source-authored:** numbering resides in the original DOCX block content; no global clause renumberer. |
| Uploaded/master-PDF templates | Preview is based on an immutable master PDF and its field mapping; generated output fills that master using saved variable-occurrence coordinates. | No editable HTML clause list. Legal text is baked into the source PDF; variable values/occurrences are separate. | **Yes for the source PDF and field values, but no editable clause data path:** export fills the master PDF with the approved field map. | **Source-authored:** numbering is baked into the master PDF. |

### Source locations for the audit

| Template | Preview/compiler | Save/export handoff |
|---|---|---|
| House Rental | `src/components/agreements/HouseRentalWizard.tsx:701,1264`; compiler `src/utils/HouseAgreementCompiler.ts:145` | `HouseRentalWizard.tsx:862-876`; server uses supplied `__content__` at `server/src/services/documents.service.ts:769` |
| Agreement of Sale | `src/components/agreements/AgreementOfSaleWizard.tsx:348,631`; raw source `src/templates/agreement-of-sale/agreement-of-sale.html` | `AgreementOfSaleWizard.tsx:517-530`; server content path `documents.service.ts:769` |
| Release Deed | `src/components/agreements/ReleaseDeedWizard.tsx:184,312`; operative list `src/utils/ReleaseDeedCompiler.ts:244,444-447` | `ReleaseDeedWizard.tsx:281-283`; server content path `documents.service.ts:769` |
| Gift Deed | `src/components/agreements/GiftDeedWizard.tsx:39,81`; compiler `src/utils/GiftDeedCompiler.ts:103` | `GiftDeedWizard.tsx:68-70`; server content path `documents.service.ts:769` |
| Mortgage Deed | `src/components/agreements/MortgageDeedWizard.tsx:107,280`; compiler `src/utils/MortgageDeedCompiler.ts:31` | `MortgageDeedWizard.tsx:192-193`; server content path `documents.service.ts:769` |
| Trust Deed | `src/components/agreements/TrustDeedWizard.tsx:167,384`; compiler `src/utils/TrustDeedCompiler.ts:190` | Draft and generation `TrustDeedWizard.tsx:279-285`; server canonical check `documents.service.ts:776-777` |
| Will | `src/components/agreements/WillWizard.tsx:101,460`; compiler `src/utils/WillCompiler.ts:124` | `WillWizard.tsx:237-241`; server canonical check `documents.service.ts:558-559` |
| Lease Agreement | `src/components/agreements/LeaseAgreementWizard.tsx:126,517`; compiler `src/utils/LeaseAgreementCompiler.ts:99,113-125` | `LeaseAgreementWizard.tsx:275-278`; server canonical check `documents.service.ts:779-780` |
| Special Power of Attorney | `src/components/agreements/SpecialPowerOfAttorneyWizard.tsx:105,229`; shared compiler `shared/specialPowerOfAttorneyCompiler.ts:43-48` | `SpecialPowerOfAttorneyWizard.tsx:169-170`; server requires/validates `__content__` at `documents.service.ts:724-725,769` |
| Manual DOCX templates | Preview `src/components/generation/DocumentGenerator.tsx:568` | DOCX source/model branch `server/src/services/documents.service.ts:671-714` |
| Uploaded/master-PDF templates | Preview/generation selection in `src/components/generation/DocumentGenerator.tsx:157,873-942` | Master-PDF fill branch `server/src/services/documents.service.ts:728-765` |

The existing rich-text editor is at `src/components/editor/LegalDocumentEditor.tsx:1889-1918`; the Lease repeatable clause operations are at `src/components/agreements/LeaseAgreementWizard.tsx:183-210`.

### Existing editing/repeater patterns

- `LeaseAgreementWizard` already adds, edits, and removes `{id, text}` custom-clause entries in wizard state. This is the best state-update pattern to reuse for stable IDs and immutable array updates; its controls are currently in the form, not the preview.
- `HouseRentalWizard` has a string-array repeater for additional clauses. It is less suitable than Lease's stable-ID records for preview operations.
- Several wizards have other repeaters (parties, witnesses, payments, beneficiaries, trustees). Keep those structures unchanged; they are not clauses.
- `LegalDocumentEditor` has a rich-text `contentEditable` surface, including an iframe editing surface. It edits saved documents, not wizard live previews, and is not a drop-in preview pattern. Reuse its serialization/iframe lessons only if needed; do not make the whole preview editable.
- Current live preview documents are mostly iframe `srcDoc`, so a parent React component cannot directly own the controls inside them. The bridge between iframe actions and parent state is a key part of the shared architecture.

## Step 2 — Reusable architecture proposal

### Shared normalized clause model

Add a small preview-only model, without rewriting wizard form state:

```ts
type PreviewClause = {
  id: string;                 // stable across renders
  sectionId: string;
  sourceKey?: string;         // identifies the original compiler clause
  content: ClauseContent[];   // text and variable/value tokens, safely escaped
  kind: 'original' | 'inserted';
};

type PreviewSection = {
  id: string;
  title?: string;
  clauses: PreviewClause[];
  numbering: 'numbered' | 'unnumbered';
};
```

Use minimal per-template adapters at the compiler boundary. Each adapter exposes only the editable clause sections for the selected template and leaves title blocks, recitals, schedules, witness/signature blocks, styling, and wizard fields alone. Do not parse arbitrary rendered HTML to infer clauses. Existing wording remains byte-for-byte unchanged in the source definitions; the adapter references that wording and the renderer computes displayed numbers.

### One shared renderer and state operations

Create one reusable `ClauseList`/`PreviewSection` rendering layer and one shared reducer/helper for insert-after, delete-by-ID, edit inserted text, and renumber. The renderer outputs compact inline controls directly into the preview document beside each supported clause. Numbering is derived from the normalized ordered clause list, not stored as editable text. The plus action inserts an empty `inserted` clause immediately after its anchor; deletion removes only the selected ID. Only inserted clauses are editable by default. Original clause text is never modified by insert/delete, and a template must explicitly opt an original clause into editing before it can be edited.

For current iframe previews, render common controls and clause markup from normalized state into the compiled preview document, using internal `data-section-id` and `data-clause-id` attributes. Keep identifiers out of visible labels and accessible names. A single shared iframe event bridge sends add/delete/edit actions to the owning wizard with `postMessage`; the wizard applies the shared reducer and recompiles/re-renders from normalized state. The bridge must validate `event.source` against that wizard's iframe and validate action payloads before changing state. Preserve each compiler's existing CSS and field markup. Use the app's existing teal action token for plus, existing danger/red token for delete, and minimum 44×44 CSS-pixel hit areas. Avoid resetting active text entry/caret when reflecting an edit; preview updates must be immediate without losing the user's current edit position.

### Preview and export consistency

For HTML guided wizards, use the normalized edited clause state as the single source for both preview rendering and the `__content__` submitted to `generateDocument`/`saveDocumentDraft`. Use two presentation modes from the same renderer/model: preview mode includes inline controls; export mode omits those controls and emits agreement content. Draft persistence must include the normalized clause state (or a versioned equivalent) alongside sufficient template/wizard context to reconstruct the same preview after navigation and reopening. Do not make preview-only DOM edits that are absent from normalized state. Existing field interpolation must still be compiled from current wizard values for original and inserted clauses, with HTML escaping maintained. On reopen, hydrate stable clause IDs and clause order before rendering; do not recreate inserted clauses from DOM markup.

Manual DOCX and uploaded/master-PDF paths are not compatible with an HTML-only bridge. If one of these is selected as `TARGET_TEMPLATE`, first design the corresponding format adapter so additions/removals are written into the authoritative DOCX block model or into a PDF-capable source representation and verified in final export. Do not claim completion based on a visual-only preview overlay.

## Implementation gates (for each selected template)

1. **Select target and settle numbering.** Identify one template by name/ID and confirm whether numbering is section-scoped or document-wide. This decision is required before implementing the reducer/adapter.
2. **Trace the selected target.** Reconfirm its wizard state, preview compiler, save payload, and final DOCX/PDF path. Record any template-specific constraints in the selected target's implementation notes.
3. **Implement only the selected target.** Add the shared model/renderer/bridge if it does not exist, adapt this target only, preserve all existing default wording and wizard fields, and retain the existing style/layout.
4. **Verify the selected target.** Confirm controls appear adjacent to clauses inside the preview and target only that clause. Add, edit, and delete several clauses in sequence; verify immediate preview updates, section placement, and the agreed numbering scope. Navigate wizard steps, re-render, save a draft, reopen it, and confirm the clause edits persist. Verify interpolation, compact visual treatment, no exposed IDs, no whole-document `contentEditable`, and 44×44 hit targets. Compare original default wording against the pre-change source; save/export and confirm the same clause state appears in the actual final document.
5. **Stop for review.** Report results and wait for separate approval before applying the adapter to any other template. The shared core may already be reusable, but other templates still require explicit per-template onboarding and export verification.

## Current audit conclusion

There are multiple renderers and compiler formats, not one universal React preview. The guided HTML wizards can share a core because they all submit their compiled HTML as document content, but their default clauses are not yet normalized into one reusable data shape. Manual DOCX and uploaded-PDF templates have distinct authoritative export paths and require separate adapters. The lowest-risk route is a shared clause model/reducer/iframe bridge with a minimal adapter for each selected template, delivered one selected template at a time.

At the time of the original audit, no feature code had been changed.

## Lease Agreement proof implementation record — 2026-09-30

- Selected target: Lease Agreement (`tpl_lease_agreement`). Numbering scope: terms-and-conditions section, restarting at 1 within that section.
- Added the template-neutral ordered layout type/reducer and inline iframe control bridge in `src/types/previewClauses.ts`, `src/utils/previewClauseState.ts`, and `src/utils/previewClauseBridge.ts`; Lease source IDs and numbering live in `src/utils/LeaseAgreementCompiler.ts`.
- Added compact inline preview controls to both Lease preview iframes. Only inserted clauses are editable in the preview; the original legal clause text remains compiler-owned. The iframe bridge is source-validated in `LeaseAgreementWizard`.
- The interactive preview and export HTML are compiled from the same wizard state. Export compilation omits controls, editability, bridge scripts, and preview clause IDs. Save serializes the normalized clause layout with wizard variables and sends control-free compiled HTML as `__content__`.
- Verification: focused Lease clause and e-sign regression tests passed (7/7); TypeScript/production build passed. A full unit-suite run also exposed four failures in the unrelated SMTP transport tests (`tests/unit/emailSmtpTransport.test.ts`, one assertion plus three timeouts); all other tests, including the new Lease tests, passed in that run.
- Scope limit: this proof covers Lease only. No other template adapter or export path was changed. Saved clause text/order is present in the Lease draft variables and canonical document content; the current app resumes saved documents in the document editor rather than reopening the Lease wizard itself.

## Agreement of Sale proof implementation record — 2026-09-30

- Selected target: Agreement of Sale (`tpl_agreement_of_sale`). Numbering scope: the 12 operative terms under “NOW, THIS AGREEMENT OF SALE WITNESSETH AS FOLLOWS”, restarting at 1 within that section. Title-history recitals, payment rows, schedule, and witnesses are outside this clause section.
- Added stable source markers around the original English and approved Kannada operative clauses in `src/templates/agreement-of-sale/agreement-of-sale.html` and `.kn.html`. Clause 2's two paragraphs share one stable ID; clause 12 retains its source alignment class.
- Reused the template-neutral clause layout type, reducer, inline controls, and iframe bridge. Add/delete/edit events are accepted only from the Agreement preview iframe; inline inserted text updates the normalized state ref without reloading the frame on each keystroke.
- The interactive preview and export are compiled from the same Agreement state. Export contains no controls, editable markup, bridge script, or preview IDs. Save compiles export content from the latest state ref and serializes clause order/text/deletions in wizard variables. This also applies to approved Kannada output.
- Verification: Agreement compiler, Agreement persistence, Lease clause, and e-sign regressions passed (22/22); TypeScript check and production build passed for this adapter.
- Scope limit: only the Agreement of Sale wizard and its two source templates were adapted; previously completed Lease work was retained. No other template rollout is authorized by this change.

## Release Deed proof implementation record — 2026-09-30

- Selected target: Release Deed (`tpl_release_deed`). Numbering scope: the eight operative clauses under “NOW THIS DEED OF RELEASE WITNESSTH AS FOLLOWS”, restarting at 1 within that section.
- Adapted `src/utils/ReleaseDeedCompiler.ts` to render the existing operative clauses and inserted clauses from a stable-ID ordered layout. Original source text remains compiler-owned and unchanged; displayed numbering derives from current order.
- Reused the shared clause reducer, inline control renderer, and iframe bridge. `ReleaseDeedWizard` validates messages against its preview iframe, keeps inserted text/order/deletions in normalized wizard state, and supports inline editing only for inserted clauses.
- Preview compilation includes inline controls and the edit bridge. Save/generation compiles control-free export HTML from the same latest clause layout, while serializing the layout with wizard variables. Export HTML contains no preview controls, inserted-clause IDs, or editable markup.
- Verification: Release Deed compiler, clause-control, and localization tests passed (6/6); production build passed. A broader unit run also reported four existing/unrelated SMTP transport failures in `tests/unit/emailSmtpTransport.test.ts` (one assertion and three timeouts).
- Scope limit: Release Deed only was adapted in this implementation step. Existing Lease Agreement and Agreement of Sale implementations were retained; no additional template rollout was done.

## Gift Deed proof implementation record — 2026-09-30

- Selected target: Gift Deed (`tpl_gift_deed`). Numbering scope: operative clauses under “NOW THIS DEED OF GIFT WITHNESSETH AS FOLLOWS”, restarting at 1 within that section. The post-signing Donee acceptance paragraph remains outside the editable clause section.
- Refactored the operative clause compiler into stable source IDs and source text fragments. The optional physical-possession clause retains its own ID; displayed numbers derive from the active ordered clauses, so optionality, insertion, and deletion do not leave gaps. Legal clause text and gender-dependent variants remain compiler-authored.
- Reused the shared clause layout reducer, inline controls, and iframe message bridge. `GiftDeedWizard` validates messages against its preview iframe, persists inserted text/order/deletions in normalized state, and only exposes inserted clauses as editable.
- Preview HTML includes controls and the bridge. Gift Deed save compiles control-free export HTML from the latest normalized state and serializes the layout with wizard variables. The existing Gift Deed sanitizer preserves the generated legal document while stripping active content.
- Verification: Gift Deed configuration, persistence/sanitizer, clause-control, and e-sign tests passed (11/11); production build and `git diff --check` passed. Build reports the existing large JavaScript chunk advisory.
- Scope limit: Gift Deed only was adapted in this step. Previously implemented templates remain as-is; no further template rollout was done.

## Simple Mortgage Deed proof implementation record — 2026-09-30

- Selected target: Simple Mortgage Deed (`tpl_mortgage_deed`). Numbering scope: the six operative paragraphs following “NOW THIS DEED WITNESSETH”, restarting at 1 within this section. Party identifiers, schedule text, and witnesses remain outside the editable clause list.
- Added stable IDs and a normalized order for the six source paragraphs. Displayed numbers are derived from the current order; the existing legal text and field bindings remain compiler-owned.
- Reused the shared clause reducer, inline controls, and iframe bridge. `MortgageDeedWizard` validates events against its sandboxed preview iframe, saves inserted clause text/order/deletions in wizard state, and only marks inserted text editable.
- Preview mode adds 44×44 controls and the bridge. Save compiles a control-free document using the same latest state/layout. The exported HTML continues to use the trusted canonical Mortgage Deed stylesheet and remains compatible with the existing canonical sanitizer.
- Verification: Mortgage Deed compiler, canonical persistence/sanitizer, clause-control, and e-sign tests passed (14/14); production build and `git diff --check` passed. Build reports the existing large JavaScript chunk advisory.
- Scope limit: Simple Mortgage Deed only was adapted in this step. Previously implemented template adapters were retained; no additional template rollout was done.

## Trust Deed proof implementation record — 2026-09-30

- Selected target: Trust Deed (`tpl_trust_deed`). Numbering scope: the 20 operative provisions after “NOW THIS DEED OF TRUST WITNESSETH AS FOLLOWS”, continuously numbered 1–20, including the meeting provisions. Witness and signature blocks remain outside the editable clause list.
- Added stable IDs for the 20 source provisions and derived display numbering from the normalized ordered layout. The meeting-cadence provision and minute-book text are included in their existing numbered sequence, while subsection headings and legal subparagraphs remain attached to their source clauses.
- Reused the shared clause layout reducer, inline controls, and iframe message bridge. `TrustDeedWizard` validates messages against its sandboxed preview iframe, preserves clause edits through wizard step changes, and serializes the ordered layout with the draft.
- Preview compilation adds compact accessible controls and editable text only for inserted clauses. Save and final generation compile control-free HTML from the latest normalized state, so the visible preview and saved document use the same clause content.
- Updated internal references to provision 4 in the president, managing-trustee, vacancies, and termination provisions from the clause's current displayed position after reordering.
- Verification: Trust Deed clause-control, person-field compiler, and e-sign workflow tests passed (8/8); `npm run typecheck` passed.
- Scope limit: Trust Deed only was adapted in this step. Existing implementations for the prior selected templates were retained; no additional template rollout was done.

## Will proof implementation record — 2026-09-30

- Selected target: Will (`tpl_will`). This source has no numbered operative-clause block. The supported list is the authored recital provisions and the final testator declaration; beneficiary rows, schedule fields, introductory party/date text, and witness attestation remain in their existing dedicated structures.
- Added stable IDs for the authored recital/declaration paragraphs. Their displayed numbers derive from ordered state and restart after the Schedule section; the optional guardian recital is included only when the existing minor-beneficiary and guardian-text conditions are met.
- Reused the shared clause layout reducer, inline controls, and iframe message bridge. `WillWizard` checks events against its preview iframe, carries unsaved inline edits in a state ref while typing, flushes on wizard navigation, and serializes the layout in `will_state`.
- Preview compilation includes controls and editable markup only for inserted provisions. Generation compiles canonical export HTML from the latest same state/layout, retaining the exact Will stylesheet required by the existing server policy and omitting all preview controls, bridge scripts, IDs, and editability.
- Verification: Will clause-control/sanitizer, person-field compiler, and e-sign regressions passed (8/8); `npm run typecheck` passed.
- Scope limit: Will only was adapted in this step. Previously selected templates remain in place; no further template rollout was done.

## Special Power of Attorney proof implementation record — 2026-09-30

- Selected target: Special Power of Attorney (`special_power_of_attorney`). Numbering scope: the ten existing powers in the “Acts and Deeds” section, restarting at 1 within that section. Principal/attorney details, case recital, property schedule, and signing/witness blocks remain outside the editable power list.
- Added stable IDs for the ten source powers and derives their displayed numbers from the persisted ordered layout. The existing compiler-owned power wording and field bindings remain intact; inserted power text is escaped and only editable inside the preview.
- Reused the shared clause layout reducer and inline iframe message bridge. `SpecialPowerOfAttorneyWizard` validates events against its preview iframe, preserves inline edits in its state ref during typing, flushes edits on wizard navigation, and serializes the normalized state with the generated document variables.
- Interactive preview adds 44×44 controls and bridge scripts. Generation compiles control-free canonical HTML from the latest same clause state, preserving the existing SPA stylesheet and sanitizer path.
- Verification: SPA compiler/sanitizer, source configuration, inline clause-control, and e-sign regression tests passed; TypeScript and production build passed. Server TypeScript check is also included because its shared compiler imports the preview bridge helper.
- Follow-up startup fix: moved the shared inline-control renderer and bridge script into `shared/previewClauseBridge.ts`; `src/utils/previewClauseBridge.ts` now re-exports it. This avoids loading a frontend ES-module file from the server's CommonJS `ts-node-dev` runtime.
- Scope limit: SPA only was adapted in this step. Previously selected templates remain in place; no further template rollout was done.

## Residential Rental Agreement proof implementation record — 2026-09-30

- Selected target: Residential Rental Agreement (`tpl_house_rental`). Added stable source IDs for every compiler clause call site, with indexed IDs for repeatable user-added provisions and key-based IDs for custom template-variable clauses. Conditional alternatives keep distinct IDs across option changes.
- Preview clause ordering, deletion, insertion, renumbering, and inline editing use the shared reducer/bridge. New clause text is the only editable content; inserted text is escaped before rendering. The wizard validates iframe messages against active clause IDs and keeps uncommitted edits in its state ref.
- The live preview has compact adjacent controls with 44×44 hit targets. Save compiles control-free HTML from the latest persisted `clauseLayout`; numbering is generated from the same ordered state. `clauseLayout` is included by the existing wizard state serializer.
- Verification: Residential Rental Agreement compiler and new inline-control/persistence tests passed (6/6); `npm run typecheck`, production build, and `git diff --check` passed. Build reports the existing large JavaScript chunk advisory.
