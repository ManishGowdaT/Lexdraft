# Agreement of Sale — Kannada Draft for Content Review

> **APPROVED FOR IMPLEMENTATION — VERSION 1.0.** After being asked to approve or correct this exact draft, the user replied `PROCEED` on 2026-09-22. That response is recorded as content-owner approval for implementation. No separate legal-counsel review is represented here. The text is now wired into the app's v1.0 Kannada preview bundle.

**Template:** Agreement of Sale (`tpl_agreement_of_sale`)  
**Source:** `src/templates/agreement-of-sale/agreement-of-sale.html` and compiler phrases in `src/utils/AgreementOfSaleCompiler.ts`  
**Template version:** confirm the active version before approving.  
**Review by:** ____________________  **Date:** ____________________

The square-bracket fields are dynamic values from the wizard and must remain placeholders in the localized template. Review the legal meaning, party terminology, grammar, and local usage before approval. In particular, the source English contains awkward or inconsistent wording; this draft follows its apparent intent, but the reviewer must confirm the intended meaning rather than treating the draft as a correction to the underlying agreement.

## 1. Fixed template wording — draft translation

| Key | English source / dynamic fields | Kannada draft — review required |
|---|---|---|
| `title` | AGREEMENT OF SALE | ಮಾರಾಟ ಒಪ್ಪಂದ |
| `execution_lead_in` | THIS AGREEMENT OF SALE of the immovable property is made and executed at [executionCity], on this the [executionDate] By and BETWEEN: | ಈ ಸ್ಥಿರಾಸ್ತಿಗೆ ಸಂಬಂಧಿಸಿದ ಈ ಮಾರಾಟ ಒಪ್ಪಂದವನ್ನು [executionDate] ರಂದು [executionCity] ಯಲ್ಲಿ ಕೆಳಕಂಡ ಪಕ್ಷಗಳ ನಡುವೆ ಮಾಡಿಕೊಳ್ಳಲಾಗಿದೆ: |
| `vendor_party_block` | [vendorSalutation] [vendorName] [vendorRelationPrefix] [vendorRelativeName], Aged about [vendorAge] years, [vendorAddress] | [vendorSalutation] [vendorName], [vendorRelationPrefix] [vendorRelativeName] ಅವರ [vendorAge] ವರ್ಷ ವಯಸ್ಸಿನವರು, ವಾಸಸ್ಥಳ: [vendorAddress] |
| `vendor_definition` | Hereinafter called the VENDOR which term shall mean and include his successors, heirs, legal representatives, assignees, administrators, | ಇನ್ನು ಮುಂದೆ “ಮಾರಾಟಗಾರ” ಎಂದು ಕರೆಯಲ್ಪಡುವ ಈ ಪದವು ಸಂದರ್ಭಕ್ಕೆ ಅನುಗುಣವಾಗಿ ಅವರ ಉತ್ತರಾಧಿಕಾರಿಗಳು, ವಾರಸುದಾರರು, ಕಾನೂನು ಪ್ರತಿನಿಧಿಗಳು, ಹಕ್ಕುಸ್ವೀಕರಿಸುವವರು ಮತ್ತು ನಿರ್ವಾಹಕರನ್ನೂ ಒಳಗೊಂಡಿರುತ್ತದೆ; |
| `one_part_bridge` | e.t.c wherever the context so admits or demands on the ONE PART, IN FAVOUR OF: | ಸಂದರ್ಭಾನುಸಾರ ಇತರರನ್ನೂ ಒಳಗೊಂಡು, ಒಂದು ಪಕ್ಷದವರಾಗಿ; ಇವರ ಪರವಾಗಿ: |
| `purchaser_party_block` | [purchaserSalutation] [purchaserName], [purchaserRelationPrefix] [purchaserRelativeName], Aged about [purchaserAge] years, [purchaserAddress] | [purchaserSalutation] [purchaserName], [purchaserRelationPrefix] [purchaserRelativeName] ಅವರ [purchaserAge] ವರ್ಷ ವಯಸ್ಸಿನವರು, ವಾಸಸ್ಥಳ: [purchaserAddress] |
| `purchaser_definition` | Hereinafter called the PURCHASER which term shall mean and include his successors, heirs, legal representatives, assignees, administrators, etc. on the OTHER PART. | ಇನ್ನು ಮುಂದೆ “ಖರೀದಿದಾರ” ಎಂದು ಕರೆಯಲ್ಪಡುವ ಈ ಪದವು ಸಂದರ್ಭಕ್ಕೆ ಅನುಗುಣವಾಗಿ ಅವರ ಉತ್ತರಾಧಿಕಾರಿಗಳು, ವಾರಸುದಾರರು, ಕಾನೂನು ಪ್ರತಿನಿಧಿಗಳು, ಹಕ್ಕುಸ್ವೀಕರಿಸುವವರು ಮತ್ತು ನಿರ್ವಾಹಕರನ್ನೂ ಒಳಗೊಂಡಿರುತ್ತದೆ; ಖರೀದಿದಾರರು ಇನ್ನೊಂದು ಪಕ್ಷದವರಾಗಿರುತ್ತಾರೆ. |
| `payment_intro` | The Vendors have agreed to sell the schedule property to the purchaser for a total sale consideration of [totalSaleConsiderationText]. In consideration of the said agreement the purchaser has paid advance sale consideration of [advanceReceivedText] as follows:- | ಅನುಸೂಚಿಯಲ್ಲಿ ವಿವರಿಸಿರುವ ಆಸ್ತಿಯನ್ನು [totalSaleConsiderationText] ಒಟ್ಟು ಮಾರಾಟದ ಪ್ರತಿಫಲಕ್ಕೆ ಖರೀದಿದಾರರಿಗೆ ಮಾರಾಟ ಮಾಡಲು ಮಾರಾಟಗಾರರು ಒಪ್ಪಿಕೊಂಡಿದ್ದಾರೆ. ಈ ಒಪ್ಪಂದದ ಅಂಗವಾಗಿ ಖರೀದಿದಾರರು [advanceReceivedText] ಮುಂಗಡ ಮಾರಾಟದ ಪ್ರತಿಫಲವನ್ನು ಕೆಳಕಂಡಂತೆ ಪಾವತಿಸಿದ್ದಾರೆ: |
| `fixed_whereas_recital` | WHEREAS, the Vendor, in order to meet their legal necessities, has offered to sell the schedule property. The purchaser has agreed to purchase the same. Hence this agreement of sale is entered into between the parties with the following terms and conditions. | ಯಾಕೆಂದರೆ, ತಮ್ಮ ಕಾನೂನುಬದ್ಧ ಅಗತ್ಯಗಳನ್ನು ಪೂರೈಸುವ ಸಲುವಾಗಿ ಮಾರಾಟಗಾರರು ಅನುಸೂಚಿಯಲ್ಲಿರುವ ಆಸ್ತಿಯನ್ನು ಮಾರಾಟ ಮಾಡಲು ಮುಂದಾಗಿದ್ದಾರೆ. ಖರೀದಿದಾರರು ಅದನ್ನು ಖರೀದಿಸಲು ಒಪ್ಪಿಕೊಂಡಿದ್ದಾರೆ. ಆದ್ದರಿಂದ, ಕೆಳಕಂಡ ಷರತ್ತುಗಳು ಮತ್ತು ನಿಬಂಧನೆಗಳಿಗೆ ಒಳಪಟ್ಟು ಈ ಮಾರಾಟ ಒಪ್ಪಂದವನ್ನು ಪಕ್ಷಗಳ ನಡುವೆ ಮಾಡಿಕೊಳ್ಳಲಾಗಿದೆ. |
| `operative_heading` | NOW, THIS AGREEMENT OF SALE WITNESSETH AS FOLLOWS: | ಈಗ, ಈ ಮಾರಾಟ ಒಪ್ಪಂದದ ಷರತ್ತುಗಳು ಹೀಗಿವೆ: |
| `clause_1` | 1. The sale consideration has been fixed at [totalSaleConsiderationText] with the consent of both parties. | 1. ಎರಡೂ ಪಕ್ಷಗಳ ಒಪ್ಪಿಗೆಯ ಮೇರೆಗೆ ಮಾರಾಟದ ಪ್ರತಿಫಲವನ್ನು [totalSaleConsiderationText] ಎಂದು ನಿಗದಿಪಡಿಸಲಾಗಿದೆ. |
| `clause_2` | 2. The Vendor has received a total sale consideration of [advanceReceivedText], as on the date of executing this agreement, towards earnest money as part performance of this contract against the total sale consideration of [totalSaleConsiderationText]. | 2. ಈ ಒಪ್ಪಂದವನ್ನು ಮಾಡಿಕೊಳ್ಳುವ ದಿನಾಂಕದಂದು, ಒಟ್ಟು ಮಾರಾಟದ ಪ್ರತಿಫಲವಾದ [totalSaleConsiderationText] ಕ್ಕೆ ಸಂಬಂಧಿಸಿದಂತೆ, ಈ ಒಪ್ಪಂದದ ಭಾಗಶಃ ಪಾಲನೆಯಾಗಿ ಮುಂಗಡ ಹಣದ ರೂಪದಲ್ಲಿ [advanceReceivedText] ಮೊತ್ತವನ್ನು ಮಾರಾಟಗಾರರು ಸ್ವೀಕರಿಸಿದ್ದಾರೆ. |
| `clause_3` | 3. The Vendor assures the purchaser that [vendorPronoun] has not conveyed the schedule property to anybody before this transaction and undertakes to keep it free from encumbrances while this Agreement is in force. | 3. ಈ ಮಾರಾಟ ವ್ಯವಹಾರಕ್ಕೂ ಮೊದಲು ಮಾರಾಟಗಾರರು ಅನುಸೂಚಿಯ ಆಸ್ತಿಯನ್ನು ಯಾವುದೇ ರೀತಿಯಲ್ಲಿ ಯಾರಿಗೂ ವರ್ಗಾಯಿಸಿಲ್ಲವೆಂದು ಖರೀದಿದಾರರಿಗೆ ಭರವಸೆ ನೀಡುತ್ತಾರೆ. ಈ ಒಪ್ಪಂದ ಜಾರಿಯಲ್ಲಿರುವ ಅವಧಿಯಲ್ಲಿ ಆಸ್ತಿಯನ್ನು ಎಲ್ಲಾ ಹೊಣೆಭಾರಗಳಿಂದ ಮುಕ್ತವಾಗಿಡುವುದಾಗಿ ಮಾರಾಟಗಾರರು ಈ ಮೂಲಕ ಒಪ್ಪಿಕೊಳ್ಳುತ್ತಾರೆ. |
| `clause_4` | 4. The Vendor assures the purchaser that [vendorPronoun] has not entered into another sale agreement for the schedule property and will sell it only to this purchaser. | 4. ಅನುಸೂಚಿಯ ಆಸ್ತಿಗೆ ಸಂಬಂಧಿಸಿದಂತೆ ಖರೀದಿದಾರರನ್ನು ಹೊರತುಪಡಿಸಿ ಬೇರೆ ಯಾರೊಂದಿಗೂ ಮಾರಾಟದ ಒಪ್ಪಂದ ಮಾಡಿಕೊಂಡಿಲ್ಲವೆಂದು ಮಾರಾಟಗಾರರು ಭರವಸೆ ನೀಡುತ್ತಾರೆ. ಈ ಆಸ್ತಿಯನ್ನು ಈ ಖರೀದಿದಾರರಿಗೆ ಮಾತ್ರ ಮಾರಾಟ ಮಾಡುವುದಾಗಿ ಮಾರಾಟಗಾರರು ಮತ್ತಷ್ಟು ಒಪ್ಪಿಕೊಳ್ಳುತ್ತಾರೆ. |
| `clause_5` | 5. The Vendor assures the purchaser that the schedule property is agreed to be sold free from encumbrances; any encumbrances found before or after sale shall be cleared by the Vendor at [vendorPronoun] own cost, and the Absolute Sale Deed shall be executed only after the property is free from disputes, litigation and encumbrances. | 5. ಅನುಸೂಚಿಯ ಆಸ್ತಿಯನ್ನು ಎಲ್ಲಾ ಹೊಣೆಭಾರಗಳಿಂದ ಮುಕ್ತವಾಗಿ ಮಾರಾಟ ಮಾಡಲು ಒಪ್ಪಿಕೊಂಡಿರುವುದಾಗಿ ಮಾರಾಟಗಾರರು ಖರೀದಿದಾರರಿಗೆ ಭರವಸೆ ನೀಡುತ್ತಾರೆ. ಮಾರಾಟ ಪೂರ್ಣಗೊಳ್ಳುವ ಮೊದಲು ಅಥವಾ ನಂತರ ಯಾವುದೇ ಹೊಣೆಭಾರ ಕಂಡುಬಂದರೆ, ಅದನ್ನು ಮಾರಾಟಗಾರರು ತಮ್ಮ ಸ್ವಂತ ವೆಚ್ಚದಲ್ಲಿ ನಿವಾರಿಸಬೇಕು. ಎಲ್ಲಾ ವಿವಾದಗಳು, ದಾವೆಗಳು ಮತ್ತು ಹೊಣೆಭಾರಗಳಿಂದ ಆಸ್ತಿ ಮುಕ್ತವಾದ ನಂತರವೇ ಅಂತಿಮ ಮಾರಾಟದ ದಸ್ತಾವೇಜನ್ನು ಮಾಡಿಕೊಡಬೇಕು. |
| `clause_6` | 6. Notwithstanding anything hereinabove contained, the purchasers have right to sue for specific performance of this Agreement of sale. | 6. ಮೇಲಿನ ಯಾವುದೇ ಅಂಶಗಳಿದ್ದರೂ, ಈ ಮಾರಾಟ ಒಪ್ಪಂದದ ನಿರ್ದಿಷ್ಟ ಜಾರಿಗಾಗಿ ನ್ಯಾಯಾಲಯದಲ್ಲಿ ದಾವೆ ಹೂಡುವ ಹಕ್ಕು ಖರೀದಿದಾರರಿಗೆ ಇರುತ್ತದೆ. |
| `clause_7` | 7. The Vendors further assure that the property is free from any dispute, attachment, minor claim, etc. | 7. ಆಸ್ತಿಯು ಯಾವುದೇ ವಿವಾದ, ಜಪ್ತಿ, ಸಣ್ಣಪುಟ್ಟ ಹಕ್ಕುದಾವೆ ಮುಂತಾದವುಗಳಿಂದ ಮುಕ್ತವಾಗಿದೆ ಎಂದು ಮಾರಾಟಗಾರರು ಮತ್ತಷ್ಟು ಭರವಸೆ ನೀಡುತ್ತಾರೆ. |
| `clause_8` | 8. The Vendor agrees to execute the registered sale deed after receiving the balance consideration and only after [vendorPronoun] obtains the RTC and mutation in [vendorPronoun] name from the competent revenue authorities; the Vendor will inform the purchaser when records are ready for conveyance. | 8. ಬಾಕಿ ಮಾರಾಟದ ಪ್ರತಿಫಲವನ್ನು ಸ್ವೀಕರಿಸಿದ ನಂತರ ಮತ್ತು ಸಂಬಂಧಪಟ್ಟ ಕಂದಾಯ ಅಧಿಕಾರಿಗಳಿಂದ RTC ಹಾಗೂ ಆಸ್ತಿಯ ಮ್ಯುಟೇಶನ್ ಅನ್ನು ಮಾರಾಟಗಾರರ ಹೆಸರಿಗೆ ವರ್ಗಾಯಿಸಿಕೊಂಡ ನಂತರವೇ ನೋಂದಾಯಿತ ಮಾರಾಟದ ದಸ್ತಾವೇಜನ್ನು ಮಾಡಿಕೊಡುವುದಾಗಿ ಮಾರಾಟಗಾರರು ಒಪ್ಪುತ್ತಾರೆ. ಆಸ್ತಿಯ ಹಕ್ಕು ವರ್ಗಾವಣೆಗೆ ಅಗತ್ಯವಾದ ಎಲ್ಲಾ ದಾಖಲೆಗಳು ಸಿದ್ಧವಾದ ನಂತರ ಮಾರಾಟದ ದಸ್ತಾವೇಜನ್ನು ಮಾಡಿಕೊಡುವ ತಮ್ಮ ಉದ್ದೇಶವನ್ನು ಖರೀದಿದಾರರಿಗೆ ತಿಳಿಸುವುದಾಗಿ ಮಾರಾಟಗಾರರು ಭರವಸೆ ನೀಡುತ್ತಾರೆ. |
| `clause_9` | 9. The purchaser will register the sale deed at [purchaserPronoun] own expense and pay the balance within one week after receiving notice that the Vendor has transferred the revenue entries into [vendorPronoun] name. | 9. ಮಾರಾಟದ ದಸ್ತಾವೇಜಿನ ನೋಂದಣಿಯನ್ನು ಖರೀದಿದಾರರು ತಮ್ಮ ಸ್ವಂತ ವೆಚ್ಚದಲ್ಲಿ ಮಾಡಿಸಬೇಕು. ಅನುಸೂಚಿಯ ಆಸ್ತಿಯ ಎಲ್ಲಾ ಕಂದಾಯ ದಾಖಲೆಗಳು ಮಾರಾಟಗಾರರ ಹೆಸರಿಗೆ ವರ್ಗಾಯಿಸಲ್ಪಟ್ಟಿವೆ ಎಂಬ ಮಾರಾಟಗಾರರ ಮಾಹಿತಿಯನ್ನು ಸ್ವೀಕರಿಸಿದ ಒಂದು ವಾರದೊಳಗೆ ಬಾಕಿ ಮಾರಾಟದ ಪ್ರತಿಫಲವನ್ನು ಪಾವತಿಸಬೇಕು. |
| `clause_10` | 10. If the Purchaser fails to register the sale deed and pay the balance within one week after notice that the revenue records have been transferred into the Vendor’s name, the Vendor may terminate this agreement and forfeit the advance. | 10. ಕಂದಾಯ ದಾಖಲೆಗಳು ತಮ್ಮ ಹೆಸರಿಗೆ ವರ್ಗಾಯಿಸಲ್ಪಟ್ಟಿರುವುದಾಗಿ ಮಾರಾಟಗಾರರು ತಿಳಿಸಿದ ದಿನಾಂಕದಿಂದ ಒಂದು ವಾರದೊಳಗೆ ಖರೀದಿದಾರರು ಮಾರಾಟದ ದಸ್ತಾವೇಜನ್ನು ನೋಂದಾಯಿಸಿ ಬಾಕಿ ಪ್ರತಿಫಲವನ್ನು ಪಾವತಿಸಲು ವಿಫಲರಾದರೆ, ಮಾರಾಟಗಾರರು ಈ ಒಪ್ಪಂದವನ್ನು ರದ್ದುಪಡಿಸಿ ಮುಂಗಡ ಮೊತ್ತವನ್ನು ಮುಟ್ಟುಗೋಲು ಹಾಕಿಕೊಳ್ಳಬಹುದು. |
| `clause_11` | 11. If the Vendor fails to transfer the revenue records into [vendorPronoun] name and inform the purchaser within a reasonable time, the purchaser may sue for specific performance. | 11. ಮಾರಾಟಗಾರರು ಸಮಂಜಸವಾದ ಅವಧಿಯೊಳಗೆ ಕಂದಾಯ ದಾಖಲೆಗಳನ್ನು ತಮ್ಮ ಹೆಸರಿಗೆ ವರ್ಗಾಯಿಸಿಕೊಳ್ಳಲು ಮತ್ತು ಆ ವಿಷಯವನ್ನು ಖರೀದಿದಾರರಿಗೆ ತಿಳಿಸಲು ವಿಫಲರಾದರೆ, ಒಪ್ಪಂದದ ನಿರ್ದಿಷ್ಟ ಜಾರಿಗಾಗಿ ದಾವೆ ಹೂಡುವ ಹಕ್ಕು ಖರೀದಿದಾರರಿಗೆ ಇರುತ್ತದೆ. |
| `clause_12` | 12. Time is not the essence of the contract. | 12. ಈ ಒಪ್ಪಂದದಲ್ಲಿ ಸಮಯವನ್ನು ಒಪ್ಪಂದದ ಅತ್ಯಾವಶ್ಯಕ ಷರತ್ತೆಂದು ಪರಿಗಣಿಸಲಾಗುವುದಿಲ್ಲ. |
| `schedule_heading` | SCHEDULE PROPERTY | ಆಸ್ತಿಯ ಅನುಸೂಚಿ |
| `boundary_east` | East by: Land belonging to [boundaryEast] | ಪೂರ್ವಕ್ಕೆ: [boundaryEast] ಅವರ ಜಮೀನು |
| `boundary_west` | West by: Land belonging to [boundaryWest] | ಪಶ್ಚಿಮಕ್ಕೆ: [boundaryWest] ಅವರ ಜಮೀನು |
| `boundary_north` | North by: Land belonging to [boundaryNorth] | ಉತ್ತರಕ್ಕೆ: [boundaryNorth] ಅವರ ಜಮೀನು |
| `boundary_south` | South by: Land belonging to [boundarySouth] | ದಕ್ಷಿಣಕ್ಕೆ: [boundarySouth] ಅವರ ಜಮೀನು |
| `execution_witness_paragraph` | IN WITNESSETH WHEREOF, the parties have signed this agreement on [executionDate] in the presence of witnesses at [executionCity]. | ಇದಕ್ಕೆ ಸಾಕ್ಷಿಯಾಗಿ, ಪಕ್ಷಗಳು ಮೇಲ್ಕಂಡ [executionDate] ರಂದು [executionCity] ಯಲ್ಲಿ ಸಾಕ್ಷಿಗಳ ಸಮ್ಮುಖದಲ್ಲಿ ಈ ಮಾರಾಟ ಒಪ್ಪಂದಕ್ಕೆ ಸಹಿ ಹಾಕಿದ್ದಾರೆ. |
| `witness_heading` | WITNESSES: | ಸಾಕ್ಷಿಗಳು: |
| `vendor_signature_label` | VENDOR | ಮಾರಾಟಗಾರ |
| `purchaser_signature_label` | PURCHASER | ಖರೀದಿದಾರ |
| `witness_1_and_2` | 1. [witness1Name] [witness1Address]; 2. [witness2Name] [witness2Address] | 1. [witness1Name] — [witness1Address]; 2. [witness2Name] — [witness2Address] |

