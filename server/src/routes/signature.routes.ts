import { Router } from 'express';
import helmet from 'helmet';
import express from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate } from '../middlewares/authenticate';
import { authorize } from '../middlewares/authorize';
import {
  postCreateSignatureRequest,
  postMockAadhaarVerification,
  getSigningPage,
  postSubmitSignature,
  postDeclineSignature,
  getDocumentSignatureRequest,
  getTaskSignatureRequests,
  putUpdateSignerEmail,
  postCompleteManualSigner
} from '../controllers/signature.controller';

const router = Router();

// ─── Internal Protected Routes (JWT required) ─────────────────────────────────

/** POST /api/signatures/request — BOSS only. Starts a signing process. */
router.post('/request', authenticate, authorize('BOSS'), postCreateSignatureRequest);
router.post('/mock-aadhaar/verify', authenticate, authorize('BOSS', 'EMPLOYEE'), postMockAadhaarVerification);

/** GET /api/signatures/document/:documentId — Returns active signature request. */
router.get('/document/:documentId', authenticate, authorize('BOSS', 'EMPLOYEE'), getDocumentSignatureRequest);

/** GET /api/signatures/task/:taskId — Returns all signature requests for a task. */
router.get('/task/:taskId', authenticate, authorize('BOSS', 'EMPLOYEE'), getTaskSignatureRequests);

/** PUT /api/signatures/signer/:signerId/email — Edits a signer's email. */
router.put('/signer/:signerId/email', authenticate, authorize('BOSS'), putUpdateSignerEmail);
/** POST /api/signatures/request/:signatureRequestId/manual-signers/:signerId/complete — BOSS records an offline signature. */
router.post('/request/:signatureRequestId/manual-signers/:signerId/complete', authenticate, authorize('BOSS'), postCompleteManualSigner);

// ─── Zero-Login Public Routes (token-secured) ─────────────────────────────────
// The signing page is a standalone HTML page that uses inline <script> and onclick handlers.
// Helmet's default CSP blocks all inline scripts globally, so we disable CSP only for
// the signing page GET route. Security is maintained via single-use SHA-256 tokens.
const noCSP = helmet({ contentSecurityPolicy: false });

const publicSigningLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // limit each IP to 10 sign or decline requests per minute
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    message: 'Too many requests from this IP. Please try again after a minute.'
  }
});

/** GET /api/signatures/signer/:token — Renders signing page HTML. Never signs on GET. */
router.get('/signer/:token', noCSP, getSigningPage);

/** POST /api/signatures/signer/:token/sign — Submits the drawn signature. */
router.post('/signer/:token/sign', express.json({ limit: '2mb' }), publicSigningLimiter, postSubmitSignature);

/** POST /api/signatures/signer/:token/decline — Records a decline. */
router.post('/signer/:token/decline', publicSigningLimiter, postDeclineSignature);

export default router;
