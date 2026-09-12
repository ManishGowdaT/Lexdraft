import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import {
  sendAgreementToClient,
  getApprovalReviewDetails,
  processClientAction,
  verifyReviewSecurityCode,
  isReviewVerificationValid,
  getVerifiedReviewPdf
} from '../services/client-approval.service';

const REVIEW_VERIFICATION_COOKIE = 'lexdraft_review_verified';

function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie || '';
  const entry = header.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return entry ? decodeURIComponent(entry.slice(name.length + 1)) : undefined;
}

function securityCodePage(token: string): string {
  return `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1.0"/><title>LexDraft — Security Verification</title>
<style>
body{margin:0;padding:40px 16px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:#f8fafc;color:#1e293b;display:flex;justify-content:center;align-items:center;min-height:80vh}.card{background:#fff;border:1px solid #e2e8f0;border-radius:8px;max-width:420px;width:100%;padding:32px;box-shadow:0 4px 6px -1px rgba(0,0,0,.05)}.header{font-size:14px;font-weight:700;color:#0f172a;border-bottom:2px solid #0f172a;padding-bottom:8px;margin-bottom:20px}.title{font-size:18px;font-weight:600;margin-bottom:10px}.instruction{font-size:14px;line-height:1.5;color:#475569;margin-bottom:20px}.code{width:100%;box-sizing:border-box;padding:12px;border:1px solid #cbd5e1;border-radius:6px;font-size:16px;letter-spacing:.08em;margin-bottom:16px}.btn{display:block;width:100%;padding:13px;border:0;border-radius:6px;background:#2563eb;color:#fff;font-size:14px;font-weight:600;cursor:pointer}.footer{font-size:12px;color:#94a3b8;border-top:1px solid #f1f5f9;padding-top:12px;margin-top:24px;text-align:center}
</style></head><body><div class="card"><div class="header">LEXDRAFT LEGAL WORKFLOW</div><div class="title">Security verification required</div><div class="instruction">Enter the phone number registered for this client to access the document review.</div><form method="POST" action="/api/client-actions/verify"><input type="hidden" name="token" value="${token}"/><input class="code" name="securityCode" type="tel" inputmode="tel" autocomplete="off" required aria-label="Security code"/><button class="btn" type="submit">View Document</button></form><div class="footer">Your security code is verified privately and is never displayed.</div></div></body></html>`;
}

function verificationErrorPage(message: string, token?: string): string {
  const retry = token
    ? `<form method="GET" action="/api/client-actions/review/${encodeURIComponent(token)}"><button type="submit" style="padding:12px 24px;border:0;border-radius:6px;background:#2563eb;color:#fff;font-weight:600;cursor:pointer">Retry Password</button></form>`
    : '';
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1.0"/><title>LexDraft — Verification Failed</title></head><body style="font-family:sans-serif;background:#f8fafc;color:#334155;padding:40px;text-align:center"><div style="max-width:420px;margin:auto;background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:32px"><h2>Incorrect password</h2><p>${message}</p>${retry}</div></body></html>`;
}

/**
 * Renders a minimal, clean, scanner-safe confirmation page.
 * Neutralizes automated email scanners (Safe Links, anti-phishing bots)
 * by requiring a human click on "Confirm Decision" to execute the state change.
 */
