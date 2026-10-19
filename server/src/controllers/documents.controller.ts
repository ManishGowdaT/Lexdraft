import { Request, Response, NextFunction } from 'express';
import { DocumentStatus } from '@prisma/client';
import { assertActionPermission } from '../services/actionPermissions.service';
import { sanitizeAgreementOfSaleHtml, sanitizeReleaseDeedHtml, sanitizeGiftDeedHtml, sanitizeSpecialPowerOfAttorneyHtml, sanitizeCanonicalWizardHtml, sanitizeHtml } from '../utils/sanitize';
import {
  listDocuments,
  getDocument,
  getDocumentDelivery,
  generateDocument,
  saveDraft,
  restoreVersion
} from '../services/documents.service';
import { AppError } from '../middlewares/errorHandler';
import { prisma } from '../lib/prisma';
import { generatePdfFromHtml } from '../services/pdf.service';
import { injectSignaturesIntoHtml } from '../services/signature.service';
import { storage } from '../services/storage.service';
import { readDocumentAsset } from '../services/binaryAssets.service';
import { storageKeys } from '../services/storageKeys.service';
import { generateManualDocxPdfForDocument } from '../services/manualDocxLifecycle.service';
import { normalizePageSetup } from '../../../shared/pageSetup';
import { advanceMockDeliveryStatus } from '../services/delivery-tracking.service';
import { isCanonicalWizardHtml, LEASE_AGREEMENT_HTML_POLICY, WILL_HTML_POLICY } from '../../../shared/leaseAgreementStyles';
import { MORTGAGE_DEED_TEMPLATE_ID } from '../../../shared/agreementTemplateIds';
import { MORTGAGE_DEED_HTML_POLICY } from '../../../shared/mortgageDeedStyles';
import { TRUST_DEED_HTML_POLICY } from '../../../shared/trustDeedStyles';
import { boundedWordExport, DOCX_MIME, wordFromPdf, wordFromHtml } from '../services/wordExport.service';

/** Word uses the same staff authorization as PDF and never changes the document. */
export const getDocumentWord = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    await assertActionPermission(req.user!, 'download_documents');
    const { organizationId, userId, role } = req.user!;
    const doc = await prisma.legalDocument.findFirst({ where: { id: req.params.id, organizationId }, include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 }, template: { select: { masterPdfUrl: true, documentType: true } } } });
    if (!doc) throw new AppError('Document not found.', 404);
    if (role === 'EMPLOYEE' && doc.authorId !== userId) throw new AppError('Access denied. You can only download documents you authored.', 403);
    const signed = Boolean(doc.lockedAt) || doc.status === 'approved';
    const buffer = await boundedWordExport(async () => {
      // Export native editable content directly, without rendering it through PDF.
      if (doc.template.documentType === 'manual_docx') {
        return generateManualDocxPdfForDocument(doc.id, organizationId, 'docx');
      }
      const version = doc.versions[0];
      const content = version?.content || doc.content;
      if (content && !content.includes('[PDF_TEMPLATE_MASTER_DOCUMENT]') && !content.includes('[MANUAL_DOCX_GENERATED_DOCUMENT]')) {
        return wordFromHtml(content, version?.pageSetup || doc.pageSetup, signed);
      }
      // PDF-only sources use their text layer; the sealed PDF is never modified.
      if (signed) {
        const pdf = await storage.getFile(storageKeys.documentSealed(doc.id)).catch(() => { throw new AppError('The signed PDF is unavailable. Download the PDF or contact your legal team.', 404); });
        return wordFromPdf(pdf);
      }
      // Reuse the existing version-specific generated PDF retrieval.
      const pdf = await new Promise<Buffer>((resolve, reject) => {
        const capture: any = { setHeader: () => capture, status: () => capture, send: (value: Buffer) => { resolve(value); return capture; } };
        const pdfReq = Object.assign(Object.create(req), { query: { download: 'true' } }) as Request;
        void getDocumentPdf(pdfReq, capture, reject);
      });
      return wordFromPdf(pdf);
    });
    res.setHeader('Cache-Control', 'private, no-store'); res.setHeader('X-Content-Type-Options', 'nosniff');
    res.type(DOCX_MIME).attachment(`${doc.title.replace(/[^a-zA-Z0-9_-]/g, '_')}_v${doc.currentVersion}_${signed ? 'Reference' : 'Editable'}.docx`).send(buffer);
  } catch (error) { next(error); }
};

