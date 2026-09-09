import path from 'path';
import { Worker } from 'bullmq';
import IORedis from 'ioredis';
import { env } from '../config/env';
import { prisma } from '../lib/prisma';
import { logger } from '../middlewares/errorHandler';
import { ExtractedCandidate } from './pdf-extraction/types';
import { extractDocumentContent } from './pdf-extraction/pdfExtractor.service';
import { classifyCandidates } from './ai/classify';
import { TemplateProcessingJob } from './templateProcessing.queue';
import { storage } from './storage.service';
import { createMaskedPdf } from './pdfMasking.service';
import { groupClassifications } from './templateClassificationPersistence.service';

function storedFilename(url: string, templateId: string): string {
  const query = new URL(url, 'http://template-storage.invalid').searchParams.get('filename');
  const fallback = path.basename(url.split('?')[0]);
  return query && query === `template_${templateId}_master.pdf` ? query : fallback;
}

function candidateFromRecord(record: {
  candidateId: string; page: number; x: number; y: number; width: number; height: number;
  sourceText: string; signalType: string; confidence: number; surroundingContext: string | null;
  fillColor: string | null; fontName: string | null; fontFamily: string | null; fontWeight: number | null; fontStyle: string | null; fontSize: number | null; baselineY: number | null; lineHeight: number | null; lineMetrics: unknown; flowMetrics?: unknown;
}): ExtractedCandidate {
  return {
    candidateId: record.candidateId,
    page: record.page,
    bbox: { x: record.x, y: record.y, width: record.width, height: record.height },
    text: record.sourceText,
    signalType: record.signalType as ExtractedCandidate['signalType'],
    confidence: record.confidence,
    fillColor: record.fillColor || undefined,
    fontName: record.fontName || undefined,
    fontFamily: record.fontFamily || undefined,
    fontWeight: record.fontWeight || undefined,
    fontStyle: record.fontStyle || undefined,
    fontSize: record.fontSize || undefined,
    baselineY: record.baselineY || undefined,
    lineHeight: record.lineHeight || undefined,
    lineMetrics: Array.isArray(record.lineMetrics) ? record.lineMetrics as ExtractedCandidate['lineMetrics'] : undefined,
    flowMetrics: Array.isArray(record.flowMetrics) ? record.flowMetrics as ExtractedCandidate['flowMetrics'] : undefined,
    surroundingContext: record.surroundingContext || undefined,
  };
}

function detectionMethod(signalType: string): string {
  if (signalType === 'color') return 'color';
  if (signalType === 'ocr') return 'ocr';
  return 'pattern';
}

async function persistCandidates(templateId: string, candidates: ExtractedCandidate[]): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.templateCandidate.deleteMany({ where: { templateId } });
    if (candidates.length) {
      await tx.templateCandidate.createMany({
        data: candidates.map((candidate) => ({
          templateId,
          candidateId: candidate.candidateId,
          page: candidate.page,
          x: candidate.bbox.x,
          y: candidate.bbox.y,
          width: candidate.bbox.width,
          height: candidate.bbox.height,
          sourceText: candidate.text,
          signalType: candidate.signalType,
          confidence: candidate.confidence,
          surroundingContext: candidate.surroundingContext,
          fillColor: candidate.fillColor,
          fontName: candidate.fontName,
          fontFamily: candidate.fontFamily,
          fontWeight: candidate.fontWeight,
          fontStyle: candidate.fontStyle,
          fontSize: candidate.fontSize,
          baselineY: candidate.baselineY,
          lineHeight: candidate.lineHeight,
          lineMetrics: candidate.lineMetrics as any,
          flowMetrics: candidate.flowMetrics as any,
        })),
      });
    }
  });
}

async function persistClassifications(
  templateId: string,
  candidates: ExtractedCandidate[],
  result: Awaited<ReturnType<typeof classifyCandidates>>,
): Promise<void> {
  const groups = groupClassifications(candidates, result.variables);
  await prisma.$transaction(async (tx) => {
    await tx.templateVariable.deleteMany({ where: { templateId } });
    for (const group of groups) {
      const variable = group.classification;
      const created = await tx.templateVariable.create({
        data: {
          templateId,
          candidateId: group.candidates.length === 1 ? variable.candidateId : null,
          key: variable.key,
          label: variable.label,
          type: variable.type,
          required: variable.required,
          section: variable.section,
          stepOrder: result.sections.find((section) => section.title === variable.section)?.stepOrder ?? 0,
          detectionMethod: detectionMethod(group.candidates[0].signalType),
          confidence: variable.confidence,
          options: [],
        },
      });
      await tx.templateVariableOccurrence.createMany({
        data: group.candidates.map((candidate) => ({
          templateVariableId: created.id,
          page: candidate.page,
          x: candidate.bbox.x,
          y: candidate.bbox.y,
          width: candidate.bbox.width,
          height: candidate.bbox.height,
          sourceText: candidate.text,
          fillColor: candidate.fillColor,
          fontName: candidate.fontName,
          fontFamily: candidate.fontFamily,
          fontWeight: candidate.fontWeight,
          fontStyle: candidate.fontStyle,
          fontSize: candidate.fontSize,
          baselineY: candidate.baselineY,
          lineHeight: candidate.lineHeight,
          lineMetrics: candidate.lineMetrics as any,
          flowMetrics: candidate.flowMetrics as any,
        })),
      });
    }
  });
}

