import { prisma } from '../lib/prisma';
import { AppError } from '../middlewares/errorHandler';
import { generateManualDocxPdf, generateManualDocxBuffer } from './manualDocxGeneration.service';
import { normalizeManualDocxModel } from './manualDocxPersistence.service';
import { normalizePageSetup } from '../../../shared/pageSetup';
import { readTemplateAsset } from './binaryAssets.service';

/** Generates PDF or editable Word from the immutable DOCX source and current values. */
export async function generateManualDocxPdfForDocument(documentId: string, organizationId: string, format: 'pdf' | 'docx' = 'pdf'): Promise<Buffer> {
  const document = await prisma.legalDocument.findFirst({
    where: { id: documentId, organizationId },
    select: { variables: true, pageSetup: true, templateId: true, template: { select: { documentType: true, wizardSteps: true } } },
  });
  if (!document || document.template.documentType !== 'manual_docx') throw new AppError('Manual DOCX document not found.', 404);

  const steps = document.template.wizardSteps && typeof document.template.wizardSteps === 'object'
    ? document.template.wizardSteps as Record<string, unknown> : {};
  const model = steps.documentModel && typeof steps.documentModel === 'object'
    ? steps.documentModel as Record<string, unknown> : null;
  if (!model) throw new AppError('Manual DOCX document model is unavailable.', 409);

  const source = await prisma.templateAsset.findFirst({
    where: { templateId: document.templateId, filename: 'source.docx' },
    select: { templateId: true, filename: true, data: true, storageKey: true },
  });
  if (!source) throw new AppError('Manual DOCX source document is unavailable.', 409);

  const normalized = normalizeManualDocxModel(model.fields, model.blocks, model.previewConfig, model.originalBlocks, model.currentValues);
  const generate = format === 'docx' ? generateManualDocxBuffer : generateManualDocxPdf;
  return generate(await readTemplateAsset(source), normalized.fields, (document.variables || {}) as Record<string, unknown>, normalizePageSetup(document.pageSetup));
}
