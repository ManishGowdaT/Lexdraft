# Agreement of Sale Kannada Translation — Phase 2 Static Text Decision

**Decision:** use a versioned, reviewed Kannada template variant for all fixed legal wording. Do not send fixed Agreement of Sale clauses to the live translation provider. The user approved this approach on 2026-09-21 and approved the Kannada wording for implementation by replying `PROCEED` on 2026-09-22 after being asked to review or correct the draft.

## Basis

Phase 0 found that Residential Rental Agreement keeps its fixed English and Kannada wording in `shared/localization/houseRental.ts` and selects those strings in its compiler. The Agreement of Sale instead keeps fixed wording in `src/templates/agreement-of-sale/agreement-of-sale.html`, while `src/utils/AgreementOfSaleCompiler.ts` generates additional fixed payment and ownership prose. Reusing that model means the target needs its own reviewed Kannada wording and a template-version-specific asset.

## Static content covered

The Kannada variant must cover all fixed English legal text, including:

- document title, execution lead-in, party-role and successor wording;
- fixed WHEREAS/recital text and the operative clause heading;
- consideration and payment-schedule prose, including cash, cheque, demand draft, and electronic-transfer wording;
- every numbered sale clause and its subclauses;
- schedule-property lead-ins and the four boundary directions;
- execution, signature, witness, and date labels;
- compiler-generated ownership recital wording and other generated connective phrases.

Dynamic placeholders such as party names, amounts, dates, survey references, addresses, boundaries, and witness details remain governed by the Phase 1 field policy. The translation implementation must preserve the template's `data-field` keys, optional WHEREAS markers, CSS geometry, and preview synchronization hooks.

## Content ownership and approval

The Kannada fixed legal text must be reviewed and explicitly approved by the document's content owner before it is added to the application. It is stored as a static asset with version and approval metadata. The dynamic field translation provider is not used to translate these fixed clauses.

## Implementation consequences

1. Add the approved Agreement of Sale Kannada template/localization asset and phrase bundle under the active template version.
2. Resolve Kannada fixed text deterministically by template version; fail closed if the selected Kannada variant is missing or incomplete.
3. Keep user-entered eligible values on the shared `useTranslatedDocumentValues` path and keep preserved values out of provider requests.
4. Do not allow save/PDF generation to label an English or mixed-language output as Kannada.
5. Compile generated payment/ownership text from approved Kannada phrases plus the corresponding translated or preserved input values; do not submit composed English paragraphs for translation.

## Phase 2 review

The user approved the static-text approach on 2026-09-21. On 2026-09-22, the user replied `PROCEED` after being asked to approve or correct the Kannada draft; that response was recorded as approval for implementation. The Kannada HTML variant and generated phrase bundle are now registered for template version `1.0`. The content owner should make any subsequent edits through a reviewed version update rather than changing the approved asset silently.
