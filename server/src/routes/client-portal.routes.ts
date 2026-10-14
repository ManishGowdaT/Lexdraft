import { Router } from 'express';
import { DOCX_MIME } from '../services/wordExport.service';
import { getClientReleaseWord } from '../services/client-portal.service';
import { z } from 'zod';
import { authenticate } from '../middlewares/authenticate';
import { authorize } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';
import { clientPortalDecisionRateLimiter, clientPortalReadRateLimiter } from '../middlewares/rateLimiter';
import { AppError } from '../middlewares/errorHandler';
import { env } from '../config/env';
import * as workspace from '../services/client-workspace.service';
import { decideClientRelease, getClientRelease, getClientReleasePdf, grantClientMatterAccess, listClientMatterDocuments, listClientMatters, listVerifiedClientAccounts, revokeClientDocumentRelease, revokeClientMatterAccess } from '../services/client-portal.service';

const router = Router();
const enabled = (_req: any, _res: any, next: any) => env.CLIENT_DOCUMENTS_ENABLED === 'true' ? next() : next(new AppError('Client document workspace is temporarily unavailable.', 503));
const decisionSchema = z.object({ action: z.enum(['approve', 'reject']), rejectionReason: z.string().trim().max(2000).optional() }).strict().refine(value => value.action !== 'reject' || Boolean(value.rejectionReason), { message: 'A reason is required when requesting changes.' });
const grantSchema = z.object({ clientUserId: z.string().uuid(), clientId: z.string().uuid(), matterId: z.string().uuid(), relationshipConfirmed: z.literal(true), canDecide: z.boolean() }).strict();
const userContext = (req: any) => ({ userId: req.user.userId, organizationId: req.user.organizationId });

router.get('/client/overview', enabled, clientPortalReadRateLimiter, authenticate, authorize('CLIENT'), async (req, res, next) => {
  try { res.setHeader('Cache-Control', 'private, no-store'); res.json({ data: await workspace.getClientOverview(req.user!.userId, req.user!.organizationId) }); } catch (e) { next(e); }
});
router.get('/client/matters/:matterId/lifecycle', enabled, clientPortalReadRateLimiter, authenticate, authorize('CLIENT'), async (req, res, next) => {
  try { res.setHeader('Cache-Control', 'private, no-store'); res.json({ data: await workspace.getClientMatterLifecycle(req.user!.userId, req.user!.organizationId, req.params.matterId) }); } catch (e) { next(e); }
});
router.post('/client/claim', enabled, clientPortalDecisionRateLimiter, authenticate, authorize('CLIENT'), validate(z.object({ token: z.string().regex(/^[a-f0-9]{64}$/) }).strict()), async (req, res, next) => {
  try { res.json({ data: await workspace.claimClientRequest(req.body.token, req.user!.userId, req.user!.organizationId) }); } catch (e) { next(e); }
});
router.post('/partner/client-requests/:requestId/connection', enabled, authenticate, authorize('BOSS'), validate(z.object({ canDecide: z.boolean(), canPay: z.boolean() }).strict()), async (req, res, next) => {
  try { res.json({ data: await workspace.sendRequestClaim(req.params.requestId, req.user!.userId, req.user!.organizationId, req.body) }); } catch (e) { next(e); }
});
router.post('/partner/client-requests/:requestId/authority', enabled, authenticate, authorize('BOSS'), validate(z.object({ canDecide: z.boolean(), canPay: z.boolean() }).strict()), async (req, res, next) => {
  try { res.json({ data: await workspace.setRequestAuthority(req.params.requestId, req.user!.userId, req.user!.organizationId, req.body) }); } catch (e) { next(e); }
});
router.get('/partner/tasks/:taskId/client-signers', enabled, authenticate, authorize('BOSS'), async (req, res, next) => {
  try { res.json({ data: { accounts: await workspace.listTaskSignerAccounts(req.params.taskId, req.user!.organizationId) } }); } catch (e) { next(e); }
});
const quoteSchema = z.object({ deliveryOption: z.enum(['SAME_DAY', 'STANDARD', 'NEXT_DAY', 'SELF_PICKUP']), recipientName: z.string().max(120), recipientPhone: z.string().max(24), address: z.string().max(1000), instructions: z.string().max(500).optional() }).strict();
const orderSchema = z.object({ quoteId: z.string().min(1).max(100) }).strict();
const paymentSchema = z.object({ paymentOrderId: z.string().min(1).max(100), razorpayPaymentId: z.string().min(1).max(100), razorpaySignature: z.string().regex(/^[a-f0-9]{64}$/) }).strict();
for (const [action, schema] of [['quote', quoteSchema], ['order', orderSchema], ['verify', paymentSchema]] as const) {
  router.post(`/client/documents/:releaseId/fulfillment/${action}`, enabled, clientPortalDecisionRateLimiter, authenticate, authorize('CLIENT'), validate(schema), async (req, res, next) => {
    try { res.json({ data: await workspace.clientFulfillmentAction(req.params.releaseId, req.user!.userId, req.user!.organizationId, action, req.body), ...(action === 'order' ? { razorpayKeyId: env.RAZORPAY_KEY_ID } : {}) }); } catch (e) { next(e); }
  });
}
router.get('/client/signatures/:signerId', enabled, clientPortalReadRateLimiter, authenticate, authorize('CLIENT'), async (req, res, next) => {
  try { res.setHeader('Cache-Control', 'private, no-store'); res.json({ data: await workspace.clientSigningAction(req.params.signerId, req.user!.userId, req.user!.organizationId, 'read') }); } catch (e) { next(e); }
});
router.post('/client/signatures/:signerId/sign', enabled, clientPortalDecisionRateLimiter, authenticate, authorize('CLIENT'), validate(z.object({ signatureData: z.string().max(2_000_000).regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/), consent: z.literal(true) }).strict()), async (req, res, next) => {
  try { res.json({ data: await workspace.clientSigningAction(req.params.signerId, req.user!.userId, req.user!.organizationId, 'sign', { signatureType: 'DRAWN', signatureData: req.body.signatureData, ipAddress: req.ip || '', userAgent: (req.get('user-agent') || '').slice(0, 500) }) }); } catch (e) { next(e); }
});
router.post('/client/signatures/:signerId/decline', enabled, clientPortalDecisionRateLimiter, authenticate, authorize('CLIENT'), validate(z.object({ declineReason: z.string().trim().min(2).max(2000) }).strict()), async (req, res, next) => {
  try { res.json({ data: await workspace.clientSigningAction(req.params.signerId, req.user!.userId, req.user!.organizationId, 'decline', { declineReason: req.body.declineReason, ipAddress: req.ip || '', userAgent: (req.get('user-agent') || '').slice(0, 500) }) }); } catch (e) { next(e); }
});

