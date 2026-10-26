import { filterTemplatesForActor } from '../services/template-access.service';
import { DOCX_MIME, boundedWordExport } from '../services/wordExport.service';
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
import { storageKeys } from '../services/storageKeys.service';
import { readTemplateAsset, saveTemplateAsset } from '../services/binaryAssets.service';
import { enqueueTemplateProcessing } from '../services/templateProcessing.queue';
import { AppError } from '../middlewares/errorHandler';
import { generateManualDocxPdf, generateManualDocxBuffer, ManualDocxGenerationError } from '../services/manualDocxGeneration.service';
import { normalizeManualDocxModel } from '../services/manualDocxPersistence.service';
import { pageSetupFromPreviewConfig } from '../../../shared/pageSetup';
import { ensureGiftDeedTemplate, ensureLeaseAgreementTemplate, ensureTrustDeedTemplate, ensureWillTemplate } from '../services/documents.service';
import { ensureSpecialPowerOfAttorneyTemplate } from '../services/specialPowerOfAttorneyTemplate.service';
import { ensureMortgageDeedTemplate } from '../services/mortgageDeedTemplate.service';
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

    // Built-in guided templates must exist before task assignment lists them.
    // Older organizations may not have run the seed since these built-in templates were added.
    await ensureGiftDeedTemplate(req.user!.organizationId);
    await ensureLeaseAgreementTemplate(req.user!.organizationId);
    await ensureTrustDeedTemplate(req.user!.organizationId);
    await ensureWillTemplate(req.user!.organizationId);
    await ensureMortgageDeedTemplate(req.user!.organizationId);
    await ensureSpecialPowerOfAttorneyTemplate(req.user!.organizationId);
    const templates = await filterTemplatesForActor(req.user!, await listTemplates(req.user!.organizationId, status));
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

    const visibleTemplates = await filterTemplatesForActor(req.user!, requests.map(request => request.template));
    const allowedIds = new Set(visibleTemplates.map(template => template.id));
    res.status(200).json({ status: 'success', data: { requests: requests.filter(request => allowedIds.has(request.template.id)) } });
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

/**
 * POST /api/templates/manual-docx/generate
 * Generates a PDF from an in-memory manual DOCX edit. Persistence is handled
 * by the later manual-DOCX lifecycle phase; this endpoint only performs the
 * safe OOXML replacement and conversion.
 */
export const generateManualDocx = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.file) throw new AppError('No DOCX file uploaded.', 400);
    let fields: unknown;
    let values: unknown;
    try {
      fields = JSON.parse(String(req.body.fields || '[]'));
      values = JSON.parse(String(req.body.values || '{}'));
    } catch {
      throw new AppError('Manual DOCX field data is invalid.', 400);
    }
    if (!Array.isArray(fields) || !values || typeof values !== 'object') throw new AppError('Manual DOCX field data is invalid.', 400);
    const previewConfig = req.body.previewConfig ? JSON.parse(String(req.body.previewConfig)) : undefined;
    const word = req.query.format === 'docx';
    if (req.query.format && !['pdf', 'docx'].includes(String(req.query.format))) throw new AppError('Unsupported download format.', 400);
    const pdf = word ? await boundedWordExport(() => generateManualDocxBuffer(req.file!.buffer, fields as any[], values as Record<string, unknown>, pageSetupFromPreviewConfig(previewConfig))) : await generateManualDocxPdf(req.file.buffer, fields as any[], values as Record<string, unknown>, pageSetupFromPreviewConfig(previewConfig));
    res.status(200).type(word ? DOCX_MIME : 'application/pdf').set('Content-Disposition', `attachment; filename="generated-document.${word ? 'docx' : 'pdf'}"`).send(pdf);
  } catch (error) {
    if (error instanceof ManualDocxGenerationError) {
      const status = error.code === 'INVALID_DOCX' ? 400 : 422;
      next(new AppError(error.message, status));
      return;
    }
    next(error);
  }
};

