# LexDraft Agreement Document Review

**Review date:** 5 October 2026  
**Repository:** `C:\Users\Manish gowda\OneDrive\Desktop\LexDraft`  
**Disposition:** Review only. No agreement or application source document was modified.

## Executive findings

The repository contains one principal Agreement of Sale source template in English and Kannada, one Special Power of Attorney master, one Release Deed master, and a large set of PDF exports and generated samples. The most consequential findings are:

1. The Agreement of Sale example has an unreconciled payment history: the listed receipts total ₹18,00,000 before the 5 March 2020 receipt, or ₹21,00,000 including it, while the recitals state ₹20,50,000 and clause 2 states ₹23,50,000. The difference is ₹2,50,000. A source ledger/receipts are needed to determine the correct amount.
2. Sale-agreement PDFs show repeated vendor identity/address blocks and highlighted/red live-field values in the rendered document. One generated copy has an extra `And i` after the vendor address. Another carries a 17 September 2026 execution date in the opening but retains 2020 transaction and signature dates.
3. The residential lease PDFs contain incomplete property/notice addresses, inconsistent party names between the opening and signature blocks, and variable rent/deposit/frequency entries that need confirmation against instructions. One lease is weekly and another daily; another starts the lease one day after its stated agreement date. Six lease copies do not state a security deposit.
4. The Release Deed master contains blank execution date, area, and witness fields, spelling/grammar errors, conflicting case numbers, and recitals about a pending appeal alongside an unqualified “free from litigation” representation. These are material legal-review items.
5. The Special Power of Attorney contains a second, unfilled case recital, blank property schedule fields, broad compromise/withdrawal/receipt powers, and an age inconsistency with a possibly related Agreement of Sale. Confirm whether they concern the same principal before relying on the cross-document comparison.
6. The commercial-lease exports visibly retain unresolved tokens and have filled values detached from the corresponding labels. They are not ready for signing.
7. **74 PDF master exports could not be parsed** because their PDF streams are truncated or malformed. Their content cannot be certified by this review and must be regenerated from authoritative source documents before use.

This is a document-quality and consistency review, not legal advice, title verification, factual verification, or an opinion on enforceability. Legal questions are marked for an appropriately qualified lawyer in the applicable jurisdiction. Proposed changes are phrased as corrections to verify; this report does not supply missing facts.

## Scope and review method

- Reviewed the agreement-related source files `src/templates/agreement-of-sale/agreement-of-sale.html` and `src/templates/agreement-of-sale/agreement-of-sale.kn.html`.
- Audited all **453 PDFs under `server/exports` and `server/assets`** using PDF text extraction, page counts, normalized-text grouping, and cross-copy comparison. There were **39 distinct extracted text payloads** across repeated template/master/masked copies and generated documents. All readable payloads were inspected for names, dates, numeric values, unresolved tokens, clause text, and obvious text/formatting defects.
- Rendered representative Agreement of Sale, residential lease, Release Deed, and commercial lease pages to inspect visible layout and field rendering. Repeated files with identical text were checked as copies; unique generated values were compared individually.
- Found **74 malformed master PDFs** (`PdfStreamError` / incomplete streams), which could not be text-reviewed. They are identified in Appendix D.
- Excluded database/implementation guides, architecture and client-plan PDFs, dependency sample PDFs, and temporary diagnostic output from agreement review. These are not agreement documents. The excluded DOCX at repository root is a database restore guide.

**Review limitation:** layout was visually inspected on representative outputs from each readable document family, not by rendering every byte-identical export separately. Extractable text for every app PDF was inventoried. The 74 malformed files remain unreviewable until valid originals are supplied or regenerated. The repository alone does not establish which mock values are real client data or which version is authoritative.

## Findings

### A. Agreement of Sale - source template and generated copies

**Source:** `src/templates/agreement-of-sale/agreement-of-sale.html` (English) and `src/templates/agreement-of-sale/agreement-of-sale.kn.html` (Kannada).  
**Generated copy family:** the five identical full-text copies listed under Finding A2, plus the individual variants listed in A3-A5.

