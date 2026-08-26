// Test script for customization propagation and versioning
import { prisma } from '../lib/prisma';
import { approveRequest, submitCustomizationRequest } from '../services/templates.service';
import { generateDocument } from '../services/documents.service';
import { insertClause } from '../repositories/templates.repository';
import { UserRole } from '@prisma/client';

async function logTest(name: string, p: Promise<any>): Promise<boolean> {
  try {
    await p;
    console.log(`[PASS] ${name}`);
    return true;
  } catch (e: any) {
    console.log(`[FAIL] ${name} — ${e.message}`);
    return false;
  }
}

async function runTests() {
  console.log('==================================================');
  console.log('Running Customization Propagation Automated Tests');
  console.log('==================================================\n');

  const partner = await prisma.user.findFirst({ where: { role: UserRole.BOSS } });
  const lawyer = await prisma.user.findFirst({ where: { role: UserRole.EMPLOYEE } });
  const client = await prisma.client.findFirst();
  const matter = await prisma.matter.findFirst();

  if (!partner || !lawyer || !client || !matter) {
    console.error('Database must be seeded first to run tests.');
    process.exit(1);
  }

  // Create a clean isolated template for testing
  const template = await prisma.legalTemplate.create({
    data: {
      name: 'Customization Test Template',
      category: 'Real Estate',
      description: 'Template for testing customization and versioning.',
      originalFileName: 'test.docx',
      contentTemplate: `<h1>LEASE</h1>\n<h2>1. PREMISES</h2>\n<p>Address: {{Property_Address}}</p>\n<h2>2. TERM AND RENT</h2>\n<p>Rent: {{Monthly_Rent}}</p>\n<h2>3. TERMINATION</h2>\n<p>Notice: {{Notice_Period}}</p>`,
      version: '1.0',
      organizationId: partner.organizationId,
      variables: {
        create: [
          { key: 'Property_Address', label: 'Address', type: 'address', required: true },
          { key: 'Monthly_Rent', label: 'Rent', type: 'currency', required: true, defaultValue: '1000' },
          { key: 'Notice_Period', label: 'Notice', type: 'number', required: true, defaultValue: '2' }
        ]
      }
    }
  });

  // Create initial v1.0 snapshot manually to mirror creation repo logic
  await prisma.templateVersion.create({
    data: {
      templateId: template.id,
      version: '1.0',
      versionText: template.contentTemplate,
      changeSummary: 'Initial.',
      editedById: partner.id,
      variablesSnapshot: [
        { key: 'Property_Address', label: 'Address', type: 'address', required: true, options: [] },
        { key: 'Monthly_Rent', label: 'Rent', type: 'currency', required: true, defaultValue: '1000', options: [] },
        { key: 'Notice_Period', label: 'Notice', type: 'number', required: true, defaultValue: '2', options: [] }
      ] as any
    }
  });

  // 1. Test insertClause Utility directly
  console.log('--- insertClause Unit Tests ---');
  
  await logTest('insertClause: SECTION_ANCHOR target found', (async () => {
    const res = insertClause(template.contentTemplate, '<p>Inserted Clause</p>', 'SECTION_ANCHOR', '2. TERM AND RENT');
    if (!res.includes('<p>Inserted Clause</p>\n<h2>3. TERMINATION</h2>')) {
      throw new Error('Clause was not inserted before Section 3.');
    }
  })());

  await logTest('insertClause: SECTION_ANCHOR missing target throws', (async () => {
    try {
      insertClause(template.contentTemplate, '<p>Clause</p>', 'SECTION_ANCHOR', '99. INVALID');
      throw new Error('Should have thrown.');
    } catch (e: any) {
      if (!e.message.includes('not found')) throw e;
    }
  })());

  await logTest('insertClause: SECTION_ANCHOR missing boundary/next heading throws', (async () => {
    try {
      insertClause(template.contentTemplate, '<p>Clause</p>', 'SECTION_ANCHOR', '3. TERMINATION');
      throw new Error('Should have thrown.');
    } catch (e: any) {
      if (!e.message.includes('Boundary error')) throw e;
    }
  })());

  await logTest('insertClause: TEXT_ANCHOR target found', (async () => {
    const res = insertClause(template.contentTemplate, '<p>Text Clause</p>', 'TEXT_ANCHOR', 'Address: {{Property_Address}}');
    if (!res.includes('Address: {{Property_Address}}\n<p>Text Clause</p>')) {
      throw new Error('Clause was not inserted after text anchor.');
    }
  })());

  await logTest('insertClause: REPLACE_EXISTING target found', (async () => {
    const res = insertClause(template.contentTemplate, '<strong>[Replaced]</strong>', 'REPLACE_EXISTING', '{{Monthly_Rent}}');
    if (res.includes('{{Monthly_Rent}}') || !res.includes('<strong>[Replaced]</strong>')) {
      throw new Error('Target was not replaced.');
    }
  })());

  await logTest('insertClause: END_OF_DOCUMENT', (async () => {
    const res = insertClause(template.contentTemplate, '<p>Footer</p>', 'END_OF_DOCUMENT');
    if (!res.endsWith('<p>Footer</p>')) {
      throw new Error('Clause was not appended at the end.');
    }
  })());

  // 2. Customization approval and transaction E2E
  console.log('\n--- Customization Request & Approval Tests ---');

  let req1Id = '';
  await logTest('submitCustomizationRequest: Success', (async () => {
    const req = await submitCustomizationRequest({
      templateId: template.id,
      reason: 'Need custom lock-in period details.',
      customVariables: [{
        key: 'Lockin_Period',
        label: 'Lock-in Period',
        type: 'number',
        required: false,
        defaultValue: '11',
        options: [],
        clause: '<p>Minimum lock-in of <strong>{{Lockin_Period}}</strong> months.</p>',
        insertionStrategy: 'SECTION_ANCHOR',
        insertionTarget: '2. TERM AND RENT'
      } as any]
    }, lawyer.id, lawyer.organizationId);
    req1Id = req.id;
  })());

  await logTest('submitCustomizationRequest: Block duplicate pending', (async () => {
    try {
      await submitCustomizationRequest({
        templateId: template.id,
        reason: 'Duplicate reason.',
        customVariables: [{ key: 'Another_Var', label: 'Label', type: 'text', required: false, options: [] }]
      }, lawyer.id, lawyer.organizationId);
      throw new Error('Should have blocked duplicate pending request.');
    } catch (e: any) {
      if (e.statusCode !== 409) throw e;
    }
  })());

  await logTest('submitCustomizationRequest: Block duplicate variable key', (async () => {
    const freshTemplate = await prisma.legalTemplate.create({
      data: {
        name: 'Fresh Key Test Template',
        category: 'Real Estate',
        description: 'Template for testing duplicate keys.',
        originalFileName: 'test.docx',
        contentTemplate: 'Content',
        version: '1.0',
        organizationId: partner.organizationId,
        variables: { create: [{ key: 'Property_Address', label: 'Address', type: 'address', required: true }] }
      }
    });

    try {
      await submitCustomizationRequest({
        templateId: freshTemplate.id,
        reason: 'Reason.',
        customVariables: [{ key: 'Property_Address', label: 'Address', type: 'address', required: true, options: [] }]
      }, lawyer.id, lawyer.organizationId);
      throw new Error('Should have blocked request with duplicate key.');
    } catch (e: any) {
      if (e.statusCode !== 409) throw e;
    } finally {
      await prisma.legalTemplate.delete({ where: { id: freshTemplate.id } }).catch(()=>{});
    }
  })());

  await logTest('approveRequest: Valid SECTION_ANCHOR creates V1.1 and snapshots variables', (async () => {
    const updated = await approveRequest(req1Id, partner.id, partner.name, partner.organizationId);
    if (updated.version !== '1.1') {
      throw new Error(`Expected version 1.1, got ${updated.version}`);
    }
    if (!updated.contentTemplate.includes('<p>Minimum lock-in of <strong>{{Lockin_Period}}</strong> months.</p>\n<h2>3. TERMINATION</h2>')) {
      throw new Error('Clause was not merged in contentTemplate.');
    }

    const versionHistory = await prisma.templateVersion.findMany({
      where: { templateId: template.id },
      orderBy: { editedAt: 'desc' }
    });

    if (versionHistory.length !== 2) {
      throw new Error(`Expected 2 snapshots, got ${versionHistory.length}`);
    }

    const v1_1 = versionHistory[0];
    if (v1_1.version !== '1.1') {
      throw new Error(`Snapshot version mismatch: ${v1_1.version}`);
    }

    const vars = v1_1.variablesSnapshot as any[];
    if (!vars || vars.length !== 4 || !vars.some(v => v.key === 'Lockin_Period')) {
      throw new Error('variablesSnapshot does not contain all variables including new Lockin_Period.');
    }
  })());

  await logTest('approveRequest: Block duplicate approval', (async () => {
    try {
      await approveRequest(req1Id, partner.id, partner.name, partner.organizationId);
      throw new Error('Should have blocked duplicate approval.');
    } catch (e: any) {
      if (e.statusCode !== 422) throw e;
    }
  })());

  // 3. Document validation and placeholders
  console.log('\n--- Document Compiler & Validation Tests ---');

  await logTest('generateDocument: Provided values substituted', (async () => {
    const doc = await generateDocument({
      templateId: template.id,
      clientId: client.id,
      matterId: matter.id,
      priority: 'medium',
      variables: {
        Property_Address: '456 Oak Avenue',
        Monthly_Rent: '1200',
        Notice_Period: '3',
        Lockin_Period: '24'
      }
    }, lawyer.id, UserRole.EMPLOYEE, lawyer.organizationId);

    if (!doc.content.includes('456 Oak Avenue') || !doc.content.includes('1200') || !doc.content.includes('24')) {
      throw new Error('Variables were not substituted.');
    }
  })());

  await logTest('generateDocument: Empty + defaultValue fallback works', (async () => {
    const doc = await generateDocument({
      templateId: template.id,
      clientId: client.id,
      matterId: matter.id,
      priority: 'medium',
      variables: {
        Property_Address: '456 Oak Avenue',
        Monthly_Rent: '1200',
        Notice_Period: '3'
        // Lockin_Period left empty, has default '11'
      }
    }, lawyer.id, UserRole.EMPLOYEE, lawyer.organizationId);

    if (!doc.content.includes('11')) {
      throw new Error('Should have used default Lockin_Period value 11.');
    }
  })());

  await logTest('generateDocument: Required + empty + no default blocks generation', (async () => {
    try {
      await generateDocument({
        templateId: template.id,
        clientId: client.id,
        matterId: matter.id,
        priority: 'medium',
        variables: {
          Property_Address: '', // Required, no default
          Monthly_Rent: '1200',
          Notice_Period: '3'
        }
      }, lawyer.id, UserRole.EMPLOYEE, lawyer.organizationId);
      throw new Error('Should have blocked due to missing required variable.');
    } catch (e: any) {
      if (e.statusCode !== 400 || !e.message.includes('missing')) throw e;
    }
  })());

  await logTest('generateDocument: Unresolved placeholder blocks generation', (async () => {
    // Add raw unresolved tag to contentTemplate manually for testing
    await prisma.legalTemplate.update({
      where: { id: template.id },
      data: { contentTemplate: template.contentTemplate + '\n<p>Unresolved: {{Missing_Tag}}</p>' }
    });

    try {
      await generateDocument({
        templateId: template.id,
        clientId: client.id,
        matterId: matter.id,
        priority: 'medium',
        variables: {
          Property_Address: '456 Oak Ave',
          Monthly_Rent: '1200',
          Notice_Period: '3',
          Lockin_Period: '24'
        }
      }, lawyer.id, UserRole.EMPLOYEE, lawyer.organizationId);
      throw new Error('Should have blocked due to unresolved placeholder.');
    } catch (e: any) {
      if (e.statusCode !== 400 || !e.message.includes('Unresolved placeholders')) throw e;
    }
  })());

  // Clean up test template
  await prisma.legalTemplate.delete({ where: { id: template.id } }).catch(()=>{});
  console.log('\n==================================================');
  console.log('Automated Tests Completed.');
  console.log('==================================================\n');
}

runTests().catch(e => {
  console.error('Fatal Test Error:', e);
  process.exit(1);
});