/**
 * GET /api/documents
 * List documents visible to the requesting user.
 */
export const getDocuments = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { clientId, matterId, status, templateId } = req.query;

    const filters = {
      ...(clientId ? { clientId: String(clientId) } : {}),
      ...(matterId ? { matterId: String(matterId) } : {}),
      ...(status ? { status: status as DocumentStatus } : {}),
      ...(templateId ? { templateId: String(templateId) } : {})
    };

    const documents = await listDocuments(
      req.user!.organizationId,
      req.user!.userId,
      req.user!.role,
      filters
    );

    res.status(200).json({ status: 'success', data: { documents } });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/documents/:id
 * Retrieve a single document with full relations, versions, and comments.
 */
export const getDocumentById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const document = await getDocument(
      req.params.id,
      req.user!.userId,
      req.user!.role,
      req.user!.organizationId
    );

    res.status(200).json({ status: 'success', data: { document } });
  } catch (err) {
    next(err);
  }
};

/** GET /api/documents/:id/delivery */
export const getDocumentDeliveryDetails = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await getDocumentDelivery(
      req.params.id,
      req.user!.userId,
      req.user!.role,
      req.user!.organizationId
    );
    res.status(200).json({ status: 'success', data: result });
  } catch (err) {
    next(err);
  }
};

/** POST /api/documents/:id/delivery/status — mock lifecycle control */
export const postDocumentDeliveryStatus = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await advanceMockDeliveryStatus({
      documentId: req.params.id,
      organizationId: req.user!.organizationId,
      actorUserId: req.user!.userId,
      toStatus: req.body.status,
      note: req.body.note
    });
    res.status(200).json({ status: 'success', data: result });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/documents/generate
 * Generates a legal document from an active template.
 */
export const postGenerateDocument = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const document = await generateDocument(
      req.body,
      req.user!.userId,
      req.user!.role,
      req.user!.organizationId
    );

    res.status(201).json({ status: 'success', data: { document } });
  } catch (err) {
    next(err);
  }
};


/**
 * POST /api/documents/:id/save-draft
 * Saves draft changes and records an immutable DocumentVersion snapshot.
 */
export const postSaveDraft = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (req.body && typeof req.body.content === 'string') {
      const target = await prisma.legalDocument.findFirst({
        where: { id: req.params.id, organizationId: req.user!.organizationId },
        select: { templateId: true },
      });
      if (target?.templateId === 'tpl_lease_agreement') {
        if (!isCanonicalWizardHtml(req.body.content, LEASE_AGREEMENT_HTML_POLICY)) {
          throw new AppError('Lease Agreement draft must retain its canonical document shell and stylesheet.', 422);
        }
        req.body.content = sanitizeCanonicalWizardHtml(req.body.content, LEASE_AGREEMENT_HTML_POLICY);
      } else if (target?.templateId === 'tpl_will') {
        if (!isCanonicalWizardHtml(req.body.content, WILL_HTML_POLICY)) {
          throw new AppError('Will draft must retain its canonical document shell and stylesheet.', 422);
        }
        req.body.content = sanitizeCanonicalWizardHtml(req.body.content, WILL_HTML_POLICY);
      } else if (target?.templateId === 'tpl_trust_deed') {
        if (!isCanonicalWizardHtml(req.body.content, TRUST_DEED_HTML_POLICY)) {
          throw new AppError('Trust Deed draft must retain its canonical document shell and stylesheet.', 422);
        }
        req.body.content = sanitizeCanonicalWizardHtml(req.body.content, TRUST_DEED_HTML_POLICY);
        req.body.variables = { ...(req.body.variables || {}), __content__: req.body.content };
      } else if (target?.templateId === MORTGAGE_DEED_TEMPLATE_ID) {
        if (!isCanonicalWizardHtml(req.body.content, MORTGAGE_DEED_HTML_POLICY)) {
          throw new AppError('Mortgage Deed draft must retain its canonical document shell and stylesheet.', 422);
        }
        req.body.content = sanitizeCanonicalWizardHtml(req.body.content, MORTGAGE_DEED_HTML_POLICY);
        req.body.variables = { ...(req.body.variables || {}), __content__: req.body.content };
      } else {
        // Canonical wizard documents keep their full document shell on draft checkpoints.
        req.body.content = req.body.content.includes('data-agreement-template="agreement-of-sale"')
          ? sanitizeAgreementOfSaleHtml(req.body.content)
          : req.body.content.includes('data-gift-deed-template="gift-deed"')
            ? sanitizeGiftDeedHtml(req.body.content)
            : req.body.content.includes('data-special-power-of-attorney="v1"')
              ? sanitizeSpecialPowerOfAttorneyHtml(req.body.content)
              : req.body.content.includes('data-release-deed-template="release-deed"')
                ? sanitizeReleaseDeedHtml(req.body.content)
                : sanitizeHtml(req.body.content);
      }
    }

    const document = await saveDraft(
      req.params.id,
      req.body,
      req.user!.userId,
      req.user!.role,
      req.user!.organizationId
    );

    res.status(200).json({ status: 'success', data: { document } });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/documents/:id/restore-version/:versionNumber
 * Restores a historical version without destroying existing history.
 */
