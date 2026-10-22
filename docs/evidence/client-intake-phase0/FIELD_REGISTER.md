# Phase 0: full declared-field and custom-control register

Audit evidence only. Config rows are not a publishable client schema. Ownership is not encoded consistently today; unresolved fields remain publication-blocked until Phase 1 policy. Use the renderer override register before calculating final selectable field counts.

## Custom renderer overrides

| Agreement | Actual input root | Children | Evidence / mapping notes |
|---|---|---|---|
| house-rental | `landlords[]` | `value` | HouseRentalWizard.tsx:198; String rows, not person-object rows. Same for tenants[] and additionalClausesList[]. |
| house-rental | `tenants[]` | `value` | HouseRentalWizard.tsx:198; Names only; shared tenant contact/address fields remain separate. |
| house-rental | `additionalClausesList[]` | `value` | HouseRentalWizard.tsx:198; Legal-text input: staff candidate, not automatically client-publishable. |
| house-rental | `furnishingDetails` | `beds`, `fans`, `tubes`, `sofas`, `acs`, `electricGeysers`, `gasGeysers`, `chairs`, `tables`, `washingMachines`, `curtains`, `bulbs` | HouseRentalWizard.tsx:75; Nonnegative quantity controls; 12 actual grid item keys. |
| house-rental | `utilities` | `utilElectricity`, `utilWater`, `utilSanitation`, `utilDrainage`, `utilAC`, `utilPropertyTax`, `utilStorage`, `utilOther`, `listUtilOther` | HouseRentalWizard.tsx:133; Grid renders all utility rows; listUtilOther appears when utilOther != dns. Do not repeat the grid once per metadata row. |
| sale | `vendors[].` | `salutation`, `name`, `relationPrefix`, `relativeName`, `age`, `pronoun`, `address` | AgreementOfSaleWizard.tsx:148; First row synchronizes vendor*/purchaser* scalar fields; pronoun is an actual editable input here. |
| sale | `purchasers[].` | `salutation`, `name`, `relationPrefix`, `relativeName`, `age`, `pronoun`, `address` | AgreementOfSaleWizard.tsx:148; First row synchronizes vendor*/purchaser* scalar fields; pronoun is an actual editable input here. |
| sale | `paymentInstallments[].` | `paymentMethod`, `amount`, `amountInWords`, `instrumentNumber`, `date`, `bank` | AgreementOfSaleWizard.tsx:200; amountInWords is auto-updated but editable in this renderer; do not incorrectly classify all words fields as readonly. Instrument/bank/date visibility depends on payment method. |
| sale | `witnesses[].` | `name`, `address` | AgreementOfSaleWizard.tsx; First two witness rows alias witness1/2Name and Address. Row id is system metadata. |
| gift | `donors[].` | `salutation`, `name`, `relationPrefix`, `relativeName`, `age`, `address` | GiftDeedWizard.tsx:38; gender exists in state but has no current rendered input. Preserve it internally; do not invent a Gender selection. First row synchronizes legacy fields. |
| gift | `donees[].` | `salutation`, `name`, `relationPrefix`, `relativeName`, `age`, `address` | GiftDeedWizard.tsx:38; gender exists in state but has no current rendered input. Preserve it internally; do not invent a Gender selection. First row synchronizes legacy fields. |
| gift | `witnesses[].` | `name`, `address` | GiftDeedWizard.tsx:91; Optional dynamic witnesses, not restricted by legacy witnessCount enum. First two legacy aliases are synchronized. |
| release | `releasors[].` | `salutation`, `name`, `relationPrefix`, `relativeName`, `age`, `secondaryRelation`, `address`, `relationshipToReleasee` | ReleaseDeedWizard.tsx:151; secondaryRelation and relationshipToReleasee are explicitly optional UI inputs. Minimum row removal behavior and validation are separate rules. |
| release | `releasees[].` | `salutation`, `name`, `relationPrefix`, `relativeName`, `age`, `address` | ReleaseDeedWizard.tsx:109; Custom renderer replaces legacy releasee* input group; synchronize first-row aliases. |
| release | `witnesses[].` | `name` | ReleaseDeedWizard.tsx:188; Optional dynamic names; do not invent witness addresses. |
| mortgage | `mortgagors[].` | `title`, `fullName`, `relationType`, `relationName`, `occupation`, `ageYears`, `address` | MortgageDeedWizard.tsx:152; State camelCase differs from error/preview snake_case. First row aliases singular mortgagor/mortgagee. Additional-row checks live in the wizard. |
| mortgage | `mortgagees[].` | `title`, `fullName`, `relationType`, `relationName`, `occupation`, `ageYears`, `address` | MortgageDeedWizard.tsx:152; State camelCase differs from error/preview snake_case. First row aliases singular mortgagor/mortgagee. Additional-row checks live in the wizard. |
| mortgage | `witnessEntries[].` | `name` | MortgageDeedWizard.tsx:200; First two names synchronize witnesses.witness1Name/witness2Name; additional rows supported. |
| mortgage | `execution date` | `ISO date input` | MortgageDeedWizard.tsx:34; One date picker maps to execution.day/month/year, not an ISO string stored literally in day. |
| trust | `authors[].` | `title`, `fullName`, `relationType`, `relationName`, `address` | TrustDeedWizard.tsx:41; Replaces author1/author2 controls; preview field names can use full_name/relation_type. |
| trust | `trustees[].` | `name` | TrustDeedWizard.tsx:80; UI caps trustee signature rows at five. Preserve source limit, not a universal unbounded repeater. |
| trust | `witnessEntries[].` | `name` | TrustDeedWizard.tsx:80; At least two retained rows; maps to legacy one-based witnesses slots. |
| will | `beneficiaries[].` | `fullName`, `relationshipLine`, `ageYears`, `isMinor`, `guardian.title`, `guardian.fullName`, `guardian.relationshipType`, `guardian.relationshipName`, `guardian.address`, `guardian.relationshipToTestator` | willConfig.ts:154; Use exact rowFields metadata (included in JSON), guardian children only for rowIsMinor. Minor status is not inferred from age. |
| will | `witnessEntries[].` | `name` | WillWizard.tsx:524; Retains first two names, additional rows; legacy witnesses.witness1Name/witness2Name are aliases. |
| lease | `lessors[].` | `salutation`, `fullName`, `relationType`, `relationName`, `age`, `address`, `mobile` | LeaseAgreementWizard.tsx:363; Uses group questions for each row; legacy singular first party is synchronized. relationLine exists in type but is not a separate question. |
| lease | `lessees[].` | `salutation`, `fullName`, `relationType`, `relationName`, `age`, `address`, `mobile` | LeaseAgreementWizard.tsx:363; Uses group questions for each row; legacy singular first party is synchronized. relationLine exists in type but is not a separate question. |
| lease | `financials.payments[].` | `amount`, `method`, `date` | LeaseAgreementWizard.tsx:515; At least one payment; technical id is generated, not client input. |
| lease | `utilities.additionalClauses[].` | `text` | LeaseAgreementWizard.tsx; Legal text, staff candidate; stable row ids internal. |
| lease | `witnesses[].` | `name` | LeaseAgreementWizard.tsx; At least one witness; state row id appears in validation paths. |
| spa | `principalEntries[].` | `title`, `name`, `relationType`, `relationName`, `age`, `addressLine1`, `addressLine2` | SpecialPowerOfAttorneyWizard.tsx:458; Reuses embedded fields; first row synchronizes flat principal*/attorney* values. |
| spa | `attorneyEntries[].` | `title`, `name`, `relationType`, `relationName`, `age`, `addressLine1`, `addressLine2` | SpecialPowerOfAttorneyWizard.tsx:458; Reuses embedded fields; first row synchronizes flat principal*/attorney* values. |
| spa | `witnessEntries[].` | `name` | SpecialPowerOfAttorneyWizard.tsx:418; At least two witnesses in current UI; source fill fields are outputs, not the input schema. |

## house-rental