export async function processTemplate(jobData: TemplateProcessingJob): Promise<void> {
  const template = await prisma.legalTemplate.findFirst({
    where: { id: jobData.templateId, organizationId: jobData.organizationId },
  });
  if (!template) throw new Error(`Template ${jobData.templateId} was not found for its organization.`);
  if (!template.masterPdfUrl) throw new Error(`Template ${template.id} has no immutable master PDF URL.`);

  await prisma.legalTemplate.update({
    where: { id: template.id },
    data: { processingStatus: 'processing', processingError: null },
  });

  try {
    const persisted = await prisma.templateCandidate.findMany({ where: { templateId: template.id }, orderBy: [{ page: 'asc' }, { y: 'asc' }, { x: 'asc' }] });
    let candidates: ExtractedCandidate[];
    let manualMappingRequired = false;
    if (template.extractionCompletedAt) {
      candidates = persisted.map(candidateFromRecord);
      manualMappingRequired = template.processingStatus === 'manual_mapping_required';
    } else {
      const pdfBuffer = await storage.getFile(storedFilename(template.masterPdfUrl, template.id));
      const extraction = await extractDocumentContent(pdfBuffer);
      candidates = extraction.allCandidates;
      manualMappingRequired = extraction.manualMappingRequired;
      await persistCandidates(template.id, candidates);
      await prisma.legalTemplate.update({
        where: { id: template.id },
        data: { extractionCompletedAt: new Date() },
      });
    }

    if (!candidates.length) {
      await prisma.legalTemplate.update({
        where: { id: template.id },
        data: {
          processingStatus: 'manual_mapping_required',
          processingError: 'No candidate regions were detected. Manual mapping is required.',
        },
      });
      return;
    }

    const result = await classifyCandidates(candidates, template.originalFileName);
    await prisma.$transaction(result.variables.length
      ? result.variables.map((variable) => prisma.templateCandidate.updateMany({
        where: { templateId: template.id, candidateId: variable.candidateId },
        data: { classified: true, requiresManualMapping: false },
      }))
      : []);
    await prisma.templateCandidate.updateMany({
      where: { templateId: template.id, candidateId: { in: result.unresolvedCandidates.map((candidate) => candidate.candidateId) } },
      data: { classified: false, requiresManualMapping: true },
    });
    await persistClassifications(template.id, candidates, result);
    const masterPdf = await storage.getFile(storedFilename(template.masterPdfUrl, template.id));
    const maskedPdf = await createMaskedPdf(masterPdf, candidates);
    const maskedPdfUrl = await storage.saveFile(`template_${template.id}_masked.pdf`, maskedPdf);
    const status = manualMappingRequired || result.unresolvedCount > 0 ? 'manual_mapping_required' : 'review_ready';
    await prisma.legalTemplate.update({
      where: { id: template.id },
      data: {
        processingStatus: status,
        processingError: status === 'manual_mapping_required' ? 'One or more detected regions require partner review.' : null,
        maskedPdfUrl,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await prisma.legalTemplate.update({
      where: { id: template.id },
      data: { processingStatus: 'failed', processingError: message.slice(0, 2_000) },
    });
    throw error;
  }
}

export function createTemplateProcessingWorker(): Worker<TemplateProcessingJob> {
  if (!env.REDIS_URL) throw new Error('Template processing worker requires REDIS_URL.');
  const connection = new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null, enableReadyCheck: false });
  const worker = new Worker<TemplateProcessingJob>(
    env.TEMPLATE_QUEUE_NAME,
    async (job) => processTemplate(job.data),
    { connection, concurrency: 2 },
  );
  worker.on('completed', (job) => logger.info(`Template processing completed: ${job.data.templateId}`));
  worker.on('failed', (job, error) => logger.error({ message: 'Template processing job failed', templateId: job?.data.templateId, error: error.message }));
  worker.on('error', (error) => logger.error({ message: 'Template processing worker error', error: error.message }));
  return worker;
}
