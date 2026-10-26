import { requireTemplateAccess } from '../middlewares/templateAccess';
import { Router } from 'express';
import {
  getTemplates,
  getTemplateById,
  getTemplateMasterPdf,
  getTemplatePdfAsset,
  postTemplate,
  patchTemplate,
  getVersionHistory,
  deleteTemplateById,
  uploadAndExtractTemplate,
  generateManualDocx,
  saveManualDocxTemplate,
  generateSavedManualDocx,
  getManualDocxSource,
  uploadPdfTemplate,
  getTemplateReview,
  patchReviewVariable,
  saveReviewProgressController,
  patchReviewOccurrence,
  manualMapReviewCandidate,
  mergeReview,
  splitReview,
  activateTemplate
} from '../controllers/templates.controller';
import { authenticate } from '../middlewares/authenticate';
import { authorize, authorizeStaff } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';
import {
  createTemplateSchema,
  updateTemplateSchema,
  reviewVariableUpdateSchema,
  reviewOccurrenceUpdateSchema,
  reviewMergeSchema,
  reviewSplitSchema,
  reviewManualMapSchema,
  reviewProgressSchema
} from '../schemas/templates.schemas';
import multer from 'multer';
import path from 'path';

/**
 * Allowed MIME types for template uploads.
 * text/plain accepted only for pasted-text virtual files (created in-browser as a File object).
 */
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain'
]);

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx', '.txt']);

/**
 * Magic-byte validators keyed by MIME type.
 * Returns true if the first bytes of the buffer match the expected signature.
 * DOCX files are ZIP archives, so we check for the PK\x03\x04 header.
 */
function hasMagicBytes(buffer: Buffer, mimetype: string): boolean {
  if (mimetype === 'application/pdf') {
    // PDF: %PDF
    return buffer.slice(0, 4).toString('binary') === '%PDF';
  }
  if (mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    // DOCX is a ZIP: PK\x03\x04
    return buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04;
  }
  // text/plain — no magic bytes to check
  return true;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB hard limit
  fileFilter: (_req, file, cb) => {
    // 1. MIME type check
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(new Error(`Unsupported file type "${file.mimetype}". Only PDF and DOCX are accepted.`));
    }

    // 2. Extension check
    const ext = '.' + (file.originalname.split('.').pop()?.toLowerCase() ?? '');
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return cb(new Error(`Unsupported file extension "${ext}". Only .pdf and .docx are accepted.`));
    }

    cb(null, true);
  }
});

const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = '.' + (file.originalname.split('.').pop()?.toLowerCase() ?? '');
    if (file.mimetype !== 'application/pdf' || ext !== '.pdf') {
      return cb(new Error('Only valid .pdf files are accepted for asynchronous PDF template processing.'));
    }
    cb(null, true);
  },
});

/**
 * Middleware that validates the uploaded file buffer after multer has stored it in memory.
 * Checks for empty files and validates magic bytes against the declared MIME type.
 */
export function validateUploadedFile(
  req: import('express').Request,
  res: import('express').Response,
  next: import('express').NextFunction
): void {
  if (!req.file) {
    res.status(400).json({ status: 'fail', message: 'No file uploaded.' });
    return;
  }
  if (req.file.size === 0) {
    res.status(400).json({ status: 'fail', message: 'Uploaded file is empty.' });
    return;
  }
  if (!hasMagicBytes(req.file.buffer, req.file.mimetype)) {
    res.status(400).json({
      status: 'fail',
      message: `File content does not match its declared type "${req.file.mimetype}". Upload a valid PDF or DOCX.`
    });
    return;
  }
  next();
}

export function validatePdfUpload(
  req: import('express').Request,
  res: import('express').Response,
  next: import('express').NextFunction,
): void {
  if (!req.file || req.file.size === 0) {
    res.status(400).json({ status: 'fail', message: 'A non-empty PDF file is required.' });
    return;
  }
  if (req.file.buffer.slice(0, 4).toString('binary') !== '%PDF') {
    res.status(400).json({ status: 'fail', message: 'File content is not a valid PDF.' });
    return;
  }
  next();
}

