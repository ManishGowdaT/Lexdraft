import { Router } from 'express';
import { getReviewWord } from '../controllers/client-approval.controller';
import rateLimit from 'express-rate-limit';
import { getReviewPage, getReviewPdf, getDeliveryStatus, postClientAction, postReviewSecurityVerification, postDeliveryQuote, postPaymentOrder, postPaymentVerification } from '../controllers/client-approval.controller';

const router = Router();

// Delivery endpoints are public token-based routes. Keep a dedicated limiter
// even in development so polling cannot become an accidental production gap.
const publicDeliveryRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { status: 'error', message: 'Too many delivery requests. Please try again shortly.' }
});

/**
 * Public Scanner-Safe Client Approval / Rejection Routes
 * Client does not require login; authentication is provided by the single-use 256-bit cryptographically secure token.
 */
router.get('/review/:token', getReviewPage);
router.get('/review/:token/pdf', getReviewPdf);
router.get('/review/:token/docx', publicDeliveryRateLimiter, getReviewWord);
router.post('/verify', postReviewSecurityVerification);
router.use('/delivery', publicDeliveryRateLimiter);
router.post('/delivery/quote', postDeliveryQuote);
router.post('/delivery/payment/order', postPaymentOrder);
router.post('/delivery/payment/verify', postPaymentVerification);
router.get('/delivery/status/:token', getDeliveryStatus);
router.post('/submit', postClientAction);

// Convenience direct redirects from email links
router.get('/approve/:token', (req, res) => {
  res.redirect(`/api/client-actions/review/${req.params.token}?action=approve`);
});

router.get('/reject/:token', (req, res) => {
  res.redirect(`/api/client-actions/review/${req.params.token}?action=reject`);
});

export default router;