export async function getReviewPage(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.params.token;
    const scriptNonce = crypto.randomBytes(18).toString('base64');
    res.setHeader(
      'Content-Security-Policy',
      `default-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'; frame-src 'self'; img-src 'self' data:; object-src 'none'; script-src 'self' 'nonce-${scriptNonce}'; style-src 'self' 'unsafe-inline'`
    );
    const details = await getApprovalReviewDetails(token);

    if (!details.valid) {
      return res.status(200).send(`
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>LexDraft — Agreement Review</title>
  <style>
    body { margin: 0; padding: 40px 16px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f8fafc; color: #1e293b; display: flex; justify-content: center; align-items: center; min-height: 80vh; }
    .card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; max-width: 480px; width: 100%; padding: 32px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); }
    .header { font-size: 14px; font-weight: 700; color: #0f172a; border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 20px; }
    .msg { font-size: 15px; line-height: 1.6; color: #334155; margin-bottom: 24px; }
    .footer { font-size: 12px; color: #94a3b8; border-top: 1px solid #f1f5f9; padding-top: 12px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">LEXDRAFT LEGAL WORKFLOW</div>
    <div class="msg">${details.message}</div>
    <div class="footer">LexDraft Document Delivery System</div>
  </div>
</body>
</html>
      `);
    }

    if (!isReviewVerificationValid(token, readCookie(req, REVIEW_VERIFICATION_COOKIE))) {
      return res.status(200).send(securityCodePage(token));
    }

    return res.status(200).send(`
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>LexDraft — Agreement Review</title>
  <style>
    body { margin: 0; padding: 40px 16px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f8fafc; color: #1e293b; display: flex; justify-content: center; align-items: center; min-height: 80vh; }
    .card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; max-width: 500px; width: 100%; padding: 32px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); }
    .header { font-size: 14px; font-weight: 700; color: #0f172a; border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 20px; }
    .title { font-size: 18px; font-weight: 600; color: #0f172a; margin-bottom: 12px; }
    .meta { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 14px; margin-bottom: 20px; font-size: 13px; }
    .meta-row { display: flex; justify-content: space-between; margin-bottom: 6px; }
    .meta-row:last-child { margin-bottom: 0; }
    .label { color: #64748b; }
    .val { font-weight: 600; color: #0f172a; }
    .instruction { font-size: 14px; color: #334155; margin-bottom: 24px; line-height: 1.5; }
    .btn { display: block; width: 100%; padding: 14px; border: none; border-radius: 6px; font-size: 14px; font-weight: 600; color: #ffffff; cursor: pointer; text-align: center; box-sizing: border-box; }
    .btn-approve { background: #059669; }
    .btn-approve:hover { background: #047857; }
    .btn-reject { background: #dc2626; }
    .btn-reject:hover { background: #b91c1c; }
    .reject-panel summary { list-style: none; }
    .reject-panel summary::-webkit-details-marker { display: none; }
    .reject-panel[open] summary { display: none; }
    .reason-box { width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 13px; margin-bottom: 16px; box-sizing: border-box; font-family: inherit; resize: vertical; }
    .footer { font-size: 12px; color: #94a3b8; border-top: 1px solid #f1f5f9; padding-top: 16px; margin-top: 24px; text-align: center; }
    .document-viewer { border: 1px solid #e2e8f0; border-radius: 6px; overflow: hidden; margin-bottom: 20px; background: #f8fafc; min-height: 560px; position: relative; }
    .document-loader { align-items: center; color: #475569; display: flex; flex-direction: column; font-size: 13px; gap: 10px; justify-content: center; min-height: 560px; padding: 24px; text-align: center; box-sizing: border-box; }
    .document-loader.hidden { display: none; }
    .spinner { width: 26px; height: 26px; border: 3px solid #dbeafe; border-top-color: #2563eb; border-radius: 50%; animation: spin .8s linear infinite; }
    .document-fallback { display: none; padding: 0 16px 16px; text-align: center; font-size: 13px; color: #475569; }
    .document-fallback.visible { display: block; }
    .document-link { display: inline-block; margin-top: 10px; padding: 12px 18px; border-radius: 6px; background: #2563eb; color: #fff; font-weight: 600; text-decoration: none; }
    .mobile-document { display: none; min-height: 260px; align-items: center; justify-content: center; padding: 24px; text-align: center; box-sizing: border-box; color: #475569; font-size: 14px; line-height: 1.5; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (max-width: 767px) { body { padding: 20px 12px; align-items: flex-start; } .card { padding: 20px; } .document-viewer { min-height: 260px; } .mobile-document { display: flex; } .document-loader, .desktop-document { display: none; } }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">LEXDRAFT LEGAL WORKFLOW</div>
    <div class="title">Review Agreement</div>
    
    <div class="meta">
      <div class="meta-row"><span class="label">Client:</span><span class="val">${details.clientName}</span></div>
      <div class="meta-row"><span class="label">Matter:</span><span class="val">${details.matterTitle}</span></div>
      <div class="meta-row"><span class="label">Assigned Lawyer:</span><span class="val">${details.lawyerName}</span></div>
      <div class="meta-row"><span class="label">Agreement Version:</span><span class="val">v${details.versionNumber}</span></div>
    </div>

    <div class="document-viewer" id="agreement-viewer" data-pdf-url="/api/client-actions/review/${encodeURIComponent(token)}/pdf">
      <div class="document-loader" id="document-loader" role="status" aria-live="polite"><span class="spinner" aria-hidden="true"></span><span>Loading your secure agreement…</span></div>
      <div class="desktop-document" id="desktop-document"></div>
      <div class="mobile-document"><div><strong>Your agreement is ready to view.</strong><br/>For the most reliable mobile experience, it will open in your browser's document viewer.<br/><a class="document-link" href="/api/client-actions/review/${encodeURIComponent(token)}/pdf" target="_blank" rel="noopener">Open Agreement</a></div></div>
      <div class="document-fallback" id="document-fallback">The embedded viewer is taking longer than expected.<br/><a class="document-link" href="/api/client-actions/review/${encodeURIComponent(token)}/pdf" target="_blank" rel="noopener">Open Agreement</a></div>
    </div>

      <form method="POST" action="/api/client-actions/submit">
        <input type="hidden" name="token" value="${token}"/>
      <p class="instruction">After reviewing the agreement, choose Approve or Reject. A rejection reason is required.</p>
      <button type="submit" name="action" value="approve" class="btn btn-approve">Approve Agreement</button>
      <div style="height:12px"></div>
      </form>
      <details class="reject-panel" style="margin-top:12px">
        <summary class="btn btn-reject">Reject Agreement</summary>
        <form method="POST" action="/api/client-actions/submit" style="margin-top:12px">
          <input type="hidden" name="token" value="${token}"/>
          <input type="hidden" name="action" value="reject"/>
          <label for="rejection-reason" class="instruction" style="display:block;margin-bottom:8px">Reason for rejection <strong>*</strong></label>
          <textarea id="rejection-reason" name="rejectionReason" class="reason-box" rows="3" placeholder="Enter reason for rejection..." required></textarea>
          <button type="submit" class="btn btn-reject">Reject Document</button>
        </form>
      </details>

    <div class="footer">Zero-Login Secure Agreement Action • Single-Use Link</div>
  </div>
  <script nonce="${scriptNonce}">
    (function () {
      var viewer = document.getElementById('agreement-viewer');
      var loader = document.getElementById('document-loader');
      var fallback = document.getElementById('document-fallback');
      var desktopDocument = document.getElementById('desktop-document');
      if (!viewer || !loader || !fallback || !desktopDocument || window.matchMedia('(max-width: 767px)').matches) return;

      var iframe = document.createElement('iframe');
      iframe.title = 'Agreement PDF';
      iframe.style.cssText = 'display:block;width:100%;height:560px;border:0;background:#fff;';
      iframe.addEventListener('load', function () { loader.classList.add('hidden'); fallback.classList.add('visible'); });
      iframe.addEventListener('error', function () { fallback.classList.add('visible'); });
      desktopDocument.appendChild(iframe);
      iframe.src = viewer.getAttribute('data-pdf-url');
      window.setTimeout(function () { if (!loader.classList.contains('hidden')) fallback.classList.add('visible'); }, 12000);
    }());
  </script>
</body>
</html>
    `);
  } catch (err) {
    next(err);
  }
}

