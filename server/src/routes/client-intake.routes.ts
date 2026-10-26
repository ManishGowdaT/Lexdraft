import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../middlewares/authenticate';
import { authorize } from '../middlewares/authorize';
import { clientRequestRateLimiter } from '../middlewares/rateLimiter';
import * as service from '../services/client-intake.service';
import * as schemas from '../schemas/client-intake.schemas';
import { ZodError } from 'zod';
import { AppError } from '../middlewares/errorHandler';
import multer from 'multer';
import { extractClientIntakeDocument } from '../services/client-intake-document-extraction.service';

const router = Router();
let activeIntakeUploads = 0;
const MAX_ACTIVE_INTAKE_UPLOADS = 4;
const run = (fn: (req: Request) => Promise<unknown>) => async (req: Request, res: Response, next: NextFunction) => {
  try { res.setHeader('Cache-Control', 'no-store'); res.json({ status: 'success', data: await fn(req) }); }
  catch (e) { next(e instanceof ZodError ? new AppError('Invalid intake request. Check the supplied fields and revision.', 400) : e); }
};
// Apply the flag only to explicit intake paths, never unrelated /api endpoints.
const gate = (_req: Request, _res: Response, next: NextFunction) => { try { service.assertIntakeEnabled(); next(); } catch (e) { next(e); } };
const partner = [gate, authenticate, authorize('BOSS')];
const lawyer = [gate, authenticate, authorize('EMPLOYEE')];
const client = [gate, authenticate, authorize('CLIENT')];
const intakeUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 12 * 1024 * 1024, files: 1, fields: 0 }, fileFilter: (_req, file, cb) => {
  const ext = file.originalname.slice(file.originalname.lastIndexOf('.')).toLowerCase();
  const allowed: Record<string, string> = { '.pdf': 'application/pdf', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.txt': 'text/plain' };
  if (allowed[ext] !== file.mimetype) return cb(new AppError('Unsupported file. Use PDF, DOCX, PNG, JPG, WEBP, or TXT.', 415));
  cb(null, true);
} });
const intakeDocumentUpload = (req: Request, res: Response, next: NextFunction) => intakeUpload.single('file')(req, res, err => {
  if (!err) return next();
  if (err instanceof AppError) return next(err);
  if (err instanceof multer.MulterError) return next(new AppError(err.code === 'LIMIT_FILE_SIZE' ? 'Choose a file no larger than 12 MB.' : 'Upload one supported file at a time.', 413));
  next(new AppError('The document could not be received. Try another supported file.', 400));
});
const privateIntakeResponse = (_req: Request, res: Response, next: NextFunction) => { res.setHeader('Cache-Control', 'no-store'); next(); };
const intakeUploadCapacity = (_req: Request, res: Response, next: NextFunction) => {
  if (activeIntakeUploads >= MAX_ACTIVE_INTAKE_UPLOADS) {
    res.setHeader('Retry-After', '30');
    return next(new AppError('Document uploads are busy. Try again shortly or enter the details manually.', 503));
  }
  activeIntakeUploads += 1;
  let released = false;
  const release = () => { if (!released) { released = true; activeIntakeUploads = Math.max(0, activeIntakeUploads - 1); } };
  res.once('finish', release); res.once('close', release); _req.once('aborted', release);
  next();
};
function partyExtractionTarget(req: Request) {
  const scopeId = req.header('x-intake-party-scope'); const instanceId = req.header('x-intake-party-instance');
  if (!scopeId && !instanceId) return undefined;
  if (!scopeId || !instanceId) throw new AppError('The selected party entry is invalid. Reload the form and try again.', 400);
  return { scopeId, instanceId };
}
function requiredTaskId(req: Request) {
  const taskId = req.header('x-intake-task-id') || req.query.taskId;
  if (typeof taskId !== 'string' || !taskId.trim()) throw new AppError('Open an assigned task before using party autofill.', 400);
  return taskId;
}
async function withUploadedFile<T>(req: Request, work: (file: Express.Multer.File) => Promise<T>): Promise<T> {
  const file = req.file;
  if (!file) throw new AppError('Choose a document to extract.', 400);
  try { return await work(file); }
  finally { file.buffer.fill(0); req.file = undefined; }
}
router.get('/partner/client-intake/:templateId', ...partner, run(req => service.getIntakeBuilder(req.user!, req.params.templateId)));
router.put('/partner/client-intake/:templateId/draft', ...partner, run(req => service.saveIntakeBuilder(req.user!, req.params.templateId, schemas.intakeBuilderSchema.parse(req.body))));
router.post('/partner/client-intake/:templateId/publish', ...partner, run(req => service.publishIntakeBuilder(req.user!, req.params.templateId, schemas.intakePublishSchema.parse(req.body).expectedRevision)));
router.post('/partner/:templateId/document-extractions', ...partner, privateIntakeResponse, clientRequestRateLimiter, intakeUploadCapacity, intakeDocumentUpload, run(req => withUploadedFile(req, async file => {
  const target = partyExtractionTarget(req);
  if (!target) throw new AppError('Select a party entry before uploading a document.', 400);
  const taskId = req.header('x-intake-task-id') || undefined;
  const context = await service.getPartnerPartyExtractionContext(req.user!, req.params.templateId, target, taskId);
  return extractClientIntakeDocument({ buffer: file.buffer, filename: file.originalname, mimeType: file.mimetype,
    fields: context.fields, answers: {}, agreement: context.agreement, partyTarget: context.partyTarget });
})));
router.get('/lawyer/:templateId/party-autofill', ...lawyer, privateIntakeResponse, run(req => service.getLawyerPartyAutofillMetadata(req.user!, req.params.templateId, requiredTaskId(req))));
router.post('/lawyer/:templateId/document-extractions', ...lawyer, privateIntakeResponse, clientRequestRateLimiter, intakeUploadCapacity, intakeDocumentUpload, run(req => withUploadedFile(req, async file => {
  const target = partyExtractionTarget(req);
  if (!target) throw new AppError('Select a party entry before uploading a document.', 400);
  const context = await service.getLawyerPartyExtractionContext(req.user!, req.params.templateId, target, requiredTaskId(req));
  return extractClientIntakeDocument({ buffer: file.buffer, filename: file.originalname, mimeType: file.mimetype,
    fields: context.fields, answers: {}, agreement: context.agreement, partyTarget: context.partyTarget });
})));
router.get('/client/intake/:templateId', ...client, run(req => service.getClientIntake(req.user!, req.params.templateId)));
router.post('/client/intake-drafts', ...client, clientRequestRateLimiter, run(req => service.createIntakeDraft(req.user!, schemas.intakeCreateDraftSchema.parse(req.body).definitionId)));
router.get('/client/intake-drafts', ...client, run(req => service.listIntakeDrafts(req.user!)));
router.get('/client/intake-drafts/:id', ...client, run(req => service.getIntakeDraft(req.user!, req.params.id)));
router.post('/client/intake-drafts/:id/document-extractions', ...client, privateIntakeResponse, clientRequestRateLimiter, intakeUploadCapacity, intakeDocumentUpload, run(req => withUploadedFile(req, async file => {
  const context = await service.getClientIntakeExtractionContext(req.user!, req.params.id, partyExtractionTarget(req));
  return extractClientIntakeDocument({ buffer: file.buffer, filename: file.originalname, mimeType: file.mimetype, fields: context.fields, answers: context.answers, agreement: context.agreement, partyTarget: context.partyTarget });
})));
router.post('/client/requests/:id/intake-document-extractions', ...client, privateIntakeResponse, clientRequestRateLimiter, intakeUploadCapacity, intakeDocumentUpload, run(req => withUploadedFile(req, async file => {
  const context = await service.getClientRequestExtractionContext(req.user!, req.params.id, partyExtractionTarget(req));
  return extractClientIntakeDocument({ buffer: file.buffer, filename: file.originalname, mimeType: file.mimetype, fields: context.fields, answers: context.answers, agreement: context.agreement, partyTarget: context.partyTarget });
})));
router.put('/client/intake-drafts/:id', ...client, run(req => service.saveIntakeDraft(req.user!, req.params.id, schemas.intakeSaveDraftSchema.parse(req.body))));
router.post('/client/intake-drafts/:id/submit', ...client, clientRequestRateLimiter, run(req => service.submitIntakeDraft(req.user!, req.params.id, schemas.intakeSubmitSchema.parse(req.body))));
router.patch('/client/requests/:id/intake-answers', ...client, run(req => service.correctIntakeRequest(req.user!, req.params.id, schemas.intakeCorrectionSchema.parse(req.body))));
router.get('/client/requests/:id/intake', ...client, run(req => service.ownIntakeRequest(req.user!, req.params.id)));
router.get('/partner/client-requests/:id/intake', ...partner, run(req => service.reviewIntakeRequest(req.user!, req.params.id)));
router.get('/tasks/:id/client-intake', gate, authenticate, authorize('BOSS', 'EMPLOYEE'), run(req => service.previewTaskIntake(req.user!, req.params.id)));
export default router;
