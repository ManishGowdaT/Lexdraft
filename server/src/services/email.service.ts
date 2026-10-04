import nodemailer from 'nodemailer';
import { prisma } from '../lib/prisma';
import { EmailDeliveryStatus } from '@prisma/client';
import { env } from '../config/env';
import { clientWorkspaceUrl } from './client-workspace-security.service';

// ─── SMTP / Nodemailer Configuration ──────────────────────────────────────────
const SMTP_FROM_NAME = process.env.SMTP_FROM_NAME || 'LexDraft Legal Workflow';

// Phase 1 validates the complete SMTP configuration before application startup.
// Only SMTP is an accepted provider, so there is no secondary transport path.
const smtpTransporter = (() => {
  if (env.MAIL_PROVIDER !== 'smtp') {
    throw new Error('Unsupported mail provider. MAIL_PROVIDER must be smtp.');
  }

  const secure = env.SMTP_SECURE === 'true';
  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure,
    // Require STARTTLS for submission ports that do not use implicit TLS.
    requireTLS: !secure,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS
    }
  });
})();

import { generatePdfFromHtml } from './pdf.service';
import { PageSetup } from '../../../shared/pageSetup';

/**
 * Builds a professionally formatted A4 legal agreement PDF Buffer directly from the persisted DocumentVersion content.
 * Reuses the shared Puppeteer PDF export pipeline.
 */
export async function buildPdfBufferFromVersion(
  versionContent: string,
  _title: string,
  pageSetup?: PageSetup
): Promise<Buffer> {
  return generatePdfFromHtml(versionContent, undefined, pageSetup);
}

/**
 * Logs transactional email dispatch result in database.
 */
async function logEmailDispatch(params: {
  recipientEmail: string;
  emailType: string;
  status: EmailDeliveryStatus;
  messageId?: string;
  errorMessage?: string;
  taskId?: string;
  documentId?: string;
}) {
  try {
    await prisma.emailLog.create({
      data: {
        recipientEmail: params.recipientEmail,
        emailType: params.emailType,
        status: params.status,
        providerMessageId: params.messageId,
        // Keep the old column populated during the expand/contract rollout so
        // an older application instance remains rollback-compatible.
        resendId: params.messageId,
        errorMessage: params.errorMessage,
        taskId: params.taskId,
        documentId: params.documentId
      }
    });
  } catch (err) {
    console.error('Failed to record EmailLog entry:', err);
  }
}

/** Return useful transport diagnostics without exposing SMTP credentials. */
function getSafeSmtpFailure(error: unknown): {
  message: string;
  code?: string;
  responseCode?: number;
} {
  const details = typeof error === 'object' && error !== null
    ? error as { message?: unknown; code?: unknown; responseCode?: unknown }
    : {};
  const rawMessage = typeof details.message === 'string'
    ? details.message
    : typeof error === 'string'
      ? error
      : 'SMTP delivery failed.';
  const message = env.SMTP_PASS
    ? rawMessage.split(env.SMTP_PASS).join('[REDACTED]')
    : rawMessage;

  return {
    message,
    ...(typeof details.code === 'string' && /^[A-Z0-9_]+$/i.test(details.code)
      ? { code: details.code }
      : {}),
    ...(typeof details.responseCode === 'number' && Number.isInteger(details.responseCode)
      ? { responseCode: details.responseCode }
      : {})
  };
}

/**
 * Shared SMTP-only email dispatcher.
 */
async function sendEmail(params: {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  attachments?: { filename: string; content: Buffer }[];
  emailType: string;
  taskId?: string;
  documentId?: string;
  workspaceUrl?: string;
}): Promise<{ success: boolean; messageId?: string; error?: string }> {
  if (['TASK_ASSIGNED', 'TASK_IN_PROGRESS', 'MOCK_DELIVERY_UPDATE', 'SIGNATURE_COMPLETED', 'SIGNATURE_DECLINED'].includes(params.emailType)) {
    const link = params.workspaceUrl || clientWorkspaceUrl();
    params.text += `\n\nView your updates in LexDraft: ${link}`;
    params.html += `<p style="font-family:Arial,sans-serif;text-align:center"><a href="${escapeEmailHtml(link)}">Open your Client workspace</a></p>`;
  }
  const recipientStr = Array.isArray(params.to) ? params.to.join(', ') : params.to;

  try {
    const mailOptions = {
      from: `"${SMTP_FROM_NAME}" <${env.SMTP_FROM}>`,
      to: params.to,
      subject: params.subject,
      text: params.text,
      html: params.html,
      attachments: params.attachments?.map(att => ({
        filename: att.filename,
        content: att.content
      }))
    };

    const info = await smtpTransporter.sendMail(mailOptions);
    // Nodemailer resolves when at least one recipient was accepted, even if
    // the SMTP server rejected another recipient in the same message. Treat
    // a partially delivered batch as a failure so callers and delivery logs
    // do not report the entire request as successful.
    if (info.rejected?.length) {
      const failureMessage = 'SMTP server rejected one or more recipients.';
      console.error(`SMTP delivery was incomplete for ${recipientStr}.`, {
        rejectedCount: info.rejected.length
      });
      await logEmailDispatch({
        recipientEmail: recipientStr,
        emailType: params.emailType,
        status: EmailDeliveryStatus.FAILED,
        messageId: info.messageId,
        errorMessage: failureMessage,
        taskId: params.taskId,
        documentId: params.documentId
      });
      return { success: false, messageId: info.messageId, error: failureMessage };
    }

    console.log(`[SMTP Email Sent] Message ID: ${info.messageId} to ${recipientStr}`);

    await logEmailDispatch({
      recipientEmail: recipientStr,
      emailType: params.emailType,
      status: EmailDeliveryStatus.SENT,
      messageId: info.messageId,
      taskId: params.taskId,
      documentId: params.documentId
    });

    return { success: true, messageId: info.messageId };
  } catch (error) {
    const failure = getSafeSmtpFailure(error);
    console.error(`SMTP delivery failed for ${recipientStr}.`, {
      message: failure.message,
      ...(failure.code ? { code: failure.code } : {}),
      ...(failure.responseCode ? { responseCode: failure.responseCode } : {})
    });
    await logEmailDispatch({
      recipientEmail: recipientStr,
      emailType: params.emailType,
      status: EmailDeliveryStatus.FAILED,
      errorMessage: failure.message,
      taskId: params.taskId,
      documentId: params.documentId
    });
    return { success: false, error: failure.message };
  }
}