| ID | Location | Issue | Suggested correction / verification |
|---|---|---|---|
| A1 | English HTML, lines 100-104, 125-126, 136-148; also generated Agreement of Sale text, pp. 1 and clause pages | Grammar and party-number/gender changes across the same contract: singular female “Vendor” is followed by “his successors,” “their legal necessities,” “nor they,” “hereby undertake,” plural “Vendors”/“purchasers,” and singular “Vendor further assures.” “e.t.c.” is nonstandard; clause 8 has “vendor do hereby agrees”; clause 6 uses “purchasers” although one purchaser is named. | Have counsel/editor choose consistent defined terms for one or multiple vendors/purchasers; use neutral successors/representatives language and make every verb agree with the defined party. Replace “e.t.c.” with a precise defined list or delete it. Do not select gender or party count without checking the intended parties. |
| A2 | `server/exports/document_097a4772-dce1-40d0-a102-6d0615f77203_v1.pdf`, `document_134985cd-e6c8-4da9-9484-f37e2e52b140_v1.pdf`, `document_57fa11b9-cbfb-4a2c-ab59-fbb4b0ed5cfc_v1.pdf`, `document_59c92305-3bd7-437c-a759-20af651c1291_v1.pdf`, `document_98031159-1841-4b7b-9fd2-52926e251528_v1.pdf`; p. 1 | The vendor name, relationship, age, and address appear three times in the rendered opening of the representative PDF. The blocks include a full version and two repeated line-wrapped versions. The page is crowded and appears as an unfinalized field/overlay output. | Keep one authoritative party block and regenerate the PDF from the final source. Check the HTML-to-PDF field insertion path and final rendering before execution. |
| A3 | Same five documents; recitals and clause 2, approx. pp. 2-6 | Arithmetic conflict: 2015 receipts itemized as ₹7,25,000 + four cheques of ₹50,000 + ₹25,000 + ₹50,000 cash = **₹10,00,000**. The two later cheques are ₹5,00,000 + ₹3,00,000, producing ₹18,00,000, not the stated ₹20,50,000. Adding the 5 March 2020 cheque of ₹3,00,000 gives ₹21,00,000, not clause 2’s ₹23,50,000. | Reconcile every receipt to bank/cash records and the prior agreements. Then update the recital, consideration clause, and balance amount consistently. Do not assume that the missing ₹2,50,000 was paid. The outstanding amount is unresolved: it would differ by ₹2,50,000 depending on the verified advance. |
| A4 | `server/exports/document_3964fdd1-9d95-48f3-9400-9020a60f2215_v1.pdf`; opening date, recitals, receipt narrative, signature paragraph | The opening shows `2026-09-17`, while recitals reference 2015 agreements, the latest receipt is dated 05.03.2020, and the signature paragraph says 5 March 2020. ISO format is also inconsistent with the spelled-out date elsewhere. | Confirm the actual execution date and whether this is a historical agreement or a later re-execution. Use one verified date consistently in the opening and execution block; keep historical dates clearly described as historical. |
| A5 | `server/exports/document_05ddcf46-187b-4fa6-ab64-87d9f0efa5a5_v1.pdf`; p. 1 | Stray text `And i` follows the vendor address. This is an incomplete insertion or field artifact. | Remove only after confirming it is not part of a source field; regenerate and visually inspect the page. |
| A6 | Generated sale copies above; execution block, final page (p. 9 in the representative 9-page file) | Witness section is incomplete (`WITNESSES: 1 VENDOR 2.`) and does not provide clear witness names/signature lines. The vendor is placed on the witness line. | Confirm required execution formalities with local counsel and provide separate, correctly labelled party and witness signature blocks. |
| A7 | English HTML, line 126; generated Agreement of Sale, operative heading | `NOW,THISAGREEMENTOFSALEWITNESSETHAS FOLLOWS` is fused together and missing normal word spacing. | Use a readable heading, for example “NOW THIS AGREEMENT OF SALE WITNESSES AS FOLLOWS:” after editorial/legal approval. |
| A8 | English HTML, clauses 3-5, 8-11 (lines 136-157); generated sale copy | The wording states both that no prior conveyance/encumbrance exists and that the vendor must clear encumbrances found before or after sale; the document separately recites title history and the predecessor’s prior agreement. This creates a factual/title issue, not just a grammar issue. Clause 5 says “subsequent to sale” while also requiring a sale deed only after clearance. | Have conveyancing counsel reconcile representations with the actual title search and predecessor agreements. Define which party bears which liabilities and at what point; do not leave inconsistent blanket assurances. |
| A9 | English HTML, clauses 9-12 (lines 154-160); generated sale copy | Clauses 9-10 require registration/payment within one week after notice and allow termination/forfeiture; clause 11 allows a “reasonable time” for the vendor; clause 12 states time is not of the essence. These timing/remedy provisions do not clearly fit together. | Counsel should define a single trigger, objective notice method, cure/extension rules, consequences, and how clause 12 interacts with the one-week deadline and forfeiture. |
| A10 | Generated copies, purchaser/vendor identity and schedule | Typographical anomalies include `Benglauru`, `agrement`, `interms`, `IN WITNESSETH WHEREOF`, uneven punctuation/capitalization, and “South by: Land belonging to / Byrahanumaiah” split awkwardly. The address and boundary values are identity/title-critical. | Verify every proper noun and boundary against government/title records; then correct spelling/punctuation and keep each boundary as one clear line. Do not silently normalize place names. |
| A11 | Generated copies, p. 1 and schedule/execution pages | Red-highlighted variable fields print in the exported PDF, and long field values wrap irregularly. Red indicates a live/active field rather than neutral final agreement text. | Remove preview/editing highlights from final output and reflow dynamic values. Verify final print/PDF render in black, without duplicate overlays or clipped lines. |
| A12 | English HTML, line 172; Kannada HTML, line 172; generated execution block | “IN WITNESSETH WHEREOF” is grammatically malformed. The source requires witness content via `<!-- agreement-witnesses -->`; generated copies do not show complete witness information. | Correct the execution formula and confirm the witness renderer actually inserts required details. Have a native legal-language reviewer verify the Kannada equivalent and legal equivalence; this review did not certify Kannada legal translation. |

### B. Residential Rental Agreements - 16 sealed exports

These PDFs use variants of the same residential lease. The report treats their names/amounts as unverified input values, not proven factual mistakes. **Do not normalize or substitute values without the original instructions and party confirmation.**