/** Streams the review PDF only after the token's security cookie is verified. */
export async function getReviewPdf(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.params.token;
    if (!isReviewVerificationValid(token, readCookie(req, REVIEW_VERIFICATION_COOKIE))) {
      return res.status(401).send('Security verification required.');
    }
    const pdf = await getVerifiedReviewPdf(token);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store, private');
    return res.status(200).send(pdf);
  } catch (err) {
    next(err);
  }
}

/** Verifies the client's registered phone without exposing it to the browser. */
export async function postReviewSecurityVerification(req: Request, res: Response, next: NextFunction) {
  try {
    const token = typeof req.body.token === 'string' ? req.body.token : '';
    const securityCode = typeof req.body.securityCode === 'string' ? req.body.securityCode : '';
    if (!token || !securityCode) return res.status(400).send(verificationErrorPage('Enter the registered client phone number.'));
    const result = await verifyReviewSecurityCode(token, securityCode);
    if (!result.valid || !result.verification) return res.status(401).send(verificationErrorPage('The security code is incorrect or the review link is no longer valid.', token));
    res.setHeader('Set-Cookie', `${REVIEW_VERIFICATION_COOKIE}=${encodeURIComponent(result.verification)}; Max-Age=900; HttpOnly; SameSite=Lax${process.env.NODE_ENV === 'production' ? '; Secure' : ''}; Path=/api/client-actions`);
    return res.redirect(303, `/api/client-actions/review/${encodeURIComponent(token)}`);
  } catch (err) {
    next(err);
  }
}

