import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import {
  sendAgreementToClient,
  getApprovalReviewDetails,
  processClientAction,
  verifyReviewSecurityCode,
  isReviewVerificationValid,
  getVerifiedReviewPdf,
  createClientDeliveryQuote,
  getClientDeliveryNotifications,
  getClientDeliveryStatus
} from '../services/client-approval.service';
import { createRazorpayTestOrder, verifyRazorpayTestPayment } from '../services/delivery-payment.service';
import { env } from '../config/env';
import { DOCX_MIME } from '../services/wordExport.service';

const REVIEW_VERIFICATION_COOKIE = 'lexdraft_review_verified';

function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie || '';
  const entry = header.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return entry ? decodeURIComponent(entry.slice(name.length + 1)) : undefined;
}

function escapeClientHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] || character);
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
      `default-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'; frame-src 'self' https://checkout.razorpay.com https://api.razorpay.com https://*.razorpay.com; connect-src 'self' https://checkout.razorpay.com https://api.razorpay.com https://*.razorpay.com; img-src 'self' data: https://*.razorpay.com; object-src 'none'; script-src 'self' 'nonce-${scriptNonce}' https://checkout.razorpay.com; style-src 'self' 'unsafe-inline'`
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

    const deliveryNotifications = await getClientDeliveryNotifications(token);
    const deliveryStatus = await getClientDeliveryStatus(token);
    const delivery = deliveryStatus.delivery;
    const pickup = deliveryStatus.pickupLocation;
    const pickupAvailable = pickup.available;
    const selectedOption = delivery?.option || 'STANDARD';
    const fulfillmentAddress = delivery?.option === 'SELF_PICKUP'
      ? delivery.pickupAddress || ''
      : delivery?.address && typeof delivery.address === 'object' ? String((delivery.address as { formatted?: string }).formatted || '') : '';
    const pickupOptionMarkup = `<div class="delivery-option"><input id="delivery-pickup" type="radio" name="deliveryOption" value="SELF_PICKUP" ${selectedOption === 'SELF_PICKUP' ? 'checked' : ''} ${pickupAvailable ? '' : 'disabled'}/><label for="delivery-pickup"><span class="delivery-name">Self-pickup</span><span class="delivery-price">No delivery charge</span><span class="delivery-eta">Collect from the firm office</span></label></div>`;
    const deliveryStatusMarkup = `<section class="status-panel" aria-labelledby="delivery-status-heading"><h2 class="delivery-heading" id="delivery-status-heading">Fulfillment status</h2><div class="status-grid"><div><span class="label">Request</span><strong id="client-delivery-status">${escapeClientHtml(delivery ? delivery.status.replace(/_/g, ' ') : 'Not requested')}</strong></div><div><span class="label">Payment</span><strong id="client-payment-status">${escapeClientHtml(deliveryStatus.payment?.status === 'NOT_REQUIRED' ? 'Not required' : deliveryStatus.payment?.status || 'Not paid')}</strong></div></div>${delivery ? `<div class="delivery-summary"><div><span class="label">Option</span><strong id="client-fulfillment-option">${escapeClientHtml(delivery.option === 'SELF_PICKUP' ? 'Self-pickup' : delivery.option.replace(/_/g, ' '))}</strong></div><div><span class="label">${delivery.option === 'SELF_PICKUP' ? 'Pickup contact' : 'Recipient'}</span><strong>${escapeClientHtml(delivery.option === 'SELF_PICKUP' ? delivery.pickupContactName || '' : delivery.recipientName || 'Not provided')}${delivery.option === 'SELF_PICKUP' ? delivery.pickupContactPhone ? ` · ${escapeClientHtml(delivery.pickupContactPhone)}` : '' : delivery.recipientPhone ? ` · ${escapeClientHtml(delivery.recipientPhone)}` : ''}</strong></div><div class="delivery-summary-address"><span class="label">${delivery.option === 'SELF_PICKUP' ? 'Pickup location' : 'Delivery address'}</span><strong>${escapeClientHtml(fulfillmentAddress || 'Not provided')}</strong></div>${delivery.option === 'SELF_PICKUP' && delivery.pickupInstructions ? `<div><span class="label">Pickup instructions</span><strong>${escapeClientHtml(delivery.pickupInstructions)}</strong></div>` : ''}</div>` : ''}<p id="client-delivery-updated" class="status-updated">${delivery ? `Last updated ${new Date(delivery.updatedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}` : 'Choose an option above to see its status.'}</p><p class="mock-label">DEMO / MOCK fulfillment tracking</p></section>`;
    const notificationMarkup = deliveryNotifications.length > 0
      ? `<section class="notification-panel" aria-labelledby="notification-heading"><h2 class="delivery-heading" id="notification-heading">Delivery notifications</h2><p class="delivery-help">These updates are part of the LexDraft demo workflow.</p>${deliveryNotifications.map((notification) => `<div class="notification-item"><strong>${escapeClientHtml(notification.title)}</strong><span>${escapeClientHtml(notification.message)}</span><time>${new Date(notification.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</time></div>`).join('')}</section>`
      : '';

    return res.status(200).send(`
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>LexDraft — Agreement Review</title>
  <style>
    body { margin: 0; padding: 22px clamp(12px, 2.5vw, 40px); font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f8fafc; color: #1e293b; min-height: 100vh; box-sizing: border-box; }
    .card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; max-width: 1480px; width: 100%; margin: 0 auto; padding: 24px clamp(16px, 2vw, 30px); box-shadow: 0 4px 16px -4px rgba(15,23,42,.08); box-sizing: border-box; }
    .review-grid { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(360px, .8fr); gap: 20px; align-items: start; }
    .agreement-column { position: sticky; top: 12px; min-width: 0; }
    .action-column { max-height: calc(100vh - 225px); overflow-y: auto; padding: 0 5px 8px 0; min-width: 0; }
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
    .document-viewer { border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; background: #f8fafc; height: min(760px, calc(100vh - 260px)); min-height: 480px; position: relative; }
    .document-loader { align-items: center; color: #475569; display: flex; flex-direction: column; font-size: 13px; gap: 10px; justify-content: center; height: 100%; min-height: 480px; padding: 24px; text-align: center; box-sizing: border-box; }
    .document-loader.hidden { display: none; }
    .spinner { width: 26px; height: 26px; border: 3px solid #dbeafe; border-top-color: #2563eb; border-radius: 50%; animation: spin .8s linear infinite; }
    .document-fallback { display: none; padding: 0 16px 16px; text-align: center; font-size: 13px; color: #475569; }
    .document-fallback.visible { display: block; }
    .document-link { display: inline-block; margin-top: 10px; padding: 12px 18px; border-radius: 6px; background: #2563eb; color: #fff; font-weight: 600; text-decoration: none; }
    .delivery-panel { border: 1px solid #e2e8f0; border-radius: 6px; padding: 16px; margin-bottom: 20px; background: #fff; }
    .notification-panel { border: 1px solid #bfdbfe; border-radius: 6px; padding: 16px; margin-bottom: 20px; background: #eff6ff; }
    .notification-item { display: grid; gap: 3px; padding: 10px 0; border-top: 1px solid #dbeafe; font-size: 13px; color: #1e3a8a; }
    .notification-item:first-of-type { border-top: 0; }
    .notification-item span { color: #334155; line-height: 1.45; }
    .notification-item time { color: #64748b; font-size: 11px; }
    .status-panel { border: 1px solid #c7d2fe; border-radius: 6px; padding: 16px; margin-bottom: 20px; background: #eef2ff; }
    .status-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 12px; }
    .status-grid > div { display: grid; gap: 4px; }
    .status-grid strong { color: #1e1b4b; font-size: 14px; }
    .delivery-summary { display: grid; gap: 9px; margin-top: 14px; padding-top: 12px; border-top: 1px solid #c7d2fe; }
    .delivery-summary > div { display: grid; gap: 3px; }
    .delivery-summary strong { color: #1e1b4b; font-size: 13px; font-weight: 600; }
    .delivery-summary-address strong { white-space: pre-wrap; line-height: 1.45; }
    .status-updated { color: #64748b; font-size: 11px; margin: 12px 0 0; }
    .mock-label { color: #4338ca; font-size: 11px; font-weight: 700; margin: 10px 0 0; }
    .delivery-heading { font-size: 15px; font-weight: 700; color: #0f172a; margin: 0 0 4px; }
    .delivery-help { font-size: 13px; color: #64748b; margin: 0 0 14px; line-height: 1.5; }
    .delivery-options { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-bottom: 16px; }
    .delivery-option { position: relative; }
    .delivery-option input { position: absolute; opacity: 0; pointer-events: none; }
    .delivery-option label { display: block; height: 100%; box-sizing: border-box; padding: 11px; border: 1px solid #cbd5e1; border-radius: 6px; cursor: pointer; }
    .delivery-option input:checked + label { border-color: #2563eb; box-shadow: 0 0 0 2px #dbeafe; background: #eff6ff; }
    .delivery-option input:focus-visible + label { outline: 3px solid #93c5fd; outline-offset: 2px; }
    .delivery-option input:disabled + label { background: #f8fafc; color: #94a3b8; cursor: not-allowed; }
    .delivery-name { display: block; font-size: 12px; font-weight: 700; color: #0f172a; }
    .delivery-option input:disabled + label .delivery-name { color: #64748b; }
    .delivery-price { display: block; margin-top: 5px; font-size: 13px; font-weight: 700; color: #334155; }
    .delivery-eta { display: block; margin-top: 3px; font-size: 11px; color: #64748b; line-height: 1.35; }
    .delivery-cutoff { display: block; margin-top: 4px; font-size: 10px; color: #b45309; line-height: 1.35; }
    .pickup-location-card, .pickup-unavailable { border: 1px solid #bfdbfe; border-radius: 6px; padding: 12px; margin: 0 0 14px; background: #eff6ff; color: #1e3a8a; font-size: 12px; line-height: 1.45; }
    .pickup-location-card p { margin: 6px 0 0; white-space: pre-wrap; }
    .pickup-unavailable { border-color: #fde68a; background: #fffbeb; color: #92400e; }
    .delivery-fields { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .delivery-field { display: flex; flex-direction: column; gap: 5px; }
    .delivery-field.full { grid-column: 1 / -1; }
    .delivery-field label { font-size: 12px; font-weight: 600; color: #334155; }
    .delivery-field input, .delivery-field textarea { width: 100%; box-sizing: border-box; padding: 9px 10px; border: 1px solid #cbd5e1; border-radius: 5px; font: inherit; font-size: 13px; color: #0f172a; }
    .delivery-field textarea { min-height: 72px; resize: vertical; }
    .delivery-error { display: none; color: #b91c1c; background: #fef2f2; border: 1px solid #fecaca; border-radius: 5px; padding: 9px 10px; margin-top: 12px; font-size: 12px; line-height: 1.4; }
    .delivery-error.visible { display: block; }
    @media (max-width: 920px) { body { padding: 12px; } .review-grid { grid-template-columns: minmax(0, 1fr); } .agreement-column { position: static; } .action-column { max-height: none; overflow: visible; padding-right: 0; } .document-viewer { height: min(620px, 72vh); min-height: 360px; } }
    @media (max-width: 560px) { .delivery-options, .delivery-fields { grid-template-columns: 1fr; } .delivery-field.full { grid-column: auto; } .card { padding: 16px 12px; } }
    .mobile-document { display: none; min-height: 260px; align-items: center; justify-content: center; padding: 24px; text-align: center; box-sizing: border-box; color: #475569; font-size: 14px; line-height: 1.5; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (max-width: 767px) { .document-viewer { min-height: 260px; height: 320px; } .mobile-document { display: flex; } .document-loader, .desktop-document { display: none; } }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">LEXDRAFT LEGAL WORKFLOW</div>
    <div class="title">Review Agreement</div>
    
    <div class="meta">
      <div class="meta-row"><span class="label">Client:</span><span class="val">${escapeClientHtml(details.clientName)}</span></div>
      <div class="meta-row"><span class="label">Matter:</span><span class="val">${escapeClientHtml(details.matterTitle)}</span></div>
      <div class="meta-row"><span class="label">Assigned Lawyer:</span><span class="val">${escapeClientHtml(details.lawyerName)}</span></div>
      <div class="meta-row"><span class="label">Agreement Version:</span><span class="val">v${details.versionNumber}</span></div>
    </div>

    <div class="review-grid">
    <main class="agreement-column" aria-label="Agreement document">
      <div style="padding:12px"><a class="document-link" href="/api/client-actions/review/${encodeURIComponent(token)}/pdf" target="_blank" rel="noopener">PDF (.pdf)</a> · <a class="document-link" href="/api/client-actions/review/${encodeURIComponent(token)}/docx">Word (.docx)</a><p style="font-size:12px">PDF-based agreements download as Word visual copies with non-editable pages.</p></div>
    <div class="document-viewer" id="agreement-viewer" data-pdf-url="/api/client-actions/review/${encodeURIComponent(token)}/pdf">
      <div class="document-loader" id="document-loader" role="status" aria-live="polite"><span class="spinner" aria-hidden="true"></span><span>Loading your secure agreement…</span></div>
      <div class="desktop-document" id="desktop-document"></div>
      <div class="mobile-document"><div><strong>Your agreement is ready to view.</strong><br/>For the most reliable mobile experience, it will open in your browser's document viewer.<br/><a class="document-link" href="/api/client-actions/review/${encodeURIComponent(token)}/pdf" target="_blank" rel="noopener">Open Agreement</a></div></div>
      <div class="document-fallback" id="document-fallback">The embedded viewer is taking longer than expected.<br/><a class="document-link" href="/api/client-actions/review/${encodeURIComponent(token)}/pdf" target="_blank" rel="noopener">Open Agreement</a></div>
    </div>

    </main>
    <aside class="action-column" aria-label="Review and fulfillment actions">

    <section class="delivery-panel" aria-labelledby="delivery-heading" data-pickup-available="${pickupAvailable ? 'true' : 'false'}">
      <h2 class="delivery-heading" id="delivery-heading">How would you like to receive the agreement?</h2>
      <p class="delivery-help" id="delivery-help">Choose delivery and provide a shipping address, or select self-pickup. Payment details will be shown before checkout.</p>
      <div class="delivery-options" role="radiogroup" aria-label="Delivery option">
        <div class="delivery-option"><input id="delivery-standard" type="radio" name="deliveryOption" value="STANDARD" ${selectedOption === 'STANDARD' ? 'checked' : ''}/><label for="delivery-standard"><span class="delivery-name">Standard Delivery</span><span class="delivery-price">₹149</span><span class="delivery-eta">4–5 working days</span></label></div>
        <div class="delivery-option"><input id="delivery-next-day" type="radio" name="deliveryOption" value="NEXT_DAY" ${selectedOption === 'NEXT_DAY' ? 'checked' : ''}/><label for="delivery-next-day"><span class="delivery-name">Next Day Delivery</span><span class="delivery-price">₹399</span><span class="delivery-eta">Delivered next day</span></label></div>
        <div class="delivery-option"><input id="delivery-same-day" type="radio" name="deliveryOption" value="SAME_DAY" ${selectedOption === 'SAME_DAY' ? 'checked' : ''} ${new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata', hour12: false, hour: '2-digit', minute: '2-digit' }) <= '15:00' ? '' : 'disabled'}/><label for="delivery-same-day"><span class="delivery-name">Same Day Delivery</span><span class="delivery-price">₹499</span><span class="delivery-eta">Delivered today</span><span class="delivery-cutoff">Available before 3:00 PM IST</span></label></div>
        ${pickupOptionMarkup}
      </div>
      ${pickupAvailable ? `<div id="pickup-location-card" class="pickup-location-card" ${selectedOption === 'SELF_PICKUP' ? '' : 'hidden'}><strong>Firm pickup location</strong><p>${escapeClientHtml(pickup.firmName)}</p><p>${escapeClientHtml(pickup.address)}</p><p>Contact: ${escapeClientHtml(pickup.contactName)} · ${escapeClientHtml(pickup.contactPhone)}</p>${pickup.instructions ? `<p>${escapeClientHtml(pickup.instructions)}</p>` : ''}</div>` : `<p class="pickup-unavailable">Self-pickup is not available yet. The firm has not configured its pickup address and contact details.</p>`}
      <div class="delivery-fields">
        <div class="delivery-field"><label for="delivery-recipient" id="recipient-label">Recipient name *</label><input id="delivery-recipient" name="recipientName" autocomplete="name" maxlength="120" value="${escapeClientHtml(delivery?.option === 'SELF_PICKUP' ? '' : delivery?.recipientName || '')}"/></div>
        <div class="delivery-field"><label for="delivery-phone" id="phone-label">Mobile number *</label><input id="delivery-phone" name="recipientPhone" type="tel" inputmode="tel" autocomplete="tel" maxlength="15" value="${escapeClientHtml(delivery?.option === 'SELF_PICKUP' ? '' : delivery?.recipientPhone || '')}"/></div>
        <div class="delivery-field full" id="delivery-address-field"><label for="delivery-address">Complete delivery address *</label><textarea id="delivery-address" name="address" autocomplete="street-address" maxlength="1000" placeholder="House/flat, street, locality, city, state and PIN code">${escapeClientHtml(delivery?.option === 'SELF_PICKUP' ? '' : fulfillmentAddress)}</textarea></div>
        <div class="delivery-field full" id="delivery-instructions-field"><label for="delivery-instructions">Delivery instructions (optional)</label><textarea id="delivery-instructions" name="instructions" maxlength="500" placeholder="Optional instructions for delivery">${escapeClientHtml(delivery?.option === 'SELF_PICKUP' ? '' : delivery?.instructions || '')}</textarea></div>
      </div>
      <div id="delivery-error" class="delivery-error" role="alert"></div>
      <button id="get-quote" type="button" class="btn" style="margin-top:12px;background:#2563eb">View Payment Summary</button>
      <div id="quote-summary" class="meta" style="display:none;margin-top:14px;margin-bottom:0" aria-live="polite"></div>
      <button id="pay-now" type="button" class="btn" style="display:none;margin-top:12px;background:#059669">Make Payment</button>
    </section>

    ${deliveryStatusMarkup}

    ${notificationMarkup}

      <form id="client-approval-form" method="POST" action="/api/client-actions/submit">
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

    </aside>
    </div>
    <div class="footer">Zero-Login Secure Agreement Action • Single-Use Link</div>
  </div>
  <script nonce="${scriptNonce}">
    (function () {
      var form = document.getElementById('client-approval-form');
      var error = document.getElementById('delivery-error');
      var quoteButton = document.getElementById('get-quote');
      var quoteSummary = document.getElementById('quote-summary');
      var payButton = document.getElementById('pay-now');
      var deliveryStatusElement = document.getElementById('client-delivery-status');
      var paymentStatusElement = document.getElementById('client-payment-status');
      var deliveryUpdatedElement = document.getElementById('client-delivery-updated');
      var deliveryPanel = document.querySelector('.delivery-panel');
      var pickupAvailable = !!deliveryPanel && deliveryPanel.getAttribute('data-pickup-available') === 'true';
      var pickupCard = document.getElementById('pickup-location-card');
      var addressField = document.getElementById('delivery-address-field');
      var instructionsField = document.getElementById('delivery-instructions-field');
      var recipientLabel = document.getElementById('recipient-label');
      var phoneLabel = document.getElementById('phone-label');
      var helpText = document.getElementById('delivery-help');
      var currentQuoteId = '';
      var currentQuote = null;
      var clientReviewToken = ${JSON.stringify(token)};
      var razorpayKeyId = ${JSON.stringify(env.RAZORPAY_KEY_ID || '')};
      function refreshDeliveryStatus() {
        return fetch('/api/client-actions/delivery/status/' + encodeURIComponent(clientReviewToken), { credentials: 'same-origin', cache: 'no-store' })
          .then(function (response) { return response.json().then(function (body) { if (!response.ok) throw new Error(body.message || 'Unable to refresh delivery status.'); return body.data; }); })
          .then(function (data) {
            if (deliveryStatusElement) deliveryStatusElement.textContent = data.delivery ? data.delivery.status.replace(/_/g, ' ') : 'Not requested';
            if (paymentStatusElement) paymentStatusElement.textContent = data.payment ? data.payment.status === 'NOT_REQUIRED' ? 'Not required' : data.payment.status : 'Not paid';
            if (deliveryUpdatedElement) deliveryUpdatedElement.textContent = data.delivery ? 'Last updated ' + new Date(data.delivery.updatedAt).toLocaleString('en-IN') : 'Choose delivery above to see its status.';
            var optionElement = document.getElementById('client-fulfillment-option');
            if (optionElement && data.delivery) optionElement.textContent = data.delivery.option === 'SELF_PICKUP' ? 'Self-pickup' : data.delivery.option.replace(/_/g, ' ');
            return data;
          });
      }
      function readDelivery() {
        var selected = document.querySelector('input[name="deliveryOption"]:checked');
        return {
          token: clientReviewToken,
          deliveryOption: selected ? selected.value : '',
          recipientName: (document.getElementById('delivery-recipient') || {}).value || '',
          recipientPhone: (document.getElementById('delivery-phone') || {}).value || '',
          address: (document.getElementById('delivery-address') || {}).value || '',
          instructions: (document.getElementById('delivery-instructions') || {}).value || ''
        };
      }
      function validateDelivery() {
        var data = readDelivery();
        var errors = [];
        if (!data.deliveryOption) errors.push('Select a delivery option.');
        if (data.deliveryOption === 'SELF_PICKUP') {
          if (!pickupAvailable) errors.push('Self-pickup is unavailable until the firm configures its pickup location.');
        } else {
          if (!data.recipientName.trim()) errors.push('Enter the recipient name.');
          if (!/^[0-9+()\\-\\s]{7,15}$/.test(data.recipientPhone.trim())) errors.push('Enter a valid mobile number.');
          if (data.address.trim().length < 10) errors.push('Enter the complete delivery address.');
        }
        return { data: data, errors: errors };
      }
      function resetQuote() {
        currentQuoteId = '';
        currentQuote = null;
        if (quoteSummary) { quoteSummary.innerHTML = ''; quoteSummary.style.display = 'none'; }
        if (payButton) payButton.style.display = 'none';
      }
      function syncDeliveryMode() {
        var data = readDelivery();
        var pickupMode = data.deliveryOption === 'SELF_PICKUP';
        if (pickupCard) pickupCard.hidden = !pickupMode;
        if (addressField) addressField.hidden = pickupMode;
        if (instructionsField) instructionsField.hidden = pickupMode;
        if (recipientLabel) recipientLabel.textContent = pickupMode ? 'Recipient name (optional)' : 'Recipient name *';
        if (phoneLabel) phoneLabel.textContent = pickupMode ? 'Mobile number (optional)' : 'Mobile number *';
        if (helpText) helpText.textContent = pickupMode ? 'Collect the completed agreement from the firm pickup location shown below. There is no delivery fee.' : 'Choose a delivery speed and provide a shipping address. Payment details will be shown before checkout.';
        if (quoteButton) quoteButton.textContent = pickupMode ? 'Confirm self-pickup' : 'View Payment Summary';
      }
      if (!form || !error) return;
      document.querySelectorAll('input[name="deliveryOption"]').forEach(function (input) {
        input.addEventListener('change', function () { resetQuote(); error.classList.remove('visible'); syncDeliveryMode(); });
      });
      ['delivery-recipient', 'delivery-phone', 'delivery-address', 'delivery-instructions'].forEach(function (id) {
        var field = document.getElementById(id);
        if (field) field.addEventListener('input', resetQuote);
      });
      syncDeliveryMode();
      if (quoteButton && quoteSummary) quoteButton.addEventListener('click', function () {
        var result = validateDelivery();
        if (result.errors.length) { error.textContent = result.errors.join(' '); error.classList.add('visible'); return; }
        quoteButton.disabled = true;
        quoteButton.textContent = result.data.deliveryOption === 'SELF_PICKUP' ? 'Confirming…' : 'Calculating…';
        fetch('/api/client-actions/delivery/quote', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(result.data) })
          .then(function (response) { return response.json().then(function (body) { if (!response.ok) throw new Error(body.message || 'Unable to calculate the payment summary.'); return body; }); })
          .then(function (body) {
            var quote = body.data.quote;
            currentQuoteId = quote.quoteId;
            currentQuote = quote;
            var itemText = (quote.lineItems || []).map(function (item) { return '<div class="meta-row"><span class="label">' + item.label + '</span><span class="val">₹' + (item.amountPaise / 100).toFixed(2) + '</span></div>'; }).join('');
            var pickupMode = result.data.deliveryOption === 'SELF_PICKUP';
            quoteSummary.innerHTML = '<div class="delivery-heading">' + (pickupMode ? 'Self-pickup confirmed' : 'Payment Summary') + '</div>' + itemText + (pickupMode ? '<p class="delivery-help" style="margin:8px 0 0">No payment is required. Please use the pickup contact and location shown above.</p>' : '<div class="meta-row" style="border-top:1px solid #e2e8f0;padding-top:8px;margin-top:8px"><span class="label"><strong>Total</strong></span><span class="val">₹' + (quote.totalPaise / 100).toFixed(2) + '</span></div>');
            quoteSummary.style.display = 'block'; error.classList.remove('visible');
            if (payButton) payButton.style.display = pickupMode ? 'none' : 'block';
            if (pickupMode) return refreshDeliveryStatus();
          })
          .catch(function (cause) { error.textContent = cause.message; error.classList.add('visible'); })
          .finally(function () { quoteButton.disabled = false; syncDeliveryMode(); });
      });
      function loadRazorpay() {
        return new Promise(function (resolve, reject) {
          if (window.Razorpay) return resolve();
          var script = document.createElement('script');
          script.src = 'https://checkout.razorpay.com/v1/checkout.js';
          script.onload = function () { resolve(); };
          script.onerror = function () { reject(new Error('Razorpay Checkout could not be loaded.')); };
          document.head.appendChild(script);
        });
      }
      if (payButton) payButton.addEventListener('click', function () {
        if (!currentQuoteId || !currentQuote) { error.textContent = 'View the payment summary first.'; error.classList.add('visible'); return; }
        payButton.disabled = true; payButton.textContent = 'Opening secure checkout…';
        fetch('/api/client-actions/delivery/payment/order', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: clientReviewToken, quoteId: currentQuoteId }) })
          .then(function (response) { return response.json().then(function (body) { if (!response.ok) throw new Error(body.message || 'Unable to start payment.'); return body; }); })
          .then(function (body) { return loadRazorpay().then(function () { return body.data.order; }); })
          .then(function (order) {
            var checkout = new window.Razorpay({ key: razorpayKeyId, amount: order.amountPaise, currency: order.currency, name: 'LexDraft', description: 'Delivery payment', order_id: order.razorpayOrderId, handler: function (response) {
              fetch('/api/client-actions/delivery/payment/verify', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: clientReviewToken, paymentOrderId: order.paymentOrderId, razorpayPaymentId: response.razorpay_payment_id, razorpaySignature: response.razorpay_signature }) })
                .then(function (verificationResponse) { return verificationResponse.json().then(function (body) { if (!verificationResponse.ok) throw new Error(body.message || 'Payment verification failed.'); return body; }); })
                .then(function () { payButton.textContent = 'Payment Successful'; payButton.style.background = '#047857'; error.classList.remove('visible'); return refreshDeliveryStatus(); })
                .catch(function (cause) { error.textContent = cause.message; error.classList.add('visible'); payButton.disabled = false; payButton.textContent = 'Retry Payment'; });
            }, modal: { ondismiss: function () { payButton.disabled = false; payButton.textContent = 'Make Payment'; } }, theme: { color: '#2563eb' } });
            checkout.on('payment.failed', function () { error.textContent = 'Payment failed or was cancelled. You can retry.'; error.classList.add('visible'); payButton.disabled = false; payButton.textContent = 'Retry Payment'; });
            checkout.open();
          })
          .catch(function (cause) { error.textContent = cause.message; error.classList.add('visible'); payButton.disabled = false; payButton.textContent = 'Make Payment'; });
      });
      refreshDeliveryStatus().catch(function () {});
      window.setInterval(function () { refreshDeliveryStatus().catch(function () {}); }, 15000);
      form.addEventListener('submit', function (event) {
        var result = validateDelivery();
        if (result.errors.length || result.data.deliveryOption === 'SELF_PICKUP' && !currentQuoteId) {
          event.preventDefault();
          error.textContent = result.errors.join(' ') || 'Confirm self-pickup before submitting your decision.';
          error.classList.add('visible');
          var recipient = document.getElementById('delivery-recipient');
          var address = document.getElementById('delivery-address');
          if (result.data.deliveryOption !== 'SELF_PICKUP') (recipient && !recipient.value.trim() ? recipient : address).focus();
        }
      });
    }());

    (function () {
      var viewer = document.getElementById('agreement-viewer');
      var loader = document.getElementById('document-loader');
      var fallback = document.getElementById('document-fallback');
      var desktopDocument = document.getElementById('desktop-document');
      if (!viewer || !loader || !fallback || !desktopDocument || window.matchMedia('(max-width: 767px)').matches) return;

      var iframe = document.createElement('iframe');
      iframe.title = 'Agreement PDF';
      iframe.style.cssText = 'display:block;width:100%;height:100%;min-height:480px;border:0;background:#fff;';
      var revealFallback = function () {
        // Some Chromium PDF viewers fetch the document successfully without
        // dispatching iframe load/error events. Never leave the secure-review
        // page showing an indefinite spinner in that case.
        loader.classList.add('hidden');
        fallback.classList.add('visible');
      };
      iframe.addEventListener('load', revealFallback);
      iframe.addEventListener('error', revealFallback);
      desktopDocument.appendChild(iframe);
      iframe.src = viewer.getAttribute('data-pdf-url');
      window.setTimeout(function () { if (!loader.classList.contains('hidden')) revealFallback(); }, 12000);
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
export async function getReviewWord(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.params.token;
    if (!isReviewVerificationValid(token, readCookie(req, REVIEW_VERIFICATION_COOKIE))) return res.status(401).send('Security verification required.');
    const bytes = await getVerifiedReviewPdf(token, 'docx');
    res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Cache-Control', 'no-store, private');
    return res.type(DOCX_MIME).attachment('LexDraft-agreement.docx').send(bytes);
  } catch (error) { next(error); }
}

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

/** Returns delivery status only to a client with a valid review token and verification cookie. */
export async function getDeliveryStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.params.token;
    if (!isReviewVerificationValid(token, readCookie(req, REVIEW_VERIFICATION_COOKIE))) {
      return res.status(401).json({ status: 'error', message: 'Security verification is required.' });
    }
    const result = await getClientDeliveryStatus(token);
    return res.status(200).json({ status: 'success', data: result });
  } catch (err) {
    next(err);
  }
}

/** Creates a delivery selection and quote after the client review link is verified. */
export async function postDeliveryQuote(req: Request, res: Response, next: NextFunction) {
  try {
    const token = typeof req.body.token === 'string' ? req.body.token : '';
    if (!token || !isReviewVerificationValid(token, readCookie(req, REVIEW_VERIFICATION_COOKIE))) {
      return res.status(401).json({ status: 'error', message: 'Security verification is required before requesting a quote.' });
    }
    const quote = await createClientDeliveryQuote({
      rawToken: token,
      deliveryOption: typeof req.body.deliveryOption === 'string' ? req.body.deliveryOption : '',
      recipientName: typeof req.body.recipientName === 'string' ? req.body.recipientName : '',
      recipientPhone: typeof req.body.recipientPhone === 'string' ? req.body.recipientPhone : '',
      address: typeof req.body.address === 'string' ? req.body.address : '',
      instructions: typeof req.body.instructions === 'string' ? req.body.instructions : undefined
    });
    return res.status(200).json({ status: 'success', data: { quote } });
  } catch (err) {
    next(err);
  }
}

/** Creates a Razorpay Test Mode order for the verified quote. */
export async function postPaymentOrder(req: Request, res: Response, next: NextFunction) {
  try {
    const token = typeof req.body.token === 'string' ? req.body.token : '';
    if (!token || !isReviewVerificationValid(token, readCookie(req, REVIEW_VERIFICATION_COOKIE))) return res.status(401).json({ status: 'error', message: 'Security verification is required before starting payment.' });
    const quoteId = typeof req.body.quoteId === 'string' ? req.body.quoteId : '';
    if (!quoteId) return res.status(400).json({ status: 'error', message: 'A payment quote is required.' });
    const order = await createRazorpayTestOrder({ rawToken: token, quoteId });
    return res.status(200).json({ status: 'success', data: { order, razorpayKeyId: env.RAZORPAY_KEY_ID } });
  } catch (err) {
    next(err);
  }
}

/** Verifies Razorpay's checkout response on the server and marks delivery paid. */
export async function postPaymentVerification(req: Request, res: Response, next: NextFunction) {
  try {
    const token = typeof req.body.token === 'string' ? req.body.token : '';
    if (!token || !isReviewVerificationValid(token, readCookie(req, REVIEW_VERIFICATION_COOKIE))) return res.status(401).json({ status: 'error', message: 'Security verification is required before confirming payment.' });
    const required = ['paymentOrderId', 'razorpayPaymentId', 'razorpaySignature'];
    if (required.some((key) => typeof req.body[key] !== 'string' || !req.body[key])) return res.status(400).json({ status: 'error', message: 'Incomplete payment verification response.' });
    const result = await verifyRazorpayTestPayment({ rawToken: token, paymentOrderId: req.body.paymentOrderId, razorpayPaymentId: req.body.razorpayPaymentId, razorpaySignature: req.body.razorpaySignature });
    return res.status(200).json({ status: 'success', data: { payment: result } });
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