export const saveManualDocxTemplate = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.file) throw new AppError('No DOCX file uploaded.', 400);
    const name = String(req.body.name || '').trim();
    const description = String(req.body.description || '').trim();
    const category = String(req.body.category || 'General');
    if (name.length < 3 || name.length > 150 || description.length < 10 || description.length > 500 || !['Real Estate', 'Corporate', 'IP & Tech', 'Employment', 'Litigation', 'General'].includes(category)) {
      throw new AppError('Manual DOCX template metadata is invalid.', 400);
    }
    let fields: unknown;
    let blocks: unknown;
    let previewConfig: unknown;
    let originalBlocks: unknown;
    let values: unknown;
    try { fields = JSON.parse(String(req.body.fields || '[]')); blocks = JSON.parse(String(req.body.blocks || '[]')); previewConfig = req.body.previewConfig ? JSON.parse(String(req.body.previewConfig)) : undefined; originalBlocks = req.body.originalBlocks ? JSON.parse(String(req.body.originalBlocks)) : undefined; values = req.body.values ? JSON.parse(String(req.body.values)) : undefined; } catch { throw new AppError('Manual DOCX model is invalid.', 400); }
    const model = normalizeManualDocxModel(fields, blocks, previewConfig, originalBlocks, values);
    const sourceHash = crypto.createHash('sha256').update(req.file.buffer).digest('hex');
    const template = await prisma.$transaction(async (tx) => {
      const created = await tx.legalTemplate.create({
        data: {
          name, category, description, originalFileName: path.basename(req.file!.originalname),
          contentTemplate: '<p data-manual-docx="true">Manual DOCX source</p>', version: '1.0', status: 'draft',
          organizationId: req.user!.organizationId, documentType: 'manual_docx', processingStatus: 'review_ready',
          wizardSteps: { extractionMethod: 'manual_docx', source: { sha256: sourceHash, mimeType: req.file!.mimetype, size: req.file!.size, filename: path.basename(req.file!.originalname) }, documentModel: model, blocks: model.blocks, previewConfig: model.previewConfig, warnings: [] },
        },
      });
      const incomingFields = model.fields;
      if (incomingFields.length) await tx.templateVariable.createMany({ data: incomingFields.map((field) => ({ templateId: created.id, key: field.key, label: field.label, type: field.type as any, required: field.required, section: field.section, stepOrder: field.stepOrder, detectionMethod: 'manual_docx', confidence: 1, defaultValue: null, options: field.options })) });
      await tx.templateAsset.create({ data: { templateId: created.id, filename: 'source.docx', contentType: req.file!.mimetype, data: req.file!.buffer } });
      await tx.templateVersion.create({ data: { templateId: created.id, version: '1.0', variablesSnapshot: incomingFields as any, versionText: JSON.stringify({ blocks: model.blocks, fields: incomingFields, previewConfig: model.previewConfig }), changeSummary: 'Manual DOCX template created as draft.', editedById: req.user!.userId } });
      await tx.activityLog.create({ data: { userId: req.user!.userId, action: 'Created Manual DOCX Template', entityType: 'template', entityId: created.id, entityName: name, details: 'Manual DOCX template created in draft state.', organizationId: req.user!.organizationId } });
      return tx.legalTemplate.findUniqueOrThrow({ where: { id: created.id }, include: { variables: { include: { occurrences: true } }, versions: true } });
    }, { maxWait: 10000, timeout: 15000 });
    await saveTemplateAsset({
      templateId: template.id,
      filename: 'source.docx',
      contentType: req.file.mimetype,
      data: req.file.buffer,
    });
    res.status(201).json({ status: 'success', data: { template } });
  } catch (error) { next(error); }
};

export const getManualDocxSource = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const asset = await prisma.templateAsset.findFirst({ where: { templateId: req.params.id, filename: 'source.docx', template: { organizationId: req.user!.organizationId, documentType: 'manual_docx' } } });
    if (!asset) throw new AppError('Manual DOCX source not found.', 404);
    res.type('application/vnd.openxmlformats-officedocument.wordprocessingml.document').set('Content-Disposition', 'attachment; filename="source.docx"').send(await readTemplateAsset(asset));
  } catch (error) { next(error); }
};

/**
 * POST /api/templates/:id/manual-docx/generate
 * Generates from the persisted manual DOCX model. Only active, tenant-owned
 * templates can be used for document generation.
 */
export const generateSavedManualDocx = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const template = await prisma.legalTemplate.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId, documentType: 'manual_docx', status: 'active' },
      select: { wizardSteps: true },
    });
    if (!template) throw new AppError('Active manual DOCX template not found.', 404);
    const asset = await prisma.templateAsset.findFirst({ where: { templateId: req.params.id, filename: 'source.docx' }, select: { templateId: true, filename: true, data: true, storageKey: true } });
    if (!asset) throw new AppError('Manual DOCX source not found.', 404);
    const wizardSteps = template.wizardSteps && typeof template.wizardSteps === 'object' ? template.wizardSteps as Record<string, unknown> : {};
    const documentModel = wizardSteps.documentModel && typeof wizardSteps.documentModel === 'object' ? wizardSteps.documentModel as Record<string, unknown> : null;
    if (!documentModel) throw new AppError('Saved manual DOCX document model is unavailable.', 409);
    let values: unknown;
    try { values = req.body?.values; } catch { values = undefined; }
    if (!values || typeof values !== 'object' || Array.isArray(values)) throw new AppError('Manual DOCX values are invalid.', 400);
    const model = normalizeManualDocxModel(documentModel.fields, documentModel.blocks, documentModel.previewConfig);
    const word = req.query.format === 'docx';
    if (req.query.format && !['pdf', 'docx'].includes(String(req.query.format))) throw new AppError('Unsupported download format.', 400);
    const source = await readTemplateAsset(asset);
    const pdf = word ? await boundedWordExport(() => generateManualDocxBuffer(source, model.fields as any[], values as Record<string, unknown>, pageSetupFromPreviewConfig(model.previewConfig))) : await generateManualDocxPdf(source, model.fields as any[], values as Record<string, unknown>, pageSetupFromPreviewConfig(model.previewConfig));
    res.status(200).type(word ? DOCX_MIME : 'application/pdf').set('Content-Disposition', `attachment; filename="generated-document.${word ? 'docx' : 'pdf'}"`).send(pdf);
  } catch (error) {
    if (error instanceof ManualDocxGenerationError) {
      const status = error.code === 'INVALID_DOCX' ? 400 : 422;
      next(new AppError(error.message, status));
      return;
    }
    next(error);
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
    const data = await storage.getFile(storageKeys.templateMaster(req.params.id));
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
    const data = await storage.getFile(requestedFilename.endsWith('_masked.pdf')
      ? storageKeys.templateMasked(req.params.id)
      : storageKeys.templateMaster(req.params.id));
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
    const masterPdfUrl = await storage.saveFile(storageKeys.templateMaster(templateId), req.file.buffer);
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
        await storage.deleteFile(storageKeys.templateMaster(templateId)).catch(() => undefined);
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
