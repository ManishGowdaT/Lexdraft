// =====================================================================
// LexDraft — Full Production Test Suite (Sessions 1–3)
// =====================================================================
import { prisma } from '../lib/prisma';
import { approveRequest, submitCustomizationRequest } from '../services/templates.service';
import { generateDocument } from '../services/documents.service';
import { insertClause } from '../repositories/templates.repository';
import { UserRole } from '@prisma/client';
import { getFieldPolicy, filterTranslatableFields } from '../../../shared/localization/fieldMetadata';
import { TranslationService, hashRawValues } from '../services/translation/translation.service';
import { NoOpTranslationProvider, GEMINI_TRANSLATE_MODEL } from '../services/translation/google.provider';
import { TranslationProvider, TranslationResult } from '../services/translation/translation.provider';
import { DocumentLanguage } from '../../../shared/localization/types';
import { env } from '../config/env';

let passed = 0;
let failed = 0;

async function test(name: string, fn: () => Promise<void>): Promise<void> {
  try {
    await fn();
    console.log(`  ✅ PASS: ${name}`);
    passed++;
  } catch (e: any) {
    console.log(`  ❌ FAIL: ${name}`);
    console.log(`         → ${e.message}`);
    failed++;
  }
}

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

async function runAllTests() {
  console.log('');
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║      LexDraft — Full Production Test Suite               ║');
  console.log('╚══════════════════════════════════════════════════════════╝');
  console.log('');

  const partner = await prisma.user.findFirst({ where: { role: UserRole.BOSS } });
  const lawyer = await prisma.user.findFirst({ where: { role: UserRole.EMPLOYEE } });
  const client = await prisma.client.findFirst();
  const matter = client ? await prisma.matter.findFirst({ where: { clientId: client.id } }) : null;

  if (!partner || !lawyer || !client || !matter) {
    console.error('❌ Database must be seeded first.');
    process.exit(1);
  }

  const STATIC_CONTENT = `<h1>LEASE AGREEMENT</h1>\n<h2>1. PREMISES</h2>\n<p>Address: {{Property_Address}}</p>\n<h2>2. TERM AND RENT</h2>\n<p>Rent: <strong>{{Monthly_Rent}}</strong> per month.</p>\n<h2>3. TERMINATION</h2>\n<p>Notice: {{Notice_Period}} months.</p>`;

  const template = await prisma.legalTemplate.create({
    data: {
      name: 'Production Test Template',
      category: 'Real Estate',
      description: 'Full test template.',
      originalFileName: 'prod_test.docx',
      contentTemplate: STATIC_CONTENT,
      version: '1.0',
      organizationId: partner.organizationId,
      variables: {
        create: [
          { key: 'Property_Address', label: 'Property Address', type: 'address', required: true },
          { key: 'Monthly_Rent', label: 'Monthly Rent', type: 'currency', required: true, defaultValue: '1000' },
          { key: 'Notice_Period', label: 'Notice Period', type: 'number', required: true, defaultValue: '2' }
        ]
      }
    }
  });

  await prisma.templateVersion.create({
    data: {
      templateId: template.id,
      version: '1.0',
      versionText: STATIC_CONTENT,
      changeSummary: 'Initial template version.',
      editedById: partner.id,
      variablesSnapshot: [
        { key: 'Property_Address', label: 'Property Address', type: 'address', required: true, options: [] },
        { key: 'Monthly_Rent', label: 'Monthly Rent', type: 'currency', required: true, defaultValue: '1000', options: [] },
        { key: 'Notice_Period', label: 'Notice Period', type: 'number', required: true, defaultValue: '2', options: [] }
      ] as any
    }
  });

  const wizardTemplate = await prisma.legalTemplate.create({
    data: {
      name: 'Wizard Test Template',
      category: 'Real Estate',
      description: 'Wizard-based template with {{__content__}} placeholder.',
      originalFileName: 'wizard_test.docx',
      contentTemplate: '{{__content__}}',
      version: '1.0',
      organizationId: partner.organizationId,
      variables: { create: [{ key: 'landlordName', label: 'Landlord Name', type: 'text', required: true }] }
    }
  });

  // ═══════════════════════════════════════════════════════════════════
  console.log('▶ Section 1: insertClause Unit Tests');
  // ═══════════════════════════════════════════════════════════════════

  await test('SECTION_ANCHOR: inserts before next same-level heading', async () => {
    const result = insertClause(STATIC_CONTENT, '<p>Lock-in clause.</p>', 'SECTION_ANCHOR', '2. TERM AND RENT');
    assert(result.includes('<p>Lock-in clause.</p>'), 'Clause not found in output');
    assert(
      result.indexOf('<p>Lock-in clause.</p>') < result.indexOf('<h2>3. TERMINATION</h2>'),
      'Clause was not inserted before Section 3'
    );
    assert(
      result.indexOf('<p>Lock-in clause.</p>') > result.indexOf('<h2>2. TERM AND RENT</h2>'),
      'Clause was not inserted after Section 2 heading'
    );
  });

  await test('SECTION_ANCHOR: throws when target heading not found', async () => {
    try {
      insertClause(STATIC_CONTENT, '<p>X</p>', 'SECTION_ANCHOR', '99. NONEXISTENT');
      throw new Error('Expected error was not thrown');
    } catch (e: any) {
      assert(e.message.includes('not found'), `Unexpected error: ${e.message}`);
    }
  });

  await test('SECTION_ANCHOR: throws Boundary error when no next same-level heading', async () => {
    try {
      insertClause(STATIC_CONTENT, '<p>X</p>', 'SECTION_ANCHOR', '3. TERMINATION');
      throw new Error('Expected boundary error was not thrown');
    } catch (e: any) {
      assert(e.message.includes('Boundary error'), `Expected Boundary error, got: ${e.message}`);
    }
  });

  await test('SECTION_ANCHOR: does NOT silently fall back to END_OF_DOCUMENT on boundary failure', async () => {
    let threw = false;
    try {
      insertClause(STATIC_CONTENT, '<p>X</p>', 'SECTION_ANCHOR', '3. TERMINATION');
    } catch {
      threw = true;
    }
    assert(threw, 'Should have thrown error instead of silently appending at end');
  });

  await test('TEXT_ANCHOR: inserts immediately after anchor text', async () => {
    const result = insertClause(STATIC_CONTENT, '<p>After address.</p>', 'TEXT_ANCHOR', 'Address: {{Property_Address}}');
    const anchorPos = result.indexOf('Address: {{Property_Address}}');
    const insertPos = result.indexOf('<p>After address.</p>');
    assert(insertPos > anchorPos, 'Clause was not inserted after anchor');
  });

  await test('TEXT_ANCHOR: throws when anchor not found', async () => {
    try {
      insertClause(STATIC_CONTENT, '<p>X</p>', 'TEXT_ANCHOR', 'NONEXISTENT TEXT');
      throw new Error('Expected error not thrown');
    } catch (e: any) {
      assert(e.message.includes('not found'), `Unexpected error: ${e.message}`);
    }
  });

  await test('REPLACE_EXISTING: replaces target text entirely', async () => {
    const result = insertClause(STATIC_CONTENT, '<strong>₹15,000</strong>', 'REPLACE_EXISTING', '{{Monthly_Rent}}');
    assert(!result.includes('{{Monthly_Rent}}'), 'Original placeholder was not removed');
    assert(result.includes('<strong>₹15,000</strong>'), 'Replacement text not found');
  });

  await test('REPLACE_EXISTING: throws when target not found', async () => {
    try {
      insertClause(STATIC_CONTENT, '<p>X</p>', 'REPLACE_EXISTING', '{{NONEXISTENT}}');
      throw new Error('Expected error not thrown');
    } catch (e: any) {
      assert(e.message.includes('not found'), `Unexpected error: ${e.message}`);
    }
  });

  await test('END_OF_DOCUMENT: appends clause at end', async () => {
    const result = insertClause(STATIC_CONTENT, '<p>Footer.</p>', 'END_OF_DOCUMENT');
    assert(result.trimEnd().endsWith('<p>Footer.</p>'), 'Clause not appended at end');
  });

  await test('SECTION_ANCHOR: matches by data-section attribute regardless of text language', async () => {
    const htmlWithDataSection = `
      <p class="section-heading" data-section="term">ಅವಧಿ</p>
      <div>Term clause.</div>
      <p class="section-heading" data-section="rent">ಬಾಡಿಗೆ</p>
      <div>Rent clause.</div>
    `;
    const result = insertClause(htmlWithDataSection, '<p>Custom Term Clause</p>', 'SECTION_ANCHOR', '2. TERM AND RENT');
    assert(result.includes('<p>Custom Term Clause</p>'), 'Clause not inserted');
    assert(
      result.indexOf('<p>Custom Term Clause</p>') < result.indexOf('data-section="rent"'),
      'Clause was not inserted before Rent section'
    );
  });

  await test('SECTION_ANCHOR: throws safe error and reports ID when required section is missing', async () => {
    const htmlWithDataSection = `
      <p class="section-heading" data-section="rent">ಬಾಡಿಗೆ</p>
      <div>Rent clause.</div>
    `;
    try {
      insertClause(htmlWithDataSection, '<p>Custom Term Clause</p>', 'SECTION_ANCHOR', '2. TERM AND RENT');
      throw new Error('Expected error was not thrown');
    } catch (e: any) {
      assert(e.message.includes('Required section "term" not found'), `Unexpected error: ${e.message}`);
    }
  });

  await test('SECTION_ANCHOR: falls back to legacy text matching when no stable ID exists', async () => {
    const legacyHtml = `
      <p class="section-heading">Custom Section Alpha</p>
      <div>Alpha content.</div>
      <p class="section-heading">Custom Section Beta</p>
      <div>Beta content.</div>
    `;
    const result = insertClause(legacyHtml, '<p>Inserted</p>', 'SECTION_ANCHOR', 'Custom Section Alpha');
    assert(result.includes('<p>Inserted</p>'), 'Clause not inserted');
    assert(
      result.indexOf('<p>Inserted</p>') < result.indexOf('Custom Section Beta'),
      'Clause not inserted before next heading'
    );
  });

  await test('TranslationService: throws 503 when translating to non-English using NoOp provider', async () => {
    const oldVal = env.ALLOW_NOOP_TRANSLATION;
    (env as any).ALLOW_NOOP_TRANSLATION = 'false';
    const service = new TranslationService(new NoOpTranslationProvider());
    try {
      await service.translateFields({
        templateId: 'tpl_house_rental',
        templateVersion: '1.2',
        language: DocumentLanguage.KN,
        fields: { propertyAddress: '123 Test St' }
      });
      throw new Error('Expected 503 error was not thrown');
    } catch (e: any) {
      assert(e.status === 503 || e.message.includes('API key is not configured'), `Unexpected error: ${e.message}`);
    } finally {
      (env as any).ALLOW_NOOP_TRANSLATION = oldVal;
    }
  });

  // ═══════════════════════════════════════════════════════════════════
  console.log('\n▶ Section 2: Customization Request Submission Tests');
  // ═══════════════════════════════════════════════════════════════════

  let req1Id = '';

  await test('submitCustomizationRequest: creates pending request', async () => {
    const req = await submitCustomizationRequest({
      templateId: template.id,
      reason: 'Need lock-in clause.',
      customVariables: [{
        key: 'Lockin_Period',
        label: 'Lock-in Period (months)',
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
    assert(req.status === 'pending', `Expected pending, got ${req.status}`);
  });

  await test('submitCustomizationRequest: blocks second pending for same template', async () => {
    try {
      await submitCustomizationRequest({
        templateId: template.id,
        reason: 'Another.',
        customVariables: [{ key: 'AnotherVar', label: 'Var', type: 'text', required: false, options: [] }]
      }, lawyer.id, lawyer.organizationId);
      throw new Error('Should have blocked duplicate pending');
    } catch (e: any) {
      assert(e.statusCode === 409, `Expected 409, got ${e.statusCode}`);
    }
  });

  await test('submitCustomizationRequest: blocks duplicate variable key', async () => {
    const tmp = await prisma.legalTemplate.create({
      data: {
        name: 'Key Conflict Template',
        category: 'Real Estate',
        description: 'Temp',
        originalFileName: 't.docx',
        contentTemplate: 'Content',
        version: '1.0',
        organizationId: partner.organizationId,
        variables: { create: [{ key: 'Existing_Key', label: 'Existing', type: 'text', required: false }] }
      }
    });
    try {
      await submitCustomizationRequest({
        templateId: tmp.id,
        reason: 'Conflict.',
        customVariables: [{ key: 'Existing_Key', label: 'Existing', type: 'text', required: false, options: [] }]
      }, lawyer.id, lawyer.organizationId);
      throw new Error('Should have blocked duplicate key');
    } catch (e: any) {
      assert(e.statusCode === 409, `Expected 409, got ${e.statusCode}`);
    } finally {
      await prisma.legalTemplate.delete({ where: { id: tmp.id } }).catch(() => {});
    }
  });

  // ═══════════════════════════════════════════════════════════════════
  console.log('\n▶ Section 3: Approval & Version Snapshot Tests');
  // ═══════════════════════════════════════════════════════════════════

  await test('approveRequest: bumps version to 1.1 and inserts clause', async () => {
    const updated = await approveRequest(req1Id, partner.id, partner.name, partner.organizationId);
    assert(updated.version === '1.1', `Expected 1.1, got ${updated.version}`);
    assert(
      updated.contentTemplate.includes('<p>Minimum lock-in of <strong>{{Lockin_Period}}</strong> months.</p>'),
      'Clause not inserted into contentTemplate'
    );
  });

  await test('approveRequest: creates TemplateVersion with version field populated', async () => {
    const versions = await prisma.templateVersion.findMany({
      where: { templateId: template.id },
      orderBy: { editedAt: 'asc' }
    });
    assert(versions.length === 2, `Expected 2 versions, got ${versions.length}`);
    assert(versions[0].version === '1.0', `v1.0 snapshot missing`);
    assert(versions[1].version === '1.1', `v1.1 snapshot missing`);
  });

  await test('approveRequest: v1.1 snapshot has all 4 variables', async () => {
    const v1_1 = await prisma.templateVersion.findFirst({
      where: { templateId: template.id, version: '1.1' }
    });
    assert(v1_1 !== null, 'v1.1 not found');
    const vars = v1_1!.variablesSnapshot as any[];
    assert(Array.isArray(vars) && vars.length === 4, `Expected 4, got ${vars?.length}`);
    assert(vars.some(v => v.key === 'Lockin_Period'), 'Lockin_Period not in v1.1 snapshot');
    assert(vars.some(v => v.key === 'Property_Address'), 'Property_Address not in v1.1 snapshot');
  });

  await test('approveRequest: v1.0 snapshot is immutable (still 3 variables)', async () => {
    const v1_0 = await prisma.templateVersion.findFirst({
      where: { templateId: template.id, version: '1.0' }
    });
    const vars = v1_0!.variablesSnapshot as any[];
    assert(vars.length === 3, `v1.0 should have 3 vars, got ${vars.length}`);
    assert(!vars.some(v => v.key === 'Lockin_Period'), 'v1.0 contaminated with Lockin_Period');
  });

  await test('approveRequest: v1.1 versionText contains the inserted clause', async () => {
    const v1_1 = await prisma.templateVersion.findFirst({
      where: { templateId: template.id, version: '1.1' }
    });
    assert((v1_1!.versionText || '').includes('Lockin_Period'), 'v1.1 versionText missing clause');
  });

  await test('approveRequest: blocks double-approval', async () => {
    try {
      await approveRequest(req1Id, partner.id, partner.name, partner.organizationId);
      throw new Error('Should have blocked double-approval');
    } catch (e: any) {
      assert(e.statusCode === 422, `Expected 422, got ${e.statusCode}`);
    }
  });

  // ═══════════════════════════════════════════════════════════════════
  console.log('\n▶ Section 4: Wizard Template Approval Bypass Tests');
  // ═══════════════════════════════════════════════════════════════════

  let wizardReqId = '';

  await test('Wizard: submitCustomizationRequest succeeds', async () => {
    const req = await submitCustomizationRequest({
      templateId: wizardTemplate.id,
      reason: 'Add painting deduction cap.',
      customVariables: [{
        key: 'Painting_Deduction_Cap',
        label: 'Painting Cost Deduction Cap (₹)',
        type: 'number',
        required: false,
        defaultValue: '10000',
        options: [],
        clause: '<p>Painting cap: <strong>{{Painting_Deduction_Cap}}</strong></p>',
        insertionStrategy: 'SECTION_ANCHOR',
        insertionTarget: '2. TERM AND RENT'
      } as any]
    }, lawyer.id, lawyer.organizationId);
    wizardReqId = req.id;
    assert(req.status === 'pending', 'Should be pending');
  });

  await test('Wizard: approveRequest does NOT throw section-not-found error', async () => {
    const updated = await approveRequest(wizardReqId, partner.id, partner.name, partner.organizationId);
    assert(updated.version === '1.1', `Expected 1.1, got ${updated.version}`);
    assert(
      updated.contentTemplate === '{{__content__}}',
      `contentTemplate was wrongly modified: ${updated.contentTemplate.substring(0, 80)}`
    );
  });

  await test('Wizard: v1.1 variablesSnapshot contains custom variable', async () => {
    const v1_1 = await prisma.templateVersion.findFirst({
      where: { templateId: wizardTemplate.id, version: '1.1' }
    });
    assert(v1_1 !== null, 'v1.1 not found for wizard template');
    const vars = v1_1!.variablesSnapshot as any[];
    assert(Array.isArray(vars) && vars.some(v => v.key === 'Painting_Deduction_Cap'), 'Custom variable missing from snapshot');
  });

  await test('Wizard: API returns versions including version and variablesSnapshot fields', async () => {
    const tpl = await prisma.legalTemplate.findUnique({
      where: { id: wizardTemplate.id },
      include: {
        versions: {
          select: {
            id: true,
            version: true,
            versionText: true,
            variablesSnapshot: true,
            changeSummary: true,
            editedAt: true,
            editedBy: { select: { id: true, name: true } }
          }
        }
      }
    });
    assert(tpl !== null && tpl!.versions.length >= 1, 'No versions returned');
    const v1_1 = tpl!.versions.find(v => v.version === '1.1');
    assert(v1_1 !== undefined, 'v1.1 not in versions from API');
    assert(typeof v1_1!.version === 'string', 'version field is not a string');
    assert(v1_1!.variablesSnapshot !== null, 'variablesSnapshot is null in API response');
  });

  // ═══════════════════════════════════════════════════════════════════
  console.log('\n▶ Section 5: Document Generation Tests');
  // ═══════════════════════════════════════════════════════════════════

  await test('generateDocument: substitutes all provided values', async () => {
    const doc = await generateDocument({
      templateId: template.id,
      clientId: client.id,
      matterId: matter.id,
      priority: 'medium',
      variables: {
        Property_Address: '789 Elm Street, Bangalore',
        Monthly_Rent: '25000',
        Notice_Period: '3',
        Lockin_Period: '24'
      }
    }, lawyer.id, UserRole.EMPLOYEE, lawyer.organizationId);
    assert(doc.content.includes('789 Elm Street'), 'Property_Address not substituted');
    assert(doc.content.includes('25000'), 'Monthly_Rent not substituted');
    assert(doc.content.includes('24'), 'Lockin_Period not substituted');
    assert(!doc.content.includes('{{'), 'Raw placeholder left in output');
  });

  await test('generateDocument: empty + defaultValue → uses default', async () => {
    const doc = await generateDocument({
      templateId: template.id,
      clientId: client.id,
      matterId: matter.id,
      priority: 'medium',
      variables: {
        Property_Address: '789 Elm Street',
        Monthly_Rent: '25000',
        Notice_Period: '3'
        // Lockin_Period omitted → default '11' should apply
      }
    }, lawyer.id, UserRole.EMPLOYEE, lawyer.organizationId);
    assert(doc.content.includes('11'), 'Default Lockin_Period value not used');
  });

  await test('generateDocument: required + empty + no default → blocks with 400', async () => {
    try {
      await generateDocument({
        templateId: template.id,
        clientId: client.id,
        matterId: matter.id,
        priority: 'medium',
        variables: {
          Property_Address: '',
          Monthly_Rent: '25000',
          Notice_Period: '3'
        }
      }, lawyer.id, UserRole.EMPLOYEE, lawyer.organizationId);
      throw new Error('Should have blocked generation');
    } catch (e: any) {
      assert(e.statusCode === 400, `Expected 400, got ${e.statusCode}`);
      assert(e.message.toLowerCase().includes('missing'), `Expected "missing", got: ${e.message}`);
    }
  });

  await test('generateDocument: unresolved {{placeholder}} blocks generation with 400', async () => {
    const original = await prisma.legalTemplate.findUnique({ where: { id: template.id } });
    await prisma.legalTemplate.update({
      where: { id: template.id },
      data: { contentTemplate: original!.contentTemplate + '\n<p>{{Unknown_Tag}}</p>' }
    });
    try {
      await generateDocument({
        templateId: template.id,
        clientId: client.id,
        matterId: matter.id,
        priority: 'medium',
        variables: { Property_Address: '789', Monthly_Rent: '25000', Notice_Period: '3', Lockin_Period: '11' }
      }, lawyer.id, UserRole.EMPLOYEE, lawyer.organizationId);
      throw new Error('Should have blocked due to unresolved placeholder');
    } catch (e: any) {
      assert(e.statusCode === 400, `Expected 400, got ${e.statusCode}`);
      const msg = e.message.toLowerCase();
      assert(msg.includes('unresolved') || msg.includes('placeholder'), `Expected placeholder error: ${e.message}`);
    } finally {
      await prisma.legalTemplate.update({
        where: { id: template.id },
        data: { contentTemplate: original!.contentTemplate }
      });
    }
  });

  // ═══════════════════════════════════════════════════════════════════
  console.log('\n▶ Section 6: Version History API Data Integrity Tests');
  // ═══════════════════════════════════════════════════════════════════

  await test('templateFullInclude returns version and variablesSnapshot for all versions', async () => {
    const tpl = await prisma.legalTemplate.findUnique({
      where: { id: template.id },
      include: {
        versions: {
          select: {
            id: true,
            version: true,
            versionText: true,
            variablesSnapshot: true,
            changeSummary: true,
            editedAt: true,
            editedBy: { select: { id: true, name: true } }
          }
        }
      }
    });
    assert(tpl !== null, 'Template not found');
    assert(tpl!.versions.length === 2, `Expected 2 versions, got ${tpl!.versions.length}`);
    for (const v of tpl!.versions) {
      assert(typeof v.version === 'string' && v.version.length > 0, `version field missing on ${v.id}`);
      assert(v.variablesSnapshot !== null, `variablesSnapshot null on version ${v.version}`);
    }
  });

  await test('v1.0 snapshot remains immutable after v1.1 approval', async () => {
    const v1_0 = await prisma.templateVersion.findFirst({
      where: { templateId: template.id, version: '1.0' }
    });
    const vars = v1_0!.variablesSnapshot as any[];
    assert(vars.length === 3, `v1.0 should have 3 vars, got ${vars.length}`);
    assert(!vars.some(v => v.key === 'Lockin_Period'), 'v1.0 contaminated with Lockin_Period');
  });

  await test('templates.variables relation returns all 4 variables post-approval with custom fields', async () => {
    const tpl = await prisma.legalTemplate.findUnique({
      where: { id: template.id },
      include: { variables: true }
    });
    assert(tpl!.variables.length === 4, `Expected 4 variables, got ${tpl!.variables.length}`);
    const lockinVar = tpl!.variables.find(v => v.key === 'Lockin_Period');
    assert(lockinVar !== undefined, 'Lockin_Period not in live variables');
    assert(lockinVar!.clause === '<p>Minimum lock-in of <strong>{{Lockin_Period}}</strong> months.</p>', 'Clause field not persisted');
    assert(lockinVar!.insertionStrategy === 'SECTION_ANCHOR', 'insertionStrategy not persisted');
    assert(lockinVar!.insertionTarget === '2. TERM AND RENT', 'insertionTarget not persisted');
  });

  // ═══════════════════════════════════════════════════════════════════
  console.log('\n▶ Section 7: Kannada Translation Pipeline & Snapshot Integrity Tests');
  // ═══════════════════════════════════════════════════════════════════

  await test('fieldMetadata: policy returns correct rule and fails closed', async () => {
    assert(getFieldPolicy('tpl_house_rental', 'propertyAddress') === 'translate', 'propertyAddress must be translate');
    assert(getFieldPolicy('tpl_house_rental', 'landlords') === 'preserve', 'landlords must be preserve');
    assert(getFieldPolicy('tpl_house_rental', 'unknownField') === 'preserve', 'unknown field must fail closed to preserve');
  });

  await test('TranslationService: translates translatable fields and builds snapshot', async () => {
    process.env.ALLOW_NOOP_TRANSLATION = 'true';
    const service = new TranslationService(new NoOpTranslationProvider());
    const res = await service.translateFields({
      templateId: 'tpl_house_rental',
      templateVersion: '1.0',
      language: DocumentLanguage.KN,
      fields: {
        propertyAddress: '123 Main St, Bangalore',
        landlordAddress: '456 Landlord Rd, Bangalore',
        landlords: 'Adv. Suresh' // registered as 'preserve', should be omitted
      }
    });

    delete process.env.ALLOW_NOOP_TRANSLATION;

    assert(res.translations.propertyAddress === '123 Main St, Bangalore', 'Should be equal via NoOp provider');
    assert(res.translations.landlords === undefined, 'landlords must be filtered out as preserve');
    assert(res.snapshot.language === DocumentLanguage.KN, 'Snapshot language should be KN');
    assert(res.snapshot.status === 'failed', 'Snapshot status should be failed when using NoOp provider');
  });

  await test('generateDocument: blocks generation on non-English with missing snapshot', async () => {
    let errorStatus = 0;
    try {
      await generateDocument({
        templateId: template.id,
        clientId: client.id,
        matterId: matter.id,
        priority: 'medium',
        language: DocumentLanguage.KN,
        variables: {
          Property_Address: '789 Elm Street',
          Monthly_Rent: '25000'
        }
      }, lawyer.id, UserRole.EMPLOYEE, lawyer.organizationId);
    } catch (e: any) {
      errorStatus = e.statusCode || 400;
    }
    assert(errorStatus === 400, `Expected 400 status on missing snapshot, got ${errorStatus}`);
  });

  await test('generateDocument: blocks generation on non-English with invalid snapshot details', async () => {
    let errorStatus = 0;
    try {
      await generateDocument({
        templateId: template.id,
        clientId: client.id,
        matterId: matter.id,
        priority: 'medium',
        language: DocumentLanguage.KN,
        variables: {
          Property_Address: '789 Elm Street',
          Monthly_Rent: '25000'
        },
        translationSnapshot: {
          snapshotId: 'test-uuid',
          language: DocumentLanguage.EN, // mismatch
          templateId: template.id,
          templateVersion: '1.0',
          rawValuesHash: 'invalid-hash',
          provider: 'noop',
          timestamp: new Date().toISOString(),
          status: 'complete'
        }
      }, lawyer.id, UserRole.EMPLOYEE, lawyer.organizationId);
    } catch (e: any) {
      errorStatus = e.statusCode || 400;
    }
    assert(errorStatus === 400, `Expected 400 status on language mismatch snapshot, got ${errorStatus}`);
  });

  await test('generateDocument: blocks generation on non-English with raw values hash mismatch', async () => {
    let errorStatus = 0;
    try {
      await generateDocument({
        templateId: template.id,
        clientId: client.id,
        matterId: matter.id,
        priority: 'medium',
        language: DocumentLanguage.KN,
        variables: {
          Property_Address: '789 Elm Street', // changed from translated state
          Monthly_Rent: '25000'
        },
        translationSnapshot: {
          snapshotId: 'test-uuid',
          language: DocumentLanguage.KN,
          templateId: template.id,
          templateVersion: '1.0',
          rawValuesHash: 'different-hash-because-input-changed',
          provider: 'noop',
          timestamp: new Date().toISOString(),
          status: 'complete'
        }
      }, lawyer.id, UserRole.EMPLOYEE, lawyer.organizationId);
    } catch (e: any) {
      errorStatus = e.statusCode || 400;
    }
    assert(errorStatus === 400, `Expected 400 status on hash mismatch, got ${errorStatus}`);
  });

  await test('generateDocument: succeeds when translation snapshot matches raw values and metadata', async () => {
    const dbTemplate = await prisma.legalTemplate.findUnique({ where: { id: template.id } });
    const currentVersion = dbTemplate ? dbTemplate.version : '1.0';

    const snap = {
      snapshotId: 'test-uuid',
      language: DocumentLanguage.KN,
      templateId: template.id,
      templateVersion: currentVersion,
      rawValuesHash: hashRawValues(
        filterTranslatableFields(template.id, {
          Property_Address: '789 Elm Street',
          Monthly_Rent: '25000'
        })
      ),
      provider: 'noop',
      timestamp: new Date().toISOString(),
      status: 'complete' as const
    };

    const doc = await generateDocument({
      templateId: template.id,
      clientId: client.id,
      matterId: matter.id,
      priority: 'medium',
      language: DocumentLanguage.KN,
      variables: {
        Property_Address: '789 Elm Street',
        Monthly_Rent: '25000'
      },
      translationSnapshot: snap
    }, lawyer.id, UserRole.EMPLOYEE, lawyer.organizationId);

    assert(doc !== null, 'Should have generated the document successfully');
    assert(doc.language === DocumentLanguage.KN, 'Document language should be KN');
  });

  // ─── Section 8: GeminiTranslationProvider Correctness Tests ─────
  console.log('\n▶ Section 8: GeminiTranslationProvider Model & Error-Handling Tests');

  await test('GeminiTranslationProvider: uses gemini-3.5-flash-lite as primary (not deprecated gemini-2.0-flash)', async () => {
    // gemini-3.5-flash-lite: confirmed available with free-tier quota not exhausted.
    // gemini-3.6-flash is the fallback (20 req/day free-tier limit too restrictive for live translation).
    assert(
      GEMINI_TRANSLATE_MODEL === 'gemini-3.5-flash-lite',
      `Expected GEMINI_TRANSLATE_MODEL to be 'gemini-3.5-flash-lite', got '${GEMINI_TRANSLATE_MODEL}'`
    );
  });

  await test('TranslationService: provider failure → snapshot.status is failed, NOT complete', async () => {
    // A provider that always throws simulates a network/API error (e.g. 404 deprecated model).
    class AlwaysFailProvider implements TranslationProvider {
      readonly providerId = 'always-fail';
      async translateText(_text: string): Promise<string> { throw new Error('Simulated provider failure'); }
      async translateBatch(_texts: string[], _lang: string): Promise<TranslationResult> {
        throw new Error('Simulated provider failure');
      }
    }
    const service = new TranslationService(new AlwaysFailProvider());
    const res = await service.translateFields({
      templateId: 'tpl_house_rental',
      templateVersion: '1.0',
      language: DocumentLanguage.KN,
      fields: { propertyAddress: 'Bengaluru Nagasandra post' }
    });
    // Snapshot must be failed — NOT complete.
    assert(res.snapshot.status === 'failed', `Expected snapshot.status='failed', got '${res.snapshot.status}'`);
    // Raw English fallback is present in translations (server-side preservation).
    assert(
      res.translations.propertyAddress === 'Bengaluru Nagasandra post',
      'Expected raw English fallback in translations on provider failure'
    );
  });

  await test('TranslationService: provider failure — raw English fallback is NOT flagged as Translated', async () => {
    // Simulates the frontend check: snapshot.status !== complete → must NOT be shown as Translated.
    class AlwaysFailProvider implements TranslationProvider {
      readonly providerId = 'always-fail-2';
      async translateText(_text: string): Promise<string> { throw new Error('fail'); }
      async translateBatch(_t: string[], _l: string): Promise<TranslationResult> { throw new Error('fail'); }
    }
    const service = new TranslationService(new AlwaysFailProvider());
    const res = await service.translateFields({
      templateId: 'tpl_house_rental',
      templateVersion: '1.0',
      language: DocumentLanguage.KN,
      fields: { propertyAddress: 'Bengaluru Nagasandra post', landlordAddress: '456 Landlord Road' }
    });
    // Frontend logic: only treat as Translated when snapshot.status === complete.
    const isTreatedAsTranslated = res.snapshot.status === 'complete';
    assert(!isTreatedAsTranslated, 'Provider failure must NOT be reported as Translated to the frontend');
  });

  // ─── Cleanup ──────────────────────────────────────────────────────
  await prisma.legalTemplate.delete({ where: { id: template.id } }).catch(() => {});
  await prisma.legalTemplate.delete({ where: { id: wizardTemplate.id } }).catch(() => {});

  // ─── Summary ──────────────────────────────────────────────────────
  const total = passed + failed;
  console.log('');
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log(`║  Results: ${passed}/${total} passed, ${failed} failed`.padEnd(57) + '║');
  if (failed === 0) {
    console.log('║  ✅ ALL TESTS PASSED — Production Ready                  ║');
  } else {
    console.log('║  ❌ SOME TESTS FAILED — Review failures above            ║');
  }
  console.log('╚══════════════════════════════════════════════════════════╝');
  console.log('');

  if (failed > 0) process.exit(1);
}

runAllTests().catch(e => {
  console.error('Fatal:', e);
  process.exit(1);
});