| Section / group | Original input ID | State path | Label / control | Required / conditions | Mapping and eligibility |
|---|---|---|---|---|---|
| general / location | `governingLaw` | `governingLaw` | State / Union Territory / radio | true;  | Source path known; see custom overrides.  |
| general / location | `governingLawLabel` | `governingLawLabel` | Governing Law (courts) / readonly | false;  | Readonly: locked.  |
| general / rentalDetails | `leaseTermType` | `leaseTermType` | Does your rental end on a set end date? / radio | true;  | Source path known; see custom overrides.  |
| general / rentalDetails | `leaseStartDate` | `leaseStartDate` | Rental start date / date | true;  | Source path known; see custom overrides.  |
| general / rentalDetails | `fixedEndDateEnd` | `fixedEndDateEnd` | Rental end date / date | true; (s) => s.leaseTermType === 'fixedTerm' | Source path known; see custom overrides.  |
| general / rentalDetails | `possessionDate` | `possessionDate` | Possession / move-in date / date | true;  | Source path known; see custom overrides.  |
| general / rentalDetails | `renewalTermType` | `renewalTermType` | Renewal term / radio | false; (s) => s.leaseTermType === 'automaticRenewal' | Source path known; see custom overrides.  |
| general / rentalDetails | `renewalTermOther` | `renewalTermOther` | Specify renewal term / text | false; (s) => s.leaseTermType === 'automaticRenewal' && s.renewalTermType === 'other' | Source path known; see custom overrides.  |
| property / propertyAddress | `propertyAddress` | `propertyAddress` | Rental property address / textarea | true;  | Source path known; see custom overrides.  |
| property / propertyAddress | `propertyType` | `propertyType` | Property type / radio | false;  | Source path known; see custom overrides.  |
| property / propertyAddress | `bhkType` | `bhkType` | BHK type / radio | false;  | Source path known; see custom overrides.  |
| property / propertyAddress | `propertyPhoto` | `propertyPhoto` | Will photos of the property be attached to the final document? / yesno | false;  | Source path known; see custom overrides.  |
| property / propertyAddress | `furtherDescribe` | `furtherDescribe` | Would you like to provide additional details about the property? / yesno | false;  | Source path known; see custom overrides.  |
| property / propertyAddress | `describeProperty` | `describeProperty` | Additional property details / textarea | false; (s) => s.furtherDescribe === 'yes' | Source path known; see custom overrides.  |
| property / propertyDetails | `furnished` | `furnished` | Is the house furnished? / radio | true;  | Source path known; see custom overrides.  |
| property / propertyDetails | `showFurnishedList` | `showFurnishedList` | Would you like to list the furnishings included? / yesno | false; (s) => s.furnished !== 'unfurnished' | Source path known; see custom overrides.  |
| property / propertyDetails | `furnishedList` | `furnishedList` | List of furnishings included / textarea | false; (s) => s.furnished !== 'unfurnished' && s.showFurnishedList === 'yes' | Source path known; see custom overrides.  |
| property / propertyDetails | `furnishingDetails` | `furnishingDetails` | Furnishing details / furnishing_grid | false; (s) => s.furnished !== 'unfurnished' | Source path known; see custom overrides.  |
| parties / landlordInfo | `landlordType` | `landlordType` | Landlord type / radio | true;  | Source path known; see custom overrides.  |
| parties / landlordInfo | `landlords` | `landlords` | Landlord full name / repeater | true;  | Source path known; see custom overrides.  |
| parties / landlordInfo | `propertyManager` | `propertyManager` | Is there a property manager? / yesno | false;  | Source path known; see custom overrides.  |
| parties / landlordInfo | `propertyManagerName` | `propertyManagerName` | Property manager full name / text | false; (s) => s.propertyManager === 'yes' | Source path known; see custom overrides.  |
| parties / landlordInfo | `landlordPhone` | `landlordPhone` | Landlord's phone number / text | false;  | Source path known; see custom overrides.  |
| parties / landlordInfo | `landlordEmail` | `landlordEmail` | Landlord's email address / text | false;  | Source path known; see custom overrides.  |
| parties / landlordInfo | `landlordAddress` | `landlordAddress` | Landlord's permanent address / textarea | false;  | Source path known; see custom overrides.  |
| parties / landlordInfo | `rentAddressSameLandlord` | `rentAddressSameLandlord` | Where should rent payments be sent? / radio | false;  | Source path known; see custom overrides.  |
| parties / landlordInfo | `rentAddress` | `rentAddress` | Rent payment address / textarea | false; (s) => s.rentAddressSameLandlord === 'no' | Source path known; see custom overrides.  |
| parties / tenantInfo | `tenants` | `tenants` | Tenant full name / repeater | true;  | Source path known; see custom overrides.  |
| parties / tenantInfo | `otherOccupants` | `otherOccupants` | Are there other occupants not signing the agreement? / yesnodns | false;  | Source path known; see custom overrides.  |
| parties / tenantInfo | `otherOccupantsList` | `otherOccupantsList` | List of other occupants / textarea | false; (s) => s.otherOccupants === 'yes' | Source path known; see custom overrides.  |
| parties / tenantInfo | `tenantPhone` | `tenantPhone` | Tenant's phone number / text | false;  | Source path known; see custom overrides.  |
| parties / tenantInfo | `tenantEmail` | `tenantEmail` | Tenant's email address / text | false;  | Source path known; see custom overrides.  |
| parties / tenantInfo | `tenantCurrentAddress` | `tenantCurrentAddress` | Tenant's current address / textarea | false;  | Source path known; see custom overrides.  |
| parties / guarantorInfo | `guarantorRequired` | `guarantorRequired` | Is a guarantor required? / yesno | false;  | Source path known; see custom overrides.  |
| parties / guarantorInfo | `guarantorType` | `guarantorType` | Guarantor type / radio | false; (s) => s.guarantorRequired === 'yes' | Source path known; see custom overrides.  |
| parties / guarantorInfo | `guarantorName` | `guarantorName` | Guarantor full name / text | true; (s) => s.guarantorRequired === 'yes' | Source path known; see custom overrides.  |
| parties / guarantorInfo | `guarantorAddress` | `guarantorAddress` | Guarantor's address / textarea | false; (s) => s.guarantorRequired === 'yes' | Source path known; see custom overrides.  |
| terms / rent | `rent` | `rent` | How much is the rent? / number | true;  | Source path known; see custom overrides.  |
| terms / rent | `rentPaymentPeriod` | `rentPaymentPeriod` | How often is rent paid? / radio | true;  | Source path known; see custom overrides.  |
| terms / rent | `rentPayDay` | `rentPayDay` | What day is rent due? / text | false;  | Source path known; see custom overrides.  |
| terms / rent | `rentPaidByCheque` | `rentPaidByCheque` | Cheque / checkbox | false;  | Source path known; see custom overrides.  |
| terms / rent | `rentPaidByCash` | `rentPaidByCash` | Cash / checkbox | false;  | Source path known; see custom overrides.  |
| terms / rent | `rentPaidByBank` | `rentPaidByBank` | Bank Transfer (NEFT/RTGS/IMPS) / checkbox | false;  | Source path known; see custom overrides.  |
| terms / rent | `bankAccountName` | `bankAccountName` | Bank account name / text | false; (s) => s.rentPaidByBank | Source path known; see custom overrides.  |
| terms / rent | `bankAccountNumber` | `bankAccountNumber` | Bank account number / text | false; (s) => s.rentPaidByBank | Source path known; see custom overrides.  |
| terms / rent | `rentPaidByOnline` | `rentPaidByOnline` | Online / UPI / checkbox | false;  | Source path known; see custom overrides.  |
| terms / rent | `rentPaidByOther` | `rentPaidByOther` | Other method / checkbox | false;  | Source path known; see custom overrides.  |
| terms / rent | `rentPaidByOtherDescription` | `rentPaidByOtherDescription` | Describe other payment method / text | false; (s) => s.rentPaidByOther | Source path known; see custom overrides.  |
| terms / deposit | `securityDeposit` | `securityDeposit` | Is there a rental / security deposit? / yesno | false;  | Source path known; see custom overrides.  |
| terms / deposit | `securityDepositAmount` | `securityDepositAmount` | Deposit amount (₹) / number | true; (s) => s.securityDeposit === 'yes' | Source path known; see custom overrides.  |
| terms / deposit | `specifyDepositDeadline` | `specifyDepositDeadline` | Would you like to specify a deadline for returning the deposit? / yesno | false; (s) => s.securityDeposit === 'yes' | Source path known; see custom overrides.  |
| terms / deposit | `specifySecurityDepositDeadline` | `specifySecurityDepositDeadline` | Deposit return deadline / text | false; (s) => s.securityDeposit === 'yes' && s.specifyDepositDeadline === 'yes' | Source path known; see custom overrides.  |
| terms / useOfProperty | `pets` | `pets` | Are pets allowed? / radio | false;  | Source path known; see custom overrides.  |
| terms / useOfProperty | `smoking` | `smoking` | Is smoking allowed on the property? / yesno | false;  | Source path known; see custom overrides.  |
| terms / useOfProperty | `subletting` | `subletting` | Can the tenant sublet the property? / yesno | false;  | Source path known; see custom overrides.  |
| terms / termination | `terminationNotice` | `terminationNotice` | Is notice required to end the rental? / yesnodns | false;  | Source path known; see custom overrides.  |
| terms / termination | `noticeNumber` | `noticeNumber` | How much notice is required? / number | false; (s) => s.terminationNotice === 'yes' | Source path known; see custom overrides.  |
| terms / termination | `noticePeriodUnit` | `noticePeriodUnit` | Notice period unit / radio | false; (s) => s.terminationNotice === 'yes' | Source path known; see custom overrides.  |
| terms / termination | `noticeToEnter` | `noticeToEnter` | Does the landlord need to give notice before entering the property? / yesnodns | false;  | Source path known; see custom overrides.  |
| terms / termination | `terminationNoticeTime` | `terminationNoticeTime` | How much notice before entering? / number | false; (s) => s.noticeToEnter === 'yes' | Source path known; see custom overrides.  |
| terms / termination | `terminationNoticeTimeUnit` | `terminationNoticeTimeUnit` | Entry notice unit / radio | false; (s) => s.noticeToEnter === 'yes' | Source path known; see custom overrides.  |
| terms / utilities | `utilElectricity` | `utilElectricity` | Electricity / utility_grid | false;  | Source path known; see custom overrides.  |
| terms / utilities | `utilWater` | `utilWater` | Water / utility_grid | false;  | Source path known; see custom overrides.  |
| terms / utilities | `utilSanitation` | `utilSanitation` | Sanitation / utility_grid | false;  | Source path known; see custom overrides.  |
| terms / utilities | `utilDrainage` | `utilDrainage` | Drainage / utility_grid | false;  | Source path known; see custom overrides.  |
| terms / utilities | `utilAC` | `utilAC` | Air Conditioning / utility_grid | false;  | Source path known; see custom overrides.  |
| terms / utilities | `utilPropertyTax` | `utilPropertyTax` | Property Tax / utility_grid | false;  | Source path known; see custom overrides.  |
| terms / utilities | `utilStorage` | `utilStorage` | Storage / utility_grid | false;  | Source path known; see custom overrides.  |
| terms / utilities | `utilOther` | `utilOther` | Other / utility_grid | false;  | Source path known; see custom overrides.  |
| terms / utilities | `listUtilOther` | `listUtilOther` | Describe other utilities / text | false; (s) => s.utilOther !== 'dns' | Source path known; see custom overrides.  |
| finalDetails / improvements | `landlordImprovements` | `landlordImprovements` | Will the landlord make improvements to the property before move-in? / yesno | false;  | Source path known; see custom overrides.  |
| finalDetails / improvements | `listLandlordImprovements` | `listLandlordImprovements` | Describe the improvements / textarea | false; (s) => s.landlordImprovements === 'yes' | Source path known; see custom overrides.  |
| finalDetails / contactAddress | `tenantAddressNotices` | `tenantAddressNotices` | Does the tenant have a separate address for official notices (other than the rental property)? / yesno | false;  | Source path known; see custom overrides.  |
| finalDetails / contactAddress | `tenantNoticeAddress` | `tenantNoticeAddress` | Tenant's address for notices / textarea | false; (s) => s.tenantAddressNotices === 'yes' | Source path known; see custom overrides.  |
| finalDetails / contactAddress | `landlordNoticeAddress` | `landlordNoticeAddress` | Landlord's address for notices / textarea | false;  | Source path known; see custom overrides.  |
| finalDetails / miscellaneous | `inspectionReport` | `inspectionReport` | Will there be a property inspection report at the start and end of the tenancy? / yesnodns | false;  | Source path known; see custom overrides.  |
| finalDetails / miscellaneous | `stampPaperSpace` | `stampPaperSpace` | Is there stamp paper space needed for execution? / yesno | false;  | Source path known; see custom overrides.  |
| finalDetails / additionalClauses | `additionalClauses` | `additionalClauses` | Would you like to add any additional clauses? / yesno | false;  | Source path known; see custom overrides.  |
| finalDetails / additionalClauses | `additionalClausesList` | `additionalClausesList` | Additional clause / repeater | false; (s) => s.additionalClauses === 'yes' | Source path known; see custom overrides.  |
| signing / signingDetails | `signingDateType` | `signingDateType` | When will the agreement be signed? / radio | false;  | Source path known; see custom overrides.  |
| signing / signingDetails | `longformDate` | `longformDate` | Signing date / date | false; (s) => s.signingDateType === 'specific' | Source path known; see custom overrides.  |
| signing / signingDetails | `signingCity` | `signingCity` | Where will the agreement be signed? / text | true;  | Source path known; see custom overrides.  |
| signing / signingDetails | `requiresEsign` | `requiresEsign` | E-Sign Agreement Required / checkbox | false;  | Source path known; see custom overrides.  |

