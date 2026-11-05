import { OCRProcessingError } from '../services/document-autofill/ocrProcessingControl';
import { OCR_MAX_MULTIPART_OVERHEAD_BYTES, OCR_MAX_UPLOAD_BYTES } from '../../../shared/ocrRequestPolicy';
import { withOcrTrace, startOcrStage, timeOcrStage } from '../services/document-autofill/ocrTelemetry';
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
import { canAcceptOCRJob, cancelOCRJob, enqueueOCRJob, getActiveOCRJobCount, readOCRJob, type OCRJobRole } from '../services/document-autofill/ocrJobs.service';

const router = Router();
let activeIntakeUploads = 0;
// Reserve one of the two in-memory OCR job slots across uploads and background
// jobs, so queue pressure is rejected before Multer allocates the upload buffer.
const MAX_ACTIVE_INTAKE_UPLOADS = 2;
const run = (fn: (req: Request, res: Response) => Promise<unknown>) => async (req: Request, res: Response, next: NextFunction) => {
  try { res.setHeader('Cache-Control', 'no-store'); res.json({ status: 'success', data: await fn(req, res) }); }
  catch (e) {
    if (e instanceof OCRProcessingError && (req.aborted || res.destroyed)) return;
    if (e instanceof OCRProcessingError && e.code === 'busy') res.setHeader('Retry-After', '2');
    next(e instanceof ZodError ? new AppError('Invalid intake request. Check the supplied fields and revision.', 400) : e);
  }
};
const runOCRSubmission = (fn: (req: Request, res: Response) => Promise<{ jobId: string; state: string }>) => async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const job = await fn(req, res);
    res.status(202).json({ status: 'success', data: job });
  } catch (e) {
    if (e instanceof OCRProcessingError && e.code === 'busy') res.setHeader('Retry-After', '2');
    next(e instanceof ZodError ? new AppError('Invalid intake request. Check the supplied fields and revision.', 400) : e);
  }
};
// Apply the flag only to explicit intake paths, never unrelated /api endpoints.
const gate = (_req: Request, _res: Response, next: NextFunction) => { try { service.assertIntakeEnabled(); next(); } catch (e) { next(e); } };
const partner = [gate, authenticate, authorize('BOSS')];
const lawyer = [gate, authenticate, authorize('EMPLOYEE')];
const client = [gate, authenticate, authorize('CLIENT')];
const intakeUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: OCR_MAX_UPLOAD_BYTES, files: 1, fields: 0 }, fileFilter: (_req, file, cb) => {
  const ext = file.originalname.slice(file.originalname.lastIndexOf('.')).toLowerCase();
  const allowed: Record<string, string> = { '.pdf': 'application/pdf', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.txt': 'text/plain' };
  if (allowed[ext] !== file.mimetype) return cb(new AppError('Unsupported file. Use PDF, DOCX, PNG, JPG, WEBP, or TXT.', 415));
  cb(null, true);
} });
const intakeDocumentUpload = (req: Request, res: Response, next: NextFunction) => {
  const endUpload = startOcrStage('upload');
  intakeUpload.single('file')(req, res, err => {
  endUpload(err instanceof AppError ? err.statusCode : err instanceof multer.MulterError ? 413 : err ? 400 : 200);
  if (!err) return next();
  if (err instanceof AppError) return next(err);
  if (err instanceof multer.MulterError) return next(new AppError(err.code === 'LIMIT_FILE_SIZE' ? 'Choose a file no larger than 12 MB.' : 'Upload one supported file at a time.', 413));
  next(new AppError('The document could not be received. Try another supported file.', 400));
  });
};
const privateIntakeResponse = (_req: Request, res: Response, next: NextFunction) => { res.setHeader('Cache-Control', 'no-store'); next(); };
const intakeUploadSizeGuard = (req: Request, _res: Response, next: NextFunction) => {
  const contentLength = Number(req.get('content-length'));
  const maximumRequestBytes = OCR_MAX_UPLOAD_BYTES + OCR_MAX_MULTIPART_OVERHEAD_BYTES;
  if (Number.isFinite(contentLength) && contentLength > maximumRequestBytes) {
    return next(new AppError('Choose a file no larger than 12 MB.', 413));
  }
  next();
};
const intakeUploadCapacity = (_req: Request, res: Response, next: NextFunction) => withOcrTrace(() => {
  const endRequest = startOcrStage('request');
  res.once('finish', () => endRequest(res.statusCode));
  res.once('close', () => endRequest(res.writableFinished ? res.statusCode : 499));
  if (activeIntakeUploads + getActiveOCRJobCount() >= MAX_ACTIVE_INTAKE_UPLOADS) {
    res.setHeader('Retry-After', '2');
    return next(new AppError('Document uploads are busy. Try again shortly or enter the details manually.', 503));
  }
  activeIntakeUploads += 1;
  let released = false;
  const release = () => { if (!released) { released = true; activeIntakeUploads = Math.max(0, activeIntakeUploads - 1); } };
  res.once('finish', release); res.once('close', release); _req.once('aborted', release);
  next();
});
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
function requestedOCRJobId(req: Request): string {
  const id = req.header('x-ocr-job-id');
  if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    throw new AppError('The document-reading request is invalid. Try uploading the document again.', 400);
  }
  return id;
}
async function queueUploadedFile(req: Request, prepare: (file: Express.Multer.File) => Promise<(buffer: Buffer, signal: AbortSignal) => Promise<{ suggestions: unknown[]; message?: string }>>) {
  const file = req.file;
  if (!file) throw new AppError('Choose a document to extract.', 400);
  let bufferTransferredToJob = false;
  try {
    if (req.aborted) throw new OCRProcessingError('cancelled', 'Document reading was cancelled.', 499);
    const id = requestedOCRJobId(req);
    const execute = await prepare(file);
    if (req.aborted) throw new OCRProcessingError('cancelled', 'Document reading was cancelled.', 499);
    // Capacity is checked before transferring ownership of the Multer buffer.
    // This avoids a second full-size copy while the asynchronous job is queued.
    if (!canAcceptOCRJob()) throw new OCRProcessingError('busy', 'Document uploads are busy. Try again shortly or enter the details manually.', 503);
    const job = enqueueOCRJob({ id, ownerId: req.user!.userId, role: req.user!.role as OCRJobRole, buffer: file.buffer, execute });
    bufferTransferredToJob = true;
    return job;
  } finally {
    if (!bufferTransferredToJob) file.buffer.fill(0);
    req.file = undefined;
  }
}
const ocrJobAccess = [gate, authenticate, authorize('BOSS', 'EMPLOYEE', 'CLIENT'), privateIntakeResponse];
router.get('/ocr-jobs/:jobId', ...ocrJobAccess, run(req => Promise.resolve(readOCRJob(req.params.jobId, req.user!.userId, req.user!.role as OCRJobRole))));
router.post('/ocr-jobs/:jobId/cancel', ...ocrJobAccess, run(req => Promise.resolve(cancelOCRJob(req.params.jobId, req.user!.userId, req.user!.role as OCRJobRole))));
router.get('/partner/client-intake/:templateId', ...partner, run(req => service.getIntakeBuilder(req.user!, req.params.templateId)));
router.put('/partner/client-intake/:templateId/draft', ...partner, run(req => service.saveIntakeBuilder(req.user!, req.params.templateId, schemas.intakeBuilderSchema.parse(req.body))));
router.post('/partner/client-intake/:templateId/publish', ...partner, run(req => service.publishIntakeBuilder(req.user!, req.params.templateId, schemas.intakePublishSchema.parse(req.body).expectedRevision)));
router.post('/partner/:templateId/document-extractions', ...partner, privateIntakeResponse, clientRequestRateLimiter, intakeUploadSizeGuard, intakeUploadCapacity, intakeDocumentUpload, runOCRSubmission(req => queueUploadedFile(req, async file => {
  const target = partyExtractionTarget(req);
  if (!target) throw new AppError('Select a party entry before uploading a document.', 400);
  const taskId = req.header('x-intake-task-id') || undefined;
  const context = await timeOcrStage('authorization', () => service.getPartnerPartyExtractionContext(req.user!, req.params.templateId, target, taskId));
  const filename = file.originalname; const mimeType = file.mimetype;
  return (buffer, signal) => extractClientIntakeDocument({ buffer, filename, mimeType,
    fields: context.fields, answers: {}, agreement: context.agreement, partyTarget: context.partyTarget, signal });
})));
router.get('/lawyer/:templateId/party-autofill', ...lawyer, privateIntakeResponse, run(req => service.getLawyerPartyAutofillMetadata(req.user!, req.params.templateId, requiredTaskId(req))));
router.post('/lawyer/:templateId/document-extractions', ...lawyer, privateIntakeResponse, clientRequestRateLimiter, intakeUploadSizeGuard, intakeUploadCapacity, intakeDocumentUpload, runOCRSubmission(req => queueUploadedFile(req, async file => {
  const target = partyExtractionTarget(req);
  if (!target) throw new AppError('Select a party entry before uploading a document.', 400);
  const context = await timeOcrStage('authorization', () => service.getLawyerPartyExtractionContext(req.user!, req.params.templateId, target, requiredTaskId(req)));
  const filename = file.originalname; const mimeType = file.mimetype;
  return (buffer, signal) => extractClientIntakeDocument({ buffer, filename, mimeType,
    fields: context.fields, answers: {}, agreement: context.agreement, partyTarget: context.partyTarget, signal });
})));
router.get('/client/intake/:templateId', ...client, run(req => service.getClientIntake(req.user!, req.params.templateId)));
router.post('/client/intake-drafts', ...client, clientRequestRateLimiter, run(req => service.createIntakeDraft(req.user!, schemas.intakeCreateDraftSchema.parse(req.body).definitionId)));
router.get('/client/intake-drafts', ...client, run(req => service.listIntakeDrafts(req.user!)));
router.get('/client/intake-drafts/:id', ...client, run(req => service.getIntakeDraft(req.user!, req.params.id)));
router.post('/client/intake-drafts/:id/document-extractions', ...client, privateIntakeResponse, clientRequestRateLimiter, intakeUploadSizeGuard, intakeUploadCapacity, intakeDocumentUpload, runOCRSubmission(req => queueUploadedFile(req, async file => {
  const context = await timeOcrStage('authorization', () => service.getClientIntakeExtractionContext(req.user!, req.params.id, partyExtractionTarget(req)));
  const filename = file.originalname; const mimeType = file.mimetype;
  return (buffer, signal) => extractClientIntakeDocument({ buffer, filename, mimeType, fields: context.fields, answers: context.answers, agreement: context.agreement, partyTarget: context.partyTarget, signal });
})));
router.post('/client/requests/:id/intake-document-extractions', ...client, privateIntakeResponse, clientRequestRateLimiter, intakeUploadSizeGuard, intakeUploadCapacity, intakeDocumentUpload, runOCRSubmission(req => queueUploadedFile(req, async file => {
  const context = await timeOcrStage('authorization', () => service.getClientRequestExtractionContext(req.user!, req.params.id, partyExtractionTarget(req)));
  const filename = file.originalname; const mimeType = file.mimetype;
  return (buffer, signal) => extractClientIntakeDocument({ buffer, filename, mimeType, fields: context.fields, answers: context.answers, agreement: context.agreement, partyTarget: context.partyTarget, signal });
})));
router.put('/client/intake-drafts/:id', ...client, run(req => service.saveIntakeDraft(req.user!, req.params.id, schemas.intakeSaveDraftSchema.parse(req.body))));
router.post('/client/intake-drafts/:id/submit', ...client, clientRequestRateLimiter, run(req => service.submitIntakeDraft(req.user!, req.params.id, schemas.intakeSubmitSchema.parse(req.body))));
router.patch('/client/requests/:id/intake-answers', ...client, run(req => service.correctIntakeRequest(req.user!, req.params.id, schemas.intakeCorrectionSchema.parse(req.body))));
router.get('/client/requests/:id/intake', ...client, run(req => service.ownIntakeRequest(req.user!, req.params.id)));
router.get('/partner/client-requests/:id/intake', ...partner, run(req => service.reviewIntakeRequest(req.user!, req.params.id)));
router.get('/tasks/:id/client-intake', gate, authenticate, authorize('BOSS', 'EMPLOYEE'), run(req => service.previewTaskIntake(req.user!, req.params.id)));
export default router;