function escapeEmailHtml(value: string) {
  return value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character] || character));
}

/** Sends a clearly labelled mock delivery update through the existing email pipeline. */
export async function sendMockDeliveryUpdateEmail(params: {
  recipientEmails: string[];
  documentTitle: string;
  status: string;
  deliveryOption?: string;
  recipientName?: string | null;
  address?: string | null;
  addressLabel?: string;
  amountPaise?: number;
  taskId?: string | null;
  documentId: string;
}) {
  const recipients = Array.from(new Set(params.recipientEmails.map(email => email.trim().toLowerCase()).filter(Boolean)));
  if (!recipients.length) return { success: true };
  const status = params.status.replace(/_/g, ' ');
  const amount = params.amountPaise == null ? '' : `₹${(params.amountPaise / 100).toLocaleString('en-IN')}`;
  const text = [
    'DEMO / MOCK DELIVERY UPDATE',
    `Document: ${params.documentTitle}`,
    `Status: ${status}`,
    params.deliveryOption ? `Delivery option: ${params.deliveryOption.replace(/_/g, ' ')}` : '',
    params.recipientName ? `Recipient: ${params.recipientName}` : '',
    params.address ? `${params.addressLabel || 'Address'}: ${params.address}` : '',
    amount ? `Amount: ${amount}` : '',
    '',
    'This is a demo/mock update. It is not a live courier or payment notification.'
  ].filter(Boolean).join('\n');
  const html = `<div style="font-family:Arial,sans-serif;line-height:1.5"><p><strong>DEMO / MOCK DELIVERY UPDATE</strong></p><p><strong>Document:</strong> ${escapeEmailHtml(params.documentTitle)}<br><strong>Status:</strong> ${escapeEmailHtml(status)}${params.deliveryOption ? `<br><strong>Delivery option:</strong> ${escapeEmailHtml(params.deliveryOption.replace(/_/g, ' '))}` : ''}${params.recipientName ? `<br><strong>Recipient:</strong> ${escapeEmailHtml(params.recipientName)}` : ''}${params.address ? `<br><strong>${escapeEmailHtml(params.addressLabel || 'Address')}:</strong> ${escapeEmailHtml(params.address).replace(/\n/g, '<br>')}` : ''}${amount ? `<br><strong>Amount:</strong> ${escapeEmailHtml(amount)}` : ''}</p><p><em>This is a demo/mock update. It is not a live courier or payment notification.</em></p></div>`;
  return sendEmail({
    to: recipients,
    subject: `DEMO / MOCK — Delivery update: ${status}`,
    html,
    text,
    emailType: 'MOCK_DELIVERY_UPDATE',
    taskId: params.taskId || undefined,
    documentId: params.documentId
  });
}

// ─── 1. Task Assigned Email ───────────────────────────────────────────────────

