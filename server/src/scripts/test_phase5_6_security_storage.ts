import { prisma } from '../lib/prisma';
import { sendSignatureDeclinedEmail } from '../services/email.service';
import {
  getSignatureRequestForDocument,
  getSignatureRequestsForTask,
  createSignatureRequest
} from '../services/signature.service';
import { storage } from '../services/storage.service';
import { SignerType } from '@prisma/client';

async function runSecurityAndStorageTests() {
  console.log('==================================================');
  console.log('   LEXDRAFT SECURITY & STORAGE TARGETED SUITE     ');
  console.log('==================================================');

  let passed = 0;
  let failed = 0;

  function record(testName: string, success: boolean, message?: string) {
    if (success) {
      console.log('[PASS] ' + testName);
      passed++;
    } else {
      console.error('[FAIL] ' + testName + (message ? ': ' + message : ''));
      failed++;
    }
  }

  try {
    // ── Setup Test Data: Two Separate Organizations ──
    const orgA = await prisma.organization.upsert({
      where: { id: 'org_test_a' },
      update: {},
      create: { id: 'org_test_a', name: 'Apex Legal Firm A', plan: 'enterprise' }
    });

    const orgB = await prisma.organization.upsert({
      where: { id: 'org_test_b' },
      update: {},
      create: { id: 'org_test_b', name: 'Beacon Law Firm B', plan: 'enterprise' }
    });

    const bossA = await prisma.user.upsert({
      where: { email: 'boss_a@apexlegal.in' },
      update: { organizationId: orgA.id },
      create: {
        id: 'user_boss_a',
        email: 'boss_a@apexlegal.in',
        passwordHash: '$2b$10$dummyhashdummyhashdummyh',
        name: 'Adv. Rajesh Varma',
        title: 'Senior Partner',
        role: 'BOSS',
        organizationId: orgA.id
      }
    });

    const bossB = await prisma.user.upsert({
      where: { email: 'boss_b@beaconlaw.in' },
      update: { organizationId: orgB.id },
      create: {
        id: 'user_boss_b',
        email: 'boss_b@beaconlaw.in',
        passwordHash: '$2b$10$dummyhashdummyhashdummyh',
        name: 'Adv. Vikram Seth',
        title: 'Senior Partner',
        role: 'BOSS',
        organizationId: orgB.id
      }
    });

    const employeeA = await prisma.user.upsert({
      where: { email: 'associate_a@apexlegal.in' },
      update: { organizationId: orgA.id },
      create: {
        id: 'user_emp_a',
        email: 'associate_a@apexlegal.in',
        passwordHash: '$2b$10$dummyhashdummyhashdummyh',
        name: 'Adv. Priya Nair',
        title: 'Associate',
        role: 'EMPLOYEE',
        organizationId: orgA.id
      }
    });

    const clientA = await prisma.client.upsert({
      where: { id: 'client_sec_a' },
      update: {},
      create: {
        id: 'client_sec_a',
        name: 'Acme Corp A',
        contactEmail: 'client@acme.com',
        contactPhone: '+91 9876543210',
        organizationId: orgA.id
      }
    });

    const matterA = await prisma.matter.upsert({
      where: { id: 'matter_sec_a' },
      update: {},
      create: {
        id: 'matter_sec_a',
        title: 'Matter Sec A',
        matterCode: 'MAT-SEC-A',
        clientId: clientA.id
      }
    });

    const templateA = await prisma.legalTemplate.upsert({
      where: { id: 'template_sec_a' },
      update: {},
      create: {
        id: 'template_sec_a',
        name: 'Standard NDA A',
        description: 'Standard NDA template',
        originalFileName: 'nda.docx',
        category: 'Corporate',
        contentTemplate: '<p>NDA Content</p>',
        status: 'active',
        version: '1.0',
        organizationId: orgA.id
      }
    });

    const docA = await prisma.legalDocument.upsert({
      where: { id: 'doc_sec_test_a' },
      update: {},
      create: {
        id: 'doc_sec_test_a',
        title: 'Confidentiality Agreement A',
        templateId: templateA.id,
        templateVersionAtGeneration: '1.0',
        clientId: clientA.id,
        matterId: matterA.id,
        authorId: bossA.id,
        dueDate: new Date(Date.now() + 86400000),
        content: '<p>Agreement Body</p>',
        variables: {},
        organizationId: orgA.id
      }
    });

    const taskA = await prisma.workflowTask.upsert({
      where: { id: 'task_sec_test_a' },
      update: {},
      create: {
        id: 'task_sec_test_a',
        title: 'Review NDA A',
        documentId: docA.id,
        templateId: templateA.id,
        clientId: clientA.id,
        matterId: matterA.id,
        assigneeId: bossA.id,
        assignedById: bossA.id,
        dueDate: new Date(Date.now() + 86400000),
        organizationId: orgA.id
      }
    });

    // ── TEST 1: Cross-Tenant Decline Email Isolation ──
    console.log('\n--- Issue 1: Cross-Tenant Decline Notification Tests ---');
    try {
      await sendSignatureDeclinedEmail({
        documentTitle: docA.title,
        signerName: 'John Doe',
        signerRole: 'Counterparty Signer',
        declineReason: 'Clause 4 modification needed',
        documentId: docA.id,
        organizationId: orgA.id
      });
      // Query recent email logs to ensure emails were dispatched only to Org A users
      const emailLogs = await prisma.emailLog.findMany({
        where: {
          documentId: docA.id,
          emailType: 'SIGNATURE_DECLINED'
        },
        orderBy: { createdAt: 'desc' },
        take: 5
      });
      const recipients = emailLogs.map((l) => l.recipientEmail);
      const containsFirmA = recipients.includes(bossA.email);
      const containsFirmB = recipients.includes(bossB.email);

      record('Decline notification sent to Firm A Senior Partner', containsFirmA);
      record('Decline notification NOT sent to Firm B Senior Partner', !containsFirmB);
    } catch (e: any) {
      record('Cross-tenant decline email isolation', false, e.message);
    }

    // ── TEST 2: Signature Status IDOR & Tenant Isolation ──
    console.log('\n--- Issue 2: Signature Status IDOR Tests ---');

    // Create a signature request for docA in Org A
    let sigReqA = await prisma.signatureRequest.findFirst({
      where: { documentId: docA.id }
    });
    if (!sigReqA) {
      sigReqA = await createSignatureRequest({
        taskId: taskA.id,
        documentId: docA.id,
        requestingUserId: bossA.id,
        requestingUserRole: 'BOSS',
        organizationId: orgA.id,
        signers: [
          { signerName: 'Signer Alpha', signerEmail: 'signer.alpha@test.com', signerRole: 'Primary Signer', signerType: SignerType.EXTERNAL, signingOrder: 1 }
        ]
      });
    }

    // 2.1 Same organization (Firm A Boss) -> Allowed
    try {
      const result = await getSignatureRequestForDocument(docA.id, orgA.id, bossA.id, 'BOSS');
      record('Firm A Partner can read Firm A Document Signature Status', result !== null && result.id === sigReqA.id);
    } catch (e: any) {
      record('Firm A Partner can read Firm A Document Signature Status', false, e.message);
    }

    // 2.2 Cross organization (Firm B Boss) -> 403 Forbidden
    try {
      await getSignatureRequestForDocument(docA.id, orgB.id, bossB.id, 'BOSS');
      record('Firm B Partner blocked from reading Firm A Document Signature Status', false, 'Expected 403 error');
    } catch (e: any) {
      record('Firm B Partner blocked from reading Firm A Document Signature Status', e.statusCode === 403 || (e.message && e.message.includes('another organization')));
    }

    // 2.3 Unauthorized Employee in same org -> 403 Forbidden
    try {
      await getSignatureRequestForDocument(docA.id, orgA.id, employeeA.id, 'EMPLOYEE');
      record('Unassigned Employee blocked from reading Document Signature Status', false, 'Expected 403 error');
    } catch (e: any) {
      record('Unassigned Employee blocked from reading Document Signature Status', e.statusCode === 403 || (e.message && e.message.includes('not authorized')));
    }

    // 2.4 Nonexistent document -> safe null response (no 500 error)
    try {
      const res = await getSignatureRequestForDocument('non_existent_doc_id', orgA.id, bossA.id, 'BOSS');
      record('Non-existent document returns safe null without crashing', res === null);
    } catch (e: any) {
      record('Non-existent document returns safe null without crashing', false, e.message);
    }

    // 2.5 Task Signature Request Cross-Tenant Isolation
    try {
      await getSignatureRequestsForTask(taskA.id, orgB.id, bossB.id, 'BOSS');
      record('Firm B Partner blocked from reading Firm A Task Signature Requests', false, 'Expected 403 error');
    } catch (e: any) {
      record('Firm B Partner blocked from reading Firm A Task Signature Requests', e.statusCode === 403 || (e.message && e.message.includes('another organization')));
    }

    // ── TEST 3: Durable Storage Provider Functionality ──
    console.log('\n--- Issue 3: Durable Storage Provider Tests ---');
    const testFileName = 'test_proof_' + Date.now() + '.txt';
    const testData = Buffer.from('LexDraft production sealed verification token');

    try {
      const publicUrl = await storage.saveFile(testFileName, testData);
      record('Storage: saveFile returns valid URL', typeof publicUrl === 'string' && publicUrl.includes(testFileName));

      const exists = await storage.fileExists(testFileName);
      record('Storage: fileExists returns true for saved file', exists === true);

      const content = await storage.getFile(testFileName);
      record('Storage: getFile reads back exact data', content.toString() === testData.toString());

      await storage.deleteFile(testFileName);
      const afterDelete = await storage.fileExists(testFileName);
      record('Storage: deleteFile removes file cleanly', afterDelete === false);
    } catch (e: any) {
      record('Storage provider operations', false, e.message);
    }

    // Cleanup test data
    await prisma.signatureRequest.deleteMany({ where: { documentId: docA.id } }).catch(() => {});
    await prisma.workflowTask.deleteMany({ where: { id: taskA.id } }).catch(() => {});
    await prisma.legalDocument.deleteMany({ where: { id: docA.id } }).catch(() => {});
    await prisma.matter.deleteMany({ where: { id: matterA.id } }).catch(() => {});
    await prisma.client.deleteMany({ where: { id: clientA.id } }).catch(() => {});
    await prisma.legalTemplate.deleteMany({ where: { id: templateA.id } }).catch(() => {});

  } catch (err: any) {
    console.error('Fatal error running security & storage test suite:', err);
    failed++;
  }

  console.log('\n==================================================');
  console.log(' RESULTS: ' + passed + ' PASSED, ' + failed + ' FAILED');
  console.log('==================================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runSecurityAndStorageTests();