## sale

| Section / group | Original input ID | State path | Label / control | Required / conditions | Mapping and eligibility |
|---|---|---|---|---|---|
| parties / execution | `executionDate` | `executionDate` | Agreement execution date / date | true;  | Source path known; see custom overrides.  |
| parties / execution | `executionCity` | `executionCity` | City where agreement is executed / text | true;  | Source path known; see custom overrides.  |
| parties / vendor | `vendorSalutation` | `vendorSalutation` | Salutation / select | true;  | Source path known; see custom overrides.  |
| parties / vendor | `vendorName` | `vendorName` | Full name / text | true;  | Source path known; see custom overrides.  |
| parties / vendor | `vendorRelationPrefix` | `vendorRelationPrefix` | Relation type / select | true;  | Source path known; see custom overrides.  |
| parties / vendor | `vendorRelativeName` | `vendorRelativeName` | Relative's name / text | true;  | Source path known; see custom overrides.  |
| parties / vendor | `vendorAge` | `vendorAge` | Vendor age (years) / number | true;  | Source path known; see custom overrides.  |
| parties / vendor | `vendorPronoun` | `vendorPronoun` | Vendor pronoun (used in clauses) / text | true;  | Source path known; see custom overrides.  |
| parties / vendor | `vendorAddress` | `vendorAddress` | Vendor full residential address / textarea | true;  | Source path known; see custom overrides.  |
| parties / purchaser | `purchaserSalutation` | `purchaserSalutation` | Salutation / select | true;  | Source path known; see custom overrides.  |
| parties / purchaser | `purchaserName` | `purchaserName` | Full name / text | true;  | Source path known; see custom overrides.  |
| parties / purchaser | `purchaserRelationPrefix` | `purchaserRelationPrefix` | Relation type / select | true;  | Source path known; see custom overrides.  |
| parties / purchaser | `purchaserRelativeName` | `purchaserRelativeName` | Relative's name / text | true;  | Source path known; see custom overrides.  |
| parties / purchaser | `purchaserAge` | `purchaserAge` | Purchaser age (years) / number | true;  | Source path known; see custom overrides.  |
| parties / purchaser | `purchaserPronoun` | `purchaserPronoun` | Purchaser possessive pronoun (used in clauses) / text | true;  | Source path known; see custom overrides.  |
| parties / purchaser | `purchaserAddress` | `purchaserAddress` | Purchaser full residential address / textarea | true;  | Source path known; see custom overrides.  |
| titleHistory / history-narratives | `includePropertyOwnershipNarrative` | `includePropertyOwnershipNarrative` | Include: Current vendor's ownership & possession WHEREAS / checkbox | false;  | Source path known; see custom overrides.  |
| titleHistory / history-narratives | `propertyOwnershipNarrative` | `propertyOwnershipNarrative` | Vendor ownership & possession WHEREAS / text | false; () => false | Source path known; see custom overrides.  |
| titleHistory / history-narratives | `includeTitleAcquisitionNarrative` | `includeTitleAcquisitionNarrative` | Include: Original owner's title acquisition WHEREAS / checkbox | false;  | Source path known; see custom overrides.  |
| titleHistory / history-narratives | `titleAcquisitionNarrative` | `titleAcquisitionNarrative` | Original owner's title acquisition WHEREAS paragraph / textarea | false; s => s.includeTitleAcquisitionNarrative | Source path known; see custom overrides.  |
| titleHistory / history-narratives | `includePriorAgreementNarrative` | `includePriorAgreementNarrative` | Include: Prior agreement & payment history WHEREAS / checkbox | false;  | Source path known; see custom overrides.  |
| titleHistory / history-narratives | `priorAgreementNarrative` | `priorAgreementNarrative` | Prior agreement & payment history WHEREAS paragraph / textarea | false; s => s.includePriorAgreementNarrative | Source path known; see custom overrides.  |
| titleHistory / history-narratives | `includeExtendedAgreementNarrative` | `includeExtendedAgreementNarrative` | Include: Extended agreement WHEREAS (if applicable) / checkbox | false;  | Source path known; see custom overrides.  |
| titleHistory / history-narratives | `extendedAgreementNarrative` | `extendedAgreementNarrative` | Extended agreement WHEREAS paragraph / textarea | false; s => s.includeExtendedAgreementNarrative | Source path known; see custom overrides.  |
| titleHistory / history-narratives | `includeFamilyAgreementNarrative` | `includeFamilyAgreementNarrative` | Include: Family necessity / subsequent agreement WHEREAS (if applicable) / checkbox | false;  | Source path known; see custom overrides.  |
| titleHistory / history-narratives | `familyAgreementNarrative` | `familyAgreementNarrative` | Family necessity / subsequent agreement WHEREAS paragraph / textarea | false; s => s.includeFamilyAgreementNarrative | Source path known; see custom overrides.  |
| titleHistory / history-narratives | `includeSuccessionNarrative` | `includeSuccessionNarrative` | Include: Vendor's succession to property WHEREAS / checkbox | false;  | Source path known; see custom overrides.  |
| titleHistory / history-narratives | `successionNarrative` | `successionNarrative` | Vendor's succession to property (how vendor inherited / became owner) / textarea | false; s => s.includeSuccessionNarrative | Source path known; see custom overrides.  |
| titleHistory / history-narratives | `includeFreshAgreementNarrative` | `includeFreshAgreementNarrative` | Include: Fresh agreement recital WHEREAS (if applicable) / checkbox | false;  | Source path known; see custom overrides.  |
| titleHistory / history-narratives | `freshAgreementNarrative` | `freshAgreementNarrative` | Fresh agreement recital (if a new agreement is being executed) / textarea | false; s => s.includeFreshAgreementNarrative | Source path known; see custom overrides.  |
| titleHistory / history-narratives | `includeAdditionalPaymentNarrative` | `includeAdditionalPaymentNarrative` | Include: Additional payment recital WHEREAS (if applicable) / checkbox | false;  | Source path known; see custom overrides.  |
| titleHistory / history-narratives | `additionalPaymentNarrative` | `additionalPaymentNarrative` | Additional payment recital (if any further payment was received) / textarea | false; s => s.includeAdditionalPaymentNarrative | Source path known; see custom overrides.  |
| considerationPayment / consideration | `totalSaleConsideration` | `totalSaleConsideration` | Total sale consideration amount (₹) / number | true;  | Source path known; see custom overrides.  |
| considerationPayment / consideration | `totalSaleConsiderationInWords` | `totalSaleConsiderationInWords` | Total sale consideration in words (e.g. Rupees One Crore Ten Lakhs only) / textarea | false;  | Source path known; see custom overrides.  |
| considerationPayment / consideration | `advanceReceivedToDate` | `advanceReceivedToDate` | Total advance paid by purchaser to date (₹) / number | true;  | Source path known; see custom overrides.  |
| considerationPayment / consideration | `advanceReceivedInWords` | `advanceReceivedInWords` | Advance amount in words (e.g. Rupees Twenty Lakhs Fifty Thousand only) / textarea | false;  | Source path known; see custom overrides.  |
| considerationPayment / consideration | `paymentInstallments` | `paymentInstallments` | Individual payment installments (cheques / cash) / repeater | false;  | Source path known; see custom overrides.  |
| scheduleProperty / property-description | `surveyNumber` | `surveyNumber` | Survey / Sy. number / text | true;  | Source path known; see custom overrides.  |
| scheduleProperty / property-description | `extentDescription` | `extentDescription` | Total extent of land / text | true;  | Source path known; see custom overrides.  |
| scheduleProperty / property-description | `village` | `village` | Village name / text | true;  | Source path known; see custom overrides.  |
| scheduleProperty / property-description | `hobli` | `hobli` | Hobli name / text | true;  | Source path known; see custom overrides.  |
| scheduleProperty / property-description | `taluk` | `taluk` | Taluk name / text | true;  | Source path known; see custom overrides.  |
| scheduleProperty / property-description | `district` | `district` | District name / text | true;  | Source path known; see custom overrides.  |
| scheduleProperty / boundaries | `boundaryEast` | `boundaryEast` | East boundary / text | true;  | Source path known; see custom overrides.  |
| scheduleProperty / boundaries | `boundaryWest` | `boundaryWest` | West boundary / text | true;  | Source path known; see custom overrides.  |
| scheduleProperty / boundaries | `boundaryNorth` | `boundaryNorth` | North boundary / text | true;  | Source path known; see custom overrides.  |
| scheduleProperty / boundaries | `boundarySouth` | `boundarySouth` | South boundary / text | true;  | Source path known; see custom overrides.  |
| witnessesSigning / witnesses | `stampPaperSpace` | `stampPaperSpace` | Is there stamp paper space needed for execution? / yesno | false;  | Source path known; see custom overrides.  |
| witnessesSigning / witnesses | `requiresEsign` | `requiresEsign` | E-Sign Agreement Required / checkbox | false;  | Source path known; see custom overrides.  |