| PDF | Opening parties and date | Notable entry requiring confirmation |
|---|---|---|
| `doc_0b510b8a-4955-4c58-99ee-de5852067de8_sealed.pdf` | Manish / Manish; 18 Aug 2026 | Property is `bengaluruuigyu`; rent ₹10,000/month; deposit ₹1,000; names/signatures differ (`manish`, `Manishgth`). |
| `doc_48d791d3-0287-43f7-8395-ffd03ab47a2d_sealed.pdf` | mansio / Manish; 19 Aug 2026 | Property `bengalur`; rent/deposit ₹1,000/month; signature names `mnaish` and `ManishGOWDAT` do not match opening names. |
| `doc_51511fdc-db5f-4937-a0e0-6d107c345823_sealed.pdf` | Manish / Gowda T; 27 Aug 2026 | Rent ₹1,019/month and deposit ₹10,000; execution block names Manish for both parties. |
| `doc_59271e59-41fd-4354-9664-9e4b5bf66270_sealed.pdf` | Manish Gowda T / Bheem and veer; dated 3 Sep 2026 | Term commences 4 Sep (one day after agreement date) and ends 31 Jul 2027. Tenant is two named people but signature list shows Bheem, not Veer; Ramesh appears as guarantor. Confirm who is tenant, guarantor, and signer. |
| `doc_5b2de312-17f8-4bac-9dbc-f2cca7dcef63_sealed.pdf` | ManishGowdaT / ManishGowdaT; 24 Aug 2026 | Rent ₹989/month; deposit ₹1,000; signature block uses Manish and ManishGowdaT. |
| `doc_5e3155ee-2368-4b60-bf47-dbfb990fb5ac_sealed.pdf` | ManishGOWDAT / Manish; 18 Aug 2026 | Signature names Manish / ManishGowdaT differ from opening party spellings. |
| `doc_62b9629a-43f5-44da-b457-c6a84e60e296_sealed.pdf` | Manish / MANISH; 27 Aug 2026 | No security-deposit clause found; tenant signature is VEER, not MANISH. Alternate “Demised Premises/Schedule A” form. |
| `doc_8e21c263-13bd-43f5-abb7-b0299f527143_sealed.pdf` | Manish Gowda T / Manish; 18 Aug 2026 | Signature list adds `meha` as co-signer and shows ManishGowdaT; roles/names differ from opening. |
| `doc_95a6032d-b794-4818-bb76-ed0d639335cc_sealed.pdf` | wdw / Aarav Mehta; 15 Sep 2026 | Property `dwd`; rent ₹16/month; no deposit clause; signature area explicitly says `DEMO / MOCK Aadhaar e-Sign` and shows only client/Aarav. Not an execution-ready lease. |
| `doc_969c43f1-6484-4236-8a67-baa9df53cb1f_sealed.pdf` | ManishGowdat / Manish; 18 Aug 2026 | Signature names Manish / Manishtg differ from opening parties. |
| `doc_ada30c00-ddee-4f45-974b-fcc4330910b9_sealed.pdf` | Manish GOD T / Gowda T T; 1 Sep 2026 | Rent ₹10,000 **per week**; signature names Manish / Gowda T; landlord notice name is Manish. Confirm exact legal names and rent period. |
| `doc_b144130b-ecb3-470a-8e39-2aa78673ecb5_sealed.pdf` | Manish / VEER; 27 Aug 2026 | No deposit clause found; case/style variants in signer name (Veer); verify full legal name and whether no deposit is intended. |
| `doc_b60e0f79-896f-46c2-a4dc-e08141fa7785_sealed.pdf` | Manish / ManishGowdaT; 24 Aug 2026 | Rent ₹1,000/month; deposit ₹231; signature block lists parties in reverse order. Confirm unusual amount and role/name order. |
| `doc_b89af012-cba7-4da1-abf4-aec528dd580f_sealed.pdf` | Manish / Manish; 18 Aug 2026 | Signature entries `Manih` / `ManishGOWDAT` differ; the same name is used for landlord and tenant. Confirm whether parties are distinct and spelling is intentional. |
| `doc_baf85087-0d8b-451d-8bfe-9025edfd2340_sealed.pdf` | Manish Gowda T / BHEEM TG; 2 Sep 2026 | Rent ₹10,000 **per day**; payment due clause also says “each and every day”; no deposit clause. Confirm unit, due date, and whether the amount is intended. |
| `doc_eba8392c-2f27-455e-bd2c-e15064a8f01e_sealed.pdf` | manish / Manish; 27 Aug 2026 | Rent ₹1,000/month; no deposit clause; same first name for both parties; verify distinct legal identities. |

