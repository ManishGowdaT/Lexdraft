import { beforeEach, describe, expect, it, vi } from 'vitest';

const smtpMocks = vi.hoisted(() => ({
  createTransport: vi.fn(),
  sendMail: vi.fn(),
  emailLogCreate: vi.fn(),
  userFindMany: vi.fn(),
  legalDocumentFindUnique: vi.fn(),
}));

// Mock the backend's resolved Nodemailer package directly because the server
// and frontend keep separate node_modules trees in this repository.
vi.mock('../../server/node_modules/nodemailer/lib/nodemailer.js', () => ({
  default: {
    createTransport: smtpMocks.createTransport,
  },
}));

vi.mock('../../server/src/lib/prisma', () => ({
  prisma: {
    emailLog: { create: smtpMocks.emailLogCreate },
    user: { findMany: smtpMocks.userFindMany },
    legalDocument: { findUnique: smtpMocks.legalDocumentFindUnique },
  },
}));

const testSmtpPassword = 'smtp-test-secret-do-not-log';
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test?schema=public';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-at-least-eight';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-eight';
process.env.MAIL_PROVIDER = 'smtp';
process.env.SMTP_HOST = 'smtp.gmail.com';
process.env.SMTP_PORT = '587';
process.env.SMTP_SECURE = 'false';
process.env.SMTP_FROM = 'sender@example.test';
process.env.SMTP_USER = 'sender@example.test';
process.env.SMTP_PASS = testSmtpPassword;
smtpMocks.createTransport.mockReturnValue({ sendMail: smtpMocks.sendMail });

const emailService = await import('../../server/src/services/email.service');

describe('SMTP email transport', () => {
  beforeEach(() => {
    smtpMocks.sendMail.mockReset();
    smtpMocks.emailLogCreate.mockReset().mockResolvedValue({});
    smtpMocks.userFindMany.mockReset().mockResolvedValue([]);
    smtpMocks.legalDocumentFindUnique.mockReset().mockResolvedValue(null);
  });

  it('creates only an SMTP transport with STARTTLS and backend credentials', () => {
    expect(smtpMocks.createTransport).toHaveBeenCalledTimes(1);
    expect(smtpMocks.createTransport).toHaveBeenCalledWith({
      host: 'smtp.gmail.com',
      port: 587,
      secure: false,
      requireTLS: true,
      auth: { user: 'sender@example.test', pass: testSmtpPassword },
    });
  });

  it('sends multiple recipients and a PDF attachment, then logs provider-neutral IDs', async () => {
    smtpMocks.sendMail.mockResolvedValueOnce({
      messageId: '<smtp-message-1@example.test>',
      accepted: ['one@example.test', 'two@example.test'],
      rejected: [],
      pending: [],
      response: '250 queued',
    });
    const pdf = Buffer.from('%PDF-test');

    await emailService.sendSignatureCompletedEmail({
      recipientEmails: ['one@example.test', 'two@example.test'],
      documentTitle: 'Test Agreement',
      documentVersion: 3,
      signers: [{ name: 'Signer One', role: 'Client' }],
      pdfBuffer: pdf,
      documentId: 'document-test',
    });

    expect(smtpMocks.sendMail).toHaveBeenCalledWith(expect.objectContaining({
      from: '"LexDraft Legal Workflow" <sender@example.test>',
      to: ['one@example.test', 'two@example.test'],
      attachments: [{ filename: 'Test_Agreement_v3_Signed.pdf', content: pdf }],
    }));
    expect(smtpMocks.emailLogCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        recipientEmail: 'one@example.test, two@example.test',
        emailType: 'SIGNATURE_COMPLETED',
        status: 'SENT',
        providerMessageId: '<smtp-message-1@example.test>',
        resendId: '<smtp-message-1@example.test>',
        documentId: 'document-test',
      }),
    });
  });

  it('reports partial recipient rejection as a failed batch', async () => {
    smtpMocks.sendMail.mockResolvedValueOnce({
      messageId: '<smtp-message-partial@example.test>',
      accepted: ['one@example.test'],
      rejected: ['two@example.test'],
      pending: [],
      response: '250 partially accepted',
    });

    const result = await emailService.sendMockDeliveryUpdateEmail({
      recipientEmails: ['one@example.test', 'two@example.test'],
      documentTitle: 'Test Agreement',
      status: 'IN_TRANSIT',
      documentId: 'document-test',
    });

    expect(result).toEqual({
      success: false,
      messageId: '<smtp-message-partial@example.test>',
      error: 'SMTP server rejected one or more recipients.',
    });
    expect(smtpMocks.emailLogCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        status: 'FAILED',
        providerMessageId: '<smtp-message-partial@example.test>',
        errorMessage: 'SMTP server rejected one or more recipients.',
      }),
    });
  });

  it('reports transport errors and redacts the SMTP password from logs and results', async () => {
    const logSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    smtpMocks.sendMail.mockRejectedValueOnce(new Error(`Authentication failed: ${testSmtpPassword}`));

    try {
      const result = await emailService.sendInvitationEmail(
        'invitee@example.test',
        'Test Invitee',
        'https://example.test/invite/token',
        24,
      );

      expect(result).toEqual({ success: false, error: 'Authentication failed: [REDACTED]' });
      expect(JSON.stringify(logSpy.mock.calls)).not.toContain(testSmtpPassword);
      expect(JSON.stringify(smtpMocks.emailLogCreate.mock.calls)).not.toContain(testSmtpPassword);
    } finally {
      logSpy.mockRestore();
    }
  });
});