## gift

| Section / group | Original input ID | State path | Label / control | Required / conditions | Mapping and eligibility |
|---|---|---|---|---|---|
| parties / execution | `executionDate` | `executionDate` | Execution date / date | true;  | Source path known; see custom overrides.  |
| parties / execution | `executionCity` | `executionCity` | Place of execution / text | true;  | Source path known; see custom overrides.  |
| parties / donor | `donorSalutation` | `donorSalutation` | Salutation / select | true;  | Source path known; see custom overrides.  |
| parties / donor | `donorName` | `donorName` | Donor full name / text | true;  | Source path known; see custom overrides.  |
| parties / donor | `donorParentRelation` | `donorParentRelation` | Relation type / select | true;  | Source path known; see custom overrides.  |
| parties / donor | `donorParentName` | `donorParentName` | Donor parent / relation-person name / text | true;  | Source path known; see custom overrides.  |
| parties / donor | `donorAge` | `donorAge` | Donor age / text | true;  | Source path known; see custom overrides.  |
| parties / donor | `donorAddress` | `donorAddress` | Donor full address / textarea | true;  | Source path known; see custom overrides.  |
| parties / donee | `doneeSalutation` | `doneeSalutation` | Salutation / select | true;  | Source path known; see custom overrides.  |
| parties / donee | `doneeName` | `doneeName` | Donee full name / text | true;  | Source path known; see custom overrides.  |
| parties / donee | `doneeRelationPrefix` | `doneeRelationPrefix` | Relation type / select | false;  | Source path known; see custom overrides.  |
| parties / donee | `doneeRelationPersonName` | `doneeRelationPersonName` | Donee relation-person name / text | false;  | Source path known; see custom overrides.  |
| parties / donee | `doneeAge` | `doneeAge` | Donee age / text | true;  | Source path known; see custom overrides.  |
| parties / donee | `doneeAddress` | `doneeAddress` | Donee full address / textarea | true;  | Source path known; see custom overrides.  |
| titleHistory / prior-title | `priorSaleDeedDate` | `priorSaleDeedDate` | Sale deed date / date | true;  | Source path known; see custom overrides.  |
| titleHistory / prior-title | `priorRegistrationDate` | `priorRegistrationDate` | Registration date / date | true;  | Source path known; see custom overrides.  |
| titleHistory / prior-title | `priorDocumentNumber` | `priorDocumentNumber` | Document number / text | true;  | Source path known; see custom overrides.  |
| titleHistory / prior-title | `priorBookNumber` | `priorBookNumber` | Book number / text | true;  | Source path known; see custom overrides.  |
| titleHistory / prior-title | `priorPageNumbers` | `priorPageNumbers` | Page number(s) / range / text | true;  | Source path known; see custom overrides.  |
| titleHistory / prior-title | `priorVolumeNumber` | `priorVolumeNumber` | Volume number / text | true;  | Source path known; see custom overrides.  |
| titleHistory / prior-title | `priorSubRegistrarOffice` | `priorSubRegistrarOffice` | Sub-Registrar office / text | true;  | Source path known; see custom overrides.  |
| titleHistory / property-identity | `houseListNumber` | `houseListNumber` | House-list number (if applicable) / text | false;  | Source path known; see custom overrides.  |
| titleHistory / property-identity | `siteNumbers` | `siteNumbers` | Site number(s) / text | true;  | Source path known; see custom overrides.  |
| titleHistory / property-identity | `propertyVillage` | `propertyVillage` | Village / text | true;  | Source path known; see custom overrides.  |
| titleHistory / property-identity | `propertyHobli` | `propertyHobli` | Hobli / text | true;  | Source path known; see custom overrides.  |
| titleHistory / property-identity | `propertyTaluk` | `propertyTaluk` | Taluk / text | true;  | Source path known; see custom overrides.  |
| titleHistory / property-identity | `propertyDistrictCity` | `propertyDistrictCity` | District / city / text | true;  | Source path known; see custom overrides.  |
| transaction / recitals | `includeRelationshipRecital` | `includeRelationshipRecital` | Include a donor–donee relationship recital / checkbox | false;  | Source path known; see custom overrides.  |
| transaction / recitals | `relationshipToDonor` | `relationshipToDonor` | Donee relationship to donor / text | true; (state) => state.includeRelationshipRecital | Source path known; see custom overrides.  |
| transaction / recitals | `includePropertyNatureRecital` | `includePropertyNatureRecital` | Include a property-nature recital / checkbox | false;  | Source path known; see custom overrides.  |
| transaction / recitals | `propertyNatureRecital` | `propertyNatureRecital` | Property-nature statement / textarea | true; (state) => state.includePropertyNatureRecital | Source path known; see custom overrides.  |
| transaction / recitals | `possessionHandedOver` | `possessionHandedOver` | Physical possession handed over under this deed? / select | true;  | Source path known; see custom overrides.  |
| transaction / recitals | `originalDocumentsHandedOver` | `originalDocumentsHandedOver` | Original title documents handed over? / select | true;  | Source path known; see custom overrides.  |
| propertySchedule / measurements | `eastWestMeasurement` | `eastWestMeasurement` | East-to-West dimension / text | true;  | Source path known; see custom overrides.  |
| propertySchedule / measurements | `northSouthMeasurement` | `northSouthMeasurement` | North-to-South dimension / text | true;  | Source path known; see custom overrides.  |
| propertySchedule / measurements | `totalArea` | `totalArea` | Total area / text | true;  | Source path known; see custom overrides.  |
| propertySchedule / measurements | `builtDescription` | `builtDescription` | Built-structure description / textarea | false;  | Source path known; see custom overrides.  |
| propertySchedule / measurements | `waterFacility` | `waterFacility` | Water facility / condition / textarea | false;  | Source path known; see custom overrides.  |
| propertySchedule / measurements | `electricityFacility` | `electricityFacility` | Electricity facility / condition / textarea | false;  | Source path known; see custom overrides.  |
| propertySchedule / measurements | `sanitaryFacility` | `sanitaryFacility` | Sanitary facility / condition / textarea | false;  | Source path known; see custom overrides.  |
| propertySchedule / boundaries | `boundaryEast` | `boundaryEast` | East boundary / text | true;  | Source path known; see custom overrides.  |
| propertySchedule / boundaries | `boundaryWest` | `boundaryWest` | West boundary / text | true;  | Source path known; see custom overrides.  |
| propertySchedule / boundaries | `boundaryNorth` | `boundaryNorth` | North boundary / text | true;  | Source path known; see custom overrides.  |
| propertySchedule / boundaries | `boundarySouth` | `boundarySouth` | South boundary / text | true;  | Source path known; see custom overrides.  |
| witnessesSigning / witnesses | `draftedBy` | `draftedBy` | Drafted by (optional) / text | false;  | Source path known; see custom overrides.  |
| witnessesSigning / stampPaper | `stampPaperSpace` | `stampPaperSpace` | Is there stamp paper space needed for execution? / yesno | false;  | Source path known; see custom overrides.  |