| ID | Common / per-file location | Issue | Suggested correction / verification |
|---|---|---|---|
| B1 | All 16 leases, clause 1, pp. 1-2 | The premises identification is only a city/locality for most documents; some values are malformed strings (`bengaluruuigyu`, `bengalur`, `dwd`). A residential lease needs an unambiguous premises description. | Insert the complete, verified premises address and any unit/door/site or other identifier needed to distinguish it. Do not infer a street or postal code from “Bengaluru.” |
| B2 | All 16 leases, clauses 30-31, pp. 4-6 depending on version | Tenant post-termination address is blank (`___________`) in the exports other than one containing only “Bengaluru.” Landlord notice address is blank; clause 11 routes rent to the Landlord’s address but no complete address is supplied. | Complete each notice address or explicitly state the agreed service method and address. Confirm before signing; do not leave underscores or city-only values. |
| B3 | See table above; opening and execution pages | Party spelling/identity and signature names conflict in multiple leases. Some signatures are attributed to a different person or appear in reversed landlord/tenant order. | Reconcile each opening name, defined role, notice name, and signature name to identity documents and execution records. Use consistent full legal names and roles; verify whether extra signers are tenants, guarantors, witnesses, or co-signers. |
| B4 | All lease variants, clauses 6-11, pp. 1-2 | Most periods run for 330 days, but no rationale or express months/days term is stated. The 3 Sep lease starts on 4 Sep. Rent varies across versions from ₹16/₹989/₹1,000/₹1,019/₹10,000 monthly to ₹10,000 weekly or daily. The rent-frequency unit and due date must be checked for each individual lease. | Confirm commencement/expiry, rent amount and unit, first due date, recurring schedule, payment destination/method, and proration against the parties’ instructions. For the weekly/daily versions, define what “on or before the 5th of each and every week/day” means. |
| B5 | `doc_0b510...`, `doc_48d...`, `doc_515...`, `doc_592...`, `doc_5b2...`, `doc_5e315...`, `doc_8e21...`, `doc_969...`, `doc_b60...`, `doc_b89...`; clause 10 | Deposit entries are materially variable (₹231, ₹1,000, ₹10,000) relative to their rent entries. Six other versions do not contain a deposit clause: `doc_62b...`, `doc_95a...`, `doc_ada30...`, `doc_b144...`, `doc_baf...`, `doc_eba...`. The variation may be intended; the documents do not say “no deposit” when no clause is present. | Confirm each deposit amount, whether it is refundable, any deductions/return deadline, and whether a no-deposit arrangement is intentional. Do not standardize the amounts based on the other test leases. |
| B6 | Monthly and nonmonthly versions, rent clauses 8-11 | Payment wording says “on or before the 5th of each and every [month/week/day]” and combines “cheque, cash” without clearly stating a mutually selected payment method or receipt evidence. The daily/weekly rent versions make the “5th” trigger especially unclear. | State one due date/schedule and permitted method(s), identify where payment is made, and specify receipt/late-payment treatment after checking the agreed commercial terms. |
| B7 | Lease clauses 7, 14-16, 20-21, 40-43; pages vary by form | “The Act” is capitalized but not defined. Termination after any breach and “at least one month” rent default is broad. Clause 20 makes all maintenance the tenant’s responsibility while clause 21 assigns major repairs to the landlord without a clear boundary. Clauses 40-41 contain broad indemnity and personal injury/death/property liability waivers. | Local counsel should identify the applicable statute, align termination and notice/cure provisions with it, allocate repair responsibilities, and review the indemnity/liability language for the intended tenancy. Do not assume these provisions are enforceable as drafted. |
| B8 | `doc_ada30...`; clauses 8-11 | Weekly rent is paired with a weekly payment trigger, but “5th of each and every week” is not a clear weekly due-day. | Name the weekday or other objective weekly due date, and confirm the weekly amount and start/end proration. |
| B9 | `doc_baf850...`; clauses 10-11 | ₹10,000 per day is paired with “5th of each and every day”; the expression does not provide an intelligible daily due date. No deposit clause appears. | Confirm daily pricing and the intended billing interval/payment date, state explicitly whether deposit is zero or omitted, and confirm that this daily arrangement is intentional. |
| B10 | `doc_ada30...`; opening party block, clause 30-31, execution block | Landlord appears as `Manish GOD T` / notice name `Manish` / signer `Manish`; tenant appears as `Gowda T T` / notice name `Gowda T.` / signer `Gowda T`. | Confirm whether shortened names are the correct legal names or only display/signature labels. Make identities consistent across opening, notices, and signatures. |
| B11 | `doc_59271...`; parties/signatures and clauses 6-7 | The tenant is “Bheem and veer,” but only Bheem appears as tenant signer; Ramesh is additionally labelled guarantor. The lease starts one day after the date on its face. | Confirm all parties and capacities, add each required signature block, and clarify the intended commencement date. |
| B12 | `doc_0b510...`, `doc_48d...`, `doc_515...`, `doc_5b2...`, `doc_5e315...`, `doc_62b...`, `doc_8e21...`, `doc_95a...`, `doc_969...`, `doc_ada30...`, `doc_b144...`, `doc_b60...`, `doc_b89...`, `doc_baf...`, `doc_eba...`; clause 37 | Standard form says singular/plural and masculine/feminine words include each other, but the actual identified party/signature mismatches and malformed values remain unresolved. A broad interpretation clause does not fix an uncertain identity or capacity. | Correct the specific names, number, and role fields; do not rely on clause 37 to cure those inconsistencies. |
| B13 | All lease copies; clause 8/19 and clauses 26-27 | Subletting is prohibited in clause 8 and again in clause 19, with different scope and remedies; clause 27 permits lock/key charges and administrative fees without amount/limits. | Consolidate overlapping rules and specify the agreed process and any charge basis after legal review. |
| B14 | All lease copies; clauses 9, 20-21, 26 | Painting deduction cap appears in some copies, but a security deposit may be missing or much smaller; repair/maintenance and end-of-term surrender provisions overlap. | Align painting/damage deductions with the confirmed deposit and wear-and-tear/repair provisions; state how any deduction is documented and returned. |
| B15 | `doc_95a...`; final page | `DEMO / MOCK Aadhaar e-Sign` is printed, and the landlord’s signature is absent. This is a demonstration artifact and not a fully signed agreement. | Replace with the approved production signature process and obtain every required party signature before treating as executed. |
| B16 | All versions, general provisions; clause 41 | Clause 41 purports to exclude liability for personal injury/death and property loss in very broad terms; clause 40 imposes broad surviving indemnity. | Counsel should review scope, mutuality, exclusions, statutory constraints, and consumer/tenancy consequences before use. |

### C. Release Deed

**Source/master:** `server/exports/template_b5957e1d-afe2-4b20-9d3f-12f5c6909d05_master.pdf` (same content as `server/assets/special_power_of_attorney_v1_master.pdf` is not applicable; the asset is a different instrument). Related short/template exports include the files grouped in Appendix C.  
**Generated test copy:** `server/exports/doc_f05ac708-0575-417c-9f79-90afd2518835_sealed.pdf` and partial `server/exports/document_2bbba919-4955-4f13-9b16-f581921e942c_v1.pdf`.

