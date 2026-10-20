import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../middlewares/authenticate';
import { authorize } from '../middlewares/authorize';
import { clientRequestRateLimiter } from '../middlewares/rateLimiter';
import * as service from '../services/client-intake.service';
import * as schemas from '../schemas/client-intake.schemas';
import { ZodError } from 'zod';
import { AppError } from '../middlewares/errorHandler';

const router = Router();
const run = (fn: (req: Request) => Promise<unknown>) => async (req: Request, res: Response, next: NextFunction) => {
  try { res.setHeader('Cache-Control', 'no-store'); res.json({ status: 'success', data: await fn(req) }); }
  catch (e) { next(e instanceof ZodError ? new AppError('Invalid intake request. Check the supplied fields and revision.', 400) : e); }
};
// Apply the flag only to explicit intake paths, never unrelated /api endpoints.
const gate = (_req: Request, _res: Response, next: NextFunction) => { try { service.assertIntakeEnabled(); next(); } catch (e) { next(e); } };
const partner = [gate, authenticate, authorize('BOSS')];
const client = [gate, authenticate, authorize('CLIENT')];
router.get('/partner/client-intake/:templateId', ...partner, run(req => service.getIntakeBuilder(req.user!, req.params.templateId)));
router.put('/partner/client-intake/:templateId/draft', ...partner, run(req => service.saveIntakeBuilder(req.user!, req.params.templateId, schemas.intakeBuilderSchema.parse(req.body))));
router.post('/partner/client-intake/:templateId/publish', ...partner, run(req => service.publishIntakeBuilder(req.user!, req.params.templateId, schemas.intakePublishSchema.parse(req.body).expectedRevision)));
router.get('/client/intake/:templateId', ...client, run(req => service.getClientIntake(req.user!, req.params.templateId)));
router.post('/client/intake-drafts', ...client, clientRequestRateLimiter, run(req => service.createIntakeDraft(req.user!, schemas.intakeCreateDraftSchema.parse(req.body).definitionId)));
router.get('/client/intake-drafts', ...client, run(req => service.listIntakeDrafts(req.user!)));
router.get('/client/intake-drafts/:id', ...client, run(req => service.getIntakeDraft(req.user!, req.params.id)));
router.put('/client/intake-drafts/:id', ...client, run(req => service.saveIntakeDraft(req.user!, req.params.id, schemas.intakeSaveDraftSchema.parse(req.body))));
router.post('/client/intake-drafts/:id/submit', ...client, clientRequestRateLimiter, run(req => service.submitIntakeDraft(req.user!, req.params.id, schemas.intakeSubmitSchema.parse(req.body))));
router.patch('/client/requests/:id/intake-answers', ...client, run(req => service.correctIntakeRequest(req.user!, req.params.id, schemas.intakeCorrectionSchema.parse(req.body))));
router.get('/client/requests/:id/intake', ...client, run(req => service.ownIntakeRequest(req.user!, req.params.id)));
router.get('/partner/client-requests/:id/intake', ...partner, run(req => service.reviewIntakeRequest(req.user!, req.params.id)));
router.get('/tasks/:id/client-intake', gate, authenticate, authorize('BOSS', 'EMPLOYEE'), run(req => service.previewTaskIntake(req.user!, req.params.id)));
export default router;