## release

| Section / group | Original input ID | State path | Label / control | Required / conditions | Mapping and eligibility |
|---|---|---|---|---|---|
| parties / execution | `executionDate` | `executionDate` | Execution date / date | true;  | Source path known; see custom overrides.  |
| parties / execution | `executionCity` | `executionCity` | City where the deed is executed / text | true;  | Source path known; see custom overrides.  |
| parties / releasors | `releasors` | `releasors` | Releasor members / repeater | true;  | Source path known; see custom overrides.  |
| parties / releasee | `releaseeSalutation` | `releaseeSalutation` | Salutation / select | false;  | Source path known; see custom overrides.  |
| parties / releasee | `releaseeName` | `releaseeName` | Releasee full name / text | true;  | Source path known; see custom overrides.  |
| parties / releasee | `releaseeRelationPrefix` | `releaseeRelationPrefix` | Relation type / select | true;  | Source path known; see custom overrides.  |
| parties / releasee | `releaseeRelativeName` | `releaseeRelativeName` | Releasee's relative full name / text | true;  | Source path known; see custom overrides.  |
| parties / releasee | `releaseeAge` | `releaseeAge` | Releasee age / text | true;  | Source path known; see custom overrides.  |
| parties / releasee | `releaseeAddress` | `releaseeAddress` | Releasee full residential address / textarea | true;  | Source path known; see custom overrides.  |
| titleHistory / prior-ownership | `originalOwnerName` | `originalOwnerName` | Original owner name / text | false;  | Source path known; see custom overrides.  |
| titleHistory / prior-ownership | `hasPriorOwnershipChain` | `hasPriorOwnershipChain` | Property passed through a different prior owner / checkbox | false;  | Source path known; see custom overrides.  |
| titleHistory / prior-ownership | `acquisitionType` | `acquisitionType` | How the property was acquired / select | true; state => state.hasPriorOwnershipChain | Source path known; see custom overrides.  |
| titleHistory / prior-ownership | `acquisitionDate` | `acquisitionDate` | Acquisition date / date | true; state => state.hasPriorOwnershipChain | Source path known; see custom overrides.  |
| titleHistory / prior-ownership | `executingAuthority` | `executingAuthority` | Executing authority / text | true; state => state.hasPriorOwnershipChain | Source path known; see custom overrides.  |
| titleHistory / prior-ownership | `docNumber` | `docNumber` | Document number / text | true; state => state.hasPriorOwnershipChain | Source path known; see custom overrides.  |
| titleHistory / prior-ownership | `bookNumber` | `bookNumber` | Book number / text | false; state => state.hasPriorOwnershipChain | Source path known; see custom overrides.  |
| titleHistory / prior-ownership | `volumeNumber` | `volumeNumber` | Volume number / text | false; state => state.hasPriorOwnershipChain | Source path known; see custom overrides.  |
| titleHistory / prior-ownership | `pageNumbers` | `pageNumbers` | Page numbers / text | false; state => state.hasPriorOwnershipChain | Source path known; see custom overrides.  |
| titleHistory / prior-ownership | `registrationDate` | `registrationDate` | Registration date / date | true; state => state.hasPriorOwnershipChain | Source path known; see custom overrides.  |
| titleHistory / prior-ownership | `subRegistrarOffice` | `subRegistrarOffice` | Sub-Registrar office / text | true; state => state.hasPriorOwnershipChain | Source path known; see custom overrides.  |
| titleHistory / devolution | `hasOriginalOwnerDeceased` | `hasOriginalOwnerDeceased` | Prior owner is deceased / checkbox | false;  | Source path known; see custom overrides.  |
| titleHistory / devolution | `deceasedOwnerName` | `deceasedOwnerName` | Deceased owner name / text | true; state => state.hasOriginalOwnerDeceased | Source path known; see custom overrides.  |
| titleHistory / devolution | `dateOfDeath` | `dateOfDeath` | Date of death / date | true; state => state.hasOriginalOwnerDeceased | Source path known; see custom overrides.  |
| titleHistory / devolution | `modeOfDeath` | `modeOfDeath` | Mode of death / select | true; state => state.hasOriginalOwnerDeceased | Source path known; see custom overrides.  |
| titleHistory / khata | `khatadharName` | `khatadharName` | Current khatadhar name / text | false;  | Source path known; see custom overrides.  |
| titleHistory / khata | `khataMutationBasis` | `khataMutationBasis` | Basis for khata entry / text | false;  | Source path known; see custom overrides.  |
| consideration / family-relationship | `familyRelationshipNote` | `familyRelationshipNote` | Relationship note / textarea | false;  | Source path known; see custom overrides.  |
| consideration / litigation | `hasLitigation` | `hasLitigation` | Include litigation history / checkbox | false;  | Source path known; see custom overrides.  |
| consideration / litigation | `priorInstrumentChallenged` | `priorInstrumentChallenged` | Prior instrument challenged / textarea | false; state => state.hasLitigation | Source path known; see custom overrides.  |
| consideration / litigation | `trialCourtName` | `trialCourtName` | Trial court name / text | false; state => state.hasLitigation | Source path known; see custom overrides.  |
| consideration / litigation | `suitNumber` | `suitNumber` | Suit number / text | false; state => state.hasLitigation | Source path known; see custom overrides.  |
| consideration / litigation | `suitDismissalDate` | `suitDismissalDate` | Suit dismissal date / date | false; state => state.hasLitigation | Source path known; see custom overrides.  |
| consideration / litigation | `appealNumber` | `appealNumber` | Appeal number / text | false; state => state.hasLitigation | Source path known; see custom overrides.  |
| consideration / litigation | `appellateCourtName` | `appellateCourtName` | Appellate court name / text | false; state => state.hasLitigation | Source path known; see custom overrides.  |
| consideration / litigation | `mediationReferred` | `mediationReferred` | Matter was referred to mediation / checkbox | false; state => state.hasLitigation | Source path known; see custom overrides.  |
| consideration / property-exchange | `hasPropertyExchange` | `hasPropertyExchange` | Include property exchange or life interest / checkbox | false;  | Source path known; see custom overrides.  |
| consideration / property-exchange | `exchangePropertyDescription` | `exchangePropertyDescription` | Exchange property description / textarea | false; state => state.hasPropertyExchange | Source path known; see custom overrides.  |
| consideration / property-exchange | `lifeInterestGrantee` | `lifeInterestGrantee` | Life-interest grantee / text | false; state => state.hasPropertyExchange | Source path known; see custom overrides.  |
| consideration / property-exchange | `lifeInterestDuration` | `lifeInterestDuration` | Life-interest duration / text | false; state => state.hasPropertyExchange | Source path known; see custom overrides.  |
| consideration / property-exchange | `remainderBeneficiaries` | `remainderBeneficiaries` | Remainder beneficiaries / textarea | false; state => state.hasPropertyExchange | Source path known; see custom overrides.  |
| consideration / monetary-consideration | `hasMonetaryConsideration` | `hasMonetaryConsideration` | Include monetary consideration / checkbox | false;  | Source path known; see custom overrides.  |
| consideration / monetary-consideration | `monetaryAmount` | `monetaryAmount` | Monetary amount / text | false; state => state.hasMonetaryConsideration | Source path known; see custom overrides.  |
| consideration / monetary-consideration | `monthlyMaintenance` | `monthlyMaintenance` | Monthly maintenance amount / text | false; state => state.hasMonetaryConsideration | Source path known; see custom overrides.  |
| consideration / monetary-consideration | `maintenanceBeneficiary` | `maintenanceBeneficiary` | Maintenance beneficiary / text | false; state => state.hasMonetaryConsideration | Source path known; see custom overrides.  |
| consideration / monetary-consideration | `maintenanceDuration` | `maintenanceDuration` | Maintenance duration / text | false; state => state.hasMonetaryConsideration | Source path known; see custom overrides.  |
| scheduleProperty / schedule-details | `siteNumber` | `siteNumber` | Site / property number / text | true;  | Source path known; see custom overrides.  |
| scheduleProperty / schedule-details | `stageBlock` | `stageBlock` | Stage / block / text | false;  | Source path known; see custom overrides.  |
| scheduleProperty / schedule-details | `layoutExtension` | `layoutExtension` | Layout / extension / text | false;  | Source path known; see custom overrides.  |
| scheduleProperty / schedule-details | `scheduleCity` | `scheduleCity` | Schedule city / text | true;  | Source path known; see custom overrides.  |
| scheduleProperty / schedule-details | `propertyDescription` | `propertyDescription` | Property description / textarea | true;  | Source path known; see custom overrides.  |
| scheduleProperty / schedule-details | `eastWestMeasure` | `eastWestMeasure` | East–West measurement / text | false;  | Source path known; see custom overrides.  |
| scheduleProperty / schedule-details | `northSouthMeasure` | `northSouthMeasure` | North–South measurement / text | false;  | Source path known; see custom overrides.  |
| scheduleProperty / schedule-details | `totalBuiltUpArea` | `totalBuiltUpArea` | Total built-up area / text | false;  | Source path known; see custom overrides.  |
| scheduleProperty / boundaries | `boundaryEast` | `boundaryEast` | East boundary / text | true;  | Source path known; see custom overrides.  |
| scheduleProperty / boundaries | `boundaryWest` | `boundaryWest` | West boundary / text | true;  | Source path known; see custom overrides.  |
| scheduleProperty / boundaries | `boundaryNorth` | `boundaryNorth` | North boundary / text | true;  | Source path known; see custom overrides.  |
| scheduleProperty / boundaries | `boundarySouth` | `boundarySouth` | South boundary / text | true;  | Source path known; see custom overrides.  |
| witnessesSigning / signing | `includeStampPaper` | `includeStampPaper` | Is there stamp paper space needed for execution? / yesno | false;  | Source path known; see custom overrides.  |
| witnessesSigning / signing | `requiresEsign` | `requiresEsign` | E-Sign Agreement Required / checkbox | false;  | Source path known; see custom overrides.  |

