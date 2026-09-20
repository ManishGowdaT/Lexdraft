# Lease Agreement Phase 3 Implementation Plan

## Scope and exit gate

Phase 3 adds a deterministic HTML compiler for the nested Lease Agreement state from `src/types/leaseAgreementWizardTypes.ts`. The preview and generated document must use the same compiler output. This phase does not build the wizard UI, app routing, template registration, backend sanitization, or end-to-end workflow.

Create `src/utils/LeaseAgreementCompiler.ts` exporting `compileLeaseAgreement(state: LeaseWizardState): string`. Keep the compiled document self-contained with document structure, styles, data-field wrappers, and iframe-height reporting as used by the existing guided wizard compilers.

Phase 3 exits only when:

- The compiler reproduces the corrected aligned DOCX's fixed wording and interpolates the intended state fields.
- The full source-sample dataset compiles and the utilities-off variant compiles with continuous clause numbering.
- A separate, non-source dataset compiles without sample-data leakage.
- The four-payment case compiles to four numbered entries.
- `npx tsc --noEmit` passes.
- The required compiled outputs are reported for review.

Stop after this phase for the user's next `PROCEED`.

## Existing implementation facts and reuse constraint

`src/utils/GiftDeedCompiler.ts` is the current HTML reference. It contains escaped value wrappers, empty-field spans, A4 CSS, and a `MutationObserver` that reports preview height. These helpers and its stylesheet are module-private; there is no exported shared Lease/Gift stylesheet or date/currency helper. `AgreementOfSaleCompiler.ts` has private date and INR formatters; `HouseAgreementCompiler.ts` has private safe-value and `data-field` helpers.

The Lease plan prohibits changing Gift Deed or the other existing templates. Therefore, do not claim direct function/CSS reuse that the current modules do not expose. Implement Lease-local escaping, safe display, date, INR grouping, field-span, and height-report helpers in the Lease compiler, with CSS matching the established A4/Bookman visual treatment. Do not import an entire other agreement compiler or edit its files. Record this as a constraint-driven deviation from the pasted plan's “reuse directly” wording.

Use the `data-field` convention supported by the existing editor/sanitizer flow. A Lease-specific root marker can be added in this compiler, but backend sanitizer/editor recognition for it belongs to a later phase. Do not add editor or sanitizer changes in Phase 3.

## Output structure and field placement

Use one `<div class="page" data-lease-agreement-template="lease-agreement">` root and a centered, underlined `LEASE AGREEMENT` title. Preserve the corrected DOCX's paragraph sequence, fixed wording, spelling, capitalization, and source phrasing. Do not modernize grammar or silently repair legal language.

### Opening statement and party blocks

1. Render `THIS LEASE AGREEMENT is made and executed on [executionDate] between –`. Format the ISO date as the source sample does (ordinal day, abbreviated month, year; e.g. `16th Feb 2023`).
2. Lessor: name; optional relationship line (omit the whole paragraph when blank); `Aged about [age] years,`; multiline address; and `(Mob:- [mobile])`. Keep the mobile label even when the optional value is blank, as shown in the source.
3. Preserve the fixed first-party sentence: `Hereinafter called as party of the FIRST PART (which expression shall wherever the context so requires or admits mean and include its successors in interest executors, administrators, assignees, etc.)`
4. Render `AND:` and the Lessee block using the same line treatment. Omit its optional relationship line if blank. Preserve the fixed second-party sentence with `SECOND PART`.

For addresses, split user-entered newlines into separate escaped paragraphs under the same field key. Trim blank-only lines, escape all user text, and never add an `undefined`, empty relation paragraph, or placeholder sample value.

### Recitals

Render the following three paragraphs in order. Only the bracketed spans are dynamic; preserve the fixed connective wording and the source's `morefully` spelling:

- `WHEREAS, the First Party is the Lessor who is absolute owner in peaceful possession and enjoyment of the House property situated at [premises.premisesAddress] and lease premises consists of [premises.premisesComposition], morefully described hereunder called SCHEDULE PROPERTY.`
- `WHEREAS, the first party are the owners and the landlords of the property/premises described in the schedule here under, have offered to lease the same on the lease basis to the intending lessees.`
- `WHEREAS, the second party has agreed to be the lessee of the scheduled premises. Hence both parties have mutually agreed to enter into this lease agreement with the following terms and conditions.`

