import { Router } from 'express';
import {
  getTemplates,
  getTemplateById,
  postTemplate,
  patchTemplate,
  getVersionHistory,
  deleteTemplateById,
  uploadAndExtractTemplate
} from '../controllers/templates.controller';
import { authenticate } from '../middlewares/authenticate';
import { authorize } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';
import {
  createTemplateSchema,
  updateTemplateSchema
} from '../schemas/templates.schemas';
import multer from 'multer';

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



const router = Router();

// All routes require a valid access token
router.use(authenticate);

// ─── Template Routes ──────────────────────────────────────────────────────────

/**
 * GET /api/templates
 * Both roles can list active templates.
 * BOSS may pass ?status=all or ?status=inactive.
 */
router.get('/', getTemplates);

/**
 * GET /api/templates/:id
 * Both roles can retrieve a single template's full detail.
 */
router.get('/:id', getTemplateById);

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

/**
 * PATCH /api/templates/:id
 * BOSS only. Edits template fields. Creates immutable version snapshot.
 */
router.patch('/:id', authorize('BOSS'), validate(updateTemplateSchema), patchTemplate);

/**
 * GET /api/templates/:id/versions
 * Both roles can view full version history.
 */
router.get('/:id/versions', getVersionHistory);

/**
 * DELETE /api/templates/:id
 * BOSS only. Deletes a template (or marks as inactive if historically used).
 */
router.delete('/:id', authorize('BOSS'), deleteTemplateById);

export default router;
