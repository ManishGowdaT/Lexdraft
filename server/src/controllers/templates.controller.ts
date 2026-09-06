import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import path from 'path';
import {
  listTemplates,
  getTemplate,
  getTemplateVersions,
  createTemplate,
  editTemplate,
  listCustomizationRequests,
  submitCustomizationRequest,
  approveRequest,
  rejectRequest,
  removeTemplate
} from '../services/templates.service';
import { extractTextFromBuffer, extractTemplateSchema } from '../services/templates.extraction.service';
import { sanitizeHtml } from '../utils/sanitize';
import { prisma } from '../lib/prisma';
import { storage } from '../services/storage.service';
import { enqueueTemplateProcessing } from '../services/templateProcessing.queue';
import { AppError } from '../middlewares/errorHandler';
import {
  activateReviewedTemplate,
  getReviewTemplate,
  mergeReviewVariables,
  splitReviewVariable,
  updateReviewOccurrence,
  updateReviewVariable,
  manuallyMapCandidate,
  saveReviewProgress,
} from '../services/templateReview.service';

// ─── Templates ────────────────────────────────────────────────────────────────

/**
 * GET /api/templates
 * Returns all templates. EMPLOYEE always gets active only.
 * BOSS may pass ?status=all or ?status=inactive.
 */
export const getTemplates = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const rawStatus = req.query.status as string | undefined;
    // EMPLOYEE can only see active templates
    const status =
      req.user!.role === 'BOSS' && (rawStatus === 'all' || rawStatus === 'inactive')
        ? (rawStatus as 'all' | 'inactive')
        : 'active';

    const templates = await listTemplates(req.user!.organizationId, status);
    res.status(200).json({ status: 'success', data: { templates } });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/templates/:id
 * Returns a single template with variables, version history, and pending customizations.
 */
export const getTemplateById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const template = await getTemplate(req.params.id, req.user!.organizationId);
    res.status(200).json({ status: 'success', data: { template } });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/templates
 * BOSS only. Creates a new template.
 */
export const postTemplate = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (req.body && typeof req.body.contentTemplate === 'string') {
      req.body.contentTemplate = sanitizeHtml(req.body.contentTemplate);
    }
    const template = await createTemplate(
      req.body,
      req.user!.userId,
      req.user!.organizationId
    );
    res.status(201).json({ status: 'success', data: { template } });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/templates/:id
 * BOSS only. Edits template metadata/content/variables.
 * Creates an immutable TemplateVersion snapshot. Never deletes history.
 */
export const patchTemplate = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (req.body && typeof req.body.contentTemplate === 'string') {
      req.body.contentTemplate = sanitizeHtml(req.body.contentTemplate);
    }
    const template = await editTemplate(
      req.params.id,
      req.body,
      req.user!.userId,
      req.user!.organizationId
    );
    res.status(200).json({ status: 'success', data: { template } });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/templates/:id/versions
 * Returns the full version history for a template.
 */
export const getVersionHistory = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const versions = await getTemplateVersions(req.params.id, req.user!.organizationId);
    res.status(200).json({ status: 'success', data: { versions } });
  } catch (err) {
    next(err);
  }
};

// ─── Customization Requests ───────────────────────────────────────────────────

/**
 * GET /api/customization-requests
 * BOSS sees all org requests. EMPLOYEE sees only their own.
 */
export const getCustomizationRequests = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const all = await listCustomizationRequests(req.user!.organizationId);
    // Scope: EMPLOYEE only sees their own
    const requests =
      req.user!.role === 'BOSS'
        ? all
        : all.filter((r) => r.requestedBy.id === req.user!.userId);

    res.status(200).json({ status: 'success', data: { requests } });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/customization-requests
 * EMPLOYEE only. Submits a variable addition request.
 */
export const postCustomizationRequest = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const request = await submitCustomizationRequest(
      req.body,
      req.user!.userId,
      req.user!.organizationId
    );
    res.status(201).json({ status: 'success', data: { request } });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/customization-requests/:id/approve
 * BOSS only. Approves and merges custom variables into the template.
 */
export const approveCustomizationRequest = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const template = await approveRequest(
      req.params.id,
      req.user!.userId,
      req.user!.name,
      req.user!.organizationId
    );
    res.status(200).json({ status: 'success', data: { template } });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/customization-requests/:id/reject
 * BOSS only. Rejects the request and notifies the requester.
 */
export const rejectCustomizationRequest = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const request = await rejectRequest(
      req.params.id,
      req.user!.userId,
      req.user!.name,
      req.user!.organizationId,
      req.body
    );
    res.status(200).json({ status: 'success', data: { request } });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/templates/:id
 * BOSS only. Deletes a template (or marks as inactive if historically used).
 */
export const deleteTemplateById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await removeTemplate(
      req.params.id,
      req.user!.userId,
      req.user!.organizationId
    );
    res.status(200).json({ status: 'success', data: result });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/templates/upload-extract
 * BOSS only. Processes an uploaded PDF/DOCX file and extracts its text and template schema.
 */
export const uploadAndExtractTemplate = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.file) {
      res.status(400).json({ status: 'fail', message: 'No template file uploaded.' });
      return;
    }
    const text = await extractTextFromBuffer(req.file.buffer, req.file.mimetype || req.file.originalname);
    if (!text || text.trim() === '') {
      res.status(400).json({ status: 'fail', message: 'Failed to extract text content from the uploaded file.' });
      return;
    }
    const schema = await extractTemplateSchema(text);
    if (schema && typeof schema.contentTemplate === 'string') {
      schema.contentTemplate = sanitizeHtml(schema.contentTemplate);
    }
    res.status(200).json({ status: 'success', data: schema });
  } catch (err) {
    next(err);
  }
};