/**
 * Executes the client approval or rejection action.
 * Returns a minimal text confirmation response.
 */
export async function postClientAction(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.body.token || req.query.token;
    const action = req.body.action || req.query.action;
    const rejectionReason = req.body.rejectionReason;

    if (!token || !action || !['approve', 'reject'].includes(action)) {
      return res.status(400).send(`
<!DOCTYPE html>
<html>
<body style="font-family:sans-serif; padding:40px; text-align:center; color:#334155;">
  <p>Invalid request parameters.</p>
</body>
</html>`);
    }

    if (!isReviewVerificationValid(String(token), readCookie(req, REVIEW_VERIFICATION_COOKIE))) {
      return res.status(401).send(verificationErrorPage('Security verification is required before submitting this decision.'));
    }

    const result = await processClientAction({
      rawToken: token,
      action: action as 'approve' | 'reject',
      rejectionReason
    });

    if (req.accepts('json') && !req.headers['content-type']?.includes('application/x-www-form-urlencoded')) {
      return res.status(result.success ? 200 : 400).json(result);
    }

    return res.status(result.success ? 200 : 400).send(`
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>LexDraft — Decision Recorded</title>
  <style>
    body { margin: 0; padding: 40px 16px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f8fafc; color: #1e293b; display: flex; justify-content: center; align-items: center; min-height: 80vh; }
    .card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; max-width: 480px; width: 100%; padding: 32px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); text-align: center; }
    .icon { font-size: 36px; margin-bottom: 12px; }
    .header { font-size: 13px; font-weight: 700; color: #64748b; letter-spacing: 0.5px; margin-bottom: 16px; }
    .msg { font-size: 16px; font-weight: 600; color: #0f172a; margin-bottom: 12px; }
    .sub { font-size: 13px; color: #64748b; line-height: 1.5; margin-bottom: 24px; }
    .footer { font-size: 12px; color: #94a3b8; border-top: 1px solid #f1f5f9; padding-top: 12px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">${result.success ? '✓' : 'ℹ'}</div>
    <div class="header">LEXDRAFT LEGAL WORKFLOW</div>
    <div class="msg">${result.message}</div>
    <div class="sub">${result.success ? 'Your assigned lawyer has been notified and will proceed with next steps.' : ''}</div>
    <div class="footer">You may now close this window.</div>
  </div>
</body>
</html>
    `);
  } catch (err) {
    next(err);
  }
}

/**
 * Protected internal endpoint for Lawyers / Partners to trigger sending the agreement to client.
 */
export async function postSendToClient(req: Request, res: Response, next: NextFunction) {
  try {
    const { taskId } = req.params;
    const { documentId } = req.body;
    const user = req.user!;

    const result = await sendAgreementToClient({
      taskId,
      documentId,
      requestingUserId: user.userId,
      requestingUserRole: user.role,
      organizationId: user.organizationId
    });

    return res.status(200).json({
      success: true,
      message: 'Agreement dispatched to client for review.',
      data: result
    });
  } catch (err) {
    next(err);
  }
}