export const postRestoreVersion = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const versionNumber = parseInt(req.params.versionNumber, 10);
    if (isNaN(versionNumber) || versionNumber < 1) {
      return next(new AppError('Invalid version number. Must be a positive integer.', 400));
    }

    const document = await restoreVersion(
      req.params.id,
      versionNumber,
      req.user!.userId,
      req.user!.role,
      req.user!.organizationId
    );

    res.status(200).json({ status: 'success', data: { document } });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/documents/:id/pdf
 * Returns cryptographic verification and PDF download metadata for a sealed document.
 */
export const getDocumentPdf = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const documentId = req.params.id;
    const { organizationId, userId, role } = req.user!;
    if (req.query.download === 'true' || req.query.download === '1') {
      await assertActionPermission(req.user!, 'download_documents');
    }

    // 1. Fetch document and check access bounds
    const doc = await prisma.legalDocument.findFirst({
      where: { id: documentId, organizationId },
      include: {
        versions: { orderBy: { versionNumber: 'desc' }, take: 1 },
        template: { select: { masterPdfUrl: true, documentType: true } }
      }
    });

    if (!doc) {
      throw new AppError('Document not found.', 404);
    }

    if (role === 'EMPLOYEE' && doc.authorId !== userId) {
      throw new AppError('Access denied. You can only view documents you authored.', 403);
    }

    // Manual DOCX documents remain editable in the vault. Convert the immutable
    // source only when a final PDF is explicitly requested.
    if (doc.template.documentType === 'manual_docx') {
      const pdf = await generateManualDocxPdfForDocument(doc.id, organizationId);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${doc.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf"`);
      res.status(200).send(pdf);
      return;
    }

    // SPA uses the approved PDF only as source/audit metadata; its persisted
    // document is canonical HTML and its PDF is rendered on demand below.
    // Do not route it through the immutable-master asset lookup (no PDF asset
    // is created for the HTML-compiled SPA lifecycle).
    if (doc.template.masterPdfUrl && doc.template.documentType !== 'special_power_of_attorney') {
      if (doc.pdfExportUrl?.startsWith('/api/documents/')) {
        const asset = await prisma.documentAsset.findFirst({ where: { documentId: doc.id }, orderBy: { createdAt: 'desc' } });
        if (!asset) throw new AppError('Generated PDF is not available.', 404);
        res.setHeader('Content-Type', asset.contentType);
        res.setHeader('Content-Disposition', `inline; filename="${asset.filename}"`);
        res.status(200).send(await readDocumentAsset(asset));
      } else if (doc.pdfExportUrl?.startsWith('/exports/')) {
        const filename = doc.pdfExportUrl.replace(/^\/exports\//, '');
        if (!/^[a-zA-Z0-9_.-]+\.pdf$/.test(filename)) throw new AppError('Invalid generated PDF reference.', 400);
        const versionMatch = new RegExp(`^document_${doc.id}_v(\\d+)\\.pdf$`).exec(filename);
        if (!versionMatch) throw new AppError('Invalid generated PDF reference.', 400);
        const output = await storage.getFile(storageKeys.documentGenerated(doc.id, Number(versionMatch[1])));
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
        res.status(200).send(output);
      } else {
        throw new AppError('Generated PDF is not available.', 404);
      }
      return;
    }

    // 2. Select HTML content (latest version content if available, fallback to current content)
    let htmlContent = doc.versions[0]?.content || doc.content;

    const sigReq = await prisma.signatureRequest.findFirst({
      where: { documentId: doc.id, status: 'COMPLETED' },
      include: { signers: { orderBy: { signingOrder: 'asc' } } }
    });

    if (sigReq) {
      htmlContent = injectSignaturesIntoHtml(
        htmlContent,
        sigReq.signers.map((s) => ({
          signerName: s.signerName,
          signerRole: s.signerRole,
          signatureData: s.signatureData,
          signedAt: s.signedAt,
          signingOrder: s.signingOrder
        }))
      );
    }

    // 3. Generate PDF buffer using Puppeteer shared service
    const pdfBuffer = await generatePdfFromHtml(htmlContent, doc.language, normalizePageSetup(doc.pageSetup));

    // 4. Return as A4 PDF attachment download
    const cleanTitle = doc.title.replace(/[^a-zA-Z0-9_-]/g, '_');
    const isSealed = doc.lockedAt !== null || doc.status === DocumentStatus.approved;
    const fileName = `${cleanTitle}_v${doc.currentVersion}_${isSealed ? 'Sealed' : 'Draft'}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.status(200).send(pdfBuffer);
  } catch (err) {
    next(err);
  }
};

/** Authenticated viewer endpoint for generated PDF assets (S3 in production). */
export const getDocumentPdfAsset = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { organizationId, userId, role } = req.user!;
    const document = await prisma.legalDocument.findFirst({ where: { id: req.params.id, organizationId }, select: { id: true, authorId: true } });
    if (!document) throw new AppError('Document not found.', 404);
    if (role === 'EMPLOYEE' && document.authorId !== userId) throw new AppError('Access denied.', 403);
    const asset = await prisma.documentAsset.findFirst({ where: { documentId: document.id }, orderBy: { createdAt: 'desc' } });
    if (!asset) throw new AppError('Generated PDF is not available.', 404);
    res.setHeader('Content-Type', asset.contentType);
    res.setHeader('Content-Disposition', `inline; filename="${asset.filename}"`);
    res.status(200).send(await readDocumentAsset(asset));
  } catch (err) { next(err); }
};

/**
 * POST /api/documents/:id/deliver
 * Senior Partner marks document as delivered to client and finalizes linked task.
 */
export const postDeliverDocument = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const document = await (await import('../services/documents.service')).deliverDocument(
      req.params.id,
      req.user!.userId,
      req.user!.name,
      req.user!.role,
      req.user!.organizationId
    );

    res.status(200).json({ status: 'success', data: { document } });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/documents/:id/renew
 * Renews an approved/sealed document by cloning it into a new draft.
 */
export const postRenewDocument = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const document = await (await import('../services/documents.service')).renewDocument(
      req.params.id,
      req.body,
      req.user!.userId,
      req.user!.name,
      req.user!.role,
      req.user!.organizationId
    );

    res.status(201).json({ status: 'success', data: { document } });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/documents/expiring
 * Returns documents nearing expiration (or expired) with days remaining.
 */
export const getExpiringDocuments = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const expiringDocuments = await (await import('../services/documents.service')).listExpiringDocuments(
      req.user!.userId,
      req.user!.role,
      req.user!.organizationId
    );

    res.status(200).json({ status: 'success', data: { expiringDocuments } });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/documents/check-expiries
 * Automatically checks and notifies of upcoming expiries.
 */
export const postCheckExpiries = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await (await import('../services/documents.service')).checkAndNotifyExpiries(
      req.user!.organizationId
    );

    res.status(200).json({ status: 'success', data: result });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/documents/:id
 * Hard deletes a document and resets any linked tasks.
 */
export const deleteDocumentController = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await (await import('../services/documents.service')).deleteDocument(
      req.params.id,
      req.user!.userId,
      req.user!.role,
      req.user!.organizationId
    );

    res.status(200).json({ status: 'success', data: result });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/documents/:id/download-sealed
 * Authenticated, tenant-scoped streaming endpoint for sealed signed PDFs.
 * Replaces the unauthenticated /exports static route (Phase 2 security hardening).
 *
 * Security:
 *   - Requires valid JWT via authenticate middleware (401 if missing/invalid).
 *   - Enforces organizationId tenant boundary (404 if document not in requester's org).
 *   - EMPLOYEE can only download documents they authored (403 otherwise).
 *   - Path traversal sanitization on stored filename.
 *
 * Resilience:
 *   - If the cached PDF object is missing from S3, it regenerates the PDF on the
 *     fly from the stored document content + completed signature data, stores it
 *     back in S3, then streams it.
 */
export const getDocumentSealedPdf = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const { organizationId, userId, role } = req.user!;
    // The editor uses this same stream to display an approved document. Keep
    // preview loading available; explicit download requests remain protected.
    if (req.query.preview !== 'true') {
      await assertActionPermission(req.user!, 'download_documents');
    }

    // 1. Fetch document — WHERE clause enforces tenant boundary
    const doc = await prisma.legalDocument.findFirst({
      where: { id, organizationId },
      select: { id: true, title: true, authorId: true, pdfExportUrl: true }
    });

    if (!doc) {
      throw new AppError('Document not found.', 404);
    }

    // 2. EMPLOYEE access control — can only download their own documents
    if (role === 'EMPLOYEE' && doc.authorId !== userId) {
      throw new AppError('Access denied.', 403);
    }

    // 3. Must have a sealed PDF URL stored
    if (!doc.pdfExportUrl) {
      throw new AppError('No sealed PDF is available for this document.', 404);
    }

    // 4. Only serve files stored in the /exports/ path (reject anomalous stored URLs)
    if (!doc.pdfExportUrl.startsWith('/exports/')) {
      throw new AppError('No sealed PDF is available for this document.', 404);
    }

    // 5. Validate the legacy /exports/ metadata reference before resolving the
    // canonical S3 object key.
    const filename = doc.pdfExportUrl.replace(/^\/exports\//, '');
    // Sanitize: reject any path traversal attempts in the filename
    if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
      throw new AppError('Invalid document reference.', 400);
    }
    const sealedKey = storageKeys.documentSealed(id);

    // 6. If the object is missing from S3, regenerate it on-the-fly from the
    //    stored document content and any completed signature data, then cache it back to S3.
    if (!await storage.fileExists(sealedKey)) {
      console.warn(`[download-sealed] PDF not in S3 for doc ${id} — regenerating from DB content.`);

      // Fetch full content + completed signature data
      const fullDoc = await prisma.legalDocument.findFirst({
        where: { id, organizationId },
        include: {
          versions: { orderBy: { versionNumber: 'desc' }, take: 1, select: { content: true } }
        }
      });

      if (!fullDoc) {
        throw new AppError('Document not found.', 404);
      }

      let htmlContent = fullDoc.versions[0]?.content ?? (fullDoc as any).content;

      // Inject signature block if this document was e-signed
      const sigReq = await prisma.signatureRequest.findFirst({
        where: { documentId: id, status: 'COMPLETED' },
        include: { signers: { orderBy: { signingOrder: 'asc' } } }
      });
      if (sigReq) {
        htmlContent = injectSignaturesIntoHtml(
          htmlContent,
          sigReq.signers.map((s) => ({
            signerName: s.signerName,
            signerRole: s.signerRole,
            signatureData: s.signatureData,
            signedAt: s.signedAt,
            signingOrder: s.signingOrder
          }))
        );
      }

      // Render to PDF via Puppeteer and cache it in S3.
      try {
        const pdfBuffer = await generatePdfFromHtml(htmlContent, fullDoc.language, normalizePageSetup(fullDoc.pageSetup));
        await storage.saveFile(sealedKey, pdfBuffer);
        console.info(`[download-sealed] Regenerated and stored PDF for doc ${id} (${pdfBuffer.length} bytes).`);
      } catch (genErr) {
        console.error(`[download-sealed] Failed to regenerate PDF for doc ${id}:`, genErr);
        throw new AppError('Failed to regenerate sealed PDF. Please try again.', 500);
      }
    }

    // 7. Stream with secure, non-caching headers
    const cleanTitle = doc.title.replace(/[^a-zA-Z0-9_-]/g, '_');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${cleanTitle}_Sealed.pdf"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');

    res.status(200).send(await storage.getFile(sealedKey));
  } catch (err) {
    next(err);
  }
};