## mortgage

| Section / group | Original input ID | State path | Label / control | Required / conditions | Mapping and eligibility |
|---|---|---|---|---|---|
| execution / execution | `execution.day` | `execution.day` | Execution date / date | true;  | Source path known; see custom overrides.  |
| mortgagor / mortgagor | `mortgagor.title` | `mortgagor.title` | Salutation / select | true;  | Source path known; see custom overrides.  |
| mortgagor / mortgagor | `mortgagor.full_name` | `mortgagor.fullName` | Full name / text | true;  | Source path known; see custom overrides.  |
| mortgagor / mortgagor | `mortgagor.relation_type` | `mortgagor.relationType` | Relation type / select | true;  | Source path known; see custom overrides.  |
| mortgagor / mortgagor | `mortgagor.relation_name` | `mortgagor.relationName` | Relative's name / text | true;  | Source path known; see custom overrides.  |
| mortgagor / mortgagor | `mortgagor.occupation` | `mortgagor.occupation` | Mortgagor occupation / text | true;  | Source path known; see custom overrides.  |
| mortgagor / mortgagor | `mortgagor.age_years` | `mortgagor.ageYears` | Mortgagor age (years) / number | true;  | Source path known; see custom overrides.  |
| mortgagor / mortgagor | `mortgagor.address` | `mortgagor.address` | Mortgagor address / textarea | true;  | Source path known; see custom overrides.  |
| mortgagee / mortgagee | `mortgagee.title` | `mortgagee.title` | Salutation / select | true;  | Source path known; see custom overrides.  |
| mortgagee / mortgagee | `mortgagee.full_name` | `mortgagee.fullName` | Full name / text | true;  | Source path known; see custom overrides.  |
| mortgagee / mortgagee | `mortgagee.relation_type` | `mortgagee.relationType` | Relation type / select | true;  | Source path known; see custom overrides.  |
| mortgagee / mortgagee | `mortgagee.relation_name` | `mortgagee.relationName` | Relative's name / text | true;  | Source path known; see custom overrides.  |
| mortgagee / mortgagee | `mortgagee.occupation` | `mortgagee.occupation` | Mortgagee occupation / text | true;  | Source path known; see custom overrides.  |
| mortgagee / mortgagee | `mortgagee.age_years` | `mortgagee.ageYears` | Mortgagee age (years) / number | true;  | Source path known; see custom overrides.  |
| mortgagee / mortgagee | `mortgagee.address` | `mortgagee.address` | Mortgagee address / textarea | true;  | Source path known; see custom overrides.  |
| propertyOwnership / propertyOwnership | `property.number` | `property.number` | Property number / text | true;  | Source path known; see custom overrides.  |
| propertyOwnership / propertyOwnership | `property.name` | `property.name` | Property name / known as / text | true;  | Source path known; see custom overrides.  |
| propertyOwnership / propertyOwnership | `property.location` | `property.location` | Property location / text | true;  | Source path known; see custom overrides.  |
| propertyOwnership / propertyOwnership | `property.acquisition_mode` | `property.acquisitionMode` | How the property was acquired / text | true;  | Source path known; see custom overrides.  |
| loanRepayment / loanRepayment | `loan.purpose` | `loan.purpose` | Purpose of borrowing / text | true;  | Source path known; see custom overrides.  |
| loanRepayment / loanRepayment | `loan.amount_numeric` | `loan.amountNumeric` | Loan / mortgage amount (numeric) / currency | true;  | Source path known; see custom overrides.  |
| loanRepayment / loanRepayment | `loan.amount_words` | `loan.amountWords` | Loan / mortgage amount (in words) / text | true;  | Source path known; see custom overrides.  |
| loanRepayment / loanRepayment | `repayment.due_date` | `repayment.dueDate` | Repayment due date / date | true;  | Source path known; see custom overrides.  |
| loanRepayment / loanRepayment | `interest.rate` | `interest.rate` | Interest rate / text | true;  | Source path known; see custom overrides.  |
| loanRepayment / loanRepayment | `interest.day` | `interest.day` | Interest day / text | true;  | Source path known; see custom overrides.  |
| loanRepayment / loanRepayment | `interest.month` | `interest.month` | Interest month / text | true;  | Source path known; see custom overrides.  |
| loanRepayment / loanRepayment | `repayment.installment_day` | `repayment.installmentDay` | Monthly installment day / text | true;  | Source path known; see custom overrides.  |
| loanRepayment / loanRepayment | `insurance.cover_amount` | `insurance.coverAmount` | Insurance cover amount / currency | true;  | Source path known; see custom overrides.  |
| propertySchedule / propertySchedule | `property.measurement` | `property.measurement` | Property measurement / text | true;  | Source path known; see custom overrides.  |
| propertySchedule / propertySchedule | `property.boundary_east` | `property.boundaryEast` | East boundary / text | true;  | Source path known; see custom overrides.  |
| propertySchedule / propertySchedule | `property.boundary_west` | `property.boundaryWest` | West boundary / text | true;  | Source path known; see custom overrides.  |
| propertySchedule / propertySchedule | `property.boundary_south` | `property.boundarySouth` | South boundary / text | true;  | Source path known; see custom overrides.  |
| propertySchedule / propertySchedule | `property.boundary_north` | `property.boundaryNorth` | North boundary / text | true;  | Source path known; see custom overrides.  |
| propertySchedule / propertySchedule | `property.market_value_numeric` | `property.marketValueNumeric` | Market value (numeric) / currency | true;  | Source path known; see custom overrides.  |
| propertySchedule / propertySchedule | `property.market_value_words` | `property.marketValueWords` | Market value (in words) / text | true;  | Source path known; see custom overrides.  |
| witnesses / witnesses | `witnesses.witness1_name` | `witnesses.witness1Name` | Witness 1 name / text | true;  | Source path known; see custom overrides.  |
| witnesses / witnesses | `witnesses.witness2_name` | `witnesses.witness2Name` | Witness 2 name / text | true;  | Source path known; see custom overrides.  |
| witnesses / witnesses | `witnesses.stamp_paper_space` | `witnesses.stampPaperSpace` | Is there stamp paper space needed for execution? / yesno | false;  | Source path known; see custom overrides.  |

## trust

