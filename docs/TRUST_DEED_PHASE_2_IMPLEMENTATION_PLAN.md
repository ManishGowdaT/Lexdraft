# Trust Deed — Phase 2 Implementation Plan: Configuration

## Goal

Create the typed configuration for the Trust Deed wizard: its seven sections, their field groups/questions, and the field metadata needed for the later wizard UI and validation. Phase 2 describes the form; it does not build the form, compiler, preview, or document workflow.

## Inputs and constraints

- Follow the seven sections and stop criteria in the user-provided Trust Deed implementation plan.
- Use the state contract implemented in `src/types/trustDeedWizardTypes.ts` and the field inventory in `trust_deed_field_map.json`.
- Use `src/config/agreements/giftDeedConfig.ts` as a shape/style reference for grouped configuration and typed tab arrays. Do not alter Gift Deed or other agreement configurations.
- Preserve Phase 0 findings in `docs/TRUST_DEED_PHASE_0_REFERENCE_TRACE.md`: no editable trustee names in the opening appointment numbering; five fixed final trustee signature slots; exactly two witness slots; canonical date/address; author signature text derived from author names.
- The Clause 15 Trust Name mapping remains an explicit gap. Do not silently treat its missing field-map entry as approval to add a separate field.
- The HTML compiler versus PDF-master architecture discrepancy is not resolved by configuration and remains outside this phase.

## Planned file

Create `src/config/agreements/trustDeedConfig.ts`. Export:

- `TRUST_DEED_TEMPLATE_ID = 'tpl_trust_deed'` for consistent template identity in later phases.
- A `TrustTabId` union for the seven section IDs.
- `TRUST_DEED_WIZARD_TABS`, typed with `WizardTab<TrustWizardState, TrustTabId>` (or an equivalent local configuration type if shared typing proves too restrictive).
- Small local helpers for strongly typed question/group construction, following Gift Deed’s `q`/`group` pattern where practical.

The existing shared `WizardQuestion<TState>` permits `id: keyof TState | string`, while Trust Deed state fields are nested objects. Configuration IDs should therefore be stable nested paths such as `execution.executionDate`, `author1.title`, and `trust.officeAddress`, or another documented convention that maps unambiguously to the nested state. Do not flatten or rename the Phase 1 state contract in this phase. Record any limitations in the current question type for the Phase 4 UI to handle.

## Seven configured sections

1. **Execution Details**
   - Execution date → `execution.executionDate` (`date`, required).
2. **Authors of the Trust**
   - Author 1 and Author 2 blocks, each with title, full name, relation type, relation name, and address.
   - Use source-appropriate controls: text/select for honorific and relation prefix, text for names, textarea for address. The exact option list for honorifics/relation prefixes must follow approved source/spec values; do not hard-code an unsupported legal variation.
3. **Corpus & Trust Setup**
   - Corpus amount in numeric and words form, trust name, office address.
   - Numeric amount uses a number control; amount-in-words, name, and multiline office address use appropriate text controls.
4. **Governance Settings**
   - Minimum and maximum trustee counts, meeting interval in months, notice days, quorum number.
   - Use numeric controls and source-grounded labels/help text. Do not infer nonzero legal defaults from blank placeholders.
5. **Accounting Period**
   - Configure the `accountingPeriod.useStandardPeriod` toggle with the standard source wording as its displayed read-only explanation.
   - Default remains true from `DEFAULT_TRUST_STATE`.
   - No free-text accounting-period question. Do not expose an alternate unless a counsel-approved named variant and its wording are provided.
6. **Trustees & Witnesses**
   - Trustee signature names are limited to slots 1–5 and correspond only to the final page’s fixed signature lines; they are not an open-ended repeater and do not populate the opening appointment list.
   - Configure exactly witness slots 1 and 2.
   - Do not add editable fields for author signature text; it is derived later from author names.
7. **Review / Preview**
   - Retain a final review/preview section in the wizard configuration as the pasted Phase 2 plan specifies. It is a presentation step, not a legal input group; do not add data fields or preview implementation here.

Question IDs should be tied to the Phase 1 state fields. For trustee and witness arrays, use documented stable slot IDs (for example `trusteeSignatures.1.name`, `witnesses.1.name`) if the shared configuration supports them; otherwise define a typed local question descriptor that carries the fixed slot number and state path explicitly. Do not generate unbounded index-based entries.

## Field map cross-check

Before implementation, confirm that configuration entries cover the user-editable map concepts:

- `execution.date`
- `author_1.title`, `author_1.full_name`, `author_1.relation_type`, `author_1.relation_name`, `author_1.address`
- `author_2.title`, `author_2.full_name`, `author_2.relation_type`, `author_2.relation_name`, `author_2.address`
- `corpus.amount_numeric`, `corpus.amount_words`, `trust.name`
- both `trust.office_address` occurrences through one canonical state field
- trustee minimum/maximum and meeting interval/notice/quorum fields
- controlled `accounts.accounting_period` choice
- `witness_1.name`, `witness_2.name`
- five final trustee signature name fields

Derived author signature text is intentionally not a user question. Fixed clause wording, the appointment list, and unsupported role blanks are not user questions. Preserve the Clause 15 Trust Name occurrence discrepancy for a later source/mapping resolution.

## Scope boundaries

Included:

- Add only Trust Deed configuration constants, IDs, typed tabs, groups, and question metadata.
- Ensure all seven sections are present and ordered as in the pasted plan.
- Use labels and help text grounded in the approved source documents.

Excluded:

- No React wizard UI, navigation, live preview, compiler, validation implementation, or PDF generation.
- No database/template seed, API, sanitizer, editor, Vault, review, or task routing changes.
- No field-map or source-document edits.
- No changes to existing agreement workflows.

## Implementation sequence

1. Cross-check the seven sections and every field ID against Phase 1 state and the JSON field map.
2. Add `src/config/agreements/trustDeedConfig.ts` with typed tab IDs, groups, controls, and stable nested/slot IDs.
3. Confirm exactly seven ordered sections, including a field-free Review / Preview section.
4. Confirm there are no editable opening-page trustee names, no author signature text fields, no arbitrary accounting-period text, and no open-ended trustee/witness repeaters.
5. Run `npx tsc --noEmit` and address only errors caused by this configuration change; report unrelated errors separately.
6. Review the diff and confirm existing agreement files remain unchanged.

## Acceptance criteria

- `trustDeedConfig.ts` compiles and exports the template ID, typed section IDs, and configuration.
- All seven sections are present in the correct order, and all source-supported user inputs are represented once in canonical state terms.
- Both authors have complete five-field blocks; the office address is a single canonical field; trustee and witness entries use fixed slots.
- Accounting period defaults to the standard approved option and is not free text.
- The Review / Preview section contains no new data fields and does not implement preview behavior.
- `npx tsc --noEmit` passes, or the exact blocker is reported without unrelated changes.
- Scope is limited to Trust Deed configuration; Phase 3 and later remain unstarted.

## Stop point

After the configuration file, type check, and diff review are complete, report the path and findings. Stop and wait for the user's explicit `PROCEED` before beginning Phase 3.