export function validateDocxUpload(
  req: import('express').Request,
  res: import('express').Response,
  next: import('express').NextFunction,
): void {
  if (!req.file || req.file.mimetype !== 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || path.extname(req.file.originalname).toLowerCase() !== '.docx') {
    res.status(400).json({ status: 'fail', message: 'A valid .docx file is required.' });
    return;
  }
  if (!hasMagicBytes(req.file.buffer, req.file.mimetype)) {
    res.status(400).json({ status: 'fail', message: 'File content is not a valid DOCX package.' });
    return;
  }
  next();
}



const router = Router();

// All routes require a valid access token
router.use(authenticate, authorizeStaff);

// ─── Template Routes ──────────────────────────────────────────────────────────

/**
 * GET /api/templates
 * Both roles can list active templates.
 * BOSS may pass ?status=all or ?status=inactive.
 */
router.get('/', getTemplates);

router.get('/:id/master-pdf', requireTemplateAccess, getTemplateMasterPdf);
router.get('/:id/pdf-asset', requireTemplateAccess, getTemplatePdfAsset);
router.get('/:id/review', requireTemplateAccess, getTemplateReview);

/**
 * GET /api/templates/:id
 * Both roles can retrieve a single template's full detail.
 */
router.get('/:id', requireTemplateAccess, getTemplateById);

/**
 * POST /api/templates
 * BOSS only. Creates a new template.
 */
router.post('/', authorize('BOSS'), validate(createTemplateSchema), postTemplate);

/**
 * POST /api/templates/upload-extract
 * BOSS only. Uploads a template document and extracts variables and clean HTML.
 * Validation chain: multer (size + MIME + extension) → validateUploadedFile (empty + magic bytes) → controller.
 */
router.post('/upload-extract', authorize('BOSS'), upload.single('file'), validateUploadedFile, uploadAndExtractTemplate);

/** In-memory manual DOCX generation; does not persist a template or source file. */
router.post('/manual-docx/generate', authorize('BOSS'), upload.single('file'), validateUploadedFile, validateDocxUpload, generateManualDocx);
router.post('/manual-docx/save', authorize('BOSS'), upload.single('file'), validateUploadedFile, validateDocxUpload, saveManualDocxTemplate);
router.post('/:id/manual-docx/generate', authorize('BOSS'), generateSavedManualDocx);
router.get('/:id/manual-docx-source', requireTemplateAccess, getManualDocxSource);

/**
 * POST /api/templates/upload-pdf
 * BOSS only. Persists the immutable master PDF and enqueues asynchronous processing.
 */
router.post('/upload-pdf', authorize('BOSS'), pdfUpload.single('file'), validatePdfUpload, uploadPdfTemplate);

router.patch('/:id/review/variables/:variableId', authorize('BOSS'), validate(reviewVariableUpdateSchema), patchReviewVariable);
router.patch('/:id/review/save-progress', authorize('BOSS'), validate(reviewProgressSchema), saveReviewProgressController);
router.patch('/:id/review/occurrences/:occurrenceId', authorize('BOSS'), validate(reviewOccurrenceUpdateSchema), patchReviewOccurrence);
router.post('/:id/review/candidates/:candidateId/map', authorize('BOSS'), validate(reviewManualMapSchema), manualMapReviewCandidate);
router.post('/:id/review/merge', authorize('BOSS'), validate(reviewMergeSchema), mergeReview);
router.post('/:id/review/variables/:variableId/split', authorize('BOSS'), validate(reviewSplitSchema), splitReview);
router.post('/:id/activate', authorize('BOSS'), activateTemplate);

/**
 * PATCH /api/templates/:id
 * BOSS only. Edits template fields. Creates immutable version snapshot.
 */
router.patch('/:id', authorize('BOSS'), validate(updateTemplateSchema), patchTemplate);

/**
 * GET /api/templates/:id/versions
 * Both roles can view full version history.
 */
router.get('/:id/versions', requireTemplateAccess, getVersionHistory);

/**
 * DELETE /api/templates/:id
 * BOSS only. Deletes a template (or marks as inactive if historically used).
 */
router.delete('/:id', authorize('BOSS'), deleteTemplateById);

export default router;