## 2. Compiler-generated phrase templates — draft translation

Keep all `{{tokens}}` unchanged when approving. The application injects case-specific values into these positions.

| Key | Required tokens | Kannada draft — review required |
|---|---|---|
| `generatedText.amountText` | `{{amount}}`, `{{words}}` | `{{amount}} ({{words}})` |
| `generatedText.scheduleDescription` | `{{surveyNumber}}`, `{{extentDescription}}`, `{{village}}`, `{{hobli}}`, `{{taluk}}`, `{{district}}` | ಸರ್ವೇ ನಂ. {{surveyNumber}} ರಲ್ಲಿರುವ, {{extentDescription}} ವಿಸ್ತೀರ್ಣದ, {{village}} ಗ್ರಾಮ, {{hobli}} ಹೋಬಳಿ, {{taluk}} ತಾಲ್ಲೂಕು, {{district}} ಜಿಲ್ಲೆಯಲ್ಲಿ ಇರುವ ಎಲ್ಲಾ ತುಂಡು ಮತ್ತು ಭಾಗಗಳ ಜಮೀನು, ಇದರ ಗಡಿಗಳು ಹೀಗಿವೆ: |
| `generatedText.propertyOwnershipWhereas` | `{{surveyNumber}}`, `{{extentDescription}}`, `{{village}}`, `{{hobli}}`, `{{taluk}}`, `{{district}}` | ಯಾಕೆಂದರೆ, ಮಾರಾಟಗಾರರು ಸರ್ವೇ ನಂ. {{surveyNumber}} ರಲ್ಲಿರುವ {{extentDescription}} ವಿಸ್ತೀರ್ಣದ ಜಮೀನಿನ ಸಂಪೂರ್ಣ ಮಾಲೀಕರಾಗಿದ್ದು, ಅದರ ಸ್ವಾಧೀನದಲ್ಲಿದ್ದಾರೆ. ಈ ಜಮೀನು {{village}} ಗ್ರಾಮ, {{hobli}} ಹೋಬಳಿ, {{taluk}} ತಾಲ್ಲೂಕು, {{district}} ಜಿಲ್ಲೆಯಲ್ಲಿ ಇದ್ದು, ಈ ಒಪ್ಪಂದದ ಅನುಸೂಚಿಯಲ್ಲಿ ಸ್ಪಷ್ಟವಾಗಿ ವಿವರಿಸಲಾಗಿದೆ. |
| `generatedText.payments.cash` | `{{index}}`, `{{amount}}`, `{{words}}` | {{index}}. {{amount}} ({{words}}) ನಗದು ರೂಪದಲ್ಲಿ ಪಾವತಿಸಲಾಗಿದೆ. |
| `generatedText.payments.cashWithDate` | `{{index}}`, `{{amount}}`, `{{words}}`, `{{date}}` | {{index}}. {{amount}} ({{words}}) ಮೊತ್ತವನ್ನು {{date}} ರಂದು ನಗದು ರೂಪದಲ್ಲಿ ಪಾವತಿಸಲಾಗಿದೆ. |
| `generatedText.payments.cheque` | `{{index}}`, `{{amount}}`, `{{words}}`, `{{instrument}}`, `{{date}}`, `{{bank}}` | {{index}}. {{amount}} ({{words}}) ಮೊತ್ತವನ್ನು {{bank}} ಬ್ಯಾಂಕಿನ ಮೇಲೆ ಪಡೆದ, ಸಂಖ್ಯೆ {{instrument}} ರ ಚೆಕ್ ಮೂಲಕ {{date}} ರಂದು ಪಾವತಿಸಲಾಗಿದೆ. |
| `generatedText.payments.dd` | `{{index}}`, `{{amount}}`, `{{words}}`, `{{instrument}}`, `{{date}}`, `{{bank}}` | {{index}}. {{amount}} ({{words}}) ಮೊತ್ತವನ್ನು {{bank}} ಬ್ಯಾಂಕಿನಿಂದ ಪಡೆದ, ಸಂಖ್ಯೆ {{instrument}} ರ ಡಿಮ್ಯಾಂಡ್ ಡ್ರಾಫ್ಟ್ ಮೂಲಕ {{date}} ರಂದು ಪಾವತಿಸಲಾಗಿದೆ. |
| `generatedText.payments.neft` | `{{index}}`, `{{amount}}`, `{{words}}`, `{{instrument}}`, `{{date}}`, `{{bank}}` | {{index}}. {{amount}} ({{words}}) ಮೊತ್ತವನ್ನು {{bank}} ಮೂಲಕ RTGS/NEFT ವರ್ಗಾವಣೆಯಲ್ಲಿ, UTR ಸಂಖ್ಯೆ {{instrument}} ಬಳಸಿ {{date}} ರಂದು ಪಾವತಿಸಲಾಗಿದೆ. |