export async function sendTaskAssignedEmail(params: {
  recipientEmail: string;
  clientName: string;
  matterTitle: string;
  lawyerName: string;
  handlerRole?: 'PARTNER' | 'LAWYER';
  workspaceUrl?: string;
  priority: string;
  dueDate: string;
  assignedDate: string;
  taskId: string;
}) {
  const subject = 'LexDraft — Legal Matter Assigned';
  const handlerLabel = params.handlerRole === 'PARTNER' ? 'Your Legal Contact' : 'Assigned Lawyer';
  const nextStepText = params.handlerRole === 'PARTNER'
    ? 'Your Partner will handle the matter and contact you with updates as it progresses.'
    : 'Your assigned lawyer will work on the matter and you will receive updates as it progresses.';
  const clientName = escapeEmailHtml(params.clientName);
  const matterTitle = escapeEmailHtml(params.matterTitle);
  const lawyerName = escapeEmailHtml(params.lawyerName);

  const text = `Dear ${params.clientName},

Your legal matter has been assigned through LexDraft.

Matter:
${params.matterTitle}

${handlerLabel}:
${params.lawyerName}

Priority:
${params.priority.toUpperCase()}

Assigned Date:
${params.assignedDate}

Due Date:
${params.dueDate}

Current Status:
ASSIGNED

${nextStepText}

Regards,
LexDraft
Legal Workflow System`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
</head>
<body style="margin: 0; padding: 12px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b;">
  <div style="max-width: 600px; width: 100%; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; box-sizing: border-box; overflow: hidden;">
    <div style="border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 20px;">
      <span style="font-size: 16px; font-weight: 700; color: #0f172a; letter-spacing: 0.5px;">LEXDRAFT</span>
      <span style="font-size: 12px; color: #64748b; margin-left: 8px;">Legal Workflow System</span>
    </div>
    
    <p style="font-size: 15px; line-height: 1.5; margin-bottom: 16px;">Dear <strong>${clientName}</strong>,</p>
    <p style="font-size: 14px; line-height: 1.5; color: #334155; margin-bottom: 20px;">Your legal matter has been assigned through LexDraft.</p>
    
    <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #0f172a; padding: 16px; margin-bottom: 20px; border-radius: 8px; box-sizing: border-box;">
      <div style="margin-bottom: 12px;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700; margin-bottom: 2px;">Matter</div>
        <div style="font-size: 14px; font-weight: 600; color: #0f172a; line-height: 1.4; word-break: break-word;">${matterTitle}</div>
      </div>
      <div style="margin-bottom: 12px;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700; margin-bottom: 2px;">${handlerLabel}</div>
        <div style="font-size: 14px; font-weight: 600; color: #0f172a; line-height: 1.4;">${lawyerName}</div>
      </div>
      <div style="margin-bottom: 12px;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700; margin-bottom: 2px;">Priority</div>
        <div style="font-size: 13px; font-weight: 700; color: #b45309; line-height: 1.4;">${params.priority.toUpperCase()}</div>
      </div>
      <div style="margin-bottom: 12px;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700; margin-bottom: 2px;">Assigned Date</div>
        <div style="font-size: 13px; color: #334155; line-height: 1.4;">${params.assignedDate}</div>
      </div>
      <div style="margin-bottom: 12px;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700; margin-bottom: 2px;">Due Date</div>
        <div style="font-size: 13px; color: #334155; line-height: 1.4;">${params.dueDate}</div>
      </div>
      <div>
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700; margin-bottom: 2px;">Current Status</div>
        <div style="font-size: 13px; font-weight: 700; color: #2563eb; line-height: 1.4;">ASSIGNED</div>
      </div>
    </div>

    <p style="font-size: 13px; line-height: 1.5; color: #475569; margin-bottom: 24px;">
      ${nextStepText}
    </p>

    <div style="border-top: 1px solid #e2e8f0; padding-top: 16px; font-size: 12px; color: #64748b;">
      <p style="margin: 0;">Regards,</p>
      <p style="margin: 2px 0 0 0; font-weight: 600; color: #0f172a;">LexDraft Legal Workflow System</p>
    </div>
  </div>
</body>
</html>`;

  return sendEmail({
    to: params.recipientEmail,
    subject,
    text,
    html,
    emailType: 'TASK_ASSIGNED',
    workspaceUrl: params.workspaceUrl,
    taskId: params.taskId
  });
}

// ─── 2. Task In Progress Email ────────────────────────────────────────────────

export async function sendTaskInProgressEmail(params: {
  recipientEmail: string;
  clientName: string;
  matterTitle: string;
  lawyerName: string;
  dueDate: string;
  taskId: string;
}) {
  const subject = 'LexDraft — Your Legal Matter Is Now In Progress';

  const text = `Dear ${params.clientName},

Your ${params.matterTitle} matter is now in progress.

Assigned Lawyer:
${params.lawyerName}

Status:
IN PROGRESS

Due Date:
${params.dueDate}

Regards,
LexDraft
Legal Workflow System`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
</head>
<body style="margin: 0; padding: 12px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b;">
  <div style="max-width: 600px; width: 100%; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; box-sizing: border-box; overflow: hidden;">
    <div style="border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 20px;">
      <span style="font-size: 16px; font-weight: 700; color: #0f172a; letter-spacing: 0.5px;">LEXDRAFT</span>
      <span style="font-size: 12px; color: #64748b; margin-left: 8px;">Legal Workflow System</span>
    </div>
    
    <p style="font-size: 15px; line-height: 1.5; margin-bottom: 16px;">Dear <strong>${params.clientName}</strong>,</p>
    <p style="font-size: 14px; line-height: 1.5; color: #334155; margin-bottom: 20px;">Your <strong>${params.matterTitle}</strong> matter is now in progress.</p>
    
    <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #3b82f6; padding: 16px; margin-bottom: 20px; border-radius: 8px; box-sizing: border-box;">
      <div style="margin-bottom: 12px;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700; margin-bottom: 2px;">Matter</div>
        <div style="font-size: 14px; font-weight: 600; color: #0f172a; line-height: 1.4; word-break: break-word;">${params.matterTitle}</div>
      </div>
      <div style="margin-bottom: 12px;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700; margin-bottom: 2px;">Assigned Lawyer</div>
        <div style="font-size: 14px; font-weight: 600; color: #0f172a; line-height: 1.4;">${params.lawyerName}</div>
      </div>
      <div style="margin-bottom: 12px;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700; margin-bottom: 2px;">Status</div>
        <div style="font-size: 13px; font-weight: 700; color: #2563eb; line-height: 1.4;">IN PROGRESS</div>
      </div>
      <div>
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700; margin-bottom: 2px;">Due Date</div>
        <div style="font-size: 13px; color: #334155; line-height: 1.4;">${params.dueDate}</div>
      </div>
    </div>

    <div style="border-top: 1px solid #e2e8f0; padding-top: 16px; font-size: 12px; color: #64748b;">
      <p style="margin: 0;">Regards,</p>
      <p style="margin: 2px 0 0 0; font-weight: 600; color: #0f172a;">LexDraft Legal Workflow System</p>
    </div>
  </div>
</body>
</html>`;

  return sendEmail({
    to: params.recipientEmail,
    subject,
    text,
    html,
    emailType: 'TASK_IN_PROGRESS',
    taskId: params.taskId
  });
}

// ─── 3. Secure Agreement Review Email ─────────────────────────────────────────