| Section / group | Original input ID | State path | Label / control | Required / conditions | Mapping and eligibility |
|---|---|---|---|---|---|
| executionDetails / execution | `execution.executionDate` | `execution.executionDate` | Execution date / date | true;  | Source path known; see custom overrides.  |
| authors / author1 | `author1.title` | `author1.title` | Salutation / select | true;  | Source path known; see custom overrides.  |
| authors / author1 | `author1.fullName` | `author1.fullName` | Full name / text | true;  | Source path known; see custom overrides.  |
| authors / author1 | `author1.relationType` | `author1.relationType` | Relation type / select | true;  | Source path known; see custom overrides.  |
| authors / author1 | `author1.relationName` | `author1.relationName` | Relative's name / text | true;  | Source path known; see custom overrides.  |
| authors / author1 | `author1.address` | `author1.address` | Author 1 address / textarea | true;  | Source path known; see custom overrides.  |
| authors / author2 | `author2.title` | `author2.title` | Salutation / select | true;  | Source path known; see custom overrides.  |
| authors / author2 | `author2.fullName` | `author2.fullName` | Full name / text | true;  | Source path known; see custom overrides.  |
| authors / author2 | `author2.relationType` | `author2.relationType` | Relation type / select | true;  | Source path known; see custom overrides.  |
| authors / author2 | `author2.relationName` | `author2.relationName` | Relative's name / text | true;  | Source path known; see custom overrides.  |
| authors / author2 | `author2.address` | `author2.address` | Author 2 address / textarea | true;  | Source path known; see custom overrides.  |
| corpusTrustSetup / corpus | `corpus.amountNumeric` | `corpus.amountNumeric` | Corpus amount (numeric) / number | true;  | Source path known; see custom overrides.  |
| corpusTrustSetup / corpus | `corpus.amountWords` | `corpus.amountWords` | Corpus amount (in words) / text | true;  | Source path known; see custom overrides.  |
| corpusTrustSetup / trust | `trust.name` | `trust.name` | Trust name / text | true;  | Source path known; see custom overrides.  |
| corpusTrustSetup / trust | `trust.officeAddress` | `trust.officeAddress` | Trust office address / textarea | true;  | Source path known; see custom overrides.  |
| governance / trusteeCounts | `governance.minTrustees` | `governance.minTrustees` | Minimum number of trustees / number | true;  | Source path known; see custom overrides.  |
| governance / trusteeCounts | `governance.maxTrustees` | `governance.maxTrustees` | Maximum number of trustees / number | true;  | Source path known; see custom overrides.  |
| governance / meetings | `governance.meetingIntervalMonths` | `governance.meetingIntervalMonths` | Meeting interval (months) / number | true;  | Source path known; see custom overrides.  |
| governance / meetings | `governance.noticeDays` | `governance.noticeDays` | Meeting notice (days) / number | true;  | Source path known; see custom overrides.  |
| governance / meetings | `governance.quorumNumber` | `governance.quorumNumber` | Quorum number / number | true;  | Source path known; see custom overrides.  |
| accountingPeriod / accountingPeriod | `accountingPeriod.useStandardPeriod` | `accountingPeriod.useStandardPeriod` | Standard accounting period / readonly | true;  | Readonly: locked.  |
| trusteesWitnesses / trusteeSignatures | `trusteeSignatures.1.name` | `trusteeSignatures.1.name` | Trustee signature name 1 / text | false;  | Source path known; see custom overrides.  |
| trusteesWitnesses / trusteeSignatures | `trusteeSignatures.2.name` | `trusteeSignatures.2.name` | Trustee signature name 2 / text | false;  | Source path known; see custom overrides.  |
| trusteesWitnesses / trusteeSignatures | `trusteeSignatures.3.name` | `trusteeSignatures.3.name` | Trustee signature name 3 / text | false;  | Source path known; see custom overrides.  |
| trusteesWitnesses / trusteeSignatures | `trusteeSignatures.4.name` | `trusteeSignatures.4.name` | Trustee signature name 4 / text | false;  | Source path known; see custom overrides.  |
| trusteesWitnesses / trusteeSignatures | `trusteeSignatures.5.name` | `trusteeSignatures.5.name` | Trustee signature name 5 / text | false;  | Source path known; see custom overrides.  |
| trusteesWitnesses / witnesses | `witnesses.1.name` | `witnesses.1.name` | Witness 1 name / text | true;  | Source path known; see custom overrides.  |
| trusteesWitnesses / witnesses | `witnesses.2.name` | `witnesses.2.name` | Witness 2 name / text | true;  | Source path known; see custom overrides.  |
| trusteesWitnesses / stampPaper | `stampPaperSpace` | `stampPaperSpace` | Is there stamp paper space needed for execution? / yesno | false;  | Source path known; see custom overrides.  |

## will

| Section / group | Original input ID | State path | Label / control | Required / conditions | Mapping and eligibility |
|---|---|---|---|---|---|
| execution / execution-details | `execution-date` | `execution.date` | Execution date / date | true;  | Source path known; see custom overrides. Source fields: execution.date |
| execution / execution-details | `execution-place` | `execution.place` | Place of execution / text | true;  | Source path known; see custom overrides. Source fields: execution.place |
| testator / testator-identity | `testator-title` | `testator.title` | Salutation / select | true;  | Source path known; see custom overrides. Source fields: testator.identity_line |
| testator / testator-identity | `testator-name` | `testator.fullName` | Full name / text | true;  | Source path known; see custom overrides. Source fields: testator.identity_line |
| testator / testator-identity | `testator-relationship-type` | `testator.relationshipType` | Relation type / select | true;  | Source path known; see custom overrides. Source fields: testator.identity_line |
| testator / testator-identity | `testator-relationship-name` | `testator.relationshipName` | Relative's name / text | true;  | Source path known; see custom overrides. Source fields: testator.identity_line |
| testator / testator-identity | `testator-age` | `testator.ageYears` | Age in years / text | true;  | Source path known; see custom overrides. Source fields: testator.age_years |
| testator / testator-identity | `testator-address` | `testator.address` | Full address / textarea | true;  | Source path known; see custom overrides. Source fields: testator.address |
| beneficiaries / beneficiary-details | `beneficiaries` | `beneficiaries` | Beneficiaries / text | true;  | Source path known; see custom overrides. Source fields: beneficiary.0.name, beneficiary.0.relation_line, beneficiary.0.age_years, beneficiary.0.minor_status, beneficiary.0.guardian.identity_line, beneficiary.0.guardian.address, beneficiary.0.guardian.relationship_text |
| recitals / variable-recitals | `child-background` | `recitals.childBackground` | Child / background recital / textarea | true;  | Source path known; see custom overrides. Source fields: recital.child_background |
| recitals / variable-recitals | `guardian-appointment` | `recitals.guardianAppointment` | Guardian appointment recital / textarea | false; hasMinorBeneficiary | Source path known; see custom overrides. Source fields: recital.guardian_appointment |
| recitals / variable-recitals | `property-acquisition` | `recitals.propertyAcquisition` | Property acquisition recital / textarea | true;  | Source path known; see custom overrides. Source fields: recital.property_acquisition |
| recitals / variable-recitals | `child-enjoyment` | `recitals.childEnjoyment` | Beneficiary enjoyment recital / textarea | true;  | Source path known; see custom overrides. Source fields: recital.child_enjoyment |
| schedule / schedule-description | `property-description` | `schedule.propertyDescription` | Property description / textarea | true;  | Source path known; see custom overrides. Source fields: schedule.property_description |
| schedule / schedule-boundaries | `boundary-east` | `schedule.boundaryEast` | East boundary / text | true;  | Source path known; see custom overrides. Source fields: schedule.boundary_east |
| schedule / schedule-boundaries | `boundary-west` | `schedule.boundaryWest` | West boundary / text | true;  | Source path known; see custom overrides. Source fields: schedule.boundary_west |
| schedule / schedule-boundaries | `boundary-north` | `schedule.boundaryNorth` | North boundary / text | true;  | Source path known; see custom overrides. Source fields: schedule.boundary_north |
| schedule / schedule-boundaries | `boundary-south` | `schedule.boundarySouth` | South boundary / text | true;  | Source path known; see custom overrides. Source fields: schedule.boundary_south |
| witnesses / attesting-witnesses | `witness-1-name` | `witnesses.witness1Name` | Witness 1 Name / text | false;  | Source path known; see custom overrides. Source fields: witnesses.witness1Name |
| witnesses / attesting-witnesses | `witness-2-name` | `witnesses.witness2Name` | Witness 2 Name / text | false;  | Source path known; see custom overrides. Source fields: witnesses.witness2Name |
| witnesses / attesting-witnesses | `stamp-paper-space` | `witnesses.stampPaperSpace` | Is there stamp paper space needed for execution? / yesno | false;  | Source path known; see custom overrides.  |

## lease