| ID | Location | Issue | Suggested correction / verification |
|---|---|---|---|
| C1 | Master, opening and Schedule Property, pp. 1 and 3 | Execution day is blank (`______` / `___.11.2019`) and built-up area is blank (`___ sqft`) both in the title recital and schedule. Witness names/signatures are blank. | Verify and complete date, built-up area, witnesses, and execution details from authoritative records before execution. If a field is intentionally inapplicable, state that expressly after counsel approval rather than leaving an unexplained blank. |
| C2 | Master, recitals, pp. 1-2 | Case numbers conflict: the gift-deed suit is identified as O.S. No. 2302/2012, but the appeal recital says the challenged decree was in O.S. No. 2302/2018; later recital returns to O.S. No. 2302/2012. | Verify the case number and procedural history from certified court records and correct every reference consistently. |
| C3 | Master, recitals, pp. 1-2 and 3 | Recitals say a related appeal is pending in the Karnataka High Court, but a later recital/declaration and clause 4 state the schedule property is free of all litigation/encumbrances. | Counsel must reconcile the pending proceedings and settlement status with the no-litigation representation and identify whether any stay, consent order, registration, or release condition remains. |
| C4 | Master, recitals and Schedule Property, pp. 1-3 | The instrument discusses two properties: the Kumaraswamy Layout site/house (site 1133, 40 ft × 25 ft) and the Girinagar property (house 62). It gives a life interest/possible later 1/3 shares in the latter in exchange for releasing rights in the former, but does not clearly set out the reciprocal grant, exact beneficiaries, share fractions, conditions, and timing in operative clauses. | Have conveyancing/settlement counsel identify both parcels unambiguously, reconcile title/municipal identifiers, state each grant/release and the exact life-interest/remainder rights, and align recitals with operative clauses and court settlement documents. |
| C5 | Master, title history, pp. 1-2 | Title chain references a 1989 BDA sale deed, inheritance, a 2011 gift deed, O.S. No. 2302/2012 and RFA No. 856/2018. The text appears to describe the scheduled Kumaraswamy property and a separate Girinagar property in the same narrative. | Verify every instrument number, date, volume/page, property number and party against certified title/court records. A document-only review cannot establish ownership or the current status of the litigation. |
| C6 | Master, recitals and clauses 1-8 | Grammar/spelling defects include `relesee`, `in lieue`, `WITNESSTH`, `decl ares`, `relasors`, `relasee`, `R eleasee`, “release is at liberty,” “shall hereafter has acquired,” “Releasors does further undertakes,” inconsistent “releasee/releasor(s)” and “khatadhar/khatha.” | Copyedit after the parties/rights are resolved. Preserve established local property terms only if verified and consistently defined. |
| C7 | Master, title recital and Schedule Property | Site 1133 dimensions are given, but total built-up area is blank; house description says ground, first and a portion of second floor, while the earlier recital says ground, first and second floor. | Verify actual floor configuration and built-up area from approved/property records and align both descriptions. |
| C8 | Master, recital on maintenance; recital/clauses 1-8 | Maintenance of ₹5,000 per month “till her life time” is recited, but operative terms do not specify payment date, mode, escalation, default/continuation, or whether it is secured. | Confirm intended terms and whether they belong in the operative section; counsel to draft them without changing the agreed ₹5,000 amount. |
| C9 | Master, clauses 1-8 | Recitals say there is no further consideration and describe reciprocal property rights; clause 1 refers to consideration “thereof,” but the operative consideration/reciprocal rights are not fully specified. Clause 8 also asserts physical possession/key delivery. | Counsel should clearly state consideration/reciprocal covenants and verify possession was actually delivered. Do not treat a recital alone as proof of delivery. |
| C10 | `doc_f05ac708-0575-417c-9f79-90afd2518835_sealed.pdf`; pp. 1-3 | Generated test copy uses strings such as `sdws dwdwwd`, `wd`, single-letter boundaries, ages 4 and 5, and includes a separate e-sign statement after the deed’s own witness block. These are not credible complete party/property data. | Mark as test-only and prevent distribution/signing. Replace every field only from verified source data and confirm e-sign roles and execution process. |
| C11 | `document_2bbba919-4955-4f13-9b16-f581921e942c_v1.pdf`; page 1 | PDF contains a repeated first-page/partial Release Deed text and stops before the operative clauses and schedule. It is not a complete deed. | Regenerate from a complete source and verify page count, clause sequence, schedule and signature pages before use. |
| C12 | Master and related forms | The draft says the 1st Releasor releases physical possession, later says all Releasors have already relinquished possession, and clause 8 states actual delivery of the house key. These statements need factual confirmation. | Confirm who possessed which property and when possession/key delivery occurred; state one accurate sequence and avoid a present-tense assertion if not true. |

### D. Special Power of Attorney

**File:** `server/assets/special_power_of_attorney_v1_master.pdf`; duplicate export `server/exports/template_5ac79b64-0eda-5d63-83b7-4a6bac529cba_master.pdf`.

| ID | Location | Issue | Suggested correction / verification |
|---|---|---|---|
| D1 | Opening and duplicate recital, pp. 1-2 | The instrument first identifies principal Govindappa, attorney Rahul, Appeal 6/2018-19 and JDLR. It then inserts a second blank recital: `Day of at . Whereas, has filed an Appeal no. before the...`. This leaves a visibly incomplete competing appointment/case narrative. | Remove the unused duplicate recital or populate it only if it is a distinct intended matter, after confirming with the principal and counsel. |
| D2 | Schedule, pp. 2-3 | Two property schedule blocks have blank property number, measurement, and all four boundaries. The powers then concern court proceedings, but the schedule does not identify the property/case link. | Confirm whether property authority is needed for this mandate; complete or remove schedule blocks in line with the actual authority. Do not invent parcel details. |
| D3 | Clauses 2-10, pp. 1-2 | Powers include compromising/settling the appeal, executing compromise agreement, giving evidence, receiving compensation, compounding/withdrawing cases, and appearing in civil, tribunal or criminal matters. These are broad and may exceed the intended limited appeal representation. | Principal and local counsel should confirm scope, matter limits, exclusions, duration, delegation, revocation and any special signing/settlement authority. Do not broaden authority by default. |
| D4 | Throughout | Grammar/spelling defects include `all date of hearing`, `pre occupation`, `law full`, `to produced documents`, “As My Attorney,” inconsistent “authorised/authorized,” “In witnesses whereof,” and “Day month and year.” | Proofread and standardize after confirming the intended legal powers and local form requirements. |
| D5 | Stamp-duty recital, p. 3 | It asserts stamp duty under Article 41(f) of the Karnataka Stamp Act, 1957. This review did not verify applicability, amount, execution requirements, or whether this form is acceptable for the stated powers. | Have Karnataka counsel/notary/registration professional confirm the applicable instrument classification and stamp/execution requirements for the actual transaction. |
| D6 | Cross-document comparison with Agreement of Sale | If this principal is the same Sri T. Govindappa (same father and Madavara/Dasanapura address), the SPA says age 58 on 21 Jun 2018, while the Agreement of Sale says age 56 on 5 Mar 2020. That age would not increase consistently. | First confirm whether these are the same individual and whether either age is a data-entry error; verify against identity records. Do not infer a corrected age. |

### E. Commercial Lease Agreement exports