export async function sendAgreementForReviewEmail(params: {
  recipientEmail: string;
  clientName: string;
  matterTitle: string;
  lawyerName: string;
  versionNumber: number;
  reviewUrl: string;
  accessMode?: 'workspace' | 'guest';
  taskId: string;
  documentId: string;
}) {
  const subject = 'LexDraft — Agreement Ready for Your Review';

  const text = `Dear ${params.clientName},

Your ${params.matterTitle} (Version ${params.versionNumber}) is ready for your review.

Matter:
${params.matterTitle}

Lawyer:
${params.lawyerName}

${params.accessMode === 'workspace' ? 'Open your secure Client workspace link and sign in with the verified account that was granted access to this matter. Your approval permission determines whether decision controls are available.' : 'Open the secure review link below. You will need the phone number registered with LexDraft for this client before the agreement is shown.'}

View Document:
${params.reviewUrl}

Regards,
LexDraft
Legal Workflow System

SECURITY:
${params.accessMode === 'workspace' ? 'Sign-in and matter access are required before the released document is displayed.' : 'Phone verification is required before the agreement is displayed.'}`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
</head>
<body style="margin: 0; padding: 12px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b;">
  <div style="max-width: 600px; width: 100%; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; box-sizing: border-box; overflow: hidden;">
    <div style="border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 20px;">
      <span style="font-size: 16px; font-weight: 700; color: #0f172a; letter-spacing: 0.5px;">LEXDRAFT</span>
      <span style="font-size: 12px; color: #64748b; margin-left: 8px;">Legal Workflow System</span>
    </div>
    
    <p style="font-size: 15px; line-height: 1.5; margin-bottom: 16px;">Dear <strong>${params.clientName}</strong>,</p>
    <p style="font-size: 14px; line-height: 1.5; color: #334155; margin-bottom: 20px;">
      Your <strong>${params.matterTitle}</strong> is ready for your review.
    </p>
    
    <div style="background: #f8fafc; border: 1px solid #e2e8f0; padding: 16px; margin-bottom: 20px; border-radius: 8px; box-sizing: border-box;">
      <div style="margin-bottom: 12px;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700; margin-bottom: 2px;">Matter</div>
        <div style="font-size: 14px; font-weight: 600; color: #0f172a; line-height: 1.4; word-break: break-word;">${params.matterTitle}</div>
      </div>
      <div style="margin-bottom: 12px;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700; margin-bottom: 2px;">Lawyer</div>
        <div style="font-size: 14px; font-weight: 600; color: #0f172a; line-height: 1.4;">${params.lawyerName}</div>
      </div>
      <div style="margin-bottom: 12px;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700; margin-bottom: 2px;">Version</div>
        <div style="font-size: 13px; color: #334155; line-height: 1.4;">v${params.versionNumber}</div>
      </div>
      <div>
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700; margin-bottom: 2px;">Access</div>
        <div style="font-size: 13px; color: #059669; font-weight: 600; line-height: 1.4; word-break: break-word;">Secure review link</div>
      </div>
    </div>

    <p style="font-size: 13px; line-height: 1.5; color: #475569; margin-bottom: 20px;">
      ${params.accessMode === 'workspace' ? 'Open your secure Client workspace link. Sign in with the verified account granted access to this matter. Decision controls appear only when your account has approval authority.' : 'Open the secure review link below to view the complete agreement. Phone verification is required before the document or decision controls are shown:'}
    </p>

    <div style="margin: 24px 0; text-align: center;">
      <a href="${params.reviewUrl}" style="display: inline-block; padding: 13px 32px; background-color: #2563eb; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; border-radius: 6px; box-shadow: 0 1px 2px rgba(0,0,0,0.05); min-width: 160px; text-align: center; box-sizing: border-box;">
        View Document
      </a>
    </div>

    <p style="font-size: 11px; line-height: 1.5; color: #94a3b8; text-align: center; margin-top: 20px;">
      ${params.accessMode === 'workspace' ? 'Security Notice: Sign-in and current matter access are required.' : 'Security Notice: These single-use links will expire in 7 days. No login is required.'}
    </p>

    <div style="border-top: 1px solid #e2e8f0; padding-top: 16px; margin-top: 28px; font-size: 12px; color: #64748b;">
      <p style="margin: 0;">Regards,</p>
      <p style="margin: 2px 0 0 0; font-weight: 600; color: #0f172a;">LexDraft Legal Workflow System</p>
    </div>
  </div>
</body>
</html>`;

  return sendEmail({
    to: params.recipientEmail,
    subject,
    text,
    html,
    emailType: 'AGREEMENT_REVIEW',
    taskId: params.taskId,
    documentId: params.documentId
  });
}

// ─── 4. Internal Notification: Client Approved ────────────────────────────────

export async function sendClientApprovalNotification(params: {
  recipientEmails: string[];
  clientName: string;
  matterTitle: string;
  lawyerName: string;
  versionNumber: number;
  approvedAt: string;
  taskId: string;
  documentId: string;
}) {
  if (params.recipientEmails.length === 0) return { success: true };

  const subject = 'LexDraft — Client Approved Agreement';

  const text = `LexDraft Notification — Client Approved Agreement

Client:
${params.clientName}

Agreement:
${params.matterTitle} (v${params.versionNumber})

Lawyer:
${params.lawyerName}

Status:
CLIENT APPROVED

Approved:
${params.approvedAt}

The agreement is awaiting Senior Partner final review.

Regards,
LexDraft Legal Workflow System`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
</head>
<body style="margin: 0; padding: 12px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b;">
  <div style="max-width: 600px; width: 100%; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; box-sizing: border-box; overflow: hidden;">
    <div style="border-bottom: 2px solid #059669; padding-bottom: 12px; margin-bottom: 20px;">
      <span style="font-size: 16px; font-weight: 700; color: #059669; letter-spacing: 0.5px;">CLIENT DECISION RECORDED</span>
      <span style="font-size: 12px; color: #64748b; margin-left: 8px;">LexDraft Workflow</span>
    </div>
    
    <p style="font-size: 15px; line-height: 1.5; margin-bottom: 16px;">
      Client <strong>${params.clientName}</strong> has <strong>APPROVED</strong> the agreement.
    </p>
    
    <div style="background: #f0fdf4; border: 1px solid #d1fae5; border-left: 4px solid #059669; padding: 16px; margin-bottom: 20px; border-radius: 8px; box-sizing: border-box;">
      <div style="margin-bottom: 12px;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700; margin-bottom: 2px;">Client</div>
        <div style="font-size: 14px; font-weight: 600; color: #0f172a; line-height: 1.4;">${params.clientName}</div>
      </div>
      <div style="margin-bottom: 12px;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700; margin-bottom: 2px;">Agreement</div>
        <div style="font-size: 14px; font-weight: 600; color: #0f172a; line-height: 1.4; word-break: break-word;">${params.matterTitle} (v${params.versionNumber})</div>
      </div>
      <div style="margin-bottom: 12px;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700; margin-bottom: 2px;">Lawyer</div>
        <div style="font-size: 14px; font-weight: 600; color: #0f172a; line-height: 1.4;">${params.lawyerName}</div>
      </div>
      <div style="margin-bottom: 12px;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700; margin-bottom: 2px;">Status</div>
        <div style="font-size: 13px; font-weight: 700; color: #059669; line-height: 1.4;">CLIENT APPROVED</div>
      </div>
      <div>
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700; margin-bottom: 2px;">Approved At</div>
        <div style="font-size: 13px; color: #334155; line-height: 1.4;">${params.approvedAt}</div>
      </div>
    </div>

    <p style="font-size: 13px; line-height: 1.5; color: #475569; margin-bottom: 20px;">
      The legal matter is currently in <strong>UNDER REVIEW</strong> status awaiting Senior Partner final review.
    </p>

    <div style="border-top: 1px solid #e2e8f0; padding-top: 16px; font-size: 12px; color: #64748b;">
      <p style="margin: 0;">LexDraft Internal Notification</p>
    </div>
  </div>
</body>
</html>`;

  return sendEmail({
    to: params.recipientEmails,
    subject,
    text,
    html,
    emailType: 'CLIENT_APPROVED',
    taskId: params.taskId,
    documentId: params.documentId
  });
}

