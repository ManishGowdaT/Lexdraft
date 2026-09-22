# Agreement of Sale — Kannada Fixed-Text Review Worksheet

**Purpose:** collect approved Kannada wording for the fixed legal text in the Agreement of Sale template. This worksheet is a source inventory and review form; the empty Kannada fields are intentional. No machine-generated Kannada wording is included.

**Current content:** the wording in [`AGREEMENT_OF_SALE_KANNADA_DRAFT_FOR_REVIEW.md`](AGREEMENT_OF_SALE_KANNADA_DRAFT_FOR_REVIEW.md) was approved for implementation on 2026-09-22 after the user replied `PROCEED`. This blank worksheet remains available for recording future clause edits or a new content version.

## Review record

| Item | Value |
|---|---|
| Template | Agreement of Sale (`tpl_agreement_of_sale`) |
| Source template | `src/templates/agreement-of-sale/agreement-of-sale.html` plus compiler-generated wording in `src/utils/AgreementOfSaleCompiler.ts` |
| Source version | Confirm the active Agreement of Sale template version in the target deployment before approval. The registry resolves content by exact version and does not fall back to another version. |
| Target language | Kannada (`kn`) |
| Kannada reviewer / content owner | ______________________________ |
| Review date | ______________________________ |
| Approval status | ☐ Approved for implementation  ☐ Changes required |
| Approved version / reference | ______________________________ |

## Instructions for the reviewer

1. Review each English source item against the intended legal meaning and the current template. Enter the approved Kannada wording in the blank column; leave a note where legal review is needed.
2. Preserve every `{{token}}` exactly as written in compiler phrase templates. These tokens are replaced with case-specific values at document generation time.
3. Review the complete Kannada HTML variant as a rendered document, including page breaks, alignment, signature blocks, and the Kannada font. The completed variant must preserve every `data-field` key, every `optional-whereas` marker, the page structure and CSS, and the `lexdraft-iframe-height` and `lexdraft-scroll-to` preview hooks.
4. Record the exact active template version, reviewer, approval date, and approval reference. Approval of wording is required before the Kannada variant can be enabled.

## A. Fixed wording in the template

The English below is transcribed from the current Agreement of Sale HTML. Text inside square-bracket tokens represents an existing dynamic field and must remain a dynamic field in the Kannada HTML; it is not a request to translate a person's name, address, date, or other case value as fixed template text.