Then render `TERMS AND CONDITIONS OF THIS RENTAL AGREEMENT:` as the section heading.

### Clauses

Use hanging clause numbers and preserve each clause's body exactly as below. Variable values are escaped and wrapped with stable `data-field` keys. Format date and amount values without changing the surrounding fixed words.

1. `That term of lease is for a period of [term.termYears] years from the date of occupation of the premises. The second party occupied the vacant possession of the premises on [term.occupationDate]. The scheduled premises situated in the ground floor of the main building described in the schedule to this lease agreement.`
2. `The duration of the lease period may be extended with the mutual consent of both parties on execution of a new lease agreement with fresh terms and conditions.`
3. `That the lessee has paid a sum of [totalLeaseAmountWords] in the following manner.` Follow with one numbered paragraph per payment entry: `A Sum of Rs [amount]/- by way of [method] on [date].` End with: `Thus the lessor have received a total sum of Rs, [totalLeaseAmount]/-([totalLeaseAmountWords] only) towards the lease amount and acknowledge receipt of the said amount. And on receipt of the said amount, the lessors have permitted that lessee to occupy the schedule premises and accordingly the lessee have occupied the premises and have been in physical possession and enjoyment of the schedule premises.`
4. When `utilities.useStandardUtilitiesClause` is true, render: `The lessee agreed to pay the electricity and the water charges as per the meter reading regularly and also one bore attached motor charges having common meters, hence the lessee agreed to pay motor charges by dividing both lessor and lessee.` When false, omit the clause completely. There is no free-text variant.
5. `The Lessee shall keep the premises, its fittings and fixtures in good and tenantable conditions and shall not cause any damages to the same.`
6. `The Lessee shall not make any permanent structural alterations or addition to the leased premises without the previous written consent of the same.`
7. `The Lessee shall not sublet or under let the leased premises in any manner or under any circumstances.`
8. `The Lessee intends to make any alternation or renovation to the schedule premises other than the condition stated in this lease agreement the lessee will obtain prior permission of lessor for the same and shall carry out the said alteration or renovation if permitted by lessor by writing.`
9. `The Lessee shall use the premises for residential purpose. without causing any nuisance of annoyance to the lessor and to the neighbourers.`
10. `The Lessee shall not sub-let assignee, or otherwise part with the possession of the premises to or in favour of any body else, and shall not put any name board or advertisement over the schedule premises.`
11. `The schedule premises shall be used only for the above said lawful purpose and not unlawful activities. And lessee shall not store or keep any contraband goods or prohibited articles or inflammable or corrosive material or goods in the schedule premises, which is prohibited under law and which may cause damages to the schedule premises.`
12. `The Lessor or his authorized agent shall have the right to enter upon the schedule premises at all reasonable times either to inspect the premises for satisfying themselves that the schedule premises being used and held in accordance with these presents or carrying out any works/repairs connected with other premises after due information in advance.`
13. `In the event of any breach of terms of the agreement by the Lessee the Lessor is every liberty to terminate the tenancy at any time within the stipulated period. Further, in the event of any termination of tenancy either by the lessor or the Lessee shall give three months prior notice for termination of the tenancy.`
14. `The land lord /lessors shall re-fund the leased amount of Rs [totalLeaseAmount]/-([totalLeaseAmountWords]) to the lessee at the time vacating the schedule premises without any interest. The lessee shall use the schedule premises only for residential purpose.` Use exactly the same canonical numeric amount and words as Clause 3; do not add a second amount input.
15. `The Lessor is agreed that, the Lessee shall enjoy the schedule premises without any hindrance obstructions.`
16. `The Lessors have right to deduct all the repair charges, painting and other damages caused to the building out of the lease amount.`

Clause numbering rule: with Clause 4 included, use 1–16. With Clause 4 omitted, omit that paragraph and decrement the displayed number of source clauses 5–16 by one, yielding continuous numbering 1–15. The clause bodies remain verbatim. This avoids an orphaned number 4 while preserving body text.

For the user-entered amount, use Indian digit grouping with no decimal places and no currency symbol inside the value span: `15,00,000`. The fixed sentence supplies `Rs` and `/-`. Preserve `totalLeaseAmountWords` exactly as entered, with only safe HTML escaping; do not derive or alter capitalization. Payment method is user-entered wording, not an enum or generated bank narrative.

### Schedule, closing, witnesses, and signatures

Render `SCHEDULE` as a centered section heading, followed by:

`All that piece and parcel of the house premises situated in [premises.premisesAddress] measuring East to West [schedule.eastWestMeasurement] and North to South [schedule.northSouthMeasurement] consists of [schedule.buildingDescription], bounded as follows:`

Then render the four source labels and values on separate lines: `East by:`, `West by:`, `North by:`, and `South by:`. Reuse the same `premises.premisesAddress` as in the recital, matching the pasted plan. Preserve the source wording `consists of`.

After the Schedule, render the fixed closing sentence: `In witnesses whereof, both the parties have executed of this agreement of lease in the presence of attesting witnesses on the date, month and year as stated above.`

Render `WITNESSES:` and exactly two numbered witness lines. Put each provided name on its line, escaping and wrapping it with its field key. Leave an empty line for a missing name, so the source's two-line layout remains stable. Render separate `LESSOR` and `LESSEE` signature labels and blank signature lines. Do not write party names into the signature area or add signature capture to the compiler.

## HTML safety, layout, and field keys

- Implement local `raw`, `escapeHtml`, safe display, and `fieldSpan` helpers. Escape `& < > " '` before insertion. Escape the `data-field` attribute key too.
- Use dotted paths for ordinary values (`execution.executionDate`, `lessor.fullName`, `premises.premisesAddress`, `financials.totalLeaseAmount`, `schedule.boundaryEast`). For repeater values, include a stable entry id (`financials.payments.<id>.amount`, `witnesses.<id>.name`). Repeated address lines may share their field key.
- Empty optional relationship values produce no paragraph. An empty mobile retains `(Mob:- )`; no missing value may produce `undefined`, `null`, a visible placeholder token, or sample content.
- Keep the document self-contained with A4 print sizing, Bookman-family typography, legal paragraph spacing, justified clause text, hanging clause numbers, and stable page flow. Do not hard-code a five-page break layout: this is HTML, and content length will reflow.
- Keep the `MutationObserver` height-report pattern from Gift Deed so the preview iframe adjusts as content changes. Do not claim that this script itself implements field auto-scroll; `data-field` is the hook the application can use.
- Because the Lease marker will not be recognized by the current Gift Deed-only sanitizer/editor branches yet, record that integration for Phase 8 and do not add one-off backend sanitizer code in this phase.

## Required compile review

Compile three inputs directly against `compileLeaseAgreement` and include representative output in the Phase 3 completion report:

1. **Source-shaped sample.** Use the sample values from the field-marked PDF/corrected DOCX for every input, three installment entries, standard utilities on, and two witnesses. Confirm every static sentence and repeated amount location.
2. **Utilities off.** Use that dataset with utilities disabled. Confirm Clause 3 is followed by the next displayed clause number 4 and all later numbers are continuous through 15.
3. **Leakage and repeater check.** Use clearly different invented names, dates, addresses, property data, amounts, methods, and boundaries; add at least four payments; omit optional relations, mobiles, and witness values. Confirm four payment rows appear and no source-sample values leak into HTML.

Additionally inspect the source compiler string for sample literals such as `NAGARAJ`, `NARENDRA`, the source's 15-lakh amount, sample dates, bank, address, and boundary text. These belong only in the ephemeral compile input, never static compiler output. Confirm that Clause 3 and Clause 14 read the same canonical amount and amount-in-words properties.

Run `npx tsc --noEmit` after implementation. No end-to-end application or PDF rendering test belongs to Phase 3; those remain later lifecycle/render QA gates. Do not modify Gift Deed, Release Deed, SPA, House Rental, Agreement of Sale, or Manual DOCX Selection.

## Source discrepancies and policy notes

- The field map has multiple PDF input occurrences for some semantic fields; this HTML compiler emits one logical value at each required location rather than reproducing coordinate boxes.
- The field map calls the lessor relationship line required, while the pasted implementation plan makes it optional. Follow the plan and omit its line when blank.
- The spec requires approval for generalized payment schedules and utilities-clause omission. The pasted plan directs a variable payment repeater and a true/false fixed-clause switch. Follow that plan, keep clause text fixed, and report legal/product approval as unresolved.
- The corrected DOCX and source PDF contain the sample values; the sanitized PDF does not. Only the non-sanitized references are used to verify sample output. No sample value may be used as a default or static HTML string.
- The supplied clause text is source legal content. Reproducing its wording does not resolve any policy approval or legal review requirement.