// ─── 5. Internal Notification: Client Rejected ────────────────────────────────

export async function sendClientRejectionNotification(params: {
  recipientEmails: string[];
  clientName: string;
  matterTitle: string;
  lawyerName: string;
  versionNumber: number;
  rejectedAt: string;
  rejectionReason?: string;
  taskId: string;
  documentId: string;
}) {
  if (params.recipientEmails.length === 0) return { success: true };

  const subject = 'LexDraft — Client Rejected Agreement';

  const text = `LexDraft Notification — Client Rejected Agreement

Client:
${params.clientName}

Agreement:
${params.matterTitle} (v${params.versionNumber})

Lawyer:
${params.lawyerName}

Status:
CLIENT REJECTED

Rejected:
${params.rejectedAt}
${params.rejectionReason ? `\nReason:\n${params.rejectionReason}` : ''}

Please review the agreement and create a new version for re-submission.

Regards,
LexDraft Legal Workflow System`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
</head>
<body style="margin: 0; padding: 12px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b;">
  <div style="max-width: 600px; width: 100%; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; box-sizing: border-box; overflow: hidden;">
    <div style="border-bottom: 2px solid #dc2626; padding-bottom: 12px; margin-bottom: 20px;">
      <span style="font-size: 16px; font-weight: 700; color: #dc2626;">CLIENT DECISION RECORDED</span>
      <span style="font-size: 12px; color: #64748b; margin-left: 8px;">LexDraft Workflow</span>
    </div>
    
    <p style="font-size: 15px; line-height: 1.5; margin-bottom: 16px;">
      Client <strong>${params.clientName}</strong> has <strong>REJECTED</strong> agreement version v${params.versionNumber}.
    </p>
    
    <div style="background: #fef2f2; border: 1px solid #fee2e2; border-left: 4px solid #dc2626; padding: 16px; margin-bottom: 20px; border-radius: 8px; box-sizing: border-box;">
      <div style="margin-bottom: 12px;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700; margin-bottom: 2px;">Client</div>
        <div style="font-size: 14px; font-weight: 600; color: #0f172a; line-height: 1.4;">${params.clientName}</div>
      </div>
      <div style="margin-bottom: 12px;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700; margin-bottom: 2px;">Agreement</div>
        <div style="font-size: 14px; font-weight: 600; color: #0f172a; line-height: 1.4; word-break: break-word;">${params.matterTitle} (v${params.versionNumber})</div>
      </div>
      <div style="margin-bottom: 12px;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700; margin-bottom: 2px;">Lawyer</div>
        <div style="font-size: 14px; font-weight: 600; color: #0f172a; line-height: 1.4;">${params.lawyerName}</div>
      </div>
      <div style="margin-bottom: 12px;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700; margin-bottom: 2px;">Status</div>
        <div style="font-size: 13px; font-weight: 700; color: #dc2626; line-height: 1.4;">CLIENT REJECTED</div>
      </div>
      <div style="margin-bottom: 12px;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700; margin-bottom: 2px;">Rejected At</div>
        <div style="font-size: 13px; color: #334155; line-height: 1.4;">${params.rejectedAt}</div>
      </div>
      ${params.rejectionReason ? `<div>
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700; margin-bottom: 2px;">Reason</div>
        <div style="font-size: 13px; color: #dc2626; line-height: 1.4; word-break: break-word; font-style: italic;">${params.rejectionReason}</div>
      </div>` : ''}
    </div>

    <p style="font-size: 13px; line-height: 1.5; color: #475569; margin-bottom: 20px;">
      The lawyer may modify the agreement to create <strong>v${params.versionNumber + 1}</strong>. The rejected version v${params.versionNumber} remains preserved.
    </p>

    <div style="border-top: 1px solid #e2e8f0; padding-top: 16px; font-size: 12px; color: #64748b;">
      <p style="margin: 0;">LexDraft Internal Notification</p>
    </div>
  </div>
</body>
</html>`;

  return sendEmail({
    to: params.recipientEmails,
    subject,
    text,
    html,
    emailType: 'CLIENT_REJECTED',
    taskId: params.taskId,
    documentId: params.documentId
  });
}

// ─── Digital Signature Email Dispatchers ──────────────────────────────────────

/**
 * Sends a personalised signature request email to a specific signer.
 * Uses ONLY signerEmail — NOT the Client.contactEmail.
 */
export async function sendSignatureRequestEmail(params: {
  recipientEmail: string;
  signerName: string;
  signerRole: string;
  documentTitle: string;
  documentVersion: number;
  signingUrl: string;
  expiresAt: Date;
  totalSigners: number;
  currentOrder: number;
  documentId?: string;
}): Promise<void> {
  const expiryString = params.expiresAt.toLocaleDateString('en-IN', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });
  const subject = `[Action Required] Sign Document: ${params.documentTitle}`;
  const text = `Dear ${params.signerName},\n\nYou are required to sign "${params.documentTitle}" (v${params.documentVersion}) in your capacity as ${params.signerRole}.\n\nSigning link: ${params.signingUrl}\n\nThis link expires on ${expiryString}.\n\nYou are signer ${params.currentOrder} of ${params.totalSigners}.\n\nLexDraft Legal Workflow`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;">
  <div style="max-width:600px;margin:32px auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.08);">
    <div style="background:linear-gradient(135deg,#1e293b 0%,#0f172a 100%);padding:32px;text-align:center;">
      <div style="font-size:28px;font-weight:700;color:#ffffff;letter-spacing:1px;">LexDraft</div>
      <div style="font-size:13px;color:#94a3b8;margin-top:4px;">Digital Signature Request</div>
    </div>

    <div style="padding:32px;">
      <p style="font-size:16px;color:#1e293b;font-weight:600;margin:0 0 8px 0;">Dear ${params.signerName},</p>
      <p style="font-size:14px;color:#475569;line-height:1.6;margin:0 0 24px 0;">
        You have been requested to <strong>digitally sign</strong> the following legal document in your capacity as
        <strong>${params.signerRole}</strong>:
      </p>

      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:20px;margin-bottom:24px;">
        <p style="margin:0 0 6px 0;font-size:12px;color:#94a3b8;text-transform:uppercase;letter-spacing:0.5px;">Document</p>
        <p style="margin:0;font-size:16px;font-weight:700;color:#1e293b;">${params.documentTitle}</p>
        <p style="margin:4px 0 0 0;font-size:13px;color:#64748b;">Version ${params.documentVersion} · Signer ${params.currentOrder} of ${params.totalSigners}</p>
      </div>

      <div style="text-align:center;margin-bottom:24px;">
        <a href="${params.signingUrl}" style="display:inline-block;background:linear-gradient(135deg,#6366f1,#4f46e5);color:#ffffff;font-weight:700;font-size:15px;padding:14px 32px;border-radius:8px;text-decoration:none;letter-spacing:0.3px;">
          ✍️ Sign Document
        </a>
      </div>

      <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:14px;margin-bottom:24px;">
        <p style="margin:0;font-size:13px;color:#92400e;">
          ⏰ This signing link expires on <strong>${expiryString}</strong>.
          Do not share this link with anyone.
        </p>
      </div>

      <p style="font-size:13px;color:#94a3b8;line-height:1.5;margin:0;">
        If you did not expect this request, please contact your legal representative immediately.
      </p>
    </div>

    <div style="background:#f8fafc;padding:16px 32px;border-top:1px solid #e2e8f0;text-align:center;">
      <p style="margin:0;font-size:12px;color:#94a3b8;">LexDraft Legal Workflow · Confidential</p>
    </div>
  </div>
</body>
</html>`;

  await sendEmail({
    to: params.recipientEmail,
    subject,
    html,
    text,
    emailType: 'SIGNATURE_REQUEST',
    documentId: params.documentId
  });
}