| Key | English source wording | Approved Kannada wording / reviewer notes |
|---|---|---|
| `title` | AGREEMENT OF SALE |  |
| `execution_lead_in` | THIS AGREEMENT OF SALE of the immovable property is made and executed at [executionCity], on this the [executionDate] By and BETWEEN: |  |
| `vendor_party_block` | [vendorSalutation] [vendorName] [vendorRelationPrefix] [vendorRelativeName], Aged about [vendorAge] years, [vendorAddress] |  |
| `vendor_definition` | Hereinafter called the VENDOR which term shall mean and include his successors, heirs, legal representatives, assignees, administrators, |  |
| `one_part_bridge` | e.t.c wherever the context so admits or demands on the ONE PART, IN FAVOUR OF: |  |
| `purchaser_party_block` | [purchaserSalutation] [purchaserName], [purchaserRelationPrefix] [purchaserRelativeName], Aged about [purchaserAge] years, [purchaserAddress] |  |
| `purchaser_definition` | Hereinafter called the PURCHASER Which term shall mean and include his successors, heirs, legal representatives, assignees, administrators, e.t.c wherever the context so admits or demands on the OTHER PART. |  |
| `payment_intro` | The Vendors have agreed to sell the schedule property to the purchaser for a total sale consideration of [totalSaleConsiderationText]. In consideration of the said agreement the purchaser has paid advance sale consideration of [advanceReceivedText] as follows:- |  |
| `fixed_whereas_recital` | WHEREAS, the Vendor in order to meet their legal necessities have offered to sell the schedule property. The purchaser has agreed to purchase the same. Hence this agreement of sale is entered into between the parties. With the following terms and conditions. |  |
| `operative_heading` | NOW, THIS AGREEMENT OF SALE WITNESSETH AS FOLLOWS: |  |
| `clause_1` | 1. The sale consideration has been fixed at [totalSaleConsiderationText] with the consent of both parties. |  |
| `clause_2` | 2. The Vendor has received a total sale consideration of [advanceReceivedText], as on the date of executing this agreement of sale, towards the earnest money as part performance of this contract as against the total sale consideration of [totalSaleConsiderationText]. |  |
| `clause_3` | 3. The Vendor hereby assures the purchaser that [vendorPronoun] has not conveyed the schedule property to anybody in any manner whatsoever, prior to this sale transaction nor they have been the parties or privy to any such acts, deeds or things and hereby undertake to keep the schedule property free from all encumbrances during the subsistence of this Agreement. |  |
| `clause_4` | 4. The Vendor further promises and assures that [vendorPronoun] has not entered into any agreement of sale in respect of the schedule property to any other person/s except to the purchaser by way of this agreement. [vendorPronounCapitalized] will further covenant that [vendorPronoun] will be going to sell the schedule property only to this purchaser. |  |
| `clause_5` | 5. The Vendor hereby assures the purchaser that the schedule property has been agreed to be sold to [purchaserPronoun] free from all encumbrances and in case if any, such encumbrances to be found before completing this Sale Transaction or subsequent to sale, such encumbrances shall be cleared off by the vendor at [vendorPronoun] own costs and expenses and shall execute the Absolute Sale Deed only after making the Schedule property free from all disputes, litigations and encumbrances if any. |  |
| `clause_6` | 6. Notwithstanding anything hereinabove contained, the purchasers have right to sue for specific performance of this Agreement of sale. |  |
| `clause_7` | 7. The Vendors further assures that the property is free from any dispute, attachment, minor claim, e.t.c. |  |
| `clause_8` | 8. The vendor do hereby agrees to execute the registered sale deed of the Schedule property on receipt of the Balance sale consideration only after [vendorPronoun] got the RTC and the mutation of the schedule property transferred in [vendorPronoun] name from the competent revenue authorities. The vendor further promises that [vendorPronoun] would intimate to the purchaser of [vendorPronoun] intention to execute the registered sale deed only after getting all the records ready for effective conveyance of the title of the schedule property. |  |
| `clause_9` | 9. The purchaser has agreed to get the sale deed registered at [purchaserPronoun] own expenses, paying the balance sale consideration within a week from the receipt of information from the Vendor, of [vendorPronoun] getting all the revenue entries of the Schedule property transferred in [vendorPronoun] name. |  |
| `clause_10` | 10. The Vendor agrees that in the event of failure on the part of the Purchaser to get the sale deed registered paying the balance sale consideration within a week from the date of intimation of [vendorPronoun] getting all the revenue records transferred in [vendorPronoun] name, the Vendor will terminate the agreement of sale and forfeit the advance amount. |  |
| `clause_11` | 11. In the event of the failure on the part of the Vendor to get the revenue records transferred in [vendorPronoun] name and to intimate the same to the purchaser within a reasonable time, the purchaser is at liberty to file a suit for specific performance of the contract. |  |
| `clause_12` | 12. Time is not the essence of the contract. |  |
| `schedule_heading` | SCHEDULE PROPERTY |  |
| `schedule_description_lead_in` | [scheduleDescription] — generated from the survey number, extent, village, hobli, taluk, and district fields; see Section B. |  |
| `boundary_east` | [boundaryEast] — Kannada fixed label for “East by: Land belonging to”; the boundary value remains a case field. |  |
| `boundary_west` | [boundaryWest] — Kannada fixed label for “West by: Land belonging to”; the boundary value remains a case field. |  |
| `boundary_north` | [boundaryNorth] — Kannada fixed label for “North by: Land belonging to”; the boundary value remains a case field. |  |
| `boundary_south` | [boundarySouthPrefix] [boundarySouthRemainder] — Kannada fixed label for “South by: Land belonging to”; the boundary value remains a case field. |  |
| `execution_witness_paragraph` | IN WITNESSETH WHEREOF, the parties herein have signed this agreement of sale on [executionDate], above written in the presence of witnesses at [executionCity]. |  |
| `witness_heading` | WITNESSES: |  |
| `vendor_signature_label` | VENDOR |  |
| `witness_1_and_2` | 1. [witness1Name] [witness1Address]; 2. [witness2Name] [witness2Address] |  |

### Optional title-history paragraphs

These are optional, user-supplied narrative fields rather than fixed legal text. Their insertion markers must remain in the Kannada HTML variant. Their case-specific contents follow the Phase 1 field policy and must not be hard-coded into the template.

| Marker that must remain unchanged | Content |
|---|---|
| `<!-- optional-whereas:propertyOwnershipNarrative -->` | Property ownership narrative (compiler supplies a fixed recital plus the property description when included; see `propertyOwnershipWhereas` in Section B). |
| `<!-- optional-whereas:titleAcquisitionNarrative -->` | User-entered title acquisition narrative |
| `<!-- optional-whereas:priorAgreementNarrative -->` | User-entered prior agreement narrative |
| `<!-- optional-whereas:extendedAgreementNarrative -->` | User-entered extended agreement narrative |
| `<!-- optional-whereas:familyAgreementNarrative -->` | User-entered family agreement narrative |
| `<!-- optional-whereas:successionNarrative -->` | User-entered succession narrative |
| `<!-- optional-whereas:freshAgreementNarrative -->` | User-entered fresh agreement narrative |
| `<!-- optional-whereas:additionalPaymentNarrative -->` | User-entered additional payment narrative |