| Section / group | Original input ID | State path | Label / control | Required / conditions | Mapping and eligibility |
|---|---|---|---|---|---|
| executionDetails / execution | `execution.executionDate` | `execution.executionDate` | Execution date / date | true;  | Source path known; see custom overrides.  |
| lessorDetails / lessor | `lessor.salutation` | `lessor.salutation` | Salutation / select | false;  | Source path known; see custom overrides.  |
| lessorDetails / lessor | `lessor.fullName` | `lessor.fullName` | Lessor full legal name / text | true;  | Source path known; see custom overrides.  |
| lessorDetails / lessor | `lessor.relationType` | `lessor.relationType` | Relation type / select | false;  | Source path known; see custom overrides.  |
| lessorDetails / lessor | `lessor.relationName` | `lessor.relationName` | Relative's name / text | false;  | Source path known; see custom overrides.  |
| lessorDetails / lessor | `lessor.age` | `lessor.age` | Lessor age / text | true;  | Source path known; see custom overrides.  |
| lessorDetails / lessor | `lessor.address` | `lessor.address` | Lessor address / textarea | true;  | Source path known; see custom overrides.  |
| lessorDetails / lessor | `lessor.mobile` | `lessor.mobile` | Lessor mobile number (optional) / text | false;  | Source path known; see custom overrides.  |
| lesseeDetails / lessee | `lessee.salutation` | `lessee.salutation` | Salutation / select | false;  | Source path known; see custom overrides.  |
| lesseeDetails / lessee | `lessee.fullName` | `lessee.fullName` | Lessee full legal name / text | true;  | Source path known; see custom overrides.  |
| lesseeDetails / lessee | `lessee.relationType` | `lessee.relationType` | Relation type / select | false;  | Source path known; see custom overrides.  |
| lesseeDetails / lessee | `lessee.relationName` | `lessee.relationName` | Relative's name / text | false;  | Source path known; see custom overrides.  |
| lesseeDetails / lessee | `lessee.age` | `lessee.age` | Lessee age / text | true;  | Source path known; see custom overrides.  |
| lesseeDetails / lessee | `lessee.address` | `lessee.address` | Lessee address / textarea | true;  | Source path known; see custom overrides.  |
| lesseeDetails / lessee | `lessee.mobile` | `lessee.mobile` | Lessee mobile number (optional) / text | false;  | Source path known; see custom overrides.  |
| premisesAndTerms / premises | `premises.premisesAddress` | `premises.premisesAddress` | House / premises address / textarea | true;  | Source path known; see custom overrides.  |
| premisesAndTerms / premises | `premises.premisesComposition` | `premises.premisesComposition` | Lease premises composition / textarea | true;  | Source path known; see custom overrides.  |
| premisesAndTerms / lease-term | `term.termYears` | `term.termYears` | Lease term (years) / text | true;  | Source path known; see custom overrides.  |
| premisesAndTerms / lease-term | `term.occupationDate` | `term.occupationDate` | Occupation date / date | true;  | Source path known; see custom overrides.  |
| financialTerms / financials | `financials.totalLeaseAmount` | `financials.totalLeaseAmount` | Total lease amount / number | true;  | Source path known; see custom overrides.  |
| financialTerms / financials | `financials.totalLeaseAmountWords` | `financials.totalLeaseAmountWords` | Total amount in words / text | true;  | Source path known; see custom overrides.  |
| financialTerms / payments | `financials.payments` | `financials.payments` | Payment installments / repeater | true;  | Source path known; see custom overrides.  |
| financialTerms / utilities | `utilities.useStandardUtilitiesClause` | `utilities.useStandardUtilitiesClause` | Include the standard electricity, water, and motor-charge clause / checkbox | false;  | Source path known; see custom overrides.  |
| financialTerms / utilities | `utilities.additionalClauses` | `utilities.additionalClauses` | Additional clauses / repeater | false;  | Source path known; see custom overrides.  |
| scheduleAndWitnesses / schedule | `schedule.buildingDescription` | `schedule.buildingDescription` | Building, fittings, and amenities description / textarea | true;  | Source path known; see custom overrides.  |
| scheduleAndWitnesses / schedule | `schedule.eastWestMeasurement` | `schedule.eastWestMeasurement` | East-to-West measurement / text | true;  | Source path known; see custom overrides.  |
| scheduleAndWitnesses / schedule | `schedule.northSouthMeasurement` | `schedule.northSouthMeasurement` | North-to-South measurement / text | true;  | Source path known; see custom overrides.  |
| scheduleAndWitnesses / schedule | `schedule.boundaryEast` | `schedule.boundaryEast` | East boundary / text | true;  | Source path known; see custom overrides.  |
| scheduleAndWitnesses / schedule | `schedule.boundaryWest` | `schedule.boundaryWest` | West boundary / text | true;  | Source path known; see custom overrides.  |
| scheduleAndWitnesses / schedule | `schedule.boundaryNorth` | `schedule.boundaryNorth` | North boundary / text | true;  | Source path known; see custom overrides.  |
| scheduleAndWitnesses / schedule | `schedule.boundarySouth` | `schedule.boundarySouth` | South boundary / text | true;  | Source path known; see custom overrides.  |
| scheduleAndWitnesses / witnesses | `witnesses` | `witnesses` | Witness names / repeater | true;  | Source path known; see custom overrides.  |
| scheduleAndWitnesses / stamp-paper | `execution.stampPaperSpace` | `execution.stampPaperSpace` | Is there stamp paper space needed for execution? / yesno | false;  | Source path known; see custom overrides.  |

## spa

| Section / group | Original input ID | State path | Label / control | Required / conditions | Mapping and eligibility |
|---|---|---|---|---|---|
| execution / execution | `executionDate` | `executionDate` | Execution date / date | true;  | Source path known; see custom overrides.  |
| execution / execution | `executionPlace` | `executionPlace` | Place of execution / text | true;  | Source path known; see custom overrides.  |
| principal / principal | `principalTitle` | `principalTitle` | Salutation / select | false;  | Source path known; see custom overrides.  |
| principal / principal | `principalName` | `principalName` | Full name / text | true;  | Source path known; see custom overrides.  |
| principal / principal | `principalRelationType` | `principalRelationType` | Relation type / select | true;  | Source path known; see custom overrides.  |
| principal / principal | `principalRelationName` | `principalRelationName` | Relative's name / text | true;  | Source path known; see custom overrides.  |
| principal / principal | `principalAge` | `principalAge` | Age / number | true;  | Source path known; see custom overrides.  |
| principal / principal | `principalAddressLine1` | `principalAddressLine1` | Address — line 1 / text | true;  | Source path known; see custom overrides.  |
| principal / principal | `principalAddressLine2` | `principalAddressLine2` | Address — line 2 / text | false;  | Source path known; see custom overrides.  |
| attorney / attorney | `attorneyTitle` | `attorneyTitle` | Salutation / select | false;  | Source path known; see custom overrides.  |
| attorney / attorney | `attorneyName` | `attorneyName` | Full name / text | true;  | Source path known; see custom overrides.  |
| attorney / attorney | `attorneyRelationType` | `attorneyRelationType` | Relation type / select | true;  | Source path known; see custom overrides.  |
| attorney / attorney | `attorneyRelationName` | `attorneyRelationName` | Relative's name / text | true;  | Source path known; see custom overrides.  |
| attorney / attorney | `attorneyAge` | `attorneyAge` | Age / number | true;  | Source path known; see custom overrides.  |
| attorney / attorney | `attorneyAddressLine1` | `attorneyAddressLine1` | Address — line 1 / text | true;  | Source path known; see custom overrides.  |
| attorney / attorney | `attorneyAddressLine2` | `attorneyAddressLine2` | Address — line 2 / text | false;  | Source path known; see custom overrides.  |
| case / case | `appellantName` | `appellantName` | Appellant name / text | true;  | Source path known; see custom overrides.  |
| case / case | `appealNumber` | `appealNumber` | Appeal number / text | true;  | Source path known; see custom overrides.  |
| case / case | `authorityName` | `authorityName` | Full authority name / text | true;  | Source path known; see custom overrides.  |
| case / case | `authorityShortName` | `authorityShortName` | Approved short authority name / text | true;  | Source path known; see custom overrides.  |
| case / case | `authorityLocation` | `authorityLocation` | Authority location / text | true;  | Source path known; see custom overrides.  |
| case / case | `respondentOrdinal` | `respondentOrdinal` | Respondent number / text | true;  | Source path known; see custom overrides.  |
| case / case | `absenceReason` | `absenceReason` | Reason the principal cannot attend / textarea | true;  | Source path known; see custom overrides.  |
| property / property | `propertyNumber` | `propertyNumber` | Property number or identifier / text | true;  | Source path known; see custom overrides.  |
| property / property | `measurement` | `measurement` | Property measurement / text | true;  | Source path known; see custom overrides.  |
| property / property | `boundaryEast` | `boundaryEast` | East boundary / text | true;  | Source path known; see custom overrides.  |
| property / property | `boundaryWest` | `boundaryWest` | West boundary / text | true;  | Source path known; see custom overrides.  |
| property / property | `boundarySouth` | `boundarySouth` | South boundary / text | true;  | Source path known; see custom overrides.  |
| property / property | `boundaryNorth` | `boundaryNorth` | North boundary / text | true;  | Source path known; see custom overrides.  |
| witnesses / witnesses | `witness1Name` | `witness1Name` | Witness 1 Name / text | true;  | Source path known; see custom overrides.  |
| witnesses / witnesses | `witness2Name` | `witness2Name` | Witness 2 Name / text | true;  | Source path known; see custom overrides.  |
| witnesses / witnesses | `stampPaperSpace` | `stampPaperSpace` | Is there stamp paper space needed for execution? / yesno | false;  | Source path known; see custom overrides.  |

## Per-field defaults, options and validation

agreement-config-manifest.json/CSV retain each declared field's options, function source/condition, defaults, validation rules, rowFields, source file and compiler. state-interfaces.json preserves all typed state members and line references. rendered-control-evidence.json captures concrete JSX input/select/textarea and custom-component sites, including computed bindings. These evidence files do not claim that every typed state member is a visible user input.