/**
 * Sends the fully-signed document PDF to all signers when signing is complete.
 */
export async function sendSignatureCompletedEmail(params: {
  recipientEmails: string[];
  documentTitle: string;
  documentVersion: number;
  signers: Array<{ name: string; role: string }>;
  pdfBuffer: Buffer;
  documentId?: string;
}): Promise<void> {
  const subject = `✅ Signing Complete: ${params.documentTitle}`;
  const signerList = params.signers.map((s) => `${s.name} (${s.role})`).join(', ');
  const text = `All parties have signed "${params.documentTitle}" (v${params.documentVersion}).\n\nSigners: ${signerList}\n\nThe fully-executed document is attached to this email.\n\nLexDraft Legal Workflow`;

  const signerRows = params.signers.map((s) =>
    `<tr>
      <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#1e293b;font-size:13px;">${s.name}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;font-size:13px;">${s.role}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;text-align:center;">✅</td>
    </tr>`
  ).join('');

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;">
  <div style="max-width:600px;margin:32px auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.08);">
    <div style="background:linear-gradient(135deg,#059669,#047857);padding:32px;text-align:center;">
      <div style="font-size:40px;margin-bottom:8px;">✅</div>
      <div style="font-size:22px;font-weight:700;color:#ffffff;">Signing Complete</div>
      <div style="font-size:13px;color:#a7f3d0;margin-top:4px;">All parties have signed</div>
    </div>

    <div style="padding:32px;">
      <p style="font-size:15px;color:#1e293b;font-weight:600;margin:0 0 16px 0;">
        "${params.documentTitle}" (v${params.documentVersion}) has been fully executed.
      </p>

      <p style="font-size:13px;color:#64748b;margin:0 0 20px 0;">
        The following parties completed their digital signatures:
      </p>

      <table style="width:100%;border-collapse:collapse;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;margin-bottom:24px;">
        <thead>
          <tr style="background:#e2e8f0;">
            <th style="padding:10px 12px;text-align:left;font-size:12px;color:#64748b;font-weight:600;">Signer</th>
            <th style="padding:10px 12px;text-align:left;font-size:12px;color:#64748b;font-weight:600;">Role</th>
            <th style="padding:10px 12px;text-align:center;font-size:12px;color:#64748b;font-weight:600;">Status</th>
          </tr>
        </thead>
        <tbody>${signerRows}</tbody>
      </table>

      <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:14px;margin-bottom:24px;">
        <p style="margin:0;font-size:13px;color:#166534;">
          📎 The fully-executed agreement is attached to this email as a PDF.
          Please retain this for your records.
        </p>
      </div>

      <p style="font-size:13px;color:#94a3b8;line-height:1.5;margin:0;">
        This is an automated confirmation from LexDraft Legal Workflow.
      </p>
    </div>

    <div style="background:#f8fafc;padding:16px 32px;border-top:1px solid #e2e8f0;text-align:center;">
      <p style="margin:0;font-size:12px;color:#94a3b8;">LexDraft Legal Workflow · Confidential</p>
    </div>
  </div>
</body>
</html>`;

  const safeTitle = params.documentTitle.replace(/[^a-zA-Z0-9\-_ ]/g, '').trim().replace(/\s+/g, '_');
  await sendEmail({
    to: params.recipientEmails,
    subject,
    html,
    text,
    attachments: [{ filename: `${safeTitle}_v${params.documentVersion}_Signed.pdf`, content: params.pdfBuffer }],
    emailType: 'SIGNATURE_COMPLETED',
    documentId: params.documentId
  });
}

/**
 * Notifies internal users (lawyers) when a signer declines.
 */
export async function sendSignatureDeclinedEmail(params: {
  documentTitle: string;
  signerName: string;
  signerRole: string;
  declineReason?: string;
  documentId?: string;
  organizationId?: string;
}): Promise<void> {
  const { prisma: db } = await import('../lib/prisma');
  
  let orgId = params.organizationId;
  if (!orgId && params.documentId) {
    const doc = await db.legalDocument.findUnique({
      where: { id: params.documentId },
      select: { organizationId: true }
    });
    orgId = doc?.organizationId;
  }

  // Find only BOSS users in the document's organization
  const bossUsers = await db.user.findMany({
    where: {
      role: 'BOSS',
      ...(orgId ? { organizationId: orgId } : {})
    },
    select: { email: true }
  });
  if (bossUsers.length === 0) return;

  const subject = `⚠️ Signing Declined: ${params.documentTitle}`;
  const text = `${params.signerName} (${params.signerRole}) has declined to sign "${params.documentTitle}".\n\nReason: ${params.declineReason || 'Not specified'}\n\nThe signing process has been cancelled. Please review and restart if needed.`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;">
  <div style="max-width:600px;margin:32px auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.08);">
    <div style="background:linear-gradient(135deg,#dc2626,#b91c1c);padding:32px;text-align:center;">
      <div style="font-size:40px;margin-bottom:8px;">⚠️</div>
      <div style="font-size:22px;font-weight:700;color:#ffffff;">Signing Declined</div>
      <div style="font-size:13px;color:#fca5a5;margin-top:4px;">Action required</div>
    </div>

    <div style="padding:32px;">
      <p style="font-size:15px;color:#1e293b;font-weight:600;margin:0 0 16px 0;">
        A signer has declined to sign "${params.documentTitle}".
      </p>

      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:20px;margin-bottom:24px;">
        <p style="margin:0 0 8px 0;font-size:13px;color:#64748b;"><strong>Signer:</strong> ${params.signerName}</p>
        <p style="margin:0 0 8px 0;font-size:13px;color:#64748b;"><strong>Role:</strong> ${params.signerRole}</p>
        <p style="margin:0;font-size:13px;color:#64748b;"><strong>Reason:</strong> ${params.declineReason || 'No reason provided.'}</p>
      </div>

      <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:14px;margin-bottom:24px;">
        <p style="margin:0;font-size:13px;color:#991b1b;">
          The signing process has been <strong>automatically cancelled</strong>.
          Please review the document and restart the signing process if needed.
        </p>
      </div>
    </div>

    <div style="background:#f8fafc;padding:16px 32px;border-top:1px solid #e2e8f0;text-align:center;">
      <p style="margin:0;font-size:12px;color:#94a3b8;">LexDraft Internal Notification · Confidential</p>
    </div>
  </div>
</body>
</html>`;

  await sendEmail({
    to: bossUsers.map((u) => u.email),
    subject,
    html,
    text,
    emailType: 'SIGNATURE_DECLINED',
    documentId: params.documentId
  });
}