## B. Compiler-generated Kannada phrase templates

Supply these as plain text templates in the approved content bundle. Keep every placeholder exactly unchanged, including spelling and braces. The application substitutes the corresponding generated or case-specific value for each token.

| Required key | English meaning / source | Required tokens | Approved Kannada phrase template / reviewer notes |
|---|---|---|---|
| `generatedText.amountText` | `{{amount}}` followed by `({{words}})` when amount words are present. In English the amount is formatted as `Rs. [number]/-`; the Kannada amount token is formatted as `₹ [number]/-`. | `{{amount}}`, `{{words}}` |  |
| `generatedText.scheduleDescription` | All the piece and parcel of land bearing Sy.No. `{{surveyNumber}}` measuring `{{extentDescription}}` situated at `{{village}}` Village, `{{hobli}}` Hobli, `{{taluk}}` Taluk, `{{district}}` District, which is bounded on: | `{{surveyNumber}}`, `{{extentDescription}}`, `{{village}}`, `{{hobli}}`, `{{taluk}}`, `{{district}}` |  |
| `generatedText.propertyOwnershipWhereas` | WHEREAS, the Vendor is the absolute owner and in physical possession of property bearing Sy.No. `{{surveyNumber}}`, measuring `{{extentDescription}}` of land, situated at `{{village}}` Village, `{{hobli}}` Hobli, `{{taluk}}` Taluk, `{{district}}` District, which is clearly described in the schedule to this Agreement. | `{{surveyNumber}}`, `{{extentDescription}}`, `{{village}}`, `{{hobli}}`, `{{taluk}}`, `{{district}}` |  |
| `generatedText.payments.cash` | `{{index}}`. `{{amount}}` (`{{words}}`) by way of cash. | `{{index}}`, `{{amount}}`, `{{words}}` |  |
| `generatedText.payments.cashWithDate` | `{{index}}`. `{{amount}}` (`{{words}}`) by way of cash on `{{date}}`. | `{{index}}`, `{{amount}}`, `{{words}}`, `{{date}}` |  |
| `generatedText.payments.cheque` | `{{index}}`. `{{amount}}` (`{{words}}`) through cheque bearing No. `{{instrument}}` dated `{{date}}` drawn on `{{bank}}`. | `{{index}}`, `{{amount}}`, `{{words}}`, `{{instrument}}`, `{{date}}`, `{{bank}}` |  |
| `generatedText.payments.dd` | `{{index}}`. `{{amount}}` (`{{words}}`) through Demand Draft bearing No. `{{instrument}}` dated `{{date}}` drawn on `{{bank}}`. | `{{index}}`, `{{amount}}`, `{{words}}`, `{{instrument}}`, `{{date}}`, `{{bank}}` |  |
| `generatedText.payments.neft` | `{{index}}`. `{{amount}}` (`{{words}}`) through RTGS/NEFT vide UTR No. `{{instrument}}` dated `{{date}}` remitted through `{{bank}}`. | `{{index}}`, `{{amount}}`, `{{words}}`, `{{instrument}}`, `{{date}}`, `{{bank}}` |  |

## C. Controlled party tokens

The application expects a Kannada replacement for each of these exact keys in `generatedText.controlledTokens`. These are fixed template choices, not user-entered party names.

| Exact key | Meaning / usage | Approved Kannada replacement / notes |
|---|---|---|
| `Sri.` | Salutation |  |
| `Smt.` | Salutation |  |
| `S/o` | Son of |  |
| `W/o` | Wife of |  |
| `D/o` | Daughter of |  |
| `C/o` | Care of |  |

## D. Delivery and approval checklist

- [ ] Every fixed wording row in Section A has approved Kannada wording or is explicitly not applicable.
- [ ] Every generated phrase in Section B is complete and contains all required tokens exactly as written.
- [ ] Every controlled token in Section C has an approved Kannada replacement.
- [ ] A complete Kannada HTML variant has been reviewed in context, with the same field keys, optional-WHEREAS markers, CSS/page geometry, and preview hooks as the source.
- [ ] The Kannada font, print layout, page breaks, all payment methods, optional narratives, boundaries, and signing blocks have been reviewed in a rendered document.
- [ ] The exact active template version and content approval metadata have been recorded.
- [ ] Legal/content owner approval is recorded below.

**Approved by:** ____________________________________  
**Role / organization:** ______________________________  
**Approval date:** ___________________________________  
**Approval reference or notes:** ______________________

> Implementation remains fail-closed until the approved Kannada HTML and phrase bundle are added under the exact active template version. Filling this worksheet alone does not enable Kannada generation.