## 3. Controlled party tokens — draft

| Exact key | Kannada draft — review required |
|---|---|
| `Sri.` | ಶ್ರೀ |
| `Smt.` | ಶ್ರೀಮತಿ |
| `S/o` | ಅವರ ಮಗ |
| `W/o` | ಅವರ ಪತ್ನಿ |
| `D/o` | ಅವರ ಮಗಳು |
| `C/o` | ಅವರ ವಶಕ್ಕೆ |

## 4. Review needed before activation

- [ ] Confirm that each Kannada clause expresses the intended legal meaning of the English source. Review the source's singular/plural and vendor/purchaser inconsistencies, especially clauses 3–10.
- [ ] Confirm how the party blocks should express age, residence, relationship prefixes, and gender-neutral references.
- [ ] Confirm boundary wording: the source currently describes each boundary as “Land belonging to” a person/entity. If actual records use a different form, approve the exact wording and field presentation.
- [ ] Confirm Kannada terms for RTC, mutation, earnest money, encumbrance, forfeiture, and specific performance.
- [ ] Confirm whether the original clause 10 permits termination/forfeiture as drafted; do not rely on this draft as legal advice.
- [ ] Confirm the currency/amount-in-words convention and punctuation for each payment type.
- [ ] Record the exact active template version, reviewer, approval date, and approval reference.
- [ ] Review a rendered HTML/PDF after integration for Kannada glyphs, pagination, and alignment.

**Content owner decision:** ☐ Approve wording as written  ☐ Approve with edits attached  ☐ Reject and provide replacement text  
**Approved by:** ____________________  **Role:** ____________________  **Date:** ____________________  
**Reference / notes:** ______________________________________________________________

> The application resolves this approved wording for template version `1.0`. Kannada document saving still requires the shared field-translation snapshot to be complete. Any wording changes should be reviewed and published as a new template-content version.