// ─── Workspace Invitation Email ───────────────────────────────────────────────

export async function sendInvitationEmail(
  recipientEmail: string,
  recipientName: string,
  inviteLink: string,
  expiryHours: number
) {
  const subject = 'You have been invited to join a LexDraft workspace';

  const text = `Hello ${recipientName},

You have been invited to join a LexDraft workspace as a lawyer.

Click the link below to set up your account and get started:
${inviteLink}

This invitation link will expire in ${expiryHours} hours.

If you did not expect this invitation, you can safely ignore this email.

Regards,
LexDraft Legal Workflow System`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
  <div style="max-width:600px;margin:32px auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.08);">
    <div style="background:linear-gradient(135deg,#1e293b 0%,#0f172a 100%);padding:32px;text-align:center;">
      <div style="font-size:28px;font-weight:700;color:#ffffff;letter-spacing:1px;">LexDraft</div>
      <div style="font-size:13px;color:#94a3b8;margin-top:4px;">Workspace Invitation</div>
    </div>
    <div style="padding:32px;">
      <p style="font-size:16px;color:#1e293b;font-weight:600;margin:0 0 8px 0;">Hello ${recipientName},</p>
      <p style="font-size:14px;color:#475569;line-height:1.6;margin:0 0 24px 0;">
        You have been invited to join a <strong>LexDraft</strong> workspace. Click the button below to set up your account and start collaborating.
      </p>
      <div style="text-align:center;margin:28px 0;">
        <a href="${inviteLink}" style="display:inline-block;padding:14px 32px;background:#1e293b;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;border-radius:8px;letter-spacing:0.3px;">
          Accept Invitation &amp; Set Password
        </a>
      </div>
      <p style="font-size:13px;color:#94a3b8;text-align:center;margin:16px 0 0 0;">
        This link expires in <strong>${expiryHours} hours</strong>. If you did not expect this, safely ignore this email.
      </p>
      <div style="margin-top:24px;padding-top:20px;border-top:1px solid #e2e8f0;">
        <p style="font-size:12px;color:#94a3b8;margin:0;">Or copy this link into your browser:</p>
        <p style="font-size:11px;color:#64748b;word-break:break-all;margin:4px 0 0 0;">${inviteLink}</p>
      </div>
    </div>
    <div style="padding:20px 32px;background:#f8fafc;border-top:1px solid #e2e8f0;text-align:center;">
      <p style="font-size:12px;color:#94a3b8;margin:0;">LexDraft Legal Workflow System</p>
    </div>
  </div>
</body>
</html>`;

  return sendEmail({
    to: recipientEmail,
    subject,
    text,
    html,
    emailType: 'WORKSPACE_INVITATION',
  });
}

// ─── Password Reset Email ─────────────────────────────────────────────────────

export async function sendClientWorkspaceEmail(email: string, name: string, link: string) {
  return sendEmail({ to: email, subject: 'LexDraft — Connect your accepted request', emailType: 'CLIENT_WORKSPACE_CONNECTION',
    text: `Hello ${name},\nYour request has been accepted. Sign in or register and verify the email that received this message, then use this link to connect this case to your Client workspace:\n${link}\nThe link expires in 7 days.`,
    html: `<main style="font-family:Arial,sans-serif;line-height:1.6"><h1>Your Client workspace</h1><p>Hello ${escapeEmailHtml(name)},</p><p>Sign in or create a Client account using the verified email that received this message, then connect your accepted request.</p><p><a href="${escapeEmailHtml(link)}">Connect your case</a></p><p>This link expires in 7 days.</p></main>` });
}

export async function sendClientVerificationEmail(
  recipientEmail: string,
  recipientName: string,
  verificationLink: string,
  expiryMinutes: number
) {
  const safeName = recipientName.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]!));
  const safeLink = verificationLink.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]!));
  const subject = 'LexDraft - Verify your email';
  const text = `Hello ${recipientName},\n\nVerify your email to activate your LexDraft Client account:\n${verificationLink}\n\nThis link expires in ${expiryMinutes} minutes. If you did not create this account, ignore this email.`;
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><body style="font-family:Arial,sans-serif;color:#172b3a"><main style="max-width:560px;margin:32px auto;padding:28px;border:1px solid #dce3e8;border-radius:12px"><h1>Verify your email</h1><p>Hello ${safeName},</p><p>Verify your email to activate your LexDraft Client account.</p><p><a href="${safeLink}" style="display:inline-block;padding:12px 20px;background:#172b3a;color:white;border-radius:6px">Verify email</a></p><p>This link expires in ${expiryMinutes} minutes. If you did not create this account, ignore this email.</p></main></body></html>`;
  return sendEmail({ to: recipientEmail, subject, text, html, emailType: 'CLIENT_EMAIL_VERIFICATION' });
}