export const getTemplateReview = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const template = await getReviewTemplate(req.params.id, req.user!.organizationId);
    res.status(200).json({ status: 'success', data: { template } });
  } catch (error) { next(error); }
};

export const patchReviewVariable = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const variable = await updateReviewVariable(req.params.id, req.params.variableId, req.user!.organizationId, req.body);
    res.status(200).json({ status: 'success', data: { variable } });
  } catch (error) { next(error); }
};

export const saveReviewProgressController = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const template = await saveReviewProgress(req.params.id, req.user!.organizationId, req.user!.userId, req.body);
    res.status(200).json({ status: 'success', data: { template } });
  } catch (error) { next(error); }
};

export const patchReviewOccurrence = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const occurrence = await updateReviewOccurrence(req.params.id, req.params.occurrenceId, req.user!.organizationId, req.body);
    res.status(200).json({ status: 'success', data: { occurrence } });
  } catch (error) { next(error); }
};

export const manualMapReviewCandidate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const variable = await manuallyMapCandidate(req.params.id, req.user!.organizationId, req.params.candidateId, req.body);
    res.status(201).json({ status: 'success', data: { variable } });
  } catch (error) { next(error); }
};

export const mergeReview = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const template = await mergeReviewVariables(req.params.id, req.user!.organizationId, req.body.variableIds, req.body);
    res.status(200).json({ status: 'success', data: { template } });
  } catch (error) { next(error); }
};

export const splitReview = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const template = await splitReviewVariable(req.params.id, req.user!.organizationId, req.params.variableId, req.body.splits);
    res.status(200).json({ status: 'success', data: { template } });
  } catch (error) { next(error); }
};

export const activateTemplate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const template = await activateReviewedTemplate(req.params.id, req.user!.organizationId, req.user!.userId);
    res.status(200).json({ status: 'success', data: { template } });
  } catch (error) { next(error); }
};

/**
 * GET /api/templates/:id/master-pdf
 * Authenticated access to the immutable source PDF for PDF.js preview.
 */
export const getTemplateMasterPdf = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const template = await prisma.legalTemplate.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
      select: { masterPdfUrl: true },
    });
    if (!template?.masterPdfUrl) throw new AppError('Master PDF not found.', 404);
    const requestedFilename = typeof req.query.filename === 'string' ? req.query.filename : '';
    const expectedFilename = `template_${req.params.id}_master.pdf`;
    const filename = requestedFilename || expectedFilename;
    if (filename !== expectedFilename) throw new AppError('Invalid master PDF asset.', 400);
    const data = await storage.getFile(filename);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', data.byteLength);
    res.setHeader('Content-Disposition', 'inline');
    res.send(data);
  } catch (error) {
    next(error);
  }
};

/** Authenticated viewer for the master or preview-only masked asset. */
export const getTemplatePdfAsset = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const template = await prisma.legalTemplate.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
      select: { masterPdfUrl: true, maskedPdfUrl: true },
    });
    if (!template) throw new AppError('Template not found.', 404);
    const requestedFilename = typeof req.query.filename === 'string' ? path.basename(req.query.filename) : '';
    const allowed = new Set([
      `template_${req.params.id}_master.pdf`,
      `template_${req.params.id}_masked.pdf`,
    ]);
    if (!allowed.has(requestedFilename)) throw new AppError('Invalid template PDF asset.', 400);
    const data = await storage.getFile(requestedFilename);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', data.byteLength);
    res.setHeader('Content-Disposition', 'inline');
    res.send(data);
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/templates/upload-pdf
 * Creates a pending PDF template and enqueues extraction/classification.
 * The legacy synchronous /upload-extract endpoint above is intentionally unchanged.
 */
export const uploadPdfTemplate = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.file) {
      res.status(400).json({ status: 'fail', message: 'No PDF template uploaded.' });
      return;
    }

    const originalFileName = path.basename(req.file.originalname);
    const baseName = path.basename(originalFileName, path.extname(originalFileName)).trim();
    const name = (baseName || 'Uploaded PDF Template').slice(0, 200);
    const duplicate = await prisma.legalTemplate.findFirst({
      where: { organizationId: req.user!.organizationId, name: { equals: name, mode: 'insensitive' } },
      select: { id: true },
    });
    if (duplicate) throw new AppError(`A template named "${name}" already exists in this organization.`, 409);

    const templateId = crypto.randomUUID();
    const masterFilename = `template_${templateId}_master.pdf`;
    const masterPdfUrl = await storage.saveFile(masterFilename, req.file.buffer);
    let templatePersisted = false;
    try {
      await prisma.legalTemplate.create({
        data: {
          id: templateId,
          name,
          category: 'General',
          description: `Uploaded PDF template: ${originalFileName}`,
          originalFileName,
          contentTemplate: '',
          status: 'inactive',
          processingStatus: 'pending',
          masterPdfUrl,
          organizationId: req.user!.organizationId,
        },
      });
      templatePersisted = true;
      await enqueueTemplateProcessing({ templateId, organizationId: req.user!.organizationId });
    } catch (error) {
      if (templatePersisted) {
        await prisma.legalTemplate.updateMany({
          where: { id: templateId, organizationId: req.user!.organizationId },
          data: { processingStatus: 'failed', processingError: 'Template processing could not be queued.' },
        });
      } else {
        await storage.deleteFile(masterFilename).catch(() => undefined);
      }
      throw error;
    }

    res.status(202).json({
      status: 'success',
      data: {
        templateId,
        processingStatus: 'pending',
        masterPdfUrl,
      },
    });
  } catch (error) {
    next(error);
  }
};