router.get('/client/matters', enabled, clientPortalReadRateLimiter, authenticate, authorize('CLIENT'), async (req, res, next) => {
  try { const { userId, organizationId } = userContext(req); res.json({ data: { matters: await listClientMatters(userId, organizationId) } }); } catch (error) { next(error); }
});

router.get('/client/matters/:matterId/documents', enabled, clientPortalReadRateLimiter, authenticate, authorize('CLIENT'), async (req, res, next) => {
  try { const { userId, organizationId } = userContext(req); res.json({ data: { documents: await listClientMatterDocuments(req.params.matterId, userId, organizationId) } }); } catch (error) { next(error); }
});

router.get('/client/documents', enabled, clientPortalReadRateLimiter, authenticate, authorize('CLIENT'), async (req, res, next) => {
  try { const { userId, organizationId } = userContext(req); res.json({ data: { documents: await listClientMatterDocuments(undefined, userId, organizationId) } }); } catch (error) { next(error); }
});

router.get('/client/documents/:releaseId', enabled, clientPortalReadRateLimiter, authenticate, authorize('CLIENT'), async (req, res, next) => {
  try { const { userId, organizationId } = userContext(req); res.setHeader('Cache-Control', 'private, no-store'); res.json({ data: await getClientRelease(req.params.releaseId, userId, organizationId) }); } catch (error) { next(error); }
});

router.get('/client/documents/:releaseId/pdf', enabled, clientPortalReadRateLimiter, authenticate, authorize('CLIENT'), async (req, res, next) => {
  try { const { userId, organizationId } = userContext(req); const pdf = await getClientReleasePdf(req.params.releaseId, userId, organizationId); res.setHeader('Cache-Control', 'private, no-store'); res.setHeader('X-Content-Type-Options', 'nosniff'); res.type('application/pdf').send(pdf); } catch (error) { next(error); }
});

router.get('/client/documents/:releaseId/docx', enabled, clientPortalReadRateLimiter, authenticate, authorize('CLIENT'), async (req, res, next) => {
  try { const { userId, organizationId } = userContext(req); const bytes = await getClientReleaseWord(req.params.releaseId, userId, organizationId); res.setHeader('Cache-Control', 'private, no-store'); res.setHeader('X-Content-Type-Options', 'nosniff'); res.type(DOCX_MIME).attachment('LexDraft-agreement.docx').send(bytes); } catch (error) { next(error); }
});

router.post('/client/documents/:releaseId/decision', enabled, clientPortalDecisionRateLimiter, authenticate, authorize('CLIENT'), validate(decisionSchema), async (req, res, next) => {
  try { const { userId, organizationId } = userContext(req); res.json({ data: await decideClientRelease({ id: req.params.releaseId, userId, organizationId, ...req.body }) }); } catch (error) { next(error); }
});

router.post('/partner/client-document-releases/:releaseId/revoke', enabled, authenticate, authorize('BOSS'), async (req, res, next) => {
  try { res.json({ data: await revokeClientDocumentRelease(req.params.releaseId, req.user!.userId, req.user!.organizationId) }); } catch (error) { next(error); }
});

router.get('/partner/client-access-options', enabled, authenticate, authorize('BOSS'), async (req, res, next) => {
  try { res.json({ data: { accounts: await listVerifiedClientAccounts(req.user!.organizationId) } }); } catch (error) { next(error); }
});

router.post('/partner/client-matter-access', enabled, authenticate, authorize('BOSS'), validate(grantSchema), async (req, res, next) => {
  try { res.status(201).json({ data: await grantClientMatterAccess({ ...req.body, grantedById: req.user!.userId, organizationId: req.user!.organizationId }) }); } catch (error) { next(error); }
});

router.delete('/partner/client-matter-access/:clientUserId/:matterId', enabled, authenticate, authorize('BOSS'), async (req, res, next) => {
  try { res.json({ data: await revokeClientMatterAccess({ clientUserId: req.params.clientUserId, matterId: req.params.matterId, revokedById: req.user!.userId, organizationId: req.user!.organizationId }) }); } catch (error) { next(error); }
});

export default router;