export async function sendPasswordResetEmail(
  recipientEmail: string,
  recipientName: string,
  resetLink: string,
  expiryMinutes: number
) {
  const subject = 'LexDraft — Reset Your Password';

  const text = `Hello ${recipientName},

We received a request to reset your LexDraft password.

Click the link below to choose a new password:
${resetLink}

This link expires in ${expiryMinutes} minutes.

If you did not request a password reset, you can safely ignore this email — your password will not change.

Regards,
LexDraft Legal Workflow System`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
  <div style="max-width:600px;margin:32px auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.08);">
    <div style="background:linear-gradient(135deg,#1e293b 0%,#0f172a 100%);padding:32px;text-align:center;">
      <div style="font-size:28px;font-weight:700;color:#ffffff;letter-spacing:1px;">LexDraft</div>
      <div style="font-size:13px;color:#94a3b8;margin-top:4px;">Password Reset</div>
    </div>
    <div style="padding:32px;">
      <p style="font-size:16px;color:#1e293b;font-weight:600;margin:0 0 8px 0;">Hello ${recipientName},</p>
      <p style="font-size:14px;color:#475569;line-height:1.6;margin:0 0 24px 0;">
        We received a request to reset your <strong>LexDraft</strong> password. Click the button below to choose a new password.
      </p>
      <div style="text-align:center;margin:28px 0;">
        <a href="${resetLink}" style="display:inline-block;padding:14px 32px;background:#1e293b;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;border-radius:8px;letter-spacing:0.3px;">
          Reset My Password
        </a>
      </div>
      <p style="font-size:13px;color:#94a3b8;text-align:center;margin:16px 0 0 0;">
        This link expires in <strong>${expiryMinutes} minutes</strong>. If you did not request this, safely ignore this email.
      </p>
      <div style="margin-top:24px;padding-top:20px;border-top:1px solid #e2e8f0;">
        <p style="font-size:12px;color:#94a3b8;margin:0;">Or copy this link into your browser:</p>
        <p style="font-size:11px;color:#64748b;word-break:break-all;margin:4px 0 0 0;">${resetLink}</p>
      </div>
    </div>
    <div style="padding:20px 32px;background:#f8fafc;border-top:1px solid #e2e8f0;text-align:center;">
      <p style="font-size:12px;color:#94a3b8;margin:0;">LexDraft Legal Workflow System</p>
    </div>
  </div>
</body>
</html>`;

  return sendEmail({
    to: recipientEmail,
    subject,
    text,
    html,
    emailType: 'PASSWORD_RESET',
  });
}
