import { PrismaClient, UserRole, VariableType, MatterStatus, CustomizationRequestStatus, DocumentStatus, TaskStatus, TaskPriority, NotificationType, EntityType } from '@prisma/client';
import { MORTGAGE_DEED_TEMPLATE_ID } from '../../shared/agreementTemplateIds';
import dotenv from 'dotenv';
import path from 'path';

const { assertSafeSeedEnvironment }: { assertSafeSeedEnvironment: (env: NodeJS.ProcessEnv) => void } = require('./seed-safety.cjs');
dotenv.config({ path: path.resolve(__dirname, '../.env') });
assertSafeSeedEnvironment(process.env);

const prisma = new PrismaClient();

// Pre-computed bcrypt hash for 'password123'
const PASSWORD_HASH = '$2b$10$fXDZrRD9SlPcMc7v7.gx1.xNKNxBJoWCI6ADaHVYL2LkFdEjziehq';

async function main() {
  console.log('Clearing database...');
  await prisma.documentSigner.deleteMany();
  await prisma.signatureRequest.deleteMany();
  await prisma.clientAgreementApproval.deleteMany();
  await prisma.emailLog.deleteMany();
  await prisma.workspaceInvitation.deleteMany();
  await prisma.passwordReset.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.activityLog.deleteMany();
  await prisma.reviewCycle.deleteMany();
  await prisma.inlineComment.deleteMany();
  await prisma.documentVersion.deleteMany();
  await prisma.workflowTask.deleteMany();
  await prisma.legalDocument.deleteMany();
  await prisma.customizationRequest.deleteMany();
  await prisma.templateVersion.deleteMany();
  await prisma.templateVariable.deleteMany();
  await prisma.legalTemplate.deleteMany();
  await prisma.matter.deleteMany();
  await prisma.client.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organization.deleteMany();

  console.log('Seeding database...');

  // 1. Create Organization
  const org = await prisma.organization.create({
    data: {
      id: 'org_apex',
      name: 'Apex Legal Advocates & Solicitors',
      plan: 'Enterprise',
      totalMembers: 2
    }
  });

  // 2. Create Users
  const partner = await prisma.user.create({
    data: {
      id: 'usr_partner',
      email: 'partner@apexlegal.in',
      passwordHash: PASSWORD_HASH,
      name: 'Adv. Rajesh Varma',
      role: UserRole.BOSS,
      title: 'Senior Managing Partner',
      avatarUrl: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&q=80&w=200',
      status: 'online',
      organizationId: org.id
    }
  });

  const lawyer = await prisma.user.create({
    data: {
      id: 'usr_lawyer',
      email: 'lawyer@apexlegal.in',
      passwordHash: PASSWORD_HASH,
      name: 'Adv. Ananya Roy',
      role: UserRole.EMPLOYEE,
      title: 'Senior Associate Lawyer',
      avatarUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=200',
      status: 'online',
      organizationId: org.id
    }
  });

  // 3. Create Clients
  const clientAarav = await prisma.client.create({
    data: {
      id: 'client_aarav',
      name: 'Aarav Mehta',
      contactEmail: 'aarav@mehtapremises.com',
      contactPhone: '+91 98765 43210',
      organizationId: org.id
    }
  });

  const clientTechcorp = await prisma.client.create({
    data: {
      id: 'client_techcorp',
      name: 'TechCorp Solutions Inc',
      contactEmail: 'legal@techcorp.com',
      contactPhone: '+1 555 019 2834',
      organizationId: org.id
    }
  });

  // 4. Create Matters
  const matterAaravLease = await prisma.matter.create({
    data: {
      id: 'matter_aarav_lease',
      clientId: clientAarav.id,
      title: 'Aarav Mehta — Commercial Lease',
      matterCode: 'MAT-2026-001',
      status: MatterStatus.active
    }
  });

  void await prisma.matter.create({
    data: {
      id: 'matter_techcorp_nda',
      clientId: clientTechcorp.id,
      title: 'TechCorp — Standard Mutual NDA',
      matterCode: 'MAT-2026-002',
      status: MatterStatus.active
    }
  });


  // 5. Create Templates
  const templateRental = await prisma.legalTemplate.create({
    data: {
      id: 'tpl_rental',
      name: 'Residential & Commercial Lease Agreement',
      category: 'Real Estate',
      description: 'Standardized landlord-tenant lease agreement with clauses for rent, security deposit, notice period, and maintenance duties.',
      originalFileName: 'Master_Lease_Agreement_2026.docx',
      contentTemplate: `<h1>RESIDENTIAL & COMMERCIAL LEASE AGREEMENT</h1>
<p>This Lease Agreement is made and executed on <strong>{{Lease_Start_Date}}</strong> at <strong>{{Jurisdiction_City}}</strong> by and between:</p>

<p><strong>LESSOR (LANDLORD):</strong> <strong>{{Landlord_Name}}</strong>, hereinafter called the LESSOR (which expression shall unless excluded by or repugnant to the context be deemed to include his heirs, executors, administrators, and assigns) of the FIRST PART;</p>

<p>AND</p>

<p><strong>LESSEE (TENANT):</strong> <strong>{{Tenant_Name}}</strong>, hereinafter called the LESSEE (which expression shall unless excluded by or repugnant to the context be deemed to include its successors and permitted assigns) of the SECOND PART.</p>

<h2>1. DEMISED PREMISES</h2>
<p>The Lessor hereby agrees to lease out and the Lessee hereby agrees to take on lease the premises situated at <strong>{{Property_Address}}</strong> (hereinafter referred to as the "Demised Premises").</p>

<h2>2. TERM AND RENT</h2>
<p>The lease term shall be for a duration of <strong>{{Lease_Term_Months}} months</strong> starting from <strong>{{Lease_Start_Date}}</strong>. The Lessee shall pay to the Lessor a monthly rent of <strong>₹{{Monthly_Rent}}</strong> payable on or before the 5th of each calendar month. The Lessee has deposited a interest-free refundable security deposit of <strong>₹{{Security_Deposit}}</strong> with the Lessor.</p>

<h2>3. TERMINATION AND NOTICE PERIOD</h2>
<p>Either party may terminate this agreement by giving <strong>{{Notice_Period_Months}} months</strong> written notice to the other party.</p>

<h2>4. JURISDICTION</h2>
<p>This agreement shall be governed by the laws of India and courts in <strong>{{Jurisdiction_City}}</strong> shall have exclusive jurisdiction.</p>`,
      version: '1.2',
      usageCount: 42,
      status: 'active',
      organizationId: org.id
    }
  });

  const templateNda = await prisma.legalTemplate.create({
    data: {
      id: 'tpl_nda',
      name: 'Non-Disclosure & Confidentiality Agreement (NDA)',
      category: 'IP & Tech',
      description: 'Mutual non-disclosure agreement for M&A diligence, tech partnerships, and corporate consultations.',
      originalFileName: 'Standard_Mutual_NDA_v2.docx',
      contentTemplate: `<h1>MUTUAL NON-DISCLOSURE AGREEMENT</h1>
<p>This Mutual Non-Disclosure Agreement ("Agreement") is entered into as of <strong>{{Effective_Date}}</strong> by and between <strong>{{Party_A_Name}}</strong> and <strong>{{Party_B_Name}}</strong>.</p>

<h2>1. PURPOSE</h2>
<p>The parties wish to explore a potential business relationship concerning: <strong>{{Purpose}}</strong> ("Purpose").</p>

<h2>2. CONFIDENTIALITY OBLIGATIONS</h2>
<p>Each party agrees to maintain in strict confidence all proprietary technical, financial, and legal information for a period of <strong>{{Confidentiality_Years}} years</strong> from the Effective Date.</p>`,
      version: '2.0',
      usageCount: 88,
      status: 'active',
      organizationId: org.id
    }
  });

  // House Rental Agreement Wizard template
  const templateHouseRental = await prisma.legalTemplate.create({
    data: {
      id: 'tpl_house_rental',
      name: 'Residential House Rental Agreement',
      category: 'Real Estate',
      description: 'A guided step-by-step wizard for creating legally structured Residential House Rental Agreements in India. Covers all standard clauses with full conditional question flow — term, rent, deposit, utilities, use of property, termination, governing law, and governing jurisdiction.',
      originalFileName: 'House_Rental_Agreement_Wizard_v1.0',
      contentTemplate: '{{__content__}}',
      version: '1.2',
      usageCount: 0,
      status: 'active',
      organizationId: org.id
    }
  });

  // Agreement of Sale Wizard — guarded registration for re-runnable seeds.
  const existingAgreementOfSale = await prisma.legalTemplate.findUnique({
    where: { id: 'tpl_agreement_of_sale' }
  });
  const agreementOfSaleWasCreated = !existingAgreementOfSale;
  const templateAgreementOfSale = existingAgreementOfSale || await prisma.legalTemplate.create({
    data: {
      id: 'tpl_agreement_of_sale',
      name: 'Agreement of Sale',
      category: 'Real Estate',
      description: 'A guided wizard for Indian Agreements of Sale with party details, title history, consideration, payment schedule, and schedule property details.',
      originalFileName: 'Agreement_of_Sale_Wizard_v1.0',
      contentTemplate: '{{__content__}}',
      version: '1.0',
      usageCount: 0,
      status: 'active',
      organizationId: org.id
    }
  });

  // Release Deed Wizard — guarded registration for re-runnable seeds.
  // The wizard owns its structured state and compiler; this seed entry only
  // registers the template identity used by the application.
  const existingReleaseDeed = await prisma.legalTemplate.findUnique({
    where: { id: 'tpl_release_deed' }
  });
  const releaseDeedWasCreated = !existingReleaseDeed;
  const templateReleaseDeed = existingReleaseDeed || await prisma.legalTemplate.create({
    data: {
      id: 'tpl_release_deed',
      name: 'Release Deed',
      category: 'Real Estate',
      description: 'A guided wizard for Indian Release Deeds with party details, title history, consideration, schedule property, witnesses, and live preview.',
      originalFileName: 'RELEASE DEED.docx',
      contentTemplate: '{{__content__}}',
      version: '1.0',
      usageCount: 0,
      status: 'active',
      organizationId: org.id
    }
  });

  // Dedicated guided Gift Deed identity, separate from Release Deed acquisition options.
  const existingGiftDeed = await prisma.legalTemplate.findUnique({ where: { id: 'tpl_gift_deed' } });
  const templateGiftDeed = existingGiftDeed || await prisma.legalTemplate.create({ data: {
    id: 'tpl_gift_deed', name: 'Gift Deed', category: 'Real Estate',
    description: 'A guided Gift Deed wizard with party details, title history, gift terms, schedule property, witnesses, and live preview.',
    originalFileName: 'Gift_Deed_Wizard_v1.0', contentTemplate: '{{__content__}}', version: '1.0', usageCount: 0, status: 'active', organizationId: org.id,
  } });

  // Dedicated guided Simple Mortgage Deed identity.
  const existingMortgageDeed = await prisma.legalTemplate.findUnique({ where: { id: MORTGAGE_DEED_TEMPLATE_ID } });
  const templateMortgageDeed = existingMortgageDeed || await prisma.legalTemplate.create({ data: {
    id: MORTGAGE_DEED_TEMPLATE_ID, name: 'Simple Mortgage Deed', category: 'Real Estate',
    description: 'A guided Simple Mortgage Deed wizard for borrower, lender, loan, and schedule details with a live HTML preview.',
    originalFileName: 'Simple_Mortgage_Deed_Wizard_v1.0', contentTemplate: '{{__content__}}', version: '1.0', usageCount: 0, status: 'active', organizationId: org.id,
  } });

  // Dedicated guided Trust Deed identity for the HTML wizard.
  const existingTrustDeed = await prisma.legalTemplate.findUnique({ where: { id: 'tpl_trust_deed' } });
  const templateTrustDeed = existingTrustDeed || await prisma.legalTemplate.create({ data: {
    id: 'tpl_trust_deed', name: 'Trust Deed', category: 'General',
    description: 'A guided Trust Deed wizard for execution, authors, corpus, governance, trustees, and witnesses with a live preview.',
    originalFileName: 'Trust_Deed_Wizard_v1.0', contentTemplate: '{{__content__}}', version: '1.0', usageCount: 0, status: 'active', organizationId: org.id,
  } });

  // Dedicated guided Will identity for the HTML wizard.
  const existingWill = await prisma.legalTemplate.findUnique({ where: { id: 'tpl_will' } });
  const templateWill = existingWill || await prisma.legalTemplate.create({ data: {
    id: 'tpl_will', name: 'Will', category: 'General',
    description: 'A guided Will wizard for testator, beneficiary, recital, and schedule details with a live preview.',
    originalFileName: 'Will_Wizard_v1.0', contentTemplate: '{{__content__}}', version: '1.0', usageCount: 0, status: 'active', organizationId: org.id,
  } });

  // Dedicated guided Lease Agreement identity for the HTML wizard.
  const existingLeaseAgreement = await prisma.legalTemplate.findUnique({ where: { id: 'tpl_lease_agreement' } });
  const templateLeaseAgreement = existingLeaseAgreement || await prisma.legalTemplate.create({ data: {
    id: 'tpl_lease_agreement', name: 'Lease Agreement', category: 'Real Estate',
    description: 'A guided Lease Agreement wizard with party details, payment installments, schedule property, witnesses, and a live preview.',
    originalFileName: 'Lease_Agreement_Wizard_v1.0', contentTemplate: '{{__content__}}', version: '1.0', usageCount: 0, status: 'active', organizationId: org.id,
  } });

  const agreementOfSaleVars = [
    ['executionDate', 'Execution Date', VariableType.date, true, '2026-09-13', 'Parties', 1],
    ['executionCity', 'Execution City', VariableType.text, true, 'Bangalore', 'Parties', 2],
    ['vendorSalutation', 'Vendor Salutation', VariableType.text, true, 'Smt.', 'Parties', 3],
    ['vendorName', 'Vendor Name', VariableType.text, true, '', 'Parties', 4],
    ['vendorRelationPrefix', 'Vendor Relationship Prefix', VariableType.text, true, 'W/o', 'Parties', 5],
    ['vendorRelativeName', 'Vendor Relative Name', VariableType.text, true, '', 'Parties', 6],
    ['vendorAge', 'Vendor Age', VariableType.number, true, '0', 'Parties', 7],
    ['vendorAddress', 'Vendor Address', VariableType.address, true, '', 'Parties', 8],
    ['purchaserSalutation', 'Purchaser Salutation', VariableType.text, true, 'Sri', 'Parties', 9],
    ['purchaserName', 'Purchaser Name', VariableType.text, true, '', 'Parties', 10],
    ['purchaserRelationPrefix', 'Purchaser Relationship Prefix', VariableType.text, true, 'S/o', 'Parties', 11],
    ['purchaserRelativeName', 'Purchaser Relative Name', VariableType.text, true, '', 'Parties', 12],
    ['purchaserAge', 'Purchaser Age', VariableType.number, true, '0', 'Parties', 13],
    ['purchaserAddress', 'Purchaser Address', VariableType.address, true, '', 'Parties', 14],
    ['originalOwnerName', 'Original Owner Name', VariableType.text, true, '', 'Title History', 1],
    ['originalOwnerDeathDate', 'Original Owner Death Date', VariableType.date, false, '', 'Title History', 2],
    ['titleAcquisitionNarrative', 'Title Acquisition Narrative', VariableType.multiline, true, '', 'Title History', 3],
    ['priorAgreementNarrative', 'Prior Agreement Narrative', VariableType.multiline, true, '', 'Title History', 4],
    ['successionNarrative', 'Succession Narrative', VariableType.multiline, true, '', 'Title History', 5],
    ['totalSaleConsideration', 'Total Sale Consideration', VariableType.currency, true, '0', 'Consideration & Payments', 1],
    ['advanceReceivedToDate', 'Advance Received to Date', VariableType.currency, true, '0', 'Consideration & Payments', 2],
    ['paymentInstallments', 'Payment Installments', VariableType.multiline, false, '[]', 'Consideration & Payments', 3],
    ['surveyNumber', 'Survey Number', VariableType.text, true, '', 'Schedule Property', 1],
    ['extentDescription', 'Extent Description', VariableType.text, true, '', 'Schedule Property', 2],
    ['village', 'Village', VariableType.text, true, '', 'Schedule Property', 3],
    ['hobli', 'Hobli', VariableType.text, true, '', 'Schedule Property', 4],
    ['taluk', 'Taluk', VariableType.text, true, '', 'Schedule Property', 5],
    ['district', 'District', VariableType.text, true, '', 'Schedule Property', 6],
    ['boundaryEast', 'East Boundary', VariableType.text, true, '', 'Schedule Property', 7],
    ['boundaryWest', 'West Boundary', VariableType.text, true, '', 'Schedule Property', 8],
    ['boundaryNorth', 'North Boundary', VariableType.text, true, '', 'Schedule Property', 9],
    ['boundarySouth', 'South Boundary', VariableType.text, true, '', 'Schedule Property', 10],
    ['witness1Name', 'Witness 1 Name', VariableType.text, false, '', 'Witnesses & Signing', 1],
    ['witness1Address', 'Witness 1 Address', VariableType.address, false, '', 'Witnesses & Signing', 2],
    ['witness2Name', 'Witness 2 Name', VariableType.text, false, '', 'Witnesses & Signing', 3],
    ['witness2Address', 'Witness 2 Address', VariableType.address, false, '', 'Witnesses & Signing', 4],
  ].map(([key, label, type, required, defaultValue, section, stepOrder]) => ({
    templateId: templateAgreementOfSale.id,
    key: key as string,
    label: label as string,
    type: type as VariableType,
    required: required as boolean,
    defaultValue: defaultValue as string,
    section: section as string,
    stepOrder: stepOrder as number,
  }));

  const releaseDeedVars = [
    { key: 'originalOwnerName', label: 'Original Owner Name', type: VariableType.text, required: false, defaultValue: '', section: 'Title History', stepOrder: 1 },
  ];

  // 6. Create Template Variables
  await prisma.templateVariable.createMany({
    data: [
      { templateId: templateRental.id, key: 'Landlord_Name', label: 'Landlord / Lessor Name', type: VariableType.text, required: true, defaultValue: 'Adv. Suresh Oberoi' },
      { templateId: templateRental.id, key: 'Tenant_Name', label: 'Tenant / Lessee Name', type: VariableType.text, required: true, defaultValue: 'Aarav Mehta' },
      { templateId: templateRental.id, key: 'Property_Address', label: 'Premises Address', type: VariableType.address, required: true, defaultValue: 'Flat 402, Lotus Towers, MG Road, Bengaluru' },
      { templateId: templateRental.id, key: 'Monthly_Rent', label: 'Monthly Rent (₹)', type: VariableType.currency, required: true, defaultValue: '45000' },
      { templateId: templateRental.id, key: 'Security_Deposit', label: 'Security Deposit (₹)', type: VariableType.currency, required: true, defaultValue: '270000' },
      { templateId: templateRental.id, key: 'Lease_Start_Date', label: 'Lease Commencement Date', type: VariableType.date, required: true, defaultValue: '2026-09-01' },
      { templateId: templateRental.id, key: 'Lease_Term_Months', label: 'Lease Duration (Months)', type: VariableType.number, required: true, defaultValue: '11' },
      { templateId: templateRental.id, key: 'Notice_Period_Months', label: 'Notice Period (Months)', type: VariableType.number, required: true, defaultValue: '2' },
      { templateId: templateRental.id, key: 'Jurisdiction_City', label: 'Court Jurisdiction City', type: VariableType.text, required: true, defaultValue: 'Bengaluru' },
      // NDA
      { templateId: templateNda.id, key: 'Party_A_Name', label: 'Disclosing Party Name', type: VariableType.text, required: true, defaultValue: 'Apex Legal Advocates' },
      { templateId: templateNda.id, key: 'Party_B_Name', label: 'Receiving Party Name', type: VariableType.text, required: true, defaultValue: 'TechCorp Solutions Inc' },
      { templateId: templateNda.id, key: 'Purpose', label: 'Evaluation Purpose', type: VariableType.multiline, required: true, defaultValue: 'Evaluating potential merger and technical API integration.' },
      { templateId: templateNda.id, key: 'Confidentiality_Years', label: 'Term Duration (Years)', type: VariableType.number, required: true, defaultValue: '3' },
      { templateId: templateNda.id, key: 'Effective_Date', label: 'Effective Date', type: VariableType.date, required: true, defaultValue: '2026-08-04' },
      // House Rental Wizard — core required variables
      { templateId: templateHouseRental.id, key: 'governingLaw', label: 'State / Union Territory', type: VariableType.select, required: true, defaultValue: 'KA', options: ['AN','AP','AR','AS','BR','CH','CT','DN','DL','GA','GJ','HR','HP','JK','JH','KA','KL','LA','LD','MP','MH','MN','ML','MZ','NL','OD','PY','PB','RJ','SK','TN','TG','TR','UP','UK','WB'] },
      { templateId: templateHouseRental.id, key: 'leaseTermType', label: 'Lease Term Type', type: VariableType.select, required: true, defaultValue: 'fixedTerm', options: ['fixedTerm', 'automaticRenewal'] },
      { templateId: templateHouseRental.id, key: 'leaseStartDate', label: 'Rental Start Date', type: VariableType.date, required: true, defaultValue: '2026-09-01' },
      { templateId: templateHouseRental.id, key: 'fixedEndDateEnd', label: 'Rental End Date', type: VariableType.date, required: false, defaultValue: '2027-07-31' },
      { templateId: templateHouseRental.id, key: 'possessionDate', label: 'Possession Date', type: VariableType.date, required: true, defaultValue: '2026-09-01' },
      { templateId: templateHouseRental.id, key: 'renewalTermType', label: 'Renewal Term', type: VariableType.select, required: false, defaultValue: '11months', options: ['11months','1month','3months','6months','1year','other'] },
      { templateId: templateHouseRental.id, key: 'propertyAddress', label: 'Rental Property Address', type: VariableType.address, required: true, defaultValue: '' },
      { templateId: templateHouseRental.id, key: 'furnished', label: 'Furnishing Level', type: VariableType.select, required: true, defaultValue: 'unfurnished', options: ['fully','semi','unfurnished'] },
      { templateId: templateHouseRental.id, key: 'landlordName', label: 'Landlord Full Name', type: VariableType.text, required: true, defaultValue: '' },
      { templateId: templateHouseRental.id, key: 'landlordType', label: 'Landlord Type', type: VariableType.select, required: true, defaultValue: 'individual', options: ['individual','company'] },
      { templateId: templateHouseRental.id, key: 'landlordAddress', label: 'Landlord Address', type: VariableType.address, required: false, defaultValue: '' },
      { templateId: templateHouseRental.id, key: 'tenantName', label: 'Tenant Full Name', type: VariableType.text, required: true, defaultValue: '' },
      { templateId: templateHouseRental.id, key: 'tenantCurrentAddress', label: 'Tenant Current Address', type: VariableType.address, required: false, defaultValue: '' },
      { templateId: templateHouseRental.id, key: 'rent', label: 'Monthly Rent (₹)', type: VariableType.currency, required: true, defaultValue: '0' },
      { templateId: templateHouseRental.id, key: 'rentPaymentPeriod', label: 'Rent Payment Frequency', type: VariableType.select, required: true, defaultValue: 'monthly', options: ['monthly','weekly','daily'] },
      { templateId: templateHouseRental.id, key: 'securityDeposit', label: 'Security Deposit Required?', type: VariableType.select, required: false, defaultValue: 'no', options: ['yes','no'] },
      { templateId: templateHouseRental.id, key: 'securityDepositAmount', label: 'Security Deposit Amount (₹)', type: VariableType.currency, required: false, defaultValue: '0' },
      { templateId: templateHouseRental.id, key: 'pets', label: 'Pets Policy', type: VariableType.select, required: false, defaultValue: 'withconsent', options: ['withconsent','yes','no'] },
      { templateId: templateHouseRental.id, key: 'smoking', label: 'Smoking Allowed?', type: VariableType.select, required: false, defaultValue: 'no', options: ['yes','no'] },
      { templateId: templateHouseRental.id, key: 'subletting', label: 'Subletting Allowed?', type: VariableType.select, required: false, defaultValue: 'no', options: ['yes','no'] },
      { templateId: templateHouseRental.id, key: 'terminationNotice', label: 'Termination Notice Required?', type: VariableType.select, required: false, defaultValue: 'dns', options: ['yes','no','dns'] },
      { templateId: templateHouseRental.id, key: 'guarantorRequired', label: 'Guarantor Required?', type: VariableType.select, required: false, defaultValue: 'no', options: ['yes','no'] },
      { templateId: templateHouseRental.id, key: 'inspectionReport', label: 'Inspection Report?', type: VariableType.select, required: false, defaultValue: 'dns', options: ['yes','no','dns'] },
      { templateId: templateHouseRental.id, key: 'signingCity', label: 'Signing City', type: VariableType.text, required: false, defaultValue: 'Bengaluru' },
      { templateId: templateHouseRental.id, key: 'longformDate', label: 'Signing Date', type: VariableType.date, required: false, defaultValue: '2026-09-01' },
      // Custom variables for tpl_house_rental
      { templateId: templateHouseRental.id, key: 'Commercial_Usage_Prohibition', label: 'Commercial & Subletting Restrictions', type: VariableType.text, required: false, defaultValue: 'Strictly prohibited without prior written consent', clause: '<p>Commercial usage and subletting are <strong>{{Commercial_Usage_Prohibition}}</strong>.</p>', insertionStrategy: 'SECTION_ANCHOR', insertionTarget: 'Term' },
      { templateId: templateHouseRental.id, key: 'Painting_Deduction_Cap', label: 'Painting Cost Deduction Cap (₹)', type: VariableType.currency, required: false, defaultValue: '10000', clause: '<p>Any painting cost deduction at the end of the tenancy shall be capped at <strong>₹{{Painting_Deduction_Cap}}</strong>.</p>', insertionStrategy: 'SECTION_ANCHOR', insertionTarget: '2. TERM AND RENT' }
      , ...(agreementOfSaleWasCreated ? agreementOfSaleVars : [])
    ]
  });

  // Existing installations may already contain the guarded template row but
  // not its Release Deed metadata. Add only the missing Release-specific
  // variables; never duplicate an existing key.
  const existingReleaseVariable = await prisma.templateVariable.findFirst({
    where: { templateId: templateReleaseDeed.id, key: 'originalOwnerName' },
    select: { id: true },
  });
  if (!existingReleaseVariable) {
    await prisma.templateVariable.createMany({
      data: releaseDeedVars.map(variable => ({ ...variable, templateId: templateReleaseDeed.id })),
      skipDuplicates: true,
    });
  }

  // 7. Create Template Versions
  const rentalVars = [
    { key: 'Landlord_Name', label: 'Landlord / Lessor Name', type: 'text', required: true, defaultValue: 'Adv. Suresh Oberoi' },
    { key: 'Tenant_Name', label: 'Tenant / Lessee Name', type: 'text', required: true, defaultValue: 'Aarav Mehta' },
    { key: 'Property_Address', label: 'Premises Address', type: 'address', required: true, defaultValue: 'Flat 402, Lotus Towers, MG Road, Bengaluru' },
    { key: 'Monthly_Rent', label: 'Monthly Rent (₹)', type: 'currency', required: true, defaultValue: '45000' },
    { key: 'Security_Deposit', label: 'Security Deposit (₹)', type: 'currency', required: true, defaultValue: '270000' },
    { key: 'Lease_Start_Date', label: 'Lease Commencement Date', type: 'date', required: true, defaultValue: '2026-09-01' },
    { key: 'Lease_Term_Months', label: 'Lease Duration (Months)', type: 'number', required: true, defaultValue: '11' },
    { key: 'Notice_Period_Months', label: 'Notice Period (Months)', type: 'number', required: true, defaultValue: '2' },
    { key: 'Jurisdiction_City', label: 'Court Jurisdiction City', type: 'text', required: true, defaultValue: 'Bengaluru' }
  ];

  const ndaVars = [
    { key: 'Party_A_Name', label: 'Disclosing Party Name', type: 'text', required: true, defaultValue: 'Apex Legal Advocates' },
    { key: 'Party_B_Name', label: 'Receiving Party Name', type: 'text', required: true, defaultValue: 'TechCorp Solutions Inc' },
    { key: 'Purpose', label: 'Evaluation Purpose', type: 'multiline', required: true, defaultValue: 'Evaluating potential merger and technical API integration.' },
    { key: 'Confidentiality_Years', label: 'Term Duration (Years)', type: 'number', required: true, defaultValue: '3' },
    { key: 'Effective_Date', label: 'Effective Date', type: 'date', required: true, defaultValue: '2026-08-04' }
  ];

  const houseRentalVars = [
    { key: 'governingLaw', label: 'State / Union Territory', type: 'select', required: true, defaultValue: 'KA', options: ['AN','AP','AR','AS','BR','CH','CT','DN','DL','GA','GJ','HR','HP','JK','JH','KA','KL','LA','LD','MP','MH','MN','ML','MZ','NL','OD','PY','PB','RJ','SK','TN','TG','TR','UP','UK','WB'] },
    { key: 'leaseTermType', label: 'Lease Term Type', type: 'select', required: true, defaultValue: 'fixedTerm', options: ['fixedTerm', 'automaticRenewal'] },
    { key: 'leaseStartDate', label: 'Rental Start Date', type: 'date', required: true, defaultValue: '2026-09-01' },
    { key: 'fixedEndDateEnd', label: 'Rental End Date', type: 'date', required: false, defaultValue: '2027-07-31' },
    { key: 'possessionDate', label: 'Possession Date', type: 'date', required: true, defaultValue: '2026-09-01' },
    { key: 'renewalTermType', label: 'Renewal Term', type: 'select', required: false, defaultValue: '11months', options: ['11months','1month','3months','6months','1year','other'] },
    { key: 'propertyAddress', label: 'Rental Property Address', type: 'address', required: true, defaultValue: '' },
    { key: 'furnished', label: 'Furnishing Level', type: 'select', required: true, defaultValue: 'unfurnished', options: ['fully','semi','unfurnished'] },
    { key: 'landlordName', label: 'Landlord Full Name', type: 'text', required: true, defaultValue: '' },
    { key: 'landlordType', label: 'Landlord Type', type: 'select', required: true, defaultValue: 'individual', options: ['individual','company'] },
    { key: 'landlordAddress', label: 'Landlord Address', type: 'address', required: false, defaultValue: '' },
    { key: 'tenantName', label: 'Tenant Full Name', type: 'text', required: true, defaultValue: '' },
    { key: 'tenantCurrentAddress', label: 'Tenant Current Address', type: 'address', required: false, defaultValue: '' },
    { key: 'rent', label: 'Monthly Rent (₹)', type: 'currency', required: true, defaultValue: '0' },
    { key: 'rentPaymentPeriod', label: 'Rent Payment Frequency', type: 'select', required: true, defaultValue: 'monthly', options: ['monthly','weekly','daily'] },
    { key: 'securityDeposit', label: 'Security Deposit Required?', type: 'select', required: false, defaultValue: 'no', options: ['yes','no'] },
    { key: 'securityDepositAmount', label: 'Security Deposit Amount (₹)', type: 'currency', required: false, defaultValue: '0' },
    { key: 'pets', label: 'Pets Policy', type: 'select', required: false, defaultValue: 'withconsent', options: ['withconsent','yes','no'] },
    { key: 'smoking', label: 'Smoking Allowed?', type: 'select', required: false, defaultValue: 'no', options: ['yes','no'] },
    { key: 'subletting', label: 'Subletting Allowed?', type: 'select', required: false, defaultValue: 'no', options: ['yes','no'] },
    { key: 'terminationNotice', label: 'Termination Notice Required?', type: 'select', required: false, defaultValue: 'dns', options: ['yes','no','dns'] },
    { key: 'guarantorRequired', label: 'Guarantor Required?', type: 'select', required: false, defaultValue: 'no', options: ['yes','no'] },
    { key: 'inspectionReport', label: 'Inspection Report?', type: 'select', required: false, defaultValue: 'dns', options: ['yes','no','dns'] },
    { key: 'signingCity', label: 'Signing City', type: 'text', required: false, defaultValue: 'Bengaluru' },
    { key: 'longformDate', label: 'Signing Date', type: 'date', required: false, defaultValue: '2026-09-01' }
  ];

  await prisma.templateVersion.createMany({
    data: [
      { templateId: templateRental.id, version: '1.0', variablesSnapshot: rentalVars as any, versionText: 'v1.0 version text placeholder', changeSummary: 'Initial standard template creation.', editedById: partner.id },
      { templateId: templateRental.id, version: '1.1', variablesSnapshot: rentalVars as any, versionText: 'v1.1 version text placeholder', changeSummary: 'Updated demised premises description.', editedById: partner.id },
      { templateId: templateRental.id, version: '1.2', variablesSnapshot: rentalVars as any, versionText: 'v1.2 version text placeholder', changeSummary: 'Merged security deposit variables and added lease term field.', editedById: partner.id },
      // NDA
      { templateId: templateNda.id, version: '1.0', variablesSnapshot: ndaVars as any, versionText: 'v1.0 NDA version text', changeSummary: 'Initial standard NDA draft.', editedById: partner.id },
      { templateId: templateNda.id, version: '2.0', variablesSnapshot: ndaVars as any, versionText: 'v2.0 NDA version text', changeSummary: 'Upgraded mutual diligence clauses to modern corporate compliance norms.', editedById: partner.id },
      // House Rental Wizard — v1.0 initial snapshot
      { templateId: templateHouseRental.id, version: '1.0', variablesSnapshot: houseRentalVars as any, versionText: '{{__content__}}', changeSummary: 'Initial House Rental Agreement Wizard v1.0. Full question flow, 12-section document structure, conditional clause engine.', editedById: partner.id },
      // House Rental Wizard — v1.1 snapshot
      { templateId: templateHouseRental.id, version: '1.1', variablesSnapshot: [
        ...houseRentalVars,
        { key: 'Commercial_Usage_Prohibition', label: 'Commercial & Subletting Restrictions', type: 'text', required: false, defaultValue: 'Strictly prohibited without prior written consent', clause: '<p>Commercial usage and subletting are <strong>{{Commercial_Usage_Prohibition}}</strong>.</p>', insertionStrategy: 'SECTION_ANCHOR', insertionTarget: 'Term' }
      ] as any, versionText: '{{__content__}}', changeSummary: 'Customization approved: merged 1 variable(s). Reason: Enforces strict residential zoning compliance under local state tenancy laws.', editedById: partner.id },
      // House Rental Wizard — v1.2 snapshot
      { templateId: templateHouseRental.id, version: '1.2', variablesSnapshot: [
        ...houseRentalVars,
        { key: 'Commercial_Usage_Prohibition', label: 'Commercial & Subletting Restrictions', type: 'text', required: false, defaultValue: 'Strictly prohibited without prior written consent', clause: '<p>Commercial usage and subletting are <strong>{{Commercial_Usage_Prohibition}}</strong>.</p>', insertionStrategy: 'SECTION_ANCHOR', insertionTarget: 'Term' },
        { key: 'Painting_Deduction_Cap', label: 'Painting Cost Deduction Cap (₹)', type: 'currency', required: false, defaultValue: '10000', clause: '<p>Any painting cost deduction at the end of the tenancy shall be capped at <strong>₹{{Painting_Deduction_Cap}}</strong>.</p>', insertionStrategy: 'SECTION_ANCHOR', insertionTarget: '2. TERM AND RENT' }
      ] as any, versionText: '{{__content__}}', changeSummary: 'Customization approved: merged 1 variable(s). Reason: Standardized wear-and-tear painting deduction at tenancy conclusion.', editedById: partner.id },
      ...(agreementOfSaleWasCreated ? [{ templateId: templateAgreementOfSale.id, version: '1.0', variablesSnapshot: agreementOfSaleVars as any, versionText: '{{__content__}}', changeSummary: 'Initial Agreement of Sale Wizard v1.0.', editedById: partner.id }] : []),
      ...(releaseDeedWasCreated ? [{ templateId: templateReleaseDeed.id, version: '1.0', variablesSnapshot: [], versionText: '{{__content__}}', changeSummary: 'Initial Release Deed Wizard v1.0.', editedById: partner.id }] : []),
      ...(!existingGiftDeed ? [{ templateId: templateGiftDeed.id, version: '1.0', variablesSnapshot: [], versionText: '{{__content__}}', changeSummary: 'Initial Gift Deed Wizard v1.0.', editedById: partner.id }] : []),
      ...(!existingMortgageDeed ? [{ templateId: templateMortgageDeed.id, version: '1.0', variablesSnapshot: [], versionText: '{{__content__}}', changeSummary: 'Initial Simple Mortgage Deed Wizard v1.0.', editedById: partner.id }] : []),
      ...(!existingTrustDeed ? [{ templateId: templateTrustDeed.id, version: '1.0', variablesSnapshot: [], versionText: '{{__content__}}', changeSummary: 'Initial Trust Deed Wizard v1.0.', editedById: partner.id }] : []),
      ...(!existingWill ? [{ templateId: templateWill.id, version: '1.0', variablesSnapshot: [], versionText: '{{__content__}}', changeSummary: 'Initial Will Wizard v1.0.', editedById: partner.id }] : []),
      ...(!existingLeaseAgreement ? [{ templateId: templateLeaseAgreement.id, version: '1.0', variablesSnapshot: [], versionText: '{{__content__}}', changeSummary: 'Initial Lease Agreement Wizard v1.0.', editedById: partner.id }] : [])
    ]
  });

  const existingReleaseVersion = await prisma.templateVersion.findFirst({
    where: { templateId: templateReleaseDeed.id, version: '1.0' },
    select: { id: true },
  });
  if (!existingReleaseVersion) {
    await prisma.templateVersion.create({
      data: {
        templateId: templateReleaseDeed.id,
        version: '1.0',
        variablesSnapshot: releaseDeedVars as any,
        versionText: '{{__content__}}',
        changeSummary: 'Initial Release Deed Wizard v1.0.',
        editedById: partner.id,
      },
    });
  }


  // 8. Create Template Customization Request
  await prisma.customizationRequest.create({
    data: {
      id: 'cust_101',
      templateId: templateRental.id,
      requestedById: lawyer.id,
      customVariables: [
        { id: 'cv_new1', key: 'Late_Fee_Percentage', label: 'Late Payment Interest Rate (%)', type: 'number', required: false, defaultValue: '1.5' }
      ],
      reason: 'Client requested explicit late rent payment interest clause for commercial properties.',
      status: CustomizationRequestStatus.pending
    }
  });

  // 9. Create Legal Document
  const doc = await prisma.legalDocument.create({
    data: {
      id: 'doc_101',
      templateId: templateRental.id,
      templateVersionAtGeneration: '1.2',
      title: 'Lease Agreement - Aarav Mehta Premises',
      clientId: clientAarav.id,
      matterId: matterAaravLease.id,
      authorId: lawyer.id,
      status: DocumentStatus.under_review,
      priority: TaskPriority.high,
      dueDate: new Date('2026-08-06'),
      content: `<h1>RESIDENTIAL & COMMERCIAL LEASE AGREEMENT</h1>
<p>This Lease Agreement is made and executed on <strong>2026-09-01</strong> at <strong>Bengaluru</strong> by and between:</p>

<p><strong>LESSOR (LANDLORD):</strong> <strong>Adv. Suresh Oberoi</strong>, hereinafter called the LESSOR of the FIRST PART;</p>

<p>AND</p>

<p><strong>LESSEE (TENANT):</strong> <strong>Aarav Mehta</strong>, hereinafter called the LESSEE of the SECOND PART.</p>

<h2>1. DEMISED PREMISES</h2>
<p>The Lessor hereby agrees to lease out the premises situated at <strong>Flat 402, Lotus Towers, MG Road, Bengaluru</strong>.</p>

<h2>2. TERM AND RENT</h2>
<p>The lease term shall be for a duration of <strong>11 months</strong> starting from <strong>2026-09-01</strong>. The Lessee shall pay to the Lessor a monthly rent of <strong>₹45,000</strong> payable on or before the 5th of each calendar month. The Lessee has deposited a security deposit of <strong>₹2,70,000</strong>.</p>

<h2>3. TERMINATION AND NOTICE PERIOD</h2>
<p>Either party may terminate this agreement by giving <strong>2 months</strong> written notice to the other party.</p>`,
      variables: {
        Landlord_Name: 'Adv. Suresh Oberoi',
        Tenant_Name: 'Aarav Mehta',
        Property_Address: 'Flat 402, Lotus Towers, MG Road, Bengaluru',
        Monthly_Rent: '45000',
        Security_Deposit: '270000',
        Lease_Start_Date: '2026-09-01',
        Lease_Term_Months: '11',
        Notice_Period_Months: '2',
        Jurisdiction_City: 'Bengaluru'
      },
      currentVersion: 2,
      organizationId: org.id
    }
  });

  // 10. Create Document Versions
  await prisma.documentVersion.createMany({
    data: [
      {
        documentId: doc.id,
        versionNumber: 1,
        content: `<h1>RESIDENTIAL LEASE AGREEMENT</h1><p>Monthly rent ₹40,000 with 2 months notice period.</p>`,
        variablesState: { Monthly_Rent: '40000', Notice_Period_Months: '2' },
        changeDescription: 'Initial draft generated from Lease Agreement template.',
        authorId: lawyer.id,
        createdAt: new Date('2026-08-03T11:00:00Z')
      },
      {
        documentId: doc.id,
        versionNumber: 2,
        content: `<h1>RESIDENTIAL & COMMERCIAL LEASE AGREEMENT</h1><p>This Lease Agreement is executed by Suresh Oberoi and Aarav Mehta. Monthly rent: ₹45,000.</p>`,
        variablesState: { Monthly_Rent: '45000', Notice_Period_Months: '2' },
        changeDescription: 'Updated monthly rent variable to ₹45,000 per landlord request.',
        authorId: lawyer.id,
        createdAt: new Date('2026-08-04T09:30:00Z')
      }
    ]
  });

  // 11. Create Inline Comments
  await prisma.inlineComment.create({
    data: {
      id: 'cmt_1',
      documentId: doc.id,
      authorId: partner.id,
      selectedText: 'Monthly rent of ₹45,000',
      commentText: 'Please verify if GST tax is applicable on this commercial tenant.',
      resolved: false,
      createdAt: new Date('2026-08-04T10:15:00Z')
    }
  });

  // 12. Create Workflow Task
  await prisma.workflowTask.create({
    data: {
      id: 'task_201',
      documentId: doc.id,
      templateId: templateRental.id,
      title: 'Draft Commercial Lease - Aarav Mehta',
      clientId: clientAarav.id,
      matterId: matterAaravLease.id,
      assigneeId: lawyer.id,
      assignedById: partner.id,
      status: TaskStatus.under_review,
      priority: TaskPriority.urgent,
      dueDate: new Date('2026-08-06'),
      notes: 'Incorporate special early termination penalty clause if tenant exits before 12 months.',
      requirements: 'Draft agreement using firm master template, verify rent escalation clause at 5% annually, and submit for partner sign-off.',
      organizationId: org.id,
      createdAt: new Date('2026-08-03T09:00:00Z')
    }
  });

  // 13. Create Activity Logs
  await prisma.activityLog.createMany({
    data: [
      {
        id: 'log_1',
        userId: lawyer.id,
        action: 'Saved Version Snapshot v2',
        entityType: EntityType.document,
        entityId: doc.id,
        entityName: 'Lease Agreement - Aarav Mehta Premises',
        details: 'Updated rent variable to ₹45,000 and submitted draft for Partner review.',
        organizationId: org.id,
        timestamp: new Date('2026-08-04T09:30:00Z')
      },
      {
        id: 'log_2',
        userId: partner.id,
        action: 'Assigned Urgent Task',
        entityType: EntityType.task,
        entityId: 'task_201',
        entityName: 'Draft Commercial Lease - Aarav Mehta',
        details: 'Assigned task to Adv. Ananya Roy with Urgent Case Priority.',
        organizationId: org.id,
        timestamp: new Date('2026-08-03T09:00:00Z')
      }
    ]
  });

  // 14. Create Notifications
  await prisma.notification.createMany({
    data: [
      {
        id: 'notif_1',
        userId: partner.id,
        title: 'Document Submitted For Partner Review',
        message: 'Adv. Ananya Roy submitted "Lease Agreement - Aarav Mehta" for your review and approval.',
        type: NotificationType.review,
        linkId: doc.id,
        read: false,
        createdAt: new Date(Date.now() - 10 * 60 * 1000) // 10 mins ago
      },
      {
        id: 'notif_2',
        userId: partner.id,
        title: 'Pending Template Customization Request',
        message: 'Adv. Ananya Roy requested custom variable addition to "Residential & Commercial Lease Agreement".',
        type: NotificationType.customization,
        linkId: templateRental.id,
        read: false,
        createdAt: new Date(Date.now() - 60 * 60 * 1000) // 1 hour ago
      }
    ]
  });

  console.log('Database successfully seeded!');
}

main()
  .catch((e) => {
    console.error('Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