**Demo:** `server/exports/demo_commercial_lease_final.pdf`.  
**Placeholder export group 1 (12 PDFs):** `doc_052042d1-4d82-4efc-a830-724d7c182c08_final.pdf`, `doc_10a39f2f-f7ce-4bea-abf4-2aaa31e30a6b_final.pdf`, `doc_25fd8fdb-93f7-4739-823c-6da960ee4937_final.pdf`, `doc_4e969194-0679-4412-8b74-162410e74b33_final.pdf`, `doc_5e57928f-d9bc-4307-8699-01110e3a326e_final.pdf`, `doc_af017946-318a-4c82-918a-b1d045e63aea_final.pdf`, `doc_b1dc94c9-f786-4314-aae9-35e192469552_final.pdf`, `doc_ce1c7ab4-79b9-40b5-b056-241b134c3c84_final.pdf`, `doc_d593091c-0b43-43fc-879e-76f111bf0084_final.pdf`, `doc_d7b75808-0a58-4ca4-acf5-f390ed028390_final.pdf`, `doc_ea12568c-a45e-49c3-815b-2e886eb3b87e_final.pdf`, `doc_fe3f61c1-7426-4863-976f-22a2cbeb6636_final.pdf`.  
**Placeholder export group 2 (6 PDFs):** `doc_05ec832e-f6fd-4ddd-b88e-7d11556c4c5a_final.pdf`, `doc_363265b6-c82f-4577-9b6a-eb42906fd1cd_final.pdf`, `doc_4463c73b-3a8b-4255-868d-8a8fe3d32f6d_final.pdf`, `doc_6206559a-4cf4-4dcb-90b8-c95da7dc5393_final.pdf`, `doc_895cfb89-d5b6-4c79-a9d8-790ff9227e2c_final.pdf`, `doc_ed9d25ed-fc46-41c8-96c1-7f79be4567a3_final.pdf`.

| ID | Location | Issue | Suggested correction / verification |
|---|---|---|---|
| E1 | All 18 `doc_*_final.pdf` copies, pp. 1-2 | Exports retain `[LESSOR_NAME]`, `[LESSEE_NAME]`, `{{property_address}}`, `[COMMENCEMENT_DATE]` and/or other unresolved template tokens. A document with unresolved placeholders is incomplete. | Supply verified values from an authorized matter source; otherwise keep as an internal template and do not call it final or send for signature. |
| E2 | All 18 copies; p. 1 and continued terms | Rent/security figures are fixed in some copies (`Rs. 50,000/-`, `Rs. 2,00,000/-`) while the date/party/address tokens remain unresolved. Do not assume these amounts belong to any client transaction. | Verify amounts, frequency, term and parties together against the approved commercial terms. Reconcile words/numerals if added. |
| E3 | 12-file group 1; p. 1 | `Apex Logistics Private Limited` is appended after placeholder party/address fields and appears multiple times in extracted content; its legal role (lessor, lessee, or another value) is unclear. | Map each value to its intended labelled field and regenerate with only the correct party/role. |
| E4 | `demo_commercial_lease_final.pdf`; p. 1 | Lessor/lessee/address and monthly rent table still show `[LANDLORD_NAME]`, `[TENANT_NAME]`, `[PREMISES_ADDRESS]`, `[MONTHLY_RENT]`; later in the same page values appear separately as Brigade Horizon Commercial Properties LLP, Apex Global Financial Technologies Inc., an address, and Rs. 1,75,000. The filed amount does not replace the table placeholder. | Confirm which party is landlord/tenant, the address, and the rent; map those verified values into the labelled fields and remove contradictory leftovers. |
| E5 | Demo commercial lease, pp. 1-2 | Page 1 has a large blank area and detached values below the rent table; page 2 has signatures with unresolved party placeholders and repeated footer/party names. This makes the printed agreement confusing and visually incomplete. | Reflow the table and dynamic data; use consistent page headers/footers and matching signature names; re-render all pages after correction. |
| E6 | Demo and export group 1, terms and signatures | Only a few maintenance terms are present. No complete commencement/expiry, deposit, payment mechanics, outgoings/utility allocation, notice, default, possession, or execution particulars can be confirmed from the demo, while the exports retain placeholders. This may reflect a partial demo rather than intended contract terms. | Confirm whether these are deliberately short forms. If they are intended as executable leases, have counsel confirm the necessary commercial terms and insert only agreed facts. |

### F. Other fragments and template exports

| ID | Files / location | Issue | Suggested correction / verification |
|---|---|---|---|
| F1 | `server/exports/document_09f24238-c260-4498-b403-275801c8c3cd_v1.pdf` and `document_226ded49-5752-42bd-8ce4-9bf9e623d857_v1.pdf`; each one page | Each contains only a date and test-like text (`ioh jb ss sd` / `a fdss sf sa`) rather than an agreement. | Treat as incomplete test/export artifacts; do not circulate as agreements. Regenerate only if a real source request exists. |
| F2 | `server/exports/document_6b61ae9d-3dfd-496f-90cf-d630f929267c_v1.pdf`, `document_7c2dfbc0-4b62-451e-81be-dbd89e8d0d91_v1.pdf`, `document_7ddb4347-ceb3-4794-9903-215e56bc9b07_v1.pdf`, `document_75cdd314-9b5f-423c-a3cd-ac7b31f58cc7_v1.pdf`, `document_db393377-816e-4ebd-8de4-15ec22378692_v1.pdf`; pp. 1-2 | These are partial/test Agreement of Sale outputs. They contain test tokens (`Test Vendor`, `Test Purchaser`, `Test Property Description`) or field values appended to the base recital (including date, names and property description) without a complete operative agreement/signature/schedule. Some display duplicated/concatenated date text. | Keep test data separate from usable exports. Repair field-to-template mapping and regenerate only from a complete, approved transaction record. |
| F3 | 74 `template_*_master.pdf` files, Appendix D | PDF streams are malformed/truncated; extraction fails. They cannot be content-certified. | Regenerate from the authoritative original or replace with intact source PDFs. Verify each regenerated file opens, extracts/renders, and matches the named template before use. |
| F4 | Readable repeated `template_*_master.pdf` / `template_*_masked.pdf` families in Appendix C | Many files are duplicate/near-duplicate short snippets rather than full agreements. At least one repeated rental snippet has a blank deposit (`{{securityDeposit}}`); other master/masked versions contain only short labels/fields. A masked/master naming pair does not prove the document is a complete or approved agreement. | Use template metadata/source-of-truth to identify each legal document type. Do not expose snippets as a ready-to-sign document; validate the complete source and every required variable before publishing. |
| F5 | `server/exports/_diagnostic_masked_final.pdf`, `_diagnostic_masked_fixed.pdf` | Diagnostic files, not client agreements. | Exclude from production document lists and signing workflows; retain only as test artifacts if needed. |

