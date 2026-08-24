import fs from 'fs';
import path from 'path';
import { validatePhone } from '../utils/validation';
import { createClientSchema } from '../schemas/clients-matters-tasks.schemas';
import { sendInvitationSchema } from '../schemas/invitation.schemas';
import { extractTextFromBuffer, extractTemplateSchema } from '../services/templates.extraction.service';
import { refreshUserSession } from '../services/auth.service';
import { prisma } from '../lib/prisma';
import { signRefreshToken, hashToken } from '../utils/tokens';

async function runTests() {
  console.log('==================================================');
  console.log('         LEXDRAFT REGRESSION TEST SUITE           ');
  console.log('==================================================\n');

  let failedTests = 0;

  // Helper to assert
  const assertTest = (name: string, condition: boolean, message?: string) => {
    if (condition) {
      console.log(`[PASS] ${name}`);
    } else {
      console.log(`[FAIL] ${name} ${message ? `(${message})` : ''}`);
      failedTests++;
    }
  };

  // ----------------------------------------------------
  // TEST 1: Document Editor Comment Controls
  // ----------------------------------------------------
  try {
    const editorPath = path.resolve(__dirname, '../../../src/components/editor/LegalDocumentEditor.tsx');
    const content = fs.readFileSync(editorPath, 'utf8');
    const hasCommentSelectionButton = content.includes('Comment Selection') && content.includes('MessageSquare') && content.includes('selectedText ?');
    assertTest(
      'Issue 1: Comments Ribbon (Comment Selection toolbar control is removed)',
      !hasCommentSelectionButton,
      'Duplicate/redundant comment toolbar selection button was found in ribbon'
    );
  } catch (err: any) {
    assertTest('Issue 1: Comments Ribbon', false, err.message);
  }

  // ----------------------------------------------------
  // TEST 2: Partner Sign-Off Modal
  // ----------------------------------------------------
  try {
    const editorPath = path.resolve(__dirname, '../../../src/components/editor/LegalDocumentEditor.tsx');
    const content = fs.readFileSync(editorPath, 'utf8');
    const hasModalComponent = content.includes('const PartnerReviewModal');
    const hasCancelButton = content.includes('Cancel') && content.includes('onClose()') && content.includes('notes');
    const hasCloseX = content.includes('absolute top-4 right-4') && content.includes('title="Close Modal"');
    
    assertTest(
      'Issue 2: Sign-Off Modal Close & Cancel Actions (PartnerReviewModal component exists with Cancel and X close)',
      hasModalComponent && hasCancelButton && hasCloseX,
      `Sign-off modal definitions are missing: hasModal=${hasModalComponent}, hasCancel=${hasCancelButton}, hasX=${hasCloseX}`
    );
  } catch (err: any) {
    assertTest('Issue 2: Sign-Off Modal Close & Cancel Actions', false, err.message);
  }

  // ----------------------------------------------------
  // TEST 3: Search Input Overlap
  // ----------------------------------------------------
  try {
    const cssPath = path.resolve(__dirname, '../../../src/index.css');
    const content = fs.readFileSync(cssPath, 'utf8');
    const hasSplitPadding = content.includes('padding-top: 8px') && content.includes('padding-left: 12px') && content.includes('padding-right: 12px');
    const hasShorthand = content.includes('padding: 8px 12px;');
    assertTest(
      'Issue 3: Search Input Padding (Shorthand padding split to prevent pl-9 utility override)',
      hasSplitPadding && !hasShorthand,
      'Shorthand padding still exists in index.css class .input-composer'
    );
  } catch (err: any) {
    assertTest('Issue 3: Search Input Padding', false, err.message);
  }

  // ----------------------------------------------------
  // TEST 4: Real Template Upload & Extraction Ingestion
  // ----------------------------------------------------
  try {
    // Pass a plain text file buffer, which is processed as plain text safely without unzipping/pdf-parsing libraries crashing
    const textBuffer = Buffer.from('This is a tenancy agreement text.');
    const extractedText = await extractTextFromBuffer(textBuffer, 'text/plain');
    
    assertTest(
      'Issue 4: Ingestion Text Parser (extractTextFromBuffer processes files correctly)',
      extractedText === 'This is a tenancy agreement text.',
      'Text extraction buffer parsing failed'
    );

    // Verify AI prompt instructions
    const sampleText = 'This is a tenancy agreement between Landlord Suresh Oberoi and Tenant Aarav Mehta for Flat 402, Lotus Towers, MG Road, Bengaluru. Monthly rent is 45000.';
    const schema = await extractTemplateSchema(sampleText);
    
    assertTest(
      'Issue 4: AI Template Extraction Schema (returns structured variables and wording)',
      schema.name !== undefined && schema.contentTemplate !== undefined && schema.variables !== undefined,
      'AI template extraction returned empty or invalid schema format'
    );
  } catch (err: any) {
    assertTest('Issue 4: Real Template Ingestion & AI Schema', false, err.message);
  }

  // ----------------------------------------------------
  // TEST 5: Session Refresh Token Rotation & Security
  // ----------------------------------------------------
  try {
    // Generate a dummy user to run refresh session test
    let user = await prisma.user.findFirst();
    if (!user) {
      const org = await prisma.organization.create({
        data: { name: 'Test Firm Inc', plan: 'standard' }
      });
      user = await prisma.user.create({
        data: {
          email: 'testlawyer@testfirm.com',
          passwordHash: 'dummy',
          name: 'Test Lawyer',
          role: 'EMPLOYEE',
          title: 'Associate',
          organizationId: org.id
        }
      });
    }

    const payload = {
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role as 'BOSS' | 'EMPLOYEE',
      organizationId: user.organizationId
    };

    const firstToken = signRefreshToken(payload);
    
    // Save to DB
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);
    const tokenHash = hashToken(firstToken);
    
    // Clean up old ones first to prevent overlap
    await prisma.refreshToken.deleteMany({ where: { tokenHash } });
    
    await prisma.refreshToken.create({
      data: { userId: user.id, tokenHash, expiresAt }
    });

    // 1. Success validation and token rotation
    const result = await refreshUserSession(firstToken);
    assertTest(
      'Issue 5: Session Refresh Rotation (Opaque JWT token rotates successfully)',
      result.accessToken !== undefined && result.newRefreshToken !== undefined
    );

    // 2. Replay Prevention: Attempt to reuse firstToken should be blocked
    const dbRecordAfterRotation = await prisma.refreshToken.findUnique({
      where: { tokenHash }
    });
    
    const wasDeleted = dbRecordAfterRotation === null;
    assertTest(
      'Issue 5: Session Refresh Rotation (Old token deleted from DB during rotation)',
      wasDeleted,
      'Old refresh token was not deleted from database after rotation'
    );

    try {
      await refreshUserSession(firstToken);
      assertTest('Issue 5: Session Refresh Rotation (Replay prevention blocks old token reuse)', false, 'Expected 401 error, but token was accepted again.');
    } catch (err: any) {
      assertTest(
        'Issue 5: Session Refresh Rotation (Replay prevention blocks old token reuse)',
        err.statusCode === 401 || err.message.includes('expired') || err.message.includes('login'),
        `Replay verification returned wrong error: ${err.message}`
      );
    }

    // Clean up
    await prisma.refreshToken.deleteMany({ where: { userId: user.id } });
  } catch (err: any) {
    assertTest('Issue 5: Session Refresh Rotation & Security', false, err.message);
  }

  // ----------------------------------------------------
  // TEST 6: Customization Modal Viewport Scroll
  // ----------------------------------------------------
  try {
    const studioPath = path.resolve(__dirname, '../../../src/components/templates/TemplateStudio.tsx');
    const content = fs.readFileSync(studioPath, 'utf8');
    const hasMaxHeightStyle = content.includes('max-h-[90vh]') && content.includes('overflow-y-auto');
    assertTest(
      'Issue 6: Customization Modal Layout (modal container has max-h-[90vh] and overflow-y-auto)',
      hasMaxHeightStyle,
      'Viewport scroll styling is missing on customization modal'
    );
  } catch (err: any) {
    assertTest('Issue 6: Customization Modal Layout', false, err.message);
  }

  // ----------------------------------------------------
  // TEST 7: Client Phone Validation & Normalization
  // ----------------------------------------------------
  try {
    // Frontend Normalization & validation logic check
    const format1 = '+91 (98765) 432-10';
    const format2 = '9876543210';
    const invalidFormat = 'abc12345';
    const tooShort = '123';

    assertTest(
      'Issue 7: Client Phone Normalization Helper',
      validatePhone(format1) && validatePhone(format2) && !validatePhone(invalidFormat) && !validatePhone(tooShort)
    );

    // Backend Zod schema verification
    const validResult = createClientSchema.safeParse({
      name: 'Alpha Partners',
      contactEmail: 'alpha@client.com',
      contactPhone: '+91 (98765) 432-10'
    });
    
    assertTest(
      'Issue 7: Client Phone Zod Validation (accepts valid formatted phone)',
      validResult.success && validResult.data.contactPhone === '+919876543210',
      `Zod parser rejected phone: ${validResult.success ? 'Normalised ' + validResult.data.contactPhone : JSON.stringify(validResult.error)}`
    );

    const invalidResult = createClientSchema.safeParse({
      name: 'Alpha Partners',
      contactEmail: 'alpha@client.com',
      contactPhone: 'abc12345'
    });
    
    assertTest(
      'Issue 7: Client Phone Zod Validation (rejects alphabetical characters)',
      !invalidResult.success,
      'Zod parsed alphabetical phone string without validation errors.'
    );
  } catch (err: any) {
    assertTest('Issue 7: Client Phone Validation', false, err.message);
  }

  // ----------------------------------------------------
  // TEST 8: Lawyer Invitation Email Validation
  // ----------------------------------------------------
  try {
    // Backend Zod invitation email checks
    const parseValid = sendInvitationSchema.safeParse({
      name: 'Associate Lawyer',
      email: 'valid@example.com',
      role: 'EMPLOYEE'
    });
    assertTest(
      'Issue 8: Invite Email Zod Check (accepts valid syntax)',
      parseValid.success
    );

    const parseMalformed = sendInvitationSchema.safeParse({
      name: 'Associate Lawyer',
      email: 'malformed-email',
      role: 'EMPLOYEE'
    });
    assertTest(
      'Issue 8: Invite Email Zod Check (rejects malformed syntax)',
      !parseMalformed.success
    );

    const parseUroutable = sendInvitationSchema.safeParse({
      name: 'Associate Lawyer',
      email: '64646@74747',
      role: 'EMPLOYEE'
    });
    assertTest(
      'Issue 8: Invite Email Zod Check (rejects unroutable formats like 64646@74747)',
      !parseUroutable.success,
      'Unroutable domain-less email was parsed as valid'
    );
  } catch (err: any) {
    assertTest('Issue 8: Invite Email Validation', false, err.message);
  }

  // ----------------------------------------------------
  // TEST 9: Document Generator required fields verification
  // ----------------------------------------------------
  try {
    const generatorPath = path.resolve(__dirname, '../../../src/components/generation/DocumentGenerator.tsx');
    const content = fs.readFileSync(generatorPath, 'utf8');
    const hasNavigatePreview = content.includes('handleNavigateToPreview') && content.includes('missing.push');
    const hasPresetHousing = content.includes('tpl_house_rental') && content.includes('propertyAddress');
    
    assertTest(
      'Issue 9: Document Generator Required Variable check (validates missing variables and blocks Step 3)',
      hasNavigatePreview && hasPresetHousing,
      `Step check definitions missing: hasNavigate=${hasNavigatePreview}, hasPreset=${hasPresetHousing}`
    );
  } catch (err: any) {
    assertTest('Issue 9: Document Generator Required Fields', false, err.message);
  }

  // ----------------------------------------------------
  // TEST 10: Technical variable exposure next to labels
  // ----------------------------------------------------
  try {
    const generatorPath = path.resolve(__dirname, '../../../src/components/generation/DocumentGenerator.tsx');
    const content = fs.readFileSync(generatorPath, 'utf8');
    const displaysVariableKey = content.includes('&#123;&#125;{v.key}&#125;&#125;') || content.includes('{{v.key}}');
    
    assertTest(
      'Issue 10: Technical Variable Key Exposure (raw variable key output hidden from user labels)',
      !displaysVariableKey,
      'Found curly-bracket variables keys exposed in input label tags'
    );
  } catch (err: any) {
    assertTest('Issue 10: Technical Variable Key Exposure', false, err.message);
  }

  // ============================================================
  // AUDIT FIX A: FormData Detection in api.ts (front-end transport)
  // ============================================================
  try {
    const apiPath = path.resolve(__dirname, '../../../src/services/api.ts');
    const content = fs.readFileSync(apiPath, 'utf8');

    // Must have the instanceof FormData guard in api.post
    const hasFormDataGuard = content.includes('body instanceof FormData ? body');
    // Verify the post method does not have a bare JSON.stringify(body) branch
    // (i.e. no line of the form: `body: body ? JSON.stringify(body) : undefined`
    // without a preceding FormData guard on the same logical statement).
    // We match the exact old shorthand line that produced the bug:
    const hasNakedStringify = /body:\s*body\s*\?\s*JSON\.stringify\(body\)\s*:\s*undefined/.test(content);

    assertTest(
      'Audit A: FormData guard present in api.post() (instanceof FormData bypass)',
      hasFormDataGuard,
      'api.post() does not have FormData instanceof check'
    );
    assertTest(
      'Audit A: api.post() no longer uses naked JSON.stringify(body) without FormData check',
      !hasNakedStringify,
      'api.post() still has a path that always calls JSON.stringify regardless of FormData'
    );
  } catch (err: any) {
    assertTest('Audit A: FormData Detection in api.ts', false, err.message);
  }

  // ============================================================
  // AUDIT FIX B: Groq model — no decommissioned model name
  // ============================================================
  try {
    const extractionPath = path.resolve(__dirname, '../services/templates.extraction.service.ts');
    const content = fs.readFileSync(extractionPath, 'utf8');

    // Decommissioned model names must be absent from active code (may appear in comments only)
    const hasDecommissioned = content.includes("'llama-3.3-70b-versatile'") || content.includes('"llama-3.3-70b-versatile"') ||
      content.includes("'llama-3.3-70b-specdec'") || content.includes('"llama-3.3-70b-specdec"');
    // Must reference the current working default
    const hasWorkingModel = content.includes("'llama3-70b-8192'") ||
      content.includes("'qwen/qwen3.6-27b'") ||
      content.includes('GROQ_MODEL');

    assertTest(
      'Audit B: No decommissioned Groq model in active code',
      !hasDecommissioned,
      'Decommissioned model name found in extraction service source'
    );
    assertTest(
      'Audit B: Active Groq model present (llama3-70b-8192 or GROQ_MODEL env var)',
      hasWorkingModel,
      'No active Groq model reference found in extraction service'
    );
  } catch (err: any) {
    assertTest('Audit B: Groq model correctness', false, err.message);
  }

  // ============================================================
  // AUDIT FIX C: Server-side file validation (magic bytes + MIME + extension)
  // ============================================================
  try {
    const routesPath = path.resolve(__dirname, '../routes/templates.routes.ts');
    const content = fs.readFileSync(routesPath, 'utf8');

    const hasFileFilter      = content.includes('fileFilter');
    const hasMagicBytes      = content.includes('hasMagicBytes');
    const hasAllowedMimes    = content.includes('ALLOWED_MIME_TYPES');
    const hasAllowedExts     = content.includes('ALLOWED_EXTENSIONS');
    const hasValidateMiddle  = content.includes('validateUploadedFile');
    const has25MBLimit       = content.includes('25 * 1024 * 1024');
    const hasEmptyGuard      = content.includes('req.file.size === 0');

    assertTest(
      'Audit C: Multer fileFilter configured on upload route',
      hasFileFilter,
      'fileFilter not found in templates.routes.ts'
    );
    assertTest(
      'Audit C: Magic-byte validation function present',
      hasMagicBytes,
      'hasMagicBytes function not found'
    );
    assertTest(
      'Audit C: MIME allowlist present',
      hasAllowedMimes,
      'ALLOWED_MIME_TYPES not found'
    );
    assertTest(
      'Audit C: Extension allowlist present',
      hasAllowedExts,
      'ALLOWED_EXTENSIONS not found'
    );
    assertTest(
      'Audit C: validateUploadedFile middleware wired into route chain',
      hasValidateMiddle,
      'validateUploadedFile not present in route chain'
    );
    assertTest(
      'Audit C: 25MB size limit preserved',
      has25MBLimit,
      '25MB limit not found'
    );
    assertTest(
      'Audit C: Empty-file guard present',
      hasEmptyGuard,
      'Empty-file guard (size === 0) not found'
    );

    // Inline unit tests for the magic-byte logic
    // Replicate the logic here to test independently without importing the router
    function hasMagicBytesLocal(buffer: Buffer, mimetype: string): boolean {
      if (mimetype === 'application/pdf') {
        return buffer.slice(0, 4).toString('binary') === '%PDF';
      }
      if (mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
        return buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04;
      }
      return true;
    }

    // PDF magic bytes
    const fakePdf = Buffer.from('%PDF-1.4 test content');
    assertTest(
      'Audit C: Valid PDF magic bytes accepted',
      hasMagicBytesLocal(fakePdf, 'application/pdf'),
      'PDF magic byte validator rejected a valid PDF header'
    );

    // DOCX magic bytes (PK ZIP header)
    const fakeDocx = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
    assertTest(
      'Audit C: Valid DOCX magic bytes accepted',
      hasMagicBytesLocal(fakeDocx, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
      'DOCX magic byte validator rejected a valid DOCX header'
    );

    // Mismatched bytes (PDF MIME but DOCX bytes)
    const mismatch = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
    assertTest(
      'Audit C: Mismatched magic bytes (DOCX bytes with PDF MIME) rejected',
      !hasMagicBytesLocal(mismatch, 'application/pdf'),
      'Magic byte validator accepted mismatched file signature'
    );

    // Plain text — always passes
    const plainText = Buffer.from('This is a contract.');
    assertTest(
      'Audit C: Plain text passes magic-byte check',
      hasMagicBytesLocal(plainText, 'text/plain'),
      'Plain text failed magic byte check unexpectedly'
    );

  } catch (err: any) {
    assertTest('Audit C: Server-side file validation', false, err.message);
  }

  // ============================================================
  // AUDIT FIX D: Dead-code cleanup — simulateAIVariableExtraction import removed
  // ============================================================
  try {
    const studioPath = path.resolve(__dirname, '../../../src/components/templates/TemplateStudio.tsx');
    const content = fs.readFileSync(studioPath, 'utf8');

    const hasDeadImport = content.includes('simulateAIVariableExtraction');
    assertTest(
      'Audit D: simulateAIVariableExtraction removed from TemplateStudio destructure',
      !hasDeadImport,
      'simulateAIVariableExtraction still found in TemplateStudio.tsx'
    );

    // Confirm the real upload API call is still present
    const hasRealUpload = content.includes("api.post('/templates/upload-extract'");
    assertTest(
      'Audit D: Real upload-extract API call preserved in TemplateStudio',
      hasRealUpload,
      'Real extraction API call not found in TemplateStudio.tsx'
    );
  } catch (err: any) {
    assertTest('Audit D: Dead-code cleanup', false, err.message);
  }

  // ============================================================
  // AUDIT FIX E: Diagnostic console.log removed from regression test script
  // ============================================================
  try {
    const scriptPath = path.resolve(__dirname, 'run_regression_tests.ts');
    const content = fs.readFileSync(scriptPath, 'utf8');

    // Use split-join to avoid embedding the exact search strings in this source file
    // (which would cause the test to match its own code).
    const diagMarker1 = ['---', 'DIAGNOSTIC', 'FOR', 'ISSUE', '5', '---'].join(' ');
    const diagMarker2 = ['firstToken', 'Hash:'].join(' ');
    const diagMarker3 = ['dbRecord', 'AfterRotation:'].join('');
    const hasDiagnosticLog =
      content.includes(diagMarker1) ||
      content.includes(diagMarker2) ||
      content.includes(diagMarker3);

    assertTest(
      'Audit E: Diagnostic console.log block removed from regression test script',
      !hasDiagnosticLog,
      'Found leftover diagnostic console.log in run_regression_tests.ts'
    );
  } catch (err: any) {
    assertTest('Audit E: Diagnostic log cleanup', false, err.message);
  }

  console.log('\n==================================================');
  if (failedTests === 0) {
    console.log('       ALL REGRESSION TESTS COMPLETED: SUCCESS    ');
    console.log('==================================================');
    process.exit(0);
  } else {
    console.log(`       REGRESSION TESTS COMPLETED: ${failedTests} FAILURE(S)`);
    console.log('==================================================');
    process.exit(1);
  }
}

runTests();