## Cross-document consistency checks

1. **Potential Govindappa identity mismatch:** the SPA and Agreement of Sale share a similar name, father name and Madavara/Dasanapura address, but may be unrelated. If they are the same person, age 58 in June 2018 versus 56 in March 2020 is inconsistent. Verify identity and age; do not assume a correction.
2. **Agreement of Sale dates:** the historical agreement dates (3 Apr 2015, extension recital, 5 Mar 2020 receipt/signature) do not align with the 17 Sep 2026 opening date in `document_3964...`. Confirm whether this is a new execution or a bad template value.
3. **Sale consideration:** identical/near-identical Agreement of Sale copies repeat the same ₹2,50,000 receipt discrepancy. Treat all five duplicates as the same underlying unresolved fact, not independent corroboration.
4. **Release Deed property/legal history:** the two properties and O.S./RFA references are internally inconsistent or incomplete. No conclusion about title, possession, court status, or whether this deed relates to the sale agreement can be made from the repository.
5. **Rental set:** these are different generated transactions/test cases, so differing rent/party values are not automatically cross-document contradictions. Repeated identity strings and signature labels within an individual PDF are inconsistent as itemized above. The values should not be compared across separate leases as if they share one ledger.

## Items requiring qualified legal review

- Agreement of Sale: title chain, prior agreement/extension, sole-heir assertion, encumbrance warranties, payment receipt/balance, forfeiture, specific performance, timing and registration/execution requirements.
- Release Deed: effect of pending O.S./RFA and settlement, reciprocal transfers, life interest/remainder shares, release consideration, title/encumbrance assertions, possession and registration/stamp treatment.
- Special Power of Attorney: scope of settlement/compromise/withdrawal/receipt powers, court representation, property authority and Karnataka stamp/execution requirements.
- Residential and commercial leases: applicable Karnataka tenancy law, notice/termination, deposits, maintenance/repair allocations, deductions, indemnity/liability waivers, rent schedule and required disclosures.
- Kannada Agreement of Sale: legal translation accuracy and consistency with the English text. This was not certified as a legal translation.

## Recommended correction order

1. Quarantine malformed PDFs, partial outputs, diagnostic PDFs and any file marked DEMO/MOCK; prevent their use in client-facing or signing flows.
2. Resolve authoritative identity/property/date/payment facts with the parties and source records; do not use a generated copy as the authority for another copy.
3. Obtain professional legal review of the material title, remedy, authority, lease and settlement issues above.
4. Correct source templates (including English/Kannada parity), field mappings, duplicate overlays, unresolved tokens, and grammar only after the facts and legal wording are approved.
5. Regenerate final PDFs and check every page for complete data, correct pagination, clear signature/witness blocks, neutral final-field styling, and text/searchability.
6. Run a final copy-to-source comparison for names, addresses, dates, amounts, payment totals, property schedules, and signing roles; obtain party approval before execution.

## Appendices

### Appendix A - repository agreement source files

- `src/templates/agreement-of-sale/agreement-of-sale.html`
- `src/templates/agreement-of-sale/agreement-of-sale.kn.html`
- `server/assets/special_power_of_attorney_v1_master.pdf`
- `server/exports/template_b5957e1d-afe2-4b20-9d3f-12f5c6909d05_master.pdf` (Release Deed master)
- `server/exports/demo_commercial_lease_final.pdf`

### Appendix B - generated-document families

The exact generated Agreement of Sale, Release Deed, residential lease, commercial lease and partial/test filenames are listed in Findings A-F. Repeated identical files were kept in the finding rows rather than reprinting identical issues once per copy.

### Appendix C - repeated readable template/masked export groups

There are 156 masked exports and 240 master exports in `server/exports` (including the malformed masters itemized in Appendix D). Repeated normalized-text payloads were inspected as content families; these are template/masking artefacts, not proof that every UUID is a distinct approved contract. The UUID-name templates cannot be conclusively matched to business template names from their filenames alone.

### Appendix D - malformed master PDFs

The following 74 PDFs failed parsing because a PDF stream ended unexpectedly. Their contents were **not** cleared by this review:

- server/exports/template_01d3052a-bc4a-4424-b9fb-56eaf94baf13_master.pdf
- server/exports/template_01db0584-2448-463b-9323-e53f7e2f8bb0_master.pdf
- server/exports/template_0be4ace0-8035-46ea-a453-a6cda6a31575_master.pdf
- server/exports/template_0c9e05bd-38f2-44b5-9c84-efe238403f51_master.pdf
- server/exports/template_0f9fdf50-dc2b-40d9-9e64-9af107972990_master.pdf
- server/exports/template_171b0745-ac3a-494b-8110-12e1906629f4_master.pdf
- server/exports/template_1cf62844-1e31-440e-b78b-b692eb68d539_master.pdf
- server/exports/template_1d24a6bc-334e-4223-9648-08d2b5825d4d_master.pdf
- server/exports/template_2301f108-6902-4b8a-805b-0f1df6dec16a_master.pdf
- server/exports/template_23581715-98cb-4866-8922-6da30b8b6485_master.pdf
- server/exports/template_2b22be14-1375-4e6a-a270-24425a82852a_master.pdf
- server/exports/template_2c29adf4-5952-4c29-9d9e-916daba1da84_master.pdf
- server/exports/template_30e5244b-5147-41ba-a291-c1175154df41_master.pdf
- server/exports/template_32337ab9-9fe8-4355-83d3-71e74d453585_master.pdf
- server/exports/template_33227f03-8077-4bc3-b7ad-58e64eb101c4_master.pdf
- server/exports/template_3481d218-dc41-4838-85af-af38b1d7370d_master.pdf
- server/exports/template_3b16636e-bba2-413e-b3b0-39e12b7faa9a_master.pdf
- server/exports/template_3e584a2d-d8f2-4434-9dff-f4360b0f0ff3_master.pdf
- server/exports/template_417dc218-dc94-4e7d-bdb5-5ad6dd075833_master.pdf
- server/exports/template_47098480-7f79-4a43-8cb8-be58a49e4339_master.pdf
- server/exports/template_4b5ad2c9-d5e0-4d89-a154-5e991b67e7e0_master.pdf
- server/exports/template_5b8c0372-5415-4827-aec3-1ae8da9249ad_master.pdf
- server/exports/template_5f0090ad-b6fc-4e50-b3ac-57b21b93b45a_master.pdf
- server/exports/template_5f6e87e0-97af-420a-8b00-4e2fa94ac7ee_master.pdf
- server/exports/template_6103f8b5-5999-470b-9beb-c7b670bb296d_master.pdf
- server/exports/template_6a9c72d6-0a4b-4a7a-840e-2e2c847aeb60_master.pdf
- server/exports/template_6ba1f02d-9a1b-48d2-b0fa-f90d3ab573f8_master.pdf
- server/exports/template_6d25bc5d-94a1-471f-abb9-846281031795_master.pdf
- server/exports/template_6debfba1-c628-4718-b8b4-84290ffdc899_master.pdf
- server/exports/template_6ea794ee-2d36-4702-a5ab-4a8376f73098_master.pdf
- server/exports/template_72582d4c-8814-4102-8ddb-b110bcb2b947_master.pdf
- server/exports/template_72cda164-e639-4eea-b074-f662f0583c55_master.pdf
- server/exports/template_73f5a7da-2033-4125-b517-510f3af8ddd4_master.pdf
- server/exports/template_7a36f43c-292d-4ab7-9946-c202bec3015a_master.pdf
- server/exports/template_7b125490-8e65-4256-9f67-8c95cd7bfcb8_master.pdf
- server/exports/template_7d660095-892b-44e3-bc26-58cda0d3c395_master.pdf
- server/exports/template_7e132a75-bfdb-41ba-ad03-ac5be3e679d6_master.pdf
- server/exports/template_8851ead5-d959-4840-863f-0e4a779bbf3a_master.pdf
- server/exports/template_8b51bbcf-bc2a-4e81-8323-01234db1728c_master.pdf
- server/exports/template_8b948e62-e650-4584-88a9-248045425662_master.pdf
- server/exports/template_9010bfb5-9acd-49c8-9232-9d979b4af399_master.pdf
- server/exports/template_9831472c-9e8f-44fe-87b0-f616824dcf5a_master.pdf
- server/exports/template_99006684-7a14-4c6e-a4a0-6f17dac7d0d7_master.pdf
- server/exports/template_a36692c7-3e5f-4331-b729-92997b42c9e5_master.pdf
- server/exports/template_aac1119d-a445-4810-af46-dfe159ab756f_master.pdf
- server/exports/template_b0c4d7ae-37f2-4095-a536-4ccf8102fb5a_master.pdf
- server/exports/template_b1a23d3e-57db-4258-8455-9268eebf1734_master.pdf
- server/exports/template_b1f8cf11-1a4c-4fdd-8038-b8404d67f827_master.pdf
- server/exports/template_b28a5777-31c6-4efe-99f7-911884b7636e_master.pdf
- server/exports/template_b8277c09-1233-4c96-8668-6833f4dabfbe_master.pdf
- server/exports/template_bbecb662-f8fb-4847-a951-8fa62f92ae55_master.pdf
- server/exports/template_bcb55f7d-2bf6-4202-aaf9-6ecdc25c0262_master.pdf
- server/exports/template_bce0adec-1341-4105-a097-d6241d0ccac5_master.pdf
- server/exports/template_bdade0ca-7b3a-45d3-b43e-8cb54130d61b_master.pdf
- server/exports/template_c3195411-d704-40b2-b216-75759a773039_master.pdf
- server/exports/template_c9439634-a8c5-4261-9a85-558f27b9cc5d_master.pdf
- server/exports/template_c96223e6-34bb-464e-94c3-019f0f9d0be9_master.pdf
- server/exports/template_d2af5baf-1658-416f-8cde-8848b8547990_master.pdf
- server/exports/template_d71713bf-3812-4542-80f9-ae0b4aa521df_master.pdf
- server/exports/template_d7e2207b-a2b2-4b30-b878-6021bc9cf827_master.pdf
- server/exports/template_d849c46e-b967-45de-969f-193587e7d0fd_master.pdf
- server/exports/template_dad6d45f-c2a4-41bd-8a90-579476cbc2f9_master.pdf
- server/exports/template_dbeffbae-357d-4877-9f07-4adac44c1ce3_master.pdf
- server/exports/template_e30dc54b-7361-42b4-8302-5eac0f8c7a0d_master.pdf
- server/exports/template_e374e4f2-9f5c-4e45-be86-7699a141e0e8_master.pdf
- server/exports/template_e4adf4c7-8823-4770-a2c9-f12fcf15402b_master.pdf
- server/exports/template_efa9f11a-7618-4919-af1f-feb092abe76c_master.pdf
- server/exports/template_f49e3517-9316-4f31-abf5-071163e361ed_master.pdf
- server/exports/template_f6a13ec5-d1df-43af-9605-bbc688d1b34f_master.pdf
- server/exports/template_f90699c2-80b2-4b2e-8ef8-b020a516fcec_master.pdf
- server/exports/template_f91decd1-4802-42d6-944a-d39c61f59719_master.pdf
- server/exports/template_failed_test_master.pdf
- server/exports/template_fc91dc99-6348-484b-aaf1-8e7e7b5f5172_master.pdf
- server/exports/template_fd992206-716a-4cf6-8253-1982084f7e7f_master.pdf
